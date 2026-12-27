// node test_cloth.js : loose garments against the body, themselves and each other, and what they do to the body. No GPU draws, a few seconds
const assert=require('assert'),{chromium}=require('playwright');
(async()=>{const b=await chromium.launch(),pg=await b.newPage({viewport:{width:320,height:180}}),errs=[];pg.on('pageerror',e=>errs.push(e.message));
  await pg.addInitScript(()=>{window.requestAnimationFrame=()=>0;for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'])WebGL2RenderingContext.prototype[k]=()=>{}});
  await pg.goto('file://'+__dirname+'/../index.html');await pg.waitForFunction(()=>window.game,null,{polling:50,timeout:30000});
  const r=await pg.evaluate(()=>{const G=game,o=G.me,base=Object.fromEntries(Object.entries(G.SLOTS).map(([k,s])=>[k,s[3]])),out={},wear=w=>{w={...base,...w};G.stage.trying=w;G.dress(o,w)},hyp=(p,i,q,j)=>Math.hypot(p[i]-q[j],p[i+1]-q[j+1],p[i+2]-q[j+2]);G.stage.on=true;G.stage.spin=false;
    const look=()=>{let inside=0,close=9,wrong=0,seen=0,sum=0,n=0;for(const f of o.flows){
        for(let e=0;e<f.ca.length;e++)if(!f.cs[e]){sum+=Math.abs(hyp(f.p,f.ca[e]*3,f.p,f.cb[e]*3)/f.cl[e]-1);n++}
        for(let i=f.X;i<f.N;i++)for(let j=i+1;j<f.N;j++)if(Math.hypot(f.flat[i][0]-f.flat[j][0],f.flat[i][1]-f.flat[j][1])>f.thick*2.2)close=Math.min(close,hyp(f.p,i*3,f.p,j*3)/f.thick);
        for(const c of o.body)for(let i=f.X;i<f.N;i++){const g=c.now,d=[3,4,5].map(e=>g[e]-g[e-3]),v=[0,1,2].map(e=>f.p[i*3+e]-g[e]),t=Math.max(0,Math.min(1,(v[0]*d[0]+v[1]*d[1]+v[2]*d[2])/(d[0]**2+d[1]**2+d[2]**2)));inside=Math.max(inside,c.r0+(c.r1-c.r0)*t-Math.hypot(...v.map((q,e)=>q-d[e]*t)))}}
      const O=o.flows.find(f=>f.over),I=o.flows.find(f=>f.fan);if(O&&I)for(let i=O.X;i<O.N;i++){let best=.14,b=-1;for(let j=0;j<I.N;j++){const d=hyp(O.p,i*3,I.p,j*3);if(d<best){best=d;b=j*3}}if(b<0)continue;seen++;if([0,1,2].reduce((s,e)=>s-(O.p[i*3+e]-I.p[b+e])*I.n[b+e],0)<-.02)wrong++}
      return {inside,close,wrong,seen,stretch:sum/n}};
    for(const [name,w,act] of [['stand',{neck:'scarf',back:'cape'},'stand'],['run',{neck:'scarf',back:'cape'},'run'],['jump',{neck:'scarf',back:'cape'},'jump'],['dash',{neck:'ribbon',back:'starcape',body:'poncho'},'dash'],['pack',{neck:'scarf',back:'pack'},'run'],['flag',{neck:'scarf',back:'flag'},'run']]){
      wear(w);G.stage.act=act;G.stage.t=0;const t={inside:0,close:9,wrong:0,seen:0,stretch:0};for(let i=0;i<150;i++){G.draw(1/60);if(i<40)continue;const q=look();t.inside=Math.max(t.inside,q.inside);t.close=Math.min(t.close,q.close);t.wrong+=q.wrong;t.seen+=q.seen;t.stretch=Math.max(t.stretch,q.stretch)}out[name]=t}
    // the other way round: with a cape on, the chest leans back and the hands are brushed aside. The clothes under it count too
    const pose=w=>{wear(w);G.stage.act='run';G.stage.t=0;o.ph=0;o.fresh=true;const l=[];for(let i=0;i<90;i++){G.draw(1/60);if(i>30)l.push([o.Q[4],o.P[12]-o.x,o.P[13]-o.y])}return l},bare=pose({neck:'none',back:'none'}),caped=pose({neck:'none',back:'cape'});
    out.lean=bare.reduce((s,q,i)=>s+Math.abs(q[0]-caped[i][0]),0)/bare.length;out.chest=(w=>{wear(w);return o.body[0].r0});out.thick=[out.chest({back:'cape'}),out.chest({back:'cape',body:'poncho'})];delete out.chest;
    // rough treatment: a slow computer, then being put somewhere else
    wear({neck:'scarf',back:'cape'});G.stage.act='dash';for(let i=0;i<60;i++)G.draw(.1);G.p.x+=60;G.p.ox=G.p.x;G.p.z-=300;G.p.oz=G.p.z;for(let i=0;i<30;i++)G.draw(1/30);out.rough=[...look().stretch.toFixed(3)].join('')*1;out.near=o.flows.every(f=>[...f.p].every(v=>Number.isFinite(v)&&Math.abs(v)<4));return out});
  console.log(JSON.stringify(r,(k,v)=>typeof v==='number'?+v.toFixed(3):v));
  for(const k of ['stand','run','jump','dash','pack','flag']){assert(r[k].inside<.05,k+': cloth stays out of the body');assert(r[k].close>.5,k+': cloth stays out of itself');assert(r[k].stretch<.12,k+': cloth keeps its size')}
  const met=['stand','run','jump'].map(k=>r[k]),sum=k=>met.reduce((s,q)=>s+q[k],0);assert(sum('seen')>1000&&sum('wrong')/sum('seen')<.04,'the scarf stays outside the cape: '+sum('wrong')+' of '+sum('seen'));      // together: standing alone gives too few contacts to judge
  assert(r.lean>.004,'a cape pulls on its wearer');assert(r.thick[1]>r.thick[0]+.15,'cloth lies on the poncho, not on the body under it');assert(r.rough<.15&&r.near);assert(!errs.length,errs[0]);await b.close();console.log('ok')})().catch(e=>{console.error(e.message);process.exit(1)});
