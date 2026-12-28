// node test_cull.js : culling must save work without changing the picture. Three pages in parallel, about 80 s
const assert=require('assert'),{chromium}=require('playwright');
(async()=>{const b=await chromium.launch(),errs=[];
const job=async seed=>{const pg=await b.newPage({viewport:{width:400,height:225}});pg.on('pageerror',e=>errs.push(e.message));
  await pg.addInitScript(()=>{window.requestAnimationFrame=()=>0});await pg.addInitScript(()=>localStorage.setItem('ghost-route-graphics','{"auto":false,"at":2}'));await pg.goto('file://'+__dirname+'/../index.html');await pg.waitForFunction(()=>window.game&&game.phys,null,{polling:50,timeout:20000});
  return pg.evaluate(seed=>{const G=game,gl=G.gl.getContext(),out=[];G.loadCity(seed,'busy');G.start(false);G.step({wx:0,wz:-1,fx:0,fz:-1,fy:0});
    const seen=new Set();let i=0;for(const C of G.chunks){if(seen.has(C.type)||C.type==='finish')continue;seen.add(C.type);const yaw=[0,.6,-.6,.25][i%4],high=i++%2;
      Object.assign(G.p,{x:0,y:(C.from||0)+(high?4:.2),z:-C.d0-C.L*.35,vx:0,vy:0,vz:0,ground:true});G.p.ox=G.p.x;G.p.oy=G.p.y;G.p.oz=G.p.z;G.aim(yaw,high?.25:0);G.draw(0,5000);
      const shot=all=>{G.seeAll=all;G.draw(0,5000);const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,a=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,a);return [a,G.views.reduce((s,v)=>s+v.lo.count*v.lo.visible+(v.hi?v.hi.count*v.hi.visible:0),0),G.crowd.filter(n=>G.people[n.id].shown).length]};
      G.stale=true;shot(true);const A=shot(true),B=shot(false),off=(a,b)=>{let n=0;for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>24)n++;return +(n*400/a.length).toFixed(3)};
      out.push({seed,at:C.type,off:off(A[0],B[0]),parts:[A[1],B[1]],people:[G.crowd.length,B[2]]})}
    return out},seed)};
const r=(await Promise.all([2,3,10].map(job))).flat();await b.close();for(const q of r)console.log(JSON.stringify(q));
assert(!errs.length,errs[0]);const sum=k=>r.reduce((s,q)=>[s[0]+q[k][0],s[1]+q[k][1]],[0,0]);
assert(r.every(q=>q.off<.05),'the picture stays the same (percent of pixels that differ)');
const [a,c]=sum('parts'),[d,e]=sum('people');assert(c<a*.5&&e<d*.4,'most of what is out of view is skipped');console.log('ok',c+' of '+a+' parts',e+' of '+d+' people');
})().catch(e=>{console.error(e.message);process.exit(1)});
