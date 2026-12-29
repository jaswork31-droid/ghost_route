// node test/test_keys.js : the Controls page. Defaults, changing keys, mouse and controller buttons, conflicts, saving and "Change to default", through real input. No GPU draws, about 25 s
const assert=require('assert'),{chromium}=require('playwright');
(async()=>{const b=await chromium.launch(),errs=[],c=await b.newContext({viewport:{width:640,height:360}}),pg=await c.newPage();pg.on('pageerror',e=>errs.push(e.stack));pg.setDefaultTimeout(30000);
  await pg.addInitScript(()=>{const P=WebGL2RenderingContext.prototype;for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'])P[k]=()=>{};window.pad={connected:true,mapping:'standard',axes:[0,0,0,0],buttons:[...Array(17)].map(()=>({pressed:false,value:0}))};navigator.getGamepads=()=>[pad];window.hold=(i,v)=>pad.buttons[i]={pressed:v,value:+v}});
  const go=async()=>{await pg.goto('file://'+__dirname+'/../index.html');await pg.waitForFunction(()=>window.game&&!document.getElementById('play').disabled)},until=(f,a)=>pg.waitForFunction(f,a),text=id=>pg.textContent('#'+id),give=async(id,k)=>{await pg.click('#bind_'+id);await pg.keyboard.press(k)},held=()=>pg.evaluate(()=>Object.keys(game.keys).filter(k=>game.keys[k]).sort());
  await go();
  // what you have without touching anything is what the game always had
  const D=await pg.evaluate(()=>JSON.parse(JSON.stringify(game.bind)));
  assert.deepEqual(Object.fromEntries(['f','b','l','r','tl','tr','jump','dash','slide','ghost','use','bag','build','tonic','say','restart','mute','atk','alt','spec','wheel','turn','raise','lower','place','take','e0','e9','e10','e16'].map(k=>[k,D[k].keys.filter(q=>q).join()])),
    {f:'KeyW,ArrowUp',b:'KeyS,ArrowDown',l:'KeyA',r:'KeyD',tl:'ArrowLeft',tr:'ArrowRight',jump:'Space',dash:'ShiftLeft,Mouse0',slide:'KeyE,Mouse2',ghost:'KeyQ',use:'KeyF',bag:'KeyI',build:'KeyG',tonic:'KeyT',say:'Enter',restart:'KeyR',mute:'KeyM',atk:'Mouse0,KeyQ',alt:'Mouse2,KeyV',spec:'KeyR',wheel:'Tab,Mouse1',turn:'KeyR',raise:'KeyT',lower:'KeyY',place:'Mouse0',take:'Mouse2',e0:'Digit1',e9:'Digit0',e10:'KeyZ',e16:'KeyH'});
  // in the pause menu
  await pg.click('#toSolo');await pg.click('#play');await until(()=>!game.loading&&document.getElementById('menu').hidden);
  for(const [k,a] of [['KeyW','f'],['ArrowUp','f'],['Space','jump'],['ShiftRight','dash'],['KeyE','slide'],['KeyQ','ghost']]){await pg.keyboard.down(k);assert.deepEqual(await held(),[a],k);await pg.keyboard.up(k);assert.deepEqual(await held(),[])}
  for(const [q,a] of [['left','dash'],['middle','dash'],['right','slide']]){await pg.mouse.down({button:q});assert.deepEqual(await held(),[a],q);await pg.mouse.up({button:q});assert.deepEqual(await held(),[])}
  await pg.keyboard.press('Escape');await pg.click('#toKeys');assert(await pg.isVisible('#keys'));
  // a free key, a key that is taken (they change places), the same key for two things that never meet, and keys nobody can have
  await give('jump_1','KeyO');assert.equal(await text('bind_jump_1'),'O');
  await give('l_0','KeyD');assert.deepEqual([await text('bind_l_0'),await text('bind_r_0')],['D','A']);assert.match(await text('bindNote'),/Run right is now A/);
  await give('spec_1','KeyE');assert.deepEqual([await text('bind_spec_1'),await text('bind_slide_0')],['E','E'],'a weapon may cover the slide');
  await give('atk_1','KeyW');assert.match(await text('bindNote'),/already used: Run forward/);await pg.keyboard.press('Control');assert.match(await text('bindNote'),/browser/);await pg.keyboard.press('Escape');assert.equal(await text('bind_atk_1'),'Q');
  await give('mute_0','Delete');assert.match(await text('bindNote'),/at least one/);await pg.keyboard.press('Escape');await give('jump_1','Delete');assert.equal(await text('bind_jump_1'),'None');await give('jump_1','KeyO');
  await pg.click('#bind_tonic_1');await pg.mouse.click(300,200,{button:'middle'});assert.equal(await text('bind_tonic_1'),'Middle click');await pg.waitForTimeout(450);
  await pg.click('#bind_dash_pad');await pg.waitForTimeout(100);await pg.evaluate(()=>hold(0,true));await until(()=>document.getElementById('bind_dash_pad').textContent==='Pad A');assert.equal(await text('bind_jump_pad'),'Pad RB');await pg.evaluate(()=>hold(0,false));
  await give('turn_1','Digit3');assert.match(await text('bindNote'),/1 to 9/);await pg.keyboard.press('Escape');assert(await pg.isVisible('#keys'),'Escape only stops asking');
  // the texts follow, and so does the game, after a reload too
  await pg.click('#keysBack');await pg.click('#toControls');assert.match(await pg.textContent('#controls'),/WDSA \+ mouse[\s\S]*Space \/ O/);await pg.click('#controlsBack');await go();assert.equal(await pg.evaluate(()=>game.bind.l.keys[0]),'KeyD');
  await pg.click('#toSolo');await pg.click('#play');await until(()=>!game.loading&&document.getElementById('menu').hidden);
  await pg.keyboard.down('KeyO');assert.deepEqual(await held(),['jump']);await pg.keyboard.up('KeyO');await pg.keyboard.down('KeyD');assert.deepEqual(await held(),['l']);await pg.keyboard.up('KeyD');
  await pg.evaluate(()=>hold(0,true));await until(()=>game.keys.dash);await pg.evaluate(()=>hold(0,false));await until(()=>!game.keys.dash);
  // sprint: Ctrl, its own key only, and not in a race
  await pg.keyboard.down('Control');assert.deepEqual(await held(),[]);await pg.keyboard.up('Control');
  // and back
  await pg.keyboard.press('Escape');await pg.click('#toKeys');await pg.click('#bindReset');assert.match(await text('bindNote'),/default/);assert.deepEqual(await pg.evaluate(()=>JSON.parse(JSON.stringify(game.bind))),D);await go();assert.deepEqual(await pg.evaluate(()=>JSON.parse(JSON.stringify(game.bind))),D);
  // a saved set that makes no sense is ignored, one from before this page is kept
  for(const [s,k] of [['{"f":{"keys":["KeyS",""],"pad":-1}}','KeyW'],['nonsense','KeyW'],['{"f":{"keys":[7,null],"pad":99}}','KeyW'],['{"atk":{"keys":["Mouse0","KeyX"],"pad":12}}','KeyW']]){await pg.evaluate(s=>localStorage.setItem('ghost-route-keys',s),s);await go();assert.equal(await pg.evaluate(()=>game.bind.f.keys[0]),k,s)}assert.deepEqual(await pg.evaluate(()=>game.bind.atk),{keys:['Mouse0','KeyX'],pad:12});
  // a key chosen before a newer action wanted it stays where it was
  await pg.evaluate(()=>localStorage.setItem('ghost-route-keys','{"jump":{"keys":["Space","KeyJ"],"pad":0}}'));await go();assert.deepEqual(await pg.evaluate(()=>[game.bind.jump.keys[1],...Object.values(game.bind).filter(b=>b.keys.includes('KeyJ')).map(b=>b.keys[0])]),['KeyJ','Space']);
  // sprinting with Ctrl in the world: every other key still works while it is down, and closing the tab by Ctrl+W asks first
  await pg.evaluate(()=>localStorage.removeItem('ghost-route-keys'));await go();await pg.click('#toSolo');await pg.click('#soloWorld');await until(()=>game.net?.T>5&&document.getElementById('menu').hidden&&game.p.ground);
  await pg.keyboard.down('Control');await pg.keyboard.down('KeyW');assert.deepEqual(await held(),['f','sprint']);await until(()=>Math.hypot(game.p.vx,game.p.vz)>15);const asks=()=>pg.evaluate(()=>!dispatchEvent(new Event('beforeunload',{cancelable:true})));assert.equal(await asks(),true);
  await pg.keyboard.press('KeyI');await until(()=>!document.getElementById('menu').hidden);await pg.keyboard.up('Control');await pg.keyboard.up('KeyW');assert.deepEqual(await held(),[]);assert.equal(await asks(),false);
  await b.close();assert.deepEqual(errs,[]);console.log('ok')})().catch(e=>{console.error(String(e.stack||e).slice(0,1500));process.exit(1)});
