// A fingerprint of the race physics: scripted runners take every route of every course, and every 30th tick of all of them is hashed.
// The world's own movement must never change this number.  node test/race_print.js
const {COURSES,openSim}=require('../sim');
module.exports=()=>{let h=0;const add=v=>{h=Math.imul(h^Math.round(v*1e4),16777619)>>>0};
  COURSES.forEach((c,i)=>{for(const route of ['street','high','cut']){const S=openSim(i);S.openWorld({seed:c.seed,mode:'race'});const o=S.newRunner(),go=S.pilot([[-50,0,''],...c.plans[route]]);
    for(let t=1;t<120*60&&!o.finished;t++){S.worldStep();S.p=o.p;const w=go();S.runStep(o,S.packIn(1|(w.jump?16:0)|(w.slide?32:0)|(w.jumpP?64:0)|(w.slideP?256:0)|(t%311===0?128:0),Math.atan2(-w.wx,-w.wz),0));if(t%30===0)for(const v of [o.p.x,o.p.y,o.p.z,o.p.vx,o.p.vy,o.p.vz])add(v)}
    add(o.falls);add(o.p.z)}});
  return h};
if(require.main===module)console.log(module.exports());
