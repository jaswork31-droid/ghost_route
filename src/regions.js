/* ---------- The shared world: its islands ----------
   Data only, used by the server and by every browser. A region is a set of boxes in the same form as a race course, so everything that
   works on a course (physics, drawing, the fingerprint check) works here. To add a region, add an entry and a portal that leads to it.
   shrines: [x,y,z], the first is where newcomers arrive; the last one you touched is where a fall puts you back.
   hearth: a fire with seats round it, where anybody may sit down.
   portals: to is 'race' or 'region:<id>'; yaw is the way it faces */
const WIDE=150;                                      // half the width of a region; nobody can go further out
const ISLANDS={
  haven:{name:'First Light',
    shrines:[[0,0,22],[-25,13,-21],[0,0,-60],[90,4,0],[-72,-2,-20]],
    hearth:[18,0,-12],
    portals:[{to:'race',name:'Ghost Route',x:0,y:0,z:-80,yaw:0},{to:'region:reach',name:'High Reach',x:-84,y:-2,z:-20,yaw:Math.PI/2}],
    build({isle,cliff,ruin,put}){
      isle(0,4,64,64,0);                             // the meadow, with a cliff to climb and a tower to glide from
      cliff(-23,-16,18,24,-.4,6);cliff(-25,-21,10,10,5.6,13);
      put('span',0,-40,6,24,-.6,0);isle(0,-72,36,40,0);
      isle(44,8,10,10,1);isle(60,3,12,10,2.5);isle(86,0,28,28,4);put('canopy',82,-8,4.4,4,6.1,6.3);cliff(94,-8,7,8,3.6,10);
      isle(-76,-20,28,28,-2);isle(-54,-2,9,9,-1);isle(-41,2,8,8,-.5);
      ruin(34,-72.5,28,1,-4,7);isle(60,-70,20,16,0);isle(66,-49,10,10,1);isle(72,-28,10,10,2.5);      // a wall to run along, then a way round to the garden
      ruin(16,18,1.2,1.2,0,4);ruin(16,12,1.2,1.2,0,2.6);ruin(-12,20,1.2,1.2,0,3.4);
      ruin(18,-15.4,3,.8,0,.42);ruin(18,-8.6,3,.8,0,.42);ruin(14.6,-12,.8,3,0,.42);ruin(21.4,-12,.8,3,0,.42)}},
  reach:{name:'High Reach',
    shrines:[[0,0,12],[0,7,-58],[52,-3,-40]],
    portals:[{to:'region:haven',name:'First Light',x:0,y:0,z:18,yaw:0}],
    build({isle,cliff,ruin}){
      isle(0,0,40,40,0);isle(0,-33,12,12,1.5);cliff(0,-58,16,16,-4,7,false);isle(52,-40,24,24,-3);isle(34,-14,10,10,-1.5);
      ruin(-14,-6,1.2,1.2,0,5);ruin(14,-6,1.2,1.2,0,5);cliff(-13,8,10,12,-.4,5)}},
};
function regionCourse(id){
  const R=ISLANDS[id],boxes=[],put=(kind,x,z,w,l,y0,y1,o)=>boxes.push({x0:x-w/2,x1:x+w/2,y0,y1,z0:z-l/2,z1:z+l/2,kind,...o});
  const ruin=(x,z,w,l,y0,y1)=>put('ruin',x,z,w,l,y0,y1);
  R.build({put,ruin,isle:(x,z,w,l,y)=>put('isle',x,z,w,l,y-1.6,y),cliff:(x,z,w,l,y0,y1,on=true)=>put('isle',x,z,w,l,y0,y1,{on})});
  for(const q of R.portals){const c=Math.abs(Math.cos(q.yaw))>.5,at=(o,w,y0,y1)=>c?ruin(q.x+o,q.z,w,1.2,y0,y1):ruin(q.x,q.z+o,1.2,w,y0,y1);at(-3.2,1.2,q.y,q.y+5.4);at(3.2,1.2,q.y,q.y+5.4);at(0,8.6,q.y+5.4,q.y+6.6)}
  return {boxes,paths:[],movers:[],drives:[],plates:[],walkers:[],checkpoints:R.shrines.map(([x,y,z])=>[x,y,-z]),FINISH:1e9,rain:false,awnings:[]};
}
const stands=q=>[q.x,q.y,q.z].every(Number.isFinite)&&abs(q.x)<WIDE&&abs(q.z)<WIDE&&free(q.x,q.y+.05,q.z,TALL)&&abs(groundAt(q.x,q.z,q.y+.3)-q.y)<.4;   // can somebody be put back here?
