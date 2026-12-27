// node build_courses.js : rebuilds courses.json out of index.html (needs Playwright). Run it whenever the city generator changes, or the server and the page will disagree
const {chromium}=require('playwright'),fs=require('fs');
const PICK=[["The Windworks", 2, "busy"], ["Lantern Row", 15, "rush"], ["Chimney Walk", 7, "calm"], ["The Rainhouse", 10, "calm"], ["Red Light Run", 8, "busy"], ["Old Town Loop", 19, "calm"], ["Crane's End", 12, "rush"], ["Crossroads", 18, "rush"],
  ["Cloudstep", 3, "sky"], ["The Broken Span", 6, "sky"], ["Driftwater", 30, "sky"], ["Skyspire", 9, "sky"]];     // only ever add at the end: records are kept by position;
(async()=>{const b=await chromium.launch(),out=[];
const work=async l=>{const pg=await b.newPage({viewport:{width:160,height:90}});await pg.addInitScript(()=>{for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'])WebGL2RenderingContext.prototype[k]=()=>{}});
 await pg.goto('file://'+__dirname+'/index.html');await pg.waitForFunction(()=>window.game&&!document.getElementById('play').disabled);await pg.evaluate(()=>window.__skip=true);
 for(const [i,[name,seed,level]] of l){const c=await pg.evaluate(([seed,level])=>{const G=game,t0=performance.now();G.loadCity(seed,level);const load=performance.now()-t0,o={types:G.chunks.slice(1,-1).map(c=>c.type),geo:G.packCourse(),sum:G.courseSum(),starts:G.chunks.slice(1,-1).map(c=>c.d0),stars:G.stars,plans:Object.fromEntries(['street','high','cut'].map(k=>[k,G.chunks.flatMap(c=>c.plans[k])])),bots:{},times:{},load};
  o.geo=JSON.parse(JSON.stringify(o.geo));
  for(const route of ['street','high','cut']){G.save.runs.length=0;G.save.best=null;G.newRun();G.crowd.length=0;for(const m of G.movers)if(m.path){m.cz=1e4;m.path={p:[[500,500],[500,501]],len:.5}}
   const plan=G.chunks.flatMap(c=>c.plans[route].slice());plan.unshift([-50,0,'']);const step=G.pilot(plan);
   for(let t=0;t<120*150&&!G.state.finished;t++)G.step(step());o.times[route]=G.state.finished?+(G.state.tick/120).toFixed(2):null;o.falls=(o.falls||'')+G.state.falls;o.bots[route]=G.save.runs[0]||null;G.loadCity(seed,level)}
  return o},[seed,level]);out[i]={name,seed,level,...c}}};
const jobs=PICK.map((c,i)=>[i,c]);await Promise.all([0,1,2].map(k=>work(jobs.filter((_,i)=>i%3===k))));await b.close();
for(const c of out)console.log(c.name,c.seed,c.level,c.geo.rain?'rain':'dry',c.types.map(t=>t.slice(0,4)).join(),JSON.stringify(c.times),c.falls,JSON.stringify(c.geo).length,Math.round(c.load)+'ms');
fs.writeFileSync(__dirname+'/courses.json',JSON.stringify(out.map(({load,falls,...c})=>c)))})();
