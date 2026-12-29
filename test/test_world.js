// node test/test_world.js : the shared world. Names, parties and settings first, then the world by hand, then real sockets with lag. About 30 s
const assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path'),{spawn}=require('child_process'),{DatabaseSync}=require('node:sqlite');
const {cleanName,nameKey,badName}=require('../names'),{Parties}=require('../party'),config=require('../config'),openStore=require('../store'),{World}=require('../world'),{openSim,ISLANDS}=require('../sim'),{serve}=require('../server'),{bot}=require('../bot');
const nap=ms=>new Promise(f=>setTimeout(f,ms)),near=(a,b,e,m)=>assert(Math.abs(a-b)<=e,`${m}: ${a} against ${b}`);
const until=async(f,m,ms=9000)=>{for(const end=Date.now()+ms;!f();await nap(20))assert(Date.now()<end,'waited too long: '+m)};

function names(){
  for(const [a,b] of [['PlayerOne','playerone'],['PlayerOne','P.l-a_y er One'],['Zoë','zoe'],['Аnna','Anna'],['ＡＢＣ','abc']])assert.equal(nameKey(a),nameKey(b),a);
  assert.notEqual(nameKey('Anna'),nameKey('Annа2'));
  for(const n of ['A','..','_ _','Admin','m0derator'.replace('0','o'),'Server','F u c k','sh1thead','Moderator7'])assert(badName(n),n);for(const n of ['Bo','Zoë','Runner Bean','Scott','Dickson','Модест','雪だるま','Analog'])assert.equal(badName(n),null,n);
  const D=openStore(':memory:'),[a,b]=[D.login(),D.login()],day=864e5,t=1e12;assert.equal(D.claim(a.id,'PlayerOne',t),null);assert.match(D.claim(b.id,'playerone',t),/already/);assert.match(D.claim(b.id,'Playеr One',t),/already/,'with a Cyrillic letter');assert.equal(D.claim(b.id,'Two',t),null);
  assert.equal(D.claim(a.id,'PLAYERone',t),null,'your own name in other letters');assert.match(D.claim(a.id,'Three',t+day),/in 6 days/);assert.equal(D.claim(a.id,'Three',t+8*day),null);assert.equal(D.claim(b.id,'PlayerOne',t+8*day),null,'free again');assert.equal(D.login(a.secret).id,a.id);assert.equal(D.login(a.secret).name,'Three');D.db.close();
  // a database from before names were unique
  const f=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'gr-')),'old.db'),o=new DatabaseSync(f);o.exec("CREATE TABLE players(id INTEGER PRIMARY KEY,code TEXT UNIQUE,key TEXT UNIQUE,name TEXT,wear TEXT,rating REAL DEFAULT 1000);INSERT INTO players(code,key,name) VALUES('AAAAAA','a','Sam'),('BBBBBB','b','sam'),('CCCCCC','c','Runner ABC'),('DDDDDD','d','...')");o.close();
  for(let i=0;i<2;i++){const E=openStore(f);assert.deepEqual(E.db.prepare('SELECT uname FROM players ORDER BY id').all().map(r=>r.uname),['sam',null,null,null],'the first keeps it, the others are asked');E.db.close()}
}
function parties(){
  const told=[],P=new Parties(id=>told.push(id));assert.equal(P.invite(1,2,0),null);assert(P.invite(1,2,0));assert(P.accept(2,1,61e3),'expired');P.invite(1,2,0);assert.equal(P.accept(2,1,1),null);assert(P.together(1,2)&&!P.together(1,3));
  P.invite(2,3,0);P.accept(3,2,1);P.kick(2,3);assert(P.together(1,3),'only the leader removes');P.kick(1,3);assert(!P.get(3));P.invite(2,3,0);P.accept(3,2,1);P.leave(1);assert.equal(P.get(3).lead,2);P.here(2,false,0);P.tidy(6*60e3);assert(!P.get(3),'gone for too long, and a party of one is none');assert.equal(P.of.size,0);
  for(let i=2;i<=8;i++){P.invite(1,i,0);P.accept(i,1,1)}assert.match(P.invite(1,9,0),/8/);
  assert.throws(()=>config({PORT:'x',WORLD_SIZE:'1'}),/PORT.*WORLD_SIZE/);assert.equal(config({MAX_ROOMS:'5'}).MAX_ROOMS,5);
}
function bytes(){                                    // a snapshot comes out of its bytes as it went in, and what does not fit is left as text
  const {packSnap,openSnap}=openSim('haven'),rows=[[1,0,-1,63,64,-65,'',0,0,0,6],[40,3e6,-3e6,1234567,-628,300,'transformS',2**31,4095,1e9,18],['f268435455',-300000,120,8,-7,19,3,0,18]],head={k:'w',t:123456,gone:['f12',3],m:null,me:[[1.5,-2e-9],0]};
  for(let i=0;i<400;i++)rows.push([i,...[...Array(5)].map(()=>Math.round((Math.random()-.5)*10**(1+i%9))),['','wave','sit'][i%3],i,i*7,i*99,6]);
  const b=packSnap(JSON.stringify(head),rows);assert.equal(b[0],1);assert.deepEqual(JSON.parse(JSON.stringify(openSnap(b))),{...head,ps:rows});assert(b.length<JSON.stringify({...head,ps:rows}).length*.65,'smaller');
  for(const r of [[1,.5,0,0,0,0,'',0,0,0,6],['boss',0,0,0,0,0,1,0,6],[1,0,0,0,0,0,'é',0,0,0,6],[1,null,0,0,0,0,'',0,0,0,6]])assert.equal(packSnap('{}',[r]),null)}
function cheats(){                                   // a browser that lies. It may say which keys are down, once for each tick of the server's clock, and nothing else
  const W=world(2),[a,b]=W.seats,[A,B]=W.P,on=k=>{for(let i=0;i<k;i++){W.T++;W.tick()}},far=s=>Math.hypot(s.r.p.x-s.x0,s.r.p.z-s.z0);W.at(0,0,0,14);W.at(1,3,0,14);W.T=600;for(const s of [a,b])Object.assign(s,{at:W.T,x0:s.r.p.x,z0:s.r.p.z});
  for(let k=0;k<20;k++){const t=W.T+1,i=Array(6).fill([131073,0,0]).flat();W.input(A,{t,i});for(let j=0;j<40;j++){W.input(B,{t,i});W.input(B,{t:t-300,i});W.input(B,{t:t-6,i});W.input(B,{t:t+1e6,i})}
    for(const bad of [{t:NaN,i},{t,i:[1,0]},{t,i:[1,.5,0]},{t,i:['1',0,0]},{t,i:Array(363).fill(1)},{t,i:null},{t:'5',i}])W.input(B,bad);W.input(B,{t,i,x:500,p:{x:500},vx:99,me:[1]});on(6)}
  near(far(b),far(a),.6,'sent forty times over, replayed, dated ahead: no faster');assert(far(a)>5);assert(b.q.size<=130,'and no pile of them in memory');
  W.life.use(b,'chest',0);W.use(B,'chest',99999);assert(!B.got.some(m=>m.k==='opened'),'a chest out of reach stays shut');assert.equal(W.seats.length,2)}
const player=id=>({id,name:'P'+id,wear:{},won:{bag:{}},on:true,world:null,got:[],clog:false,send(m,skip){if(this.clog&&skip)return false;this.got.push(typeof m==='string'?JSON.parse(m):m);return true}});
function world(n,region='haven',size=40){
  const saved=new Map(),ports=[],hub={worlds:new Set(),savePlace:(id,o)=>saved.set(id,o),savePlaces:l=>l.forEach(([id,o])=>saved.set(id,o)),portal:(pl,to)=>ports.push([pl.id,to])},W=new World(hub,region,size),P=[...Array(n)].map((_,i)=>player(i+1));hub.worlds.add(W);
  for(const q of P){W.add(q);W.ready(q)}Object.assign(W,{P,saved,ports,go(k,keys=()=>[0,0,0]){for(let i=0;i<k&&W.live;i++){W.T++;for(const s of W.seats)if(s.here&&!s.lost){s.q.set(W.T,keys(s,W.T)||[0,0,0]);s.heard=W.T}W.tick()}},at(i,x,y,z,o={}){W.put(W.seats[i],{x,y,z});Object.assign(W.seats[i].r.p,o)}});return W}
function rules(){
  const K={f:1,jump:16,jumpP:64},yaw=(x,z)=>Math.round(Math.atan2(-x,-z)/(Math.PI*2)*65536)&65535;
  for(const [id,R] of Object.entries(ISLANDS)){const S=openSim(id);R.shrines.forEach(([x,y,z],i)=>assert(S.stands({x,y,z}),`${id}: shrine ${i} is on firm ground`));for(const q of R.portals){assert(S.stands({x:q.x,y:q.y,z:q.z}),`${id}: ${q.name}`);assert(q.to==='race'||ISLANDS[q.to.slice(7)],q.to);assert(Math.hypot(q.x-R.shrines[0][0],q.z-R.shrines[0][2])>4,'newcomers do not stand in a portal')}}
  // climb the cliff, then the tower on it, then glide to the island in the west
  const W=world(1),s=W.seats[0],p=()=>s.r.p;W.at(0,-10,0,-16);let climbed=false;W.go(260,(_,t)=>{climbed||=p().climb;return [K.f|(p().ground&&Math.abs(p().x+13.6)<.6?K.jump|K.jumpP:0),yaw(-1,0),0]});assert(climbed&&p().y>=6,`up the cliff: ${p().y}`);
  W.at(0,-18.5,6,-21);W.go(260,()=>[K.f|(p().ground&&p().y<7&&p().x<-18.9?K.jump|K.jumpP:0),yaw(-1,0),0]);const far=[p().x,p().y];W.at(0,-29,13,-21);let slowest=0,glid=false;
  W.go(720,(_,t)=>{if(p().glide){glid=true;slowest=Math.min(slowest,p().vy)}return p().ground&&p().x<-60?[0,0,0]:[K.f|K.jump,yaw(-1,0),0]});assert(glid&&s.r.falls===0&&Math.abs(p().y+2)<.1&&p().x<-62,`the glide reaches the island: ${[p().x,p().y,p().z]}`);
  // the grip runs out: about 8 m, then you slide back down
  W.at(0,34,-3,-71.5,{ground:false});let top=-9;W.go(200,()=>{top=Math.max(top,p().y);return [K.f,yaw(0,-1),0]});assert(top>3.5&&top<6.5,'grip: '+top);s.r.falls=0;
  // falling puts you back at the last shrine you touched, and that is where you are saved
  W.at(0,-72,-2,-20);W.go(12);assert.equal(s.r.cp,4);W.at(0,-120,-2,40,{ground:false});W.go(300);assert.equal(s.r.falls,1);near(p().x,-72,1,'back at the shrine');W.go(12);W.leave(W.P[0]);near(W.saved.get(1).x,-72,1,'saved');assert.equal(W.hub.worlds.size,0,'an empty world closes');
  // portals: only by walking in, once, and again after stepping away
  const Q=world(1);Q.go(12);Q.at(0,0,0,-76.5);Q.go(24);assert.equal(Q.ports.length,0);Q.at(0,0,0,-80);Q.go(48);assert.deepEqual(Q.ports,[[1,'race']]);Q.at(0,0,0,-60);Q.go(12);Q.at(0,0,0,-80);Q.go(12);assert.equal(Q.ports.length,2);
  // joining, leaving and seats: ids are used again, and everybody hears about it
  const J=world(3);J.leave(J.P[1]);assert.deepEqual(J.P[0].got.at(-1),{k:'out',id:2});const n=player(9);J.add(n);J.ready(n);assert.equal(J.seat(n).id,2);assert.equal(J.P[0].got.at(-1).who.pid,9);assert(!n.got[0].players.some(q=>q.pid===2));assert.equal(n.got[0].players.length,3);
  J.leave(n,true);assert.equal(J.seats.length,3,'a dropped line keeps the seat');J.seat(n).lost=Date.now()-3e4;J.go(1);assert.equal(J.seats.length,2,'for a while');const S2=world(2,'haven',2);assert(S2.full&&!S2.add(player(5)),'a full copy takes nobody');
  // interest: near ones every snapshot, far ones every third, those out of sight never; only what changed; a lost message is made up for
  const I=world(4),rows=(i,id)=>I.P[i].got.filter(m=>m.k==='w').flatMap(m=>(m.ps||[]).filter(r=>r[0]===id));I.at(0,-80,-2,-20);I.at(1,-70,-2,-20);I.at(2,20,0,0);I.at(3,95,4,8);I.go(12);for(const q of I.P)q.got.length=0;
  I.go(120,(s,t)=>[t%40<20?1:2,0,0]);const [a,b,c]=[2,3,4].map(id=>rows(0,id).length);assert(a>=18&&a<=20,'near: '+a);assert(b>=5&&b<=7,'far: '+b);assert.equal(c,0,'out of sight');assert(rows(2,4).length>0);
  I.go(240);for(const q of I.P)q.got.length=0;I.go(240);assert.equal(rows(0,2).length,0,'nobody moves, nothing is sent');const bytes=JSON.stringify(I.P[0].got).length;assert(bytes<2500,'an idle world costs '+bytes+' bytes in 2 s');
  I.P[0].clog=true;I.at(1,-74,-2,-20);I.go(12);I.P[0].clog=false;I.go(6);assert.equal(rows(0,2).at(-1)[1],-7400,'sent again');I.at(1,99,4,12);I.go(12);assert(I.P[0].got.some(m=>m.gone?.includes(2)));
  // greeting needs you to be close; emotes end when you move
  I.at(1,-78,-2,-20);I.go(200);I.greet(I.P[0],2);assert.deepEqual(I.P[1].got.at(-1),{k:'greeted',pid:1,name:'P1'});I.go(6);assert.equal(rows(1,1).at(-1)[6],'wave');const m0=I.P[2].got.length;I.go(200);I.greet(I.P[0],3);assert(!I.P[2].got.slice(m0).some(m=>m.k==='greeted'),'too far');I.go(60,()=>[1,0,0]);assert.equal(I.seats[0].act,'');
  // silence lets go of the keys
  const L=world(1);L.at(0,0,0,30);L.go(30,()=>[1,0,0]);const z=L.seats[0].r.p.z;for(let i=0;i<360;i++){L.T++;L.tick()}assert(L.seats[0].r.p.z>-20&&L.seats[0].r.p.z<z,'nobody runs on for ever');
  // a stalled server: the clock moves and everybody is told
  const T=world(1);T.start=performance.now()-5000;T.T=0;const now=performance.now();T.run(now);T.run(now+50);assert(T.P[0].got.some(m=>m.start===T.start),'the new clock is sent');
  // a server that is slow all the time still goes on
  const U=world(1),t0=performance.now();U.start=t0;U.T=0;for(let i=1;i<=20;i++)U.run(t0+i*100);assert(U.T>200,'the world stands still at '+U.T);
}
async function live(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'gr-'));let srv=await serve({port:0,data:dir,WORLD_SIZE:3,MAX_WORLDS:3,NEW_PER_HOUR:1000});const url=()=>`ws://localhost:${srv.port}/ws`,made=[],make=o=>{const b=bot(url(),o);made.push(b);return b};
  const enter=async b=>{await b.got('welcome');b.send({k:'world'});return b.got('home')};
  // twenty people ask for one name in the same moment
  const race=[...Array(20)].map(()=>make({name:''}));await Promise.all(race.map(b=>b.got('welcome')));race.forEach((b,i)=>b.send({k:'name',name:i%2?'The One':'the one'}));const won=(await Promise.all(race.map(b=>b.got('named')))).filter(m=>m.ok);assert.equal(won.length,1,'exactly one gets it');
  const lost=race.find(b=>!b.log.find(m=>m.k==='named').ok);lost.send({k:'world'});await lost.got('no',m=>/name first/.test(m.why));lost.send({k:'name',name:'<b>x</b>'});await lost.got('named',m=>/Use up to 16/.test(m.why));race.forEach(b=>b.close());
  // three players with different lines see each other move, dance and glide; predictions hold
  const A=make({name:'Ada'}),B=make({name:'Ben',delay:60,jitter:15}),C=make({name:'Cyd',delay:120,jitter:20});await Promise.all([A,B,C].map(enter));assert.equal(srv.worlds.size,1);const W=[...srv.worlds][0];assert.equal(A.sum,W.sum,'the same island on both sides');
  const S=pl=>W.seats.find(s=>s.pl.name===pl);await until(()=>A.names.size===3&&[...A.K.others().keys()].filter(Number.isInteger).length===2,'everybody in sight');let t=0;for(const b of [A,B,C])b.steer=()=>{t++;const p=b.K.me.p,w=Math.floor(b.K.T/90)%4;return [131073|(b.K.T%150<30?16:0)|(b.K.T%150===0?64:0)|(b.K.T%300===20?128:0),w*Math.PI/2,0]};
  await nap(5000);for(const [b,most] of [[A,2],[B,5],[C,7]])assert(b.K.fixes<=most,`prediction was wrong ${b.K.fixes} times at ${b.K.rtt|0} ms`);
  const seen=A.K.others().get(S('Ben').id),real=S('Ben').r.p;near(seen.x,real.x,7,'where the others are');near(seen.z,real.z,7,'where the others are');for(const b of [A,B,C])b.steer=null;await until(()=>['Ben','Cyd'].every(n=>{const o=A.K.others().get(S(n).id),r=S(n).r.p;return r.ground&&Math.hypot(o.x-r.x,o.y-r.y,o.z-r.z)<.05}),'everybody is seen where they stand');
  B.send({k:'emote',id:'wave'});await until(()=>A.K.others().get(S('Ben').id).act==='wave','the wave');
  // forged messages: positions, future inputs, floods of bad input
  const x0=S('Ada').r.p.x;for(const bad of ['{"k":"here","x":99}','{"k":"i","t":1e9,"i":[1,0,0]}','{"k":"goto","pid":2}','{"k":"world","region":"__proto__"}','{"k":"invite","pid":"x"}','{"k":"name"}','{"k":"greet"}','{"k":"accept","pid":1}','{"k":"kick","pid":1}'])A.ws.send(bad);await nap(300);near(S('Ada').r.p.x,x0,.5,'nothing moved');
  // a full copy opens another; a party stays together
  const D=make({name:'Dee'});await enter(D);assert.equal(srv.worlds.size,2,'the fourth lands in a second copy');const pid=b=>b.log.find(m=>m.k==='you').id;
  D.send({k:'goto',pid:pid(A)});D.send({k:'invite',pid:pid(A)});await D.got('no',m=>/not here/.test(m.why));D.send({k:'friend',code:A.log.find(m=>m.k==='you').code});await D.got('friends');D.send({k:'invite',pid:pid(A)});await A.got('invited');A.send({k:'accept',pid:pid(D)});await D.got('party',m=>m.list.length===2);
  D.send({k:'goto',pid:pid(A)});await D.got('no',m=>/full/.test(m.why));C.send({k:'away'});await C.got('away');D.log=D.log.filter(m=>m.k!=='home');D.send({k:'goto',pid:pid(A)});await D.got('home');assert.equal(srv.worlds.size,1);near(S('Dee').r.p.x,S('Ada').r.p.x,1.5,'at their side');
  // a race from the world: wait in the lobby and still walk about, race, come back to where you were
  A.send({k:'create',mode:'race',course:0});const code=(await A.got('room')).code;assert.equal((await D.got('party',m=>m.list.some(q=>q.code))).list.find(q=>q.code).code,code,'the party sees the code');const za=S('Ada').r.p.x;A.steer=()=>[1,Math.PI/2,0];await nap(500);A.steer=null;assert(Math.abs(S('Ada').r.p.x-za)>1,'walking while waiting');
  await nap(600);D.send({k:'join',code});await A.got('room',m=>m.players.length===2);const was=S('Ada').safe;A.send({k:'start'});await Promise.all([A.got('race'),D.got('race')]);assert.equal(W.seats.length,1,'racers have left the island');await until(()=>A.S.net.T>30,'the start',9000);const R=[...srv.rooms][0];assert(R.live&&!R.seats[0].r.p.glide);A.send({k:'leave'});D.send({k:'leave'});await A.got('left');
  A.log=A.log.filter(m=>m.k!=='home');A.send({k:'world'});await A.got('home');near(S('Ada').r.p.x,was.x,1,'back where they were');
  // a dropped line: the seat waits, and the same key gets the same player back
  await nap(200);const id0=S('Ben').id;B.close();await until(()=>S('Ben').lost,'the drop');const B2=make({key:B.key,name:'Imposter'});const back=await enter(B2);assert.equal(back.id,id0,'the same seat');assert.equal(B2.log.find(m=>m.k==='you').name,'Ben','the name belongs to the key');
  // another region and back, through the portals
  const s=S('Ben');W.put(s,{x:-84,y:-2,z:-15});await nap(300);W.put(s,{x:-84,y:-2,z:-20});await B2.got('world',m=>m.region==='reach');await B2.got('home',m=>m.region==='reach');assert.deepEqual([...srv.worlds].map(w=>w.region).sort(),['haven','reach']);
  // the server stops on purpose and comes back: everybody is told and stands where they stood
  const st=await (await fetch(`http://localhost:${srv.port}/status`)).json();assert.equal(st.worlds.length,2);assert(st.ok&&st.players>=3);await until(()=>S('Ada')?.r.p.ground,'ground');await nap(200);const stood=S('Ada').r.p,x=stood.x,zz=stood.z;
  const shut=new Promise(f=>A.ws.on('close',f));await srv.stop();await A.got('bye');assert.equal(await shut,1012);srv=await serve({port:0,data:dir,MAX_PLAYERS:1,NEW_PER_HOUR:1000});const A2=make({key:A.key});await enter(A2);const W2=[...srv.worlds][0];near(W2.seats[0].r.p.x,x,.5,'the same place');near(W2.seats[0].r.p.z,zz,.5,'the same place');
  const E=make({name:'Eve'});assert.equal(await new Promise(f=>E.ws.on('close',f)),4003,'the server is full');for(const b of made)b.close();srv.close();
}
async function process_(){                             // the real program: refuses bad settings, starts, answers, and stops when the host says so
  const run=env=>{const c=spawn(process.execPath,['--no-warnings',path.join(__dirname,'../server.js')],{env:{...process.env,DATA_DIR:fs.mkdtempSync(path.join(os.tmpdir(),'gr-')),...env}});c.out='';for(const s of [c.stdout,c.stderr])s.on('data',d=>c.out+=d);c.end=new Promise(f=>c.on('exit',f));return c};
  const bad=run({PORT:'many'});assert.equal(await bad.end,1);assert.match(bad.out,/PORT must be/);
  const c=run({PORT:'0'});await until(()=>/"started"/.test(c.out),'the start');const port=c.out.match(/"port":(\d+)/)[1];assert.equal(await (await fetch(`http://localhost:${port}/health`)).text(),'ok');c.kill('SIGTERM');assert.equal(await c.end,0,c.out);assert.match(c.out,/"stopped"/)}
(async()=>{names();parties();bytes();cheats();console.log('names and parties ok');assert.equal(require('./race_print')(),555743094,'the race physics have changed: old records and recordings would no longer be fair. If that is what you want, or another Node rounds differently, print the new number with race_print.js');rules();console.log('world rules ok');await Promise.all([live(),process_()]);console.log('ok');process.exit()})().catch(e=>{console.error(e.stack);process.exit(1)});
