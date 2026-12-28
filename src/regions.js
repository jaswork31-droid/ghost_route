/* ---------- The shared world: its islands ----------
   Data only, used by the server and by every browser. A region is a set of boxes in the same form as a race course, so everything that
   works on a course (physics, drawing, the fingerprint check) works here. To add a region, add an entry and a portal that leads to it.
   shrines: [x,y,z], the first is where newcomers arrive; the last one you touched is where a fall puts you back.
   hearth: a fire with seats round it, where anybody may sit down.
   pools: water to swim in; x, z, w, l its middle and size, y the surface, d how deep. lights: [x,y,z], found once by each player. chests: sealed ones open only while the bridge of light stands
   bells: ring all of them in time and the bridge (x,z,w,l,y) appears. secrets: places worth finding. ring: where players may punch each other. foes: [kind of FOES, x,y,z of its home]
   people: somebody to talk to. talk is a list of [need, pages]; you hear the first whose need you have not met yet, and the last has none
   events: names from EVENTS, with shower: [x0,x1,z0,z1] fields where embers fall and den: where a swarm comes up
   nodes: [kind of NODES, x,y,z]; stations: [kind of STATIONS, x,y,z, quarter turns]
   plot: the ground where pieces may be placed (x0,x1,z0,z1,y, h high), how many it holds (limit) and how many one player may add (each). own: every player has an island of this kind. one: there is only ever one copy, because what is built there is shared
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
    foes:[['crab',58,1,92],['drone',72,1,88],['puffer',66,1,78],['leech',69.4,4,72],['leech',76,4,78.6],['drone',56,1,74],['crab',68,0,-70]],
    events:['shower'],shower:[[-28,28,-24,32],[-15,15,-88,-56]],
    stations:[['bench',26,0,2,1]],nodes:[['tree',-8,0,-20],['tree',6,0,-24],['tree',-28,0,8],['tree',10,0,-66],['bush',-6,0,30],['bush',22,0,-22],['bush',-10,0,-70],['bush',-66,-2,-12],['rock',29,0,-20],['rock',12,0,-82],['rock',-84,-2,-30],['rock',56,1,76],['rock',80,1,90],['geode',92,4,8],['flower',72,1,94]],
    people:[
      {name:'Marlo',x:-18,y:0,z:84,yaw:-1.57,wear:{head:'rainhat',main:'dusk',neck:'short',back:'none'},talk:[['',['The water is good today. It is good every day, that is the trouble with it: you never get up and leave.']]]},
      {name:'Wick',x:13,y:0,z:-9.4,yaw:-.9,wear:{head:'mushroom',main:'sage',neck:'short'},talk:[['lights:5',['Welcome to First Light. Sit down whenever you like: the fire mends you, and so do the shrines.','Small lights hang about these islands. Some are high, some are under water. Bring back five and I will have more to say.']],['finds:1',['Five lights! They suit you.','Look at the lake in the south some time. I do not mean the top of it.']],['',['You know these islands better than I do now. Come and sit.']]]},
      {name:'Pim',x:-10.6,y:0,z:-12,yaw:-1.6,wear:{head:'cat',main:'sky',back:'none'},talk:[['chests:1',['See the cliff? Jump at it and keep pushing. You get about eight metres before your hands give up, so rest on the ledge.','There are three bells: one up here, one on the small islands in the east, one just west of us. Ring all three within forty seconds and look west.']],['',['You found a chest! There is one more for every place that looks too far to reach.']]]},
      {name:'Sable',x:23.6,y:0,z:76,yaw:2.4,wear:{head:'fox',main:'plum',back:'none'},talk:[['embers:10',['Crabs, drones and leeches live over there. {ghost} is a punch. At a full run, or out of a dash or a dive, it hits twice as hard.','They draw back before they strike. Dash, slide or dive at that moment and they go straight past you.','And keep away from the round ones with spikes. When they swell up, run.']],['',['Ten embers. Good hands. Harder ones live in High Reach, through the blue gate, and the worst of all beyond that.']]]}],
    portals:[{to:'race',name:'Ghost Route',x:0,y:0,z:-80,yaw:0},{to:'region:reach',name:'High Reach',x:-84,y:-2,z:-20,yaw:Math.PI/2},{to:'region:home',name:'Your island',x:29,y:0,z:26,yaw:Math.PI/2},{to:'region:commons',name:'The Commons',x:-29,y:0,z:26,yaw:Math.PI/2},{to:'region:wilds',name:'The Endless Land',x:30,y:0,z:12,yaw:Math.PI/2}],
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
    shrines:[[0,0,12],[0,7,-58],[52,-3,-40],[-27,-1,-30]],
    ring:{x:8,y:0,z:-8,r:6},
    lights:[[0,2.5,-33],[0,8,-64],[60,-2,-48],[34,-.5,-16],[-13,6,8],[14,6.2,-6],[0,3,-91],[88,-2,-50]],
    chests:[{x:94,y:-3,z:-50,embers:20},{x:0,y:2,z:-93},{x:-65,y:-2,z:-50,embers:30}],
    secrets:[{id:'eyrie',name:'The Far Side of the Tower',x:0,y:2,z:-92,r:4}],
    foes:[['aerobat',34,-1.5,-14],['hawk',0,1.5,-33],['golem',86,-3,-44],['spitter',58,-3,-34],['sharpshooter',46,-3,-46],['mantis',-9,5,3],['drone',12,0,10],['drone',-10,0,-14],['colossus',-52,-2,-36]],
    events:['shower','swarm'],shower:[[-19,19,-19,19],[41,63,-51,-29]],den:[84,-3,-34],
    nodes:[['ore',46,-3,-48],['ore',60,-3,-32],['ore',14,0,-16],['ore',92,-3,-32],['geode',-15,0,-15],['geode',44,-3,-32],['geode',76,-3,-50],['rock',16,0,14],['rock',58,-3,-50],['tree',-8,0,-16],['bush',-4,0,-16],['flower',-3,7,-63],['flower',3,2,-90]],
    people:[{name:'Orrin',x:-6,y:0,z:7,yaw:-2.2,wear:{head:'pilot',main:'gold',back:'none'},talk:[['chests:3',['High Reach. Mind the hawk: it hangs back, then dives. Step aside and hit it while it is low.','The golem in the east lifts its fists before it hits the ground. Be in the air when they land.','The purple one with the tentacles spits orbs that turn into platforms. Use them.']],['',['The ring by the pillars is for friends who want to spar. Step in together, and step out to stop.','The gate in the west leads to the Broken Crown. Something large and black flies there. Do not go alone unless you must.']]]}],
    portals:[{to:'region:haven',name:'First Light',x:0,y:0,z:18,yaw:0},{to:'region:crown',name:'The Broken Crown',x:-17.5,y:0,z:-10,yaw:Math.PI/2}],
    build({isle,cliff,ruin}){
      isle(0,0,40,40,0);isle(0,-33,12,12,1.5);cliff(0,-58,16,16,-4,7,false);isle(52,-40,24,24,-3);isle(34,-14,10,10,-1.5);
      ruin(-14,-6,1.2,1.2,0,5);ruin(14,-6,1.2,1.2,0,5);cliff(-13,8,10,12,-.4,5);isle(84,-40,26,26,-3);isle(0,-92,8,8,2);
      isle(-27,-30,8,8,-1);isle(-52,-36,34,34,-2);for(const [x,z,h] of [[-64,-26,4],[-42,-24,2.6],[-62,-44,2],[-42,-48,5]])ruin(x,z,2,2,-2,h-2)}},      // the west: where the Colossus sleeps
  crown:{name:'The Broken Crown',
    shrines:[[0,0,44],[-52,1,-20],[52,1,-20]],
    lights:[[0,.6,28],[-52,7,-31],[59,2,-12],[0,1.2,-72],[-20,8.2,-52],[20,8.2,-52]],
    chests:[{x:0,y:0,z:-74,embers:40},{x:-58,y:1,z:-28,embers:20},{x:58,y:1,z:-28,embers:20}],
    secrets:[{id:'throne',name:'The Empty Throne',x:0,y:0,z:-73,r:4}],
    foes:[['wyvern',0,0,-42],['hunter',-46,1,-14],['wisp',-56,1,-24],['sentinel',54,1,-24],['golem',46,1,-14],['sharpshooter',0,0,2],['hunter',8,0,8],['aerobat',-8,0,14]],
    events:['shower'],shower:[[-24,24,-64,-20],[-10,10,34,50]],
    nodes:[['ore',-61,1,-14],['ore',61,1,-28],['geode',-61,1,-28],['geode',61,1,-14],['geode',-20,0,-64],['flower',22,0,-62],['flower',-60,1,-21],['rock',11,0,48],['bush',-11,0,40]],
    people:[{name:'Ivo',x:-6,y:0,z:47,yaw:-.7,wear:{head:'wizard',main:'cream',neck:'short',back:'none'},talk:[['beat:wyvern',['The Broken Crown. The Obsidian Wyvern sleeps above the ring of pillars, and it does not sleep deeply.','It throws itself down, then it breathes fire, and so on in turn. The pillars stop the fire. Hit it when it is low and tired.','West of here something hides behind your back, and in the east a machine draws a line in the air. Be off that line when it lights up.']],['',['You brought it down. It will be back, they always are. So will you, I think.']]]}],
    portals:[{to:'region:reach',name:'High Reach',x:0,y:0,z:51,yaw:0},{to:'region:court',name:'The Hollow Court',x:11.4,y:0,z:42,yaw:Math.PI/2}],
    build({isle,cliff,ruin}){
      isle(0,44,26,20,0);isle(0,8,22,30,0);isle(0,28,6,8,-.5);isle(0,-42,56,56,0);isle(-52,-20,24,24,1);isle(52,-20,24,24,1);isle(-34,-10,8,6,0);isle(34,-10,8,6,0);isle(0,-10,8,6,-.4);isle(0,-72,16,12,0);
      for(let i=0;i<8;i++){const a=i*Math.PI/4+.39;ruin(Math.cos(a)*19,-42+Math.sin(a)*19,2.2,2.2,0,i%3?9:5)}
      cliff(-20,-52,7,7,-.4,7);cliff(20,-52,7,7,-.4,7);ruin(-52,-31,10,1.2,.6,6);ruin(-46,-24,1.2,6,1,3.4);ruin(58,-20,1.2,7,1,3.6);ruin(50,-28,5,1.2,1,3);ruin(-4,-76.5,1,1,0,5);ruin(4,-76.5,1,1,0,5);ruin(0,-77,5,1,0,3)}},
  court:{name:'The Hollow Court',
    shrines:[[0,0,16]],lights:[[0,1,2],[-24,1.2,-8],[24,1.2,-8],[-24,1.2,-52],[24,1.2,-52]],
    chests:[{x:0,y:0,z:-54,embers:40}],secrets:[],events:['shower'],shower:[[-26,26,-56,-4]],
    foes:[['queen',0,0,-32],['wisp',-19,0,-12],['wisp',19,0,-12]],
    nodes:[['geode',-25,0,-30],['geode',25,0,-30],['flower',-6,0,-55],['flower',6,0,-55]],people:[],
    portals:[{to:'region:crown',name:'The Broken Crown',x:0,y:0,z:23,yaw:0}],
    build({isle,ruin}){isle(0,17,16,20,0);isle(0,2.5,6,10,0);isle(0,-30,56,56,0);for(let i=0;i<6;i++){const s=i%2*2-1;ruin(s*(13+(i>>1)*2),-18-(i>>1)*12,2.4,2.4,0,[7,3,9][i>>1])}ruin(-6,-57,1.4,1.4,0,8);ruin(6,-57,1.4,1.4,0,8);ruin(0,-57.4,6,1,0,4)}},
  wilds:{name:'The Endless Land',one:true,land:48,   // made by makeLand as somebody comes near. Everybody online shares this one seed; alone you choose your own
    shrines:[[0,4,0]],lights:[],chests:[],secrets:Object.entries(WONDERS.KINDS).map(([id,[name]])=>({id,name})),people:[],events:[],stations:[['bench',7,4,13,1]],      // the first landmark of each kind counts as a find; where they are follows from the seed
    portals:[{to:'region:haven',name:'First Light',x:0,y:4,z:21,yaw:0}],
    build(){}},
  commons:{name:'The Commons',one:true,plot:{x0:-32,x1:32,z0:-34,z1:24,y:0,h:30,limit:500,each:60},
    shrines:[[0,0,28]],lights:[[0,4,-52],[-56,2,-8],[56,2,8],[-30,1,30],[30,1,30],[0,1,-34.5]],
    stations:[['bench',11,0,30,2],['forge',18,0,30,2],['altar',25,0,30,0]],nodes:[['tree',-46,1,-6],['tree',-54,1,-2],['tree',-46,1,6],['tree',-55,1,8],['bush',-50,1,-9],['bush',-50,1,3],['bush',-57,1,3],['rock',44,1,-8],['rock',52,1,-3],['rock',45,1,4],['ore',56,1,-8],['ore',56,1,2],['geode',50,1,9],['flower',2,3,-54]],
    chests:[],secrets:[],events:[],people:[{name:'Tamsin',x:-9,y:0,z:29,yaw:-.6,wear:{head:'knight',main:'dusk',neck:'short',back:'none'},talk:[['made:1',['This ground belongs to everybody. Wood and plants grow in the west, stone, metal and crystals in the east. The benches are over there.','Press {bag} to see your bag and what you can make. Press {build} to build. Whatever you put down stays, and only you can take it away again.','If you trust your friends with it, you can say so on the Home page of your bag.']],['',['Look at what everybody has made of the place. There is room for more.']]]}],
    portals:[{to:'region:haven',name:'First Light',x:0,y:0,z:33.6,yaw:0}],
    build({isle}){isle(0,0,72,72,0);isle(-50,0,20,24,1);isle(50,0,20,24,1);isle(0,-52,10,10,3)}},
  home:{name:'Home island',own:true,plot:{x0:-24,x1:24,z0:-24,z1:24,y:0,h:30,limit:250,each:250},
    shrines:[[0,0,16]],lights:[],chests:[],secrets:[],events:[],people:[],stations:[],nodes:[['tree',33,1,-12],['tree',40,1,-4],['bush',32,1,-4],['rock',40,1,-12]],
    portals:[{to:'region:haven',name:'First Light',x:0,y:0,z:22.5,yaw:0}],
    build({isle}){isle(0,0,52,52,0);isle(36,-8,14,14,1)}},
};
function regionCourse(id,seed){                       // seed: which land, for a region that is endless
  const R=ISLANDS[id],boxes=[],put=(kind,x,z,w,l,y0,y1,o)=>boxes.push({x0:x-w/2,x1:x+w/2,y0,y1,z0:z-l/2,z1:z+l/2,kind,...o});
  const ruin=(x,z,w,l,y0,y1)=>put('ruin',x,z,w,l,y0,y1);
  R.build({put,ruin,isle:(x,z,w,l,y)=>put('isle',x,z,w,l,y-1.6,y),cliff:(x,z,w,l,y0,y1,on=true)=>put('isle',x,z,w,l,y0,y1,{on})});
  for(const q of R.portals){const c=Math.abs(Math.cos(q.yaw))>.5,at=(o,w,y0,y1)=>c?ruin(q.x+o,q.z,w,1.2,y0,y1):ruin(q.x,q.z+o,1.2,w,y0,y1);at(-3.2,1.2,q.y,q.y+5.4);at(3.2,1.2,q.y,q.y+5.4);at(0,8.6,q.y+5.4,q.y+6.6)}
  for(const [k,x,y,z,r=0] of R.stations||[])for(const b of boxesOf({kind:k,x:x*2,y:y*4,z:z*2,r}))boxes.push({...b,kind:'set'});
  if(R.land)return {boxes:[],land:makeLand(seed??R.land,boxes),paths:[],movers:[],drives:[],plates:[],walkers:[],checkpoints:R.shrines.map(([x,y,z])=>[x,y,-z]),FINISH:1e9,rain:false,awnings:[]};
  return {boxes,paths:[],movers:[],drives:[],plates:[],walkers:[],checkpoints:R.shrines.map(([x,y,z])=>[x,y,-z]),FINISH:1e9,rain:false,awnings:[]};
}
const stands=q=>[q.x,q.y,q.z].every(Number.isFinite)&&max(abs(q.x),abs(q.z))<(land?land.EDGE:WIDE)&&(boxesNear(q.x,q.z),true)&&free(q.x,q.y+.05,q.z,TALL)&&abs(groundAt(q.x,q.z,q.y+.3)-q.y)<.4;   // can somebody be put back here?
