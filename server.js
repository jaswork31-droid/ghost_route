// The game online: serves the page, runs the shared world and the races.  node server.js   (settings: config.js)
const http=require('http'),path=require('path'),fs=require('fs'),zlib=require('zlib'),{WebSocketServer}=require('ws');
const {page,COURSES,ISLANDS,THINGS,CATALOGUE:{EMOTES},openSim}=require('./sim'),{ROOF}=openSim(0),{Room}=require('./room'),{World}=require('./world'),{Parties}=require('./party'),{cleanName}=require('./names'),config=require('./config'),openStore=require('./store'),{cleanWear,owned,mayEmote,cleanSave}=require('./progress'),{Chat}=require('./chat'),{Doors}=require('./doors');
const CALL=5000, MODES=['race','ghost','hunt'], int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;

/* Matchmaking: whoever has waited longest is matched first, with players of a similar rating. The longer the wait, the wider the net */
function match(queue,now){
  const l=[...queue].sort((a,b)=>a.since-b.since),out=[],taken=new Set();
  for(const a of l){if(taken.has(a))continue;const wait=(now-a.since)/1000,reach=150+wait*40,g=[a,...l.filter(b=>b!==a&&!taken.has(b)&&b.mode===a.mode&&Math.abs(b.pl.rating-a.pl.rating)<=reach).slice(0,7)];
    if(g.length===8||g.length>=4&&wait>=6||g.length>=2&&wait>=14){g.forEach(q=>taken.add(q));const picks=g.map(q=>q.course).filter(c=>c>=0);out.push({mode:a.mode,course:picks.length?picks[Math.random()*picks.length|0]:Math.random()*COURSES.length|0,players:g.map(q=>q.pl)})}}
  return out}

/* What the page may load: itself, its own worker, and the lettering. A script smuggled in could not fetch more or send anything to another site by HTTP */
const POLICY="default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval' blob:; worker-src blob:; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com data:; img-src 'self' data: blob:; media-src data: blob:; connect-src 'self' ws: wss: data: blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
/* What a message takes from a player's budget of 120 a second. Key presses come all the time and are cheap; what reads or writes the database is not */
const COST={i:1,ping:1}, HEAVY=new Set(['board','marks','friends','inbox','me','name','save','friend','unfriend','block','unblock','blocked','challenge','ghostrace','world','visit','report','quest','partyrace','password','signin','signout']), costOf=k=>COST[k]||(HEAVY.has(k)?10:3);

// one line of JSON per event, for whatever collects the host's logs. Never names or keys
const log=(event,o={})=>console.log(JSON.stringify({at:new Date().toISOString(),event,...o}));

const {sendBackup,tellOwner,Pulse,metrics,sameKey}=require('./ops');
function serve({port,data,html:source=page,...more}={}){
  const C={...config(),...more};port??=C.PORT;data??=C.DATA_DIR;let stopping=false,shut=null,told=0,over=false;      // over: the database is closed, so a line that drops now has nothing left to save
  if(data!==':memory:')fs.mkdirSync(data,{recursive:true});
  const file=data===':memory:'?data:path.join(data,'ghost-route.db');if(data!==':memory:')openStore.rescue(file,log);
  const D=openStore(file),chat=new Chat(),doors=new Doors(),rooms=new Set(),online=new Map(),queue=new Set(),worlds=new Set(),born=Date.now(),load={avg:0,max:0},pulse=new Pulse(log),sum={in:0,out:0,sent:0};
  const html=Buffer.from(source.replace(/<html/,'<html data-online')),packed={br:zlib.brotliCompressSync(html,{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:5}}),gzip:zlib.gzipSync(html)},tag='"'+require('crypto').createHash('sha256').update(html).digest('hex').slice(0,16)+'"';
  const web=http.createServer((q,s)=>{const url=q.url.split('?')[0];
    if(url==='/health'){s.statusCode=stopping?503:200;return s.end(stopping?'stopping':'ok')}
    if(url==='/status'){s.setHeader('content-type','application/json');return s.end(JSON.stringify({ok:!stopping,saved_since:D.since(),up:Math.round((Date.now()-born)/1000),players:online.size,limit:C.MAX_PLAYERS,races:rooms.size,queue:queue.size,worlds:[...worlds].map(w=>({region:w.region,players:w.seats.length,size:w.size})),loop:{avg:+load.avg.toFixed(2),max:+load.max.toFixed(1)},freezes:pulse.now,memory:Math.round(process.memoryUsage().rss/1048576)}))}
    if(url==='/metrics'&&sameKey((q.headers.authorization||'').replace(/^Bearer /,''),C.METRICS_KEY)){s.setHeader('content-type','text/plain; version=0.0.4');return s.end(metrics({players:online.size,races:rooms.size,islands:worlds.size,queue:queue.size,loop_ms:load.avg.toFixed(3),loop_max_ms:load.max.toFixed(2),freezes_total:pulse.count,freeze_longest_ms:pulse.longest,memory_bytes:process.memoryUsage().rss,cpu_seconds_total:(process.cpuUsage().user+process.cpuUsage().system)/1e6,messages_in_total:sum.in,messages_out_total:sum.out,uptime_seconds:Math.round((Date.now()-born)/1000),backup_sent_time_seconds:Math.round(sum.sent/1000)}))}
    if(q.method!=='GET'&&q.method!=='HEAD'||url!=='/'){s.statusCode=404;return s.end('Not found')}
    const how=/\bbr\b/.test(q.headers['accept-encoding'])?'br':/\bgzip\b/.test(q.headers['accept-encoding'])?'gzip':null;
    const h={'content-type':'text/html; charset=utf-8','cache-control':'no-cache',etag:tag,vary:'accept-encoding','x-content-type-options':'nosniff','x-frame-options':'DENY','referrer-policy':'no-referrer','content-security-policy':POLICY};if(how)h['content-encoding']=how;
    if(q.headers['if-none-match']===tag){s.writeHead(304,h);return s.end()}s.writeHead(200,h);s.end(q.method==='HEAD'?undefined:how?packed[how]:html)});

  const hub={rooms,worlds,D,pb:D.pb,caps:D.caps,savePlace:(id,o)=>D.savePlaces([[id,o]]),savePlaces:D.savePlaces,depart:pl=>pl.world?.leave(pl),
    portal(pl,to){if(to==='race')pl.send({k:'portal'});else if(to==='region:home')visit(pl,pl.id);else if(to.startsWith('region:'))travel(pl,to.slice(7),null)},
    earn(pl,kind,key,embers=0){                       // a feat on the way. Known ones are common (somebody standing where a secret is), so look before writing. True when it was new; embers come in the same transaction
      const w=pl.won,known=kind==='stars'?(w.sky[key.split(':')[0]]||0)>>key.split(':')[1]&1:w[kind].includes(key);if(known||!D.all(()=>D.gain(pl.id,kind,key)&&(embers&&D.more(pl.id,'embers','',embers),true)))return false;refresh(pl);return true},
    trade(pl,cost,gives,made){const ok=D.trade(pl.id,cost,gives,made);if(ok)refresh(pl);return ok},
    quest(pl,k,what){const ok=what==='begin'?D.gain(pl.id,'quest',k):what==='more'?!!D.more(pl.id,'quest',k):D.quest(pl.id,k,THINGS.QUESTS[k]);if(ok)refresh(pl);return ok},
    keep(site,pl,o,cost){const id=D.build(site,o,pl.id,cost);if(!id)return null;refresh(pl);return {...o,id,by:pl.id}},
    drop(o){D.unbuild(o,THINGS.PIECES[o.kind].cost);const pl=online.get(o.by);if(pl)refresh(pl)},
    helps:(owner,me)=>!!D.home(owner)?.build&&D.mutual(owner,me)&&!D.apart(owner,me),
    embers(pl,n){D.more(pl.id,'embers','',n);refresh(pl)},
    saveRun(room,s){                                  // called the moment somebody finishes. Only times the server itself simulated ever get here
      const r=D.all(()=>hub.record(room,s));refresh(s.pl);return r},      // the run, its medals and what it unlocks: all of it or none
    record(room,s){
      const c=room.course,id=s.pl.id;if(room.mode==='hunt'){D.tally(id,c,s.caps,s.style,0);return {}}
      const w=D.addRun(id,c,s.t,s.r.helped,s.pl.wear,s.r.rec,s.r.springs);D.tally(id,c,s.caps,s.style,w.medals);
      D.gain(id,'levels',String(c));for(const k of new Set(COURSES[c].types))D.more(id,'regions',k);if(w.old!==null&&w.best)D.more(id,'records','');if(w.old!==null&&w.old-s.t>=2)D.gain(id,'chal','beat');if(!s.r.bumps)D.gain(id,'chal','clean');
      if(w.best){const told=new Set([id]);if(w.record&&w.top&&!told.has(w.top.player)){told.add(w.top.player);tell(w.top.player,'record',id,c,s.t,w.top.t,w.run)}
        for(const f of D.linked(id))if(!told.has(f)){const b=D.pb(f,c);if(b!==null&&s.t<b&&(w.old===null||w.old>=b))tell(f,'passed',id,c,s.t,b,w.run)}}
      const v=room.rival;if(v&&!v.done&&s.t<v.t){v.done=true;D.close(v.note);tell(v.by,'answered',id,c,s.t,v.t,w.run)}
      return {best:w.best,old:w.old,record:w.record,medals:w.medals,run:w.run,beat:v?s.t<v.t:undefined}},
    settle(room,l){                                   // after the race: captures of those who never finished, and ratings
      for(const s of l)if(s.t===null)D.tally(s.pl.id,room.course,s.caps,s.style,0);
      if(!room.solo&&l.length>1&&l[0].t!==null){D.win(l[0].pl.id);refresh(l[0].pl)}for(const s of l)status(s.pl);
      if(room.solo||l.length<2)return;const was=l.map(s=>s.pl.rating);
      l.forEach((s,i)=>{let d=0;l.forEach((o,j)=>{if(i!==j&&!(s.t===null&&o.t===null))d+=(i<j?1:0)-1/(1+10**((was[j]-was[i])/400))});s.pl.rating=was[i]+24*d/(l.length-1);D.rate(s.pl.id,s.pl.rating)})}};
  function tell(to,kind,by,c,t,mine,run){D.note(to,kind,by,c,t,mine,run);const p=online.get(to);if(p){p.send({k:'news',kind,name:D.player(by).name,course:c,t,mine});inbox(p)}}
  const inbox=pl=>pl.send({k:'inbox',list:D.notes(pl.id)}), friends=pl=>pl.send({k:'friends',list:D.friends(pl.id).map(f=>{const o=online.get(f.pid);return {...f,on:!!o,live:!!o?.room?.live,world:!!o?.world,home:!!D.home(f.pid)&&welcome(pl,f.pid)}})}), blocked=pl=>pl.send({k:'blocked',list:D.blocked(pl.id)});
  // after anything was earned: tell the player, and let everybody see clothes they had chosen but could not show yet
  const refresh=pl=>{pl.won=D.won(pl.id);pl.send({k:'won',won:pl.won});if(pl.look)dressUp(pl,pl.look)};
  const dressUp=(pl,look)=>{const was=JSON.stringify(pl.wear);pl.look=look;pl.wear=owned(look,pl.won);D.dress(pl.id,look);if(was!==JSON.stringify(pl.wear))pl.world?.rename(pl)};
  const store=pl=>{const s=pl.saving;pl.saving=null;if(s)try{D.keep(pl.id,s);dressUp(pl,s.fits[s.at].wear);pl.send({k:'kept',n:pl.savingN})}catch(e){console.error('Saving failed:',e)}};      // not acknowledged: the browser sends it again next time
  const out=pl=>{queue.delete(pl.wait);pl.wait=null;pl.room?.leave(pl);pl.room=null};
  const enter=(pl,room)=>{if(room.add(pl)){pl.room=room;return true}pl.send({k:'no',why:room.state==='lobby'?'That race is full.':'That race has already started. You can watch it instead.'});return false};
  const code=()=>{for(;;){const c=[...Array(4)].map(()=>'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.random()*24|0]).join('');if(![...rooms].some(r=>r.code===c))return c}};
  const open=(pl,o)=>{if(rooms.size>=C.MAX_ROOMS||stopping){pl.send({k:'no',why:'The server is full. Try again in a minute.'});return null}const r=new Room(hub,o);rooms.add(r);return r};
  const status=pl=>pl.send({k:'you',id:pl.id,code:pl.code,name:pl.name,named:pl.named,rating:Math.round(pl.rating),medals:D.medals(pl.id),wins:D.wins(pl.id),cloud:!!D.cloud(pl.id)});

  /* The shared world. A region has as many copies as it needs: you land with your party, then with friends, then in the fullest copy that has room */
  const seatOf=pid=>{for(const w of worlds){const s=w.seats.find(s=>s.pl.id===pid);if(s)return [w,s]}return null};
  function pickWorld(pl,region){
    const mates=parties.get(pl.id)?.members,pals=new Set(D.friends(pl.id).map(f=>f.pid)),score=w=>w.seats.length+(w.seats.some(s=>mates?.has(s.pl.id))?1e4:w.seats.some(s=>pals.has(s.pl.id))?1e3:0);
    const w=[...worlds].filter(w=>w.region===region&&!w.full).sort((a,b)=>score(b)-score(a))[0];if(w)return w;const shared=[...worlds].filter(w=>!w.host);if(shared.length>=C.MAX_WORLDS||ISLANDS[region].one&&shared.some(w=>w.region===region))return null;const n=new World(hub,region,C.WORLD_SIZE);worlds.add(n);return n}
  function travel(pl,region,at,into){                 // into a region, from the menu, from another region or to a party member
    const w=into||pickWorld(pl,region);if(!w)return pl.send({k:'no',why:'Every island is full. Try again in a minute.'});
    const held=seatOf(pl.id);if(held&&held[0]!==w)held[0].leave(pl);const s=w.add(pl,at);if(!s)return pl.send({k:'no',why:'That island is full.'});pl.send({k:'world',region:w.region,sum:w.sum});tellParty(pl.id)}
  /* Home islands: a copy of their own, open while somebody is on it. Who may come is the owner's choice: 0 nobody, 1 friends, 2 everybody */
  const welcome=(pl,pid)=>{const h=D.home(pid);return pid===pl.id||!!h&&!D.apart(pl.id,pid)&&(h.visit===2||h.visit===1&&D.mutual(pl.id,pid))};
  function visit(pl,pid,at){
    const fresh=pid===pl.id&&D.claimHome(pid);if(!welcome(pl,pid))return pl.send({k:'no',why:'Their island is not open to you.'});let w=[...worlds].find(w=>w.host?.pid===pid);
    if(!w){if([...worlds].filter(w=>w.host).length>=C.MAX_HOMES)return pl.send({k:'no',why:'Too many home islands are in use. Try again in a minute.'});w=new World(hub,'home',12,{pid,name:D.player(pid).name});worlds.add(w)}
    travel(pl,'home',at,w);if(!w.seats.length)w.close();home(pl);if(fresh)pl.send({k:'claimed'})}
  const home=pl=>pl.send({k:'myhome',...(D.home(pl.id)||{visit:1,build:0})});
  function tellParty(pid){const p=parties.get(pid);if(p)parties.changed(p)}
  const whereNow=pid=>{const o=online.get(pid);return !o?'offline':o.room?.live?'in a race':o.room?'waiting for a race':o.world?ISLANDS[o.world.region].name:'in the menus'};
  const parties=new Parties(pid=>{const pl=online.get(pid);if(!pl)return;const p=parties.get(pid);
    const m=JSON.stringify({k:'party',lead:p?.lead,list:p?[...p.members].map(id=>{const o=online.get(id),r=o?.room;return {pid:id,name:o?.name??D.player(id).name,at:whereNow(id),code:id!==pid&&r?.code&&r.state==='lobby'?r.code:null}}):[]});if(m!==pl.party){pl.party=m;pl.send(m)}});
  function befriend(pl,id){
    if(D.apart(pl.id,id))return pl.send({k:'no',why:'One of you has blocked the other.'});const fresh=!D.linked(pl.id).includes(id),both=(D.befriend(pl.id,id),D.mutual(pl.id,id)),o=online.get(id);
    pl.send({k:'ok',text:`${D.player(id).name} is on your friends list.${both?' You can visit each other.':' Once they add you too, you can visit each other.'}`});friends(pl);if(o&&(fresh||both)){o.send({k:'befriended',name:pl.name,both});friends(o)}}
  const said=(pl,why,text)=>pl.send(why?{k:'no',why}:{k:'ok',text});

  const ON={
    world(pl){                                        // into the world: back to a seat that is still held, or to where you were last time
      if(stopping)return;if(!pl.named)return pl.send({k:'no',why:'Choose a name first.'});if(pl.room?.live&&pl.room.seat(pl))return;
      const held=seatOf(pl.id);if(held){held[0].add(pl);return pl.send({k:'world',region:held[0].region,sum:held[0].sum})}
      const at=D.place(pl.id);pl.hp??=at?.hp;home(pl);if(at?.region==='home')return visit(pl,pl.id,at);travel(pl,Object.hasOwn(ISLANDS,at?.region)?at.region:'haven',at)},
    here:pl=>pl.world?.ready(pl), away(pl){pl.world?.leave(pl);tellParty(pl.id);pl.send({k:'away'})},
    name(pl,m){const name=cleanName(m.name);if(name!==String(m.name).normalize('NFC').trim())return pl.send({k:'named',ok:false,why:'Use up to 16 letters, digits, spaces, dots, dashes or underscores.'});claim(pl,name,true)},
    /* The same player on every device: a password for the name. What it opens is a key for that device, never anything about the password */
    password(pl,m){
      const no=why=>pl.send({k:'cloud',ok:false,why});if(!pl.named)return no('Choose a name first.');const why=doors.weak(m.pass,pl.name);if(why)return no(why);const key=pl.key;
      doors.lock(m.pass).then(([salt,pass])=>{if(over)return;D.setPass(pl.id,salt,pass,key);log('password_set',{player:pl.id});pl.send({k:'cloud',ok:true});status(pl)}).catch(e=>{if(e.busy)return no(e.message);console.error('Setting a password failed:',e);no('That did not work. Try again.')})},
    signin(pl,m){
      const no=why=>pl.send({k:'cloud',ok:false,why});if(typeof m.name!=='string'||typeof m.pass!=='string'||!m.name.trim()||!m.pass||m.pass.length>doors.LONG)return no('Type your name and your password.');
      const id=D.account(m.name.slice(0,40)),who=[[`player ${pl.id}`,8],[`name ${id??cleanName(m.name)}`,30],...(pl.from?[[`from ${pl.from}`,40]]:[])];if(!doors.may(who))return no('Too many wrong tries. Wait an hour, or use a device where you are still signed in.');
      doors.open(m.pass,id&&D.cloud(id)).then(ok=>{if(over)return;if(!ok)return no('That name and password do not go together.');doors.fine(who);const key=D.signIn(id);log('signed_in',{player:id});pl.send({k:'signed',key,name:D.player(id).name})}).catch(e=>{if(e.busy){doors.fine(who);return no(e.message)}console.error('Signing in failed:',e);no('That did not work. Try again.')})},
    signout(pl){if(D.signOut(pl.id,pl.key))pl.send({k:'signed',key:'',name:''});else pl.send({k:'cloud',ok:false,why:'Choose a password first, or nobody could open this player again.'})},
    /* What a player makes, eats and builds. life.js checks the rest: where they stand, what they have, whether it fits and whether they may */
    craft(pl,m){if(typeof m.id==='string')pl.world?.act(pl,(L,s)=>L.craft(s,m.id))}, eat(pl,m){if(typeof m.id==='string')pl.world?.act(pl,(L,s)=>L.eat(s,m.id))},
    build(pl,m){if(typeof m.kind==='string'&&int(m.x,-400,400)&&int(m.y,-40,400)&&int(m.z,-400,400)&&int(m.r,0,3))pl.world?.act(pl,(L,s)=>L.build(s,{kind:m.kind,x:m.x,y:m.y,z:m.z,r:m.r}))},
    unbuild(pl,m){if(int(m.id,1,1e12))pl.world?.act(pl,(L,s)=>L.unbuild(s,m.id))},
    visit(pl,m){if(pl.room?.live||!pl.named||stopping||Date.now()-(pl.jumped||0)<1000)return;pl.jumped=Date.now();const id=m.pid===undefined?pl.id:m.pid;if(int(id,1,1e12))visit(pl,id)},
    homeset(pl,m){                                    // who may come and who may help. Whoever is no longer welcome is sent back to First Light
      if(!int(m.visit,0,2)||!int(m.build,0,1))return;D.claimHome(pl.id);D.openHome(pl.id,m.visit,m.build);home(pl);const w=[...worlds].find(w=>w.host?.pid===pl.id);if(w)for(const s of [...w.seats])if(!welcome(s.pl,pl.id)){travel(s.pl,'haven',null);s.pl.send({k:'no',why:'This island was closed to visitors.'})}},
    quest(pl,m){if(typeof m.id==='string')pl.world?.act(pl,(L,s)=>L.quest(s,m.id))},
    use(pl,m){if(['chest','bell','node','fish'].includes(m.what)&&int(m.i,0,2**32-1))pl.world?.use(pl,m.what,m.i)},
    form(pl,m){pl.world?.form(pl,m.show)},
    greet(pl,m){if(int(m.pid,1,1e12)&&!D.apart(pl.id,m.pid))pl.world?.greet(pl,m.pid)},
    duo(pl,m){if(!int(m.pid,1,1e12))return;if(D.apart(pl.id,m.pid))return pl.send({k:'no',why:'One of you has blocked the other.'});pl.world?.duo(pl,m.pid)}, part(pl){pl.world?.part(pl.world.seat(pl))},
    invite(pl,m){const o=int(m.pid,1,1e12)&&online.get(m.pid);if(!o||!(pl.world&&pl.world===o.world||D.friends(pl.id).some(f=>f.pid===m.pid)))return pl.send({k:'no',why:'They are not here any more.'});if(D.apart(pl.id,m.pid))return pl.send({k:'no',why:'One of you has blocked the other.'});
      if(Date.now()-(pl.asked||0)<1000)return;pl.asked=Date.now();const why=parties.invite(pl.id,m.pid);if(!why)o.send({k:'invited',pid:pl.id,name:pl.name});said(pl,why,`Invitation sent to ${o.name}.`)},
    accept(pl,m){if(int(m.pid,1,1e12)){const why=parties.accept(pl.id,m.pid);if(why)pl.send({k:'no',why})}},
    quit:pl=>parties.leave(pl.id), kick(pl,m){if(int(m.pid,1,1e12))parties.kick(pl.id,m.pid)},
    spawn(pl){if(pl.world?.region==='wilds'&&!stopping)travel(pl,'haven',null)},      // out of the endless land without looking for the portal
    goto(pl,m){                                       // to somebody's side. Being in one party, or being each other's friend, is what gives consent
      const id=m.pid;if(!int(id,1,1e12)||pl.room?.live||!pl.named)return;if(!parties.together(pl.id,id)&&!D.mutual(pl.id,id)||D.apart(pl.id,id))return pl.send({k:'no',why:'You can visit party members, and friends who have added you too.'});const f=seatOf(id);if(!f)return pl.send({k:'no',why:'They are not in the world right now.'});if(f[0].host&&!welcome(pl,f[0].host.pid))return pl.send({k:'no',why:'That island is not open to you.'});
      if(f[0]===pl.world){const s=f[0].seat(pl);if(Date.now()-(pl.jumped||0)>2000){pl.jumped=Date.now();f[0].put(s,f[1].safe)}}else travel(pl,f[0].region,f[1].safe,f[0])},
    /* Talking and keeping the peace */
    say(pl,m){
      if(!pl.named)return pl.send({k:'no',why:'Choose a name first.'});const party=m.to==='party',p=parties.get(pl.id),room=pl.room?.seat(pl)&&pl.room;if(party&&!p)return pl.send({k:'no',why:'You are not in a party.'});
      const to=party?[...p.members].map(id=>online.get(id)).filter(Boolean):room?.live?room.seats.filter(s=>!s.out).map(s=>s.pl):pl.world?pl.world.hears(pl):[];if(!to.length)return;
      const r=chat.take(pl,m.text);if(r.hush){pl.muted=r.hush;D.hush(pl.id,r.hush);log('chat_paused',{player:pl.id})}if(r.why)return pl.send({k:'hushed',why:r.why});if(!r.text)return;
      const o=JSON.stringify({k:'said',pid:pl.id,name:pl.name,text:r.text,to:party?'party':'near'});for(const q of to)if(q===pl||!D.apart(pl.id,q.id))q.send(o)},
    block(pl,m){if(!int(m.pid,1,1e12)||m.pid===pl.id||!D.player(m.pid)||D.blocked(pl.id).length>=500)return;D.block(pl.id,m.pid);pl.send({k:'ok',text:`${D.player(m.pid).name} is blocked: no chat, invitations or visits between you.`});blocked(pl);friends(pl)},
    unblock(pl,m){if(int(m.pid,1,1e12)){D.unblock(pl.id,m.pid);blocked(pl)}}, blocked,
    report(pl,m){                                     // kept for the owner of the server: see moderate.js
      if(!int(m.pid,1,1e12)||m.pid===pl.id||!['chat','name'].includes(m.why)||!D.player(m.pid))return;if(D.reported(pl.id,Date.now()-36e5)>=5)return pl.send({k:'no',why:'You have sent several reports already. Try again later.'});
      D.report(pl.id,m.pid,m.why,chat.said(m.pid));log('report',{about:m.pid,why:m.why});if(Date.now()-told>6e4){told=Date.now();tellOwner(C,'Ghost Route: a player was reported. To read it, run: node --no-warnings moderate.js reports').catch(e=>console.error('Nobody was told of the report:',e.message))}pl.send({k:'ok',text:'Thank you. The report was sent.'})},
    save(pl,m){                                       // outfits and settings. Several changes in quick succession are written once
      const s=cleanSave(m);if(!s)return;pl.savingN=int(m.n,0,1e9)?m.n:0;pl.saving=s;pl.timer??=setTimeout(()=>{pl.timer=null;store(pl)},250)},
    friendly(pl,m){if(int(m.pid,1,1e12)&&m.pid!==pl.id&&pl.world?.seat({id:m.pid}))befriend(pl,m.pid)},
    ping:(pl,m)=>pl.send({k:'pong',c:+m.c||0,s:performance.now()}),
    i:(pl,m)=>(pl.room?.live?pl.room:pl.world)?.input(pl,m),
    me(pl,m){if(m.wear)dressUp(pl,cleanWear(m.wear));const n=cleanName(m.name);if(n&&n!==pl.name)claim(pl,n);else status(pl);if(pl.room&&!pl.room.live)pl.room.lobby()},
    queue(pl,m){if(!['race','hunt'].includes(m.mode))return;out(pl);if(stopping)return;pl.wait={pl,mode:m.mode,course:int(m.course,0,COURSES.length-1)?m.course:-1,since:Date.now()};queue.add(pl.wait);waiting()},
    leave(pl){out(pl);pl.send({k:'left'});tellParty(pl.id)},
    create(pl,m){if(!['race','hunt'].includes(m.mode)||!int(m.course,0,COURSES.length-1))return;out(pl);const r=open(pl,{mode:m.mode,course:m.course,code:code()});if(r&&enter(pl,r))tellParty(pl.id)},
    partyrace(pl,m){                                  // the leader takes the whole party into one race. Everybody is told and has a few seconds to say no, which is leaving the lobby
      const p=parties.get(pl.id);if(!p||p.lead!==pl.id||stopping||pl.room?.live||!['race','hunt'].includes(m.mode)||!int(m.course,0,COURSES.length-1)||Date.now()-(pl.called||0)<CALL)return;
      const l=[...p.members].map(id=>online.get(id)).filter(o=>o&&o!==pl&&(!o.room||!o.room.live&&o.room===pl.room));if(!l.length)return pl.send({k:'no',why:'Nobody else in your party is free right now.'});
      pl.called=Date.now();for(const o of [pl,...l])out(o);const r=open(pl,{mode:m.mode,course:m.course,code:code()});if(!r)return;for(const o of [pl,...l])enter(o,r);r.all({k:'partyrace',by:pl.id,name:pl.name,mode:r.mode,course:r.course,secs:CALL/1000});tellParty(pl.id);
      setTimeout(()=>{if(r.state==='lobby'&&r.host===pl.id)r.load()},CALL).unref()},
    join(pl,m){const c=String(m.code||'').toUpperCase().slice(0,4),r=[...rooms].find(r=>r.code&&r.code===c);if(!r)return pl.send({k:'no',why:'No race with that code.'});if(pl.room===r)return;out(pl);enter(pl,r)},
    course(pl,m){const r=pl.room;if(r&&r.host===pl.id&&r.state==='lobby'&&!r.quick&&!r.solo&&int(m.course,0,COURSES.length-1)&&['race','hunt'].includes(m.mode)){r.course=m.course;r.mode=m.mode;if(typeof m.two==='boolean')r.two=m.two;r.lobby()}},
    start(pl){const r=pl.room;if(r&&r.host===pl.id&&(!r.quick))r.load()},
    ready:pl=>pl.room?.ready(pl),
    ghostrace(pl,m){                                  // race up to three recordings: anybody's runs, a challenge, or the house ghost of a route
      let l=[],course=m.course,note=null;
      if(m.note!==undefined){note=int(m.note,1,1e12)&&D.noteOf(m.note,pl.id);if(!note)return}
      if(m.runs!==undefined||note){const ids=note?[note.run]:m.runs;if(!Array.isArray(ids)||!ids.length||ids.length>3||new Set(ids).size<ids.length||!ids.every(i=>int(i,1,1e12)))return;
        l=ids.map(D.run);if(l.some(r=>!r?.rec))return pl.send({k:'no',why:'That recording is no longer kept.'});course=l[0].course;if(l.some(r=>r.course!==course))return}
      else if(!int(course,0,COURSES.length-1))return;
      const route=['street','high','cut'].find(k=>k===m.route)||'street',h=l.length?l.map(r=>({name:r.name,wear:JSON.parse(r.wear||'{}'),t:r.t,r:JSON.parse(r.rec)})):[{name:'House ghost',t:COURSES[course].times[route],r:COURSES[course].bots[route]}];
      out(pl);const q=open(pl,{mode:'ghost',course,solo:true,phantoms:h,rival:note&&note.kind==='challenge'&&!note.done?{note:note.id,by:note.by,t:note.t}:null});if(q&&enter(pl,q))q.load()},
    watch(pl,m){const r=[...rooms].find(r=>r.live&&(m.code?r.code===String(m.code).toUpperCase():!r.solo&&!r.code&&r.seats.some(s=>s.pl.id===m.pid)||m.pid&&D.friends(pl.id).some(f=>f.pid===m.pid)&&r.seats.some(s=>s.pl.id===m.pid)));
      if(!r||r.viewers.size>=50)return pl.send({k:'no',why:'That race is over or cannot be watched.'});out(pl);hub.depart(pl);pl.room=r;r.viewers.add(pl);pl.send({k:'load',course:r.course,mode:r.mode,watch:true})},
    live:pl=>pl.send({k:'live',on:online.size,list:[...rooms].filter(r=>r.live&&!r.code&&!r.solo).slice(0,30).map(r=>({course:r.course,mode:r.mode,t:Math.max(0,r.T/120),pid:r.seats.find(s=>!s.out)?.pl.id,names:r.seats.filter(s=>!s.out).map(s=>s.pl.name)}))}),
    board(pl,m){if(int(m.course,0,COURSES.length-1)&&['me','friends','global','week','caps','style'].includes(m.tab))pl.send({k:'board',course:m.course,tab:m.tab,help:m.help,list:D.board(m.course,m.tab,m.help,pl.id)})},
    marks(pl,m){if(!int(m.course,0,COURSES.length-1))return;const t=D.top(m.course);pl.send({k:'marks',course:m.course,me:D.pb(pl.id,m.course),top:t&&{t:t.t,name:D.player(t.player).name},friends:D.board(m.course,'friends',null,pl.id).filter(r=>r.pid!==pl.id).slice(0,3).map(r=>({name:r.name,t:r.v}))})},
    friends, inbox(pl){D.seen(pl.id);inbox(pl)},
    friend(pl,m){const f=D.byCode(String(m.code||'').toUpperCase().slice(0,6));if(!f||f.id===pl.id)return pl.send({k:'no',why:f?'That is your own code.':'No player with that code.'});befriend(pl,f.id)},
    unfriend(pl,m){if(int(m.pid,1,1e12)){D.unfriend(pl.id,m.pid);friends(pl)}},
    challenge(pl,m){                                  // send my best run on a course to somebody
      if(!int(m.course,0,COURSES.length-1)||!int(m.pid,1,1e12)||m.pid===pl.id||!D.player(m.pid)||D.apart(pl.id,m.pid))return;const r=D.myRun(pl.id,m.course);if(!r)return pl.send({k:'no',why:'Finish this course first, then send your time.'});
      if(D.sent(pl.id,Date.now()-36e5)>=20)return pl.send({k:'no',why:'That is a lot of challenges. Wait a while before sending more.'});tell(m.pid,'challenge',pl.id,m.course,r.t,D.pb(m.pid,m.course),r.id);pl.send({k:'ok',text:'Challenge sent.'})},
    emote(pl,m){if(!mayEmote(m.id,pl.won)&&!(m.id==='sit'&&pl.world?.byFire(pl)))return;const s=pl.room?.live&&pl.room.seat(pl);if(!s)return pl.world?.emote(pl,m.id);if(EMOTES[m.id][2].duo)return;
      const p=s.r.p;if(p.ground&&p.y>ROOF-1)hub.earn(pl,'secrets','roof');pl.room.all({k:'emote',id:s.id,e:m.id})},
  };
  function claim(pl,name,told){                       // told: the player pressed a button and waits for a plain answer
    const why=D.claim(pl.id,name);if(!why){pl.name=name;pl.named=true;pl.world?.rename(pl);tellParty(pl.id)}
    status(pl);if(told)pl.send({k:'named',ok:!why,why});else if(why)pl.send({k:'no',why})}
  /* New identities per address. Behind a proxy every address looks the same, so without TRUST_PROXY a forwarded request is not counted at all */
  const fresh=new Map(),addressOf=req=>{const via=req.headers['x-forwarded-for'];return via?C.TRUST_PROXY?String(via).split(',').at(-1).trim():null:req.socket.remoteAddress};
  const mayStart=at=>{if(!at)return true;const n=fresh.get(at)||0;if(n>=C.NEW_PER_HOUR)return false;fresh.set(at,n+1);return true};
  const waiting=()=>{for(const w of queue)w.pl.send({k:'queue',mode:w.mode,course:w.course,n:[...queue].filter(q=>q.mode===w.mode).length,since:Math.round((Date.now()-w.since)/1000)})};

  const wss=new WebSocketServer({server:web,path:'/ws',maxPayload:8192,verifyClient:({req})=>{const o=req.headers.origin;if(!o)return true;try{return new URL(o).host===req.headers.host}catch{return false}}});    // other sites may not use a player's session
  wss.on('connection',(ws,req)=>{
    if(wss.clients.size>C.MAX_PLAYERS*2+20)return ws.close(4003,'Full');let pl=null,budget=240,at=performance.now();ws.alive=true;ws.on('pong',()=>ws.alive=true);ws.on('error',()=>{});const late=setTimeout(()=>pl||ws.close(),1e4);
    ws.on('message',raw=>{sum.in++;try{got(raw)}catch(e){console.error('A message failed:',e)}});
    const got=raw=>{
      const now=performance.now();budget=Math.min(240,budget+(now-at)*.12);at=now;let m;try{m=JSON.parse(raw)}catch{}budget-=costOf(m?.k);if(budget<0)return ws.close(1008,'Too many messages');if(!m||typeof m!=='object'||typeof m.k!=='string')return;
      if(!pl){if(m.k!=='hello')return;const known=D.known(m.key);if(stopping)return ws.close(1012,'Restarting');
        if(online.size>=C.MAX_PLAYERS&&!known||online.size>=C.MAX_PLAYERS*1.1)return ws.close(4003,'Full');if(!known&&!mayStart(addressOf(req)))return ws.close(4004,'Too many new players from here');
        const until=known&&D.known(m.key).banned;if(until>Date.now())return ws.close(4005,String(until));const d=D.login(m.key),old=online.get(d.id);pl=old||{id:d.id,code:d.code,name:d.name,named:!!d.uname,wear:null,look:cleanWear(JSON.parse(d.wear||'{}')),won:D.won(d.id),muted:d.muted,rating:d.rating,room:null,world:null,wait:null};
        if(old){old.ws.close(4001,'Opened in another window');old.party=null}pl.ws=ws;pl.on=true;pl.key=d.secret;pl.from=addressOf(req);pl.bin=m.bin===1;
        pl.send=(o,skip)=>{const w=pl.ws;if(w.readyState!==1||skip&&w.bufferedAmount>3e4)return false;if(w.bufferedAmount>4e6){w.terminate();return false}sum.out++;w.send(typeof o==='string'||ArrayBuffer.isView(o)?o:JSON.stringify(o));return true};
        for(const r of rooms){const s=r.live&&r.seats.find(s=>s.pl.id===pl.id&&!s.out);if(s){s.pl=pl;pl.room=r}}       // back in the race they dropped out of
        online.set(pl.id,pl);dressUp(pl,m.wear?cleanWear(m.wear):pl.look);clearTimeout(late);const n=cleanName(m.name);if(n&&!pl.named&&!D.claim(pl.id,n)){pl.name=n;pl.named=true}       // the name this browser used before names were unique, if it is still free
        pl.send({k:'welcome',v:tag,key:d.secret,courses:COURSES.map(c=>({name:c.name,seed:c.seed,level:c.level,rain:c.geo.rain,sum:c.sum,goals:D.goals(c),house:c.times}))});pl.send({k:'won',won:pl.won});pl.send({k:'saves',saves:D.kept(pl.id)});status(pl);inbox(pl);parties.here(pl.id,true);
        if(pl.room?.live&&pl.room.seat(pl))pl.send({k:'load',course:pl.room.course,mode:pl.room.mode,back:true});return}
      if(pl.ws!==ws||!Object.hasOwn(ON,m.k))return;try{ON[m.k](pl,m)}catch(e){console.error('Message',m.k,'failed:',e)}};
    ws.on('close',()=>{clearTimeout(late);if(over||!pl||pl.ws!==ws)return;pl.on=false;clearTimeout(pl.timer);pl.timer=null;store(pl);online.delete(pl.id);queue.delete(pl.wait);pl.wait=null;pl.room?.leave(pl,true);pl.world?.leave(pl,true);parties.here(pl.id,false)});
  });
  const loop=setInterval(()=>{const now=performance.now();pulse.beat(now);for(const r of rooms)try{r.run(now)}catch(e){console.error('Race stopped:',e);r.all({k:'no',why:'The race stopped because of a server error.'});r.close()}
    for(const w of worlds)try{w.run(now)}catch(e){console.error('World stopped:',e);w.all({k:'lost'});w.close()}      // places are saved, and every browser asks to come back
    const took=performance.now()-now;load.avg+=(took-load.avg)*.01;load.max=Math.max(load.max*.9995,took)},8);
  const slow=setInterval(()=>{for(const g of match(queue,Date.now())){const r=open(g.players[0],{mode:g.mode,course:g.course,quick:true});if(!r)break;for(const pl of g.players){queue.delete(pl.wait);pl.wait=null;enter(pl,r)}r.load()}waiting();
    for(const r of rooms)if(r.state==='lobby'&&r.seats.every(s=>!s.pl.on))r.close();parties.tidy();for(const p of new Set(parties.of.values()))parties.changed(p)},1000);
  /* moderate.js writes to the same database: notice it, and act on whoever is online */
  let seen=D.touched();const watch=setInterval(()=>{try{const v=D.touched();if(v===seen)return;seen=v;
    for(const pl of [...online.values()]){const s=D.standing(pl.id);pl.muted=s.muted;if(s.banned>Date.now()){pl.ws.close(4005,String(s.banned));continue}if(s.name!==pl.name){pl.name=s.name;pl.named=!!s.uname;pl.world?.rename(pl);status(pl)}}}catch(e){console.error('Checking for moderation failed:',e)}},2000);
  let away='';                                       // the newest backup that has reached the other place; one that did not is tried again within the hour
  const backup=async()=>{try{const f=await D.backup();if(f)log('backup',{file:path.basename(f)});const last=C.BACKUP_URL&&openStore.backups(file)[0];if(last&&last!==away){const bytes=await sendBackup(last,C);away=last;sum.sent=Date.now();log('backup_sent',{file:path.basename(last),bytes})}}catch(e){console.error('The backup failed:',e.message)}};backup();
  const hourly=setInterval(()=>{fresh.clear();doors.clear();backup()},36e5);
  const beat=setInterval(()=>{for(const ws of wss.clients){if(!ws.alive){ws.terminate();continue}ws.alive=false;ws.ping()}},15e3);
  function close(){for(const w of [...worlds])w.close();for(const pl of online.values()){clearTimeout(pl.timer);store(pl)}for(const t of [loop,slow,beat,hourly,watch])clearInterval(t);for(const ws of wss.clients)ws.terminate();wss.close();web.close();over=true;D.db.close()}
  /* Stopping on purpose: nothing new starts, places are saved, everybody is told, and races get a few seconds to finish */
  const stop=()=>shut??=(async()=>{stopping=true;log('stopping',{players:online.size,races:rooms.size});for(const w of queue)w.pl.wait=null;queue.clear();for(const w of worlds)w.save();
    const bye=JSON.stringify({k:'bye'});for(const pl of online.values())pl.send(bye);for(const end=Date.now()+C.DRAIN_SECONDS*1000;Date.now()<end&&[...rooms].some(r=>r.live&&r.seats.some(s=>!s.out&&!s.lost));)await new Promise(f=>setTimeout(f,100));
    for(const w of worlds)w.save();for(const ws of wss.clients)ws.close(1012,'Restarting');await new Promise(f=>setTimeout(f,200));close();log('stopped')})();
  return new Promise(ok=>web.listen(port,()=>ok({port:web.address().port,D,rooms,worlds,parties,online,queue,close,stop})));
}
module.exports={serve,match,cleanName,cleanWear};
if(require.main===module){
  if(require('fs').existsSync('.env'))process.loadEnvFile();          // not --env-file-if-exists: with --watch, Node 22 stops when there is no .env
  let c;try{c=config()}catch(e){console.error(e.message);process.exit(1)}
  serve().then(s=>{log('started',{port:s.port,mode:c.PRODUCTION?'production':'development'});if(!c.PRODUCTION)console.log(`Open http://localhost:${s.port} . For more players on this computer, add ?as=2, ?as=3 and so on`);
    for(const sig of ['SIGTERM','SIGINT'])process.on(sig,()=>s.stop().then(()=>process.exit(0)))},e=>{console.error('Could not start:',e.message);process.exit(1)});
  process.on('uncaughtException',e=>{console.error('Unexpected error:',e);process.exit(1)})}
