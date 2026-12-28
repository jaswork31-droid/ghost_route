// The race simulation for Node. There is only one copy of the rules: it is cut out of the game page itself, between two comments.
const fs=require('fs'),path=require('path');
const PAGE=path.join(__dirname,'index.html'), page=fs.readFileSync(PAGE,'utf8');
const from=page.indexOf('/* ---------- City generator.'),to=page.indexOf('/* ---------- Scene ---------- */');
if(from<0||to<from)throw Error('No simulation found in '+PAGE);
const make=new Function('env',`const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),{hypot,sin,cos,max,min,abs}=Math,{fx,toast,puff,track}=env,none=()=>{},onCrash=none,onKnock=none,onWipeout=none,onSolid=none,finish=none,playing_=()=>true,ICE=0;
${page.slice(from,to)}
return {openCourse,openWorld,worldStep,worldAt,newRunner,runStep,wire,carState,gateState,addGhost,phantomAt,trick,clipOf,throwClip,ghostAt,poseOf,packSnap,openSnap,makeLink,pilot,packIn,KEYBITS,HELD,KINDS,feats,ROOF,courseSum,regionCourse,ISLANDS,stands,openLife,piecesAt,discAt,WEAPONS,ARMS,ARMAT,ATTACKS,ITEMS,NODES,CRAFTS,TOOLS,tierOf,thingOf,FELL,SPOILS,PIECES,STATIONS,STACK,boxesOf,wrongPlace,canPay,FOES,QUESTS,FISH,questOf,castAt,EVENTS,HEARTS,waterAt,groundAt,free,goodCp,spotOf,boxesNear,makeLand,get land(){return land},DT,REC,RING,SPT,BURST,
  get net(){return net},get tick(){return tick},get boxes(){return boxes},get crowd(){return crowd},get finish(){return FINISH},get p(){return p},set p(v){p=v},get checkpoints(){return checkpoints}}`);
const COURSES=JSON.parse(fs.readFileSync(path.join(__dirname,'courses.json'),'utf8')).map((c,id)=>({...c,id,text:JSON.stringify(c.geo)}));
// one simulation per room: its own world, on its own copy of the course. course: the number of a race course, or the name of a region
function openSim(course,env={}){const none=()=>{},S=make({fx:none,toast:none,puff:none,track:none,...env});S.openCourse(typeof course==='string'?S.regionCourse(course,env.seed):JSON.parse(COURSES[course].text));return S}
const THINGS=openSim('haven'),{ISLANDS}=THINGS;      // the lists of things are the same in every simulation
/* The list of clothes and emotes, and what each one needs, is cut out of the page in the same way. Shapes and colours are only described there, so a stand-in for three.js is enough */
const c0=page.indexOf('const PALETTE='),c1=page.indexOf('/* ---------- End of the catalogue');if(c0<0||c1<c0)throw Error('No catalogue found in '+PAGE);
const nothing=new Proxy(function(){},{get:(_,k)=>k===Symbol.toPrimitive?()=>0:nothing,apply:()=>nothing,construct:()=>nothing});
const CATALOGUE=new Function('THREE',`const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),{hypot,sin,cos,max,min,abs}=Math;
${page.slice(c0,c1)}
return {SLOTS,EMOTES,needOf,count,meets}`)(nothing);
module.exports={PAGE,page,COURSES,ISLANDS,THINGS,CATALOGUE,openSim};
