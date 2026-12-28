// node test/test_touch.js : graphics settings, and playing with fingers on a phone. No GPU draws, about 40 s
const assert=require('assert'),{chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch(),errs=[];
const open=async(o,look)=>{const c=await b.newContext(o),pg=await c.newPage();pg.setDefaultTimeout(25000);pg.on('pageerror',e=>errs.push(e.stack));
  await pg.addInitScript(l=>{const P=WebGL2RenderingContext.prototype;for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'])P[k]=()=>{};if(l&&!localStorage['ghost-route-graphics'])localStorage['ghost-route-graphics']=JSON.stringify(l)},look);
  await pg.goto('file://'+__dirname+'/../index.html');await pg.waitForSelector('#toSolo:not([disabled])');return pg};
const phone=async()=>{ // a phone lying on its side
  const {viewport,defaultBrowserType,...d}=devices['Pixel 7 landscape'],pg=await open({...d,viewport}),cdp=await pg.context().newCDPSession(pg),W=viewport.width,H=viewport.height;
  const touch=(type,...l)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:l.map(([x,y,id=0])=>({x,y,id}))}),mid=s=>pg.$eval(s,e=>{const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}),held=async want=>{const k=()=>pg.evaluate(()=>Object.keys(game.keys).filter(k=>game.keys[k]).sort().join());for(const end=Date.now()+3000;await k()!==want&&Date.now()<end;)await pg.waitForTimeout(20);assert.equal(await k(),want)};      // moves arrive with the next frame
  assert(await pg.evaluate(()=>game.touching&&game.gfx.auto),'a phone starts with touch controls');await pg.tap('#toSolo');await pg.tap('#play');await pg.waitForFunction(()=>!document.getElementById('touch').hidden);
  // the stick: forward, then forward and right; let go
  await touch('touchStart',[150,250]);await touch('touchMove',[150,200]);await held('f');await touch('touchMove',[190,210]);await held('f,r');assert(await pg.isVisible('#tStick'));
  // with the other thumb: jump, held, while the same finger turns the view
  const [jx,jy]=await mid('.tb[data-t=jump]'),yaw=()=>pg.evaluate(()=>game.yaw),y0=await yaw();await touch('touchStart',[190,210],[jx,jy,1]);await held('f,jump,r');await touch('touchMove',[190,210],[jx-40,jy,1]);await touch('touchMove',[190,210],[jx-80,jy,1]);await pg.waitForFunction(y=>game.yaw>y+.1,y0);await touch('touchEnd',[jx-80,jy,1]);await held('f,r');await touch('touchEnd');await held('');assert(!await pg.isVisible('#tStick'));
  await touch('touchStart',[W*.6,150]);await touch('touchMove',[W*.6-20,150]);await touch('touchMove',[W*.6-120,150]);await touch('touchEnd');await pg.waitForFunction(y=>game.yaw>y+.6,y0);
  const z=await pg.evaluate(()=>game.p.z);assert(z<-.1||z>.1,'the runner ran');
  // the menu button pauses and lets go of everything; nothing on the screen is outside it or on top of another button
  const apart=async where=>{const l=await pg.$$eval('.tb:not([hidden])',a=>a.map(e=>{const r=e.getBoundingClientRect();return {t:e.textContent,x:r.x,y:r.y,w:r.width,h:r.height,round:getComputedStyle(e).borderRadius==='50%'}}));assert(l.length>5);const [w,h]=await pg.evaluate(()=>[innerWidth,innerHeight]);
    for(const [i,a] of l.entries()){assert(a.x>=0&&a.y>=0&&a.x+a.w<=w&&a.y+a.h<=h,`${where}: ${a.t} is off the screen`);assert(Math.min(a.w,a.h)>=44,`${where}: ${a.t} is too small`);for(const q of l.slice(i+1)){const over=a.round&&q.round?Math.hypot(a.x+a.w/2-q.x-q.w/2,a.y+a.h/2-q.y-q.h/2)<(a.w+q.w)/2-1:a.x<q.x+q.w&&q.x<a.x+a.w&&a.y<q.y+q.h&&q.y<a.y+a.h;assert(!over,`${where}: ${a.t} lies on ${q.t}`)}}};
  await apart('race');await touch('touchStart',[150,250]);await touch('touchMove',[150,200]);await touch('touchStart',[150,200],[...await mid('.tb[data-t=menu]'),1]);await pg.waitForSelector('#main:not([hidden])');await touch('touchEnd');await pg.waitForTimeout(100);await held('');assert.equal(await pg.isVisible('#touch'),false);
  // the world: weapons through the corner and the wheel, the attack button, build buttons, the prompt
  await pg.tap('#quit');await pg.tap('#toSolo');await pg.tap('#soloWorld');await pg.waitForFunction(()=>game.net?.T>5&&!document.getElementById('touch').hidden);await apart('world');
  const id=await pg.evaluate(()=>{game.on_.link.q.safeT=1e9;const m=game.mine();m.arms??=[];return game.ARMS.length});assert(id>2);
  await pg.tap('#arm');await pg.waitForFunction(()=>game.wheel_.on);assert(!await pg.isVisible('#touch'));await touch('touchStart',[W/2,H/2-120]);await pg.waitForFunction(()=>game.wheel_.pick===0);await touch('touchEnd');await pg.waitForFunction(()=>!game.wheel_.on);
  await pg.tap('.tb[data-t=emotes]');assert(await pg.$$eval('#tEmotes button',l=>l.length)>3);await pg.waitForFunction(()=>game.p.ground);await pg.$eval('#tEmotes button',b=>b.click());await pg.waitForFunction(()=>game.emote);
  await pg.tap('.tb[data-t=bag]');await pg.waitForSelector('#bag:not([hidden])');assert.equal(errs.length,0,errs[0]);
  // upright, and on a tablet: everything still fits
  await pg.keyboard.press('Escape');for(const [name,width,height] of [['upright',412,839],['small phone',667,375],['small upright',360,640],['tablet',1180,820]]){await pg.setViewportSize({width,height});if(!await pg.evaluate(()=>!document.getElementById('touch').hidden))await pg.evaluate(()=>game.backToRace());await pg.waitForFunction(()=>!document.getElementById('touch').hidden);await pg.waitForTimeout(150);await apart(name)}};
const looks=async()=>{
  const pg=await open({viewport:{width:900,height:640}}),is=f=>pg.evaluate(f);assert.equal(await is(()=>game.touching),false);
  assert.equal(await is(()=>game.gfx.at),0,'a computer that draws in software starts low');await pg.click('#toSettings');const tip=()=>is(()=>getComputedStyle(document.getElementById('hint')).display);await is(()=>document.getElementById('menu').hidden=true);assert.notEqual(await tip(),'none');await is(()=>document.getElementById('menu').hidden=false);
  await pg.selectOption('#tips','0');await is(()=>document.getElementById('menu').hidden=true);assert.equal(await tip(),'none','tips can be switched off');await is(()=>document.getElementById('menu').hidden=false);await pg.click('#setTabs >> text=Graphics');assert(!await pg.isVisible('#sliders')&&await pg.isVisible('#levels'));
  for(const [name,i] of [['Low',0],['Medium',1],['High',2],['Ultra',3]]){await pg.click(`#levels >> text=${name}`);assert.deepEqual(await is(()=>[game.gfx.auto,game.gfx.at]),[false,i]);assert.equal(await pg.$eval('#g_sharp',e=>+e.value),[.5,.75,1,1.5][i]);assert.equal(await is(()=>game.samples),[0,2,4,4][i]);assert.equal(await is(()=>game.shadowSize),i?2048:1024);await pg.waitForTimeout(150)}
  await pg.selectOption('#g_mirror','0');assert.match(await pg.textContent('#levelNote'),/own mix/);assert.equal(await pg.$$eval('#levels [aria-pressed=true]',l=>l.length),0);
  // it stays on this device, and does not travel with the account
  assert.equal(await is(()=>JSON.parse(localStorage['ghost-route-graphics']).mirror),0);assert(!await is(()=>/mirror/.test(localStorage['ghost-route-settings']||'')));await pg.reload();await pg.waitForSelector('#toSolo:not([disabled])');assert.equal(await pg.$eval('#tips',e=>e.value),'0','and stay off');assert.deepEqual(await is(()=>[game.gfx.mirror,game.gfx.sharp,game.gfx.auto]),[0,1.5,false]);
  // a slow machine: a level you chose stays and only the sharpness gives way; Automatic goes down a level at a time
  const q=await is(()=>game.quality);await is(()=>game.tooSlow());assert(await is(()=>game.quality)<q);assert.equal(await is(()=>game.gfx.detail),2);
  await is(()=>game.setLook({...game.LEVELS_[2].v,at:2},true));await is(()=>game.tooSlow());assert.deepEqual(await is(()=>[game.gfx.at,game.gfx.auto,game.gfx.shadow]),[1,true,1]);for(let i=0;i<9;i++)await is(()=>game.tooSlow());assert(await is(()=>game.gfx.at===0&&game.quality>=.5));
  // rubbish in storage is ignored
  await is(()=>localStorage['ghost-route-graphics']='{"auto":false,"at":99,"sharp":"x","edge":1000}');await pg.reload();await pg.waitForSelector('#toSolo:not([disabled])');assert(await is(()=>game.gfx.at<4&&game.gfx.sharp<=1.5&&game.gfx.edge<=4))};
await Promise.all([phone(),looks()]);assert.equal(errs.length,0,errs[0]);await b.close();console.log('ok')})().catch(e=>{console.error(e);process.exit(1)});
