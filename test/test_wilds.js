// node test/test_wilds.js : the endless land in a real browser: choosing a seed, using what is there, a long way travelled, the save, and the shared one online (needs Playwright; no GPU draws). About 50 s
const assert=require('assert'),{chromium}=require('playwright'),{serve}=require('../server');
(async()=>{const srv=await serve({port:0,data:':memory:'}),b=await chromium.launch(),errs=[];
const open=async url=>{const pg=await (await b.newContext({viewport:{width:640,height:360}})).newPage();pg.setDefaultTimeout(25000);pg.on('pageerror',e=>errs.push(e.stack));await pg.addInitScript(()=>{const P=WebGL2RenderingContext.prototype;for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'])P[k]=()=>{}});
  await pg.goto(url);await pg.waitForSelector('#toSolo:not([disabled])',{timeout:30000});return pg},until=(pg,f,a)=>pg.waitForFunction(f,a);
const inside=(pg,seed)=>until(pg,s=>game.land?.seed===s&&game.net?.T>5&&document.getElementById('menu').hidden&&document.getElementById('load').hidden,seed), go=(pg,x,z)=>pg.evaluate(([x,z])=>{const y=game.land.h(x,z)+.2;Object.assign(game.on_.link.me.p,{x,y,z,ox:x,oy:y,oz:z,vx:0,vy:0,vz:0});game.on_.link.q.safeT=1e9},[x,z]);
const leave=async pg=>{await pg.keyboard.press('Escape');await pg.click('#quit');await until(pg,()=>!game.net&&!game.island&&!document.getElementById('main').hidden&&document.getElementById('wipe').hidden)};
const alone=async()=>{
  const pg=await open('file://'+require('path').join(__dirname,'../index.html'));await pg.click('#toSolo');assert.equal(await pg.inputValue('#landSeed'),'48');await pg.click('#landNew');const r=+await pg.inputValue('#landSeed');assert(r>0&&r<1e6);
  await pg.fill('#landSeed','777');await pg.click('#landGo');await inside(pg,777);assert.match(await pg.textContent('#sub'),/seed 777/);
  // what is seen follows you, and is given back behind you; what exists does not depend on it
  await until(pg,()=>game.drawn.size>140&&!game.landG.todo.length);const first=await pg.evaluate(()=>({n:game.drawn.size,geo:game.info.memory.geometries,h:game.land.h(200,200)}));
  for(let i=1;i<=6;i++){await go(pg,i*400,i*150);await until(pg,([x,z])=>game.drawn.has(Math.round(x/64)+','+Math.round(z/64))&&!game.landG.todo.length,[i*400,i*150])}
  const far=await pg.evaluate(()=>({n:game.drawn.size,geo:game.info.memory.geometries,cells:game.land.cells.size,h:game.land.h(200,200)}));assert(far.n<=first.n+30&&far.geo<first.geo+160,'nothing piles up: '+JSON.stringify([first,far]));assert.equal(far.h,first.h);assert(far.cells<=2700);
  // turning round changes how much is drawn and nothing else
  const look=async yaw=>{await pg.evaluate(y=>game.aim(y,0),yaw);await pg.waitForTimeout(500);return pg.evaluate(()=>[game.ALL_HERDS.reduce((s,o)=>s+o.count,0),game.on_.link.life.foes.length,game.drawn.size])},A=await look(0),B=await look(3.14);assert(A[0]>0&&A[0]!==B[0],'instances '+A+' '+B);assert.equal(A[2],B[2]);
  // a chest and something to gather
  const at=await pg.evaluate(()=>{const L=game.land;let chest,node;for(let r=0;r<30&&!(chest&&node);r++)for(let k=-r;k<=r;k++)for(const q of [[k,-r],[k,r],[-r,k],[r,k]]){const c=L.cell(...q);if(c.foes.length)continue;chest??=c.chest&&[c.chest.x+1.5,c.chest.y,c.chest.z,L.idOf(c,0)];node??=c.nodes[0]&&[c.nodes[0][1]+1.5,c.nodes[0][2],c.nodes[0][3],L.idOf(c,0)]}return {chest,node}});
  const by=async(q,re)=>{await pg.evaluate(([x,y,z])=>{Object.assign(game.on_.link.me.p,{x,y:y+.2,z,vx:0,vy:0,vz:0});game.on_.link.q.safeT=1e9},q);await until(pg,re=>new RegExp(re).test(document.getElementById('prompt').textContent),re)};
  await by(at.chest,'open the chest');await pg.keyboard.press('f');await until(pg,i=>game.life.lids.has(i),at.chest[3]);await until(pg,()=>!/chest/.test(document.getElementById('prompt').textContent));
  await by(at.node,'gather from');for(let i=0;i<8;i++){await pg.keyboard.press('f');await pg.waitForTimeout(450)}await until(pg,()=>Object.keys(game.wardrobe.won.bag).length>0);
  // kept with its seed; another seed is another land
  await go(pg,300,40);await pg.waitForTimeout(500);await leave(pg);await pg.reload();await pg.waitForSelector('#toSolo:not([disabled])',{timeout:30000});await pg.click('#toSolo');assert.equal(await pg.inputValue('#landSeed'),'777');await pg.click('#soloWorld');await inside(pg,777);assert(await pg.evaluate(()=>Math.hypot(game.p.x-300,game.p.z-40)<20),'back where you were');
  await pg.keyboard.press('Escape');await pg.click('#toSolo').catch(()=>{});await pg.evaluate(()=>game.toLand(778));await inside(pg,778);assert(await pg.evaluate(h=>game.land.h(200,200)!==h&&Math.hypot(game.p.x,game.p.z)<20,first.h));await leave(pg);assert.equal(await pg.evaluate(()=>game.drawn.size),0);await pg.close()};
const online=async()=>{
  const pg=await open(`http://localhost:${srv.port}/`);await pg.evaluate(()=>localStorage.setItem('maworld-land','777'));await until(pg,()=>game.on_.you);await pg.click('#toOnline');await pg.fill('#onWho','Ada');await pg.keyboard.press('Enter');await pg.click('#online >> text="Enter the world"');
  await until(pg,()=>game.net?.mode==='world'&&!game.net.solo&&game.net.T>0&&document.getElementById('load').hidden);const s=[...srv.worlds][0].seats[0];Object.assign(s.r.p,{x:30,y:0,z:12,vx:0,vy:0,vz:0});
  await until(pg,()=>game.land&&game.net?.region==='wilds'&&game.net.T>0&&document.getElementById('load').hidden);assert.equal(await pg.evaluate(()=>game.land.seed),48,'everybody shares one land, whatever seed you play alone');assert(!/seed/.test(await pg.textContent('#sub')));
  const W=[...srv.worlds].find(w=>w.region==='wilds'),q=W.seats[0];await pg.waitForTimeout(400);const z=q.r.p.z;await pg.keyboard.down('w');await pg.waitForTimeout(900);await pg.keyboard.up('w');assert(q.r.p.z<z-2,'the server moves you');await until(pg,()=>game.drawn.size>140);
  await pg.close()};
await Promise.all([alone(),online()]);assert.deepEqual(errs,[]);await b.close();await srv.close?.();console.log('wilds: all good');process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
