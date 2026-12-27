// node test_town.js: generated pedestrians and rainy cities (test.js covers the rest)
const assert=require('assert'),{chromium}=require('playwright');
(async()=>{
  const b=await chromium.launch(),pg=await b.newPage({viewport:{width:160,height:90}}),errs=[];pg.on('pageerror',e=>errs.push(e.message));
  await pg.addInitScript(()=>{window.requestAnimationFrame=()=>0});await pg.goto('file://'+__dirname+'/../index.html');await pg.waitForFunction(()=>window.game,null,{timeout:15000,polling:50});
  // ---- every pedestrian is their own low-poly model, and rain belongs to the seed
  const folk=await pg.evaluate(()=>{const G=game,o={},tiles=()=>{const g=G.townArt.image.getContext('2d');return G.folk.map((_,i)=>g.getImageData(i%16*64,(i/16|0)*64,64,64).data.join().split(',').reduce((h,v)=>Math.imul(h,31)+ +v|0,7))};
    G.loadCity(5,'rush');o.n=G.folk.length;o.crowd=G.crowd.length;o.tris=[Math.min(...G.townTris),Math.max(...G.townTris),G.townTris.reduce((a,b)=>a+b)/o.n];const a=tiles();o.faces=new Set(a).size;o.builds=new Set(G.folk.map(L=>[L.wide,L.head,L.jaw,L.nose].join())).size;
    G.loadCity(6,'rush');o.other=tiles().filter((h,i)=>h===a[i]).length;G.loadCity(5,'rush');o.again=tiles().join()===a.join();
    const wetN=[...Array(400)].filter((_,i)=>G.rainy(i+1)).length/400,glide=seed=>{G.loadCity(seed,'calm');G.save.runs.length=0;G.newRun();const I={wx:0,wz:-1,fx:0,fz:-1,fy:0};for(let i=0;i<60;i++)G.step(I);const z=G.p.z,turn=[];for(let i=0;i<150;i++)G.step({...I,wz:0,slide:true});const far=z-G.p.z,v=-G.p.vz;
      G.newRun();for(let i=0;i<60;i++)G.step(I);for(let i=0;i<60;i++)G.step({...I,wx:1,wz:0,slide:true});return {rain:G.rain,key:G.key,far,v,side:G.p.x}};
    o.wetShare=wetN;o.dry=glide(4);o.wet=glide(3);return o});
  console.log(JSON.stringify(folk));
  assert(folk.n===folk.crowd&&folk.faces===folk.n&&folk.builds===folk.n&&folk.other===0&&folk.again,'everyone looks different, and the same city always has the same people');
  assert(folk.tris[0]>=255&&folk.tris[1]<=345&&Math.abs(folk.tris[2]-300)<15,'pedestrians stay near 300 triangles');
  assert(folk.wetShare>.25&&folk.wetShare<.45&&!folk.dry.rain&&folk.wet.rain&&folk.wet.key.endsWith(':rain'),'about a third of the cities are rainy, with runs of their own');
  assert(folk.wet.far>folk.dry.far*1.1&&21-folk.wet.v<(21-folk.dry.v)/3&&folk.wet.side<folk.dry.side*.7,'wet slides run longer, keep more speed and turn wider');
  assert.deepEqual(errs,[]);await b.close();console.log('ok');
})().catch(e=>{console.error(e.message);process.exit(1)});
