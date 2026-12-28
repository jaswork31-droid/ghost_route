// node test/test_cloud.js : one player on every device. Passwords, signing in and out, guessing, what an old database becomes, and the same in two real browsers (needs Playwright; no GPU draws). About 25 s. `rules` as an argument leaves the browsers out
const assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path'),{DatabaseSync}=require('node:sqlite'),openStore=require('../store'),{serve}=require('../server'),{bot}=require('../bot'),{Doors}=require('../doors');
const nap=ms=>new Promise(f=>setTimeout(f,ms)),until=async(f,m,ms=9000)=>{for(const end=Date.now()+ms;!f();await nap(20))assert(Date.now()<end,'waited too long: '+m)}, PASS='seven red kites', all=[];
const make=(srv,o={})=>{const b=bot(`ws://localhost:${srv.port}/ws`,o);all.push(b);return b}, ask=async(b,k,m)=>{const n=b.log.length;b.send(m);await until(()=>b.log.slice(n).some(q=>q.k==='cloud'||q.k==='signed'),k);return b.log.slice(n).find(q=>q.k==='cloud'||q.k==='signed')};

async function rules(){
  const d=new Doors();for(const [p,n] of [['short'],['aaaaaaaaaa'],['password1'],['12345678'],['x'.repeat(101)],['Ada Lovelace','ada lovelace'],[5]])assert(d.weak(p,n),String(p).slice(0,20));assert.equal(d.weak(PASS,'Ada'),null);
  const [salt,pass]=await d.lock(PASS);assert(!pass.includes(PASS)&&await d.open(PASS,{salt,pass})&&!await d.open(PASS+'x',{salt,pass})&&!await d.open(PASS,null));
  const l=await Promise.allSettled([...Array(40)].map(()=>d.hash('a','b')));assert.equal(l.filter(r=>r.status==='rejected').length,13,'a crowd is turned away, not queued for ever');assert.equal(d.busy,0);
  assert(d.may([['a',2]])&&d.may([['a',2]])&&!d.may([['a',2]]));d.fine([['a',2]]);assert(d.may([['a',2]]));

  // a database from before passwords keeps its players, and their browsers still open them
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'gr-')),f=path.join(dir,'ghost-route.db');let D=openStore(f);const old=D.login();D.claim(old.id,'Oldie');D.trade(old.id,{},{wood:7});D.db.exec('DROP TABLE logins;DROP TABLE keys;DROP TABLE meta;DROP TABLE digs;PRAGMA user_version=4');D.db.close();D=openStore(f);assert.equal(D.login(old.secret).name,'Oldie');assert.equal(D.bag(old.id).wood,7);assert(!D.cloud(old.id));D.db.close();

  let srv=await serve({port:0,data:dir});const A=make(srv,{name:'Ada'});await A.got('welcome');const id=A.log.find(m=>m.k==='you').id;assert.equal(A.log.find(m=>m.k==='you').cloud,false);
  // something to save: a bag, and a place in the endless land
  srv.D.trade(id,{},{wood:12,crystal:3});A.send({k:'world'});await A.got('home');const pl=srv.online.get(id),W=pl.world;await until(()=>W.seat(pl)?.here,'Ada is there');const h=W.S.ISLANDS;srv.D.gain(id,'finds','wilds:tree');
  assert.match((await ask(A,'out',{k:'signout'})).why,/password first/);assert.match((await ask(A,'weak',{k:'password',pass:'abc'})).why,/8 characters/);assert.equal((await ask(A,'set',{k:'password',pass:PASS})).ok,true);await A.got('you',m=>m.cloud===true);
  await until(()=>W.seat(pl).r.p.ground,'on the ground');W.put(W.seat(pl),{x:6,y:W.S.groundAt(6,8,40),z:8,yaw:1});await until(()=>Math.abs(W.seat(pl).safe.x-6)<.5,'a place to keep');const at={...W.seat(pl).safe};
  // the wrong password, a name nobody has, and rubbish all sound the same or are refused; nothing about the password is ever in the file
  const B=make(srv,{name:''});await B.got('welcome');const w1=await ask(B,'wrong',{k:'signin',name:'Ada',pass:'seven red kitez'}),w2=await ask(B,'nobody',{k:'signin',name:'Nobody',pass:PASS});assert.equal(w1.why,w2.why);for(const m of [{},{name:5,pass:PASS},{name:'Ada',pass:{}},{name:'Ada',pass:'x'.repeat(500)}])assert((await ask(B,'rubbish',{k:'signin',...m})).why);
  A.close();await until(()=>!srv.online.has(id),'gone');const s=await ask(B,'right',{k:'signin',name:' ada ',pass:PASS});assert.equal(s.k,'signed');assert.equal(s.name,'Ada');assert(/^[0-9a-f]{64}$/.test(s.key)&&s.key!==A.key);B.close();
  const file=Buffer.concat(['','-wal'].map(e=>f+e).filter(fs.existsSync).map(p=>fs.readFileSync(p))).toString('latin1');assert(!file.includes(PASS)&&!file.includes(s.key)&&!file.includes(A.key));

  // the other device: the same player, bag, finds and place; and both devices go on working
  const C=make(srv,{name:'Whoever',key:s.key});await C.got('welcome');const you=C.log.find(m=>m.k==='you');assert.deepEqual([you.id,you.name,you.cloud],[id,'Ada',true]);const won=C.log.find(m=>m.k==='won').won;assert.deepEqual([won.bag,won.finds],[{wood:12,crystal:3},['wilds:tree']]);
  C.send({k:'world'});await C.got('home');const q=[...srv.worlds].map(w=>w.seats.find(s=>s.pl.id===id)).find(Boolean).r.p;assert(Math.hypot(q.x-at.x,q.z-at.z)<1,`stands at ${q.x},${q.z} and not ${at.x},${at.z}`);C.close();await until(()=>!srv.online.has(id),'gone');
  const A2=make(srv,{key:A.key});await A2.got('welcome');assert.equal(A2.log.find(m=>m.k==='you').id,id);
  // a new password shuts out the other devices, not this one
  assert((await ask(A2,'new',{k:'password',pass:'eight blue whales'})).ok);assert(!srv.D.known(s.key)&&srv.D.known(A.key));
  // guessing: eight tries for a visitor, thirty for a name however many visitors there are; the name's own devices are not shut out
  const G=make(srv);await G.got('welcome');let last;for(let i=0;i<9;i++)last=await ask(G,'guess',{k:'signin',name:'Ada',pass:'guess number '+i});assert.match(last.why,/Too many/);assert.match((await ask(G,'right but late',{k:'signin',name:'Ada',pass:'eight blue whales'})).why,/Too many/);
  for(let n=0,stop=false;n<5&&!stop;n++){const g=make(srv);await g.got('welcome');for(let i=0;i<8&&!stop;i++)stop=/Too many/.test((await ask(g,'guess',{k:'signin',name:'Ada',pass:'again '+n+i})).why);if(n===4)assert(stop,'the name is guarded')}
  // signing out ends this device's key. A restart of the server changes nothing for the rest
  const o=await ask(A2,'out',{k:'signout'});assert.deepEqual([o.k,o.key],['signed','']);assert(!srv.D.known(A.key));all.splice(0).forEach(b=>b.close());await srv.stop();
  srv=await serve({port:0,data:dir});const E=make(srv);await E.got('welcome');const e=await ask(E,'after',{k:'signin',name:'Ada',pass:'eight blue whales'});assert.equal(e.k,'signed');assert.equal(srv.D.bag(id).wood,12);assert(!Number.isNaN(Date.parse((await (await fetch(`http://localhost:${srv.port}/status`)).json()).saved_since)));
  // a pause given by the owner also holds on a new device
  srv.D.ban(id,Date.now()+1e6);const F=make(srv,{key:e.key});await new Promise((ok,no)=>{F.ws.on('close',c=>c===4005?ok():no(Error('closed with '+c)));setTimeout(()=>no(Error('a banned player got in')),5e3)});all.splice(0).forEach(b=>b.close());await srv.stop()}

async function pages(){
  const {chromium}=require('playwright'),SHOTS=process.env.SHOTS,srv=await serve({port:0,data:':memory:'}),b=await chromium.launch(),errs=[],url=`http://localhost:${srv.port}/`;
  const device=async()=>{const pg=await (await b.newContext({viewport:{width:760,height:640}})).newPage();pg.setDefaultTimeout(30000);pg.on('pageerror',e=>errs.push(e.stack));await pg.addInitScript(()=>{const P=WebGL2RenderingContext.prototype;for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'])P[k]=()=>{}});await pg.goto(url);await pg.waitForSelector('#toSolo:not([disabled])');await pg.click('#toOnline');return pg};
  const [one,two]=await Promise.all([device(),device()]),note=(pg,r)=>pg.waitForFunction(r=>RegExp(r).test(document.getElementById('onNote').textContent),r),ready=pg=>pg.waitForFunction(()=>game.net?.mode==='world'&&game.net.T>0&&document.getElementById('load').hidden);
  await one.fill('#onWho','Ada');await one.keyboard.press('Enter');await one.waitForSelector('#newPass');await one.fill('#newPass','abc');await one.keyboard.press('Enter');await note(one,'8 characters');assert.equal(await one.inputValue('#newPass'),'abc','what you typed is still there');
  await one.fill('#newPass',PASS);await one.click('text="Turn on cloud save"');await note(one,'Cloud save is on');assert.equal(await one.inputValue('#newPass'),'');if(SHOTS)await one.screenshot({path:SHOTS+'/cloud_on.png'});
  const id=[...srv.online.values()].find(p=>p.name==='Ada').id;srv.D.trade(id,{},{wood:5});
  // the second device: a wrong password, then the right one, and the game goes on where Ada is
  await two.waitForSelector('#inName');if(SHOTS)await two.screenshot({path:SHOTS+'/sign_in.png'});await two.fill('#inName','Ada');await two.fill('#inPass','wrong password');await two.keyboard.press('Enter');await note(two,'do not go together');assert.equal(await two.inputValue('#inName'),'Ada');
  await two.fill('#inPass',PASS);await Promise.all([two.waitForNavigation(),two.click('#onBody >> text="Sign in"')]);await ready(two);assert.equal(srv.online.get(id).name,'Ada');assert.equal(await two.evaluate(()=>localStorage.getItem('ghost-route-name')),'Ada');assert(!await two.evaluate(p=>JSON.stringify({...localStorage}).includes(p),PASS),'the password is not kept');
  await one.waitForFunction(()=>/another window/.test(document.getElementById('onNote').textContent));
  // and out again: this browser is a stranger once more
  await two.keyboard.press('Escape');await two.click('text="Multiplayer"').catch(()=>{});await two.evaluate(()=>document.getElementById('online').hidden&&document.getElementById('toOnline').click());await Promise.all([two.waitForNavigation(),two.click('text="Sign out here"')]);await two.waitForSelector('#toSolo:not([disabled])');await two.click('#toOnline');await two.waitForSelector('#inName');
  // somebody with a name and no password is warned before they lose it
  await two.fill('#onWho','Bea');await two.keyboard.press('Enter');await two.click('text="Sign in as somebody else"');await two.fill('#inName','Ada');await two.fill('#inPass',PASS);await two.click('#onBody >> text="Sign in"');await two.waitForSelector('text="Lose Bea and sign in"');
  assert.deepEqual(errs,[]);await b.close();await srv.stop()}
(async()=>{await Promise.all([rules(),process.argv[2]!=='rules'&&pages()]);console.log('cloud: all good');process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
