// node test/test_quests.js : quests, fishing, the bosses' places and racing as a party. Rules by hand on a real database first, then real sockets. About 15 s
const assert=require('assert'),openStore=require('../store'),{World}=require('../world'),{ISLANDS,THINGS,CATALOGUE,openSim}=require('../sim'),{serve}=require('../server'),{bot}=require('../bot');
const {QUESTS,FISH,FOES,ITEMS,WEAPONS,questOf}=THINGS,K=THINGS.KEYBITS,nap=ms=>new Promise(f=>setTimeout(f,ms)),until=async(f,m,ms=9000)=>{for(const end=Date.now()+ms;!f();await nap(20))assert(Date.now()<end,'waited too long: '+m)};
function island(n,region){
  const D=openStore(':memory:'),refresh=pl=>{pl.won=D.won(pl.id)},hub={D,worlds:new Set(),savePlace(){},savePlaces(){},portal(){},embers(pl,n){D.more(pl.id,'embers','',n);refresh(pl)},trade(pl,...a){const ok=D.trade(pl.id,...a);refresh(pl);return ok},
    earn(pl,kind,key){const ok=D.gain(pl.id,kind,key);refresh(pl);return ok},quest(pl,k,what){const ok=what==='begin'?D.gain(pl.id,'quest',k):what==='more'?!!D.more(pl.id,'quest',k):D.quest(pl.id,k,QUESTS[k]);refresh(pl);return ok}};
  const W=new World(hub,region,40),P=[];for(let i=0;i<n;i++){const pl={id:D.login().id,name:'P'+i,wear:{},on:true,got:[],send(m){this.got.push(typeof m==='string'?JSON.parse(m):m);return true}};refresh(pl);P.push(pl);W.add(pl);W.ready(pl)}
  return Object.assign(W,{P,D,refresh,go(k,keys=()=>[0,0,0]){for(let i=0;i<k;i++){W.T++;for(const s of W.seats){s.q.set(W.T,keys(s,i));s.heard=W.T}W.tick()}},at(i,x,y,z,yaw=0){W.put(W.seats[i],{x,y,z,yaw})},told:(i,k)=>P[i].got.filter(m=>m.k===k),quest(i,k){W.act(P[i],(L,s)=>L.quest(s,k))}})}
const state=(k,pl)=>questOf(k,pl.won,CATALOGUE.count).s;
{ const W0=island(1,'home').P[0];     // every quest names what exists, and what it asks can be done
  for(const [k,Q] of Object.entries(QUESTS)){assert(ISLANDS[Q.at].people.some(p=>p.name===Q.who),k);assert(Q.ask.length&&Q.thanks.length&&Q.say&&Q.name,k);assert.equal(['down','bring','need'].filter(q=>Q[q]).length,1,k);
    const lives=t=>Object.values(ISLANDS).some(R=>R.foes?.some(f=>f[0]===t));if(Q.down)assert(FOES[Q.down[0]]&&lives(Q.down[0]),k);for(const i in {...Q.bring,...Q.gives})assert(ITEMS[i],k+i);
    for(const n of [Q.after,Q.need].filter(Boolean)){const [a,b]=n.split(':');if(a==='beat'&&!+b)assert(FOES[b]&&lives(b),n);if(a==='done')assert(QUESTS[b],n);CATALOGUE.count(n,W0.won)}}
  assert(Object.values(ISLANDS).reduce((s,R)=>s+R.lights.length,0)>=18,'enough lights');for(const f of FISH)assert(ITEMS[f[0]]);
  assert.equal(Object.values(WEAPONS).filter(w=>/done:/.test(w.need)).length,5);for(const t in FOES)if(FOES[t].boss)assert(Object.values(ISLANDS).some(R=>R.foes?.some(f=>f[0]===t)),t)}
{ // counting: only from when you took it on, only for whoever fought, handed in once, beside the one who asked
  const W=island(2,'haven'),[a,b]=W.P,who=ISLANDS.haven.people.find(p=>p.name==='Sable'),by=i=>W.at(i,who.x-1.5,who.y,who.z);W.life.foes.length=0;
  by(0);W.quest(0,'crabs');assert(!a.won.quest.crabs,'not offered yet');W.D.more(1,'embers','',10);W.refresh(a);W.at(0,0,0,20);W.quest(0,'crabs');assert(!a.won.quest.crabs,'too far away');
  const kill=(type,...by)=>{const s=W.seats[0],F=FOES[type],f={id:'f99',type,F:W.S.FOES[type],home:{x:0,y:0,z:0},x:0,y:0,z:0,yaw:0,vx:0,vy:0,vz:0,hp:1,state:0,at:W.life.T,wait:0,think:1e9,goal:null,prey:null,turn:0,hits:new Map(by.map(i=>[W.seats[i].id,1]))};W.life.foes=[f];W.at(0,0,0,1.4);W.go(60,(q,i)=>[q===s&&i===2?K.ghostP:0,0,0]);assert.equal(f.state,5,'down')};
  kill('crab');by(0);W.quest(0,'crabs');W.quest(0,'crabs');assert.equal(a.won.quest.crabs,1,'taken on once, from nought');assert.equal(W.told(0,'quest').length,1);
  for(let i=0;i<5;i++)kill('crab',1);kill('drone');assert.equal(a.won.quest.crabs,6);assert(!b.won.quest.crabs);by(0);W.quest(0,'crabs');assert(!a.won.done.length,'five are not six');assert(!CATALOGUE.meets(WEAPONS.nunchucks.need,a.won));
  kill('crab');kill('crab');assert.equal(a.won.quest.crabs,7,'and no further');assert.equal(state('crabs',a),'ready');by(0);const e=a.won.embers;W.quest(0,'crabs');W.quest(0,'crabs');assert.deepEqual([a.won.done,a.won.embers-e],[['crabs'],15],'once');assert(CATALOGUE.meets(WEAPONS.nunchucks.need,a.won),'and the weapon with it');
  for(const bad of ['nope','__proto__','constructor',''])W.quest(0,bad)}
{ // bringing: all or nothing, and taken away
  const W=island(1,'commons'),[a]=W.P,who=ISLANDS.commons.people[0];W.at(0,who.x+1.5,0,who.z);W.D.gain(1,'made','crown');W.D.trade(1,{},{plank:10,stone:19});W.refresh(a);W.quest(0,'stores');assert.equal(state('stores',a),'on');W.quest(0,'stores');assert.equal(a.won.bag.plank,10);
  W.D.trade(1,{},{stone:3});W.refresh(a);W.quest(0,'stores');assert.deepEqual(a.won.bag,{stone:2,ingot:4});assert(!W.D.quest(1,'stores',QUESTS.stores),'never twice');assert.equal(W.D.bag(1).stone,2)}
{ // fishing: only where there is water, worth pulling only after the bite, and gone if you wait, walk or punch
  const W=island(1,'haven'),[a]=W.P,s=W.seats[0],pull=()=>{W.go(31);W.use(a,'fish',0)},last=()=>W.told(0,'reel').at(-1),fishes=()=>Object.values(a.won.bag).reduce((x,n)=>x+n,0),stand=()=>{W.at(0,-15.5,0,84,-Math.PI/2);W.go(5)};W.life.foes.length=0;
  W.at(0,0,0,10);W.go(5);pull();assert(!s.line,'no water');stand();pull();assert(s.line);assert.equal(W.told(0,'line').at(-1).by,s.id);pull();assert(last().early&&!s.line&&!fishes());
  pull();W.go(841);assert(s.line&&W.told(0,'bite').length>=1||last().lost);W.go(200);assert(last().lost&&!s.line,'too late');
  pull();const bites=W.told(0,'bite').length;for(let i=0;i<900&&W.told(0,'bite').length===bites;i++)W.go(1);W.use(a,'fish',0);assert(last().got&&fishes()===1,'caught');
  pull();W.at(0,-19,0,84);W.go(3);assert(!s.line,'walking off');stand();pull();W.go(9,(q,i)=>[i===2?K.ghostP:0,0,0]);assert(!s.line,'a punch');
  // far quicker than anybody could: still one fish for one bite, seconds apart
  stand();const n=fishes(),t=W.T;for(let i=0;i<120*20;i++){W.go(1);if(!s.line||s.line.on)W.use(a,'fish',0)}assert(fishes()-n<=7,'as fast as they bite: '+(fishes()-n));
  const V=island(1,'wilds'),L=V.S.land;let q=null;for(let x=-900;x<900&&!q;x+=6)for(let z=-900;z<900&&!q;z+=6){const h=L.h(x,z);if(h>.3&&h<1&&L.h(x-4,z)<-1.4&&!L.around(x,z).some(b=>Math.abs(b.x0-x)<4&&Math.abs(b.z0-z)<4))q=[x,h,z]}V.at(0,...q,Math.PI/2);V.go(20);V.use(V.P[0],'fish',0);assert(V.seats[0].line,'and in the sea')}
{ // the bosses stand on their own ground, everybody who fought gets the credit, and the way there can be walked
  for(const [id,t] of [['reach','colossus'],['court','queen']]){const W=island(2,id),f=W.life.foes.find(f=>f.type===t);W.life.foes=[f];const [,x,y,z]=ISLANDS[id].foes.find(f=>f[0]===t);const kinds=new Set();let far=0;
    for(let i=0;i<120*25;i++){for(const [j,q] of W.seats.entries()){q.hp=5;if(Math.hypot(q.r.p.x-x,q.r.p.z-z)>18||q.r.p.y<y-1||q.out)W.at(j,x+(j?6:-6),y,z+9)}W.go(1);kinds.add(W.life.look(f)>>3);far=Math.max(far,Math.hypot(f.x-x,f.z-z));assert(f.y>y-1,t+' fell')}
    assert.equal(kinds.size,FOES[t].moves.length,t+' uses all it has');assert(W.told(0,'hp').length+W.told(1,'hp').length>0,t+' hits');assert(far<FOES[t].leash+5);
    for(const s of W.seats)f.hits.set(s.id,1);Object.assign(f,{hp:1,state:0,think:1e9,prey:null,F:{...f.F,speed:0,see:0}});W.at(0,f.x,f.y,f.z+f.F.r+1.2);W.go(30,(q,i)=>[q===W.seats[0]&&i===2?K.ghostP:0,0,0]);assert.equal(f.state,5);for(const p of W.P)assert(p.won.beat.includes(t))}
  const S=openSim('crown');S.openWorld({seed:1,mode:'world',region:'crown'});const g=ISLANDS.crown.portals[1];assert(S.free(g.x,g.y+.1,g.z,1.7));assert(ISLANDS.court.portals[0].to==='region:crown')}
(async()=>{ // one message from the leader and the party races; whoever says no stays; nobody else can call
  const srv=await serve({port:0,data:':memory:'}),url=`ws://localhost:${srv.port}/ws`,make=async name=>{const b=bot(url,{name});await b.got('welcome');b.send({k:'world'});await b.got('home');return b},pid=b=>b.log.find(m=>m.k==='you').id;
  const [A,B,C]=await Promise.all(['Ada','Ben','Cyd'].map(make)),room=()=>[...srv.rooms][0];A.send({k:'partyrace',mode:'race',course:1});await nap(100);assert.equal(srv.rooms.size,0,'no party');
  A.send({k:'invite',pid:pid(B)});await B.got('invited');B.send({k:'accept',pid:pid(A)});await B.got('party',m=>m.list.length===2);await nap(1000);A.send({k:'invite',pid:pid(C)});await C.got('invited');C.send({k:'accept',pid:pid(A)});await A.got('party',m=>m.list.length===3);
  B.send({k:'partyrace',mode:'race',course:1});for(const course of [-1,99,'1',null])A.send({k:'partyrace',mode:'race',course});A.send({k:'partyrace',mode:'ghost',course:1});await nap(150);assert.equal(srv.rooms.size,0);
  A.send({k:'partyrace',mode:'race',course:1});await Promise.all([A,B,C].map(b=>b.got('partyrace',m=>m.name==='Ada'&&m.course===1)));assert.equal(room().seats.length,3);assert.equal([...srv.worlds][0].seats.length,3,'still on the island');A.send({k:'partyrace',mode:'race',course:1});await nap(50);assert.equal(srv.rooms.size,1);
  C.send({k:'leave'});await C.got('left');await Promise.all([A.got('race'),B.got('race')]);assert.deepEqual([room().seats.length,room().course,[...srv.worlds][0].seats.length],[2,1,1]);assert(!C.log.some(m=>m.k==='load'));
  A.send({k:'partyrace',mode:'race',course:1});await nap(100);assert.equal(srv.rooms.size,1,'not out of a race');for(const b of [A,B,C])b.close();srv.close();console.log('ok');process.exit()})().catch(e=>{console.error(e.stack);process.exit(1)});
setTimeout(()=>{console.error('Took too long');process.exit(1)},90e3);
