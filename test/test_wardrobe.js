// node test_wardrobe.js : every item, the signature colour, locks, saving, unlocking, stars and emotes. No GPU draws, under a minute
const assert=require('assert'),{chromium}=require('playwright');
(async()=>{const b=await chromium.launch(),errs=[];
const open=async()=>{const c=await b.newContext({viewport:{width:900,height:600}}),pg=await c.newPage();pg.on('pageerror',e=>errs.push(e.message));pg.on('dialog',d=>{errs.push('dialog');d.dismiss()});
  await pg.addInitScript(()=>{const P=WebGL2RenderingContext.prototype;for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'])P[k]=()=>{};window.requestAnimationFrame=()=>0});await go(pg);return pg};
const go=async pg=>{await pg.goto('file://'+__dirname+'/../index.html');await pg.waitForFunction(()=>window.game,null,{timeout:30000,polling:50})};
const I="const I={wx:0,wz:0,fx:0,fz:-1,fy:0};";

const items=async()=>{const pg=await open();const r=await pg.evaluate(()=>{const G=game,bad=[],base=Object.fromEntries(Object.entries(G.SLOTS).map(([k,s])=>[k,s[3]])),fine=()=>{let ok=true;for(const o of [G.me,G.shade]){for(const f of o.flows)ok&&=[...f.meshes[0].geometry.attributes.position.array].every(v=>Number.isFinite(v)&&Math.abs(v)<999);o.kit.traverse(q=>{if(!q.matrix.elements.every(Number.isFinite)||q.geometry&&!q.geometry.attributes.position.array.every(Number.isFinite))ok=false})}return ok};
    let n=0;G.stage.on=true;
    for(const [slot,s] of Object.entries(G.SLOTS))for(const id in s[2]){n++;const w={...base,[slot]:id};try{G.stage.trying=w;G.dress(G.me,w);G.dress(G.shade,w);G.stage.act=n%2?'jump':'dash';for(let i=0;i<3;i++)G.draw(1/30);if(!fine())bad.push(slot+':'+id+' not finite')}catch(e){bad.push(slot+':'+id+' '+e.message)}}
    for(const id in G.EMOTES){G.stage.act='emote:'+id;G.stage.t=0;for(let i=0;i<3;i++)G.draw(1/30);if(![...G.me.P].every(Number.isFinite))bad.push('emote '+id)}
    // a red or orange item, whatever is worn
    let combos=0,lost=0;const reds=Object.values(G.SLOTS.sig[2]).map(q=>q[1]);
    for(const neck in G.SLOTS.neck[2])for(const back in G.SLOTS.back[2])for(const head in G.SLOTS.head[2])for(const sigOn in G.SLOTS.sigOn[2])for(const sig in G.SLOTS.sig[2]){combos++;const w={...base,neck,back,head,sigOn,sig},k=G.sigSlot(w);if(k!=='boots'&&(['none','ghostscarf','ghostcape'].includes(w[k])||!reds.includes(G.colourOf(w,k))))lost++}
    // rewards that nothing can earn would stay locked for good
    const all=Object.entries(G.SLOTS).flatMap(([s,q])=>Object.keys(q[2]).map(id=>G.needOf(s,id))).concat(Object.values(G.EMOTES).map(e=>e[1])).filter(Boolean),full={done:Object.keys(G.QUESTS||{}),quest:{},levels:Array(99),records:99,wins:99,golds:99,sky:{a:65535,b:65535},areas:[1,2,3],secrets:[1,2,3],chal:['plat','air','deck','beat','clean'],regions:Object.fromEntries(['market','traffic','crossing','alley','rooftops','works'].map(k=>[k,9])),lights:Array(99),chests:Array(9),finds:Array(9),embers:999,made:['crown','lamp','halo','wand'],beat:Object.keys(G.FOES)};
    return {n,bad,combos,lost,locked:all.length,never:all.filter(q=>!G.have(q,full)),open0:all.filter(q=>G.have(q)).length,sets:Object.values(G.SETS).every(([,p])=>Object.entries(p).every(([s,id])=>G.SLOTS[s][2][id]))}});
  console.log(JSON.stringify(r));assert.deepEqual(r.bad,[]);assert(r.n>100&&!r.lost&&r.sets&&!r.open0);assert.deepEqual(r.never,[])};

const menu=async()=>{const pg=await open(),item=t=>pg.click(`#items button:has-text("${t}")`),tab=t=>pg.click(`#tabs button:text-is("${t}")`),wear=()=>pg.evaluate(()=>[game.wardrobe.at,{...game.fits[game.wardrobe.at].wear}]);
  await pg.click('#toSolo');await pg.click('#soloWear');assert(await pg.isVisible('#acts'));
  await item('Pointed wizard hat');assert.match(await pg.textContent('#lock'),/Preview only.*rooftops/);assert.equal((await wear())[1].head,'hood','a locked hat is shown, not kept');assert.equal(await pg.evaluate(()=>game.me.wear.head),'wizard');
  await tab('Colours');assert.equal(await pg.evaluate(()=>game.me.wear.head),'hood','moving on ends the preview');await item('Dark plum');assert.equal((await wear())[1].main,'plum');
  await tab('Clothing');await item('Closed tunic');await pg.click('#fits button:nth-child(2)');assert.equal((await wear())[1].body,'coat','outfits are separate');
  await pg.fill('#fitName','<img src=x onerror=alert(1)>');assert.equal(await pg.locator('#fits img').count(),0);await pg.fill('#fitName','Night');assert.equal(await pg.textContent('#fits button:nth-child(2)'),'Night');
  // the emote for the finish line: part of the outfit, locked ones only shown
  await tab('Emotes');const [mine,shut]=await pg.evaluate(()=>{const l=Object.entries(game.SLOTS.finish[2]);return [l.find(([id,e])=>id!=='celebrate'&&!e[1]),l.find(([,e])=>e[1])]}),fin=t=>pg.click(`[aria-label="At the finish line"] button:has-text("${t}")`);
  await fin(shut[1][0]);assert.match(await pg.textContent('#lock'),/Preview only/);assert.equal((await wear())[1].finish,'celebrate');await fin(mine[1][0]);assert.equal((await wear())[1].finish,mine[0]);assert.equal(await pg.evaluate(()=>game.stage.act),'emote:'+mine[0],'shown at once');
  await tab('Sets');await item('Whole set');assert.deepEqual(await pg.evaluate(()=>['head','back','face','pal'].map(k=>game.me.wear[k])),['wizard','starcape','moon','star']);
  await pg.click('#acts button:text-is("Dash")');assert.equal(await pg.getAttribute('#acts button:text-is("Dash")','aria-pressed'),'true');await pg.keyboard.press('Escape');assert(await pg.isVisible('#solo')&&!await pg.isVisible('#acts'));assert.equal(await pg.evaluate(()=>game.me.wear.head),'hood');
  await go(pg);assert.deepEqual(await pg.evaluate(()=>[game.wardrobe.at,game.fits[1].name,game.fits[0].wear.main,game.fits[0].wear.body]),[1,'Night','plum','tunic'],'kept on this device');
  await pg.evaluate(()=>localStorage.setItem('ghost-route-wardrobe',JSON.stringify({at:7,fits:[{name:{},wear:{head:'crown',back:'toString',neck:5,face:'glasses',main:'coral'}},null],won:{levels:'x',records:-3,sky:{a:'z'},areas:['nowhere'],chal:['__proto__']}})));await go(pg);
  assert.deepEqual(await pg.evaluate(()=>[game.wardrobe.at,game.fits.length,...['head','back','neck','face','main'].map(k=>game.fits[0].wear[k]),game.wardrobe.won.levels.length,game.wardrobe.won.records]),[2,3,'hood','pack','scarf','none','cream',0,0],'bad or unearned saved values are ignored')};

const earning=async()=>{const pg=await open();const r=await pg.evaluate(`(()=>{const G=game,o={};${I}const W=()=>G.wardrobe.won,put=(x,y,z,g=false)=>Object.assign(G.p,{x,y,z,ox:x,oy:y,oz:z,vx:0,vy:0,vz:0,ground:g}),has=(l,k)=>W()[l].includes(k);
    // stars: on lines a real run takes, each counted once
    o.far=0;o.stars=0;for(const [s,l] of [[4,'calm'],[7,'busy'],[11,'rush'],[23,'busy']]){G.loadCity(s,l);for(const C of G.chunks.slice(1,-1))for(const k of ['high','cut'])if(!C.line?.[k])o.far++;for(const q of G.stars){o.stars++;if(!G.chunks.some(C=>C.line&&Object.values(C.line).some(L=>L.some(v=>Math.hypot(v[0]-q[0],v[1]+.9-q[1],v[2]-q[2])<1.2))))o.far++}}
    G.crowd.length=0;const s=G.stars[0],sum=()=>G.count('stars:1')[0];put(...s);G.p.y-=1;G.step({...I,wz:-1});o.got=[sum()];put(...s);G.p.y-=1;G.step({...I,wz:-1});o.got.push(sum());
    // three landings on ghost platforms in one run
    const line=[].concat(...Array(900).fill([2,0,-6,0,0]));G.save.runs.splice(0,9,line);G.newRun();G.crowd.length=0;G.step({...I,wz:-1});for(let k=0;k<3;k++){G.ghosts[0].solid=true;put(2,3.2,-6);for(let i=0;i<75;i++)G.step({...I,jump:true});if(k===1)o.early=has('chal','plat')}o.plat=has('chal','plat');
    put(0,.02,31,true);G.step(I);o.back=has('areas','back');
    for(const s of [2,3,4,5,6,8]){G.loadCity(s,'calm');const d=G.boxes.find(b=>b.kind==='high');if(!d)continue;put((d.x0+d.x1)/2,d.y1+.05,(d.z0+d.z1)/2);G.step({...I,wz:-1});for(let i=0;i<9;i++)G.step(I);o.deck=has('chal','deck')&&has('areas','deck');break}
    // a finish counts the city, its sections and a clean run; the next best also counts as a record
    G.loadCity(2,'calm');const end=t=>{G.newRun();G.crowd.length=0;put(0,.02,-G.finish+.2,true);G.p.vz=-16;G.step({...I,wz:-1});G.state.tick;for(let i=0;i<t;i++)G.step({...I,wz:-1})};
    G.save.best=null;G.save.runs.length=0;end(30);o.first=[W().levels.length,W().records,has('chal','clean'),has('chal','beat')];G.save.best=50;G.start(true);end(30);o.second=[W().levels.length,W().records,has('chal','beat')];o.regions=Object.values(W().regions).some(v=>v===2);dispatchEvent(new Event('blur'));/* leaving the window ends the party */o.msg=document.getElementById('msg').textContent;
    // the generator's own runs must never earn anything
    const before=JSON.stringify(W());G.generate(9,'rush');o.quiet=before===JSON.stringify(W());
    // emotes: only standing still, ended by moving, and locked ones refuse
    G.loadCity(4,'calm');G.crowd.length=0;G.start(true);put(0,.02,0,true);G.doEmote(0);o.wave=G.emote;const z=G.p.z;for(let i=0;i<9;i++)G.step(I);G.draw(1/60);o.kept=[G.emote,G.p.z===z];for(let i=0;i<40;i++)G.step({...I,wz:-1});G.draw(1/60);o.ended=G.emote;G.doEmote(0);o.moving=G.emote;
    return o})()`);
  console.log(JSON.stringify(r));assert(r.stars>30&&!r.far,'stars sit on proven lines');assert.deepEqual(r.got,[1,1]);assert(!r.early&&r.plat&&r.back&&r.deck);assert.deepEqual(r.first,[1,0,true,false]);assert.deepEqual(r.second,[1,1,true]);assert(r.regions&&r.quiet);assert.match(r.msg,/New in the wardrobe/);assert.deepEqual([r.wave,r.kept,r.ended,r.moving],['wave',['wave',true],null,null])};

const fair=async()=>{const pg=await open();const r=await pg.evaluate(()=>{const G=game,run=w=>{G.dress(G.me,w);G.loadCity(4,'calm');G.runNo=1;G.newRun();G.crowd.length=0;const go=G.pilot(G.chunks.flatMap(C=>C.plans.high)),out=[];for(let i=0;i<120*20;i++){G.step(go());if(i%60===0)out.push(G.p.x,G.p.y,G.p.z)}return out.join()},base=Object.fromEntries(Object.entries(G.SLOTS).map(([k,s])=>[k,s[3]]));
    const a=run(base),z=run({...base,head:'rainhat',back:'cape',neck:'none',body:'poncho',pal:'bird',dash:'stars',boots:'racer'});return [a===z,a.length>500]});assert.deepEqual(r,[true,true],'clothes change nothing about a run')};
await Promise.all([items(),menu(),earning(),fair()]);await b.close();assert(!errs.length,errs[0]);console.log('ok')})().catch(e=>{console.error(e.message);process.exit(1)});
