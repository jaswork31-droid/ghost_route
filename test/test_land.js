// node test/test_land.js : the endless land, without a browser: one seed is one land, you walk on what is there, cliffs, water, shrines, chests, creatures that sleep and wake, and what each player is told. About 6 s
const assert=require('assert'),{openSim,ISLANDS,THINGS}=require('../sim'),{World}=require('../world'),openStore=require('../store'),K={f:1,jump:16,jumpP:64,punch:512};
const yaw=(x,z)=>Math.round(Math.atan2(-x,-z)/(Math.PI*2)*65536)&65535, same=o=>JSON.stringify([[...o.H],o.boxes,o.trees,o.rocks,o.nodes,o.foes,o.chest,o.shrine]);
{ // the same seed gives the same land, in any order and after it was forgotten; another seed gives another; neighbours meet without a gap
  const a=openSim('wilds'),b=openSim('wilds'),c=openSim('wilds',{seed:77});assert.equal(a.land.seed,ISLANDS.wilds.land);assert.equal(a.courseSum(),b.courseSum());assert.notEqual(a.courseSum(),c.courseSum());b.land.cell(9,9);
  for(const [x,z] of [[0,0],[-7,3],[120,-300],[-468,468]]){const s=same(a.land.cell(x,z));assert.equal(s,same(b.land.cell(x,z)));assert.notEqual(s,same(c.land.cell(x,z)));a.land.cells.clear();assert.equal(s,same(a.land.cell(x,z)))}
  for(let i=-8;i<8;i++)for(let j=-8;j<8;j++)for(let k=0;k<33;k++){assert.equal(a.land.cell(i,j).H[k*33+32],a.land.cell(i+1,j).H[k*33]);assert.equal(a.land.cell(i,j).H[32*33+k],a.land.cell(i,j+1).H[k])}
  a.land.room=100;for(let i=0;i<400;i++)a.land.cell(i,50);assert(a.land.cells.size<=100,'what is kept has a limit')}
{ // everything stands where it should, in many seeds
  let foes=0,chests=0,kinds=new Set();for(const seed of [1,2,3,ISLANDS.wilds.land]){const S=openSim('wilds',{seed}),L=S.land;for(let i=-7;i<=7;i++)for(let j=-7;j<=7;j++){const c=L.cell(i,j);
      for(const [k,x,y,z] of c.nodes){assert(THINGS.NODES[k],k);S.boxesNear(x,z);assert(Math.abs(S.groundAt(x,z,y+.3)-y)<.15,`node ${k} at ${x},${y},${z}`)}
      for(const [k,x,y,z] of c.foes){foes++;kinds.add(k);assert(S.FOES[k],k);S.boxesNear(x,z);assert(S.groundAt(x,z,y+.3)>y-9)}
      if(c.chest){chests++;const q=c.chest;S.boxesNear(q.x,q.z);assert(Math.abs(S.groundAt(q.x,q.z,q.y+.3)-q.y)<.15,'chest '+JSON.stringify(q))}for(const b of c.boxes)assert(b.x1>b.x0&&b.y1>b.y0&&b.z1>b.z0&&b.ref)}
    for(let i=-9;i<=9;i++)for(let j=-9;j<=9;j++){const s=L.shrine(i,j);assert.equal(L.shrineOf(s.code),s);assert(S.stands({x:s.x,y:s.y,z:s.z}),`seed ${seed}: shrine ${i},${j}`);assert.equal(L.shrineAt(s.x,s.z),s)}}
  assert(foes>150&&chests>100&&kinds.size>9,[foes,chests,kinds.size].join())}
{ // run for a minute each way (131073: forward and sprint): never under the ground, hardly ever stuck, no falls; and the edge of the land holds
  const S=openSim('wilds'),L=S.land;S.openWorld({seed:1,mode:'world',region:'wilds'});S.worldStep();
  for(let d=0;d<8;d++){const r=S.newRunner();let stuck=0,round=0;for(let i=0;i<7200;i++){if(r.p.skid||stuck>120)round=300;else if(round)round--;      // bare rock: go round it
    S.runStep(r,[131073|(i%200<20||stuck>30?16:0)|(i%200===0||stuck>30&&i%60===0?64:0),Math.round((d/8+(round?.22:0))*65536)&65535,0]);const p=r.p;assert(p.y>=L.hAt(p.x,p.z,p.y)-1e-6,'under the ground');stuck=Math.hypot(p.vx,p.vz)<3?stuck+1:Math.max(0,stuck-2)}assert.equal(r.falls,0);assert(Math.hypot(r.p.x,r.p.z)>250,`way ${d}: ${r.p.x}, ${r.p.z}`)}
  const r=S.newRunner();Object.assign(r.p,{x:29990,y:5,z:0});for(let i=0;i<400;i++)S.runStep(r,[1,yaw(1,0),0]);assert(r.p.x<30000&&r.falls===0);
  // a cliff: nobody gets up it, by running or by jumping and holding on
  let spot=null;for(let x=-900;x<900&&!spot;x+=2)for(let z=-900;z<900;z+=26){const a=L.h(x,z),b=L.h(x+4,z);if(a>1.5&&b-a>6.4&&b-a<7.5&&Math.abs(L.h(x-4,z)-a)<.8&&Math.abs(L.h(x+8,z)-b)<1&&!L.around(x,z).some(q=>Math.abs((q.x0+q.x1)/2-x)<12&&Math.abs((q.z0+q.z1)/2-z)<5)){spot=[x,a,z,b];break}}
  assert(spot,'there is a cliff');const go=(keys,n)=>{const r=S.newRunner();S.boxesNear(spot[0],spot[2]);Object.assign(r.p,{x:spot[0]-4,y:L.h(spot[0]-4,spot[2])+.1,z:spot[2]});let climbed=0;for(let i=0;i<n;i++){S.runStep(r,[keys(i),yaw(1,0),0]);climbed+=r.p.climb}return [r.p,climbed]};
  const [q,n]=go(i=>1|16|(i===24?64:0),400);assert(n===0&&q.y<spot[1]+3,'not climbed: '+[q.y,n,spot]);
  // the sea: you swim in it
  let sea=null;for(let i=0;!sea;i++){const x=i*7%1500-700,z=i*13%1700-800;if(L.h(x,z)<-4)sea=[x,z]}const w=S.newRunner();Object.assign(w.p,{x:sea[0],y:1,z:sea[1]});for(let i=0;i<300;i++)S.runStep(w,[0,0,0]);assert(w.p.swim&&Math.abs(w.p.y+1.6)<.6,'afloat: '+w.p.y)}
function world(n){const hub={D:openStore(':memory:'),worlds:new Set(),trade:()=>true,savePlace(){},savePlaces(){},portal(){},embers(){},earn(pl,kind,key){const l=pl.won[kind];return !l.includes(key)&&!!l.push(key)}},W=new World(hub,'wilds',40);
  for(let i=0;i<n;i++){const pl={id:i+1,name:'P'+i,wear:{},on:true,won:{bag:{},lights:[],chests:[],finds:[],made:[],beat:[]},got:[],send(m){this.got.push(typeof m==='string'?JSON.parse(m):m);return true}};W.add(pl);W.ready(pl)}
  return Object.assign(W,{go(k,keys=()=>[0,0,0]){for(let i=0;i<k;i++){W.T++;for(const s of W.seats){s.q.set(W.T,keys(s,i));s.heard=W.T}W.tick()}},at(i,x,y,z,cp){W.put(W.seats[i],{x,y,z,cp})},told:(i,k)=>W.seats[i].pl.got.filter(m=>m.k===k)})}
{ // creatures wake where somebody is, keep their wounds while nobody is there, and only those near you are ever told to you
  const W=world(2),L=W.S.land;let c;for(let i=5;!c;i++){const q=L.cell(i,4);if(q.foes.length>1&&!['leech'].includes(q.foes[0][0]))c=q}const [,x,y,z]=c.foes[0],id='f'+L.idOf(c,0);
  W.go(30);assert(!W.life.foes.some(f=>f.id===id));W.at(0,x+30,L.h(x+30,z)+1,z);W.go(30);const f=W.life.foes.find(f=>f.id===id);assert(f,'awake');f.hp-=1;f.F={...f.F,see:-1};W.go(30);const seen=i=>W.told(i,'w').some(m=>m.ps?.some(r=>r[0]===id));assert(seen(0)&&!seen(1),'told to whoever is near, and to nobody else');
  W.at(0,0,4,0);W.go(150);assert(!W.life.foes.includes(f),'asleep again');assert(W.told(0,'w').some(m=>m.gone?.includes(id)));W.at(0,x+30,L.h(x+30,z)+1,z);W.go(30);assert.equal(W.life.foes.find(q=>q.id===id).hp,f.hp,'and it remembers')}
{ // chests are for whoever comes first and fill again; materials grow back; numbers that name nothing do nothing
  const W=world(2),L=W.S.land;let c;for(let i=2;!c;i++){const q=L.cell(i,-3);if(q.chest&&!q.foes.length)c=q}const i=L.idOf(c,0);W.use(W.seats[0].pl,'chest',i);assert(!W.told(0,'lid').length,'too far away');W.at(0,c.chest.x,c.chest.y,c.chest.z+1);W.use(W.seats[0].pl,'chest',i);W.use(W.seats[0].pl,'chest',i);assert.equal(W.told(0,'opened').length,1);assert.deepEqual([W.seats[0].pl.won.chests,W.seats[1].pl.won.chests],[['wilds:0'],[]],'it counts for whoever opened it, once');assert(W.told(1,'drop').length>6);
  assert.deepEqual(W.life.state(W.seats[1]).lids,[i]);W.life.T+=600*120;W.go(61);assert.equal(W.told(1,'lid').at(-1).up,0);
  let g;for(let k=2;!g;k++){const q=L.cell(k,2);if(q.nodes.length&&q.nodes[0][0]!=='flower')g=q}const [,x,y,z]=g.nodes[0],n=L.idOf(g,0);W.at(1,x+1.2,y+.2,z);for(let k=0;k<5;k++){W.use(W.seats[1].pl,'node',n);W.go(50)}assert.equal(W.told(0,'node').at(-1).up,0);assert.equal(W.life.state(W.seats[1]).nodes[n],0);W.life.T+=300*120;W.go(61);assert.equal(W.told(0,'node').at(-1).up,1);
  for(const bad of [-1,1.5,1e12,268435455,NaN,undefined,'x',i+1])for(const k of ['chest','node','bell'])W.use(W.seats[0].pl,k,bad)}
{ // a shrine you touch is where you come back, wherever it is
  const W=world(1),L=W.S.land,s=L.shrine(-3,5),r=W.seats[0].r;W.at(0,s.x+1,s.y,s.z);W.go(20);assert.equal(r.cp,s.code);r.p.y=-50;W.go(20);assert(Math.hypot(r.p.x-s.x,r.p.z-s.z)<3);const at=W.whereOf(W.seats[0]),V=world(1);V.put(V.seats[0],at);assert.equal(V.seats[0].r.cp,s.code);V.put(V.seats[0],{x:0,y:4,z:0,cp:70000});assert.equal(V.seats[0].r.cp,s.code,'nonsense is ignored')}
{ // places without events run on past the moment an event would begin
  for(const id of Object.keys(ISLANDS)){const S=openSim(id);S.openWorld({seed:1,mode:'world',region:id});const L=S.openLife(id,{say(){},near(){},tell(){}}),q={id:1,r:S.newRunner(),won:{beat:[],lights:[],finds:[],chests:[],made:[],bag:{}},hp:5};L.T=300*120-5;for(let i=0;i<20;i++)L.all([q])}}
console.log('land: all good');
