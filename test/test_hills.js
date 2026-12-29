// node test/test_hills.js : hills in the endless land, without a browser. The steeper, the slower; on bare rock nobody gets up, by any means, and everybody ends at the bottom. Also which way blows throw. About 15 s
const assert=require('assert'),{openSim}=require('../sim'),{World}=require('../world'),openStore=require('../store'), RUN_=1|1<<17;      // forward and sprint
const S=openSim('wilds',{seed:20261}),L=S.land;S.openWorld({seed:1,mode:'world',region:'wilds'});S.worldStep();
const heading=(x,z)=>Math.round(Math.atan2(-x,-z)/(Math.PI*2)*65536)&65535, G=(x,z)=>{const [a,b]=L.slope(x,z),l=Math.hypot(a,b);return [a/l,b/l,l]};
const put=(x,z)=>{const r=S.newRunner();Object.assign(r.p,{x,y:L.h(x,z),z,vx:0,vy:0,vz:0,ground:true});return r}, near=(x,z)=>S.boxesNear(x,z)||L.around(x,z).some(b=>x>b.x0-9&&x<b.x1+9&&z>b.z0-9&&z<b.z1+9);
const spots=(lo,hi,n)=>{const o=[];let q=7;const rnd=()=>(q=(q*48271)%2147483647)/2147483647;for(let i=0;o.length<n&&i<2e5;i++){const x=rnd()*2400-1200,z=rnd()*2400-1200;if(L.h(x,z)<4||near(x,z))continue;const [a,b,l]=G(x,z);if(l>lo&&l<hi&&[-2,2].every(d=>{const m=G(x+a*d,z+b*d)[2];return m>lo&&m<hi}))o.push([x,z])}assert(o.length>=Math.min(n,2),`only ${o.length} places between ${lo} and ${hi}`);return o};
{ // running straight up: the speed that is left after half a second, by steepness
  const v=[[0,.3],[.4,.55],[.55,.7],[.7,.88]].map(([lo,hi])=>{const l=spots(lo,hi,10).map(([x,z])=>{const r=put(x,z),[a,b]=G(x,z);for(let i=0;i<60;i++)S.runStep(r,[RUN_,heading(a,b),0]);return Math.hypot(r.p.vx,r.p.vz)});return l.reduce((a,b)=>a+b)/l.length});
  for(let i=1;i<v.length;i++)assert(v[i]<v[i-1]-.8,'steeper is slower: '+v.map(q=>q.toFixed(1)));assert(v[0]>15&&v.at(-1)>4,'but possible: '+v.map(q=>q.toFixed(1)));
  const [x,z]=spots(.55,.7,1)[0],r=put(x,z);for(let i=0;i<120;i++)S.runStep(r,[0,0,0]);assert(Math.hypot(r.p.x-x,r.p.z-z)<.1,'and you can stand there');{const [a,b]=G(x,z),w=put(x,z);for(let i=0;i<60;i++)S.runStep(w,[1,heading(a,b),0]);assert(Math.abs(Math.hypot(w.p.vx,w.p.vz)-4)<.3,'a walk goes up at its own pace')}
  const [a,b]=G(x,z),d=put(x,z);for(let i=0;i<60;i++)S.runStep(d,[RUN_,heading(-a,-b),0]);assert(Math.hypot(d.p.vx,d.p.vz)>14,'down is as fast as ever')}
{ // bare rock: walking, jumping, dashing, sliding, climbing and gliding all end lower than they began
  const ways={walk:i=>1,run:i=>RUN_,jump:i=>RUN_|(i%50<25?16:0)|(i%50===0?64:0),dash:i=>RUN_|(i%60<30?16:0)|(i%60===0?64:0)|(i%60===20?128:0),slide:i=>RUN_|32,climb:i=>RUN_|(i%140===0?64:0)|16,stand:i=>0};
  for(const [k,f] of Object.entries(ways))for(const [x,z] of [...spots(1.05,1.5,12),...spots(1.6,4,2)]){const r=put(x,z),y=r.p.y,[a,b]=G(x,z);let top=y,i=0;S.runStep(r,[0,0,0]);for(;i<480&&(r.p.skid||i<5);i++){S.runStep(r,[f(i),heading(a,b),0]);if(r.p.ground)top=Math.max(top,r.p.y)}
    assert(top<y+.4,`${k} gets ${(top-y).toFixed(1)} m up at ${x|0},${z|0}`);if(i===480)assert(r.p.y<y-(k==='jump'||k==='climb'||k==='dash'?.5:2),`${k}: hardly lower after 4 s at ${x|0},${z|0}: ${(r.p.y-y).toFixed(2)}, slope ${G(r.p.x,r.p.z)[2].toFixed(2)}`)}
  // from anywhere on it you come to rest where you can stand, or in the water
  for(const [x,z] of spots(1.05,3,24)){const r=put(x,z);let i=0;for(;i<2400&&(G(r.p.x,r.p.z)[2]>.9||i<10)&&!r.p.swim;i++)S.runStep(r,[0,0,0]);assert(i<2400,`stuck at ${x|0},${z|0}`);assert(r.p.y<L.h(x,z)+.1)}}
{ // a run-up helps a little, not to the top; and the slip shows as a slide to others
  const [x,z]=spots(1.05,1.5,1)[0],[a,b]=G(x,z),r=put(x,z);Object.assign(r.p,{vx:a*20,vz:b*20});let top=r.p.y,seen=false;for(let i=0;i<240;i++){S.runStep(r,[RUN_,heading(a,b),0]);top=Math.max(top,r.p.y);seen||=S.poseOf(r.p)===2}assert(top-L.h(x,z)<6);assert(seen)}
{ // two who rush at each other a little out of line are thrown back the way they came, not sideways
  const D=openStore(':memory:');for(const off of [-.9,-.5,0,.5,.9])for(const who of ['foe','player']){
    const pl={id:1,name:'P',wear:{},on:true,won:{bag:{},lights:[],chests:[],finds:[],made:[],beat:[],quest:{},done:[],secrets:[]},send:()=>true},W=new World({D,worlds:new Set(),trade:()=>true,savePlace(){},savePlaces(){},portal(){},embers(){},earn(){}},'haven',8);W.add(pl);W.ready(pl);
    const s=W.seats[0],p=()=>s.r.p,f=W.life.foes.find(f=>f.type==='crab'),{x,y,z}=f.home;W.life.foes.splice(0,1e3,f);Object.assign(p(),{x:x+off,y:y+.05,z:z+(who==='foe'?4:1),vx:0,vy:0,vz:who==='foe'?-14:0,ground:true,yaw:0,look:0});s.q.clear();s.safeT=0;
    if(who==='foe'){Object.assign(f,{x,y,z,vx:0,vz:13,vy:0,state:3,at:W.life.T,hit:new Set(),yaw:Math.PI,think:1e9});let v;for(let i=0;i<60&&!v;i++){W.T++;s.heard=W.T;W.tick();if(p().vy>4)v=[p().vx,p().vz]}assert(v&&v[1]>8&&Math.abs(v[0])<v[1]*.3,`thrown ${v} from ${off}`)}
    else{Object.assign(f,{x,y,z,vx:0,vz:0,vy:0,state:0,think:1e9,prey:null,at:W.life.T});let v;for(let i=0;i<60&&!v;i++){W.T++;s.heard=W.T;s.q.set(W.T,[i===1?512:0,0,0]);W.tick();if(f.state===4)v=[f.vx,f.vz]}assert(v&&v[1]<0&&Math.abs(v[0])<-v[1]*.45,`the crab is thrown ${v} from ${off}`)}}
}
console.log('hills: all good');
