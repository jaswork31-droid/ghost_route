// node test_moves.js : dash and dive into wall slides, the pause at a ledge, and the edge of the map. No drawing, a few seconds
const assert=require('assert'),{chromium}=require('playwright');
(async()=>{const b=await chromium.launch(),pg=await b.newPage(),errs=[];pg.on('pageerror',e=>errs.push(e.message));
await pg.addInitScript(()=>{window.requestAnimationFrame=()=>0});await pg.goto('file://'+__dirname+'/../index.html');await pg.waitForFunction(()=>window.game,null,{polling:50,timeout:20000});
const r=await pg.evaluate(()=>{const G=game,o={},I={wx:0,wz:0,fx:0,fz:-1,fy:0};G.loadCity(4,'calm');
  const put=(x,y,z,q={})=>{G.save.runs.length=0;G.newRun();G.crowd.length=0;G.movers.length=0;G.step({...I,wz:-1});Object.assign(G.p,{x,y,z,ox:x,oy:y,oz:z,vx:0,vy:0,vz:0,ground:false,coyote:0},q)};
  // a stretch of side wall at least 40 m long and 9 m high, with nothing in front of it
  let z0=0;for(let z=-10;z>-G.finish;z--){let ok=true;for(let a=0;a<45&&ok;a++){ok=G.boxes.some(b=>b.kind==='house'&&b.x0===13&&b.y1>9&&z-a<=b.z1&&z-a>=b.z0)&&!G.boxes.some(b=>b.kind!=='house'&&b.y1>1&&b.x1>9&&b.x0<13&&z-a<b.z1+1&&z-a>b.z0-1)}if(ok){z0=z;break}}o.wall=z0;
  const into=(first,then={},n=90)=>{put(10,8,z0,{vz:-12});let slid=0,v=0,vmin=99;G.step({...I,...first});for(let i=0;i<n;i++){G.step({...I,...then});if(G.p.wslide){slid++;v=-G.p.vz;vmin=Math.min(vmin,v)}}return {slid,vmin:+vmin.toFixed(1),y:+G.p.y.toFixed(1),x:+G.p.x.toFixed(2),wall:G.p.wallrun}};
  const k=Math.SQRT1_2;o.dash=into({fx:k,fz:-k,dashP:true});o.dive=into({fx:.9,fz:-.4,fy:-.1,slideP:true,slide:true});o.jump=(()=>{put(12,8,z0,{vx:6,vz:-12});let s=0,w=0;for(let i=0;i<60;i++){G.step({...I,wx:.7,wz:-.7});s+=G.p.wslide;w+=G.p.wallrun}return [s,w]})();
  o.headOn=(()=>{put(10,8,z0);G.step({...I,fx:1,fz:-.02,dashP:true});let s=0;for(let i=0;i<60;i++){G.step({...I,fx:1,fz:-.02});s+=G.p.wslide}return [s,+G.p.vz.toFixed(1)]})();
  o.leave=(()=>{put(10,8,z0,{vz:-12});G.step({...I,fx:k,fz:-k,dashP:true});for(let i=0;i<30;i++)G.step(I);const on=G.p.wslide;for(let i=0;i<10;i++)G.step({...I,wx:-1});return [on,G.p.wslide]})();
  o.hop=(()=>{put(10,8,z0,{vz:-12});G.step({...I,fx:k,fz:-k,dashP:true});for(let i=0;i<30;i++)G.step(I);G.step({...I,jump:true,jumpP:true});return [+G.p.vx.toFixed(0),G.p.vy>10]})();
  // off a ledge at running speed: how long level, and until when a jump still works
  const crate={x0:-3,x1:3,y0:0,y1:5,z0:-20,z1:-10,kind:'block'};
  const ledge=jumpAt=>{put(0,5,-18,{vz:-16,ground:true});G.boxes.push(crate);let t=0,level=0,top=0;for(let i=0;i<90;i++){const off=G.p.z+.4<-20;if(off)t++;G.step({...I,wz:-1,jump:t>=jumpAt,jumpP:t===jumpAt});if(off&&G.p.y>4.9)level++;top=Math.max(top,G.p.y)}G.boxes.splice(G.boxes.indexOf(crate),1);return [level,+top.toFixed(1)]};
  o.ledge=ledge(999);o.late=ledge(18);o.tooLate=ledge(40);
  // nothing gets you onto the side roofs: fall, jump, dash and dive at them from above, at both sides, all along the city
  let out=0,stood=0,n=0;for(let d=5;d<G.finish;d+=23)for(const s of [-1,1])for(const y of [4,9,16,30]){put(s*11,y,-d);for(let i=0;i<150;i++){G.step({...I,wx:s,fx:s*.9,fz:-.4,fy:i%40===0?.4:-.2,jump:true,jumpP:i%9===0,dashP:i===5||i===70,slideP:i===40});n++;if(Math.abs(G.p.x)>12.6)out++;if(G.p.ground&&G.boxes.some(b=>b.kind==='house'&&Math.abs(b.y1-G.p.y)<.02&&G.p.z>b.z0-.4&&G.p.z<b.z1+.4)&&!G.boxes.some(b=>b.kind!=='house'&&Math.abs(b.y1-G.p.y)<.02))stood++}}
  // a slide runs out, asks for a fresh press, and short ones in a row still work
  { G.loadCity(19,'calm');G.save.runs.length=0;G.newRun();G.crowd.length=0;const J={wx:0,wz:-1,fx:0,fz:-1,fy:0},far=on=>{put(0,.02,20);for(let i=0;i<40;i++)G.step(J);const l=[];for(let i=0;i<300;i++){if(G.p.z<-8)G.p.z=G.p.oz=20;G.step({...J,slide:on(i)});l.push(G.p.slide?1:0)}return l},held=far(()=>true),taps=far(i=>i%100<50);
    o.slide=[held.indexOf(0,5),held.slice(230).reduce((a,b)=>a+b,0),taps.slice(0,50).every(Boolean)&&taps.slice(101,150).every(Boolean)&&taps.slice(201,250).every(Boolean)]}
  o.edge=[out,stood,n];put(0,.02,20,{vz:16});for(let i=0;i<200;i++)G.step({...I,wz:1});o.back=+G.p.z.toFixed(1);{ // fabric throws you up on touch, without Space, standing or sliding; shop awnings let you up through them
    const J={wx:0,wz:0,fx:0,fz:-1,fy:0},put=(x,y,z)=>Object.assign(G.p,{x,y,z,ox:x,oy:y,oz:z,vx:0,vy:-3,vz:0,ground:false,down:0,coyote:0,dive:false}),hit=(x,y,z,I)=>{put(x,y,z);for(let i=0;i<90;i++){G.step({...J,...I});if(G.p.vy>9)return +G.p.vy.toFixed(0)}return 0};
    G.save.runs.length=0;for(const n of [4,7,2]){G.loadCity(n,"busy");if(G.awnings.some(a=>a.x0<-12.9&&a.x0>-13.1))break}G.crowd.length=0;const a=G.awnings.find(a=>(a.x0<-12.9&&a.x0>-13.1||a.x1>12.9&&a.x1<13.1)&&-a.z1<G.finish),x=a.x0>0?12.55:-12.55,z=(a.z0+a.z1)/2;G.step({...J,wz:-1});
    o.awning=[G.awnings.length>20,hit(x,a.y1+1,z,{}),hit(x,a.y1+1,z,{slide:true})];put(x,a.y1-1,z);G.p.vy=11;for(let i=0;i<20;i++)G.step({...J,jump:true});o.awning.push(G.p.y>a.y1+.3);
    let c;for(let n=1;n<9&&!c;n++){G.loadCity(n,'busy');c=G.boxes.find(b=>b.kind==='canopy')}G.crowd.length=0;G.step({...J,wz:-1});o.awning.push(hit((c.x0+c.x1)/2,c.y1+1,(c.z0+c.z1)/2,{}))}
  return o});
await b.close();console.log(JSON.stringify(r),errs);assert(!errs.length);
for(const q of [r.dash,r.dive])assert(q.slid>50&&q.vmin>=20&&q.x>12.5,'sliding along the wall without E');assert(r.jump[0]===0&&r.jump[1]>20,'an ordinary jump still wall-runs');
assert(r.headOn[0]>40&&r.headOn[1]<-20);assert.deepEqual(r.leave,[true,false]);assert(r.hop[0]===-9&&r.hop[1]);
assert(r.ledge[0]>=20&&r.ledge[0]<=40,'level for a moment');assert(r.late[1]>6.9&&r.tooLate[1]<5.2,'a late jump works, a very late one does not');
assert(r.slide[0]>110&&r.slide[0]<230&&!r.slide[1]&&r.slide[2],'a slide ends by itself after 1 to 2 s, tapping it does not: '+r.slide);assert.deepEqual(r.edge.slice(0,2),[0,0]);assert(r.back<36);assert.deepEqual(r.awning,[true,12,12,true,12],'awnings bounce');console.log('ok')})().catch(e=>{console.error(e.message);process.exit(1)});
