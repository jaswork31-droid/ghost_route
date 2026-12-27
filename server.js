// Ghost Route online: serves the game and runs its races.  node server.js   (PORT, DATA_DIR)
const http=require('http'),path=require('path'),fs=require('fs'),zlib=require('zlib'),{WebSocketServer}=require('ws');
const {page,COURSES}=require('./sim'),{Room}=require('./room'),openStore=require('./store');
const MODES=['race','ghost','hunt'], MAXROOMS=+process.env.MAX_ROOMS||60, int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
const cleanName=v=>typeof v==='string'?v.normalize('NFC').replace(/[^\p{L}\p{N} _.\-]/gu,'').replace(/\s+/g,' ').trim().slice(0,16):'';
const cleanWear=w=>{const o={};if(w&&typeof w==='object'&&!Array.isArray(w))for(const [k,v] of Object.entries(w).slice(0,32))if(/^[a-zA-Z]{1,12}$/.test(k)&&typeof v==='string'&&/^[\w-]{1,24}$/.test(v))o[k]=v;return o};

/* Matchmaking: whoever has waited longest is matched first, with players of a similar rating. The longer the wait, the wider the net */
function match(queue,now){
  const l=[...queue].sort((a,b)=>a.since-b.since),out=[],taken=new Set();
  for(const a of l){if(taken.has(a))continue;const wait=(now-a.since)/1000,reach=150+wait*40,g=[a,...l.filter(b=>b!==a&&!taken.has(b)&&b.mode===a.mode&&Math.abs(b.pl.rating-a.pl.rating)<=reach).slice(0,7)];
    if(g.length===8||g.length>=4&&wait>=6||g.length>=2&&wait>=14){g.forEach(q=>taken.add(q));const picks=g.map(q=>q.course).filter(c=>c>=0);out.push({mode:a.mode,course:picks.length?picks[Math.random()*picks.length|0]:Math.random()*COURSES.length|0,players:g.map(q=>q.pl)})}}
  return out}

function serve({port=+process.env.PORT||8080,data=process.env.DATA_DIR||path.join(__dirname,'data'),html:source=page}={}){
  if(data!==':memory:')fs.mkdirSync(data,{recursive:true});
  const D=openStore(data===':memory:'?data:path.join(data,'ghost-route.db')),rooms=new Set(),online=new Map(),queue=new Set();
  const html=Buffer.from(source.replace(/<html/,'<html data-online')),packed={br:zlib.brotliCompressSync(html,{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:5}}),gzip:zlib.gzipSync(html)},tag='"'+require('crypto').createHash('sha256').update(html).digest('hex').slice(0,16)+'"';
  const web=http.createServer((q,s)=>{const url=q.url.split('?')[0];
    if(url==='/health')return s.end('ok');if(q.method!=='GET'&&q.method!=='HEAD'||url!=='/'){s.statusCode=404;return s.end('Not found')}
    const how=/\bbr\b/.test(q.headers['accept-encoding'])?'br':/\bgzip\b/.test(q.headers['accept-encoding'])?'gzip':null;
    const h={'content-type':'text/html; charset=utf-8','cache-control':'no-cache',etag:tag,vary:'accept-encoding','x-content-type-options':'nosniff','x-frame-options':'DENY','referrer-policy':'no-referrer'};if(how)h['content-encoding']=how;
    if(q.headers['if-none-match']===tag){s.writeHead(304,h);return s.end()}s.writeHead(200,h);s.end(q.method==='HEAD'?undefined:how?packed[how]:html)});

  const hub={rooms,D,pb:D.pb,caps:D.caps,
    saveRun(room,s){                                  // called the moment somebody finishes. Only times the server itself simulated ever get here
      const c=room.course,id=s.pl.id;if(room.mode==='hunt'){D.tally(id,c,s.caps,s.style,0);return {}}
      const w=D.addRun(id,c,s.t,s.r.helped,s.pl.wear,s.r.rec,s.r.springs);D.tally(id,c,s.caps,s.style,w.medals);
      if(w.best){const told=new Set([id]);if(w.record&&w.top&&!told.has(w.top.player)){told.add(w.top.player);tell(w.top.player,'record',id,c,s.t,w.top.t,w.run)}
        for(const f of D.linked(id))if(!told.has(f)){const b=D.pb(f,c);if(b!==null&&s.t<b&&(w.old===null||w.old>=b))tell(f,'passed',id,c,s.t,b,w.run)}}
      const v=room.rival;if(v&&!v.done&&s.t<v.t){v.done=true;D.close(v.note);tell(v.by,'answered',id,c,s.t,v.t,w.run)}
      return {best:w.best,old:w.old,record:w.record,medals:w.medals,run:w.run,beat:v?s.t<v.t:undefined}},
    settle(room,l){                                   // after the race: captures of those who never finished, and ratings
      for(const s of l)if(s.t===null)D.tally(s.pl.id,room.course,s.caps,s.style,0);
      if(!room.solo&&l.length>1&&l[0].t!==null)D.win(l[0].pl.id);for(const s of l)status(s.pl);
      if(room.solo||l.length<2)return;const was=l.map(s=>s.pl.rating);
      l.forEach((s,i)=>{let d=0;l.forEach((o,j)=>{if(i!==j&&!(s.t===null&&o.t===null))d+=(i<j?1:0)-1/(1+10**((was[j]-was[i])/400))});s.pl.rating=was[i]+24*d/(l.length-1);D.rate(s.pl.id,s.pl.rating)})}};
  function tell(to,kind,by,c,t,mine,run){D.note(to,kind,by,c,t,mine,run);const p=online.get(to);if(p){p.send({k:'news',kind,name:D.player(by).name,course:c,t,mine});inbox(p)}}
  const inbox=pl=>pl.send({k:'inbox',list:D.notes(pl.id)}), friends=pl=>pl.send({k:'friends',list:D.friends(pl.id).map(f=>{const o=online.get(f.pid);return {...f,on:!!o,live:!!o?.room?.live}})});
  const out=pl=>{queue.delete(pl.wait);pl.wait=null;pl.room?.leave(pl);pl.room=null};
  const enter=(pl,room)=>{if(room.add(pl)){pl.room=room;return true}pl.send({k:'no',why:room.state==='lobby'?'That race is full.':'That race has already started. You can watch it instead.'});return false};
  const code=()=>{for(;;){const c=[...Array(4)].map(()=>'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.random()*24|0]).join('');if(![...rooms].some(r=>r.code===c))return c}};
  const open=(pl,o)=>{if(rooms.size>=MAXROOMS){pl.send({k:'no',why:'The server is full. Try again in a minute.'});return null}const r=new Room(hub,o);rooms.add(r);return r};
  const status=pl=>pl.send({k:'you',id:pl.id,code:pl.code,name:pl.name,rating:Math.round(pl.rating),medals:D.medals(pl.id),wins:D.wins(pl.id)});

  const ON={
    ping:(pl,m)=>pl.send({k:'pong',c:+m.c||0,s:performance.now()}),
    i:(pl,m)=>pl.room?.input(pl,m),
    me(pl,m){pl.name=cleanName(m.name)||pl.name;pl.wear=cleanWear(m.wear);D.rename(pl.id,pl.name,pl.wear);status(pl);if(pl.room&&!pl.room.live)pl.room.lobby()},
    queue(pl,m){if(!['race','hunt'].includes(m.mode))return;out(pl);pl.wait={pl,mode:m.mode,course:int(m.course,0,COURSES.length-1)?m.course:-1,since:Date.now()};queue.add(pl.wait);waiting()},
    leave(pl){out(pl);pl.send({k:'left'})},
    create(pl,m){if(!['race','hunt'].includes(m.mode)||!int(m.course,0,COURSES.length-1))return;out(pl);const r=open(pl,{mode:m.mode,course:m.course,code:code()});if(r)enter(pl,r)},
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
      if(!r||r.viewers.size>=50)return pl.send({k:'no',why:'That race is over or cannot be watched.'});out(pl);pl.room=r;r.viewers.add(pl);pl.send({k:'load',course:r.course,mode:r.mode,watch:true})},
    live:pl=>pl.send({k:'live',on:online.size,list:[...rooms].filter(r=>r.live&&!r.code&&!r.solo).slice(0,30).map(r=>({course:r.course,mode:r.mode,t:Math.max(0,r.T/120),pid:r.seats.find(s=>!s.out)?.pl.id,names:r.seats.filter(s=>!s.out).map(s=>s.pl.name)}))}),
    board(pl,m){if(int(m.course,0,COURSES.length-1)&&['me','friends','global','week','caps','style'].includes(m.tab))pl.send({k:'board',course:m.course,tab:m.tab,help:m.help,list:D.board(m.course,m.tab,m.help,pl.id)})},
    marks(pl,m){if(!int(m.course,0,COURSES.length-1))return;const t=D.top(m.course);pl.send({k:'marks',course:m.course,me:D.pb(pl.id,m.course),top:t&&{t:t.t,name:D.player(t.player).name},friends:D.board(m.course,'friends',null,pl.id).filter(r=>r.pid!==pl.id).slice(0,3).map(r=>({name:r.name,t:r.v}))})},
    friends, inbox(pl){D.seen(pl.id);inbox(pl)},
    friend(pl,m){const f=D.byCode(String(m.code||'').toUpperCase().slice(0,6));if(!f||f.id===pl.id)return pl.send({k:'no',why:f?'That is your own code.':'No player with that code.'});D.befriend(pl.id,f.id);friends(pl)},
    unfriend(pl,m){if(int(m.pid,1,1e12)){D.unfriend(pl.id,m.pid);friends(pl)}},
    challenge(pl,m){                                  // send my best run on a course to somebody
      if(!int(m.course,0,COURSES.length-1)||!int(m.pid,1,1e12)||m.pid===pl.id||!D.player(m.pid))return;const r=D.myRun(pl.id,m.course);if(!r)return pl.send({k:'no',why:'Finish this course first, then send your time.'});
      if(D.sent(pl.id,Date.now()-36e5)>=20)return pl.send({k:'no',why:'That is a lot of challenges. Wait a while before sending more.'});tell(m.pid,'challenge',pl.id,m.course,r.t,D.pb(m.pid,m.course),r.id);pl.send({k:'ok',text:'Challenge sent.'})},
    emote(pl,m){const s=pl.room?.live&&pl.room.seat(pl);if(s&&/^\w{1,12}$/.test(m.id))pl.room.all({k:'emote',id:s.id,e:m.id})},
  };
  const waiting=()=>{for(const w of queue)w.pl.send({k:'queue',mode:w.mode,course:w.course,n:[...queue].filter(q=>q.mode===w.mode).length,since:Math.round((Date.now()-w.since)/1000)})};

  const wss=new WebSocketServer({server:web,path:'/ws',maxPayload:8192,verifyClient:({req})=>{const o=req.headers.origin;if(!o)return true;try{return new URL(o).host===req.headers.host}catch{return false}}});    // other sites may not use a player's session
  wss.on('connection',ws=>{
    let pl=null,budget=240,at=performance.now();ws.alive=true;ws.on('pong',()=>ws.alive=true);ws.on('error',()=>{});const late=setTimeout(()=>pl||ws.close(),1e4);
    ws.on('message',(raw,bin)=>{
      const now=performance.now();budget=Math.min(240,budget+(now-at)*.12);at=now;if(--budget<0)return ws.close(1008,'Too many messages');
      let m;try{m=JSON.parse(raw)}catch{return}if(!m||typeof m!=='object'||typeof m.k!=='string')return;
      if(!pl){if(m.k!=='hello')return;const d=D.login(m.key),old=online.get(d.id);pl=old||{id:d.id,code:d.code,name:d.name,wear:JSON.parse(d.wear||'{}'),rating:d.rating,room:null,wait:null};
        if(old)old.ws.close(4001,'Opened in another window');pl.ws=ws;pl.on=true;
        pl.send=(o,skip)=>{const w=pl.ws;if(w.readyState!==1||skip&&w.bufferedAmount>2e5)return;if(w.bufferedAmount>4e6)return w.terminate();w.send(typeof o==='string'?o:JSON.stringify(o))};
        for(const r of rooms){const s=r.live&&r.seats.find(s=>s.pl.id===pl.id&&!s.out);if(s){s.pl=pl;pl.room=r}}       // back in the race they dropped out of
        online.set(pl.id,pl);pl.name=cleanName(m.name)||pl.name;pl.wear=cleanWear(m.wear);D.rename(pl.id,pl.name,pl.wear);clearTimeout(late);
        pl.send({k:'welcome',v:tag,key:d.secret,courses:COURSES.map(c=>({name:c.name,seed:c.seed,level:c.level,rain:c.geo.rain,sum:c.sum,goals:D.goals(c),house:c.times}))});status(pl);inbox(pl);
        if(pl.room?.live&&pl.room.seat(pl))pl.send({k:'load',course:pl.room.course,mode:pl.room.mode,back:true});return}
      if(pl.ws!==ws||!Object.hasOwn(ON,m.k))return;try{ON[m.k](pl,m)}catch(e){console.error('Message',m.k,'failed:',e)}});
    ws.on('close',()=>{clearTimeout(late);if(!pl||pl.ws!==ws)return;pl.on=false;online.delete(pl.id);queue.delete(pl.wait);pl.wait=null;pl.room?.leave(pl,true)});
  });
  const loop=setInterval(()=>{const now=performance.now();for(const r of rooms)try{r.run(now)}catch(e){console.error('Race stopped:',e);r.all({k:'no',why:'The race stopped because of a server error.'});r.close()}},8);
  const slow=setInterval(()=>{for(const g of match(queue,Date.now())){const r=open(g.players[0],{mode:g.mode,course:g.course,quick:true});if(!r)break;for(const pl of g.players){queue.delete(pl.wait);pl.wait=null;enter(pl,r)}r.load()}waiting();
    for(const r of rooms)if(r.state==='lobby'&&r.seats.every(s=>!s.pl.on))r.close()},1000);
  const beat=setInterval(()=>{for(const ws of wss.clients){if(!ws.alive){ws.terminate();continue}ws.alive=false;ws.ping()}},15e3);
  return new Promise(ok=>web.listen(port,()=>ok({port:web.address().port,D,rooms,online,queue,close(){clearInterval(loop);clearInterval(slow);clearInterval(beat);for(const ws of wss.clients)ws.terminate();wss.close();web.close();D.db.close()}})));
}
module.exports={serve,match,cleanName,cleanWear};
if(require.main===module)serve().then(s=>console.log('Ghost Route is on http://localhost:'+s.port));
