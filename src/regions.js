/* ---------- The shared world: its islands ----------
   Data only, used by the server and by every browser. A region is a set of boxes in the same form as a race course, so everything that
   works on a course (physics, drawing, the fingerprint check) works here. To add a region, add an entry and a portal that leads to it.
   shrines: [x,y,z], the first is where newcomers arrive; the last one you touched is where a fall puts you back.
   hearth: a fire with seats round it, where anybody may sit down.
   pools: water to swim in; x, z, w, l its middle and size, y the surface, d how deep. lights: [x,y,z], found once by each player. chests: sealed ones open only while the bridge of light stands
   bells: ring all of them in time and the bridge (x,z,w,l,y) appears. secrets: places worth finding. ring: where players may punch each other. foes: [kind of FOES, x,y,z of its home]
   people: somebody to talk to. talk is a list of [need, pages]; you hear the first whose need you have not met yet, and the last has none
   events: names from EVENTS, with shower: [x0,x1,z0,z1] fields where embers fall and den: where a swarm comes up
   portals: to is 'race' or 'region:<id>'; yaw is the way it faces */
const WIDE=150;                                      // half the width of a region; nobody can go further out
const ISLANDS={
  haven:{name:'First Light',
    shrines:[[0,0,22],[-25,13,-21],[0,0,-60],[90,4,0],[-72,-2,-20],[-8,0,60],[36,.5,84]],
    hearth:[18,0,-12],
    pools:[{x:0,z:84,w:28,l:28,y:-.3,d:5.7}],
    lights:[[-17,7,-8],[0,1,-40],[14,1,-88],[44,2,8],[82,7.4,-8],[94,11,-8],[-76,-1,-31],[34,8.2,-72.5],[66,2,-51],[0,-4.6,84],[28,1,-24],[76,8.2,72],[16,5.2,18],[-73,1,20]],
    chests:[{x:79,y:1,z:99},{x:-71,y:0,z:28,sealed:true,embers:20},{x:8,y:-6,z:93}],
    bells:[{x:-28,y:13,z:-24},{x:63,y:2.5,z:6},{x:-42,y:-.5,z:3}],bridge:{x:-46,z:24,w:28.4,l:4,y:0},
    secrets:[{id:'nook',name:'The Drowned Nook',x:8,y:-5.5,z:93,r:3},{id:'wall',name:'The Top of the Long Wall',x:40,y:7,z:-72.5,r:3}],
    foes:[['burr',58,1,92],['burr',72,1,88],['burr',66,1,76]],
    events:['shower'],shower:[[-28,28,-24,32],[-15,15,-88,-56]],
    people:[
      {name:'Wick',x:13,y:0,z:-9.4,yaw:-.9,wear:{head:'mushroom',main:'sage',neck:'short'},talk:[['lights:5',['Welcome to First Light. Sit down whenever you like: the fire mends you, and so do the shrines.','Small lights hang about these islands. Some are high, some are under water. Bring back five and I will have more to say.']],['finds:1',['Five lights! They suit you.','Look at the lake in the south some time. I do not mean the top of it.']],['',['You know these islands better than I do now. Come and sit.']]]},
      {name:'Pim',x:-10.6,y:0,z:-12,yaw:-1.6,wear:{head:'cat',main:'sky',back:'none'},talk:[['chests:1',['See the cliff? Jump at it and keep pushing. You get about eight metres before your hands give up, so rest on the ledge.','There are three bells: one up here, one on the small islands in the east, one just west of us. Ring all three within forty seconds and look west.']],['',['You found a chest! There is one more for every place that looks too far to reach.']]]},
      {name:'Sable',x:23.6,y:0,z:76,yaw:2.4,wear:{head:'fox',main:'plum',back:'none'},talk:[['embers:10',['Burrs live over there. Q is a punch. At a full run, or out of a dash or a dive, it hits twice as hard.','They curl up before they jump. Dash, slide or dive at that moment and they go straight past you.']],['',['Ten embers. Good hands. There are kites and a warden in High Reach, through the blue gate.']]]}],
    portals:[{to:'race',name:'Ghost Route',x:0,y:0,z:-80,yaw:0},{to:'region:reach',name:'High Reach',x:-84,y:-2,z:-20,yaw:Math.PI/2}],
    build({isle,cliff,ruin,put}){
      isle(0,4,64,64,0);                             // the meadow, with a cliff to climb and a tower to glide from
      cliff(-23,-16,18,24,-.4,6);cliff(-25,-21,10,10,5.6,13);
      put('span',0,-40,6,24,-.6,0);isle(0,-72,36,40,0);
      isle(44,8,10,10,1);isle(60,3,12,10,2.5);isle(86,0,28,28,4);put('canopy',82,-8,4.4,4,6.1,6.3);cliff(94,-8,7,8,3.6,10);
      isle(-76,-20,28,28,-2);isle(-54,-2,9,9,-1);isle(-41,2,8,8,-.5);
      ruin(34,-72.5,28,1,-4,7);isle(60,-70,20,16,0);isle(66,-49,10,10,1);isle(72,-28,10,10,2.5);      // a wall to run along, then a way round to the garden
      ruin(16,18,1.2,1.2,0,4);ruin(16,12,1.2,1.2,0,2.6);ruin(-12,20,1.2,1.2,0,3.4);
      ruin(18,-15.4,3,.8,0,.42);ruin(18,-8.6,3,.8,0,.42);ruin(14.6,-12,.8,3,0,.42);ruin(21.4,-12,.8,3,0,.42);
      put('span',0,45,6,20,-.6,0);isle(0,62,56,16,0);isle(0,106,56,16,0);isle(-21,84,14,28,0);isle(21,84,14,28,0);put('ruin',0,84,30,30,-7.2,-6);      // a lake: four banks round a basin
      ruin(-14.5,84,1,30,-6,-1.6);ruin(14.5,84,1,30,-6,-1.6);ruin(0,69.5,28,1,-6,-1.6);ruin(0,98.5,28,1,-6,-1.6);ruin(8,93,9,8,-3.2,-2.7);
      isle(36,84,7,7,.5);isle(64,84,40,40,1);cliff(76,72,12,12,.6,7);isle(-68,24,16,16,0)}},
  reach:{name:'High Reach',
    shrines:[[0,0,12],[0,7,-58],[52,-3,-40]],
    ring:{x:8,y:0,z:-8,r:6},
    lights:[[0,2.5,-33],[0,8,-64],[60,-2,-48],[34,-.5,-16],[-13,6,8],[14,6.2,-6],[0,3,-91],[88,-2,-50]],
    chests:[{x:94,y:-3,z:-50,embers:20},{x:0,y:2,z:-93}],
    secrets:[{id:'eyrie',name:'The Far Side of the Tower',x:0,y:2,z:-92,r:4}],
    foes:[['kite',34,-1.5,-14],['kite',0,1.5,-33],['warden',84,-3,-42]],
    events:['shower','swarm'],shower:[[-19,19,-19,19],[41,63,-51,-29]],den:[84,-3,-34],
    people:[{name:'Orrin',x:-6,y:0,z:7,yaw:-2.2,wear:{head:'pilot',main:'gold',back:'none'},talk:[['chests:3',['High Reach. Mind the kites: they hang back, then swoop. Jump and punch, or step aside.','The warden in the east lifts its arms before it hits the ground. Be in the air when it lands.']],['',['The ring by the pillars is for friends who want to spar. Step in together, and step out to stop.']]]}],
    portals:[{to:'region:haven',name:'First Light',x:0,y:0,z:18,yaw:0}],
    build({isle,cliff,ruin}){
      isle(0,0,40,40,0);isle(0,-33,12,12,1.5);cliff(0,-58,16,16,-4,7,false);isle(52,-40,24,24,-3);isle(34,-14,10,10,-1.5);
      ruin(-14,-6,1.2,1.2,0,5);ruin(14,-6,1.2,1.2,0,5);cliff(-13,8,10,12,-.4,5);isle(84,-40,26,26,-3);isle(0,-92,8,8,2)}},
};
function regionCourse(id){
  const R=ISLANDS[id],boxes=[],put=(kind,x,z,w,l,y0,y1,o)=>boxes.push({x0:x-w/2,x1:x+w/2,y0,y1,z0:z-l/2,z1:z+l/2,kind,...o});
  const ruin=(x,z,w,l,y0,y1)=>put('ruin',x,z,w,l,y0,y1);
  R.build({put,ruin,isle:(x,z,w,l,y)=>put('isle',x,z,w,l,y-1.6,y),cliff:(x,z,w,l,y0,y1,on=true)=>put('isle',x,z,w,l,y0,y1,{on})});
  for(const q of R.portals){const c=Math.abs(Math.cos(q.yaw))>.5,at=(o,w,y0,y1)=>c?ruin(q.x+o,q.z,w,1.2,y0,y1):ruin(q.x,q.z+o,1.2,w,y0,y1);at(-3.2,1.2,q.y,q.y+5.4);at(3.2,1.2,q.y,q.y+5.4);at(0,8.6,q.y+5.4,q.y+6.6)}
  return {boxes,paths:[],movers:[],drives:[],plates:[],walkers:[],checkpoints:R.shrines.map(([x,y,z])=>[x,y,-z]),FINISH:1e9,rain:false,awnings:[]};
}
const stands=q=>[q.x,q.y,q.z].every(Number.isFinite)&&abs(q.x)<WIDE&&abs(q.z)<WIDE&&free(q.x,q.y+.05,q.z,TALL)&&abs(groundAt(q.x,q.z,q.y+.3)-q.y)<.4;   // can somebody be put back here?
