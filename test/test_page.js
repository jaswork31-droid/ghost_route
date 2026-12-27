// node test_page.js : the real page in a real browser against a real server (needs Playwright; no GPU draws). About 40 s
const assert=require('assert'),{chromium}=require('playwright'),{serve}=require('../server'),{bot}=require('../bot'),{COURSES}=require('../sim');
(async()=>{const srv=await serve({port:0,data:':memory:'}),b=await chromium.launch(),errs=[],url=`http://localhost:${srv.port}/`;
const open=async()=>{const pg=await (await b.newContext({viewport:{width:640,height:360}})).newPage();pg.on('pageerror',e=>errs.push(e.message));await pg.addInitScript(()=>{const P=WebGL2RenderingContext.prototype;for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'])P[k]=()=>{}});
  await pg.goto(url);await pg.waitForSelector('#toOnline:not([disabled])',{timeout:30000});return pg};
const until=(pg,f,ms=40000,a)=>pg.waitForFunction(f,a,{timeout:ms}), click=(pg,t)=>pg.click(`#online >> text="${t}"`);
const solo=async()=>{                                 // a ghost race: predict, catch the ghost, throw it, finish, see the record, go back to the solo game
  const pg=await open();await pg.click('#toOnline');await pg.fill('#onName','<b>Ann</b>');await pg.keyboard.press('Tab');await until(pg,()=>document.getElementById('onName').value==='bAnnb');
  await click(pg,'Records');await pg.selectOption('#onBody select','7');await click(pg,'Safe street, 0:39.89').catch(()=>pg.click('#onBody >> text=/^Safe street/'));await until(pg,()=>window.game.net?.T>30);
  assert.equal(await pg.evaluate(()=>game.courseSum()),COURSES[7].sum,'page and server have the same course');const R=[...srv.rooms].find(r=>r.solo),s=R.seats[0];
  await pg.keyboard.down('w');await pg.waitForTimeout(1500);const v=await pg.evaluate(()=>({z:game.on_.link.me.p.z,T:game.net.T,crew:game.crew.size}));assert(v.z<-6,'runs at once: '+v.z);await until(pg,()=>game.net.T>game.on_.link.server(),10000);assert(v.crew>=1,'the ghost is drawn');
  R.capture(s,R.phantoms[0]);await until(pg,()=>!document.getElementById('flask').hidden);await pg.keyboard.press('q');await until(pg,()=>game.net.rel.length===1);assert.equal(s.bottle,null);await until(pg,()=>game.crew.has('g1'));
  await pg.keyboard.up('w');await pg.keyboard.press('Escape');await pg.waitForSelector('#online >> text=/goes on while/');const T=R.T;await pg.waitForTimeout(400);assert(R.T>T+30,'the race does not pause');await click(pg,'Back to the race');
  await pg.keyboard.down('w');s.r.p.x=0;s.r.p.y=0;s.r.p.z=8-R.S.finish;await pg.waitForSelector('#online >> text=/New course record/',{timeout:20000});await pg.keyboard.up('w');
  assert(!await pg.evaluate(()=>!!game.net),'the online world is gone');await click(pg,'Records');await pg.waitForSelector('#online li.mine >> text=bAnnb');await click(pg,'Done');await pg.click('#play');await until(pg,()=>!game.loading&&document.getElementById('menu').hidden);
  await pg.evaluate(()=>{for(let i=0;i<240;i++)game.step({wx:0,wz:-1,fx:0,fz:-1,fy:0})});assert((await pg.evaluate(()=>game.p.z))<-15,'the solo game still runs');await pg.close()};
const watch=async()=>{                                // spectating a public race of two bots
  const l=['Bo','Cy'].map((name,i)=>bot(`ws://localhost:${srv.port}/ws`,{name,delay:10,route:i?'cut':'street'}));for(const q of l){await q.got('welcome');q.send({k:'queue',mode:'race',course:7})}await l[0].got('race',()=>true,30000);
  const pg=await open();await pg.click('#toOnline');await click(pg,'Watch');await pg.waitForSelector('#online >> text=/Bo, Cy/');await pg.click('#onBody li button');await until(pg,()=>game.net&&game.on_.at?.size===2);
  const who=()=>pg.textContent('#sub');await until(pg,()=>/Watching/.test(document.getElementById('sub').textContent));const a=await who();const z=await pg.evaluate(()=>game.p.z);await pg.waitForTimeout(1500);assert((await pg.evaluate(()=>game.p.z))<z-3||(await who())!==a,'the camera follows');await pg.keyboard.press('ArrowRight');await until(pg,x=>document.getElementById('sub').textContent!==x,5000,a);
  await pg.keyboard.press('Escape');await click(pg,'Leave');await until(pg,()=>!game.net);l.forEach(q=>q.close());await pg.close()};
await Promise.all([solo(),watch()]);await b.close();srv.close();assert(!errs.length,errs.join('\n'));console.log('ok');process.exit()})().catch(e=>{console.error(e.message);process.exit(1)});
