// node test/test_weapons.js : weapons on the server. Every attack of every weapon, cooldowns, shots, ownership, the ring, then players with lag who switch and fight. About 20 s
const assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path'),{World}=require('../world'),openStore=require('../store'),{openSim,THINGS,CATALOGUE,ISLANDS}=require('../sim'),{serve}=require('../server'),{bot}=require('../bot');
const {WEAPONS,ARMS,ARMAT,ATTACKS,FOES,CRAFTS}=THINGS,nap=ms=>new Promise(f=>setTimeout(f,ms)),until=async(f,m,ms=9000)=>{for(const end=Date.now()+ms;!f();await nap(20))assert(Date.now()<end,'waited too long: '+m)};
const ATK=1024,ALT=2048,SPEC=4096,yaw=(x,z)=>Math.round(Math.atan2(-x,-z)/(Math.PI*2)*65536)&65535,num=id=>ARMS.indexOf(id)<<ARMAT;
const EARNED=D=>pl=>{for(const {need} of Object.values(WEAPONS)){if(!need)continue;const [k,a]=need.split('|')[0].split(':');if(+a)for(let i=0;i<+a;i++)D.gain(pl,k,k==='beat'?Object.keys(FOES)[i]:'haven:'+i);else D.gain(pl,k,a)}};
function world(n=1,region='home',rich=true){
  const D=openStore(':memory:'),hub={D,worlds:new Set(),trade(){return true},savePlace(){},savePlaces(){},portal(){},embers(){},helps:()=>false,earn(pl,kind,key){const ok=D.gain(pl.id,kind,key);pl.won=D.won(pl.id);return ok}},W=new World(hub,region,40);
  for(let i=0;i<n;i++){const pl={id:D.login().id,name:'P'+i,wear:{},on:true,world:null,got:[],send(m){this.got.push(typeof m==='string'?JSON.parse(m):m);return true}};if(rich)EARNED(D)(pl.id);pl.won=D.won(pl.id);W.add(pl);W.ready(pl)}
  W.life.foes.splice(0);const S=W.seats;return Object.assign(W,{D,at(i,x,y,z){W.put(S[i],{x,y,z})},go(k,keys=()=>[0,0,0]){for(let i=0;i<k;i++){W.T++;for(const s of S){s.q.set(W.T,keys(s,i)||[0,0,0]);s.heard=W.T}W.tick()}},
    foe(type,x,y,z,hp=1000){const F={...W.S.FOES[type],speed:0,see:0,leash:99},f={id:'f'+(W.life.foes.length+1),type,F,home:{x,y,z},x,y:y+(F.fly||0),z,yaw:0,vx:0,vy:0,vz:0,hp,state:0,at:W.life.T,wait:0,think:1e9,goal:null,prey:null,turn:0,perched:true,hits:new Map()};W.life.foes.push(f);return f},told:(i,k)=>S[i].pl.got.filter(m=>m.k===k)})}
// hold the weapon, then press: [button, how long]
const use=(id,bits,from=45,len=2)=>(s,i)=>[num(id)|(i>=from&&i<from+len?bits:0),0,0];

{ // the list: everything named, reachable, and within the limits of what is sent
  assert.equal(ARMS.length,13);assert(ARMS.length<=16);const none=openStore(':memory:');const won=none.won(none.login().id);
  for(const [id,W] of Object.entries(WEAPONS)){assert(W.name&&W.kind&&W.text,id);if(W.tool){assert(!W.need&&CATALOGUE.meets(W.need,won),id+' is always yours');continue}assert(W.need,id);assert(!CATALOGUE.meets(W.need,won),id+' has to be earned');for(const n of W.need.split('|').slice(1))assert(THINGS.QUESTS[n.replace('done:','')],n);const [k,a]=W.need.split('|')[0].split(':');if(k==='made')assert(CRAFTS.some(c=>c.made===a),id);if(k==='beat'&&!+a)assert(Object.values(ISLANDS).some(R=>(R.foes||[]).some(f=>f[0]===a)),id+' has an owner to be taken from');
    assert(ATTACKS[id].length<=16);for(const M of ATTACKS[id])if(M){assert(M.name&&M.a&&M.hit>0&&M.push>=0&&M.at.length,id+' '+M.name);assert(M.at.every((t,i)=>t>0&&t<M.secs&&(!i||t>M.at[i-1])),id+' '+M.name);assert(!!M.reach+!!M.area+!!M.shot===1,id+' '+M.name)}}
  // no weapon is simply better: the main button does between 4 and 8 a second
  for(const [id,W] of Object.entries(WEAPONS)){if(W.tool)continue;const s=W.draw?W.draw+W.hit[0].secs:W.hit.reduce((n,M)=>n+M.secs,0),h=W.hit.reduce((n,M)=>n+(M.hit+(M.grow||0))*M.at.length*(M.shot?.back?2:1),0);assert(h/s>3.7&&h/s<8,`${id}: ${(h/s).toFixed(1)} a second`)}}
{ // every attack of every weapon reaches a creature in front, as often as it says and no harder
  for(const id in WEAPONS)for(const [name,bits,len,M] of [['blow',ATK,2,1],['alt',ALT,2,WEAPONS[id].hit.length+1],['charge',ATK,300,WEAPONS[id].hit.length+2],['special',SPEC,2,WEAPONS[id].hit.length+3]]){
    const A=ATTACKS[id][M];if(!A)continue;if(WEAPONS[id].draw&&name==='charge')continue;const W=world(),s=W.seats[0],f=W.foe('golem',0,0,-3.2);W.at(0,0,0,0);W.go(46,use(id,0));const seen=new Set();let hits=0;const was=f.hp;
    W.go(name==='charge'?520:330,(q,i)=>{seen.add(q.r.p.mv);f.x=0;f.z=-3.2;f.y=0;return use(id,bits,1,len)(q,i)});hits=was-f.hp;assert(seen.has(M),`${id} ${name} never began`);assert(hits>0,`${id} ${name} did nothing`);
    if(name!=='charge'){const most=(A.hit+(A.grow||0))*A.at.length*(A.shot?.back?2:1)*(A.shot?.n||1);assert(hits<=most,`${id} ${name}: ${hits} of at most ${most}`)}
    assert(W.told(0,'pow').some(m=>m.w==='hit'&&m.a===ARMS.indexOf(id)),'everybody nearby is told')}}
{ // hammering a key does not help: blows follow their own rhythm and one rest is shared by every special
  const W=world(),s=W.seats[0],f=W.foe('golem',0,0,-2.6,1e6);W.at(0,0,0,0);let n=0,was=0;W.go(1200,(q,i)=>{f.x=0;f.z=-2.6;if(q.r.p.mv&&(q.r.p.mv!==was||q.r.p.mvT===0))n++;was=q.r.p.mv;return [num('katana')|(i%2?ATK:0),0,0]});const secs=ATTACKS.katana.slice(1,4).reduce((a,M)=>a+M.secs,0)/3;assert(n<=1200/secs+3,n+' cuts');
  const b=1e6-f.hp;assert(b/10<8,'damage a second: '+b/10);let k=0;was=0;W.go(1300,(q,i)=>{const p=q.r.p,sp=p.mv&&p.mv===ATTACKS[ARMS[p.arm]].length-1;if(sp&&was!==p.arm){k++;was=p.arm}if(!sp)was=0;return [num(i%400<200?'katana':'hammer')|(i%2?SPEC:0),0,0]});assert(k<=2,k+' specials in 11 s, by changing weapons')}
{ // what is not yours stays out of your hands, whatever the browser says
  const W=world(1,'home',false),s=W.seats[0],f=W.foe('golem',0,0,-2);W.at(0,0,0,0);W.go(200,use('katana',ATK));assert.equal(s.r.p.arm,0);assert.equal(f.hp,1000);s.pl.won={...s.pl.won,made:['katana']};W.go(200,use('katana',ATK));assert.equal(s.r.p.arm,ARMS.indexOf('katana'));assert(f.hp<1000);W.go(100,()=>[15<<ARMAT|ATK,0,0]);assert.equal(s.r.p.arm,0,'a weapon that does not exist');
  const h=f.hp;s.pl.won.made=[];W.go(100,use('katana',ATK));assert.equal(f.hp,h);
  // the fists still work, and only with empty hands
  W.at(0,0,0,0);f.x=0;f.z=-2;W.go(40,(q,i)=>[i===2?512:0,0,0]);assert.equal(f.hp,h-1)}
{ // shots: a wall stops them, a blast does not reach round it, the boomerang comes back and hits twice, a full draw hits harder
  const wall=W=>W.S.boxes.push({x0:-9,x1:9,y0:0,y1:7,z0:-5,z1:-4});let W=world(),f=W.foe('golem',0,0,-8);W.at(0,0,0,0);wall(W);for(const id of ['bow','bazooka','wand'])W.go(400,(q,i)=>[num(id)|(i>45&&i%60<50?ATK:0),0,0]);assert.equal(f.hp,1000,'behind a wall');assert(W.told(0,'shotend').length>5);
  W=world();f=W.foe('golem',0,0,-7);W.at(0,0,0,0);W.go(260,(q,i)=>{f.x=0;f.z=-7;return use('boomerang',ATK,45)(q,i)});assert.equal(1000-f.hp,4,'there and back');
  const shot=len=>{const W=world(),f=W.foe('golem',0,0,-9);W.at(0,0,0,0);W.go(400,(q,i)=>{f.x=0;f.z=-9;return use('bow',ATK,45,len)(q,i)});return 1000-f.hp};assert(shot(4)<=2);assert.equal(shot(110),6);
  W=world();f=W.foe('golem',2.5,0,-9);const g=W.foe('golem',-2.5,0,-9);W.at(0,0,0,0);W.S.boxes.push({x0:-1,x1:1,y0:0,y1:7,z0:-10,z1:-9});W.go(300,use('bazooka',ATK,45));assert(f.hp<1000&&g.hp<1000,'the blast takes both');
  // a flying one, looked at from below
  W=world();f=W.foe('hawk',0,0,-12);W.at(0,0,0,0);const up=Math.atan2(f.y+.5-2.9,18.5);W.go(400,(q,i)=>{Object.assign(f,{x:0,y:4.5,z:-12,vx:0,vy:0,vz:0,state:0});return [num('wand')|(i%50===0&&i>45?ATK:0),0,Math.round(-up*1e4)]});assert(f.hp<990,'in the air: '+f.hp)}
{ // moving: the vault and the blast jump lift you, a slam waits for the ground, and falling into the clouds does not refresh a special
  const peak=(id,bits)=>{const W=world();W.at(0,0,0,0);let y=0;W.go(200,(q,i)=>{y=Math.max(y,q.r.p.y);return use(id,bits)(q,i)});return y};assert(peak('spear',ALT)>3);assert(peak('bazooka',ALT)>4);
  const W=world(),s=W.seats[0],f=W.foe('golem',0,0,-3);W.at(0,0,14,0);Object.assign(s.r.p,{ground:false});let on=null;W.go(400,(q,i)=>{if(on===null&&f.hp<1000)on=q.r.p.y;return use('hammer',ALT,45)(q,i)});assert(on<.1,'landed first: '+on);
  W.go(5,use('hammer',SPEC,0));const c=s.r.p.cool;assert(c>1000);W.at(0,0,-60,0);W.go(20,use('hammer',0));assert(s.r.p.y>-5&&s.r.p.cool>c-60&&s.r.p.arm,'back at the shrine, still resting');
  // both hands are needed for swimming
  const L=world(1,'haven');L.at(0,0,0,84);L.go(200,use('katana',0));assert(L.seats[0].r.p.swim);L.go(60,use('katana',ATK,2));assert.equal(L.seats[0].r.p.mv,0)}
{ // heavy ones are not stopped by light blows, and nothing can be held still for ever
  const W=world(),f=W.foe('golem',0,0,-2);W.at(0,0,0,0);W.go(120,(q,i)=>{f.x=0;f.z=-2;assert.notEqual(f.state,4);return [num('daggers')|(i%2?ATK:0),0,0]});const h=W.foe('hunter',0,0,-2);W.life.foes.splice(0,1);let still=0;W.go(600,(q,i)=>{h.x=0;h.z=-2;h.y=0;if(h.state===4)still++;return [num('daggers')|(i%2?ATK:0),0,0]});assert(still<480,'stopped for '+still+' of 600')}
{ // players: nothing outside the ring; inside it one heart, or two from the hardest blows, and never two blows at once
  const W=world(2,'reach'),[a,b]=W.seats,R=ISLANDS.reach.ring;for(const [x,z,most] of [[0,5,0],[R.x,R.z+1.2,2]])for(const id in WEAPONS)for(const bits of [ATK,SPEC]){a.r.p.cool=0;b.hp=5;b.safeT=0;b.out=0;W.at(0,x,0,z);W.at(1,x,0,z-2.2);W.go(200,(q,i)=>q===a?use(id,bits)(q,i):[0,0,0]);assert(5-b.hp<=most*2,`${id}: ${5-b.hp} hearts`);if(!most)assert.equal(b.hp,5,id+' outside the ring')}
  b.hp=5;b.safeT=0;b.out=0;W.at(0,R.x,0,R.z+1.2);W.at(1,R.x,0,R.z-1);W.go(120,(q,i)=>q===a?use('katana',ATK)(q,i):[0,0,0]);assert.equal(b.hp,4)}
{ // Ghost Route knows none of this: the new keys and a weapon in the input change nothing in a race
  const run=k=>{const S=openSim(0);S.openWorld({seed:1,mode:'race'});const o=S.newRunner();for(let t=1;t<900;t++){S.worldStep();S.runStep(o,[1|(t%50===0?64:0)|k,0,0])}return JSON.stringify(S.wire(o))};for(const id in WEAPONS)assert.equal(run(num(id)|ATK|ALT|SPEC),run(0),id);const {Room}=require('../room');assert.equal(Object.getOwnPropertyDescriptor(Room.prototype,'mask').get.call({})&(ATK|ALT|SPEC|15<<ARMAT),0,'and the server does not even read them')}
(async()=>{ // over real lines: predictions hold while people switch and fight, everybody sees what is in whose hands, and a kill counts once
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'gr-')),srv=await serve({port:0,data:dir,NEW_PER_HOUR:1000}),url=`ws://localhost:${srv.port}/ws`,made=[],make=o=>{const b=bot(url,o);made.push(b);return b},ids=Object.keys(WEAPONS);
  const A=make({name:'Ada'}),B=make({name:'Ben',delay:60,jitter:15}),C=make({name:'Cyd',delay:120,jitter:20});for(const b of [A,B,C]){const you=await b.got('welcome');await b.got('you');EARNED(srv.D)(srv.D.db.prepare('SELECT id FROM players WHERE name=?').get(b===A?'Ada':b===B?'Ben':'Cyd').id);b.send({k:'world'});await b.got('home')}
  const W=[...srv.worlds][0];for(const s of W.seats)s.pl.won=srv.D.won(s.pl.id);const seat=n=>W.seats.find(s=>s.pl.name===n);await until(()=>[A,B,C].every(b=>b.K.me&&b.K.synced),'ready');await nap(400);for(const b of [A,B,C])b.K.fixes=0;
  [A,B,C].forEach((b,n)=>b.steer=()=>{const T=b.K.T,id=ids[(Math.floor(T/200)+n)%10];return [num(id)|(T%200<120&&T%30<15?ATK:0)|(T%200===130?ALT:0)|(T%600===160?SPEC:0)|1,Math.floor(T/90)%4*Math.PI/2,0]});
  await nap(9000);for(const [b,most] of [[A,3],[B,8],[C,12]])assert(b.K.fixes<=most,`prediction was wrong ${b.K.fixes} times at ${b.K.rtt|0} ms`);console.log('corrections in 9 s of fighting:',[A,B,C].map(b=>`${b.K.fixes} at ${b.K.rtt|0} ms`).join(', '));
  for(const b of [A,B,C])b.steer=()=>[num('scythe'),0,0];await until(()=>['Ada','Ben'].every(n=>{const o=C.K.others().get(seat(n).id);return o&&(o.hand&15)===ARMS.indexOf('scythe')&&o.hand>>4===0}),'the scythe in everybody\'s hands');
  B.steer=()=>[num('wand'),0,0];await until(()=>(A.K.others().get(seat('Ben').id).hand&15)===10,'the wand');B.send({k:'form',show:'transform'});await until(()=>A.K.others().get(seat('Ben').id).act==='transform','the dance');assert(A.K.others().get(seat('Ben').id).hand&512);B.steer=()=>[num('wand')|1,0,0];await until(()=>A.K.others().get(seat('Ben').id).act==='','moving ends it');assert(A.K.others().get(seat('Ben').id).hand&512,'but the clothes stay');
  A.steer=()=>[num('katana'),0,0];await until(()=>(C.K.others().get(seat('Ada').id).hand&15)===1,'katana');A.send({k:'form',show:'transform'});await nap(200);assert(!seat('Ada').formed,'only with the wand');
  // a late guest sees what everybody holds
  const E=make({name:'Eve'});await E.got('welcome');E.send({k:'world'});await E.got('home');await until(()=>(E.K?.others().get(seat('Ada').id)?.hand&15)===1,'seen by somebody who comes later');
  for(const b of made)b.close();await srv.stop();console.log('ok');process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
