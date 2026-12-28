// A scripted player that uses the game's own network code, over a line with a chosen delay (ms each way) and jitter. For tests, or: node bot.js ws://localhost:8080/ws 3
const WebSocket=require('ws'),{openSim,COURSES}=require('./sim');
function bot(url,{name='Bot',delay=0,jitter=0,route='street',key,every=12}={}){
  const B={log:[],inbox:[],ws:new WebSocket(url),plan:null,pressed:0,S:null,K:null,fixes:0},wait=()=>delay+Math.random()*jitter;let upAt=0,downAt=0;
  const later=(f,at)=>setTimeout(f,at-performance.now());                    // delayed, but always in order, like a real TCP line
  B.send=m=>{const s=JSON.stringify(m);if(!delay&&!jitter)return B.ws.readyState===1&&B.ws.send(s);upAt=Math.max(upAt,performance.now()+wait());later(()=>B.ws.readyState===1&&B.ws.send(s),upAt)};
  B.got=(k,f=()=>true,ms=60e3)=>{const old=B.log.find(m=>m.k===k&&f(m));if(old)return Promise.resolve(old);return new Promise((ok,no)=>{const t=setTimeout(()=>no(Error(name+' never got '+k)),ms);B.inbox.push({k,f,ok:m=>{clearTimeout(t);ok(m)}})})};
  B.steer=null;                                       // a test may take over: returns [bits,yaw,pitch] or null to follow the route
  const read=()=>{const S=B.S,own=B.steer?.(B);if(own)return S.packIn(...own);if(!B.pilot)return S.packIn(0,0,0);const i=B.pilot(),b=(Math.hypot(i.wx,i.wz)>.1?1:0)|(i.jump?16:0)|(i.slide?32:0)|(i.jumpP?64:0)|(i.slideP?256:0)|B.pressed;B.pressed=0;return S.packIn(b,Math.atan2(-i.wx,-i.wz),0)};
  const on=m=>{
    if(m.k!=='s'&&m.k!=='w')B.log.push(m);if(m.k==='w')B.w=(B.w||0)+1;
    if(m.k==='welcome')B.key=m.key;
    if(m.k==='pong')B.K?.pong(m);
    const world=m.k==='world';if(world||m.k==='load'){clearInterval(B.run);B.S=openSim(world?m.region:m.course);B.pilot=null;B.sum=world&&B.S.courseSum();B.K=B.S.makeLink(B.send);B.over=false;for(let i=0;i<5;i++)setTimeout(B.K.ping,i*40);clearInterval(B.pinger);B.pinger=setInterval(B.K.ping,500);setTimeout(()=>B.send({k:world?'here':'ready'}),300+delay*2);B.course=m.course}
    if(m.k==='home'){B.K.begin(m);B.id=m.id;B.names=new Map(m.players.map(q=>[q.id,q]));clearInterval(B.run);B.run=setInterval(()=>{B.K.frame(read,1/60);B.tick?.(B)},every)}
    if(m.k==='who')B.names?.set(m.who.id,m.who);if(m.k==='out'){B.names?.delete(m.id);B.K?.tracks.delete(m.id)}
    if(m.k==='race'){B.K.begin(m);B.id=m.id;B.pilot=B.S.pilot([[-50,(m.players.findIndex(p=>p.id===m.id)-(m.players.length-1)/2)*1.3,''],...COURSES[B.course].plans[route]]);clearInterval(B.run);B.run=setInterval(()=>{B.K.frame(read,1/60);B.tick?.(B)},every)}
    if((m.k==='s'||m.k==='w')&&B.K?.on)B.K.snap(m);
    if(m.k==='ghost'&&B.K?.on)B.S.addGhost(m.g);
    if(m.k==='hit'&&B.K?.on)B.K.hit(m.h);
    if(m.k==='results'){clearInterval(B.run);B.K.on=false}
    B.inbox=B.inbox.filter(w=>!(w.k===m.k&&w.f(m)&&(w.ok(m),true)));
  };
  B.ws.on('open',()=>B.send({k:'hello',bin:1,name,key,wear:{head:'hood'}}));
  B.ws.on('message',(d,bin)=>{const m=bin?B.S.openSnap(d):JSON.parse(d);if(!delay&&!jitter)return on(m);downAt=Math.max(downAt,performance.now()+wait());later(()=>on(m),downAt)});
  B.ws.on('error',e=>B.error=e);B.close=()=>{clearInterval(B.run);clearInterval(B.pinger);B.ws.close()};return B}
module.exports={bot};
if(require.main===module){const [,,url='ws://localhost:8080/ws',n=3]=process.argv;for(let i=0;i<n;i++){const b=bot(url,{name:'Bot '+(i+1),delay:20+i*15,route:['street','high','cut'][i%3]}),go=()=>b.send({k:'queue',mode:'race',course:-1});b.got('welcome').then(go);setInterval(()=>{const r=b.log.findLastIndex(m=>m.k==='results');if(r>=0){b.log.length=0;go()}},3000)}}
