// Run: node test.js  (needs Playwright). A scripted player finishes the course, then checks the ghost rules.
const {chromium}=require('playwright'),assert=require('assert');
(async()=>{
  const b=await chromium.launch(),pg=await b.newPage({viewport:{width:160,height:90}}),errs=[];
  // no test reads pixels, so skip the drawing itself; shaders still compile, and a broken one fails the run
  const noDraw=()=>{for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'])WebGL2RenderingContext.prototype[k]=()=>{}};await pg.addInitScript(noDraw);pg.on('console',m=>/THREE.*(Shader|Program)/.test(m.text())&&errs.push(m.text().slice(0,300)));
  pg.on('pageerror',e=>errs.push(e.message));
  await pg.addInitScript(()=>{for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'])WebGL2RenderingContext.prototype[k]=()=>{}});   // logic only, no pixels
  await pg.addInitScript(()=>localStorage.setItem('ghost-route-graphics','{"auto":false,"at":2}'));await pg.goto('file://'+__dirname+'/../index.html');
  const r=await pg.evaluate(()=>{
    const G=window.game,out={},SEEDS=14;
    // ---- generator: every city, at every pace, has connected ports and three working routes per section, the shortcut being the fastest
    const sig=()=>JSON.stringify([G.boxes,G.chunks.map(c=>[c.type,c.s,c.plans,c.walkers])]),seen=new Set();out.gen={cities:0,sections:0,unfair:[],ports:0,people:[1e9,0],blocked:0};
    for(let s=1;s<=SEEDS;s++)for(const l in G.LEVELS){G.generate(s,l);const c=G.chunks;out.gen.cities++;seen.add(c.map(q=>q.type+q.s+q.L.toFixed(1)).join());
      c.forEach((q,i)=>{if(i&&c[i-1].to!==q.from||i&&Math.abs(c[i-1].d0+c[i-1].L-q.d0)>1e-6&&i>1)out.gen.ports++;if(i&&i<c.length-1){out.gen.sections++;if(!q.fair)out.gen.unfair.push([s,l,q.type])}
        for(const w of q.walkers)for(let k=0;k<=8;k++){const x=w.x0+(w.x1-w.x0)*k/8,z=w.z0+(w.z1-w.z0)*k/8;if(Math.abs(x)>12.5||q.boxes.some(b=>b.y0<1.6&&b.y1>.3&&x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1))out.gen.blocked++}});
      const n=c.reduce((a,q)=>a+q.walkers.length,0);if(l!=='sky')out.gen.people=[Math.min(out.gen.people[0],n),Math.max(out.gen.people[1],n)]}
    out.gen.distinct=seen.size;G.generate(5,'busy');const g1=sig();G.generate(6,'busy');G.generate(5,'busy');out.gen.repeats=g1===sig();
    // ---- whole cities, start to finish, one route throughout
    const go=(route,crowd)=>{const plan=G.chunks.flatMap(c=>c.plans[route].slice());plan.unshift([-50,0,'']);const step=G.pilot(plan);if(!crowd)G.crowd.length=0;
      for(let t=0;t<120*120&&!G.state.finished;t++)G.step(step());return {fin:G.state.finished,t:+(G.state.tick/120).toFixed(2),falls:G.state.falls,bumps:G.state.bumps}};
    out.runs=[];for(const s of [2,3])for(const route of ['street','high','cut']){G.loadCity(s,'busy');G.save.runs.length=0;G.save.best=null;G.newRun();out.runs.push([s,route,go(route)])}
    G.loadCity(4,'busy');G.save.runs.length=0;G.save.best=null;G.newRun();out.run=go('street',true);out.saved=G.save.runs.length;
    const first=G.save.runs[0],best=G.save.best;
    G.save.best=1;G.newRun();go('street',true);out.slowerKept=G.save.runs.length===1&&G.save.runs[0]===first;   // not a new best: ghost unchanged
    G.save.best=999;G.newRun();go('street',true);out.fasterReplaced=G.save.runs.length===1&&G.save.runs[0]!==first&&Math.abs(G.save.best-best)<4;
    // each city keeps its own best run
    const b4=G.save.best;G.loadCity(9,'busy');out.otherEmpty=G.save.best===null&&!G.save.runs.length;G.loadCity(4,'busy');out.cityKept=G.save.best===b4&&G.save.runs.length===1;
    const idle={wx:0,wz:0,fx:0,fz:-1,fy:0};
    // a frozen ghost at d=10; stand past it, then drop on it
    const still=[];for(let i=0;i<400;i++)still.push(0,0,-10,0,0);
    const wake=()=>{G.crowd.length=0;G.step({...idle,wz:-1,wx:0});for(let i=0;i<70;i++)G.step(idle)};
    const place=(x,y,z)=>Object.assign(G.p,{x,y,z,vx:0,vy:0,vz:0,ground:false,coyote:0,ride:null});
    G.save.runs.splice(0,9,still);
    G.newRun();wake(); out.ghostBefore=G.ghosts[0].solid;
    place(0,3,-9.5);for(let i=0;i<100;i++)G.step(idle); out.throughY=G.p.y;
    place(0,3,-10.5);for(let i=0;i<100;i++)G.step(idle); out.solid=G.ghosts[0].solid;out.standY=G.p.y;out.riding=!!G.p.ride;
    place(0,3,-10.5);let top=0;for(let i=0;i<100;i++){G.step({...idle,jump:true});top=Math.max(top,G.p.y)} out.bounceY=top;
    // wall-jump off its side
    const free=()=>{Object.assign(G.ghosts[0],{hit:false,apart:false,gone:false,solid:true});delete G.ghosts[0].jar};     // forget the earlier touch, or passing now would bottle it
    place(0,.5,-13);free();G.p.vy=2;let wj=0;for(let i=0;i<60;i++){G.step({...idle,wz:1,jumpP:G.p.wallT>.1&&!wj});if(G.p.vz<-5&&!wj)wj=1} out.wallJump=wj;
    // moving platform
    const mv=[];for(let i=0;i<200;i++)mv.push(0,0,-8-Math.max(0,i-20)*.1,0,0);
    G.save.runs.splice(0,9,mv);G.newRun();wake();place(0,2.5,-8.4);const z0=-8;for(let i=0;i<360;i++)G.step(idle);
    out.carried=z0-G.p.z;out.rideY=G.p.y;
    // the ice-blue deck is reachable with a ghost bounce, not with a plain jump
    let cs=1;const find=type=>{for(;;cs++){G.generate(cs,'busy');const c=G.chunks.find(c=>c.type===type);if(c){G.loadCity(cs,'busy');G.save.best=null;return G.chunks.find(q=>q.type===type)}}};
    const X=find('crossing'),D=X.d0,dx=1.5*X.s,on=()=>G.p.ground&&Math.abs(G.p.y-6.6)<.01;G.movers.length=0;
    const deck=[];for(let i=0;i<400;i++)deck.push(dx,0,-D-20,0,0);
    const tryDeck=solid=>{G.save.runs.splice(0,9,deck);G.newRun();wake();if(solid)G.ghosts[0].solid=true;else G.ghosts.length=0;place(dx,3,-D-16);G.p.vz=-12;let hit=false;
      for(let i=0;i<240;i++){G.step({...idle,wz:-1,jump:true,jumpP:G.p.ground});hit||=on()}return hit};
    out.deckGhost=tryDeck(true);out.deckAlone=tryDeck(false);
    // dash follows the crosshair: aimed up it climbs, but never enough to reach the deck without a ghost
    const dash=fy=>{G.save.runs.length=0;G.newRun();place(0,5,-10);G.step({...idle,fy,wz:-1,dashP:true});const v=[G.p.vy,G.p.vz];return v};
    out.dashUp=dash(.7);out.dashDown=dash(-.7);out.dashLevel=dash(0);
    out.deckDash=false;for(const at of [10,25,40,47])for(const a of [14,17,20,23]){G.newRun();G.crowd.length=0;G.step({...idle,wz:-1});place(dx,0,-D-a);G.p.ground=true;
      for(let i=0;i<240;i++){G.step({...idle,fy:.75,wz:-1,jump:true,jumpP:i===2||i>at&&i%7===0,dashP:i===at});out.deckDash||=on()}}
    // traffic: careful drivers stop for you, flashing ones do not, roofs can be ridden, nobody drives through anybody
    G.loadCity(cs,'busy');G.save.runs.length=0;const mid=m=>[(m.x0+m.x1)/2,(m.z0+m.z1)/2];
    const fresh=()=>{G.runNo=0;G.newRun();G.crowd.length=0;G.step({...idle,wz:-1})};
    const meet=(rude,ride)=>{fresh();place(0,0,-X0.d0-10);let c;for(let i=0;i<6000&&!c;i++){G.step(idle);c=G.movers.find(m=>m.path?.stop&&!!m.rude===rude&&m.v>5&&m.u>44&&m.u<50)}
      if(ride){place(...[mid(c)[0],1.8,mid(c)[1]]);const x=G.p.x;for(let i=0;i<100;i++)G.step(idle);return Math.abs(G.p.x-x)}
      const [x,z]=mid(c);place(x+c.hx*13,0,z);let hit=false;for(let i=0;i<360;i++){G.step(idle);hit||=G.p.down>0;if(hit)break}return hit};
    const X0=G.chunks.find(c=>c.type==='crossing');out.stopsForYou=!meet(false);out.rudeHits=meet(true);out.carRide=meet(false,true);
    // someone standing in the lane of a car that will not stop jumps clear and then shouts after it
    {fresh();G.newRun();const n=G.crowd.find(n=>n.w.kind==='group'||n.w.kind==='cross');G.crowd.length=0;G.crowd.push(n);G.step({...idle,wz:-1});place(9.5*X0.s,.15,-X0.d0-12);let c;for(let i=0;i<6000&&!c;i++){G.step(idle);c=G.movers.find(m=>m.path?.stop&&m.rude&&m.v>6&&m.u>44&&m.u<50)}
      const x=mid(c)[0]+c.hx*18,z=mid(c)[1];n.w={kind:'group',x0:x,z0:z,x1:x,z1:z,speed:0,pause:1,phase:0};n.x=x;n.z=z;out.dodge=new Set();for(let i=0;i<300;i++){G.step(idle);out.dodge.add(n.state==='free'?n.anim:n.state)}out.dodge=[...out.dodge]}
    let overlaps=0,reds=0,crashed=0,blocked=0,calmCrash=0;const RUNS=24;
    for(let k=0;k<RUNS;k++){G.runNo=k;G.newRun();G.crowd.length=0;G.step({...idle,wz:-1});place(0,0,-X0.d0+30);for(let i=0;i<120*9;i++){if(i<120*6)Object.assign(G.p,{z:-X0.d0+20-i/120*8,x:-9,vz:0,y:.15});G.step(idle);
        if(i%30===0){const l=G.movers.filter(m=>m.path&&Math.abs((m.x0+m.x1)/2)<48);for(const m of l){if(m.mode==='drive')for(const q of l)if(q!==m&&q.mode==='drive'&&q.path===m.path&&m.x0<q.x1-.4&&m.x1>q.x0+.4&&m.z0<q.z1-.4&&m.z1>q.z0+.4)overlaps++;if(m.mode!=='drive'&&m.lat>1.25)blocked++}}}
      if(G.crashes.length){crashed++;if(!G.movers.some(m=>m.mode==='wreck'&&m.rude))calmCrash++}}
    out.traffic={overlaps,crashed,RUNS,blocked,calmCrash};
    // behaviour: what everyone does over a minute, and that every action has a clip behind it
    const did=new Set();for(let k=0;k<3;k++){G.runNo=k;G.newRun();G.step({...idle,wz:-1});for(let i=0;i<120*22;i++){Object.assign(G.p,{x:i%600<300?-9:9.5,y:.15,z:-X0.d0+20-(i%700)/700*90,vz:-20});G.step(idle);if(i%12===0)for(const n of G.crowd)if(Math.abs(n.z-G.p.z)<90)did.add(n.w.kind+':'+(n.state==='free'?n.anim:n.state))}}
    out.acts=[...new Set([...did].map(s=>s.split(':')[1]))].sort();out.kinds=[...did].reduce((o,s)=>{const [k,a]=s.split(':');(o[k]??=[]).push(a);return o},{});out.clips=Object.keys(G.CLIP);
    // a plate pressed on one run lets the ghost open the gate on the next
    cs=1;const A=find('alley');const plate=G.plates[0],gate=plate.gate,trip=()=>{G.newRun();G.crowd.length=0;G.step({...idle,wz:-1});place(plate.x,.2,plate.z);for(let i=0;i<200;i++)G.step(idle);return [plate.mine,plate.ghost,+gate.y1.toFixed(1)]};
    G.save.runs.length=0;out.plateAlone=trip();const over=[];for(let i=0;i<60;i++)over.push(plate.x,.15,plate.z+15-i,0,0);G.save.runs.splice(0,9,over);out.plateGhost=trip();
    // the crowd parts for a ghost and closes again
    cs=1;find('market');const who=G.crowd.find(n=>n.w.kind==='stand'&&[-2.5,2.5].some(q=>Math.abs(n.x+q)<12&&!G.boxes.some(b=>b.y0<1.6&&b.y1>.3&&n.x+q+.5>b.x0&&n.x+q-.5<b.x1&&n.z+.5>b.z0&&n.z-.5<b.z1)));const wx=who.x,wz=who.z;G.save.runs.length=0;G.newRun();
    const part=ghost=>{G.save.runs.length=0;if(ghost){const l=[];for(let i=0;i<200;i++)l.push(wx,.15,wz+20-Math.min(40,i*.8),0,0);G.save.runs.push(l)}G.newRun();const n=G.crowd[who.id];G.step({...idle,wz:-1});place(wx>0?-3:3,0,wz+25);let m=0,back=9;for(let i=0;i<120*9;i++){G.step(idle);m=Math.max(m,Math.abs(n.x-wx));if(i>120*8)back=Math.abs(n.x-wx)}return [m,back]};
    out.partGhost=part(true);out.partAlone=part(false);
    G.save.runs.length=0;const snap=()=>{G.runNo=0;G.newRun();for(let i=0;i<600;i++)G.step({...idle,wz:-1});return JSON.stringify(G.crowd.map(n=>[n.x,n.z,n.state]))};out.crowdRepeats=snap()===snap();
    // hitting people: a normal run slows you, a flat-out hit floors you both
    const hit=v=>{G.newRun();const n=G.crowd.find(n=>n.state==='free'&&n.w.kind!=='bike');G.crowd.length=0;G.crowd.push(n);G.step({...idle,wz:-1});n.x=0;n.z=-22;n.w={kind:'stand',x0:0,z0:-22,x1:0,z1:-22,speed:0,pause:1,phase:0};place(0,0,-20);G.p.vz=-v;G.p.ground=true;for(let i=0;i<30&&n.state!=='down';i++)G.step({...idle,wz:-1});
      const r=[n.state,G.p.down>0,-G.p.vz];for(let i=0;i<120*5;i++)G.step({...idle,wz:0,wx:0});return [...r,n.state,G.p.down<=0]};
    out.hitRun=hit(12);out.hitFast=hit(22);
    // wall slide: hold slide during a wall run to trade height for speed, then jump off faster
    cs=1;const T=find('traffic'),W=T.s*-7.5;const wall=slide=>{G.save.runs.length=0;G.newRun();G.crowd.length=0;G.step({...idle,wz:-1});place(W+T.s*.9,5.5,-T.d0-27);G.p.vz=-16;let ran=0,slid=0,dived=false,v=0,y=0;
      for(let i=0;i<90;i++){G.step({...idle,wx:-.5*T.s,wz:-1,slide:slide&&i>20,slideP:slide&&i===21});ran+=G.p.wallrun;slid+=G.p.wslide;dived||=G.p.dive;v=-G.p.vz;y=G.p.y}
      G.step({...idle,wx:0,wz:-1,slide,jumpP:true});return {ran,slid,dived,v,y,off:-G.p.vz,side:G.p.vx}};
    out.wallRun=wall(false);out.wallSlide=wall(true);
    // the ghost vanishes when its recording reaches the end, dropping its rider
    const short=[];for(let i=0;i<60;i++)short.push(0,0,-10,0,0);
    G.save.runs.splice(0,9,short);G.newRun();wake();place(0,3,-10.5);for(let i=0;i<120;i++)G.step(idle);out.rodeShort=!!G.p.ride;
    for(let i=0;i<300;i++)G.step(idle);out.gone=G.ghosts[0].gone&&!G.p.ride&&G.p.y===0;
    out.paint=G.paintwork.n/(G.paintwork.cap+1);G.draw(.016);
    return out;
  });
  // ragdolls and props: needs the WebAssembly engine
  await pg.waitForFunction(()=>window.game.phys,null,{timeout:20000});
  const phDone=pg.evaluate(async()=>{const G=window.game,wait=ms=>new Promise(r=>setTimeout(r,ms));G.save.runs.length=0;G.newRun();G.start(false);
    const n=G.crowd.find(n=>n.state==='free'&&n.w.kind!=='bike');n.w={kind:'stand',x0:0,z0:-9,x1:0,z1:-9,speed:0,pause:1,phase:0};await wait(500);G.step({wx:0,wz:-1,fx:0,fz:-1,fy:0});n.x=n.ox=G.p.x;n.z=n.oz=G.p.z-.9;await wait(400);G.p.vz=-22;n.x=n.ox=G.p.x;n.z=n.oz=G.p.z-.6;
    for(let i=0;i<20&&n.state!=='down';i++){G.p.vz=-22;n.z=G.p.z-.6;n.x=G.p.x;G.step({wx:0,wz:-1,fx:0,fz:-1,fy:0})}
    const until=async c=>{for(let i=0;i<200&&!c();i++)await wait(50)};
    const f=G.people[n.id],had=!!f.rag,mine=!!G.me.rag,h0=f.o.P[7];await until(()=>n.t<.9);const h1=f.o.P[7],ok=[...f.o.P,...f.o.Q].every(Number.isFinite),limb=Math.hypot(f.o.P[24]-f.o.P[21],f.o.P[25]-f.o.P[22],f.o.P[26]-f.o.P[23]);
    await until(()=>n.state==='free');const c=G.crowd.find(n=>n.w.kind==='cross'||n.w.kind==='group'),z0=c.z,x0=c.x;await wait(3000);const walked=Math.hypot(c.x-x0,c.z-z0);
    return {had,mine,h0,h1,ok,limb,freed:!f.rag&&!G.me.rag,walked,props:G.phys.loose.length}});
  // ---- detail levels, the street mirror and motion blur
  const look=()=>{const G=game,T=g=>(g.index||g.attributes.position).count/3,o={},go=(x,y,z)=>{Object.assign(G.p,{x,y,z,ox:x,oy:y,oz:z,vx:0,vy:0,vz:0});for(let i=0;i<30;i++)G.draw(1/60)};
    o.kinds=Object.keys(G.HI).map(k=>[k,T(G.HI[k][0])/T(G.KIT[k][0])]);
    const V=game.cam.position.clone();
o.tops=['car','van','bus'].map(k=>{const g=G.HI[k][0];g.computeBoundingBox();return g.boundingBox.max.y});
    for(let s=1;;s++){G.loadCity(s,'busy');if(G.chunks.some(c=>c.type==='rooftops')&&G.chunks.some(c=>c.type==='market'))break}G.start(false);
    const at=t=>{const c=G.chunks.find(c=>c.type===t);go(0,c.from||.1,-c.d0-30);return G.mirrorStreet};
    o.street=at('market');
    o.oneOnly=G.lods.every(([a,b])=>!(a.visible&&b.visible))&&G.views.every(v=>v.lo.count*v.lo.visible+(v.hi?v.hi.count*v.hi.visible:0)<=v.n);o.someHi=G.views.some(v=>v.hi?.visible&&v.hi.count>0);o.roof=at('rooftops');o.wet=G.wet.on.value;
    { // a point on the right-hand facade must land at the mirrored place in that wall's image
      const c=G.chunks.find(c=>c.type==='market');go(0,.1,-c.d0-30);G.aim(-.6,0);for(let i=0;i<9;i++)G.draw(1/60);o.mirror=Math.max(...[[2,-14],[5,-20],[8,-30]].map(([y,z])=>{const a=V.set(12.98,y,G.p.z+z).clone().project(G.cam),b=V.clone().applyMatrix4(G.live.vpR.value);return Math.hypot(a.x+b.x,a.y-b.y)}));o.glass=[G.live.mirL,G.live.mirR,G.live.probe].every(q=>q.value);G.aim(0,0);for(let i=0;i<9;i++)G.draw(1/60)}
    G.draw(1/60);o.blur=G.motionM.uniforms.amount.value;const q=G.motionM.uniforms;G.p.z=G.p.oz-=1;G.draw(1/60);o.carried=q.by.value[0].z;G.p.z=G.p.oz-=40;G.draw(1/60);o.cut=q.amount.value;return o};
  const fresh=async o=>{const q=await b.newPage({viewport:{width:160,height:90},...o});await q.addInitScript(noDraw);await q.addInitScript(()=>{window.requestAnimationFrame=()=>0});await q.addInitScript(()=>localStorage.setItem('ghost-route-graphics','{"auto":false,"at":2}'));await q.goto('file://'+__dirname+'/../index.html');await q.waitForFunction(()=>window.game,null,{timeout:20000,polling:50});const v=await q.evaluate(look);await q.close();return v};
  const [ph,v,calm]=await Promise.all([phDone,fresh({}),fresh({reducedMotion:'reduce'})]);   // the slow parts, side by side
  console.log(JSON.stringify([v,calm.blur]));
  assert(v.kinds.every(k=>k[1]>2.5),'detailed meshes really are');assert(v.tops.every((y,i)=>Math.abs(y-[1.35,1.95,3][i])<.06),'you stand on detailed roofs, not in them');
  assert(v.oneOnly&&v.someHi&&v.glass,'near buildings use the detailed mesh, never both');
  assert(v.street&&!v.roof&&v.wet===1,'the mirror follows the street, then the canal');
  assert(v.blur>.5&&Math.abs(v.carried+1)<.01&&v.cut===0&&calm.blur===0,'blur ignores the runner, jumps in view and people who asked for less motion');
  assert(v.mirror<.01,'windows reflect the right spot');
  const model=await pg.evaluate(()=>({tris:game.tris-game.me.flows.reduce((n,f)=>n+f.tris,0),cloth:game.me.flows.reduce((n,f)=>n+f.tris,0),tex:Object.values(game.TEX).map(t=>t.image.width+'x'+t.image.height)}));console.log(JSON.stringify(model));
  assert(model.tris>=270&&model.tris<=330&&model.cloth<=240&&model.tex.every(t=>t==='64x64'),'runner stays near 300 triangles, not counting loose cloth, with 64x64 textures');
  console.log(JSON.stringify(ph));
  console.log(JSON.stringify(r)); console.log('page errors',errs);
  await b.close();
  assert(!errs.length);assert(r.run.fin,'a run through the crowd finishes');
  assert(!r.gen.unfair.length&&!r.gen.ports&&!r.gen.blocked&&r.gen.repeats&&r.gen.distinct===r.gen.cities&&r.gen.people[0]>30,'generated cities are fair, connected, repeatable and different');
  assert(r.runs.every(q=>q[2].fin&&q[2].falls<=1),'every route runs from start to finish');for(const s of [2,3]){const v=Object.fromEntries(r.runs.filter(q=>q[0]===s).map(q=>[q[1],q[2].t]));assert(v.cut<v.street,'shortcuts pay off')}
  assert(r.otherEmpty&&r.cityKept,'best runs are kept per city');assert(r.stopsForYou&&r.rudeHits,'careful drivers stop, reckless ones do not');assert(r.carRide>2,'car roofs carry you');
  assert(!r.traffic.overlaps&&!r.traffic.blocked&&!r.traffic.calmCrash&&r.traffic.crashed>2&&r.traffic.crashed<r.traffic.RUNS-2,'crashes happen sometimes, only through reckless drivers, and leave room to pass');
  assert(r.dodge.includes('leap')&&r.dodge.includes('angry')&&!r.dodge.includes('down'),'people jump clear of cars');for(const a of ['walk','duck','angry','look','talk','dance','phone','down','up','limp'])assert(r.acts.includes(a),'nobody ever did: '+a);
  for(const c of ['duck','phone','drink','limp','signal','angry','laugh','dance'])assert(r.clips.includes(c),c);assert(r.crowdRepeats);
  assert.deepEqual(r.plateAlone,[true,false,3.6]);assert(r.plateGhost[1]&&r.plateGhost[2]<.1,'ghost opens the gate');
  assert(r.partGhost[0]>1.5&&r.partGhost[1]<.3&&r.partAlone[0]<.1,'crowd parts for the ghost only');assert.equal(r.saved,1);assert(r.slowerKept&&r.fasterReplaced);assert(r.rodeShort&&r.gone);
  assert(!r.ghostBefore&&r.throughY===0,'ghost is intangible until passed');
  assert(r.solid&&r.riding&&Math.abs(r.standY-1.6)<.01);assert(r.bounceY>5.5);assert(r.wallJump);assert(r.carried>3&&Math.abs(r.rideY-1.6)<.01);
  assert(r.deckGhost&&!r.deckAlone&&!r.deckDash);
  assert(r.dashUp[0]>13&&r.dashUp[1]<-13&&r.dashDown[0]<-13&&r.dashLevel[0]===0&&r.dashLevel[1]===-24);
  {const a=r.wallRun,b=r.wallSlide;assert(a.ran>60&&!a.slid&&b.slid>50&&!b.dived,'E slides instead of diving');assert(b.v>a.v+4&&b.y<a.y-1,'faster but lower');assert(b.off>b.v+3&&Math.abs(b.side)>8,'jump off keeps the speed')}
  assert(r.paint<1,'decals fit');
  assert.deepEqual([r.hitRun[0],r.hitRun[1],r.hitRun[3]==='down'],['down',false,false]);assert(r.hitRun[2]<=8);assert(r.hitFast[1]&&r.hitFast[4]);
  assert(ph.walked>.2,'crowd keeps moving during a run');assert(ph.had&&ph.mine&&ph.ok&&ph.freed&&ph.h1<ph.h0-.5&&Math.abs(ph.limb-.41)<.12,'ragdolls fall, stay in one piece and are cleaned up');
  console.log('ok');
})().catch(e=>{console.error(e.message);process.exit(1)});
