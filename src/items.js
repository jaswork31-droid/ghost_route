/* ---------- Things: materials, recipes and building pieces ----------
   Data and the rules for placing things, used by the server and by every browser. A new material, recipe or piece is a new line and nothing else.
   ITEMS: what fills the bag, up to STACK of each. NODES: where materials come from; hits: how often you strike it, gives: what falls out, back: seconds until it has grown again
   CRAFTS: at: the station it needs, cost: what it takes, and what comes out: item [id, how many] for the bag, or made: something you then own for good (see needOf in the catalogue) */
const STACK=999, ITEMS={
  wood:{name:'Wood',kind:'Materials',color:'#a8764a',from:'young trees'}, stone:{name:'Stone',kind:'Materials',color:'#b9b1a6',from:'loose rocks'}, plant:{name:'Plants',kind:'Materials',color:'#7cc24e',from:'bushes'},
  metal:{name:'Metal',kind:'Materials',color:'#7f97a3',from:'ore in High Reach and The Commons'}, crystal:{name:'Crystals',kind:'Materials',color:'#6fd8f0',from:'crystal clusters'}, stardust:{name:'Stardust',kind:'Materials',color:'#ffd36b',from:'star flowers, which are rare'},
  plank:{name:'Planks',kind:'Parts',color:'#d9a066'}, ingot:{name:'Ingots',kind:'Parts',color:'#a9c0cc'}, cloth:{name:'Cloth',kind:'Parts',color:'#e85b3f'},
  silverfin:{name:'Silverfin',kind:'Fish',color:'#a9c0cc',from:'still water and the sea'}, sunfish:{name:'Sunfish',kind:'Fish',color:'#f5a64c',from:'deep water, sometimes'}, starfin:{name:'Starfin',kind:'Fish',color:'#ffd36b',from:'the sea of the Endless Land, very rarely'},
  tonic:{name:'Berry tonic',kind:'Useful',color:'#e2452b',heal:2,text:'Mends two hearts'}, stew:{name:'Fish stew',kind:'Useful',color:'#d9824a',heal:3,text:'Mends three hearts'}, feast:{name:'Sunfish feast',kind:'Useful',color:'#ffb52e',heal:5,text:'Mends every heart'},
};
const NODES={
  tree:{name:'young tree',hits:3,gives:{wood:3},back:60}, rock:{name:'loose rock',hits:3,gives:{stone:3},back:60}, bush:{name:'bush',hits:1,gives:{plant:2},back:45},
  ore:{name:'ore',hits:4,gives:{metal:3},back:80}, geode:{name:'crystal cluster',hits:3,gives:{crystal:2},back:90}, flower:{name:'star flower',hits:1,gives:{stardust:1},back:240},
};
const STATIONS={bench:'workbench',forge:'forge',altar:'star altar'};
const CRAFTS=[
  {id:'plank',name:'Planks',at:'bench',cost:{wood:2},item:['plank',2]}, {id:'cloth',name:'Cloth',at:'bench',cost:{plant:3},item:['cloth',1]}, {id:'tonic',name:'Berry tonic',at:'bench',cost:{plant:4},item:['tonic',1]}, {id:'stew',name:'Fish stew',at:'bench',cost:{silverfin:1,plant:1},item:['stew',1]}, {id:'feast',name:'Sunfish feast',at:'bench',cost:{sunfish:1,plant:2},item:['feast',1]},
  {id:'ingot',name:'Ingots',at:'forge',cost:{metal:2,wood:1},item:['ingot',1]}, {id:'dust',name:'Stardust',at:'altar',cost:{crystal:6,plant:4},item:['stardust',1]},
  {id:'crown',name:'Leaf crown (headwear)',at:'bench',cost:{plant:12,wood:4},made:'crown'}, {id:'lamp',name:'Lantern pack (back)',at:'forge',cost:{ingot:3,crystal:4,cloth:2},made:'lamp'}, {id:'halo',name:'Star halo (headwear)',at:'altar',cost:{stardust:4,crystal:8},made:'halo'},
  {id:'spear',name:'Spear (weapon)',at:'bench',cost:{plank:3,stone:4,cloth:1},made:'spear'}, {id:'bow',name:'Bow (weapon)',at:'bench',cost:{plank:4,cloth:2,plant:6},made:'bow'}, {id:'katana',name:'Katana (weapon)',at:'forge',cost:{ingot:5,plank:1,cloth:1},made:'katana'}, {id:'wand',name:'Magical Girl Wand (weapon)',at:'altar',cost:{stardust:6,crystal:10,cloth:2},made:'wand'},
  {id:'pick2',name:'Stone pickaxe (tool)',at:'bench',cost:{stone:12,wood:6},made:'pick2'}, {id:'pick3',name:'Metal pickaxe (tool)',at:'bench',cost:{ingot:4,plank:4},made:'pick3',after:'pick2'}, {id:'pick4',name:'Crystal pickaxe (tool)',at:'bench',cost:{crystal:14,ingot:4,stardust:1},made:'pick4',after:'pick3'},
  {id:'rod2',name:'Bound rod (tool)',at:'bench',cost:{plank:3,cloth:2},made:'rod2'}, {id:'rod3',name:'Metal rod (tool)',at:'bench',cost:{ingot:3,cloth:3},made:'rod3',after:'rod2'}, {id:'rod4',name:'Starlight rod (tool)',at:'bench',cost:{stardust:2,crystal:8,cloth:3},made:'rod4',after:'rod3'},
];
/* The two tools everybody always has. Each is made better at a workbench, one step after the other; what you have made is kept like any weapon.
   power: what a blow does to a tree, a wall or an ore; r: how wide a hole it digs, in tenths of a metre. wait: how long a bite takes; luck: how much more often the rarer fish */
const TOOLS={pickaxe:[{name:'Wood pickaxe',power:2,r:13},{made:'pick2',name:'Stone pickaxe',power:3,r:15},{made:'pick3',name:'Metal pickaxe',power:5,r:18},{made:'pick4',name:'Crystal pickaxe',power:8,r:22}],
  rod:[{name:'Wood fishing rod',wait:1,luck:1},{made:'rod2',name:'Bound rod',wait:.8,luck:1.5},{made:'rod3',name:'Metal rod',wait:.6,luck:2.3},{made:'rod4',name:'Starlight rod',wait:.42,luck:4}]};
const tierOf=(tool,won)=>{const l=TOOLS[tool];let i=l.length-1;while(i&&!won?.made?.includes(l[i].made))i--;return i};
const canPay=(bag,cost)=>Object.entries(cost).every(([k,n])=>(bag?.[k]||0)>=n);
/* Building pieces, in nine kinds. parts: [x, bottom, z, width, height, depth, colour, shape], measured in metres from the middle of the piece's foot.
   No shape is a solid block. hide: solid but not drawn. bounce: solid cloth that throws you up. Everything else is only drawn: box, ball, cone, wedge, glow (a lit block), orb (a lit ball)
   step: how finely it snaps, in half metres. station: what can be made at it */
const KINDS_OF=['Floors','Walls','Roofs','Stairs','Bridges','Decorations','Furniture','Lighting','Plants'];
const W1='#c98d5a',W2='#a8764a',W3='#8a5a38',S1='#e6d3b8',S2='#cbb394',S3='#b39a7c',RED='#e2452b',GOLD='#f5a64c',LEAF='#7cc24e',LEAF2='#5fa04a',WARM='#ffd08a',COOL='#8fe4ff';
const stair=(c)=>[...Array(7)].map((_,i)=>[0,0,1.72-i*.5714,4,(i+1)*3.25/7,.572,i%2?c[0]:c[1]]), posts=(x,z,h,c,w=.16)=>[-1,1].flatMap(a=>[-1,1].map(b=>[a*x,0,b*z,w,h,w,c]));
const PIECES={
  woodfloor:{name:'Wooden floor',kind:0,cost:{plank:2},parts:[[0,0,0,4,.25,4,W1],...[-1.2,0,1.2].map(x=>[x,.2,0,.05,.055,3.96,W3,'box'])]},
  stonefloor:{name:'Stone floor',kind:0,cost:{stone:4},parts:[[0,0,0,4,.25,4,S1],[0,.2,0,.06,.055,3.96,S3,'box'],[0,.2,0,3.96,.055,.06,S3,'box']]},
  smallfloor:{name:'Small floor',kind:0,cost:{plank:1},parts:[[0,0,0,2,.25,2,W1],[0,.2,0,.05,.055,1.96,W3,'box']]},
  woodwall:{name:'Wooden wall',kind:1,cost:{plank:3},parts:[[0,0,0,4,3,.3,W1],[-1.86,0,0,.24,3,.4,W3,'box'],[1.86,0,0,.24,3,.4,W3,'box'],[0,2.76,0,4,.24,.4,W3,'box'],[0,1.4,0,3.5,.14,.36,W2,'box']]},
  stonewall:{name:'Stone wall',kind:1,cost:{stone:5},parts:[[0,0,0,4,3,.3,S1],[0,2.8,0,4.04,.2,.4,S2,'box'],[-.9,.7,0,1.1,.5,.34,S2,'box'],[.8,1.6,0,1.2,.5,.34,S3,'box']]},
  window:{name:'Wall with a window',kind:1,cost:{plank:3,crystal:1},parts:[[0,0,0,4,1,.3,W1],[0,2.3,0,4,.7,.3,W1],[-1.45,1,0,1.1,1.3,.3,W1],[1.45,1,0,1.1,1.3,.3,W1],[0,.94,0,2,.12,.46,RED,'box'],[0,1,0,.08,1.3,.12,W3,'box']]},
  door:{name:'Wall with a doorway',kind:1,cost:{plank:3},parts:[[-1.45,0,0,1.1,3,.3,W1],[1.45,0,0,1.1,3,.3,W1],[0,2.4,0,1.8,.6,.3,W1],[0,2.34,0,2.1,.14,.42,RED,'box']]},
  fence:{name:'Fence',kind:1,cost:{wood:2},parts:[[0,0,0,4,1,.25,W2,'hide'],...[-1.8,-.6,.6,1.8].map(x=>[x,0,0,.18,1.05,.18,W3,'box']),[0,.72,0,4,.14,.1,W1,'box'],[0,.32,0,4,.14,.1,W1,'box']]},
  flatroof:{name:'Flat roof',kind:2,cost:{plank:2,stone:1},parts:[[0,0,0,4,.25,4,RED],[0,.22,0,4.2,.08,4.2,'#c23a24','box']]},
  sloperoof:{name:'Sloping roof',kind:2,cost:{plank:3},parts:[...[0,1,2,3].map(i=>[0,0,1.5-i,4,(i+1)*.5,1,RED,'hide']),[0,0,0,4.2,2.05,4.1,RED,'wedge']]},
  gable:{name:'Roof end',kind:2,cost:{plank:2},parts:[...[0,1,2,3].map(i=>[1.5-i,0,0,1,(i+1)*.5,.3,W1,'hide']),[0,0,0,4,2,.3,W1,'side']]},
  woodstairs:{name:'Wooden stairs',kind:3,cost:{plank:4},parts:stair([W1,W2])}, stonestairs:{name:'Stone stairs',kind:3,cost:{stone:6},parts:stair([S1,S2])},
  bridge:{name:'Wooden bridge',kind:4,cost:{plank:3},parts:[[0,0,0,2,.25,6,W1],...[-1,1].flatMap(s=>[[s*.94,.25,0,.1,.12,6,W3,'box'],...[-2.6,0,2.6].map(z=>[s*.94,.25,z,.14,.75,.14,W3,'box']),[s*.94,.95,0,.1,.1,6,RED,'box']])]},
  longbridge:{name:'Stone bridge',kind:4,cost:{stone:9},parts:[[0,0,0,3,.5,8,S1],...[-1,1].map(s=>[s*1.36,.5,0,.28,.5,8,S2])]},
  banner:{name:'Banner',kind:5,step:1,cost:{wood:1,cloth:1},parts:[[0,0,0,.14,3.2,.14,W3,'box'],[.5,1.5,0,.9,1.5,.06,RED,'box'],[.5,2.1,-.02,.4,.4,.08,GOLD,'box'],[.42,2.98,0,1.1,.1,.1,W3,'box']]},
  statue:{name:'Runner statue',kind:5,step:1,cost:{stone:8,ingot:1},parts:[[0,0,0,1.2,.6,1.2,S2],[0,.6,0,.6,1.1,.45,S1],[0,1.72,0,.72,.72,.72,S1,'ball'],[0,1.86,-.3,.34,.2,.12,'#5a4a42','box'],[0,1.5,0,.66,.16,.6,RED,'box']]},
  rug:{name:'Rug',kind:5,step:1,cost:{cloth:2},parts:[[0,0,0,3,.03,2,RED,'box'],[0,.01,0,2.5,.035,1.5,'#f2d6b9','box'],[0,.02,0,1,.04,.6,GOLD,'box']]},
  bounce:{name:'Bounce cloth',kind:5,step:1,cost:{cloth:3,wood:2},parts:[[0,.5,0,2,.15,2,GOLD,'bounce'],[0,.62,0,1.2,.05,1.2,RED,'box'],...posts(.9,.9,.5,W3).map(q=>[...q,'box'])]},
  table:{name:'Table',kind:6,step:1,cost:{plank:2},parts:[[0,.7,0,1.8,.12,1,W1],...posts(.78,.38,.7,W3).map(q=>[...q,'box'])]},
  stool:{name:'Stool',kind:6,step:1,cost:{plank:1},parts:[[0,.36,0,.6,.12,.6,RED],...posts(.22,.22,.36,W3,.1).map(q=>[...q,'box'])]},
  bed:{name:'Bed',kind:6,step:1,cost:{plank:3,cloth:2},parts:[[0,0,0,1.3,.45,2.4,W2],[0,.45,.2,1.24,.14,1.96,RED,'box'],[0,.45,-.9,.9,.2,.44,'#fff3d9','box'],[0,0,-1.2,1.4,1.1,.14,W3]]},
  shelf:{name:'Shelf',kind:6,step:1,cost:{plank:2},parts:[[0,0,0,1.6,2.1,.5,W2,'hide'],[0,0,.2,1.6,2.1,.08,W3,'box'],...[0,.66,1.32,2].map(y=>[0,y,0,1.6,.1,.5,W1,'box']),[-.4,.76,0,.2,.42,.3,RED,'box'],[-.15,.76,0,.2,.36,.3,'#5aa6f8','box'],[.4,1.42,0,.4,.36,.3,LEAF,'ball']]},
  bench:{name:'Workbench',kind:6,step:1,station:'bench',cost:{wood:6,stone:2},parts:[[0,.7,0,2,.2,1,W1],[-.8,0,0,.24,.7,.8,W3],[.8,0,0,.24,.7,.8,W3],[.5,.9,0,.5,.1,.16,'#7f97a3','box'],[.3,.9,0,.12,.22,.24,RED,'box'],[-.5,.9,.1,.6,.06,.4,'#fff3d9','box']]},
  forge:{name:'Forge',kind:6,step:1,station:'forge',cost:{stone:12,metal:4},parts:[[0,0,0,1.8,1,1.4,S3],[0,1,.35,1.3,1.7,.7,S2],[0,.3,-.68,.9,.5,.1,'#ff7a3a','glow'],[0,1,-.35,.8,.12,.5,'#5a5f6a','box'],[0,2.7,.35,1.4,.16,.8,RED,'box']]},
  altar:{name:'Star altar',kind:6,step:1,station:'altar',cost:{stone:8,crystal:6,stardust:1},parts:[[0,0,0,1.5,.35,1.5,S1],[0,.35,0,.8,.65,.8,S2],[0,1,0,1.1,.14,1.1,GOLD,'box'],[0,1.5,0,.5,.5,.5,'#ffd36b','orb'],...[0,1,2].map(i=>[Math.sin(i*2.094)*.62,.35,Math.cos(i*2.094)*.62,.22,.8,.22,COOL,'cone'])]},
  lantern:{name:'Lantern post',kind:7,step:1,cost:{wood:2,crystal:1},parts:[[0,0,0,.2,2.6,.2,W3],[.3,2.4,0,.8,.12,.12,W3,'box'],[.55,1.9,0,.34,.42,.34,WARM,'glow'],[.55,2.32,0,.44,.08,.44,RED,'box']]},
  crystal:{name:'Crystal lamp',kind:7,step:1,cost:{crystal:3},parts:[[0,0,0,.6,.24,.6,S2,'box'],[0,.2,0,.36,1.2,.36,COOL,'glowcone'],[.2,.2,.1,.2,.6,.2,COOL,'glowcone']]},
  brazier:{name:'Fire bowl',kind:7,step:1,cost:{ingot:1,wood:2},parts:[[0,0,0,.24,.7,.24,'#5a5f6a','box'],[0,.6,0,.9,.3,.9,'#5a5f6a'],[0,.8,0,.6,.9,.6,'#ff9a3a','glowcone']]},
  strings:{name:'String of lights',kind:7,step:1,cost:{cloth:1,crystal:1},parts:[[0,2.9,0,4,.04,.04,W3,'box'],...[-1.6,-.8,0,.8,1.6].map((x,i)=>[x,2.62-.1*(i%2),0,.22,.26,.22,i%2?'#ff7a3a':WARM,'orb'])]},
  pot:{name:'Potted plant',kind:8,step:1,cost:{plant:2,stone:1},parts:[[0,0,0,.6,.5,.6,RED],[0,.45,0,.9,.9,.9,LEAF,'ball'],[.2,.9,.1,.5,.6,.5,LEAF2,'ball']]},
  bed_:{name:'Flower bed',kind:8,step:1,cost:{plant:3},parts:[[0,0,0,2,.16,1,W3,'box'],...[...Array(8)].map((_,i)=>[-.8+(i%4)*.53,.14,i<4?-.22:.24,.26,.34+(i*7%3)*.08,.26,['#ff7fa6','#ffd36b',RED,'#fff3d9'][i%4],'ball'])]},
  hedge:{name:'Hedge',kind:8,step:1,cost:{plant:4},parts:[[0,0,0,2,1.1,.7,LEAF2],[-.5,.9,0,.9,.4,.72,LEAF,'ball'],[.4,.92,0,1,.36,.72,LEAF,'ball']]},
  sapling:{name:'Blossom tree',kind:8,step:1,cost:{plant:4,wood:3},parts:[[0,0,0,.34,2,.34,W3],[0,1.8,0,2.2,1.7,2.2,'#ffb7c5','ball'],[.7,2.5,.3,1.2,1.1,1.2,'#ff9fb8','ball'],[-.6,2.3,-.4,1.3,1.1,1.3,'#ffd9e0','ball']]},
};
/* A placed piece is {id,kind,x,y,z,r,by}: x and z in half metres, y in quarter metres, r in quarter turns. Everybody works out the same boxes from it */
const TURN=(a,c,r)=>[[a,c],[c,-a],[-a,-c],[-c,a]][r], isSolid=q=>!q[7]||q[7]==='hide'||q[7]==='bounce';
const boxesOf=({kind,x,y,z,r},all)=>PIECES[kind].parts.filter(q=>all||isSolid(q)).map(([a,b,c,w,h,d,,s])=>{const [X,Z]=TURN(a,c,r),W=(r%2?d:w)/2,D=(r%2?w:d)/2;return {x0:x/2+X-W,x1:x/2+X+W,z0:z/2+Z-D,z1:z/2+Z+D,y0:y/4+b,y1:y/4+b+h,kind:s==='bounce'?'canopy':'built'}});
const crosses=(a,b,h,v)=>a.x0<b.x1-h&&a.x1>b.x0+h&&a.z0<b.z1-h&&a.z1>b.z0+h&&a.y0<b.y1-v&&a.y1>b.y0+v;
/* Why a piece cannot go there, or null. The page asks before it shows the piece in green, the server before it believes it */
function wrongPlace(q){
  const R=ISLANDS[net.region],G=R.plot,l=boxesOf(q);if(!G)return 'Nothing can be built on this island';const all=boxesOf(q,true),low=min(...all.map(b=>b.y0)),foot=[...l,{x0:min(...all.map(b=>b.x0)),x1:max(...all.map(b=>b.x1)),z0:min(...all.map(b=>b.z0)),z1:max(...all.map(b=>b.z1)),y0:low,y1:low+.1}];
  if(foot.some(b=>b.x0<G.x0-.3||b.x1>G.x1+.3||b.z0<G.z0-.3||b.z1>G.z1+.3||b.y0<G.y-.01||b.y1>G.y+G.h))return 'Outside the building ground';
  if(foot.some(b=>[...R.shrines.map(([x,y,z])=>({x,y,z})),...R.portals].some(o=>hypot(o.x-clamp(o.x,b.x0,b.x1),o.z-clamp(o.z,b.z0,b.z1))<3.5&&b.y0<o.y+7)))return 'Keep the shrine and the gates clear';
  if(net.pieces.some(o=>o.kind===q.kind&&o.x===q.x&&o.y===q.y&&o.z===q.z))return 'There is one here already';
  const there=[...boxes.filter(b=>!b.built),...net.built.filter(b=>b.to===Infinity)];
  if(l.some(a=>there.some(b=>crosses(a,b,.2,.02))))return 'Something is in the way';
  return foot.some(a=>there.some(b=>crosses(a,b,-.06,-.06)))?null:'It needs something to stand on or lean on'}
/* What stands on an island at any tick, so that a replayed prediction finds it as it was. Pieces come and go at a tick everybody is told beforehand */
function pieceAt(q,from){net.pieces.push(q);boxesOf(q).forEach((b,i)=>net.built.push({...b,built:q.id,ref:`p${q.id}.${i}`,from,to:Infinity}));if(from>0)net.turns.push(from);net.turned=-2}
/* A platform left by a sticky orb: you can jump up through it and stand on it, and it is gone after a while */
function discAt(o){if(net.built.some(b=>b.built==='d'+o.id))return;net.built.push({x0:o.x-1.5,x1:o.x+1.5,z0:o.z-1.5,z1:o.z+1.5,y0:o.y-.2,y1:o.y,kind:'disc',built:'d'+o.id,ref:'pd'+o.id,from:o.from,to:o.to});net.turns.push(o.from,o.to);net.turned=-2}
function pieceGone(id,to){net.pieces=net.pieces.filter(q=>q.id!==id);for(const b of net.built)if(b.built===id&&b.to>to)b.to=to;net.turns.push(to);net.turned=-2}
function piecesAt(t){
  let n=0;for(const k of net.turns)if(k<=t)n++;if(n===net.turned)return;net.turned=n;
  const now=net.built.filter(b=>b.from<=t&&t<b.to),cloth_=b=>b.kind==='canopy'||b.kind==='disc';boxes=boxes.filter(b=>!b.built).concat(now.filter(b=>!cloth_(b)));awnings.splice(0,1e9,...awnings.filter(b=>!b.built),...now.filter(cloth_));      // cloth is open from below, like the awnings of the city
  const old=net.T-2*RING;if(net.turns.length>200&&net.turns[0]<old){net.built=net.built.filter(b=>b.to>old);net.turns=net.turns.filter(k=>k>old);net.turned=-2}}
