// The race simulation for Node. There is only one copy of the rules: it is cut out of the game page itself, between two comments.
const fs=require('fs'),path=require('path');
const PAGE=path.join(__dirname,'index.html'), page=fs.readFileSync(PAGE,'utf8');
const from=page.indexOf('/* ---------- City generator.'),to=page.indexOf('/* ---------- Scene ---------- */');
if(from<0||to<from)throw Error('No simulation found in '+PAGE);
const make=new Function('env',`const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),{hypot,sin,cos,max,min,abs}=Math,{fx,toast,puff}=env,none=()=>{},onCrash=none,onKnock=none,onWipeout=none,onSolid=none,track=none,finish=none,playing_=()=>true,ICE=0;let feat;
${page.slice(from,to)}
return {openCourse,openWorld,worldStep,worldAt,newRunner,runStep,wire,carState,gateState,addGhost,phantomAt,trick,clipOf,throwClip,ghostAt,poseOf,makeLink,pilot,packIn,KEYBITS,HELD,KINDS,courseSum,regionCourse,ISLANDS,stands,DT,REC,RING,SPT,BURST,
  get net(){return net},get tick(){return tick},get crowd(){return crowd},get finish(){return FINISH},get p(){return p},set p(v){p=v},get checkpoints(){return checkpoints}}`);
const COURSES=JSON.parse(fs.readFileSync(path.join(__dirname,'courses.json'),'utf8')).map((c,id)=>({...c,id,text:JSON.stringify(c.geo)}));
// one simulation per room: its own world, on its own copy of the course. course: the number of a race course, or the name of a region
function openSim(course,env={}){const none=()=>{},S=make({fx:none,toast:none,puff:none,...env});S.openCourse(typeof course==='string'?S.regionCourse(course):JSON.parse(COURSES[course].text));return S}
const {ISLANDS}=openSim('haven');
module.exports={PAGE,page,COURSES,ISLANDS,openSim};
