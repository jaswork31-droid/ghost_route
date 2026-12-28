// node test_online.js : the online rules, first on a room without sockets, then over real ones with lag. About 50 s
const assert=require('assert'),WebSocket=require('ws'),{serve,match,cleanName,cleanWear}=require('../server'),{Room}=require('../room'),{COURSES,openSim}=require('../sim'),{bot}=require('../bot');
const nap=ms=>new Promise(f=>setTimeout(f,ms)), near=(a,b,e,m)=>assert(Math.abs(a-b)<=e,`${m}: ${a} against ${b}`);
const player=(id,rating=1000)=>({id,name:'P'+id,wear:{},rating,on:true,got:[],send(m){this.got.push(typeof m==='string'?JSON.parse(m):m)}});
function room(n,o={}){                                // a race in progress, stepped by hand
  const saved=[],hub={rooms:new Set(),pb:()=>null,saveRun:(r,s)=>(saved.push(s.t),{}),settle(){},caps:id=>id===1?10:9},R=new Room(hub,{mode:'race',course:0,...o}),P=[...Array(n)].map((_,i)=>player(i+1));for(const q of P)R.add(q);
  R.load();for(const q of P)R.ready(q);R.T=0;R.saved=saved;R.P=P;R.go=(k,keys=()=>[0,0,0])=>{for(let i=0;i<k&&R.live;i++){for(const s of R.seats)s.q.set(R.T+1,keys(s,R.T+1)||[0,0,0]);R.T++;R.tick()}};
  R.put=(i,v)=>Object.assign(R.seats[i].r.p,{ground:false,vy:0,vx:0,vz:0,...v});return R}
const heard=(R,k)=>R.P[0].got.filter(m=>m.k===k);

function rules(){
  // matchmaking: similar ratings first, a wider net with time, never fewer than two, never more than eight
  const w=(id,r,s,mode='race',course=-1)=>({pl:player(id,r),since:-s*1000,mode,course}),ids=g=>g.map(q=>q.players.map(p=>p.id));
  assert.deepEqual(ids(match([w(1,1000,20)],0)),[]);assert.deepEqual(ids(match([w(1,1000,15),w(2,1100,1)],0)),[[1,2]]);assert.deepEqual(ids(match([w(1,1000,15),w(2,2500,1)],0)),[],'too far apart so far');assert.deepEqual(ids(match([w(1,1000,40),w(2,2500,1)],0)),[[1,2]],'after a wait anybody will do');
  assert.deepEqual(ids(match([w(1,1000,30),w(2,1000,30,'hunt')],0)),[],'modes are never mixed');assert.deepEqual(match([...Array(11)].map((_,i)=>w(i,1000,i)),0).map(g=>g.players.length),[8]);assert.equal(match([w(1,1000,15,'race',3),w(2,1000,1)],0)[0].course,3,'somebody asked for this course');
  // names and clothes from strangers
  assert.equal(cleanName('<img src=x onerror=1>'),'img srcx onerror');assert.equal(cleanName('  Zoë   \u202E.  '),'Zoë .');assert.deepEqual(cleanWear({head:'cat',x:{},'__proto__':'a',back:'<b>'}),{head:'cat'});

  // capture: whoever runs into the other gets the ghost, nobody at the start, and lag compensation decides by what the attacker saw
  let R=room(2);R.go(400);const [A,B]=R.seats;const seen=()=>heard(R,'bottle').length;
  const meet=(lag,past)=>{A.bottle=B.bottle=null;B.shield=0;A.apart.add(B.id);B.apart.clear();A.lag=lag;R.S.crowd.length=0;R.put(0,{x:0,y:20,z:-40,vz:-16});R.put(1,{x:0,y:20,z:-46,vz:0});for(let i=0;i<128;i++)B.past[i]=[...past,0,0,1.7];const n=seen();R.clashes();return seen()-n};
  assert.equal(meet(24,[0,20,-40.6]),1,'hit where they were seen, though they are 6 m on by now');assert.equal(meet(24,[0,20,-44]),0,'nobody was seen there');assert.equal(heard(R,'bottle').at(-1).by,A.id);
  meet(24,[0,20,-40.6]);A.bottle=null;A.apart.add(B.id);R.clashes();assert(!A.bottle,'just caught: protected for a moment');B.shield=0;A.apart.add(B.id);R.clashes();assert(A.bottle);const n=seen();B.shield=0;A.apart.add(B.id);R.clashes();assert.equal(seen(),n,'a bottle holds one ghost');
  assert.equal(R.seats[1].out,false);B.bottle=null;A.bottle=null;R.put(0,{x:0,y:20,z:-40,vz:-10});R.put(1,{x:0,y:20,z:-40.6,vz:20});B.apart.add(A.id);A.apart.add(B.id);A.past.fill([0,20,-40,0,-10,1.7]);B.past.fill([0,20,-40.6,0,20,1.7]);R.clashes();assert(!A.bottle&&B.bottle,'the faster one makes the catch');
  // the bump: both are pushed apart, once, however long they touch; somebody just caught is left alone
  A.bottle=B.bottle=null;B.shield=0;R.put(0,{x:0,y:20,z:-40,vz:-16});R.put(1,{x:0,y:20,z:-40.6,vz:-8});A.past.fill([0,20,-40,0,-16,1.7]);B.past.fill([0,20,-40.6,0,-8,1.7]);A.apart.add(B.id);const hits=()=>heard(R,'bump').length,h0=hits();R.clashes();
  assert.deepEqual([A.r.p.vz,B.r.p.vz],[-11,-13],'the one behind slows, the caught one is not held back');R.clashes();assert.equal(hits(),h0+1);A.apart.add(B.id);R.clashes();assert.equal(hits(),h0+1,'protected');B.shield=0;R.clashes();assert.equal(hits(),h0+2,'a full bottle still bumps');
  // the second bottle: only where the host allows it, only for whoever has earned it, thrown in the order they were caught
  for(const [two,want] of [[false,[1,1]],[true,[2,1]]]){const Q=room(2,{code:'ABCD'});Q.two=two;Q.state='lobby';Q.load();for(const q of Q.P)Q.ready(q);assert.deepEqual(Q.seats.map(s=>s.slots),want)}
  R=room(2,{code:'ABCD'});R.go(400);R.S.crowd.length=0;{const [X,Y]=R.seats;X.slots=2;const grab=()=>{Y.shield=0;X.apart.add(2);R.put(0,{x:0,y:20,z:-40,vz:-16});R.put(1,{x:0,y:20,z:-40.6});Y.past.fill([0,20,-40.6,0,0,1.7]);R.clashes()};grab();const first=X.bottle;grab();const next=X.spare;assert(first&&next&&next!==first&&X.bottle===first);grab();assert.equal(X.caps,2,'and no third');
    R.P[0].got.length=0;R.sync(R.P[0],X);assert.equal(R.P[0].got[0].bottles.length,2);R.release(X,0);assert(X.bottle===next&&!X.spare);R.release(X,0);assert(!X.bottle);assert.equal(R.S.net.rel.length,2);grab();grab();X.bottle.until=R.T;R.go(1);assert(X.bottle&&!X.spare,'the older one fades first')}
  // the ghost repeats the move, is solid for six seconds, springs you, and is used up
  R=room(1);R.go(10);R.S.crowd.length=0;const s=R.seats[0],S=R.S,up=[];for(let i=0;i<90;i++){const t=i-10;up.push(0,t<0||t>16?0:11*t/20-14*(t/20)**2,-i*.8,0,t<0||t>16?0:1)}
  const [kind,at]=S.trick(up,30);assert.equal(kind,'jump');assert.equal(at,10);s.bottle={of:9,name:'X',kind,r:up,from:at-4,until:1e9};R.put(0,{x:0,y:0,z:-20,ground:true});
  R.go(1,()=>[S.KEYBITS.ghostP,0,0]);const g=R.S.net.rel[0];assert(g&&!s.bottle);assert.equal(g.t0,R.T+S.BURST);assert(g.r[2]<-22,'it starts in front of you');const tops=[];for(let i=0;i<g.r.length;i+=5)tops.push(g.r[i+1]);assert(Math.max(...tops)>1.8,'and jumps: '+Math.max(...tops));
  assert.equal(heard(R,'ghost').length,1);R.go(S.BURST+30);const on=S.ghostAt(g.r,31);R.put(0,{x:on.x,y:on.y+2.2,z:on.z,vz:-16});let top=0;R.go(60,()=>{top=Math.max(top,s.r.p.vy);return [17,0,0]});assert(top>15,'springs you: '+top);assert(s.r.helped&&s.r.springs===1);
  R.go(720);assert(!R.S.net.rel[0].solid,'gone after six seconds');R.go(1,()=>[S.KEYBITS.ghostP,0,0]);assert.equal(heard(R,'ghost').length,1,'one throw for one catch');
  // a thrown ghost opens the alley gate
  const c=COURSES.findIndex(c=>c.types.includes('alley'));R=room(1,{course:c});R.go(5);const q=COURSES[c].geo.plates[0],still=[];for(let i=0;i<90;i++)still.push(q.x,0,q.z,0,0);assert.deepEqual(R.S.gateState().slice(0,1),[-1]);R.S.addGhost({id:1,kind:'run',t0:R.T+2,r:still});R.go(6);assert(R.S.gateState()[0]>0,'the plate obeys it');
  // hunt: fragments, stealing, and a platform that needs a ghost
  R=room(2,{mode:'hunt'});R.go(400);assert(R.phantoms.length>=10);const [H,V]=R.seats,h=R.phantoms.find(h=>h.rare),pos=R.S.phantomAt(h,R.T);R.put(0,{x:pos.x,y:pos.y,z:pos.z+.5,vz:-15});H.apart.add(h.id);R.clashes();assert.equal(H.frags,2,'a rare ghost gives two');assert.equal(R.S.phantomAt(h,R.T+5),null,'and is away for a while');
  V.frags=2;H.bottle=null;H.apart.add(V.id);R.put(0,{x:0,y:20,z:-40,vz:-16});V.past.fill([0,20,-40.6,0,0,1.7]);R.clashes();assert.deepEqual([H.frags,V.frags],[3,1],'a fragment is stolen');
  const pad=6-R.S.finish,climb=(ghost,at,fy)=>{const Q=room(1,{mode:'hunt'});Q.go(3);Q.S.crowd.length=0;const s=Q.seats[0];s.frags=3;if(ghost){const l=[];for(let i=0;i<90;i++)l.push(0,0,pad+5,0,0);Q.S.addGhost({id:1,kind:'run',t0:Q.T,r:l})}Q.put(0,{x:0,y:ghost?3:0,z:pad+(ghost?5:9),ground:!ghost});
    let k=0;Q.go(200,()=>{k++;return [(ghost&&!s.r.springs?0:1)|16|(!ghost&&k===3?64:0)|(!ghost&&k===at?128:0),0,fy]});return Q.saved.length===1};
  assert(climb(true),'a ghost gets you onto the platform');for(const at of [12,24,36,45])for(const fy of [-6000,-9000,-3000])assert(!climb(false,at,fy),'nothing else does');
  // floating islands: every route of every one can be run to the end by the server's own rules, without a fall, and the hunt platform stands there too
  const sky=COURSES.map((c,i)=>i).filter(i=>COURSES[i].level==='sky');assert.equal(sky.length,4);for(const i of sky)for(const k of ['street','high','cut']){const Q=room(1,{course:i}),s=Q.seats[0],go=Q.S.pilot([[-50,0,''],...COURSES[i].plans[k]]);
    Q.go(120*60,()=>{Q.S.p=s.r.p;const w=go();return Q.S.packIn(1|(w.jump?16:0)|(w.slide?32:0)|(w.jumpP?64:0)|(w.slideP?256:0),Math.atan2(-w.wx,-w.wz),0)});assert(Q.saved.length===1&&s.r.falls===0,`${COURSES[i].name}, ${k}: ${s.r.falls} falls`)}
  assert(room(2,{mode:'hunt',course:sky[0]}).phantoms.length>=8);
  // a line that drops holds the seat; the world put back after a drift is the server's
  R=room(1);R.go(200);const X=openSim(0),K=X.makeLink(()=>{},()=>0);X.openWorld({seed:COURSES[0].seed,mode:'race'});K.pong({c:0,s:0});R.P[0].got.length=0;R.sync(R.P[0],R.seats[0]);const m=JSON.parse(JSON.stringify(R.P[0].got[0]));m.start=-R.T/.12;K.begin(m);assert.deepEqual(X.carState(),R.S.carState(),'joining halfway gives the same traffic');assert.deepEqual(X.wire(K.me),R.S.wire(R.seats[0].r));
  R.go(100);for(let i=0;i<100;i++)X.worldStep();assert.deepEqual(X.carState(),R.S.carState(),'and it stays the same');
  // another player seen over a bad line: news that comes in clumps, and one whose keys the server waits for. Nobody stands still and then shoots forward, in a race or in the world; who really stops, stops
  for(const mode of ['race','world']){let now=0;const Y=openSim(mode==='race'?0:'haven'),V=Y.makeLink(()=>{},()=>now);V.pong({c:0,s:0});V.begin({seed:1,mode,region:mode==='race'?undefined:'haven',start:0,t:0,me:null,rel:[],hits:[]});V.pong({c:0,s:0});
    const line=[],stop=2400,z=t=>-Math.min(t,stop)*24/120;let said='',last=null,fast=0,slow=0,n=0;for(let t=6;t<=3000;t+=6){const held=t%600>200&&t%600<=236?t%600-200:0,at=t-held,row=mode==='race'?[2,0,0,Math.round(z(at)*100),0,0,0,0,0,0,0,0,held]:[2,0,0,Math.round(z(at)*100),0,0,'',0,0,0,6+64*held],key=row.join(),m={t,m:null,ps:mode==='race'||key!==said||held?[row]:undefined};said=key;
      line.push([Math.max(t/.12+30,t%480>=240&&t%480<270?Math.ceil(t/480)*4000-1750+30:0),m])}
    for(let f=0;f<1500;f++){now=f*1000/60;while(line.length&&line[0][0]<=now)V.snap(line.shift()[1]);V.frame(()=>[0,0,0],1/60);const o=V.others().get(2);if(!o)continue;const v=last===null?0:(last-o.z)*60;last=o.z;if(now>3000&&now<19000){n++;fast=Math.max(fast,v);if(v<8)slow++}}
    assert(fast<45&&slow<n*.02,`${mode}: ${fast.toFixed(0)} m/s at most, ${slow} of ${n} frames nearly still`);near(last,z(1e9),.05,'and stands where they stopped')}
  // the clock is bent and never put forward at once
  {let now=0;const V=openSim(0).makeLink(()=>{},()=>now);V.pong({c:-10,s:0});V.on=true;V.viewer=true;V.pong({c:0,s:150});assert.equal(V.off,5);V.frame(()=>[0,0,0],1/60);assert(V.off>5&&V.off<6)}
  // caught by what was seen, but shoved only if they really are beside each other
  R=room(2);R.go(400);R.S.crowd.length=0;{const [A,B]=R.seats;A.apart.add(B.id);R.put(0,{x:0,y:20,z:-40,vz:-16});R.put(1,{x:0,y:20,z:-47,vz:-10});B.past.fill([0,20,-40.6,0,-10,1.7]);R.clashes();assert(A.bottle);assert.deepEqual([A.r.p.vz,B.r.p.vz],[-16,-10]);assert.equal(heard(R,'bump').length,0)}
}

async function live(){
  const srv=await serve({port:0,data:':memory:'}),host='localhost:'+srv.port,u=`ws://${host}/ws`,made=[],make=o=>{const b=bot(u,o);made.push(b);return b};
  { // a database from before wins were counted is brought up to date and keeps its players
    const {DatabaseSync}=require('node:sqlite'),f=require('path').join(require('fs').mkdtempSync(require('path').join(require('os').tmpdir(),'gr-')),'old.db'),o=new DatabaseSync(f);o.exec("CREATE TABLE players(id INTEGER PRIMARY KEY,code TEXT UNIQUE,key TEXT UNIQUE,name TEXT,wear TEXT,rating REAL DEFAULT 1000);INSERT INTO players(code,key,name) VALUES('AAAAAA','k','Old')");o.close();
    const D=require('../store')(f);D.win(1);assert.equal(D.wins(1),1);assert.equal(D.player(1).name,'Old');D.db.close();const E=require('../store')(f);assert.equal(E.wins(1),1);E.db.close()}
  // the page, and who may connect
  const page=await fetch('http://'+host+'/');assert.match(await page.text(),/<html data-online/);assert.equal((await fetch('http://'+host+'/',{headers:{'if-none-match':page.headers.get('etag')}})).status,304);assert.equal((await fetch('http://'+host+'/server.js')).status,404);
  await new Promise(ok=>{const w=new WebSocket(u,{origin:'https://elsewhere.example'});w.on('error',ok);w.on('open',()=>assert.fail('another site got in'))});
  const race=async()=>{                               // four players with very different lines
    const L=[make({name:'Near',route:'cut'}),make({name:'Mid',delay:45,jitter:10,route:'street'}),make({name:'Far',delay:110,jitter:25,route:'high'}),make({name:'Cheat',delay:5,route:'street'})];for(const b of L)await b.got('welcome');
    L[0].send({k:'create',mode:'race',course:1});const code=(await L[0].got('room')).code;for(const b of L.slice(1))b.send({k:'join',code});await L[0].got('room',m=>m.players.length===4);const R=[...srv.rooms].find(r=>r.code===code);L[1].send({k:'start'});await nap(150);assert(R.state==='lobby','only the host starts');L[0].send({k:'start'});await L[0].got('race');
    const W=make({name:'Viewer',delay:30});await W.got('welcome');await nap(7000);W.send({k:'watch',code});await W.got('race');await nap(600);const o=W.K.others();assert.equal(o.size,4,'a spectator sees everyone');assert(!W.K.me);near(W.S.net.T,R.T,60,'close behind the race');near(o.get(2).z,R.seats[1].r.p.z,12,'and roughly where they are');
    const C=L[3];for(const bad of ['{','[]','{"k":"i"}','{"k":"i","t":1e99,"i":[1,2,3]}','{"k":"i","t":5,"i":["a",null,{}]}','{"k":"toString"}','{"k":"ghostrace","run":-1}','{"k":"board","course":99,"tab":"me"}'])C.ws.send(bad);
    const z0=R.seats[3].r.p.z,T0=R.T;for(let i=0;i<20;i++)C.ws.send(JSON.stringify({k:'i',t:R.T+1000+i*4,i:Array(12).fill(1),v:R.T}));await nap(1000);assert((z0-R.seats[3].r.p.z)/((R.T-T0)/120)<40,'inputs from the future do not make you faster');
    const v=L[2].K.view(),others=L[2].K.others();assert.equal(others.size,4);assert(v<R.T,'others are shown a little in the past');
    const res=await L[0].got('results',()=>true,55e3);assert.deepEqual(res.list.filter(q=>q.t!==null).map(q=>q.place),[1,2,3,4]);
    for(const [i,b] of L.slice(0,3).entries()){const r=res.list.find(q=>q.name===b.log.find(m=>m.k==='you').name);assert(b.K.fixes<=(i?6:3),`prediction was wrong ${b.K.fixes} times for ${r.name}`)}
    near(L[1].K.rtt,100,30,'round trip');near(L[1].K.off-L[0].K.off,0,14,'clocks agree in spite of the lag');assert(res.list[0].record&&(res.list[0].medals&1));W.close();return L};
  const drop=async()=>{                               // the line breaks in the middle of a race
    const b=make({name:'Drops',delay:10});await b.got('welcome');b.send({k:'ghostrace',course:2,route:'street'});await b.got('race');await nap(6500);const R=[...srv.rooms].find(r=>r.course===2),z=R.seats[0].r.p.z;assert(z<-10);b.close();await nap(1200);const c=make({name:'Drops',delay:10,key:b.key});const m=await c.got('race');assert.equal(m.id,1);assert(m.t>300&&m.me,'back in the same race');const z1=R.seats[0].r.p.z;await nap(1500);assert(R.seats[0].r.p.z<z1-5,'and running again');c.send({k:'leave'});await nap(200);assert(!srv.rooms.has(R))};
  const queue=async()=>{const l=[make({name:'Q1'}),make({name:'Q2'})];for(const b of l){await b.got('welcome');b.send({k:'queue',mode:'race',course:4})}await l[0].got('race',()=>true,25e3);assert.equal(l[0].course,4);l.forEach(b=>b.send({k:'leave'}));await nap(100)};
  const flood=async()=>{const w=new WebSocket(u);await new Promise(f=>w.on('open',f));const shut=new Promise(f=>w.on('close',f));for(let i=0;i<600;i++)w.send('{"k":"ping"}');assert.equal(await shut,1008);
    // what asks the database costs more: 60 in one go are too many, 15 are not
    const x=new WebSocket(u),said=[];await new Promise(f=>x.on('open',f));x.on('message',d=>said.push(JSON.parse(d).k));const gone=new Promise(f=>x.on('close',f));x.send('{"k":"hello"}');while(!said.includes('you'))await new Promise(f=>setTimeout(f,20));for(let i=0;i<15;i++)x.send('{"k":"friends"}');await new Promise(f=>setTimeout(f,400));assert.equal(said.filter(k=>k==='friends').length,15);assert.equal(x.readyState,1);for(let i=0;i<60;i++)x.send('{"k":"friends"}');assert.equal(await gone,1008);
    const h=(await fetch(u.replace('ws:','http:').replace('/ws','/'))).headers;assert.match(h.get('content-security-policy'),/default-src 'none'/)};
  const [L]=await Promise.all([race(),drop(),queue(),flood()]);
  // records, friends and challenges
  const [near_,mid,far]=L,ask=async(b,m,k,f)=>{b.log=b.log.filter(q=>q.k!==k);b.send(m);return b.got(k,f)},D=srv.D,id=b=>b.log.find(m=>m.k==='you').id,code=b=>b.log.find(m=>m.k==='you').code;
  let l=(await ask(mid,{k:'board',course:1,tab:'global',help:null},'board')).list;assert.equal(l.length,4);assert(l[0].v<=l[1].v);assert.equal((await ask(mid,{k:'board',course:1,tab:'friends',help:null},'board')).list.length,1);await ask(mid,{k:'friend',code:code(near_)},'friends');assert.equal((await ask(mid,{k:'board',course:1,tab:'friends',help:null},'board')).list.length,2);
  assert.equal((await ask(mid,{k:'board',course:1,tab:'global',help:1},'board')).list.length,0,'nobody used a ghost');assert.equal((await ask(mid,{k:'board',course:1,tab:'week',help:0},'board')).list.length,4);
  await ask(far,{k:'challenge',pid:id(near_),course:1},'ok');const note=(await near_.got('inbox',m=>m.list.some(q=>q.kind==='challenge'))).list.find(q=>q.kind==='challenge');assert.equal(note.name,'Far');
  const [t]=[note.t];near_.log=near_.log.filter(m=>!['race','results'].includes(m.k));near_.send({k:'ghostrace',note:note.id});const r=await near_.got('race');assert.equal(r.phantoms.length,1);assert(r.phantoms[0].r.length>2000,'the recording of their run');
  const room_=[...srv.rooms].find(q=>q.solo);room_.seats[0].r.p.z=6-COURSES[1].geo.FINISH;const end=await near_.got('results');assert.equal(end.list[0].beat,true);const news=await far.got('news',m=>m.kind==='answered');near(news.mine,t,1e-9,'their time');assert.equal(D.notes(id(near_)).find(q=>q.id===note.id).done,1);
  // the winner's win is counted, the records are there for the course picker, and several recordings race at once
  const boss=L.find(b=>b.log.find(m=>m.k==='you').name===l[0].name);assert.equal(D.wins(id(boss)),1);const mk=await ask(mid,{k:'marks',course:1},'marks');assert.equal(mk.friends[0].name,'Near');assert(mk.me>0&&mk.top.t<=mk.me);assert.equal((await ask(mid,{k:'marks',course:2},'marks')).me,null);
  l=(await ask(mid,{k:'board',course:1,tab:'global',help:null},'board')).list;const runs=l.filter(q=>q.race).slice(0,3).map(q=>q.run);mid.log=mid.log.filter(m=>m.k!=='race');for(const bad of [[],[1,1],[1,2,3,4],['1'],[1e6]])mid.send({k:'ghostrace',runs:bad});mid.send({k:'ghostrace',runs});const many=await mid.got('race');assert.equal(many.phantoms.length,3);assert.equal(new Set(many.phantoms.map(h=>h.id)).size,3);mid.send({k:'leave'});
  const w=D.addRun(id(mid),1,.1,true,{},[1,2,3],3);assert.equal(w.medals,31,'every medal');assert.equal(w.record,true);
  for(const b of made)b.close();srv.close();
}
(async()=>{rules();console.log('rules ok');await live();console.log('ok');process.exit()})().catch(e=>{console.error(e.stack);process.exit(1)});
