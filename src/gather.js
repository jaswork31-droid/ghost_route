/* ---------- Digging and felling in the endless land ----------
   Part of life.js, so it runs on the server for everybody and in the page for somebody alone. The rock itself is in caves.js and land.js; here is who may dig where, what comes out of it,
   how much a tree, a wall or a whole landmark can take, and what happens once it gives way: from one tick on it is no longer solid, it falls, and where it comes down it bursts into materials.
   A thing: {id, kind: tree, rock, ruin, hall or wonder, x,y,z, size, c: its cell}. A new kind of landmark needs a line in SPOILS */
const SPOILS={tree:{wood:44,plant:16,stardust:1},mushroom:{plant:40,wood:14,stardust:2},crystal:{crystal:30,stone:12,stardust:2},arch:{stone:44,metal:4},fall:{stone:30,crystal:6,plant:8},village:{plank:26,stone:18,cloth:6,metal:4},stones:{stone:34,crystal:4},bridge:{stone:36,wood:8,cloth:4},
  shrine:{stone:26,crystal:12,stardust:2},garden:{stone:22,wood:18,plant:20},cave:{stone:36,metal:12},ruins:{stone:40,metal:5},tower:{stone:44,metal:6},stairs:{stone:42},ring:{stone:30,crystal:12,stardust:4}};
const DEPTHS_={crystal:{crystal:14,stone:6},shroom:{plant:16,stardust:1},ruin:{stone:20,metal:4,crystal:3},ore:{metal:12,stone:8,wood:6},den:{stone:14,metal:3}};
/* hard: how much it takes; falls: seconds until it is down; back: seconds until it stands there again */
const FELL={tree:{hard:t=>3+t.size*4,falls:t=>.95+t.size*.3,back:240,gives:t=>({wood:Math.round(3+t.size*4),plant:1})},rock:{hard:t=>2+t.size*4,falls:()=>.12,back:300,gives:t=>({stone:Math.round(2+t.size*4),...(t.size>1.8&&{metal:2})})},
  ruin:{hard:t=>clamp(t.size*.5,6,34),falls:()=>1,back:600,gives:t=>({stone:Math.round(clamp(t.size*.35,3,26))})},hall:{hard:()=>20,falls:()=>1.1,back:1200,gives:t=>DEPTHS_[t.theme]},wonder:{hard:()=>46,falls:()=>1.9,back:1200,gives:t=>SPOILS[t.theme]}};
function thingOf(id){                                // the thing a number stands for, whether or not it stands right now
  const c=land.cellOf(id),k=id%256;if(!c)return null;const at=(kind,q)=>q?{id,kind,x:q[0],y:q[1],z:q[2],size:q[3],turn:q[4],c}:null;
  if(k===255){const w=c.wonder;return w&&{id,kind:'wonder',theme:w.kind,x:w.x,y:w.y,z:w.z,size:12,c,w}}if(k>=250){const w=c.halls[k-250];return w?{id,kind:'hall',theme:w.theme,x:w.x,y:w.y,z:w.z,size:w.hall[0]*.7,c,w}:null}
  if(k>=192){const b=c.boxes.find(b=>b.id===id);return b?{id,kind:'ruin',x:(b.x0+b.x1)/2,y:max(b.y0,min(b.y1-.5,land.h((b.x0+b.x1)/2,(b.z0+b.z1)/2))),z:(b.z0+b.z1)/2,size:(b.x1-b.x0)*(b.z1-b.z0)*min(9,b.y1-b.y0),c,b}:null}
  return k>=160?at('rock',c.rocks[k-160]):k>=64?at('tree',c.trees[k-64]):null}
function openGather({L,G,env,drop,chip,nodesBy,nodeState,lids}){
  const worn=new Map(),falls=[],loose=[],sent=new Map(),block=(x,z)=>Math.floor(x/256)+','+Math.floor(z/256),flat=(a,b)=>hypot(a.x-b.x,a.z-b.z),lag=()=>env.lag||1;let known=new Set();
  const file=q=>{const k=block(q[0]/4,q[2]/4);let l=sent.get(k);if(!l)sent.set(k,l=[]);l.push(q)};
  for(const q of env.digs?.()||[]){file(q);G.dig(q,0);known.add(q.join())}
  /* Holes are told by squares of 256 m, when somebody comes near one */
  const near_=q=>{const {x,z}=q.r.p,l=[];q.knows??=new Set();for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){const k=block(x+i*200,z+j*200);if(!q.knows.has(k)){q.knows.add(k);const o=sent.get(k);if(o)l.push(...o)}}return l};
  const O={state(q){q.knows=null;return {digs:near_(q),gone:falls.map(f=>f.id)}}};
  const camp=(x,z,r)=>{const s=G.shrineAt(x,z);return hypot(x-s.x,z-s.z)<r||hypot(x,z)<r+14};
  /* A hole. ball: whole numbers, see land.js. Returns why not, or nothing */
  function hole(ball,q,quiet_){
    const key=ball.join(),[x,y,z]=ball.map(v=>v/4);if(known.has(key))return;if(camp(x,z,13))return 'The ground at a shrine cannot be dug';if(G.h(x,z)<2.4)return 'Too wet to dig here';if(y<G.DEEP+1.5)return 'Nothing gets through this rock';
    if(known.size>=60000)return 'The land needs a rest from digging';      // shortcut: more only after the server has started again and closed the oldest, see DUG in store.js. Close them while it runs if this is ever reached
    known.add(key);file(ball);env.dug?.(ball);const t=net.T+lag();G.dig(ball,t);env.tell({k:'dig',b:ball,t,by:q.id,...(quiet_&&{f:1})});loose.push({t:t+1,x,y,z,r:ball[3]/10,q})}
  function dig(q,[x,y,z],tool,wide=1){
    const why=hole([Math.round(x*4),Math.round(y*4),Math.round(z*4),Math.round(tool.r*wide)],q);if(why)return env.say(q,{k:'nodig',why});
    const v=G.caves.vein(x,y,z,G.h(x,z)-y),n=1+(tool.power>4?1:0),got=v?{[v===1?'metal':'crystal']:n+(wide>1?1:0),stone:1}:{stone:n+(wide>1?2:0)};give(q,got)}
  const give=(q,l)=>{const got={};for(const [k,n] of Object.entries(l)){const m=min(n,STACK-(q.won.bag[k]||0));if(m>0)got[k]=m}if(Object.keys(got).length&&env.trade(q,{},got))env.say(q,{k:'got',got})};
  /* What a point touches: something to gather, a thing, or the rock */
  function touch(x,y,z){
    for(const [i,[,a,b,c]] of nodesBy({x,z}))if(nodeState(i).left>0&&hypot(a-x,c-z)<.8&&y>b-.3&&y<b+1.8)return {node:i};
    for(const b of boxes)if(b.id&&x>b.x0-.12&&x<b.x1+.12&&z>b.z0-.12&&z<b.z1+.12&&y>b.y0&&y<b.y1+.12)return {id:b.id};
    const c=G.cellAt(x,z);for(let i=0;i<c.rocks.length;i++){const [a,b,d,s]=c.rocks[i];if(hypot(a-x,d-z)<s*.8&&y<b+s*.8&&y>b-.5&&!G.gone.has(G.idOf(c,160+i)))return {id:G.idOf(c,160+i)}}
    const t=domeAt(x,z,y+.4);if(t&&t.y>y-.6)return {id:t.id};return G.solid(x,y,z)?{rock:[x,y,z]}:null}
  /* Where the crosshair rests, if that is within reach of the arm; otherwise what lies that way from your chest, or straight ahead */
  function aim(q,reach){
    const b=q.r.p,s=-b.fy,c=Math.sqrt(max(0,1-s*s)),t=Math.asin(clamp(s,-1,1))+.14,o=t<0?t*.55:t,X=b.x+sin(b.look)*cos(o)*6.5,Y=b.y+2.2+sin(o)*6.5,Z=b.z+cos(b.look)*cos(o)*6.5,feet=clamp((s-.82)/.12,0,1)*1.2;      // looking straight down means the ground you stand on
    for(let k=6;k<6.5+reach*1.3;k+=.2){const w=feet*min(1,(k-6)/2),x=X-sin(b.look)*c*k+sin(b.look)*w,y=Y-s*k,z=Z-cos(b.look)*c*k+cos(b.look)*w;if(hypot(x-b.x,y-b.y-1,z-b.z)>reach)continue;const h=touch(x,y,z);if(h)return h}
    for(let k=.4;k<reach;k+=.2){const h=touch(b.x-sin(b.look)*c*k,b.y+1.1-s*k,b.z-cos(b.look)*c*k);if(h)return h}return ahead(q,reach*.72)}
  const ahead=(q,reach)=>{const b=q.r.p;for(const up of [1,.35])for(let k=.5;k<=reach;k+=.2){const h=touch(b.x-sin(b.look??b.yaw)*k,b.y+up,b.z-cos(b.look??b.yaw)*k);if(h)return h}return null};
  /* A blow of a pickaxe */
  O.mine=(q,M)=>{const tool=TOOLS.pickaxe[tierOf('pickaxe',q.won)],h=aim(q,6.2);if(!h)return;if(h.node!==undefined)return chip(q,h.node,tool.power*M.dig);if(h.id)return O.hit(q,h.id,tool.power*M.dig);const b=q.r.p,[x,y,z]=h.rock,l=hypot(x-b.x,y-b.y-1,z-b.z)||1;dig(q,[x+(x-b.x)/l*.35,y+(y-b.y-1)/l*.35,z+(z-b.z)/l*.35],tool,M.wide)};
  /* Any other weapon, and bare hands, get there too, only slower */
  O.bash=(q,n,reach)=>{const h=ahead(q,reach);if(h?.id)O.hit(q,h.id,n)};
  O.blast=(q,x,y,z,r,n)=>{const ids=new Set();for(const b of boxes)if(b.id&&hypot(max(b.x0-x,0,x-b.x1),max(b.y0-y,0,y-b.y1),max(b.z0-z,0,z-b.z1))<r)ids.add(b.id);for(const id of ids)O.hit(q,id,n)};
  O.hit=(q,id,n)=>{
    if(G.gone.has(id)||falls.some(f=>f.id===id))return;const t=thingOf(id);if(!t)return;const K=FELL[t.kind],o=worn.get(id)||{left:K.hard(t)};o.left-=n;o.until=L.T+4e3;worn.set(id,o);const b=q.r.p,l=hypot(t.x-b.x,t.z-b.z)||1,d=min(l,1.6);
    env.near(b.x+(t.x-b.x)/l*d,b.y+1.1,b.z+(t.z-b.z)/l*d,{k:'pow',w:'chip',i:id,by:q.id,left:+max(0,o.left/K.hard(t)).toFixed(2)});if(o.left<=0)O.fell(q,t)};
  O.fell=(q,t)=>{
    if(falls.some(f=>f.id===t.id))return;const K=FELL[t.kind],at=net.T+lag(),b=q.r.p,d=Math.round(Math.atan2(t.x-b.x,t.z-b.z)*100)/100,down=at+Math.round(K.falls(t)*120);worn.delete(t.id);G.fell(t.id,at);falls.push({id:t.id,t,at,down,d,q,until:L.T+K.back*120});env.tell({k:'fell',i:t.id,t:at,d,by:q.id})};
  function crash({t,d}){                             // it is down: what it was made of lies about, in heaps
    const l=[];for(const [k,n] of Object.entries(FELL[t.kind].gives(t))){let left=n;const heap=max(1,Math.ceil(n/5));while(left>0){l.push([k,min(heap,left)]);left-=heap}}
    l.forEach(([k,n],i)=>{const a=i*2.4,r=t.kind==='tree'?.5:min(9,t.size*.75)*Math.sqrt((i+.5)/l.length)+(t.kind==='rock'?.4:1),s=t.kind==='tree'?(1+i%4)*t.size*.95:0,x=t.x+sin(d)*s+cos(a)*r,z=t.z+cos(d)*s+sin(a)*r;boxesNear(x,z);const y=groundAt(x,z,t.y+2.5);if(y>-50)drop(k,x,max(y,G.h(x,z)<-.5?0:y),z,1.4,n)});
    // what stood or lay on it comes down with it
    if(t.w){const c=t.c;c.nodes.forEach(([,x,y,z],i)=>{boxesNear(x,z);if(hypot(x-t.x,z-t.z)<30&&groundAt(x,z,y+.4)<y-.6){const o=nodeState(G.idOf(c,i));o.left=0;o.until=L.T+FELL[t.kind].back*120;env.tell({k:'node',i:G.idOf(c,i),up:0})}});const q=c.chest,i=G.idOf(c,0);if(q&&!lids.has(i)){boxesNear(q.x,q.z);if(groundAt(q.x,q.z,q.y+.4)<q.y-.6){lids.set(i,L.T+FELL[t.kind].back*120);env.tell({k:'lid',i,up:1});const y=groundAt(q.x,q.z,q.y);for(const k of ['ember','ember','ember','ember','crystal','plank'])drop(k,q.x+Math.random()*3-1.5,y,q.z+Math.random()*3-1.5,2)}}}}
  /* After a hole: whatever has lost its footing falls, and so does a piece of rock that hangs on nothing any more */
  function settle({x,y,z,r,q}){
    boxesNear(x,z);const cs=new Set([[-9,-9],[9,-9],[-9,9],[9,9]].map(([a,b])=>G.cellAt(x+a,z+b))),air=(a,b,c)=>!G.solid(a,b,c),R=r+1.6;
    for(const c of cs){for(const [l,k,s] of [[c.trees,64,.35],[c.rocks,160,.6]])l.forEach(([a,b,d,size],i)=>{if(hypot(a-x,d-z)<R+size&&abs(b-y)<r+3&&[[0,0],[s,0],[-s,0],[0,s],[0,-s]].filter(([u,v])=>air(a+u*size,b-.7,d+v*size)).length>3&&!G.gone.has(G.idOf(c,k+i)))O.fell(q,thingOf(G.idOf(c,k+i)))});
      c.nodes.forEach(([,a,b,d],i)=>{if(hypot(a-x,d-z)<R&&abs(b-y)<r+2&&air(a,b-.4,d)){boxesNear(a,d);if(groundAt(a,d,b+.3)<b-.3&&nodeState(G.idOf(c,i)).left>0)chip(q,G.idOf(c,i),99)}});
      const ids=new Set(c.boxes.filter(b=>b.id%256>=192&&!G.gone.has(b.id)&&b.x1>x-R&&b.x0<x+R&&b.z1>z-R&&b.z0<z+R).map(b=>b.id));
      for(const id of ids){const t=thingOf(id);if(!t||t.w?.air)continue;const low=c.boxes.filter(b=>b.id===id&&b.y0<t.y+.3),n=low.length*5;let a=0;for(const b of low)for(const [u,v] of [[.5,.5],[.12,.12],[.88,.12],[.12,.88],[.88,.88]])a+=air(b.x0+(b.x1-b.x0)*u,min(b.y0+.1,t.y-.9),b.z0+(b.z1-b.z0)*v);if(n&&a>=n*.62)O.fell(q,t)}}
    // rock that is cut off: found by spreading from its edge. More than this hangs together with the rest of the world
    const MOST=420,seen=new Set(),P=(a,b,c)=>a+','+b+','+c;for(const [u,v,w] of [[0,1,0],[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[1,1,0],[-1,1,0],[0,1,1],[0,1,-1],[0,-1,0]]){const s=(r+1)/hypot(u,v,w),a=Math.round(x+u*s),b=Math.round(y+v*s),c=Math.round(z+w*s);if(seen.has(P(a,b,c))||air(a,b,c))continue;
      const l=[[a,b,c]],mine=new Set([P(a,b,c)]);for(let i=0;i<l.length&&l.length<MOST;i++){const [e,f,g]=l[i];for(const [m,n,o] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){const k=P(e+m,f+n,g+o);if(!mine.has(k)&&!air(e+m,f+n,g+o)){mine.add(k);l.push([e+m,f+n,g+o])}}}
      for(const k of mine)seen.add(k);if(l.length>=MOST)continue;const left=new Set(l);let got=0;for(const v of l)if(left.has(v)){for(const o of left)if(hypot(o[0]-v[0],o[1]-v[1],o[2]-v[2])<1.3)left.delete(o);if(!hole([v[0]*4,v[1]*4,v[2]*4,19],q,true))got++}if(got)drop('stone',x,y,z,1,min(20,got+1))}}
  O.settle=settle;
  O.step=players=>{
    const T=net.T;while(loose.length&&loose[0].t<=T)settle(loose.shift());
    for(const f of falls)if(!f.done&&T>=f.down){f.done=true;crash(f)}
    if(L.T%60===0){for(const [i,o] of worn)if(L.T>o.until)worn.delete(i);for(let i=falls.length;i--;){const f=falls[i],far=f.t.w?55:14;if(L.T>=f.until&&!players.some(q=>flat(q.r.p,f.t)<far)){falls.splice(i,1);if(f.t.w||G.solid(f.t.x,f.t.y-.7,f.t.z)){const t=net.T+lag();G.fell(f.id,t,false);env.tell({k:'back',i:f.id,t})}}}      // a tree whose ground was dug away stays gone
      for(const q of players){const l=near_(q);if(l.length)env.say(q,{k:'digs',l})}}};
  return O}
