// node test/test_players.js : what players own and say. Unlocks only the server can give, saves, backups, migrations, chat, blocking, reports, moderation. About 20 s
const assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path'),{DatabaseSync}=require('node:sqlite');
const openStore=require('../store'),{owned,cleanWear,cleanSave,mayEmote,plainText,STAGES}=require('../progress'),{Chat,filter}=require('../chat'),{Room}=require('../room'),{serve}=require('../server'),{bot}=require('../bot'),{run:moderate}=require('../moderate'),{CATALOGUE,COURSES}=require('../sim');
const nap=ms=>new Promise(f=>setTimeout(f,ms)),dir=()=>fs.mkdtempSync(path.join(os.tmpdir(),'gr-'));
const until=async(f,m,ms=9000)=>{for(const end=Date.now()+ms;!f();await nap(20))assert(Date.now()<end,'waited too long: '+m)};
const none={levels:[],records:0,wins:0,golds:0,sky:{},areas:[],secrets:[],chal:[],regions:{},lights:[],chests:[],finds:[],embers:0};

function clothes(){
  assert.deepEqual(owned(cleanWear({head:'wizard',neck:'short',body:'tunic',bogus:'x'}),none),{body:'tunic'});assert.deepEqual(owned({head:'wizard'},{...none,regions:{rooftops:9}}),{head:'wizard'});
  assert(mayEmote('wave',none)&&!mayEmote('sit',none)&&!mayEmote('__proto__',none)&&!mayEmote('constructor',none)&&!mayEmote(5,none));
  const full={levels:Array(12),records:99,wins:99,golds:99,sky:Object.fromEntries(COURSES.map((c,i)=>[i,2**c.stars.length-1])),areas:[1,2,3],secrets:[1,2,3],chal:['plat','air','deck','beat','clean'],regions:Object.fromEntries(['market','traffic','crossing','alley','rooftops','works'].map(k=>[k,9])),lights:Array(99),chests:Array(9),finds:Array(9),embers:999};
  for(const [s,q] of Object.entries(CATALOGUE.SLOTS))for(const id in q[2])assert(CATALOGUE.meets(CATALOGUE.needOf(s,id),full),`${s}:${id} can be earned online`);for(const k of Object.keys(full.regions))assert(STAGES.some(c=>c.chunks.some(q=>q.type===k)),k+' is on a course');
  // whatever a browser sends, everybody has a red or orange item: only known colours exist and the soles carry it when nothing else can
  assert.deepEqual(Object.keys(CATALOGUE.SLOTS.sig[2]),['coral','gold']);assert.deepEqual(cleanWear({sig:'#000',sigOn:'nowhere'}),{});
  assert.equal(cleanSave({at:9,fits:[1,2,3]}),null);assert.equal(cleanSave({at:0,fits:[1]}),null);const s=cleanSave({at:1,fits:[null,{name:'  <b>\u202EHi</b> '.repeat(9),wear:{head:'cat',x:1}},{name:5}],prefs:{fov:90,'a b':1,evil:'x',n:NaN}});
  assert.deepEqual(s.fits.map(f=>f.wear),[{},{head:'cat'},{}]);assert(s.fits[1].name.length<=20&&!/\p{C}/u.test(s.fits[1].name));assert.equal(s.fits[2].name,'Outfit 3');assert.deepEqual(s.prefs,{fov:90})}

function talk(){
  for(const t of ['I have a cat','assassin class analysis','the Dickens book, page 10','Zoë 雪だるま','a b c d'])assert.deepEqual(filter(t),[t,false],t);for(const t of ['what the FUCK','f u c k you','f.u.c.k','sh1t','ｆｕｃｋ'])assert(filter(t)[1]&&!/fuck|sh1t/i.test(filter(t)[0]),t);
  assert.equal(filter('see www.x.io/a and http://y.z')[0],'see [link] and [link]');assert.equal(filter('a\u0000b\u202Ec\n\nd')[0],'a b c d');assert(filter('é\u0301\u0301\u0301\u0301\u0301\u0301')[0].length<5,'no towers of accents');assert.equal([...filter('雪'.repeat(500))[0]].length,140);assert.equal(filter({})[0],'');
  const C=new Chat(),a={id:1};let t=1e6;assert.equal(C.take(a,'one',t).text,'one');assert.match(C.take(a,'one',t).why,/just said/);for(const w of ['two','three'])assert(C.take(a,w,t).text);const l=[...Array(5)].map((_,i)=>C.take(a,'x'+i,t));assert.match(l[0].why,/Slow/);assert(l[4].hush>t,'flooding ends in a pause');a.muted=l[4].hush;assert.match(C.take(a,'later',t+6e4).why,/another 4 min/);assert(C.take(a,'back',l[4].hush+1).text);
  const b={id:2};let h;for(let i=0;i<5;i++)h=C.take(b,'shit '+i,t+=5e3);assert(h.hush,'so does swearing');assert.deepEqual(C.said(1,2),['three','back'])}

function feats(){                                     // done in a race the server runs, by the same rules as at home
  const got=[],hub={rooms:new Set(),pb:()=>null,caps:()=>0,earn:(pl,k,id)=>got.push(k+':'+id),saveRun:()=>({}),settle(){}},pl={id:1,name:'P',wear:{},on:true,won:none,send(){}},R=new Room(hub,{mode:'ghost',course:0,solo:true});R.add(pl);R.load();R.ready(pl);R.T=0;const p=R.seats[0].r.p,go=n=>{for(let i=0;i<n;i++){R.T++;R.tick()}},put=(x,y,z)=>Object.assign(p,{x,y,z,ox:x,oy:y,oz:z,vx:0,vy:0,vz:0,ground:false});
  go(12);assert.deepEqual(got,[]);const [x,y,z]=COURSES[0].stars[3];put(x,y-1,z);go(1);assert(got.includes('stars:0:3'),got.join());pl.won={...none,sky:{0:8}};got.length=0;put(x,y-1,z);go(1);assert(!got.some(k=>k.startsWith('stars')),'found already');
  put(0,.02,31);go(2);assert(got.includes('areas:back'));const d=COURSES[0].geo.boxes.find(b=>b.kind==='high');put((d.x0+d.x1)/2,d.y1+.05,(d.z0+d.z1)/2);go(40);assert(got.includes('chal:deck')&&got.includes('areas:deck'))}

async function files(){
  const f=path.join(dir(),'g.db');let D=openStore(f);const a=D.login(),b=D.login();
  assert(D.gain(a.id,'stars','0:3'));assert(!D.gain(a.id,'stars','0:3'),'once');assert.deepEqual(D.won(a.id).sky,{0:8});
  // a save that breaks off halfway leaves nothing behind
  assert.throws(()=>D.all(()=>{D.gain(a.id,'levels','1');D.all(()=>D.more(a.id,'records',''));throw Error('power cut')}),/power cut/);assert.deepEqual([D.won(a.id).levels,D.won(a.id).records],[[],0]);D.keep(a.id,cleanSave({at:2,fits:[{},{},{name:'Night',wear:{main:'plum'}}],prefs:{fov:80}}));
  D.befriend(a.id,b.id);assert(!D.mutual(a.id,b.id));D.befriend(b.id,a.id);assert(D.mutual(a.id,b.id)&&D.friends(a.id)[0].mutual);D.block(a.id,b.id);assert(!D.linked(a.id).length&&D.apart(b.id,a.id));
  // backups: one a day, seven kept; a damaged file is put aside and the newest good one takes its place
  for(let d=1;d<=9;d++)await D.backup(new Date(Date.UTC(2026,0,d)));assert.equal(await D.backup(new Date(Date.UTC(2026,0,9))),null);assert.equal(openStore.backups(f).length,7);D.gain(a.id,'levels','5');D.db.close();
  fs.writeFileSync(openStore.backups(f)[0],'not a database');openStore.rescue(f);fs.writeFileSync(f,Buffer.concat([fs.readFileSync(f).subarray(0,4096),Buffer.alloc(20000,7)]));const said=[];openStore.rescue(f,(e,o)=>said.push(e,o.from));assert.deepEqual(said,['database_restored','2026-01-08.db']);
  D=openStore(f);assert.equal(D.login(a.secret).id,a.id);assert.deepEqual(D.kept(a.id).fits[2],{name:'Night',wear:{main:'plum'}});assert(fs.readdirSync(path.dirname(f)).some(n=>n.includes('.damaged-')),'nothing is thrown away');D.db.exec('PRAGMA user_version=99');D.db.close();assert.throws(()=>openStore(f),/newer version/);
  const lone=path.join(dir(),'g.db');fs.writeFileSync(lone,'junk'.repeat(5000));assert.throws(()=>openStore.rescue(lone),/no good backup/);
  // races from before this version count
  const old=path.join(dir(),'o.db'),o=new DatabaseSync(old);o.exec("CREATE TABLE players(id INTEGER PRIMARY KEY,code TEXT UNIQUE,key TEXT UNIQUE,name TEXT,wear TEXT,rating REAL DEFAULT 1000);INSERT INTO players(code,key,name) VALUES('AAAAAA','a','Sam');CREATE TABLE runs(id INTEGER PRIMARY KEY,player INTEGER,course INTEGER,t REAL,help INTEGER,at INTEGER,wear TEXT,rec TEXT);INSERT INTO runs(player,course,t,at) VALUES(1,0,50,1),(1,0,55,2),(1,0,47,3),(1,2,60,4),(1,77,1,5)");o.close();
  D=openStore(old);const w=D.won(1);assert.deepEqual([w.levels,w.records,w.chal,w.regions.works],[['0','2'],1,['beat'],4]);D.db.close();assert(fs.readdirSync(path.dirname(old)).some(n=>n.includes('.before-v')),'a copy from before the change')}

async function live(){
  const data=dir(),file=path.join(data,'ghost-route.db');let srv=await serve({port:0,data,NEW_PER_HOUR:1000});const made=[],make=o=>{const b=bot(`ws://localhost:${srv.port}/ws`,o);made.push(b);return b},id=b=>b.log.find(m=>m.k==='you').id;
  const [A,B,C]=['Ada','Ben','Cyd'].map(name=>make({name}));for(const b of [A,B,C]){await b.got('welcome');b.send({k:'world'});await b.got('home')}const W=[...srv.worlds][0],s=n=>W.seats.find(q=>q.pl.name===n),put=(n,x,y,z)=>W.put(s(n),{x,y,z});put('Ada',0,0,10);put('Ben',5,0,10);put('Cyd',-72,-2,-20);await nap(150);
  const heard=(b,t)=>b.log.some(m=>m.k==='said'&&m.text===t),worn=(b,n)=>[...b.names.values()].find(q=>q.name===n)?.wear;
  // claimed unlocks: a browser may wish for anything, others see only what was earned, and it appears once it has been
  const fits=[{name:'One',wear:{head:'wizard',main:'plum'}},{},{}];A.send({k:'save',n:7,at:0,fits,prefs:{fov:95},won:{regions:{rooftops:9}}});await A.got('kept',m=>m.n===7);await until(()=>worn(B,'Ada').main==='plum','the colour');assert.equal(worn(B,'Ada').head,undefined,'not earned');
  A.send({k:'won',won:{records:99}});A.send({k:'earn',kind:'chal',key:'air'});A.send({k:'emote',id:'dance'});A.send({k:'emote',id:'sit'});await nap(200);assert.equal(s('Ada').act,'');assert.deepEqual(srv.D.won(id(A)),none);
  const pl=s('Ada').pl;srv.D.more(pl.id,'regions','rooftops');const R=new Room({rooms:srv.rooms},{mode:'race',course:0});assert(R);A.send({k:'ghostrace',course:7,route:'cut'});await A.got('race');const room=[...srv.rooms][0];Object.assign(room.seats[0].r.p,{x:0,y:0,z:4-room.S.finish});A.steer=()=>[1,0,0];await A.got('results',()=>true,15e3);A.steer=null;const won=A.log.findLast(m=>m.k==='won').won;assert(won.levels.includes('7')&&won.regions.rooftops>=2,'a finish the server saw');const n0=won.regions.rooftops;
  A.log=A.log.filter(m=>m.k!=='home');A.send({k:'leave'});A.send({k:'world'});await A.got('home');await until(()=>worn(B,'Ada')?.head==='wizard','the hat is earned now');put('Ada',0,0,10);
  // sitting is for everybody by the fire
  put('Cyd',18,0,-12+2);await nap(100);C.send({k:'emote',id:'sit'});await until(()=>s('Cyd').act==='sit','sitting by the fire');put('Cyd',-72,-2,-20);await nap(100);
  // chat: near, party, filtered, and never to somebody who has blocked you
  A.send({k:'say',text:'hello <b>you</b>'});await B.got('said',m=>m.text==='hello <b>you</b>');await nap(80);assert(!heard(C,'hello <b>you</b>'),'too far away');assert(heard(A,'hello <b>you</b>'));A.send({k:'say',text:'x',to:'party'});await A.got('no',m=>/party/.test(m.why));
  A.send({k:'friend',code:C.log.find(m=>m.k==='you').code});await C.got('befriended',m=>!m.both);A.send({k:'goto',pid:id(C)});await A.got('no',m=>/friends who have added you/.test(m.why));C.send({k:'friend',code:A.log.find(m=>m.k==='you').code});await A.got('befriended',m=>m.both);A.send({k:'goto',pid:id(C)});await until(()=>s('Ada').r.p.x<-60,'a visit to a friend');
  A.send({k:'invite',pid:id(C)});await C.got('invited');C.send({k:'accept',pid:id(A)});await A.got('party',m=>m.list.length===2);put('Ada',0,0,10);await nap(80);A.send({k:'say',text:'over here',to:'party'});await C.got('said',m=>m.text==='over here'&&m.to==='party');assert(!heard(B,'over here'));
  B.send({k:'block',pid:id(A)});await B.got('blocked',m=>m.list.length===1);A.send({k:'say',text:'can you hear me'});await A.got('said',m=>m.text==='can you hear me');await nap(80);assert(!heard(B,'can you hear me'));A.log=A.log.filter(m=>m.k!=='no');A.send({k:'invite',pid:id(B)});await A.got('no',m=>/blocked/.test(m.why));A.send({k:'friend',code:B.log.find(m=>m.k==='you').code});await A.got('no',m=>/blocked/.test(m.why));A.send({k:'greet',pid:id(B)});await nap(100);assert(!B.log.some(m=>m.k==='greeted'));
  // reports reach the owner, whose decisions take hold at once
  B.send({k:'report',pid:id(A),why:'chat'});await B.got('ok',m=>/report was sent/.test(m.text));const out=[],mod=(...a)=>moderate(a,file,l=>out.push(l)),code=A.log.find(m=>m.k==='you').code;assert.equal(await mod('reports'),0);assert(out[0].includes('Ada')&&out[0].includes('can you hear me')&&out[0].includes(code));
  assert.equal(await mod('mute',code,'5'),0);await until(()=>pl.muted>Date.now()||s('Ada').pl.muted>Date.now(),'the pause');A.send({k:'say',text:'quiet?'});await A.got('hushed',m=>/another 5 min/.test(m.why));await mod('rename',code);await until(()=>[...B.names.values()].some(q=>q.name==='Runner #'+code),'the name is gone');
  const gone=new Promise(f=>A.ws.on('close',f));await mod('ban',code,'2');assert.equal(await gone,4005);const A2=make({key:A.key});assert.equal(await new Promise(f=>A2.ws.on('close',f)),4005);await mod('ban',code,'0');assert.equal(await mod('ban',code),1);assert.equal(await mod('ban','NOBODY','1'),1);assert.equal(await mod('settle','1'),0);assert.equal(await mod('nonsense'),1);
  // everybody in a race hears each other, however far apart, and the world does not
  B.send({k:'create',mode:'race',course:0});const rc=(await B.got('room')).code;C.send({k:'join',code:rc});await B.got('room',m=>m.players.length===2);B.send({k:'start'});await Promise.all([B.got('race'),C.got('race')]);B.send({k:'say',text:'good luck'});await C.got('said',m=>m.text==='good luck');for(const b of [B,C]){b.log=b.log.filter(m=>m.k!=='home');b.send({k:'leave'})}
  // everything is still there after a restart, in a save that was on its way when the server stopped too
  B.send({k:'save',n:1,at:1,fits:[{},{name:'Late',wear:{main:'sage',body:'tunic'}},{}],prefs:{}});await nap(60);await srv.stop();srv=await serve({port:0,data,NEW_PER_HOUR:1000});const A3=make({key:A.key}),B3=make({key:B.key}),sv=await A3.got('saves');assert.deepEqual(sv.saves.fits[0],fits[0]);assert.equal(sv.saves.prefs.fov,95);assert.equal((await A3.got('won')).won.regions.rooftops,n0,'nothing is given twice');assert.equal((await B3.got('saves')).saves.fits[1].name,'Late');B3.send({k:'blocked'});await B3.got('blocked',m=>m.list.length===1);
  for(const b of made)b.close();srv.close()}
(async()=>{clothes();talk();feats();await files();console.log('rules and files ok');await live();console.log('ok');process.exit()})().catch(e=>{console.error(e.stack);process.exit(1)});
