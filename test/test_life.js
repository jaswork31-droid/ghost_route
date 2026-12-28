// node test/test_life.js : the rules of the islands, on the server's own copy: swimming, punching, hearts, creatures, loot, chests, bells, lights, events, the ring. About 5 s
const assert=require('assert'),{World}=require('../world'),{openSim,ISLANDS}=require('../sim'),openStore=require('../store'),K={f:1,jump:16,slide:32,jumpP:64,dashP:128,punch:512};
const near=(a,b,e,m)=>assert(Math.abs(a-b)<=e,`${m}: ${a} against ${b}`),yaw=(x,z)=>Math.round(Math.atan2(-x,-z)/(Math.PI*2)*65536)&65535;
function island(n=1,region='haven'){                  // a world of its own with a real, empty database
  const D=openStore(':memory:'),ports=[],hub={D,worlds:new Set(),trade(pl,...a){const ok=D.trade(pl.id,...a);pl.won=D.won(pl.id);return ok},savePlace(){},savePlaces(){},portal:(pl,to)=>ports.push(to),embers(pl,k){D.more(pl.id,'embers','',k);pl.won=D.won(pl.id)},
    earn(pl,kind,key,embers){const was=pl.won[kind].includes(key);if(was||!D.gain(pl.id,kind,key))return false;if(embers)D.more(pl.id,'embers','',embers);pl.won=D.won(pl.id);return true}},W=new World(hub,region,40);
  for(let i=0;i<n;i++){const pl={id:D.login().id,name:'P'+i,wear:{},on:true,world:null,got:[],send(m){this.got.push(typeof m==='string'?JSON.parse(m):m);return true}};pl.won=D.won(pl.id);W.add(pl);W.ready(pl)}
  const S=W.seats;return Object.assign(W,{D,ports,go(k,keys=()=>[0,0,0]){for(let i=0;i<k;i++){W.T++;for(const s of W.seats){s.q.set(W.T,keys(s,W.T,i)||[0,0,0]);s.heard=W.T}W.tick()}},at(i,x,y,z){W.put(S[i],{x,y,z})},
    told:(i,k)=>S[i].pl.got.filter(m=>m.k===k),foe:t=>W.life.foes.find(f=>f.F===W.S.FOES[t]),alone(f){W.life.foes.splice(0,1e9,...(f?[f]:[]))}})}
const punch=(dx,dz)=>(s,t,i)=>[i===2?K.punch:0,yaw(dx,dz),0];

{ // water: you float, Space at the surface takes you out, E goes down to the chest, and nobody runs on the lake
  const W=island();W.alone();W.at(0,0,2,84);W.go(400);const p=W.seats[0].r.p;assert(p.swim,'in the water');near(p.y,-1.6,.5,'floating at the surface');W.go(120,()=>[K.f,yaw(1,0),0]);assert(Math.hypot(p.vx,p.vz)<9,'slower than running');
  W.at(0,0,-1.5,84);W.go(150,()=>[K.slide,0,0]);assert(p.y<-5,'down: '+p.y);assert(W.seats[0].pl.won.lights.includes('haven:9'),'the light on the bottom');W.go(200);near(p.y,-1.6,.5,'back up');
  W.at(0,11.5,-1.5,84);W.go(90,(s,t,i)=>[K.f|K.jump|(i===3?K.jumpP:0),yaw(1,0),0]);assert(p.ground&&p.y===0&&!p.swim,'out onto the bank: '+[p.x,p.y]);
  W.at(0,8,-4.5,93);W.go(300,()=>[K.slide,0,0]);assert.deepEqual(W.told(0,'found').map(m=>m.name),['The Drowned Nook']);W.use(W.seats[0].pl,'chest',2);assert.equal(W.told(0,'opened').length,1);assert.equal(W.seats[0].pl.won.embers,10);W.use(W.seats[0].pl,'chest',2);W.use(W.seats[0].pl,'chest',0);assert.equal(W.seats[0].pl.won.embers,10,'once each, and only from close by');}
{ // a punch: a cooldown however fast you press, twice as hard at a run, and it must be close and in front of you
  const W=island(),f=W.foe('burr');W.alone(f);Object.assign(f,{x:60,z:84,home:{x:60,y:1,z:84}});const hold=()=>Object.assign(f,{x:60,y:1,z:84,vx:0,vz:0,state:0,think:1e9,prey:null,at:W.life.T,hp:9,F:{...f.F,speed:0}}),hits=()=>9-f.hp;
  W.go(40);W.at(0,60,1,86.2);hold();W.go(40,punch(0,-1));assert.equal(hits(),1);hold();W.at(0,60,1,86.2);W.go(40,punch(0,1));assert.equal(hits(),0,'behind you');hold();W.at(0,60,1,92);W.go(40,punch(0,-1));assert.equal(hits(),0,'too far');
  hold();f.F.heavy=true;W.at(0,60,1,86.2);W.go(102,()=>[K.punch,yaw(0,-1),0]);assert(hits()<=2,'held or hammered: one punch each 0.42 s, not '+hits());
  hold();W.at(0,60,1,91);Object.assign(W.seats[0].r.p,{vz:-20});W.go(60,(s,t,i)=>[K.f|(i===22?K.punch:0),yaw(0,-1),0]);assert.equal(hits(),2,'at a run')}
{ // a burr notices you, chases, warns and hits; a dodge avoids it; five hearts, then the shrine; the fire mends
  const W=island(),f=W.foe('burr'),s=W.seats[0];W.alone(f);W.at(0,f.x+9,1,f.z);let warned=0;for(let i=0;i<900&&s.hp===5;i++){W.go(1);if(f.state===2)warned++}assert.equal(s.hp,4,'it got you');assert(warned>50,'with a warning');assert(Math.hypot(s.r.p.vx,s.r.p.vz)>5,'thrown back');assert(W.told(0,'hp').at(-1).hp===4);
  W.go(20);assert.equal(s.hp,4,'not again at once');s.safeT=0;Object.assign(s.r.p,{dashT:.1});assert.equal(W.life.hurt(s,1,1,0,5),false);assert.equal(W.told(0,'dodge').length,1);
  for(let n=0;n<4;n++){s.safeT=0;s.r.p.dashT=0;s.r.p.slide=s.r.p.dive=false;W.life.hurt(s,1,1,0,1)}assert.equal(s.hp,0);const k=f.hits.size;W.go(5,punch(-1,0));assert.equal(f.hits.size,k,'nobody punches lying down');W.go(200);assert.equal(s.hp,5);assert(Math.hypot(s.r.p.x-W.S.checkpoints[s.r.cp][0],s.r.p.z+W.S.checkpoints[s.r.cp][2])<2,'at the shrine');
  s.hp=2;s.safeT=0;W.at(0,18,0,-14);W.go(12*36);assert(s.hp>=4,'the fire');W.at(0,s.r.p.x,0,10);
  Object.assign(f,{x:0,y:0,z:18,home:{x:0,y:0,z:18},state:0});f.hits.clear();s.hp=5;W.at(0,0,0,22);W.go(900);assert.equal(s.hp,5,'shrines are safe')}
{ // two players: a creature goes for whoever hurts it; loot goes to whoever takes it, once; it comes back later, not in your face
  const W=island(2),f=W.foe('burr'),[a,b]=W.seats;W.alone(f);W.at(0,f.x+8,1,f.z);W.at(1,f.x-9,1,f.z);W.go(60);assert.equal(f.prey,a,'the closest');f.hits.set(b.id,5);W.go(60);assert.equal(f.prey,b,'whoever hurts it');
  W.at(0,0,0,0);W.at(1,f.x+2,1,f.z);f.hp=1;Object.assign(f,{state:0,think:1e9,prey:null});W.go(30,punch(f.x-W.seats[1].r.p.x,f.z-W.seats[1].r.p.z));assert.equal(f.state,5,'down');assert(W.told(1,'drop').length>=2);const [x,y,z]=[f.x,1,f.z];for(const [i,j] of [[1.2,0],[-.9,.9],[0,0]]){W.at(1,x+i,y,z+j);W.go(24)}assert.equal(b.pl.won.embers,2,'two embers, each once');assert.equal(a.pl.won.embers,0);
  W.at(1,f.home.x+3,1,f.home.z);W.go(120*25);assert.equal(f.state,5,'not beside you');W.at(1,0,0,0);W.go(60);assert.equal(f.state,0);assert.equal(f.hp,2)}
{ // a punch over the edge counts; a warden's slam is jumped over, takes two hearts, and small punches do not stop it
  const W=island(),f=W.foe('burr');W.alone(f);W.at(0,44.8+2,1,84);Object.assign(f,{x:45.2,y:1,z:84,think:1e9,prey:null,state:0,hp:2});W.go(150,punch(-1,0));assert.equal(f.state,5,'over the edge: '+[f.x,f.y]);
  const V=island(1,'reach'),w=V.foe('warden'),s=V.seats[0];V.alone(w);const near_=()=>{s.hp=5;s.safeT=0;Object.assign(w,{x:84,y:-3,z:-42,state:2,at:V.life.T-200,prey:s,hp:8,wait:0});V.at(0,87,-3,-42)};near_();V.go(6);assert.equal(s.hp,3,'two hearts');
  near_();Object.assign(s.r.p,{y:-1.5,vy:6,ground:false});V.go(6);assert.equal(s.hp,5,'in the air');near_();w.at=V.life.T;V.go(20,punch(-1,0));assert.equal(w.state,2,'still winding up');assert.equal(w.hp,7)}
{ // three bells in time raise the bridge, which holds, opens the sealed chest, and goes again
  const W=island(),s=W.seats[0],B=ISLANDS.haven.bells;W.alone();W.at(0,-71,0,26);W.use(s.pl,'chest',1);assert.equal(W.told(0,'sealed').length,1);W.use(s.pl,'bell',0);assert.equal(W.told(0,'bells').length,0,'too far away');
  const ring=i=>{W.at(0,B[i].x+1,B[i].y,B[i].z);W.go(2);W.use(s.pl,'bell',i)};ring(0);ring(1);W.go(120*41);ring(2);W.go(60);assert(!W.S.net.span[1],'too slow');ring(0);ring(1);W.go(60);
  assert(W.S.net.span[1]>W.T,'bells 2, 0 and 1 were in time');W.at(0,-46,.1,24);W.go(30);assert.equal(s.r.p.y,0,'it holds you');W.at(0,-71,0,27);W.use(s.pl,'chest',1);assert.equal(s.pl.won.embers,20);W.at(0,-46,0,24);W.go(120*60);assert(!W.S.net.span[1]||W.S.net.span[1]<=W.T);assert(s.r.p.y!==0||Math.abs(s.r.p.x+46)>5,'and is gone')}
{ // events come by themselves and end; a swarm leaves nothing behind; players only fight in the ring
  const W=island();W.alone();W.life.next=W.life.T+30;W.go(60);assert.equal(W.told(0,'event')[0].id,'shower');W.go(600);assert(W.life.drops.length>=3);W.go(120*61);assert.equal(W.told(0,'event').at(-1).id,null);
  const V=island(2,'reach'),[a,b]=V.seats;V.alone();V.life.start('swarm');assert.equal(V.life.foes.length,4);V.go(60);for(const f of V.life.foes)f.state=5;V.go(60);assert.equal(V.life.foes.length,0);assert(!V.life.event);
  V.at(0,-2,0,-14);V.at(1,-2,0,-16);V.go(30,(s,t,i)=>s===a?punch(0,-1)(s,t,i):0);assert.equal(b.hp,5,'nobody is hit outside the ring');V.go(60);V.at(0,8,0,-7);V.at(1,8,0,-9);V.go(30,(s,t,i)=>s===a?punch(0,-1)(s,t,i):0);assert.equal(b.hp,4,'inside it they are')}
{ // Ghost Route knows none of this: the punch key does nothing to a runner in a race
  const run=k=>{const S=openSim(0);S.openWorld({seed:1,mode:'race'});const o=S.newRunner();for(let t=1;t<600;t++){S.worldStep();S.runStep(o,[1|(t%50?0:k),0,0])}return [o.p.x,o.p.y,o.p.z,o.p.punch,S.poseOf(o.p)]};assert.deepEqual(run(K.punch),run(0));assert.equal(run(K.punch)[3],0)}
{ // every light, chest, bell and person can be stood next to, and each needs only what exists
  const {CATALOGUE}=require('../sim');for(const id in ISLANDS){const S=openSim(id),R=ISLANDS[id];S.openWorld({seed:1,mode:'world',region:id});R.lights.forEach(([x,y,z],i)=>assert(S.free(x,y-.9,z,1.7)&&y-S.groundAt(x,z,y)<2.2,`${id} light ${i}`));
    for(const o of [...R.chests,...R.bells||[],...R.people])assert(S.stands(o),`${id} ${JSON.stringify(o).slice(0,60)}`);for(const e of R.events)assert(S.EVENTS[e]);for(const q of R.people){for(const [need] of q.talk)if(need)CATALOGUE.meets(need,{lights:[],chests:[],finds:[],embers:0,made:[]});assert.equal(q.talk.at(-1)[0],'');for(const [k,v] of Object.entries(q.wear))assert(CATALOGUE.SLOTS[k][2][v],q.name+' '+v)}}}
console.log('ok');
