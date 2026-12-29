// node test/test_caves.js : caves and digging in the endless land, without a browser. Every tunnel can be walked both ways, nobody sinks into or leaves the rock, a dug hole is the same for everybody and at any tick. About 10 s
const assert=require('assert'),{openSim}=require('../sim');
const S=openSim('wilds',{seed:48}),L=S.land;S.openWorld({seed:1,mode:'world',region:'wilds'});S.worldStep();
const heading=(x,z)=>Math.round(Math.atan2(-x,-z)/(Math.PI*2)*65536)&65535,put=(x,y,z)=>{const r=S.newRunner();Object.assign(r.p,{x,y,z,vx:0,vy:0,vz:0,ground:true});return r};
{ // the same seed gives the same caves, and nearly every block of land has a system with a mouth you can reach
  const o=openSim('wilds',{seed:48}).land;let n=0,halls=0;for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++){const s=L.caves.system(a,b);assert.deepEqual(s,o.caves.system(a,b));if(s){n++;halls+=s.halls.length;for(const m of s.mouths)assert(m.y>2,'a mouth is on dry land')}}
  assert(n>30&&halls>n*4,`${n} of 49 blocks have caves, with ${halls} halls`);assert(L.caves.system(0,0),'one is close to where everybody arrives')}
{ // running (131073: forward and sprint): from one end of each tunnel to the other, and back
  let walked=0,failed=[];for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const q of L.caves.system(a,b)?.prims||[]){if(q.t)continue;for(const [x0,y0,z0,x1,y1,z1] of [[q.x0,q.y0,q.z0,q.x1,q.y1,q.z1],[q.x1,q.y1,q.z1,q.x0,q.y0,q.z0]]){
    const f=L.floorAt(x0,z0,y0+1.8);if(f===null)continue;const r=put(x0,f,z0),far=Math.hypot(x1-x0,z1-z0);let best=1e9,i=0,aside=0,side=1;for(;i<120*(2+far/3)&&best>1.6;i++){const p=r.p;const way=heading(x1-p.x,z1-p.z)+(Math.hypot(p.vx,p.vz)<5&&i>40||i<aside?(i>=aside&&(aside=i+40,side=-side),side*13000):0);S.runStep(r,[131073|(i%90<25&&Math.hypot(p.vx,p.vz)<6?16|(i%90===0?64:0):0),way&65535,0]);best=Math.min(best,Math.hypot(p.x-x1,p.z-z1));
      assert(L.dens(p.x,p.y+.7,p.z)<.12,`inside the rock at ${p.x.toFixed(1)} ${p.y.toFixed(1)} ${p.z.toFixed(1)}`)}
    walked++;if(best>1.6)failed.push([x0|0,y0|0,z0|0,x1|0,y1|0,z1|0,best.toFixed(1)].join())}}
  assert(walked>80&&failed.length<walked*.04,`${failed.length} of ${walked} ways are blocked: ${failed.slice(0,8).join(' | ')}`)}
{ // running, jumping and dashing about at random: never through a wall, never out of the bottom
  const s=L.caves.system(0,0);let q=5;const rnd=()=>(q=(q*48271)%2147483647)/2147483647;for(const h of s.halls){const r=put(h.x,h.y+.3,h.z);let y=0;for(let i=0;i<1500;i++){if(i%40===0)y=rnd()*65536|0;const k=rnd();S.runStep(r,[1|(k<.04?16|64:k<.3?16:0)|(k>.985?128:0)|(k>.97?32:0),y,(rnd()-.5)*2e4|0]);const p=r.p;assert(L.dens(p.x,p.y+.7,p.z)<.3&&p.y>L.DEEP-1,`in the rock: ${L.dens(p.x,p.y+.7,p.z).toFixed(2)} at ${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)} tick ${i}`)}}}
{ // digging: a hole counts from its tick, an earlier tick finds the ground whole, and another machine that hears of it later has the very same rock
  let x=0,z=0;for(let i=60;;i+=7){x=i;z=-i/2;if(L.h(x,z)>8&&!L.around(x,z).some(b=>x>b.x0-4&&x<b.x1+4&&z>b.z0-4&&z<b.z1+4)&&!L.under(x,z))break}
  const y=L.h(x,z),r=put(x,y,z),T=S.net.T,ball=[x*4,Math.round((y-.4)*4),z*4,18];for(let i=0;i<30;i++)S.runStep(r,[0,0,0]);assert(Math.abs(r.p.y-y)<.05,'standing on whole ground');
  L.dig(ball,T+20);assert.equal(L.solid(x,y-.6,z),true,'not yet');for(let i=0;i<20;i++)S.worldStep();assert.equal(L.solid(x,y-.6,z),false,'now');
  for(let i=0;i<120;i++)S.runStep(r,[0,0,0]);assert(r.p.y<y-1.6&&r.p.ground,'you stand at the bottom of the hole: '+(y-r.p.y).toFixed(2));
  const deep=L.floorAt(x,z,y+1);S.worldAt(T+5);assert.equal(L.solid(x,y-.6,z),true,'as it was');assert(Math.abs(L.floorAt(x,z,y+1)-y)<.06);S.worldAt(S.net.T);assert.equal(L.floorAt(x,z,y+1),deep,'and back');
  const o=openSim('wilds',{seed:48});o.openWorld({seed:1,mode:'world',region:'wilds'});o.land.dig(ball,0);o.worldStep();for(let i=-3;i<=3;i++)for(let k=-3;k<=3;k++)for(let j=-4;j<3;j++)assert.equal(o.land.dens(x+i*.7,y+j*.6,z+k*.7),L.dens(x+i*.7,y+j*.6,z+k*.7),'the same rock');
  L.cells.clear();assert.equal(L.floorAt(x,z,y+1),deep,'a cell that was forgotten has its holes again');
  // a tunnel straight down does not get through the bottom of the world
  for(let k=0;k<60;k++)L.dig([x*4,Math.round((y-k*1.5)*4),z*4,20],S.net.T);assert(L.floorAt(x,z,y)>=L.DEEP-.6&&L.floorAt(x,z,y)<L.DEEP+1.5,'bedrock: '+L.floorAt(x,z,y))}
{ // nothing is hollow beside or under the sea
  let n=0;for(let i=0;i<4e5&&n<30;i++){const x=(i*37)%3000-1500,z=(i*91)%3100-1550;if(L.h(x,z)>-1)continue;n++;L.dig([x*4,Math.round(L.h(x,z)*4),z*4,20],S.net.T);assert(L.solid(x,L.h(x,z)-.3,z),'the sea floor stays whole')}assert(n>9)}
/* From here on with the real rules: a world with players in it */
const {World}=require('../world'),openStore=require('../store'),ARM=S.ARMS,PICK=ARM.indexOf('pickaxe'),ROD=ARM.indexOf('rod');
function world(D=openStore(':memory:'),n=2){const bag=(b,g)=>{for(const [k,v] of Object.entries(g))b[k]=(b[k]||0)+v},hub={D,worlds:new Set(),trade(pl,cost,gives,made){const b=pl.won.bag;for(const k in cost)if((b[k]||0)<cost[k])return false;for(const k in cost)b[k]-=cost[k];bag(b,gives);if(made)pl.won.made.push(made);return true},savePlace(){},savePlaces(){},portal(){},embers(){},earn:()=>false},W=new World(hub,'wilds',40);
  for(let i=0;i<n;i++){const pl={id:i+1,name:'P'+i,wear:{},on:true,won:{bag:{},lights:[],chests:[],finds:[],made:[],beat:[],done:[],quest:{}},got:[],send(m){this.got.push(typeof m==='string'?JSON.parse(m):m);return true}};W.add(pl);W.ready(pl)}
  return Object.assign(W,{go(k,keys=()=>[0,0,0]){for(let i=0;i<k;i++){W.T++;for(const s of W.seats){s.q.set(W.T,keys(s,i));s.heard=W.T}W.tick()}},at(i,x,y,z){W.put(W.seats[i],{x,y,z,yaw:0});W.seats[i].safeT=1e9},told:(i,k)=>W.seats[i].pl.got.filter(m=>m.k===k),won:i=>W.seats[i].pl.won})}
const {ARMAT,KEYBITS}=S,hit=arm=>arm<<ARMAT|KEYBITS.atk;
{ // the wood pickaxe and the wood rod are everybody's from the first moment; everything else has to be earned
  const W=world();assert(W.holds(W.seats[0],PICK)&&W.holds(W.seats[0],ROD)&&!W.holds(W.seats[0],1));assert.equal(S.tierOf('pickaxe',W.won(0)),0);assert.equal(S.TOOLS.pickaxe[0].name,'Wood pickaxe');assert.equal(S.TOOLS.rod[0].name,'Wood fishing rod')}
{ // felling: a tree gives way, stops being solid at one tick for everybody, comes down and bursts into wood; later it stands there again
  const W=world(),L=W.S.land;let c,k;for(let i=3;!c;i++){const q=L.cell(i,2);k=q.trees.findIndex(([x,y,z,s])=>!q.foes.length&&s>1&&q.trees.every(o=>o[0]===x||Math.hypot(o[0]-x,o[2]-z)>6)&&Math.abs(L.h(x,z+1.6)-y)<.4);if(k>=0)c=q}
  const [x,y,z,size]=c.trees[k],id=L.idOf(c,64+k),keys=s=>s===W.seats[0]?[hit(PICK),0,2500]:[0,0,0];W.at(0,x,y+.1,z+1.7);W.at(1,x+30,L.h(x+30,z)+1,z);W.go(500,s=>W.told(0,'fell').length?[0,0,0]:keys(s));
  const f=W.told(1,'fell')[0];assert(f&&f.i===id,'everybody hears of it');assert(W.told(0,'pow').some(m=>m.w==='chip'&&m.i===id&&m.left<1));assert(!L.around(x,z).some(b=>b.id===id),'no longer solid');
  W.go(300);const l=W.told(0,'drop').filter(m=>m.d.kind==='wood');assert(l.length>1&&l.every(m=>Math.hypot(m.d.x-x,m.d.z-z)<9),'wood lies about: '+l.length);assert.equal(l.reduce((s,m)=>s+(m.d.n||1),0),S.FELL.tree.gives({size}).wood);
  const [d]=l;W.at(0,d.d.x,d.d.y+.2,d.d.z);W.go(30);assert(W.won(0).bag.wood>=(d.d.n||1),'picked up');
  W.at(0,x+60,L.h(x+60,z)+1,z);W.life.T+=241*120;W.go(130);assert(W.told(0,'back').some(m=>m.i===id));assert(L.around(x,z).some(b=>b.id===id),'grown again')}
{ // a stone arch comes down as a whole: nothing of it is solid any more, what lay on it is down, and it leaves a lot of stone
  const W=world(),L=W.S.land;let c;for(let r=2;!c;r++)for(let i=-r;i<=r;i++)for(const q of [L.cell(i,r),L.cell(i,-r)])if(q.wonder?.kind==='arch'&&!q.foes.length)c=q;const w=c.wonder,id=L.idOf(c,255),n=L.around(w.x,w.z).filter(b=>b.id===id).length;assert(n>10);
  W.at(0,w.x,w.y+.1,w.z);W.at(1,w.x+20,L.h(w.x+20,w.z)+1,w.z);for(let i=0;i<60&&!W.told(1,'fell').length;i++)W.S.boxesNear(w.x,w.z),W.life.fellFor(W.seats[0],id,2);W.go(330);assert.equal(L.around(w.x,w.z).filter(b=>b.id===id).length,0);assert.equal(W.S.domeAt?.(w.x,w.z,99)??null,null);
  const stone=W.told(0,'drop').filter(m=>m.d.kind==='stone').reduce((s,m)=>s+(m.d.n||1),0);assert.equal(stone,S.SPOILS.arch.stone);assert(W.told(0,'lid').some(m=>m.up),'its chest came down and burst');
  const late={id:9,name:'Late',wear:{},on:true,won:{bag:{},lights:[],chests:[],finds:[],made:[],beat:[],done:[],quest:{}},got:[],send(m){this.got.push(typeof m==='string'?JSON.parse(m):m);return true}};W.add(late);W.ready(late);assert(late.got.find(m=>m.k==='home').life.gone.includes(id),'who comes later is told that it is down')}
{ // digging with the pickaxe: straight down into the ground, stone in the bag; kept for the next time the server starts; not at a shrine and not by the water
  const D=openStore(':memory:'),W=world(D),L=W.S.land;let x=70,z=20;while(L.h(x,z)<9||L.under(x,z)||L.around(x,z).some(b=>x>b.x0-5&&x<b.x1+5&&z>b.z0-5&&z<b.z1+5)||L.cellAt(x,z).foes.length||L.cellAt(x,z).nodes.some(n=>Math.hypot(n[1]-x,n[3]-z)<6)){x+=3;z+=1}
  const y=L.h(x,z);W.at(0,x,y+.1,z);W.at(1,x+20,L.h(x+20,z)+1,z);W.go(900,s=>s===W.seats[0]?[hit(PICK),0,14500]:[0,0,0]);const p=W.seats[0].r.p;if(process.env.D)console.log(p.fy,p.look,p.mv,p.arm,p.y-y,p.x-x,p.z-z,W.told(0,'dig').slice(0,9).map(m=>m.b.map((v,i)=>i<3?+(v/4-[x,y,z][i]).toFixed(1):v)),W.told(0,'nodig').length,W.life.foes.length,W.S.net.T);assert(p.y<y-3,'he has dug himself in: '+(y-p.y).toFixed(1));assert(W.won(0).bag.stone>6);
  const n=W.told(1,'dig').length;assert(n>5&&W.told(1,'dig').every(m=>m.t>0));assert.equal(D.digs().length,n);
  const V=world(D,1),M=V.S.land;for(let k=0;k<9;k++)assert.equal(M.dens(x,y-k*.5,z),L.dens(x,y-k*.5,z),'the hole is still there');V.at(0,x+5,M.h(x+5,z)+1,z);V.go(130);assert.equal([...V.told(0,'home').flatMap(m=>m.life.digs||[]),...V.told(0,'digs').flatMap(m=>m.l)].length,n,'and somebody who comes near is told of it');
  W.at(0,3,4.1,3);W.go(200,s=>s===W.seats[0]?[hit(PICK),0,14500]:[0,0,0]);assert(W.told(0,'nodig').length&&D.digs().length===n,'not at a shrine')}
{ // rock that hangs on nothing falls: a lump is cut off from below and all round
  const W=world(),L=W.S.land;let x=70,z=20;while(L.h(x,z)<14||L.under(x,z)||L.cellAt(x,z).foes.length||L.around(x,z).some(b=>x>b.x0-8&&x<b.x1+8&&z>b.z0-8&&z<b.z1+8)){x+=3;z+=1}const y=L.h(x,z);W.at(0,x+14,L.h(x+14,z)+.1,z);
  for(let i=-6;i<=6;i++)for(let k=-6;k<=6;k++)for(let j=0;j<8;j++)if(Math.max(Math.abs(i),Math.abs(k))>=4||j===0)L.dig([Math.round((x+i)*4),Math.round((y-5+j*1.4)*4),Math.round((z+k)*4),14],W.S.net.T);assert(L.solid(x,y-1.2,z),'the lump is still up');W.life.settle({t:0,x,y:y-5,z,r:1.4,q:W.seats[0]});W.go(60);assert(!L.solid(x,y-1.2,z),'and now it has come down');assert(W.told(0,'dig').every(m=>m.f===1))}
{ // the tools get better at a workbench, one after the other, and a better one does more
  const W=world(),q=W.seats[0],b=W.won(0).bag,[,X,Y,Z]=S.ISLANDS.wilds.stations[0];Object.assign(b,{stone:99,wood:99,ingot:99,plank:99,crystal:99,stardust:99,cloth:99});W.life.craft(q,'pick2');assert(W.told(0,'nocraft').length,'only at the bench');W.at(0,X,Y+.1,Z+1.4);W.go(2);
  W.life.craft(q,'pick3');assert(!W.won(0).made.length,'not before the stone one');for(const k of ['pick2','pick3','pick4','rod2','rod3','rod4'])W.life.craft(q,k);assert.equal(S.tierOf('pickaxe',W.won(0)),3);assert.equal(S.tierOf('rod',W.won(0)),3);assert.equal(b.stone,87);W.life.craft(q,'pick4');assert.equal(W.won(0).made.length,6,'once each');
  for(const t of Object.values(S.TOOLS))for(let i=1;i<t.length;i++)assert(t[i].power>t[i-1].power||t[i].luck>t[i-1].luck)}
{ // the rod in hand: the button casts, a bite comes, the button pulls
  const W=world(),L=W.S.land;let at=null;for(let i=0;!at&&i<40000;i++){const x=i%200*5-500,z=(i/200|0)*5-500,h=L.h(x,z);if(h>.4&&h<1.4&&L.h(x,z-5.5)<-1.3&&!L.around(x,z).some(b=>x>b.x0-2&&x<b.x1+2&&z>b.z0-2&&z<b.z1+2)&&Math.abs(L.slope(x,z)[0])<.4&&Math.abs(L.slope(x,z)[1])<.6)at=[x,h,z]}
  W.at(0,at[0],at[1]+.05,at[2]);let pull=0;const keys=s=>s!==W.seats[0]?[0,0,0]:[ROD<<ARMAT|(pull-->0?KEYBITS.atk:0),0,0];W.go(60,keys);pull=3;W.go(60,keys);assert(W.told(0,'line').some(m=>m.at),'the line is out');for(let i=0;i<1100&&!W.told(0,'bite').length;i++)W.go(1,keys);assert(W.told(0,'bite').length);pull=3;W.go(60,keys);assert(W.told(0,'reel').some(m=>m.got),JSON.stringify(W.told(0,'reel')))}
console.log('ok caves');process.exit(0);
