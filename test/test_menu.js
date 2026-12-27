// node test_menu.js : title screen, settings and loading, through real clicks and keys. No GPU draws, about 30 s
const assert=require('assert'),{chromium}=require('playwright');
(async()=>{const b=await chromium.launch(),errs=[];
const open=async(stall)=>{const c=await b.newContext({viewport:{width:640,height:360}}),pg=await c.newPage();pg.on('pageerror',e=>errs.push(e.message));
  await pg.addInitScript(()=>{const P=WebGL2RenderingContext.prototype;for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'])P[k]=()=>{}});
  await pg.goto('file://'+__dirname+'/../index.html');await pg.waitForFunction(()=>window.game&&!document.getElementById('play').disabled,null,{timeout:20000});if(stall)await pg.evaluate(()=>{game.gl.compileAsync=()=>new Promise(()=>{})});return pg};
const seen=(pg,id)=>pg.locator('#'+id).isVisible(),slide=(pg,k,v)=>pg.locator('#s_'+k).evaluate((e,v)=>{e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))},v);
const normal=async()=>{const pg=await open();
  assert.equal(await pg.textContent('#title'),'Ghost Route');assert(await seen(pg,'play')&&!await seen(pg,'settings')&&!await seen(pg,'quit'));
  await pg.click('#toControls');assert(await seen(pg,'controls')&&!await seen(pg,'main'));await pg.keyboard.press('Escape');assert(await seen(pg,'main'));
  await pg.click('#toSettings');for(const [k,v] of [['blur',40],['fov',80],['all',50],['moves',20],['powers',0],['air',70],['music',30],['world',90]])await slide(pg,k,v);
  const gains=await pg.evaluate(()=>Object.fromEntries(Object.entries(game.buses).map(([k,g])=>[k,+g.gain.value.toFixed(2)])));assert.deepEqual(gains,{music:.3,moves:.2,powers:0,air:.7,world:.9});
  await pg.fill('#seed','42');await pg.keyboard.press('Tab');await pg.waitForFunction(()=>game.key==='busy:42');assert(await seen(pg,'settings'),'you stay in the settings');
  await pg.click('#settingsBack');assert.match(await pg.textContent('#city'),/City 42/);
  await pg.click('#play');assert(await seen(pg,'load'),'loading comes first');assert(!await seen(pg,'skip'),'no skip button yet');
  await pg.waitForFunction(()=>!game.loading,null,{timeout:40000});assert(!await seen(pg,'load')&&!await seen(pg,'menu'));
  const v=await pg.evaluate(()=>{const G=game;G.step({wx:0,wz:-1,fx:0,fz:-1,fy:0});G.draw(1/60);G.draw(1/60);return [G.cam.fov,G.motionM.uniforms.amount.value,G.key,G.state.falls]});
  assert(Math.abs(v[0]-80)<3&&v[1]>0&&v[1]<=.49,'settings reach the picture: '+v);
  await pg.evaluate(()=>{game.save.runs.length=0});await pg.keyboard.press('Escape');await pg.waitForFunction(()=>document.getElementById('title').textContent==='Paused');assert(await seen(pg,'quit'));
  await pg.click('#play');assert(!await seen(pg,'load'),'a city loads once');await pg.keyboard.press('Escape');await pg.waitForTimeout(100);await pg.click('#quit');assert.equal(await pg.textContent('#title'),'Ghost Route');
  // over the line: saved at once, celebrated, then the results; the next run starts behind a curtain, and the party can be skipped
  const over=()=>pg.evaluate(()=>{const G=game;Object.assign(G.p,{x:0,y:0,z:-G.finish+.1,vz:-16});G.crowd.length=0;for(let i=0;i<9;i++)G.step({wx:0,wz:-1,fx:0,fz:-1,fy:0});return [G.state.finished,G.save.runs.length]});
  await pg.click('#play');await pg.waitForFunction(()=>document.getElementById('menu').hidden);assert.deepEqual(await over(),[true,1]);assert(await seen(pg,'finale')&&!await seen(pg,'menu'),'no jump to the menu');await pg.waitForFunction(()=>!document.getElementById('menu').hidden,null,{timeout:15000});assert(!await seen(pg,'finale'));assert.equal(await pg.textContent('#play'),'Race your ghost');
  await pg.click('#play');assert(await seen(pg,'wipe'));await pg.waitForFunction(()=>document.getElementById('menu').hidden&&document.getElementById('wipe').hidden);assert(!await pg.evaluate(()=>game.state.finished),'a new run');await over();await pg.waitForTimeout(900);const s0=Date.now();await pg.keyboard.press('Space');await pg.waitForFunction(()=>!document.getElementById('menu').hidden);assert(Date.now()-s0<1500,'skipped');
  await pg.reload();await pg.waitForFunction(()=>window.game);assert.deepEqual(await pg.evaluate(()=>({...game.set})),{blur:40,fov:80,all:50,music:30,moves:20,powers:0,air:70,world:90});
  await pg.evaluate(()=>localStorage.setItem('ghost-route-settings','{"fov":999,"blur":"x"}'));await pg.reload();await pg.waitForFunction(()=>window.game);assert.deepEqual(await pg.evaluate(()=>[game.set.fov,game.set.blur]),[95,100],'bad saved values are ignored')};
const stuck=async()=>{const pg=await open(true),t=Date.now();await pg.click('#play');await pg.waitForTimeout(3500);assert(await seen(pg,'load')&&!await seen(pg,'skip'),'not before 5 s');
  await pg.waitForSelector('#skip:visible',{timeout:9000});const s=(Date.now()-t)/1000;assert(s>=4.9,'after 5 s: '+s);await pg.click('#skip');await pg.waitForFunction(()=>!game.loading,null,{timeout:5000});assert(!await seen(pg,'load')&&!await seen(pg,'menu'),'skipping starts the run')};
await Promise.all([normal(),stuck()]);await b.close();assert(!errs.length,errs[0]);console.log('ok')})().catch(e=>{console.error(e.message);process.exit(1)});
