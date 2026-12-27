// node test_bottle.js : catching the ghost and the platforms it turns into, through the real step(). No drawing, a few seconds
const assert=require('assert'),{chromium}=require('playwright');
(async()=>{const b=await chromium.launch(),pg=await b.newPage(),errs=[];pg.on('pageerror',e=>errs.push(e.message));
await pg.addInitScript(()=>{window.requestAnimationFrame=()=>0});await pg.goto('file://'+__dirname+'/../index.html');await pg.waitForFunction(()=>window.game,null,{polling:50,timeout:20000});
const r=await pg.evaluate(()=>{const G=game,o={},I={wx:0,wz:0,fx:0,fz:-1,fy:0};G.loadCity(4,'calm');
  const run=(x,z,n=900)=>[].concat(...Array(n).fill([x,0,z,0,0])),put=(x,y,z,g=false)=>{Object.assign(G.p,{x,y,z,ox:x,oy:y,oz:z,vx:0,vy:0,vz:0,ground:g})};
  const fresh=(rec=run(2,-6))=>{G.save.runs.splice(0,9,rec);G.newRun();G.crowd.length=0;G.step({...I,wz:-1})};
  // walk the runner through some spots around the ghost (at x 2, z -6), one step each
  const visit=(...at)=>{for(const [x,z,y=.1] of at){put(x,y,z,y<1);G.step(I)}return G.ghosts[0].jar},solid=()=>{G.ghosts[0].solid=true};
  const grab=()=>{fresh();solid();visit([2,-2],[2,-5],[2,-8])};
  // hit it and then get past it, in that order; neither alone is enough, and the shared start line is not a hit
  fresh();solid();o.passOnly=visit([-2,-2],[-2,-6],[-2,-9]);fresh();solid();o.hitOnly=visit([2,-2],[2,-5],[2,-6.5],[2,-3]);
  fresh();solid();o.hitThenPass=visit([2,-2],[2,-5],[2,-8]);fresh();solid();o.sideHit=visit([-2,-2],[.6,-6],[-1,-8]);fresh();solid();o.fromTop=visit([2,-2],[2,-6,1.65],[2,-8,4]);
  G.newRun();{const {x,z}=G.p;fresh(run(x,z));solid();o.startLine=visit([x,z],[x,z-1],[x,z-3])}fresh();solid();o.passThenHit=visit([-2,-2],[-2,-9],[2,-6.5],[2,-9]);
  // the real thing: run straight through a ghost that is still see-through
  fresh();for(let i=0;i<70;i++){put(2,.02,0,true);G.step(I)}put(2,.02,0,true);G.p.vz=-14;for(let i=0;i<120;i++)G.step({...I,wz:-1});o.ranThrough=[G.ghosts[0].jar,G.ghosts[0].gone,G.p.z<-9];
  grab();o.caught=[G.ghosts[0].jar,G.ghosts[0].gone];
  // in the air: how high with a plain jump, with a platform and Space, and does it catch you without Space
  const jump=(use,hold)=>{grab();put(-1,0.02,-3,true);let top=0,used=false;for(let i=0;i<240;i++){const air=use&&!used&&G.p.vy<0;G.step({...I,jump:hold||i<60,jumpP:i===2,ghostP:air});used||=air;top=Math.max(top,G.p.y)}return [+top.toFixed(2),+G.p.y.toFixed(2),!!G.p.ride]};
  o.plain=jump(false,true);o.spring=jump(true,true);o.stand=jump(true,false);
  // running jump with Space held: the platform must still be under a runner at full speed
  grab();put(-1,.02,0,true);G.p.vz=-16;{let top=0,used=false;for(let i=0;i<200;i++){const a=!used&&!G.p.ground&&G.p.vy<-3;G.step({...I,wz:-1,jump:true,jumpP:i===2,ghostP:a});used||=a;if(used)top=Math.max(top,G.p.y)}o.atSpeed=+top.toFixed(2)}
  // one double jump per catch: the second try in the air spends nothing, and it does not hand the dash back
  grab();put(-1,6,-3);G.p.dash=0;G.step({...I,ghostP:true});for(let i=0;i<30&&!(G.p.vy>5);i++)G.step({...I,jump:true});o.once=[+G.p.vy.toFixed(0),G.p.dash];G.shelves.length=0;put(-1,6,-3);G.step({...I,ghostP:true});o.once.push(G.shelves.length,G.ghosts[0].jar);
  // from the ground: flat ahead of you, and it throws you up as you run onto it, without Space
  grab();put(0,.02,-3,true);G.step({...I,ghostP:true});{const s=G.shelves[0];o.ahead=[+((s.z0+s.z1)/2+3).toFixed(1),+(s.y1-G.p.y).toFixed(2),G.ghosts[0].jar]}
  {let top=0;for(let i=0;i<200;i++){G.step({...I,wz:-1});top=Math.max(top,G.p.y)}o.pad=+top.toFixed(2)}
  // three uses, then it is racing again where the recording has got to
  const line=[].concat(...Array(900).fill(0).map((_,i)=>[2,0,-6-i*.05,0,0]));fresh(line);solid();visit([2,-2],[2,-6],[2,-9]);
  for(let k=0;k<4;k++){put(-1,k?.02:6,-3,!!k);G.step({...I,ghostP:true});for(let i=0;i<20;i++)G.step(I)}o.empty=[G.ghosts[0].jar,G.shelves.length,G.ghosts[0].gone];
  for(let i=0;i<400;i++)G.step(I);{const g=G.ghosts[0],w=G.ghostAt(line,G.state.tick);o.back=[g.gone,g.jar===undefined,Math.abs(g.z-w.z)<.1,G.shelves.length]}
  // restart empties the bottle; a recording that ended while bottled does not come back
  grab();G.newRun();o.restart=[G.ghosts[0].jar===undefined,G.ghosts[0].gone,G.shelves.length];
  fresh(run(2,-6,30));solid();visit([2,-2],[2,-5],[2,-8]);for(let i=0;i<300;i++)G.step(I);for(let k=0;k<3;k++){put(-1,k?.02:6,-3,!!k);G.step({...I,ghostP:true})}for(let i=0;i<400;i++)G.step(I);o.over=G.ghosts[0].gone;
  // platforms left from a run must not help the generator prove a route
  grab();put(-1,6,-3);G.step({...I,ghostP:true});const n=G.shelves.length;G.generate(4,'calm');o.clean=[n,G.shelves.length];
  return o});await b.close();console.log(JSON.stringify(r),errs);
assert(!errs.length);assert(r.passOnly===undefined&&r.hitOnly===undefined&&r.startLine===undefined,'a hit and a pass are both needed');
assert.deepEqual([r.hitThenPass,r.sideHit,r.fromTop,r.passThenHit],[3,3,3,3]);assert.deepEqual(r.ranThrough,[3,true,true]);assert.deepEqual(r.caught,[3,true]);
assert(r.plain[0]<2.4&&r.spring[0]>4&&r.spring[0]<5,'double jump');assert(r.stand[2]&&r.stand[1]>1,'a platform to stand on');assert(r.atSpeed>4,'works at full speed');
assert.deepEqual(r.once,[12,0,0,2],'one double jump for each catch');assert(r.ahead[0]<-5&&r.ahead[1]<.3&&r.ahead[2]===2&&r.pad>3.3&&r.pad<4.3,'a pad on the ground bounces by itself');assert.deepEqual(r.empty,[0,3,true]);assert.deepEqual(r.back,[false,true,true,0]);
assert.deepEqual(r.restart,[true,false,0]);assert(r.over);assert.deepEqual(r.clean,[1,0]);console.log('ok');
})().catch(e=>{console.error(e.message);process.exit(1)});
