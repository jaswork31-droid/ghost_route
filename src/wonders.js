/* ---------- Landmarks and floating islands of the endless land ----------
   Every block of 3 by 3 cells has one, in a cell of its own. Like the ground, it follows from the seed alone, so nobody has to be told about it. This file says what is solid and
   which shapes it is made of; wonder_page.js draws those shapes. Only + - * / and sqrt decide where things are (see land.js).
   A landmark is laid out round (0,0,0) in metres, y 0 is where you walk, then turned by quarters and perhaps mirrored. It must stay within 31 m of the middle of its cell.
   wonder: {kind, x,y,z, air, q, flip, shapes, tops:[x,y,z,r,h,soft], chest, fire, nodes, foes}   tops: domes you land on from above and rise through from below; soft ones throw you up
   makeWonders uses nothing from outside itself, because the worker gets it as text */
function makeWonders(){
  const {floor,sqrt}=Math, max=Math.max, min=Math.min, abs=Math.abs;
  // name, air: 0 stands on the ground, 1 either, 2 always in the sky. deep: how far its rock hangs down
  const KINDS={tree:['Giant Tree',1,14],mushroom:['Giant Mushroom',1,12],crystal:['Crystal Formation',1,9],arch:['Stone Arch',0,0],fall:['Waterfall',2,15],cave:['Hidden Cave',1,11],ruins:['Ancient Ruins',1,11],
    village:['Abandoned Settlement',1,12],shrine:['Old Shrine',1,10],ring:['Ring of the Sky',1,10],bridge:['Sky Bridge',2,12],stairs:['Ancient Stairs',1,10],stones:['Floating Platforms',2,10],tower:['Ruined Tower',1,12],garden:['Sky Garden',2,14]};
  // which of them each kind of country has. Ten each: neighbours are 3, 4 or 7 places apart in the list, so two alike never stand side by side
  const HOME=[['tree','ruins','fall','arch','village','stones','mushroom','bridge','shrine','garden'],['tree','mushroom','cave','garden','ruins','tower','fall','stairs','mushroom','bridge'],
    ['crystal','stairs','shrine','bridge','cave','tower','stones','arch','crystal','ruins'],['arch','stairs','crystal','village','tower','stones','ruins','cave','bridge','shrine']];
  const D=[1,.9238795,.7071068,.3826834,0], dir=i=>{i=(i%16+16)%16;const k=i%8,c=k<=4?D[k]:-D[8-k],s=k<=4?D[4-k]:D[k-4];return i<8?[c,s]:[-c,-s]}, C15=.9659258, S15=.258819;
  function build(kind,{x:X,y:Y,z:Z,air,r,ground,hall}){
    const q=floor(r()*4), flip=r()<.5?-1:1, boxes=[], shapes=[], tops=[], nodes=[], foes=[], deep=KINDS[kind]?.[2]||0, o={kind,x:X,y:Y,z:Z,air,q,flip,shapes,tops,boxes,nodes,foes,chest:null,fire:null};
    const turn=(x,z)=>{x*=flip;return q===0?[x,z]:q===1?[z,-x]:q===2?[-x,-z]:[-z,x]}, near=(a,b)=>a+(b-a)*r();
    const spot=(x,y,z)=>{const [a,b]=turn(x,z);return [X+a,Y+y,Z+b]}, below=(x,z)=>{const [a,,b]=spot(x,0,z);return ground(a,b)-Y};
    const S=(s,v)=>{shapes.push({s,...v})}, solid=(x,z,w,l,y0,y1)=>{const [a,b]=turn(x,z);boxes.push([X+a,Z+b,q%2?l:w,q%2?w:l,Y+y0,Y+y1]);return y1};
    const top=(x,y,z,R,h,soft)=>{const [a,b,c]=spot(x,y,z);tops.push([a,b,c,R,h,soft?1:0])}, chest=(x,y,z)=>{const [a,b,c]=spot(x,y,z);o.chest={x:a,y:b,z:c}}, node=(k,x,y,z)=>{nodes.push([k,...spot(x,y,z)])}, foe=(x,y,z)=>{foes.push(spot(x,y,z))};
    // pieces that are drawn and solid at once
    const block=(x,z,w,l,y0,y1,v)=>{S('block',{x,y:y0,z,w,l,h:y1-y0,...v});return solid(x,z,w,l,y0,y1)};
    const rock=(x,z,w,l,y0,y1,v)=>{S('rock',{x,y:y0,z,w,l,h:y1-y0,...v});return solid(x,z,w*.86,l*.86,y0,y1)};
    const bush=(x,y,z,w,c)=>S('bush',{x,y,z,w,c});
    const isle=(x,y,z,R,deep)=>{S('isle',{x,y,z,R,deep});for(const [a,b] of [[.93,.32],[.78,.6],[.6,.78],[.32,.93]])solid(x,z,R*a*2,R*b*2,y-deep*.3,y);solid(x,z,R*.8,R*.8,y-deep*.8,y-deep*.3)};
    const stone=(x,y,z,w)=>{S('stone',{x,y,z,w});solid(x,z,w,w,y-.9,y)};
    const shroom=(x,y,z,R,h,low)=>{S('shroom',{x,y,z,R,h,low});top(x,y,z,R,h,true)};
    /* The way up: stones on a winding stair round (cx,cz), laid from the top down until the ground, or low, is one jump away. One in seven is a mushroom that throws you */
    const way=(cx,cz,R,from,y,low)=>{let [a,b]=dir(from);const n=R<13?2:1;
      for(let i=0;i<34;i++){const x=cx+a*R,z=cz+b*R,g=low??below(x,z),wet=low===undefined&&g<=-Y;if(!wet&&y-g<1.9)break;if(wet&&y<2.1-Y){stone(x,.4-Y,z,3);break}
        const cap=i%7===5&&!wet;if(cap)shroom(x,y,z,2.1,.5,1.6);else stone(x,y,z,near(2.5,3.3));for(let k=0;k<n;k++)[a,b]=[a*C15-b*S15,a*S15+b*C15];y-=cap?1.15:near(1.55,1.8)}};
    const base=(R,from=4)=>{if(air){isle(0,0,0,R,deep);way(0,0,R+4.2,from,-1)}};
    const ringOf=(n,R0,R1,f)=>{const k=floor(r()*16);for(let i=0;i<n;i++){const [a,b]=dir(k+floor(i*16/n)),d=near(R0,R1);f(a*d,b*d,i)}};
    const steps=(z0,n,w,y0,rise,deep_,fill)=>{for(let i=0;i<n;i++){const y=y0+(i+1)*rise;block(0,z0-(i+.5)*deep_,w+near(-.3,.3),deep_+.1,fill?fill(i,y):y0-.6,y,{worn:1})}};
    const sapling=(x,y,z,h)=>{S('sapling',{x,y,z,h});solid(x,z,.5,.5,y-.5,y+h*.55);top(x,y+h,z,h*.42,h*.26)};
    const canopy=(x,y,z,R,h)=>{S('canopy',{x,y,z,R,h});top(x,y,z,R,h)}, limb=(...l)=>S('limb',{l});
    const wedge=(x,y,z,w,h,l,roll,box)=>{S('block',{x,y:y-h/2,z,w,h,l,roll,worn:1});return solid(x,z,box[0],l,y-box[1]/2,y+box[1]/2)};

    if(kind==='hall'){                                 // under the ground: what stands in a hall of a cave (see caves.js). R: how wide, H: how high it is
      const {r:R,h:H,theme:t}=hall,k0=floor(r()*16),at=(i,d)=>{for(let k=0;;k++){const [a,b]=dir(k0+i+k),[u,,v]=spot(a*R*d,0,b*R*d);if(k>15||!hall.doors.some(([x,z])=>(x-u)*(x-u)+(z-v)*(z-v)<10))return [a*R*d,b*R*d]}},spike=(x,z,w,h,up)=>{S('spike',{x,y:up?H*(1-(x*x+z*z)/(R*R)*.5)+.6:-.4,z,w,h,down:up?1:0});if(!up)solid(x,z,w*.8,w*.8,-.5,h*.6)};
      for(let i=0;i<5;i++){const [x,z]=at(i*3+1,near(.74,.86));spike(x,z,near(.9,1.7),near(1.4,3.4))}for(let i=0;i<8;i++){const [x,z]=at(i*2+1,near(.1,.62));spike(x,z,near(.7,1.5),near(1.2,H*.42),1)}
      if(t==='crystal'){const [x,z]=at(0,.34);for(const [a,b,h,w,c,d] of [[0,0,H*.62,2.2,.05,.03],[-1.5,.4,H*.4,1.5,-.4,.1],[1.5,.2,H*.44,1.5,.38,.05],[.2,1.5,H*.3,1.2,0,.45]]){S('gem',{x:x+a,y:-.4,z:z+b,h,w,a:c,b:d});solid(x+a,z+b,w*.7,w*.7,-.4,h*.7)}for(let i=0;i<4;i++){const [a,b]=at(3+i*3,.7);S('gem',{x:a,y:-.3,z:b,h:near(1.6,3),w:near(.7,1.1),a:near(-.3,.3),b:near(-.3,.3)});node('geode',a*.82,.1,b*.82)}node('ore',...[at(8,.6)].flatMap(([a,b])=>[a,.1,b]));foe(-x*1.4,.3,-z*1.4);if(r()<.6)chest(-x*1.7,.1,-z*1.7)}
      else if(t==='shroom'){for(let i=0;i<4;i++){const [x,z]=at(i*4,near(.42,.66)),h=near(1.8,H*.5);S('shroom',{x,y:h,z,R:near(1.6,2.6),h:.9,low:h,lit:1});top(x,h,z,2.1,.9,true)}for(let i=0;i<7;i++){const [x,z]=at(i*2+1,near(.4,.8)),h=near(.5,1.1);S('shroom',{x,y:h,z,R:near(.4,.8),h:.4,low:h,lit:1})}for(let i=0;i<3;i++){const [x,z]=at(2+i*5,.5);node(i?'bush':'flower',x,.1,z)}node('ore',...[at(9,.72)].flatMap(([a,b])=>[a,.1,b]));foe(0,.3,0)}
      else if(t==='ruin'){block(0,0,5.4,5.4,-.8,.45,{worn:1});block(0,-.6,3.6,3.2,.45,.95,{worn:1});for(const [x,z,h] of [[-2.2,2.1,.5],[2.2,2.1,.34],[2.2,-2.1,.56],[-2.2,-2.1,.22]]){block(x,z,1.1,1.1,.45,.85,{worn:1});block(x,z,.78,.78,.85,H*h,{worn:1});if(h>.3)block(x,z,1.15,1.15,H*h,H*h+.4,{worn:1})}block(0,-2.1,5.6,1,H*.56+.4,H*.56+1,{worn:1});S('idol',{x:0,y:.95,z:-.9});solid(0,-.9,1.4,1.2,.95,3.8);chest(0,.45,1.7);o.fire=spot(R*.52,.1,R*.2);for(let i=0;i<3;i++){const [x,z]=at(i*5+2,.68);block(x,z,near(.8,1.4),near(.8,1.2),-.3,near(.3,.8),{worn:1})}foe(-R*.5,.3,0);foe(R*.4,.3,-R*.3)}
      else if(t==='ore'){for(let i=0;i<6;i++){const [x,z]=at(i*3,near(.64,.78));if(i%2)rock(x,z,near(1.6,2.6),near(1.5,2.4),-.5,near(.8,1.8));node(i===5?'geode':'ore',x*.76,.1,z*.76)}for(const s of [-1,1]){S('beam',{x:s*1.9,y:-.4,z:0,w:.42,h:3.9,l:.42});solid(s*1.9,0,.42,.42,-.4,3.4)}S('beam',{x:0,y:3.4,z:0,w:5,h:.45,l:.5});solid(0,0,5,.5,3.4,3.85);S('crate',{x:-3,y:0,z:1.4,w:1.1,yaw:.4});S('crate',{x:-3.3,y:0,z:-.2,w:.8,yaw:1.2});o.fire=spot(3.2,.1,1.6);if(r()<.5)chest(-3,.1,-1.8)}
      else{for(let i=0;i<4;i++){const [x,z]=at(i*4+2,.7);rock(x,z,near(1.8,3),near(1.6,2.8),-.5,near(1,2.4));if(i<2)node('rock',x*.66,.1,z*.66)}node('ore',...[at(0,.66)].flatMap(([a,b])=>[a,.1,b]));foe(0,.3,0);foe(R*.45,.3,R*.2);foe(-R*.4,.3,R*.3);chest(0,.1,-R*.6)}}
    else if(kind==='tree'){
      base(13);const k=near(.9,1.08);limb([0,-.6,0,2.5],[-1.3,3.6,.4,1.7],[-.6,7,.2,1.35],[.8,12,-.8,.9],[1,15,-1,.5]);limb([-1.3,3.6,.4,1.4],[-5.4,7.4,1.3,.95],[-9.2,11.4,1.5,.5]);limb([-.6,6.4,.2,1.2],[4.6,8.2,.2,.85],[9.8,12.2,0,.45]);limb([-.6,7,.2,1],[-2,10,-4,.7],[-3,13.6,-7.6,.4]);
      ringOf(5,2.2,2.6,(x,z)=>limb([x*.3,.9,z*.3,.95],[x,.25,z,.6],[x*1.75,-.3,z*1.75,.2]));solid(-.5,.2,2.6,2.6,-1,7);
      canopy(1,19.5*k,-1,10,5.4);canopy(-9.6,14.6*k,1.5,7.4,4);canopy(10,15.3*k,0,6.8,3.7);canopy(-3,17*k,-8.4,6.6,3.6);if(r()<.6)canopy(3.4,13.4*k,8,4.8,2.6);
      way(0,0,17.6,0,12*k-.3,air?.2:undefined);ringOf(7,8,11.6,(x,z)=>bush(x,0,z,near(1.2,2.4)));chest(1,19.5*k,-1);node('bush',6,0,6.5);node('flower',-6.5,0,-5)}
    else if(kind==='mushroom'){
      base(11.4);limb([0,-.6,0,3],[.3,4,0,2],[0,12.8,0,1.9],[0,14,0,2.6]);shapes.at(-1).pale=1;solid(0,0,3,3,-1,11.6);S('cap',{x:0,y:17,z:0,R:10.4,h:4.7});top(0,17,0,10.4,4.7);
      rock(-3.4,5.6,3,2.8,-.5,1.7,{moss:1});rock(5.4,-2,2.8,3,-.5,2.6);rock(3.6,4.2,2.4,2.4,-.5,1.3,{moss:1});rock(-4.6,-3.2,2.6,2.6,-.5,2,{moss:1});
      shroom(-6,3.4,3.2,2.9,1.1,3.7);shroom(5.6,5.4,3.6,2.5,.95,5.7);shroom(-5,7.4,-4.6,2.3,.9,7.7);way(0,0,15.6,2,11.7,air?.2:undefined);ringOf(6,6.5,9.8,(x,z)=>bush(x,0,z,near(1,1.9)));chest(0,17,0);node('flower',0,0,7.5);node('flower',-8,0,-1)}
    else if(kind==='crystal'){
      base(11);const k=near(.88,1.12);for(const [x,z,h,w,a,b] of [[0,-.4,14.5,4.8,0,.03],[-3.5,.7,8.8,3,-.36,.1],[3.6,.4,9.4,3.1,.33,.08],[-1.9,3,6.2,2.3,-.16,.42],[2.1,3.2,6.8,2.4,.18,.4],[-5.6,-1.2,5.2,2,-.62,0],[5.7,-1,5.7,2.1,.58,0],[-.4,-3.8,7.4,2.7,0,-.38]]){S('gem',{x,y:-.4,z,h:h*k,w,a,b});solid(x+a*h*.25,z+b*h*.25,w*.72,w*.72,-.4,h*k*(w>4?.72:.56))}
      S('spark',{x:0,y:4.6*k,z:2.1,w:1.5,h:4.2});ringOf(9,5.6,7,(x,z)=>rock(x,z,near(2,3.2),near(2,3),-.6,near(.7,1.7),{moss:r()<.6?1:0}));node('geode',0,0,8.8);node('geode',-8.2,0,3);node('geode',8,0,-3.4);node('ore',3,0,-8.6);chest(-3.6,0,-8.4)}
    else if(kind==='arch'){
      let crown=0;const h=near(1.02,1.2);for(let i=0;i<=10;i++){const t=i*.314159265,[c,s]=[[1,0],[.9510565,.309017],[.809017,.5877853],[.5877853,.809017],[.309017,.9510565],[0,1]][i<=5?i:10-i],x=(i<=5?c:-c)*11.4,y=1+s*11.4*h,big=near(3.1,3.9)+(i<3||i>7?.7:0),e=wedge(x,y,near(-.35,.35),big,4.3,near(3.8,5.2),i===5?0:t+near(-.05,.05),[big*c+4*s*.92,4.2*c*.9+big*s]);if(i===5)crown=e;if(i%2||r()<.4)S('moss',{x,y:y+(4.2*c+big*s)*.46,z:0,w:(big*c+4*s)*.95,l:4.6})}
      for(const s of [-1,1]){rock(s*12.6,1.6,5.4,5,-1,near(3.4,5),{moss:1});rock(s*13.6,-2.6,4,4.4,-1,near(1.6,2.6),{moss:1});rock(s*9,3.4,3,2.6,-1,1.2);bush(s*13,near(3.4,4),1.4,2.2);bush(s*8,0,-3.4,1.6)}
      bush(-1.6,crown-.2,1.3,2);bush(6,crown-3,-1,2.3);S('vines',{x:0,y:10,z:2.3,w:9,n:5,h:2.6});chest(0,crown,-.6);node('rock',5,0,6);node('bush',-5,0,-6.5)}
    else if(kind==='fall'){
      isle(0,0,0,13.4,deep);way(0,0,17.4,2,-1);const g=max(below(0,13.6),-Y);S('pool',{x:0,z:-3.6,R:4.4,z1:13});S('fall',{x:0,z:13.1,w:4.4,y:.12,h:.12-g});S('foam',{x:0,y:g,z:13.6,w:7});
      for(const s of [-1,1]){block(s*3.1,10.6,1.5,2.4,-.6,2.5,{worn:1});rock(s*6.6,8.6,4.2,4.4,-.6,near(.8,1.5),{moss:1});rock(s*9.4,1,4.6,6,-.6,near(1.6,3),{moss:1});bush(s*8.6,1,6,2.2)}block(0,10.6,7.6,2.2,2.5,3.6,{worn:1});
      rock(0,-10,6,4,-.6,near(3,4.4),{moss:1});rock(5.4,-8.4,5,4.6,-.6,near(4.4,6),{moss:1});rock(-5.6,-8.2,4.6,4.4,-.6,near(1.8,3),{moss:1});bush(6,5,-8,2.4);S('vines',{x:-7,y:-.4,z:10.6,w:5,n:4,h:4});S('vines',{x:7.6,y:-.4,z:10,w:4,n:3,h:5});
      block(0,10.6,6,3.6,-8.4,-7.2);chest(0,-7.2,10.2);node('flower',7,0,3.6)}      // the chest is behind the water
    else if(kind==='cave'){
      base(13);for(const s of [-1,1])for(let i=0;i<3;i++)rock(s*(6.6+i%2*.5),4-i*4.4,5.6,5.4,-1,7+near(0,1.2)-(i===0?1:0),{bare:1});rock(-2.4,-8.8,6.4,4.6,-1,8.4,{bare:1});rock(3,-8.6,6,4.6,-1,7.8,{bare:1});
      block(0,3,13.4,5,6,8.3,{worn:1,dome:1});block(0,-2,14,6,6.2,9.6,{worn:1,dome:1});block(.6,-6.6,12,5,6,8.8,{worn:1,dome:1});S('moss',{x:-2,y:9.7,z:-2.4,w:10,l:7});S('moss',{x:3,y:8.4,z:3,w:9,l:5});S('moss',{x:-7,y:6.9,z:4,w:5.4,l:5});S('moss',{x:7.2,y:7.7,z:-1,w:5.6,l:6});
      for(const s of [-1,1])S('block',{x:s*3.1,y:4.5,z:4.3,w:3.6,h:1.7,l:2.4,roll:-s*.75,worn:1});S('dark',{x:0,y:0,z:-6.35,w:8,h:6.1});S('vines',{x:0,y:6.6,z:5.7,w:8,n:6,h:1.7});bush(-3.4,9.6,-1,2.8);bush(4.4,8.2,3.6,2.2);bush(-9.6,0,5.6,2.4,1);bush(9.4,0,5.4,2);rock(-10,3,3.4,4,-1,2.4,{moss:1});rock(10.2,1,3.4,4,-1,3.4,{moss:1});
      o.fire=spot(0,0,-1.6);chest(2.4,0,-4.6);node('ore',-3,0,-4.4);foe(-1,0,8)}
    else if(kind==='ruins'){
      base(13.6);for(const [x,z,w,l,h] of [[-5,2.6,8.6,5,.45],[4,2.8,9,5.2,.45],[-4.4,-3.4,9.2,6.6,.9],[4.6,-3.2,8.8,6.8,.9],[-1,7,7,3,.2]])block(x,z,w,l,-.6,h,{worn:1});
      const w=(x,l,h,v)=>block(x,-6.6,l,2.3,.8,h,{worn:1,...v});w(-3.9,2.4,6);w(3.9,2.4,6);w(-6.6,1.4,2.6);w(6.6,1.4,2.6);w(-9,1.8,near(4,5));w(9,1.8,near(3.2,5));block(-6.6,-6.6,1.7,2,3.9,5.2,{worn:1});block(6.6,-6.6,1.7,2,3.9,4.8,{worn:1});
      for(const [t,c,s] of [[0,1,0],[.6283,.809017,.5877853],[1.2566,.309017,.9510565],[1.885,-.309017,.9510565],[2.5133,-.809017,.5877853],[3.1416,-1,0]])wedge(c*3.9,6.4+s*3.9,-6.6,1.9,2.6,2.3,t,[1.9*abs(c)+2.4*s,2.4*abs(c)+1.9*s]);S('moss',{x:-2.6,y:10.9,z:-6.6,w:4.6,l:2.6});bush(-4.4,8.8,-6.4,2);bush(-9,4.5,-6.5,1.8);
      const h=near(8,10);block(10,3,3.6,3.6,-.6,1.5,{worn:1});S('block',{x:10,y:1.5,z:3,w:2.5,l:2.5,h:h-1.5,tip:.76,worn:1});solid(10,3,2.1,2.1,1.5,h);block(10,3,2.9,2.9,h,h+1.1,{worn:1});S('block',{x:10,y:h+1.1,z:3,w:1.9,l:1.9,h:1.5,worn:1});solid(10,3,1.9,1.9,h+1.1,h+2.6);block(10,3,3,3,h+2.6,h+3.6,{worn:1});
      block(-10.4,2,2.8,3.4,-.6,near(3.4,5),{worn:1});block(-8.6,6,3,2.2,-.6,1.2,{worn:1});for(let i=0;i<4;i++)S('block',{x:near(-7,7),y:.3,z:near(3,8),w:near(.7,1.4),h:.8,l:near(.7,1.3),yaw:r()*3,worn:1});ringOf(5,10.6,12,(x,z)=>bush(x,0,z,near(1.1,2)));chest(6.2,.9,-4.4);node('rock',-6,.45,3);foe(0,.45,3)}
    else if(kind==='village'){
      base(14.4);const house=(x,z,w,l,h,rise,tip)=>{S('house',{x,z,w,l,h,rise,tip});solid(x,z,w,l,-.6,h);solid(x,z,w+1,l+1,h,h+.35);solid(x,z,w*(1+tip)/2,l*(1+tip)/2,h+.35,h+rise*.55);return solid(x,z,max(.8,w*tip),max(.8,l*tip),h+rise*.55,h+rise)};
      const a=house(-6.2,-2,7.4,6.2,4.6,2,.5),b=house(4.6,-5.4,4.6,4.6,8.4,3.6,.2);house(-3.4,-6.6,4,3.6,6.2,1.3,.55);block(9.6,-.4,5,5,-.6,2.6,{worn:1});S('roof',{x:9.6,y:2.6,z:-.4,w:5.8,l:5.8,h:.5,tip:.9});solid(9.6,-.4,5.4,5.4,2.6,3.1);
      S('flag',{x:11.4,y:3.1,z:-2.2,h:4.4});S('flag',{x:-10.6,y:0,z:3.4,h:4});for(let i=0;i<5;i++)block(near(-1,1),2+i*2.3,near(3.4,4.4),2.2,-.6,.12+(4-i)*.1,{worn:1});for(let i=0;i<3;i++)S('crate',{x:near(-4,6),y:0,z:near(3,6),w:near(.8,1.2),yaw:r()*3});
      ringOf(7,11.2,12.8,(x,z)=>bush(x,0,z,near(1.2,2.2)));rock(-11.4,-4.6,3.4,3.4,-.6,near(1.2,2.4),{moss:1});chest(-6.2,a,-2);node('bush',5.4,0,8);foe(1.4,0,1.6);foe(-3,0,7);if(b>9)node('flower',9.6,3.1,.4)}
    else if(kind==='shrine'){
      base(12.6);block(0,-4,10,8,-.6,2.5,{worn:1});steps(3.8,5,5.6,0,.5,.8);for(const s of [-1,1]){block(s*2.7,-4.6,1.5,1.9,2.5,9,{worn:1});block(s*2.7,-4.6,2,2.4,2.5,3.3,{worn:1});block(s*4,.6,1.7,2.6,-.6,1.7,{worn:1});
        block(s*7.6,-3,2.1,2.1,-.6,near(4.4,5.8),{worn:1,cap:1});block(s*9,2.4,1.8,1.8,-.6,near(2.8,4),{worn:1,cap:1});const y=near(8,10);S('hang',{x:s*8.4,y,z:-5.4,w:2.6,h:4});solid(s*8.4,-5.4,2.2,2.2,y-2,y);bush(s*6.4,0,4,2);bush(s*10,0,-.6,1.8,s>0?1:0)}
      block(0,-4.6,7.4,2.3,9,10,{worn:1});S('gable',{x:0,y:10,z:-4.6,w:7.6,h:3.2,l:2.3});solid(0,-4.6,5,2.2,10,11.1);solid(0,-4.6,2.4,2.2,11.1,12.4);S('spark',{x:0,y:11.2,z:-3.3,w:1.1,h:1.7,blue:1});S('idol',{x:0,y:2.5,z:-4.8});solid(0,-4.8,1.4,1.2,2.5,5.4);
      chest(0,2.5,-7);node('flower',5.6,0,6.4);node('geode',-7,0,-7.4)}
    else if(kind==='ring'){
      base(13.4);let up=0;for(let i=0;i<18;i++){const t=(i*20-90)*.0174532925,[c0,s0]=[[0,-1],[.3420201,-.9396926],[.6427876,-.7660444],[.8660254,-.5],[.9848078,-.1736482],[.9848078,.1736482],[.8660254,.5],[.6427876,.7660444],[.3420201,.9396926],[0,1]][i<=9?i:18-i],c=i<=9?c0:-c0,e=wedge(c*8.2,8.4+s0*8.2,-3,near(2.1,2.5),3.05,2.7,t,[2.2*abs(c)+2.7*abs(s0),2.7*abs(c)+2.2*abs(s0)]);if(i===9)up=e}
      S('orb',{x:0,y:8.6,z:-3,w:2.1});steps(4.6,3,6.4,0,.45,1.1);block(0,-1,7,5,-.6,1.5,{worn:1});block(-5.6,1.4,3,3,-.6,1.7,{worn:1});block(5.2,1.2,2.2,2.4,-.6,2.6,{worn:1});sapling(-9.6,0,2.6,4.2);sapling(-10.6,0,-1.6,3.2);for(const [x,y,z] of [[11.4,9,-3],[10.6,4.6,2.4],[-11,12,-4]]){S('hang',{x,y,z,w:2.4,h:2.8});solid(x,z,2.1,2.1,y-1.8,y)}
      ringOf(6,9.6,12,(x,z)=>bush(x,0,z,near(1.1,2)));S('moss',{x:5.4,y:15.2,z:-3,w:3,l:3});chest(0,up,-3);node('geode',6.4,0,6)}
    else if(kind==='bridge'){
      isle(-19.4,0,0,8,deep);isle(19.4,0,0,8,deep*.9);way(0,15.6,12,-4,.2);for(let i=0;i<9;i++){const x=(i-4)*2.95,t=x/13.3,y=1.5*(1-t*t);block(x,near(-.15,.15),3.05,4.8,y-1.2-t*t*4.6,y,{worn:1});if(i%2===0)for(const s of [-1,1])if(r()<.7)block(x,s*2.15,near(1.4,2.6),.6,y,y+near(.5,.9),{worn:1})}
      S('moss',{x:-11,y:.75,z:1,w:4,l:3.4});S('moss',{x:8.4,y:1.05,z:-1,w:3.6,l:3});S('flag',{x:-24,y:0,z:2.4,h:5});S('flag',{x:-21.4,y:0,z:4.4,h:4.4});rock(-22.6,-4,4,3.6,-.6,near(1.4,2.4),{moss:1});bush(-17.6,0,-5.6,2.2);bush(-15.8,0,4.6,1.8);sapling(21,0,-3.4,5);block(14.4,2.9,1.5,1.5,-.6,2.6,{worn:1,cap:1});block(14.4,-2.9,1.5,1.5,-.6,2.1,{worn:1,cap:1});bush(23.4,0,3.6,2.2);bush(18.6,0,5.8,1.7);
      S('vines',{x:-14,y:-1,z:3.4,w:5,n:4,h:3});chest(24.4,0,-.8);node('bush',19,0,3);node('rock',-20,0,1)}
    else if(kind==='stairs'){
      if(air){isle(0,0,7,11,deep);way(0,7,15.4,4,-1)}const rise=.55,H=19*rise;steps(14.4,19,5.6,0,rise,.95,(i,y)=>i<9?-.6:y-2.6+(i>16?-1:0));isle(0,H,-9.4,6.6,9);
      block(-3.9,8,2.6,4,-.6,near(2.6,3.4),{worn:1,cap:1});block(3.9,10.4,2.4,3,-.6,near(1.4,2),{worn:1});block(4,4.4,2.6,3.6,-.6,near(5.4,6.4),{worn:1,cap:1});block(-3.8,2,2.2,2.6,-.6,near(7.4,8.6),{worn:1,cap:1});
      for(const s of [-1,1]){block(s*4,-5,1.9,1.9,H,H+near(2.6,3.6),{worn:1,cap:1,mark:1});bush(s*4.6,H,-11.6,2.2)}rock(-6.6,11.6,4.4,4.4,-.8,1.1,{moss:1});rock(6.8,6.6,4,4.6,-.8,near(1.4,2.2),{moss:1});
      stone(8.2,H+1.7,-12.4,2.8);stone(12.8,H+3.4,-11,2.8);isle(18.6,H+5,-8.6,3.8,6);bush(19.8,H+5,-10.2,1.8,1);chest(18.4,H+5,-7.8);node('flower',0,H,-12);node('bush',-7,0,6.4)}
    else if(kind==='stones'){
      const L=[[0,0,0,7.2,10],[12,1.9,-5,4.2,6.5],[7,3.8,-14,3.7,6],[-5,5.6,-14.6,4.5,7],[-13,7.4,-6.4,3.7,6],[-11.4,9.2,6,5.2,8]];L.forEach(([x,y,z,R,d],i)=>{isle(x,y,z,R*near(.95,1.05),d*near(.85,1.2));bush(x+R*.4,y,z-R*.35,near(1.2,2)*(i?.8:1.2),i%2?0:1);if(r()<.5)bush(x-R*.55,y,z+R*.3,near(1,1.5))});
      way(0,0,11.6,6,-1);chest(-12.4,9.2,7);node('flower',12,1.9,-4);node('geode',-5,5.6,-14);node('bush',2.6,0,3)}
    else if(kind==='tower'){
      base(12.8);const h1=near(6.4,7.4),h2=h1+near(6.6,7.8),x=.6,z=-1.4;block(x,z,8.4,8.2,-.6,h1,{worn:1});block(x+.2,z-.2,5.6,5.6,h1,h2,{worn:1});block(x+.2,z-.2,7.6,7.6,h2,h2+1.5,{worn:1,flare:1});for(const [a,b] of [[-1,-1],[1,-1],[1,1]])block(x+.2+a*2.9,z-.2+b*2.9,1.7,1.7,h2+1.5,h2+near(2.2,3.2),{worn:1});
      block(x+4.6,z+3,1.6,2.6,-.6,near(2,3.4),{worn:1});block(-5,2,2.1,2.1,-.6,8.6,{worn:1});block(-5,2,2.8,2.8,8.6,9.5,{worn:1});S('door',{x,y:0,z:z+4.16,w:2.5,h:4.6});S('slit',{x:x+.2,y:h1+2.6,z:z+2.66,w:1.1,h:2.6});S('slit',{x:x+3.06,y:h1+2.4,z:z-.2,w:1.1,h:2.4,side:1});S('moss',{x:x-3,y:h1+.1,z:z+2.6,w:3,l:3});
      way(x+.2,z-.2,9,0,h2+.6,.2);for(const [a,y,b] of [[10.6,9.4,4.4],[-9.6,13,-5]]){S('hang',{x:a,y,z:b,w:2.6,h:3.4});solid(a,b,2.3,2.3,y-2,y)}ringOf(6,9.4,11.6,(a,b)=>bush(a,0,b,near(1.2,2.1)));rock(-8.6,-5,3.4,3.2,-.6,1.6,{moss:1});chest(x-.6,h2+1.5,z-.8);node('ore',7.4,0,4.6);foe(1,0,6.4)}
    else{                                              // garden
      isle(0,0,0,15.4,deep);isle(-13.6,-1.5,9,6.2,8);isle(13.2,-1.9,9,6.6,8.4);way(0,0,24.6,2,-3);
      for(const s of [-1,1]){block(s*4.2,-4.6,1.8,8.6,-.6,6.4,{worn:1});block(s*4.6,.2,1.3,1.3,-.6,7.4,{worn:1,cap:1})}block(0,-8.2,8,1.6,-.6,6.4,{worn:1});block(0,-4.6,10.8,9.4,6.4,7.6,{worn:1});block(0,-5,6.6,6,7.6,10.4,{worn:1});S('slit',{x:0,y:8,z:-1.96,w:1.2,h:1.8});S('vines',{x:0,y:6.4,z:.4,w:9,n:6,h:2});S('moss',{x:-2.6,y:7.7,z:-1.6,w:5,l:3.6});
      block(-10,-3.4,3.8,3.8,-.6,5.4,{worn:1});block(-10,-3.4,4.6,4.6,5.4,6.2,{worn:1});S('door',{x:-10,y:0,z:-1.46,w:1.5,h:3,off:1});block(9.6,-5,2.4,2.4,-.6,near(2.6,4),{worn:1,cap:1});steps(4.4,2,6,-.3,.3,1.2);
      sapling(0,10.4,-5,7);sapling(-14.4,-1.5,9.4,5.4);sapling(14.2,-1.9,9.6,6.2);if(r()<.6)sapling(10.4,0,2,4);ringOf(9,10.8,14,(x,z)=>bush(x,0,z,near(1.2,2.4),r()<.2?1:0));bush(-2.4,7.6,-.9,1.7);
      chest(0,0,-6);node('flower',6.4,0,4.6);node('flower',-6,0,5.2);node('flower',12.6,-1.9,6.6);node('bush',-13,-1.5,6.4)}
    return o}
  return {KINDS,HOME,build}}
const WONDERS=makeWonders(), wonderName=k=>WONDERS.KINDS[k][0];
/* The highest dome under a point that is not above y */
const domeAt=(x,z,y)=>{let best=null,h=-1e3,id=0;const c=land.cellAt(x,z);for(const [k,w] of [[255,c.wonder],...c.halls.map((q,i)=>[250+i,q])])if(w?.tops.length&&!land.gone.has(land.idOf(c,k)))for(const t of w.tops){const d=((x-t[0])*(x-t[0])+(z-t[2])*(z-t[2]))/(t[3]*t[3]);if(d<1){const g=t[1]-t[4]*d;if(g<=y&&g>h){h=g;best=t;id=land.idOf(c,k)}}}return best&&{y:h,soft:best[5],id}};
/* The dome you went into from outside in this tick, however fast and whether you fell or rose. From below you still come up through it */
const domeInto=()=>{let best=null;for(const t of land.cellAt(p.x,p.z).wonder?.tops||[]){const at=(x,z)=>t[1]-t[4]*min(1,((x-t[0])*(x-t[0])+(z-t[2])*(z-t[2]))/(t[3]*t[3])),y=at(p.x,p.z);if(y>t[1]-t[4]&&p.y<y&&p.oy>=at(p.ox,p.oz)-.05&&y>(best?.y??-1e3))best={y,soft:t[5]}}return best};
