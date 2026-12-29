// node test/test_stall.js : the server freezes, or a player's machine draws in hitches; nobody may be pulled back for it. About 30 s. The server runs on its own, so that only it can be frozen
const assert=require('assert'),{spawn}=require('child_process'),{bot}=require('../bot'),nap=ms=>new Promise(f=>setTimeout(f,ms)),port=20000+process.pid%20000;
const server=spawn(process.execPath,['--no-warnings','-e',`require('./server').serve({port:${port},data:':memory:'}).then(()=>process.send('up'))`],{cwd:__dirname+'/..',stdio:['ignore','ignore','inherit','ipc']});process.on('exit',()=>server.kill('SIGKILL'));
const freeze=ms=>{server.kill('SIGSTOP');return nap(ms).then(()=>server.kill('SIGCONT'))};
const steer=()=>{let yaw=0,to=0,n=0;return()=>{n++;if(n%50===0)to=Math.sin(n*7)*.7;yaw+=(to-yaw)*.08;return [131073|(n%80<14?16:0)|(n%80?0:64)|(n%130===40?128:0),yaw,0]}};
const watch=b=>{const K=b.K,snap=K.snap;b.pulls=[];b.told=0;K.snap=m=>{const p=K.me.p,a=[p.x,p.y,p.z],n=K.fixes;if(m.start!==undefined)b.told++;snap(m);const q=K.me.p;if(K.fixes>n)b.pulls.push(Math.hypot(q.x-a[0],q.y-a[1],q.z-a[2]))}};
const hitch=b=>{const K=b.K,f=K.frame;let next=0,n=0;K.frame=(r,d)=>{const t=performance.now();if(t<next)return 0;const gap=++n%12?110:380;next=t+gap;return f(r,gap/1000)}};
const calm=(b,what)=>{const far=b.pulls.filter(v=>v>5).length;assert(far===0&&b.pulls.length<=8,`${what}: ${b.pulls.length} corrections, ${far} of them far: ${b.pulls.map(v=>v.toFixed(1))}`);b.pulls.length=0};
(async()=>{await new Promise(f=>server.once('message',f));const make=async(name,delay)=>{const b=bot(`ws://localhost:${port}/ws`,{name,delay,jitter:20});await b.got('welcome');return b},[A,B,C]=await Promise.all([make('Ada',30),make('Ben',60),make('Cyd',30)]);
  A.send({k:'create',mode:'race',course:1});const {code}=await A.got('room');B.send({k:'join',code});await A.got('room',m=>m.players.length===2);A.send({k:'start'});C.send({k:'world',region:'wilds'});await Promise.all([A.got('race'),B.got('race'),C.got('home')]);
  for(const b of [A,B,C]){b.steer=steer();watch(b)}hitch(B);await nap(6500);calm(A,'nothing wrong');calm(B,'a machine that draws 9 times a second');for(const b of [A,B,C])b.pulls.length=0;
  for(let i=0;i<3;i++){await freeze(1500);await nap(2000)}for(const [b,w] of [[A,'a race'],[B,'a race drawn in hitches'],[C,'the endless land']]){calm(b,'the server froze during '+w);assert.equal(b.told,0)}
  await freeze(6000);await nap(3500);for(const b of [A,B,C]){assert.equal(b.told,1,'far too long: everybody hears of the new clock, once');b.pulls.length=0}await nap(3000);for(const b of [A,B,C]){calm(b,'after a new clock');for(let i=0;i<20&&b.K.behind>=110;i++)await nap(500);      // it shrinks by 12 ticks a second, and a busy computer can set it back once
    assert(b.K.behind<110,'others close to now: '+b.K.behind)}
  console.log('ok');process.exit()})().catch(e=>{console.error(e.stack);process.exit(1)});
setTimeout(()=>{console.error('Took too long');process.exit(1)},55e3);
