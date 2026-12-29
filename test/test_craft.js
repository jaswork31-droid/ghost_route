// node test/test_craft.js : the bag, making things, building and home islands. The rules by hand first, then real sockets and a restarted server. About 10 s
const assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path'),openStore=require('../store'),{World}=require('../world'),{ISLANDS,THINGS,CATALOGUE,openSim}=require('../sim'),{serve}=require('../server'),{bot}=require('../bot');
const {ITEMS,NODES,CRAFTS,PIECES,STATIONS,STACK,boxesOf}=THINGS,nap=ms=>new Promise(f=>setTimeout(f,ms)),until=async(f,m,ms=9000)=>{for(const end=Date.now()+ms;!f();await nap(20))assert(Date.now()<end,'waited too long: '+m)};

function lists(){                                    // every line of data makes sense, so a new one cannot break the game quietly
  const costs=(c,m)=>{for(const [k,n] of Object.entries(c))assert(ITEMS[k]&&Number.isInteger(n)&&n>0,m)},made=Object.values(CATALOGUE.SLOTS).flatMap(s=>Object.values(s[2])).map(i=>i[1]).concat(Object.values(THINGS.WEAPONS).map(w=>w.need));
  for(const [id,N] of Object.entries(NODES)){costs(N.gives,id);assert(N.hits>0&&N.back>0)}
  for(const c of CRAFTS){costs(c.cost,c.id);assert(STATIONS[c.at],c.id);assert(!!c.item!==!!c.made,c.id);if(c.item)assert(ITEMS[c.item[0]]);else assert(Object.values(THINGS.TOOLS).flat().some(t=>t.made===c.made)||made.some(n=>n?.split('|').includes('made:'+c.made)),c.id+' can be worn or held')}
  for(const [id,P] of Object.entries(PIECES)){costs(P.cost,id);assert(P.kind>=0&&P.kind<9&&P.parts.every(q=>q.length>=7&&q[3]>0&&q[4]>0&&q[5]>0),id)}for(let k=0;k<9;k++)assert(Object.values(PIECES).some(P=>P.kind===k),'something of kind '+k);
  for(const [id,R] of Object.entries(ISLANDS)){const S=openSim(id);S.openWorld({seed:1,mode:'world',region:id});for(const [k,x,y,z] of R.nodes||[]){assert(NODES[k]);assert(Math.abs(S.groundAt(x,z,y+.5)-y)<.05,`${id}: ${k} at ${x},${z} stands on the ground`);if(R.plot)assert(x<R.plot.x0||x>R.plot.x1||z<R.plot.z0||z>R.plot.z1,'not on building ground')}}
  // each material can be had, and everything can be made from what grows
  const can=new Set(THINGS.FISH.map(f=>f[0]).concat(Object.values(ISLANDS).flatMap(R=>(R.nodes||[]).flatMap(n=>Object.keys(NODES[n[0]].gives)))));for(let i=0;i<9;i++)for(const c of CRAFTS)if(c.item&&Object.keys(c.cost).every(k=>can.has(k)))can.add(c.item[0]);for(const k in ITEMS)assert(can.has(k),k+' can be had');
}
function island(n,region='home',host=1,D=openStore(':memory:')){
  const refresh=pl=>{pl.won=D.won(pl.id)},P=[],hub={D,worlds:new Set(),savePlace(){},savePlaces(){},portal(){},earn(){},embers(pl,n){D.more(pl.id,'embers','',n);refresh(pl)},
    trade(pl,...a){const ok=D.trade(pl.id,...a);refresh(pl);return ok},keep(site,pl,o,cost){const id=D.build(site,o,pl.id,cost);refresh(pl);return id?{...o,id,by:pl.id}:null},drop(o){D.unbuild(o,PIECES[o.kind].cost);const pl=P.find(q=>q.id===o.by);if(pl)refresh(pl)},helps:(a,b)=>!!D.home(a)?.build&&D.mutual(a,b)&&!D.apart(a,b)};
  const W=new World(hub,region,40,region==='home'?{pid:host,name:'Host'}:null);hub.worlds.add(W);
  for(let i=0;i<n;i++){const id=D.player(i+1)?i+1:D.login().id,pl={id,name:'P'+id,wear:{},on:true,world:null,got:[],send(m){this.got.push(typeof m==='string'?JSON.parse(m):m);return true}};refresh(pl);P.push(pl);W.add(pl);W.ready(pl)}
  return Object.assign(W,{P,D,go(k,keys=()=>[0,0,0]){for(let i=0;i<k;i++){W.T++;for(const s of W.seats)if(s.here){s.q.set(W.T,keys(s)||[0,0,0]);s.heard=W.T}W.tick()}},at(i,x,y,z){W.put(W.seats[i],{x,y,z})},give(i,o){D.trade(P[i].id,{},o);refresh(P[i])},
    build(i,kind,x,y,z,r=0){W.go(13);P[i].got.length=0;W.act(P[i],(L,s)=>L.build(s,{kind,x,y,z,r}));return P[i].got.find(m=>m.k==='nobuild')?.why||P[i].got.find(m=>m.k==='built')?.p||null},unbuild(i,id){W.go(13);P[i].got.length=0;W.act(P[i],(L,s)=>L.unbuild(s,id));return P[i].got.find(m=>m.k==='nobuild')?.why||!!P[i].got.find(m=>m.k==='unbuilt')}});
}
function bag(){
  const W=island(2,'haven'),pl=W.P[0],[k,x,y,z]=ISLANDS.haven.nodes[0],N=NODES[k],n=Object.values(N.gives)[0];assert.equal(k,'tree');W.at(0,x+1.5,y,z);
  for(let i=0;i<N.hits;i++){W.use(pl,'node',0);W.use(pl,'node',0);W.go(49)}assert.equal(W.life.nodes[0].left,0);W.at(0,x,y,z);W.go(13);for(let i=0;i<4;i++){W.at(0,x+Math.cos(i*2.4)*.9,y,z+Math.sin(i*2.4)*.9);W.go(13)}
  assert.deepEqual(pl.won.bag,{wood:n},'gathered, and one key press is one blow');assert(W.P[1].got.some(m=>m.k==='node'&&m.i===0&&!m.up),'everybody sees it go');W.use(pl,'node',0);W.go(60);assert.equal(W.life.nodes[0].left,0,'nothing there');W.go(N.back*120+60);assert.equal(W.life.nodes[0].left,N.hits,'grown again');
  W.at(0,x+20,y,z+20);W.use(pl,'node',0);assert.equal(W.life.nodes[0].left,N.hits,'out of reach');
  W.at(0,x,y,z+2);const s=W.seats[0];s.r.p.yaw=0;W.go(1,()=>[W.S.KEYBITS.ghostP,0,0]);W.go(120);assert(W.life.nodes[0].left<N.hits,'a punch does it as well');
  // stacks end, and what does not fit stays on the ground
  W.give(0,{wood:STACK*2});assert.equal(pl.won.bag.wood,STACK);W.life.nodes[0].left=1;W.life.use(s,'node',0);W.go(200);const l=W.life.drops.filter(d=>d.kind==='wood').length;W.at(0,x+.9,y,z);W.go(13);assert.equal(pl.won.bag.wood,STACK);assert.equal(W.life.drops.filter(d=>d.kind==='wood'&&!d.gone).length,l);
  // making: only at the station, only with the materials, once if it is for good, and nothing a message says can change that
  const b=ISLANDS.haven.stations[0],craft=id=>{pl.got.length=0;W.act(pl,(L,s)=>L.craft(s,id));return pl.got.find(m=>m.k==='nocraft')?.why||pl.got.some(m=>m.k==='crafted')};
  assert.match(craft('plank'),/workbench/);W.at(0,b[1],b[2],b[3]+2);W.go(2);assert.equal(craft('plank'),true);assert.deepEqual([pl.won.bag.wood,pl.won.bag.plank],[STACK-2,2]);assert.match(craft('tonic'),/do not have/);assert.match(craft('ingot'),/forge/);assert.equal(craft('__proto__'),false);
  assert(!CATALOGUE.meets('made:crown',pl.won));W.give(0,{plant:40});assert.equal(craft('crown'),true);assert(CATALOGUE.meets('made:crown',pl.won));assert.equal(pl.won.bag.plant,28);assert.match(craft('crown'),/already/);assert.equal(pl.won.bag.plant,28,'and it cost nothing');
  assert.equal(craft('tonic'),true);s.hp=2;W.act(pl,(L,s)=>L.eat(s,'tonic'));assert.equal(s.hp,4);assert(!pl.won.bag.tonic);W.act(pl,(L,s)=>L.eat(s,'tonic'));assert.equal(s.hp,4);W.act(pl,(L,s)=>L.eat(s,'wood'));assert.equal(s.hp,4);W.act(pl,(L,s)=>L.eat(s,'constructor'));
  assert(!W.D.trade(1,{wood:5,metal:1},{stone:99}),'all or nothing');assert.equal(W.D.bag(1).wood,pl.won.bag.wood);assert.equal(W.build(0,'woodfloor',0,0,0),null,'not on this island');
}
function rules(){
  const W=island(3),D=W.D,[me,pal]=W.P;W.give(0,{plank:60,wood:60,stone:60,plant:60,cloth:20,crystal:20,ingot:9});W.give(1,{plank:20});W.at(0,0,0,5);W.at(1,1.5,0,8);W.at(2,-1.5,0,9);W.go(3);
  const f=W.build(0,'woodfloor',0,0,0);assert(f.id,f);assert.equal(me.won.bag.plank,58,'paid for');assert.equal(W.P[2].got.filter(m=>m.k==='built').length,1);assert.equal(W.S.groundAt(0,0,2),0,'not yet');W.go(40);assert.equal(W.S.groundAt(0,0,2),.25,'now it is there');
  assert.match(W.build(0,'woodfloor',0,0,0),/one here already/);assert.match(W.build(0,'stonefloor',0,0,0),/in the way/);assert(W.build(0,'woodfloor',8,0,0).id,'side by side');assert.match(W.build(0,'woodfloor',8,20,0),/stand on/,'nothing floats');assert.match(W.build(0,'woodfloor',0,0,-60),/Outside|Too far/);assert.match(W.build(0,'woodfloor',60,0,0),/Too far/);assert.match(W.build(0,'woodfloor',0,0,28),/shrine/);
  assert.match(W.build(0,'woodfloor',0,0,10),/standing there/);assert.match(W.build(0,'forge',0,1,0),/do not have/);const wall=W.build(0,'woodwall',0,1,4);assert(wall.id,wall);W.go(40);assert(!W.S.free(0,.3,2,1.7),'a wall stops you');
  // storeys: a wall, a floor on it, and stairs that can be walked up
  assert(W.build(0,'woodfloor',0,13,0).id,'a floor on top of the wall');const st=W.build(0,'woodstairs',8,1,0,0);assert(st.id,st);assert(W.build(0,'woodfloor',8,0,8).id);W.go(40);W.at(0,4,.3,5);let high=0;W.go(480,s=>{if(s===W.seats[0])high=Math.max(high,s.r.p.y);return s===W.seats[0]&&high<3.24?[1,0,0]:[0,0,0]});assert(high>3.2,'up the stairs: '+high);W.at(0,0,0,5);W.go(3);
  // every piece, turned every way, stays where its boxes are, and bouncing cloth bounces
  for(const k in PIECES)for(let r=0;r<4;r++)for(const b of boxesOf({kind:k,x:0,y:0,z:0,r},true))assert(b.x1>b.x0&&b.y1>b.y0&&b.z1>b.z0&&Math.max(...[b.x0,b.x1,b.z0,b.z1].map(Math.abs))<4.3,k+r);
  assert(W.build(0,'bounce',-10,0,6).id);W.go(40);W.at(0,-5,2.5,3);let up=0;W.go(140,()=>{up=Math.max(up,W.seats[0].r.p.vy);return [0,0,0]});assert(up>8,'thrown up: '+up);W.at(0,0,0,5);W.go(3);
  // a built bench is a workbench
  const be=W.build(0,'bench',-6,0,10,0);assert(be.id,be);W.go(40);W.at(0,-3,0,7);W.go(2);me.got.length=0;W.act(me,(L,s)=>L.craft(s,'plank'));assert(me.got.some(m=>m.k==='crafted'));
  // whose island it is: strangers no, friends only when trusted, and then only their own pieces come off
  assert.match(W.build(1,'smallfloor',10,0,14),/owner/);assert.match(W.unbuild(1,f.id),/somebody else/);D.openHome(1,1,1);D.claimHome(1);D.openHome(1,1,1);assert.match(W.build(1,'smallfloor',10,0,14),/owner/,'trusted, but no friend');D.friend?.(1,2);for(const [a,b] of [[1,2],[2,1]])D.db.prepare('INSERT OR IGNORE INTO friends VALUES(?,?)').run(a,b);
  const t=W.build(1,'smallfloor',10,0,14);assert(t.id,t);assert.match(W.unbuild(1,f.id),/somebody else/);assert.equal(W.unbuild(1,t.id),true);assert.equal(pal.won.bag.plank,20,'and the planks are back');const t2=W.build(1,'smallfloor',10,0,14);assert.equal(W.unbuild(0,t2.id),true,'the owner decides');assert.equal(pal.won.bag.plank,20,'whoever paid gets it back');assert.equal(W.unbuild(0,t2.id),false,'twice does nothing');
  // it is all still there in a new copy of the island, and only as rows of its own
  const n=W.S.net.pieces.length;assert.equal(D.pieces('home:1').length,n);W.close();const V=island(1,'home',1,D);assert.equal(V.S.net.pieces.length,n);V.go(2);assert.equal(V.S.groundAt(0,0,2),.25);assert.equal(V.P[0].got.find(m=>m.k==='home').pieces.length,n);
  // full is full
  const G=ISLANDS.home.plot,was=G.limit;V.at(0,0,0,5);V.S.net.pieces.push(...Array(G.limit-n).fill({kind:'rug',x:9999,y:0,z:0,r:0,by:9}));assert.match(V.build(0,'smallfloor',10,0,14),/full/);
}
function commons(){                                  // ground for everybody: your pieces are yours
  const W=island(2,'commons'),[a,b]=W.P;W.give(0,{plank:20});W.give(1,{plank:20});W.at(0,0,0,5);W.at(1,3,0,6);const q=W.build(0,'woodfloor',0,0,0);assert(q.id,q);assert(W.build(1,'woodfloor',8,0,0).id,'everybody may');assert.match(W.unbuild(1,q.id),/somebody else/);assert.equal(W.unbuild(0,q.id),true);assert.equal(a.won.bag.plank,20);
  // prediction: replaying a tick from before a change finds the island as it was
  const S=W.S,p=W.build(0,'woodfloor',0,0,0),from=S.net.built.find(b=>b.built===p.id).from;W.go(80);S.piecesAt(from-1);assert.equal(S.groundAt(0,0,2),0);S.piecesAt(from);assert.equal(S.groundAt(0,0,2),.25);assert.equal(W.sum,openSim('commons').courseSum(),'what is built does not count as the island');
}
async function live(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'gr-'));let srv=await serve({port:0,data:dir,NEW_PER_HOUR:1000,MAX_HOMES:2});const url=()=>`ws://localhost:${srv.port}/ws`,made=[],make=async(name,key)=>{const b=bot(url(),{name,...(key&&{key})});made.push(b);await b.got('welcome');return b};
  const in_=async b=>{const n=b.log.filter(m=>m.k==='home').length;await until(()=>{const w=b.log.filter(m=>m.k==='world').length;if(w>(b.said||0)){b.said=w;b.send({k:'here'})}return b.log.filter(m=>m.k==='home').length>n},'the island');return b.log.findLast(m=>m.k==='home')};
  const a=await make('Ana'),b=await make('Ben'),A=a.log.find(m=>m.k==='you').id,B=b.log.find(m=>m.k==='you').id;
  a.send({k:'visit'});const h=await in_(a);assert.equal(h.region,'home');assert.equal(h.host.pid,A);assert(a.log.some(m=>m.k==='claimed'));
  await nap(1050);b.send({k:'visit',pid:A});await b.got('no',m=>/not open/.test(m.why));a.send({k:'homeset',visit:2,build:0});await nap(1050);b.send({k:'visit',pid:A});assert.equal((await in_(b)).host.pid,A,'open to all');
  // forged messages build nothing
  for(const m of [{kind:'woodfloor',x:0,y:0,z:0,r:0},{kind:'__proto__',x:0,y:0,z:0,r:0},{kind:'woodfloor',x:.5,y:0,z:0,r:0},{kind:'woodfloor',x:0,y:0,z:0,r:9},{kind:'woodfloor',x:'0',y:0,z:0,r:0,cost:{},by:B}]){b.send({k:'build',...m});await nap(120)}a.send({k:'craft',id:{}});a.send({k:'eat',id:null});a.send({k:'unbuild',id:-1});await nap(150);assert.equal(srv.D.pieces('home:'+A).length,0);
  srv.D.trade(A,{},{plank:9});a.send({k:'build',kind:'woodfloor',x:0,y:0,z:10,r:0});await b.got('built');assert.equal(srv.D.pieces('home:'+A).length,1);assert.equal(srv.D.bag(A).plank,7);
  a.send({k:'homeset',visit:0,build:0});assert.equal((await in_(b)).region,'haven','shown out');
  // stop and start: the island and what stands on it are where they were
  const key=a.key;for(const q of made)q.close();await srv.stop();srv=await serve({port:0,data:dir,NEW_PER_HOUR:1000});assert.equal(srv.D.pieces('home:'+A).length,1);assert.equal(srv.D.bag(A).plank,7);assert.deepEqual({...srv.D.home(A)},{visit:0,build:0});
  await srv.stop();
}
(async()=>{lists();bag();rules();commons();await live();console.log('craft: all good');process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
