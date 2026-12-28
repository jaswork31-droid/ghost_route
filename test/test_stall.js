// node test/test_stall.js : the server stops for a moment in the middle of a race; afterwards both players must be in step with it again. About 20 s
const assert=require('assert'),{serve}=require('../server'),{bot}=require('../bot'),nap=ms=>new Promise(f=>setTimeout(f,ms));
(async()=>{const srv=await serve({port:0,data:':memory:'}),L=['Ada','Ben'].map((name,i)=>bot(`ws://localhost:${srv.port}/ws`,{name,delay:30,jitter:10,route:['street','high'][i]}));for(const b of L)await b.got('welcome');
  L[0].send({k:'create',mode:'race',course:1});const {code}=await L[0].got('room');L[1].send({k:'join',code});await L[0].got('room',m=>m.players.length===2);L[0].send({k:'start'});await Promise.all(L.map(b=>b.got('race')));await nap(7000);
  const R=[...srv.rooms][0],T=R.T;R.run=()=>{};await nap(2600);delete R.run;assert.equal(R.T,T);await nap(4000);                                      // 2.6 s in which the race does not move
  const fixes=L.map(b=>b.K.fixes),gap=L.map(b=>b.K.server()-R.T);let seen=0;const snap=L[0].K.snap;L[0].K.snap=m=>{seen++;assert(m.start===undefined,'told once');return snap(m)};await nap(3000);
  for(const [i,b] of L.entries()){assert(Math.abs(gap[i])<12,'the same clock: '+gap[i]);assert(b.K.fixes-fixes[i]<=3,'no more corrections: '+(b.K.fixes-fixes[i]));assert(b.K.behind<60,'and the others shown close to now: '+b.K.behind);const p=R.seats[i].r.p;assert(Math.abs(b.K.me.p.z-p.z)<12)}
  assert(seen>40);console.log('ok');process.exit()})().catch(e=>{console.error(e.stack);process.exit(1)});
setTimeout(()=>{console.error('Took too long');process.exit(1)},45e3);
