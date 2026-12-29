// node test/test_island.js : the shared world in two real browser windows (needs Playwright; no GPU draws). About 45 s
const assert=require('assert'),{chromium}=require('playwright'),{serve}=require('../server');
(async()=>{let srv=await serve({port:0,data:':memory:'});const b=await chromium.launch(),errs=[],url=`http://localhost:${srv.port}/`,ctx=await b.newContext({viewport:{width:640,height:360}});
const open=async q=>{const pg=await ctx.newPage();pg.setDefaultTimeout(20000);pg.on('pageerror',e=>errs.push(e.stack));await pg.addInitScript(()=>{const P=WebGL2RenderingContext.prototype;for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'])P[k]=()=>{}});await pg.goto(url+q);await pg.waitForSelector('#toOnline',{timeout:40000});return pg};
const until=(pg,f,a)=>pg.waitForFunction(f,a),click=(pg,t)=>pg.click(`#online >> text="${t}"`),home=pg=>until(pg,()=>game.net?.mode==='world'&&game.net.T>0&&document.getElementById('menu').hidden&&document.getElementById('load').hidden);
const [A,B]=await Promise.all([open(''),open('?as=2')]);                     // two players in one browser
const solo=await A.evaluate(()=>game.key);await A.click('#toOnline');await A.fill('#onWho','Ada');await A.keyboard.press('Enter');await click(A,'Enter the world');await home(A);
await B.click('#toOnline');await B.fill('#onWho','ADA');await click(B,'Take this name');await B.waitForSelector('#onNote >> text=/already has/');await B.fill('#onWho','Ben');await click(B,'Take this name');await click(B,'Enter the world');await home(B);
const W=[...srv.worlds][0],s=n=>W.seats.find(q=>q.pl.name===n),put=(n,x,y,z)=>W.put(s(n),{x,y,z});assert.equal(W.seats.length,2);
// they see each other, and F waves
put('Ada',0,0,14);put('Ben',2,0,12);await until(A,()=>[...game.on_.at.values()].some(a=>Math.hypot(a.x-2,a.z-12)<.2));await A.waitForTimeout(250);await until(A,()=>/wave to Ben/.test(document.getElementById('prompt').textContent)&&[...game.crew.values()].some(o=>o.mesh.visible));assert(await A.evaluate(()=>getComputedStyle(document.getElementById('time')).display==='none'),'no race clock in the world');
await A.bringToFront();await A.keyboard.press('f');await until(B,()=>/Ada waves/.test(document.getElementById('toast').textContent));await until(B,()=>[...game.on_.at.values()].some(a=>a.act==='wave'));
await A.keyboard.down('Control');await A.keyboard.down('w');await A.waitForTimeout(900);await A.keyboard.up('w');await A.keyboard.up('Control');assert(s('Ada').r.p.z<8,'the server saw her run: '+s('Ada').r.p.z);const fixes=await A.evaluate(()=>game.on_.link.fixes);assert(fixes<=4,'corrections: '+fixes);
// a party, from the menu and with F
await A.keyboard.press('Escape');await A.waitForSelector('#online >> text="On this island"');await click(A,'Invite to party');await until(B,()=>/join Ada's party/.test(document.getElementById('prompt').textContent));await B.bringToFront();await B.keyboard.press('f');await A.waitForSelector('#online >> text="Your party"');await click(A,'Add friend');await A.waitForSelector('#onNote >> text=/Ben is on your friends/');
put('Ben',-70,-2,-20);await A.waitForTimeout(400);await click(A,'Go to them');await until(A,()=>game.p.x<-60);await until(B,()=>document.querySelector('#racers li')?.textContent.includes('Ada'));
// the portal opens the races; the race starts and the way back leads home
put('Ada',0,0,-70);await A.waitForTimeout(300);put('Ada',0,0,-80);await A.waitForSelector('#online >> text=/Your place in the world is kept/');await click(A,'Create private race');await A.waitForSelector('#online .code');
await B.keyboard.press('Escape');await click(B,'Join their race');await A.waitForSelector('#onBody >> text="Ben"');await click(A,'Start');await until(A,()=>game.net?.mode==='race'&&game.net.T>30);assert(await A.evaluate(()=>!game.island&&!document.getElementById('hud').classList.contains('world')));assert.equal(srv.worlds.size,0);
await A.bringToFront();await A.keyboard.press('Escape');await click(A,'Leave');await home(A);assert(await A.evaluate(()=>game.p.z<-60),'back at the portal');
// a reload comes straight back; leaving brings the solo game back
await A.reload();await home(A);await A.keyboard.press('Escape');await click(A,'Leave the world');await until(A,k=>game.key===k&&!game.net&&!document.getElementById('main').hidden,solo);await A.waitForTimeout(700);await A.click('#toSolo');await A.click('#play');await until(A,()=>!game.loading&&document.getElementById('menu').hidden);
await A.evaluate(()=>{for(let i=0;i<240;i++)game.step({wx:0,wz:-1,fx:0,fz:-1,fy:0})});assert(await A.evaluate(()=>game.p.z<-15),'the solo game runs');
await b.close();srv.close();assert(!errs.length,errs.join('\n'));console.log('ok');process.exit()})().catch(e=>{console.error(e.stack);process.exit(1)});
setTimeout(()=>{console.error('Took too long');process.exit(1)},110e3);
