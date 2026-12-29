// node test/test_sprint.js : how fast somebody runs, without a browser. The world is walked, or sprinted, and a thumb stick may be pushed part of the way; Ghost Route knows one speed. About 2 s
const assert=require('assert'),{openSim,THINGS,CATALOGUE}=require('../sim'),{World}=require('../world'),{Room}=require('../room'),openStore=require('../store');
const S=openSim('haven');S.openWorld({seed:1,mode:'world',region:'haven'});S.worldStep();const R=openSim(0);R.openWorld({seed:1,mode:'race'});R.worldStep();
const {KEYBITS:K,HELD,ARMAT}=S,push=(s,a=0)=>s<<18|a<<22,flat=s=>Math.hypot(s.p.vx,s.p.vz);
const run=(sim,b,n=100,x=0,z=24)=>{const r=sim.newRunner();if(sim===S)Object.assign(r.p,{x,y:.05,z,vx:0,vy:0,vz:0});for(let i=0;i<n;i++)sim.runStep(r,[b,0,0]);return r},near=(a,b,m)=>assert(Math.abs(a-b)<.4,`${m}: ${a}, not ${b}`);
near(flat(run(S,1)),4,'walking');near(flat(run(S,1|K.sprint)),16,'sprinting');near(flat(run(S,K.sprint)),0,'sprint alone goes nowhere');
near(flat(run(S,push(15))),4,'a full stick is a key');near(flat(run(S,push(6))),1.6,'a light push');near(flat(run(S,push(6)|K.sprint)),16,'sprint wins');
{const a=run(S,push(15,8)).p;assert(a.vx>2.5&&Math.abs(a.vx+a.vz)<.1,'an eighth of a turn to the right');}
{const r=run(S,1|K.sprint);S.runStep(r,[1|K.sprint|K.jump|K.jumpP,0,0]);for(let i=0;i<30;i++)S.runStep(r,[push(4),0,0]);assert(!r.p.ground&&flat(r)>15,'in the air a light push does not brake: '+flat(r))}
{const r=run(S,1);let t=0;S.runStep(r,[1|K.slide,0,0]);assert(r.p.slide&&flat(r)>7,'you can slide out of a walk');const q=run(S,1|K.sprint);while(flat(q)>4.5&&t<200){S.runStep(q,[1,0,0]);t++}assert(t>30&&t<80,'letting go of sprint eases into a walk: '+t)}
for(const b of [1,1|K.sprint,push(15),push(3),push(3)|K.sprint])near(flat(run(R,b)),16,'Ghost Route, keys '+b);
{ // the server keeps the stick and the sprint, takes away only a weapon that is not yours, and holds both when a line is late
  const hub={D:openStore(':memory:'),worlds:new Set(),savePlace(){},savePlaces(){},embers(){},earn:()=>false,helps:()=>false,portal(){}},W=new World(hub,'haven',40),pl={id:1,name:'A',wear:{},on:true,won:{chests:[],lights:[],finds:[],made:[],beat:[],done:[],quest:{},bag:{}},send:()=>true};
  W.add(pl);W.ready(pl);const s=W.seats[0],b=push(15,16)|K.sprint|K.jumpP;assert.equal((b|15<<ARMAT)&W.mask,b|15<<ARMAT);assert.equal(b&W.held,b&~K.jumpP);
  W.put(s,{x:0,y:.05,z:24,yaw:0});const arm=THINGS.ARMS.indexOf('katana');for(let i=0;i<100;i++){W.T++;s.q.set(W.T,[push(15)|K.sprint|arm<<ARMAT,0,0]);W.life.foes.length=0;W.tick()}assert.equal(s.r.p.arm,0);near(flat(s.r),16,'on the server');
  const q=new Room({},{mode:'race',course:0});q.S=R;assert.equal(b&q.mask,b&~K.sprint)}
console.log('sprint: all good');
