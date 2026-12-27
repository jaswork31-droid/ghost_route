// node test_dance.js : the dances stand on the ground, loop without a jump, have a key and a tune of their own, and give the soundtrack back. No GPU draws, about 20 s
const assert=require('assert'),{chromium}=require('playwright');
(async()=>{const b=await chromium.launch(),pg=await b.newPage({viewport:{width:640,height:360}}),errs=[];pg.on('pageerror',e=>errs.push(e.message));
  await pg.addInitScript(()=>{for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'])WebGL2RenderingContext.prototype[k]=()=>{}});
  await pg.goto('file://'+__dirname+'/../index.html');await pg.waitForFunction(()=>window.game&&!document.getElementById('play').disabled,null,{polling:50});
  // before any click there is no sound, and they dance all the same
  const r=await pg.evaluate(()=>{const G=game,o=G.me,out={};G.stage.on=true;G.stage.spin=false;for(const id in G.TUNES){G.stage.act='emote:'+id;G.stage.t=0;for(let i=0;i<20;i++)G.draw(1/60);let jump=0,low=9,high=-9,moved=0,was=Float32Array.from(o.P);
      for(let i=0;i<620;i++){G.draw(1/60);for(let j=0;j<39;j++)jump=Math.max(jump,Math.abs(o.P[j]-was[j]));for(const h of [4,6])moved+=Math.hypot(o.P[h*3]-was[h*3],o.P[h*3+1]-was[h*3+1],o.P[h*3+2]-was[h*3+2]);was.set(o.P);const f=Math.min(o.P[28],o.P[37])-o.y;low=Math.min(low,f);high=Math.max(high,f)}
      out[id]=[jump,low,high,moved,o.P.every(Number.isFinite)].map(v=>typeof v==='number'?+v.toFixed(3):v)}G.stage.on=false;return out});
  console.log(JSON.stringify(r));assert.deepEqual(Object.keys(r),['carlton','macarena','ymca','charleston','runman','robot','griddy']);
  for(const [id,[jump,low,high,moved,ok]] of Object.entries(r)){assert(ok&&jump<.12,id+' loops without a jump: '+jump);assert(low>.08&&high<.24,`${id}: a foot is on the ground: ${low} to ${high}`);assert(moved>4,id+' moves')}
  // in a run: a key starts the dance and its tune, another key swaps it, walking off brings the soundtrack back
  await pg.click('#toSolo');await pg.click('#play');await pg.waitForFunction(()=>!game.loading&&game.SCORE.ready&&document.getElementById('menu').hidden&&game.SCORE.on.pad.now>.2,null,{timeout:50000});
  const jig=n=>pg.waitForFunction(n=>(game.jig?.name??null)===n,n,{timeout:4000});await pg.keyboard.press('KeyZ');await jig('carlton');await pg.waitForFunction(()=>game.jig.n>12,null,{timeout:6000});assert.equal(await pg.evaluate(()=>game.emote),'carlton');
  await pg.keyboard.press('KeyH');await jig('griddy');await pg.keyboard.press('Digit1');await jig(null);await pg.keyboard.press('KeyC');await jig('ymca');await pg.keyboard.down('KeyW');await jig(null);await pg.keyboard.up('KeyW');await pg.waitForFunction(()=>game.SCORE.on.pad.now>.2,null,{timeout:6000});
  // over the line: long enough to see it
  const t=await pg.evaluate(async()=>{const G=game;G.fits[G.wardrobe.at].wear.finish='macarena';G.dress(G.me,{...G.fits[G.wardrobe.at].wear});G.crowd.length=0;Object.assign(G.p,{x:0,y:0,z:-G.finish+.1,vz:-16});for(let i=0;i<5;i++)G.step({wx:0,wz:-1,fx:0,fz:-1,fy:0});const t0=performance.now();let heard='';while(document.getElementById('menu').hidden&&performance.now()-t0<20000){heard=G.jig?.name||heard;await new Promise(f=>setTimeout(f,50))}return [(performance.now()-t0)/1000,heard]});
  assert(t[0]>7&&t[1]==='macarena','finish: '+t);await b.close();assert(!errs.length,errs[0]);console.log('ok')})().catch(e=>{console.error(e.message);process.exit(1)});
