/* ---------- Weapons: how they look, move and are chosen ----------
   What a weapon is and does stands in weapons.js and life.js. Here: the models and their colours, how each attack moves the body, trails and effects, the wheel, the keys, and the wand's transformation.
   Everything is worked out from what is known of a runner (weapon, attack, how long it has been going), so your own and everybody else's look the same.
   A new weapon needs a MODEL, a line in HOLD, and an icon follows by itself. A new attack needs a line in SWINGS */

/* Models. The hand is at 0,0,0, the weapon points up (+y), its edge looks along +z. Shapes with a number get that colour of the skin: 0 metal, 1 edge, 2 handle, 3 accent, 4 gold, 5 dark, 6 light. With a colour they glow */
const plane_=(l,d)=>cutout(l,d).rotateY(-Math.PI/2), rod_=(y0,y1,r,n=6)=>limb([0,y0,0],[0,y1,0],r,r,n), gemO=(r,x,y,z,sy=1.4)=>new THREE.OctahedronGeometry(r).scale(1,sy,1).translate(x,y,z), bent=(l,s)=>l.map(([z,y])=>[z*s,y]);
const STICK=[[limb([0,-.13,0],[0,.3,0],.045,.06,6),3],[rod_(-.13,-.08,.062),4],[rod_(.24,.3,.072),4]];
const MODEL={
  katana:()=>({l:[[rod_(-.17,.17,.045),2],...[-.1,0,.1].map(y=>[bx(.1,.035,.1,0,y,0).rotateY(.785),3]),[rod_(.17,.21,.13,8),4],[rod_(-.2,-.16,.055),4],[plane_([[.05,.21],[.075,.7],[.03,1.12],[-.09,1.36],[-.05,1.05],[-.02,.7],[-.04,.21]],.035),0],[plane_([[.05,.24],[.105,.7],[.05,1.14],[-.09,1.36],[.02,1.05],[.05,.7],[.02,.24]],.014),1]]}),
  daggers:()=>({l:[[rod_(-.13,.1,.045),2],[bx(.09,.05,.26,0,.12,0),4],[ico(.06,0,-.16,0,1,1,1,0),3],[plane_([[.09,.14],[.12,.36],[0,.68],[-.06,.4],[-.05,.14]],.045),0],[plane_([[.09,.17],[.16,.37],[0,.68],[.05,.38]],.016),1]],glow:[[gemO(.035,.05,.12,0),'#ff7a3a'],[gemO(.035,-.05,.12,0),'#ff7a3a']]}),
  scythe:()=>({l:[[limb([0,-.78,0],[0,-.1,.05],.045,.05,6),5],[limb([0,-.1,.05],[0,1.2,-.04],.05,.055,6),5],...[-.5,-.05,.4].map(y=>[rod_(y-.05,y+.05,.068),3]),[ico(.13,0,1.18,-.02,1,1,1.2,0),4],[spike(0,1.2,-.1,0,.1,-.36,.1),3],[plane_([[0,1.36],[.5,1.44],[1.05,1.16],[1.42,.58],[.95,.94],[.5,1.06],[0,1.04]],.07),0],[plane_([[.05,1.12],[.5,1.14],[.98,.98],[1.42,.58],[.95,.86],[.5,.98],[.05,1.02]],.024),1],[spike(0,-.76,0,0,-.2,0,.06),4]],glow:[[gemO(.075,.09,1.19,0),'#b06bff'],[gemO(.075,-.09,1.19,0),'#b06bff']]}),
  nunchucks:()=>({l:STICK}),
  spear:()=>({l:[[limb([0,-.95,0],[0,1.12,0],.04,.045,6),2],...[-.42,.36].map(y=>[rod_(y-.07,y+.07,.058),4]),[rod_(1.06,1.18,.085),4],[plane_([[0,1.16],[.15,1.34],[0,1.86],[-.15,1.34]],.05),0],[plane_([[0,1.2],[.2,1.35],[0,1.86],[-.2,1.35]],.018),1],...[0,1,2,3].map(i=>[spike(cos(i*1.57)*.05,1.1,sin(i*1.57)*.05,cos(i*1.57)*.09,-.3,sin(i*1.57)*.09,.06,3),3]),[spike(0,-.93,0,0,-.22,0,.055),4]]}),
  hammer:()=>({l:[[limb([0,-.62,0],[0,.9,0],.05,.06,6),2],[rod_(-.68,-.6,.085),4],[rod_(-.14,-.06,.075),3],[rod_(.18,.26,.075),3],[bx(.4,.42,.78,0,1,0),0],[bx(.46,.48,.14,0,1,-.36),4],[bx(.46,.48,.14,0,1,.36),4],[bx(.44,.2,.3,0,1,0),3],[spike(0,1.2,0,0,.22,0,.13),4]],glow:[[starG(.13,.03).rotateY(Math.PI/2).translate(.235,1,0),'#ffc24a'],[starG(.13,.03).rotateY(Math.PI/2).translate(-.235,1,0),'#ffc24a']]}),
  bow:()=>({l:[[rod_(-.11,.11,.052),3],...two(s=>[[plane_([[.05,.1*s],[.13,.34*s],[.02,.68*s],[-.24,.94*s],[-.1,.66*s],[.0,.34*s],[-.05,.1*s]],.07),2],[rod_(.1*s-.025,.1*s+.025,.066),4],[plane_([[-.24,.94*s],[-.1,1.02*s],[-.17,.9*s]],.05),3],[plane_([[.05,.3*s],[.2,.46*s],[.06,.56*s]],.03),6]])]}),
  bazooka:()=>({l:[[lathe([[.17,-.62],[.13,-.5],[.13,.34],[.17,.5],[.33,.78],[.29,.78],[.12,.46]],9).translate(0,0,-.2),4],...[-.42,-.05,.3].map(y=>[torus(.145,.035,0,0,0,9).rotateX(Math.PI/2).translate(0,y,-.2),3]),[bx(.08,.12,.18,0,0,-.02),2],[bx(.08,.1,.16,0,.32,-.03),2],[lathe([[0,-.64],[.15,-.6]],8).translate(0,0,-.2),5],[bx(.04,.2,.1,0,.1,-.38),0],[torus(.07,.018,0,0,0,8).rotateX(Math.PI/2).translate(0,.2,-.46),3]],glow:[[starG(.09,.03).rotateY(Math.PI/2).translate(.16,.12,-.2),'#bff3ff'],[starG(.09,.03).rotateY(Math.PI/2).translate(-.16,.12,-.2),'#bff3ff']]}),
  boomerang:()=>({l:[[plane_([[-.07,-.12],[.09,-.1],[.13,.34],[.5,.62],[.44,.78],[-.02,.5],[-.1,.3]],.075),0],[plane_([[-.075,-.12],[.095,-.1],[.1,.04],[-.08,.04]],.09),2],[plane_([[.42,.56],[.5,.62],[.44,.78],[.34,.72]],.09),3],[plane_([[-.03,.34],[.14,.38],[.07,.52],[-.05,.47]],.09),4]],glow:[[gemO(.045,.045,.42,.05,1),'#ffc24a'],[gemO(.045,-.045,.42,.05,1),'#ffc24a']]}),
  pickaxe:()=>({l:[[limb([0,-.58,0],[0,.98,0],.048,.058,7),2],[rod_(-.64,-.55,.075),5],...[-.3,-.16].map(y=>[rod_(y-.05,y+.05,.066),3]),[bx(.2,.26,.24,0,.92,0),5],[bx(.23,.07,.27,0,1.03,0),4],[bx(.23,.07,.27,0,.81,0),4],
      ...two(s=>[[plane_([[.1*s,.84],[.1*s,1.03],[.42*s,1.02],[.86*s,.72],[.4*s,.82]],.13),0],[plane_([[.3*s,.83],[.3*s,1.04],[.52*s,.99],[.93*s,.66],[.45*s,.79]],.05),1]])],glow:[[gemO(.05,.12,.92,0,1),'#ffb45a'],[gemO(.05,-.12,.92,0,1),'#ffb45a']]}),
  rod:()=>({l:[[limb([0,-.5,0],[0,.1,0],.05,.045,7),2],[limb([0,.1,0],[0,1.1,.05],.034,.024,6),0],[limb([0,1.1,.05],[0,1.95,.2],.024,.01,5),0],[rod_(-.56,-.48,.065),4],[rod_(-.02,.06,.056),3],[rod_(.1,.14,.048),4],[new THREE.CylinderGeometry(.095,.095,.1,9).rotateZ(Math.PI/2).translate(0,-.12,.11),5],[new THREE.CylinderGeometry(.06,.06,.13,9).rotateZ(Math.PI/2).translate(0,-.12,.11),6],[bx(.16,.025,.03,.11,-.12,.17),4],
      ...[[.5,.02],[1.05,.05],[1.55,.13],[1.93,.2]].map(([y,z])=>[torus(.035,.009,0,0,0,6).rotateX(Math.PI/2).translate(0,y,z+.04),4])]}),
  wand:()=>({l:[[limb([0,-.24,0],[0,.36,0],.03,.036,6),6],[ico(.05,0,-.27,0,1,1,1,0),4],...[-.12,.08,.24].map(y=>[torus(.042,.014,0,0,0,7).rotateX(Math.PI/2).translate(0,y,0),4]),[starG(.27,.07).rotateY(Math.PI/2).translate(0,.64,0),4],[moonG(.33,.05).rotateY(Math.PI/2).rotateX(1.2).translate(0,.62,0),0],...two(s=>[[plane_([[0,.38],[.19*s,.5],[.22*s,.34],[.05*s,.34]],.045),3],[plane_([[.02*s,.37],[.12*s,.2],[.2*s,.04],[.09*s,.08],[0,.3]],.02),1]]),[gemO(.05,0,.36,0,1),3]],glow:[[gemO(.095,0,.64,0,1.15),'#ff9fd8'],[gemO(.03,0,.95,0),'#fff0b0']]}),
};
/* Colours: metal, edge, handle, accent, gold, dark, light, and the trail. `classic` is each weapon's own; the others fit all of them and change nothing but the look */
const CLASSIC={katana:['#cfd8de','#ffffff','#3a2b3e','#e2452b','#f0b84a','#2b2a3a','#f4e6cd','#dff6ff'],daggers:['#b9c6d0','#ffffff','#5a3a34','#e2452b','#f0b84a','#2b2a3a','#f4e6cd','#ffb98a'],scythe:['#6a5a86','#d9c9ff','#3a2b3e','#e2452b','#d9a441','#3b2f4a','#f4e6cd','#c49bff'],nunchucks:['#cfd8de','#ffffff','#3a2b3e','#e2452b','#f0b84a','#2b2a3a','#f4e6cd','#ffd08a'],spear:['#bcd6d2','#ffffff','#8a5a38','#e2452b','#f0b84a','#3a2b3e','#f4e6cd','#bff3e0'],hammer:['#9d93ad','#d8d0dc','#6e4636','#e2452b','#f0b84a','#3a2b3e','#f4e6cd','#ffd08a'],
  bow:['#cfd8de','#ffffff','#b0683a','#e2452b','#f0b84a','#3a2b3e','#91b99a','#ffe2a0'],bazooka:['#a9c9e9','#ffffff','#6e4636','#e2452b','#e0a83e','#3a2b3e','#f4e6cd','#ffd08a'],boomerang:['#f0dfc2','#ffffff','#6e4636','#e2452b','#f5a64c','#3a2b3e','#91b99a','#ffd08a'],wand:['#c9b6f2','#ffd9ee','#f3c6e0','#ff6a5a','#ffd36b','#8f7ac0','#fff3fa','#ff9fd8']};
/* A tool looks like what it was last made of. Everybody else's is drawn plain: which one they have is not sent. */
const TOOL_LOOK={pickaxe:[['#b98a56','#d9b27c','#8a5a38','#e2452b','#6e4636','#5a3a2c','#f4e6cd','#ffd9a0'],['#a9a0a8','#d5ccd2','#8a5a38','#e2452b','#8a5a38','#6b626e','#f4e6cd','#e9e2ee'],['#c3d2dc','#ffffff','#5a3a34','#e2452b','#f0b84a','#3a3f52','#f4e6cd','#dff6ff'],['#8a5cf0','#d9c6ff','#3a2b52','#e2452b','#f5cf7a','#4a2f86','#f4e6cd','#b98aff']],
  rod:[['#b98a56','#d9b27c','#6e4636','#e2452b','#a5733f','#5a3a2c','#f4e6cd','#ffd9a0'],['#c79a5e','#e8c890','#4a6a5a','#e2452b','#f0b84a','#3a4a44','#f4e6cd','#ffe2a0'],['#b9cbd8','#ffffff','#3a2b3e','#e2452b','#f0b84a','#2f3850','#f4e6cd','#dff6ff'],['#a98aff','#e6dcff','#2e2f5a','#e2452b','#ffe08a','#1d1f3e','#f4e6cd','#c9a8ff']]};
for(const [id,l] of Object.entries(TOOL_LOOK))CLASSIC[id]=l[0];
const COATS={ember:['#5a2a2a','#ff9a4a','#2b1a1c','#ff5a2a','#ffb14a','#2b1a1c','#ffd9a8','#ff8a3a'],frost:['#a9dcf0','#f4ffff','#3d5a80','#e85b3f','#dff6ff','#2e3f5e','#cfe9f7','#bff3ff'],rose:['#f2b8c6','#fff0f4','#8a4a5a','#e2452b','#f5cf9a','#5a2f3e','#ffe0e8','#ffb7c5'],moon:['#8f9fd0','#f4f0ff','#2e2f5a','#e8894a','#e6e0ff','#1d1f3e','#c9c6f0','#d0c9ff'],obsidian:['#2b2538','#b06bff','#1a1622','#e2452b','#8f62b0','#120f18','#5a4a78','#b06bff']};
const GEAR=new Map(), gearOf=(id,coat)=>{const k=id+coat;if(!GEAR.has(k)){const L=(GEAR.get(id)||GEAR.set(id,(()=>{const q=MODEL[id]();return {g:mergeT(q.l),glow:q.glow&&mergeC(q.glow)}})()).get(id)),c=COATS[coat]||TOOL_LOOK[id]?.[coat]||CLASSIC[id];
  GEAR.set(k,{...L,c,trail:new THREE.Color(c[7]),m:mat('#fff',{map:hide_(c.slice(0,7),ARMS.indexOf(id)+40),flatShading:true,roughness:.6,envMapIntensity:.7,side:THREE.DoubleSide})})}return GEAR.get(k)};
const piece=(G,shade=true)=>{const g=new THREE.Group(),b=new THREE.Mesh(G.g,G.m);b.castShadow=b.receiveShadow=shade;g.add(b);if(G.glow)g.add(new THREE.Mesh(G.glow,eyeM));return g};
const chainG=new THREE.TorusGeometry(.032,.012,4,7), chainM=mat('#8a93a0',{metalness:.6,roughness:.4}), stringM=new THREE.MeshBasicMaterial({color:'#fff3df'}), stringG=new THREE.CylinderGeometry(.008,.008,1,4).rotateX(Math.PI/2).translate(0,0,.5);
const arrowG=mergeC([[rod_(-.5,.42,.018,5),'#8a5a38'],[gemO(.055,0,.47,0,2),'#e8f4f8'],...two(s=>[[plane_([[0,-.5],[.09*s,-.52],[.09*s,-.36],[0,-.28]],.012),'#e2452b']]),[cutout([[0,-.5],[.09,-.52],[.09,-.36],[-.09,-.36],[-.09,-.52]],.012),'#f5a64c']]), arrowM=mat('#fff',{vertexColors:true,flatShading:true});

/* How a body moves. Everything is measured from the shoulders and turns with the chest: right, up, ahead.
   A step of a swing: [when, hand (3), where the weapon points (3), chest turned to the left, chest bent forward]. when: 0 it starts, 1 it lands, 2 it is over. e: where the edge looks */
const SWINGS={
  cutR:{e:[-1,-.35,.1],k:[[0,.46,.2,-.06,.65,.75,-.3,-.75,-.05],[1,.1,-.1,.42,-.05,-.05,1,.15,.14],[1.5,-.2,-.24,.28,-.95,-.3,.25,.6,.16]]},
  cutL:{e:[1,-.25,.1],k:[[0,-.18,.12,.24,-.9,.55,0,.65,0],[1,.14,-.06,.43,.05,0,1,-.05,.1],[1.5,.48,-.1,.14,.95,-.2,.25,-.55,.06]]},
  over:{e:[0,-1,.4],k:[[0,.22,.42,-.04,.1,.75,-.7,-.25,-.28],[1,.1,-.06,.44,0,-.1,1,.1,.38],[1.5,.06,-.28,.36,0,-.6,.8,.1,.46]]},
  rise:{e:[0,1,.2],k:[[0,.34,-.42,.1,.35,-.85,.3,-.45,.34],[1,.14,.06,.44,0,.35,1,.15,.02],[1.5,.12,.42,.18,-.1,1,.05,.25,-.24]]},
  thrust:{e:[0,-1,0],k:[[0,.38,-.12,-.16,.06,.04,1,-.7,.02],[1,.1,-.02,.46,-.02,.02,1,.4,.22],[1.4,.12,-.04,.42,-.02,.02,1,.3,.18]]},
  lunge:{e:[0,-1,0],k:[[0,.4,-.08,-.24,.08,.02,1,-1,-.08],[1,.06,-.02,.47,-.02,0,1,.6,.38],[1.5,.08,-.04,.45,-.02,0,1,.5,.34]]},
  sweepR:{e:[-1,-.1,0],k:[[0,.42,.14,-.12,.95,.35,-.4,-1,0],[1,.1,-.12,.4,.12,-.06,1,.05,.2],[1.5,-.22,-.06,.26,-1,.05,.15,.95,.12]]},
  sweepL:{e:[1,-.1,0],k:[[0,-.2,.08,.2,-1,.3,-.05,1,0],[1,.12,-.12,.42,-.05,-.06,1,0,.2],[1.5,.46,-.02,.1,1,.1,.1,-.85,.1]]},
  spin:{e:[-1,0,0],turn:1,k:[[0,.4,-.02,.16,.75,.08,.7,-.4,.06],[2,.4,-.02,.16,.75,.08,.7,-.2,.06]]},
  spin3:{e:[-1,0,0],turn:3,k:[[0,.38,-.04,.2,.7,.06,.75,-.3,.1],[2,.38,-.04,.2,.7,.06,.75,-.3,.1]]},
  vault:{e:[0,0,1],k:[[0,.2,.1,.36,0,-.9,.5,-.1,.3],[1,.14,-.1,.4,0,-1,.05,.1,.35],[1.6,.3,.3,.1,.3,.7,.6,-.2,-.1]]},
  slam:{e:[0,-1,.5],k:[[0,.12,.46,-.02,0,.6,-.85,0,-.36],[.85,.12,.46,-.04,0,.55,-.9,0,-.4],[1,.08,-.3,.42,0,-.45,.95,0,.62],[1.6,.08,-.32,.4,0,-.45,.95,0,.6]]},
  recoil:{e:[0,-1,0],aim:1,k:[[0,.22,-.06,.2,0,0,1,-.35,.05],[1,.24,.06,-.04,0,.18,1,-.5,-.24],[2,.22,-.06,.2,0,0,1,-.35,.05]]},
  kick:{e:[0,0,1],k:[[0,.2,-.1,.24,0,-1,.15,0,.3],[1,.2,.18,.18,0,-1,.05,0,-.1],[2,.22,0,.2,0,-.7,.6,-.1,0]]},
  throw_:{e:[-1,-.2,0],k:[[0,.46,.3,-.18,.4,.8,-.6,-.9,-.12],[1,.12,.12,.45,0,.5,1,.5,.22],[1.4,.18,.1,.36,0,.8,.6,.1,.04]]},
  cast:{e:[-1,0,0],aim:.85,k:[[0,.4,.32,-.04,.2,1,-.3,-.45,-.1],[1,.14,.08,.46,0,.1,1,.35,.12],[1.5,.18,.04,.42,0,.3,1,.2,.06]]},
  castL:{e:[1,0,0],aim:.85,k:[[0,-.16,.26,.26,-.6,.9,.1,.5,-.05],[1,.18,.04,.46,0,.1,1,-.1,.1],[1.5,.4,.02,.3,.5,.3,.9,-.3,.05]]},
  twirlUp:{e:[0,0,1],turn:1,k:[[0,.24,.0,.36,0,.3,1,0,.2],[1,.2,.46,.08,.05,1,.05,0,-.14],[2,.2,.4,.12,0,1,.1,0,-.05]]},
  starburst:{e:[0,0,1],turn:2,k:[[0,.06,-.08,.36,0,1,.2,0,.24],[.6,.16,.3,.24,0,1,.1,0,.05],[1,.18,.48,.04,0,1,0,0,-.22],[1.7,.18,.48,.04,0,1,0,0,-.2]]},
};
/* At rest: hand, direction, chest turn and bend; e: edge; two: where on the shaft the left hand holds */
const HOLD={
  katana:{k:[.3,-.3,.22,-.1,.62,.8,-.2,.05],e:[0,-1,.6]}, daggers:{k:[.3,-.26,.26,-.25,.35,.9,-.1,.12],e:[0,-1,.3]}, scythe:{k:[.3,-.18,.16,-.35,.95,.1,-.25,.04],e:[-.2,0,1],two:-.36}, nunchucks:{k:[.36,-.2,.2,.1,.75,.5,-.2,.05],e:[0,0,1]},
  spear:{k:[.32,-.22,.1,-.25,.45,.9,-.4,.04],e:[0,-1,0],two:.34}, hammer:{k:[.3,-.12,.16,-.2,.9,-.35,-.2,.04],e:[0,0,1],two:-.38}, bow:{k:[.26,-.3,.12,0,0,1,0,.02],e:[0,0,1]}, bazooka:{k:[.24,-.1,.16,-.1,.25,1,-.35,.02],e:[0,-1,.2],two:.32,aim:.5},
  pickaxe:{k:[.3,-.14,.18,-.18,.9,.3,-.2,.04],e:[0,0,1],two:-.34}, rod:{k:[.3,-.24,.24,-.08,.75,.8,-.15,.04],e:[0,0,1]},
  boomerang:{k:[.34,-.24,.18,.1,.9,.35,-.1,.04],e:[-.5,0,1]}, wand:{k:[.3,-.16,.26,-.12,1,.3,-.12,0],e:[-1,0,0]},
};
// the main button held down until a charged attack is ready
const READY={katana:[.36,-.1,-.12,.2,.1,-1,-.8,.12],daggers:[.4,.05,-.1,.4,.5,-.5,-.5,.15],scythe:[.26,.4,-.1,.4,.8,-.6,-.6,-.15],nunchucks:[.3,.42,-.02,.1,.8,-.5,-.4,-.1],spear:[.4,-.08,-.24,.08,.02,1,-1,-.02],hammer:[.2,.42,-.08,.15,.7,-.8,-.35,-.3],bazooka:[.24,-.06,.1,0,.05,1,-.45,-.05],boomerang:[.46,.3,-.2,.4,.8,-.6,-1,-.1],wand:[.2,.36,.1,0,1,.1,-.2,-.06]};
const STOWED=[5,8,9,11], unit=(a,i=0)=>{const l=hypot(a[i],a[i+1],a[i+2])||1;a[i]/=l;a[i+1]/=l;a[i+2]/=l;return a}, mirror=f=>{for(const i of [0,3,8])f[i]*=-1;f[6]*=-1;return f};
const f_=k=>[k[0],k[1],k[2],k[3],k[4],k[5],k[6],k[7],0];             // hand, direction, chest turn, bend, and a spare
function swingAt(a,q){                               // one swing at the moment q, 0 to 2
  const l=SWINGS[a].k;let i=0;while(i<l.length-1&&l[i+1][0]<=q)i++;const A=l[i],B=l[min(i+1,l.length-1)],u=B===A?0:(q-A[0])/(B[0]-A[0]),k=q<1?u*u*(1.6-.6*u):1-(1-u)**2;return f_(A.slice(1).map((v,j)=>v+(B[j+1]-v)*k))}
const FLURRY=['cutR','cutL','rise','cutL','cutR','over'];
/* The pose the arms are after, for the state S of a weapon: {n, mv, t (ticks), hold 0..1}. Returns [right hand, left hand or null, turn of the whole body, how much it follows the aim, edge] */
function gearPose(S,T){
  const id=ARMS[S.n],H=HOLD[id],M=S.mv&&ATTACKS[id][S.mv],dual=id==='daggers';let R=f_(H.k),L=dual?mirror(f_(H.k)):null,e=H.e,turn=0,aim=H.aim||0;
  if(!M){const w=calm?0:sin(T*2)*.012;R[1]+=w;if(L)L[1]-=w;
    if(S.hold>.12&&READY[id]){const k=min(1,(S.hold-.12)*5),q=READY[id];for(let i=0;i<8;i++)R[i]+=(q[i]-R[i])*k;if(L){const m=mirror(f_(q));for(let i=0;i<6;i++)L[i]+=(m[i]-L[i])*k}aim=H.aim||0;if(S.hold>=1&&!calm)R[1]+=sin(T*50)*.008}
    else if(id==='nunchucks'&&!calm&&S.still){const w=T*7;R[3]=sin(w)*.9;R[4]=cos(w)*.9;R[5]=.45;R[2]=.3}      // it cannot be kept still
    return [R,L,0,aim,e]}
  if(M.a==='loose')return [R,L,0,aim,e];              // the bow has its own arms, see gearHands
  const at=M.at,end=M.secs;let q,a=M.a,side=0;const u=S.t/end;
  if(a==='flurry'){let i=at.findIndex(h=>S.t<h);if(i<0)i=at.length-1;const from=i?at[i-1]:0;q=S.t<at[i]?(S.t-from)/(at[i]-from):1+(S.t-at[i])/(end-at[i]);a=i===at.length-1?'over':FLURRY[i%5];side=dual&&i<at.length-1?i%2?-1:1:0}
  else{q=S.t<at[0]?S.t/at[0]:1+(S.t-at[0])/(end-at[0]);if(dual)side=a==='cutL'?-1:a==='cutR'?1:0}
  if(a==='twirl'){const w=u*Math.PI*6;R=f_([.18,.04,.38,sin(w),cos(w),.25,.1,.08]);return [R,null,0,0,[0,0,1]]}
  const A=dual&&a==='cutL'?'cutR':a==='cross'?'cutR':a, F=swingAt(A,min(2,q)), W=SWINGS[A], out=clamp((q-1.55)/.45,0,1);           // the last bit leads back to rest
  if(!W.turn)for(let i=0;i<8;i++)F[i]+=(H.k[i]-F[i])*out;
  if(W.turn){turn=Math.PI*2*W.turn*(W.k===SWINGS.starburst.k?smooth(0,1,min(1,S.t/at[0])):smooth(0,1,u)*.35+u*.65)}
  if(dual){const m=mirror([...F]);if(side>=0)R=F;if(side<=0)L=m;const tw=side<0?m[6]:side>0?F[6]:0;R[6]=tw;R[7]=F[7];if(W.turn)L=mirror([...F])}else R=F;
  return [R,L,turn,(W.aim||0)*(1-out)+aim*out,W.e]}
const aimV=S=>{const c=Math.sqrt(max(0,1-S.fy*S.fy));return [-sin(S.look)*c,S.fy,-cos(S.look)*c]};

/* What a body needs before its pose is solved (chest and turn), and after (the hands and the weapon in them) */
function gearChest(o,s,dt){
  const S=s.arm,G=o.gear||={f:null,l:null,turn:0};G.on=!!S&&!STOWED.includes(s.pose)&&s.pose!==7;if(!G.on){G.f=null;return 0}
  S.still=s.pose===0&&s.speed<.5;G.p=gearPose(S,performance.now()/1000);const [R,L,turn]=G.p,k=1-Math.exp(-dt*(S.mv?34:13)),to=(a,b)=>{if(!a)return [...b];for(let i=0;i<9;i++)a[i]+=(b[i]-a[i])*k;return a};
  if(ARMS[S.n]==='bow'){const pull=S.mv?1:S.hold;R[6]=-.95*min(1,pull*4)}
  G.f=to(G.f,R);G.l=L&&to(G.l,L);bend(o,1,qmul4(ry(G.f[6]),rx(-G.f[7])),s.pose===2||s.pose===6?.35:.85);
  return turn}
const gM=new THREE.Matrix4(), gX=V3(), gY=V3(), gZ=V3(), T3=(o,x,y,z)=>{const v=[0,0,0];qrot(v,o.gear.q,0,x,y,-z);return v};
function putGear(g,at,d,e){                          // stand a weapon in a hand: up along d, edge toward e
  gY.set(...d).normalize();gZ.set(...e).addScaledVector(gY,-(e[0]*gY.x+e[1]*gY.y+e[2]*gY.z));if(gZ.lengthSq()<1e-4)gZ.set(gY.y,gY.z,-gY.x).cross(gY);gZ.normalize();gX.crossVectors(gY,gZ);gM.makeBasis(gX,gY,gZ);g.position.set(...at);g.quaternion.setFromRotationMatrix(gM)}
const palm=(o,j)=>{const h=HERO.hand[j],v=[0,0,0];qrot(v,o.Q,j*4,h[0],h[1],h[2]);return [o.P[j*3]+v[0],o.P[j*3+1]+v[1],o.P[j*3+2]+v[2]]};
const stretch_=(m,a,b)=>{m.position.set(...a);m.lookAt(...b);m.scale.z=hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])};
function gearHands(o,s,dt){
  const S=s.arm,G=o.gear;if(!S)return dropGear(o);const id=ARMS[S.n],coat=WEAPONS[id].tool?o===me&&net?tierOf(id,mine()):0:o.wear?.arms||'classic',c=gearOf(id,coat);
  if(G.n!==S.n||G.coat!==coat||!G.root){const was=G.n;dropGear(o);Object.assign(G,{n:S.n,coat,born:performance.now(),root:new THREE.Group(),last:null,kid:null});G.root.userData.gear=true;scene.add(G.root);G.main=piece(c);G.root.add(G.main);
    if(id==='daggers'||id==='nunchucks'){G.kid=piece(c);G.root.add(G.kid)}if(id==='nunchucks'){G.links=[0,1,2,3].map(()=>{const l=new THREE.Mesh(chainG,chainM);G.root.add(l);return l});G.end=null}
    if(id==='bow'){G.strings=[0,1].map(()=>{const l=new THREE.Mesh(stringG,stringM);G.root.add(l);return l});G.arrow=new THREE.Mesh(arrowG,arrowM);G.root.add(G.arrow)}if(was!==undefined)G.fresh=true}
  // the frame it is all measured in stands upright and turns with the chest. In a flip, a dive or a slide it goes with the chest entirely
  const free_=[1,2,3,6].includes(s.pose)&&(s.pose!==1||o.flip<1)||!G.on;G.tip_=(G.tip_||0)+((free_?1:0)-(G.tip_||0))*(1-Math.exp(-dt*16));G.q=ry(o.yaw+(G.f?.[6]||0)*.85);qmix(G.q,0,o.Q,4,G.on?G.tip_:1);
  const born=(performance.now()-G.born)/1000,pop=calm?1:born<.1?.01:min(1,(born-.1)/.16)*(1+.25*sin(clamp((born-.1)/.25,0,1)*Math.PI)),dance=s.pose===7&&s.emote?.[2].wand?.(s.et);G.root.visible=true;for(const m of [G.main,G.kid])if(m){m.visible=true;m.scale.setScalar(pop)}
  const P=o.P,sh=[P[3],P[4],P[5]],add=(v,x,y,z)=>{const q=T3(o,x,y+.29,z);return [v[0]+q[0],v[1]+q[1],v[2]+q[2]]},from=(f,i)=>T3(o,f[i],f[i+1],f[i+2]);
  if(!G.on&&!dance){                                 // both hands are busy: it hangs on the back
    const m=G.main;putGear(m,add(sh,id==='bow'||id==='wand'?.1:-.26,id==='wand'?-.1:-.42,-.36),T3(o,id==='bow'||id==='wand'?-.2:.6,1,-.05),T3(o,0,0,-1));if(id==='daggers')putGear(G.kid,add(sh,.26,-.42,-.36),T3(o,-.6,1,-.05),T3(o,0,0,-1));
    if(id==='nunchucks'){const a=[m.position.x,m.position.y,m.position.z],q=T3(o,.14,0,0);putGear(G.kid,[a[0]+q[0],a[1]+q[1],a[2]+q[2]],T3(o,.6,1,-.05),T3(o,0,0,-1));for(const l of G.links)l.visible=false;G.end=null}
    if(id==='bow'){G.arrow.visible=false;bowString(G)}G.tip=null;return}
  if(dance){const h=palm(o,6);putGear(G.main,h,T3(o,...dance),T3(o,1,0,0));G.tip=tipOf(G.main,.7);return}
  const [,,,aim,edge]=G.p,F=G.f,A=aimV(S),slide=s.pose===2;let d=from(F,3);unit(d);if(aim){for(let i=0;i<3;i++)d[i]+=(A[i]-d[i])*aim;unit(d)}
  if(id==='bow'){                                    // left hand on the bow, right hand on the string
    const pull=S.mv?1-clamp(S.t/8,0,1):S.hold,up=min(1,(S.mv?1:S.hold)*5),rest=add(sh,-.3,-.34,.16),hi=[sh[0]+A[0]*.46-cos(S.look)*.12,sh[1]+.24+A[1]*.46,sh[2]+A[2]*.46+sin(S.look)*.12],w=G.w=(G.w||0)+(up-(G.w||0))*(1-Math.exp(-dt*22)),t=rest.map((v,i)=>v+(hi[i]-v)*w);
    reach(o,3,4,-1,...t,0,-.15,0);const g=palm(o,4),lie=T3(o,.35,.45,.85),dir=[0,1,0].map((v,i)=>lie[i]+(v-lie[i])*w),ed=T3(o,0,-1,.6).map((v,i)=>v+(A[i]-v)*w);putGear(G.main,g,dir,ed);
    const back=.17+pull*.34,nock=[g[0]-A[0]*back,g[1]-A[1]*back,g[2]-A[2]*back];if(w>.2){reach(o,5,6,-1,...nock,0,.12,0);G.arrow.visible=!S.mv;putGear(G.arrow,[nock[0]+A[0]*.5,nock[1]+A[1]*.5,nock[2]+A[2]*.5],A,[0,1,0])}else{reach(o,5,6,-1,...add(sh,.34,-.36,.12),0,-.1,.1);G.arrow.visible=false}
    bowString(G,w>.2&&!S.mv&&pull>.02?palm(o,6):null);G.tip=null;return}
  const lift=aim?A[1]*.22*aim:0;if(!(slide&&!S.mv))reach(o,5,6,-1,...add(sh,F[0],F[1]+lift,F[2]),0,-.12,0);const h=palm(o,6),E=T3(o,...edge);putGear(G.main,h,d,E);
  if(id==='boomerang'){const M=ATTACKS[id][S.mv],gone=S.mv&&M.away&&S.t>=M.at[0];G.main.visible=!gone;if(M&&!gone&&M.away)G.main.rotateX(S.t*.05)}
  const two=HOLD[id].two;                            // the left hand goes to the shaft whenever it can get there, unless a wall or the ground needs it
  if(two!==undefined&&![2,4,6].includes(s.pose)){const t=[h[0]+d[0]*two,h[1]+d[1]*two,h[2]+d[2]*two],far=hypot(t[0]-P[9],t[1]-P[10],t[2]-P[11]),w=G.lw=(G.lw||0)+((far<.56?1:0)-(G.lw||0))*(1-Math.exp(-dt*18)),q=palm(o,4);if(w>.02)reach(o,3,4,-1,...q.map((v,i)=>v+(t[i]-v)*w),0,-.12,0)}
  if(id==='daggers'){const l=G.l;reach(o,3,4,-1,...add(sh,l[0],l[1],l[2]),0,-.12,0);putGear(G.kid,palm(o,4),from(l,3),T3(o,-edge[0],edge[1],edge[2]))}
  if(id==='nunchucks')chain(G,h,d,dt);
  G.tip=tipOf(id==='nunchucks'?G.kid:G.main,LONG[id]);if(id==='daggers')G.tip2=tipOf(G.kid,LONG[id])}
const LONG={katana:1.3,daggers:.66,scythe:1.1,nunchucks:.32,spear:1.8,hammer:1.05,bazooka:.8,boomerang:.7,wand:.64,pickaxe:.95,rod:1.9};
const tipOf=(m,y)=>{gY.set(0,y,0).applyQuaternion(m.quaternion).add(m.position);gZ.set(0,y*.45,0).applyQuaternion(m.quaternion).add(m.position);return [gY.x,gY.y,gY.z,gZ.x,gZ.y,gZ.z]};
function bowString(G,hand){const m=G.main;[1,-1].forEach((s,i)=>{gY.set(0,.93*s,-.23).applyQuaternion(m.quaternion).add(m.position);gZ.set(0,0,-.2).applyQuaternion(m.quaternion).add(m.position);stretch_(G.strings[i],[gY.x,gY.y,gY.z],hand||[gZ.x,gZ.y,gZ.z])})}
function chain(G,h,d,dt){                            // the loose half: a weight on a chain that wants to fly on
  const top=[h[0]+d[0]*.3,h[1]+d[1]*.3,h[2]+d[2]*.3],L=.2,B=.36,E=G.end||={p:[top[0],top[1]-L-B,top[2]],v:[0,0,0],top};if(hypot(top[0]-E.top[0],top[1]-E.top[1],top[2]-E.top[2])>2)Object.assign(E,{p:[top[0],top[1]-L-B,top[2]],v:[0,0,0]});
  for(let n=max(1,Math.ceil(dt/.006)),k=dt/n,i=1;i<=n&&dt;i++){const t=top.map((v,j)=>E.top[j]+(v-E.top[j])*i/n);E.v[1]-=14*k;const was=[...E.p];for(let j=0;j<3;j++){E.v[j]*=1-1.6*k;E.p[j]+=E.v[j]*k}const q=E.p.map((v,j)=>v-t[j]),l=hypot(...q)||1;for(let j=0;j<3;j++){E.p[j]=t[j]+q[j]/l*(L+B);E.v[j]=clamp((E.p[j]-was[j])/k,-22,22)}}
  E.top=top;const u=unit(E.p.map((v,j)=>v-top[j]));putGear(G.kid,[top[0]+u[0]*(L+B-.1),top[1]+u[1]*(L+B-.1),top[2]+u[2]*(L+B-.1)],u.map(v=>-v),[u[1],u[2],-u[0]]);
  G.links.forEach((l,i)=>{l.visible=true;const k=(i+.5)/4*L;l.position.set(top[0]+u[0]*k,top[1]+u[1]*k,top[2]+u[2]*k);l.quaternion.copy(G.kid.quaternion);l.rotateY(i%2*1.57)})}
function dropGear(o){const G=o.gear;if(!G?.root)return;G.root.removeFromParent();G.root=null;G.n=undefined;G.tip=null;G.trail&&(G.trail.visible=false)}
function forgetGear(o){dropGear(o);if(o.gear?.trail)scrap(o.gear.trail);if(o.aura)endAura(o);o.gear=null}

/* A trail behind the tip while a blow is under way */
const TR=16, trailM=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending});
function ribbon(o,S,now){
  const G=o.gear;if(!G)return;const id=ARMS[S?.n],M=id&&S.mv&&ATTACKS[id][S.mv],on=M&&!M.shot&&G.tip&&!calm;if(!on&&!G.pts?.length)return;
  if(!G.trail){const g=new THREE.BufferGeometry(),ix=[];for(const b of [0,TR*2])for(let i=0;i<TR-1;i++){const a=b+i*2;ix.push(a,a+1,a+2,a+1,a+3,a+2)}g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(TR*12),3));g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(TR*16),4));g.setIndex(ix);G.trail=new THREE.Mesh(g,trailM);G.trail.frustumCulled=false;scene.add(G.trail);G.pts=[]}
  const L=G.pts;if(on)L.unshift({at:now,a:G.tip,b:id==='daggers'?G.tip2:null});while(L.length&&(L.length>TR||now-L.at(-1).at>170))L.pop();G.trail.visible=L.length>1;if(!G.trail.visible)return;
  const p=G.trail.geometry.attributes.position,c=G.trail.geometry.attributes.color,C=gearOf(id||ARMS[1],G.coat||'classic').trail;for(let i=0;i<TR;i++){const q=L[min(i,L.length-1)],k=max(0,1-(now-q.at)/170)*.75;for(const [b,t] of [[0,q.a],[TR*2,q.b||q.a]]){const j=b+i*2;p.setXYZ(j,t[0],t[1],t[2]);p.setXYZ(j+1,t[3],t[4],t[5]);c.setXYZW(j,C.r*1.6,C.g*1.6,C.b*1.6,k);c.setXYZW(j+1,C.r,C.g,C.b,0)}}p.needsUpdate=c.needsUpdate=true}

/* ---------- Effects ---------- */
const MAGIC={c:[glowOf('#ff9fd8',1.9),glowOf('#ffe28a',1.9),glowOf('#bff3ff',1.7),glowOf('#d0b0ff',1.8)],k:[1,1,3,0],s:1.8,g:.6}, HEARTS_={...MAGIC,k:[3],s:1.7,g:-.4};
const magicM=(c,o=.9)=>new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(1.6),transparent:true,opacity:o,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending});
const outline_=(n,r,w,dent=1)=>{const l=[],P=i=>{const a=i*Math.PI*2/n,q=i%2?r*dent:r;return [sin(a)*q,cos(a)*q]};for(let i=0;i<n;i++){const [x,y]=P(i),[X,Y]=P(i+1),d=hypot(X-x,Y-y);l.push(new THREE.PlaneGeometry(d,w).rotateZ(Math.atan2(Y-y,X-x)).translate((x+X)/2,(y+Y)/2,0))}return l};
const circleG=merge([new THREE.RingGeometry(.95,1,40),new THREE.RingGeometry(.8,.82,40),...outline_(10,.78,.03,.55),...outline_(10,.36,.02,.55),...[...Array(10)].map((_,i)=>starG(.06,.01).translate(sin(i*.628)*.885,cos(i*.628)*.885,0))].map(g=>{g=g.index?g.toNonIndexed():g;return g})).rotateX(-Math.PI/2);
const bigStarG=merge([starG(1,.02),starG(.6,.03)]).rotateX(-Math.PI/2), blasts=[];
function blastAt(g,m,x,y,z,r,secs,spin=0,rise=0){if(blasts.length>30)return;const o=new THREE.Mesh(g,m.clone());o.position.set(x,y,z);o.scale.setScalar(.01);scene.add(o);blasts.push({o,r,secs,t:0,spin,rise,k:m.opacity})}
function moveBlasts(dt){for(let i=blasts.length;i--;){const b=blasts[i];b.t+=dt;const u=b.t/b.secs;if(u>=1){b.o.removeFromParent();b.o.material.dispose();blasts.splice(i,1);continue}b.o.scale.setScalar(b.r*(1-(1-u)**3)+.01);b.o.material.opacity=b.k*(1-u*u);b.o.rotation.y+=b.spin*dt*(calm?0:1);b.o.position.y+=b.rise*dt}}
const waveM=magicM('#ffb14a',.8), pinkM=magicM('#ff9fd8',.85), goldM_=magicM('#ffe28a',.85), sky2M=magicM('#bff3ff',.8);
/* The moment an attack lands, for whoever makes it: what everybody sees, and the sound if it is you */
function landing(o,S,x,y,z,own){
  const id=ARMS[S.n],M=ATTACKS[id][S.mv],G=o.gear,g=groundAt(x,z,y+.6)+.07,near_=hypot(x-p.x,z-p.z),jolt=k=>{if(near_<14&&!calm)shake=max(shake,k)};
  if(M.fx==='slam'){blastAt(slamG,waveM,x,g,z,M.area,.4);blastAt(slamG,waveM,x,g+.02,z,M.area*.65,.55);puff(x,g,z,46,DUST,M.area*2,3,.7);puff(x,g,z,16,SPARK,5,5,.5);jolt(M.area>5?.8:.5)}
  else if(M.fx==='boom'){puff(x,y+.2,z,40,SPARK,8,3,.5);puff(x,y,z,30,DUST,7,2,.7);blastAt(slamG,waveM,x,g,z,M.area,.35);jolt(.5)}
  else if(M.fx==='sparkle'){blastAt(circleG,pinkM,x,g,z,M.area,.6,4);puff(x,y+1,z,40,MAGIC,7,3,.7)}
  else if(M.fx==='starburst'){blastAt(bigStarG,goldM_,x,g+.05,z,M.area*1.15,.75,1.6);blastAt(bigStarG,pinkM,x,y+1.2,z,M.area*.8,.6,-2.4);blastAt(circleG,sky2M,x,g,z,M.area,.95,2);puff(x,y+1.2,z,150,MAGIC,15,6,1.2);puff(x,y+1.6,z,40,HEARTS_,8,7,1.4);jolt(.35)}
  else if(M.shot&&G?.root){const a=aimV(S),m=G.main.position;if(id==='bazooka'){puff(m.x+a[0]*.8,m.y+a[1]*.8,m.z+a[2]*.8,24,SPARK,4,2,.3);puff(m.x-a[0]*.7,m.y,m.z-a[2]*.7,14,DUST,3,1.5,.6);jolt(.3)}else if(id==='wand')puff(m.x+a[0]*.6,m.y+a[1]*.6+.2,m.z+a[2]*.6,9,MAGIC,2.5,1.5,.4)}
  if(own)sound(M.fx==='starburst'?'nova':M.fx==='slam'?'quake':M.fx==='boom'||id==='bazooka'?'cannon':id==='wand'?'spell':id==='bow'?'twang':'swish',({scythe:.45,hammer:.35,spear:.8}[id]||1)*(S.mv===ATTACKS[id].length-1?.9:1),.95+Math.random()*.1)}
function gearFx(o,S,x,y,z,own){                      // compare with the last frame and set off whatever was passed
  const w=o.act_||={mv:0,t:0,n:0};if(S&&S.mv&&hypot(x-cam.position.x,z-cam.position.z)<90){const M=ATTACKS[ARMS[S.n]][S.mv],from=w.mv===S.mv&&S.t>=w.t?w.t:-1;for(const h of M.at)if(from<h&&S.t>=h&&S.t-h<30)landing(o,S,x,y,z,own);
    if(S.mv===ATTACKS[ARMS[S.n]].length-1&&ARMS[S.n]==='wand'&&S.t<M.at[0]&&!calm&&o.gear?.tip){puff(o.gear.tip[0],o.gear.tip[1],o.gear.tip[2],3,MAGIC,3,1,.6);if(from<0)blastAt(circleG,pinkM,x,groundAt(x,z,y+.6)+.07,z,2.2,.8,5)}}
  if(S&&!S.mv&&S.hold>=1&&w.hold<1&&o.gear?.tip){puff(o.gear.tip[0],o.gear.tip[1],o.gear.tip[2],10,ARMS[S.n]==='wand'?MAGIC:SPARK,2,1,.4);if(own)sound('ember',1,.8)}
  if(S&&w.n!==S.n&&o.gear?.root){const g=o.gear.main.position;puff(g.x,g.y,g.z,10,ARMS[S.n]==='wand'?MAGIC:ICE,2,1.5,.4);if(own)sound(ARMS[S.n]==='wand'?'chime':'ready')}
  o.act_={mv:S?.mv||0,t:S?.t||0,n:S?.n||0,hold:S?.hold||0}}
Object.assign(SOUND,{
  swish:(k,r)=>{hiss(500+900*k*r,2400+2600*k,.1+.12*(1-k),.5);if(k<.6)tone('sine',130*r,60,.2,.2)},
  ready:()=>{hiss(1800,5200,.1,.28);tone('triangle',620,930,.09,.14,.04)},
  twang:(k,r)=>{tone('triangle',320*r,170,.16,.34);hiss(2400,800,.12,.4)},
  cannon:(k,r)=>{tone('sine',150*r,38,.34,.7);hiss(900,140,.3,.8);tone('square',220*r,80,.1,.12)},
  quake:()=>{tone('sine',110,32,.5,.8);hiss(500,90,.45,.8);hiss(2200,400,.12,.4)},
  spell:(k,r)=>{for(const [f,at] of [[1046,0],[1568,.045],[2093,.09]])tone('sine',f*r,f*1.02*r,.16,.15,at);hiss(4200,7000,.12,.12)},
  chime:()=>{for(const [i,d] of [0,2,4,7,9].entries())tone('sine',pitchOf(deg(d,79)),pitchOf(deg(d,79)),.5,.11,i*.055);tone('triangle',pitchOf(deg(0,67)),pitchOf(deg(0,67)),.6,.12,.02)},
  nova:()=>{for(let i=0;i<9;i++)tone('sine',pitchOf(deg(i,74)),pitchOf(deg(i,74)),.4,.1,i*.028);tone('sine',180,60,.5,.5);hiss(1200,6500,.5,.4)},
  shift:k=>{const l=k<1?[[0,.0],[4,.09],[7,.18],[9,.3]]:[[0,0],[2,.14],[4,.28],[7,.42],[4,.72],[7,.86],[9,1],[11,1.14],[9,1.5],[11,1.64],[14,1.78],[7,2.35],[11,2.35],[14,2.35],[16,2.5]];      // the wand's own little tune
    for(const [d,at] of l){tone('triangle',pitchOf(deg(d,67)),pitchOf(deg(d,67)),.34,.2,at);tone('sine',pitchOf(deg(d,79)),pitchOf(deg(d,79)),.5,.1,at)}if(k>=1)for(const [d,at] of [[0,0],[3,.72],[4,1.5],[0,2.35]])for(const q of [0,2,4])tone('sine',pitchOf(deg(d+q,55)),pitchOf(deg(d+q,55)),.8,.09,at)},
});
POWERS.push('spell','chime','nova','shift');

/* Things in flight, beside those of the creatures in beast_page.js */
const spinner=(g,s=1)=>()=>{const o=new THREE.Mesh(g(),new THREE.MeshBasicMaterial({color:'#fff'}));o.scale.setScalar(s);return o}, twist=(o,s,t)=>{if(!calm){o.rotation.y=t*7;o.rotation.z=t*5}};
const charm=(g,c,o={})=>({g,m:()=>flyM(c),c:MAGIC,trail:MAGIC,free:true,move:twist,...o});
Object.assign(SHOT,{
  arrow:{make:()=>new THREE.Mesh(arrowG,arrowM),free:true,move(o,s,t){gY.set(s.vx,s.vy-s.g*t,s.vz).normalize();o.quaternion.setFromUnitVectors(gX.set(0,1,0),gY)},c:SPARK,trail:[.9,.85,.7]},
  shell:{make:()=>{const o=new THREE.Mesh(mergeC([[ico(.24,0,0,0),'#3a2b3e'],[torus(.24,.05,0,0,0,9),'#e2452b'],[starG(.13,.06).translate(0,0,.22),'#ffc24a']]),arrowM);return o},c:SPARK,trail:DUST,boom:70,end:m=>bang(m,3.3)}, bigshell:{make:()=>{const o=SHOT.shell.make();o.scale.setScalar(2.1);return o},c:SPARK,trail:SPARK,boom:120,end:m=>bang(m,6)},
  boomerang:{make:()=>piece(gearOf('boomerang',COATED()),false),free:true,c:SPARK,trail:[1.6,1,.5],move(o,s,t){            // out in a line, then home to whoever threw it
    const out=(s.back||60)/120;if(t<=out)s.at_=[s.x+s.vx*t,s.y+s.vy*t,s.z+s.vz*t];else{const w=whereIs(s.by),d=t-(s.t_??out);if(w){const a=s.at_,q=[w.x-a[0],w.y+1.1-a[1],w.z-a[2]],l=hypot(...q)||1,v=min(l,(24+30*(t-out))*d);for(let i=0;i<3;i++)a[i]+=q[i]/l*v}}s.t_=t;o.position.set(...s.at_);o.rotation.set(0,0,Math.PI/2);o.rotateX(t*22)}},
  star:charm(()=>starG(.3,.12),'#ffe28a'), moon:charm(()=>moonG(.3,.12),'#bfd8ff'), heart:charm(()=>heartG.clone().scale(1.15,1.15,1.15),'#ff8ac0',{trail:HEARTS_}), comet:charm(()=>starG(.55,.2),'#ffb0e8',{boom:90,end:m=>{blastAt(bigStarG,pinkM,m.x,m.y,m.z,2.8,.5,3);blastAt(bigStarG,goldM_,m.x,m.y+.1,m.z,1.8,.4,-3)}}),
});
const bang=(m,r)=>{puff(m.x,m.y,m.z,26,DUST,r*1.6,4,.8);blastAt(flashG,waveM,m.x,m.y,m.z,r*.8,.28);blastAt(slamG,waveM,m.x,groundAt(m.x,m.z,m.y+1)+.07,m.z,r,.4);if(hypot(m.x-p.x,m.z-p.z)<16&&!calm)shake=max(shake,r*.12)};
const COATED=()=>me.wear?.arms||'classic';

/* ---------- The transformation ----------
   A dance like the others (so it travels, stops when you move and never holds anybody up), a ring of light round the dancer, and clothes that stay on while the wand is in hand. It gives nothing but the look */
const SHOWS={transform:{len:3.5,lift:.45,turn:[.95,2.35],flash:2.4},transformS:{len:1.3,lift:.1,turn:[.1,.75],flash:.6}};
const showOf=k=>{const D=SHOWS[k],pose=t=>smooth(D.flash-.05,D.flash+.3,t);return {
  go(o,t){const up=smooth(0,k==='transform'?.55:.12,t),[a,b]=D.turn,s=smooth(a,b,t),air=smooth(a,a+.3,t)*(1-smooth(b-.1,D.flash+.12,t)),e=pose(t),w=sin(t*5)*.05;
    arms(o,rz(.95-.5*air),rz(-2.2*up+.9*e),rz(.9),rz(-2.3*up+1.1*e));bend(o,3,rz(1.15),e);bend(o,4,rz(2.4),e);
    legsTo(o,.12+.5*air,-.1*air);bend(o,8,rx(-1.1),air*.8);bend(o,10,rx(-.35),e);bend(o,11,rx(-1.35),e);bend(o,1,qmul4(ry(-.28*e),rz(.14*e)));bend(o,2,qmul4(rz(-.2*e),rx(.18*up*(1-e)+w)),1);
    return [0,D.lift*air,calm?0:s*Math.PI*2*(k==='transform'?3:1)]},
  hands(o,t){const e=pose(t);if(e>.01){const q=palm(o,6),to=spotOn(o,1,.4,.52,-.24);reach(o,5,6,-1,...q.map((v,i)=>v+(to[i]-v)*e),0,-.1,0);const l=palm(o,4),hip=spotOn(o,0,-.27,.02,-.04);reach(o,3,4,-1,...l.map((v,i)=>v+(hip[i]-v)*e),-.12,0,.12)}},
  wand:t=>{const e=pose(t);return [.32*e,1,.25+.25*e]}}};
for(const k in SHOWS)Object.assign(EMOTES[k][2],showOf(k));
/* Clothes: pieces on the bones of whoever wears them, in the body's rest pose (feet on 0, facing -z). Pastel, with one red-orange gem at the bow */
const petal=(a,r,y0,y1,out,w)=>{const g=cutout([[-w*.6,0],[w*.6,0],[w,-.6],[w*.55,-1],[0,-1.12],[-w*.55,-1],[-w,-.6]],.02).scale(1,y0-y1,1).rotateX(-out);return g.translate(0,y0,-r).rotateY(a)}, loop_=(s,w,h,d)=>[cutout([[0,.02],[w*.5,h*.62],[w,h*.45],[w*.92,-h*.5],[w*.42,-h*.45],[0,-.02]].map(([x,y])=>[x*s,y]),d)];
const PRETTY={
  0:()=>({l:[...[...Array(12)].map((_,i)=>[petal(i*.5236,.31,.74,.45,.8,.12),i%2?1:0]),...[...Array(12)].map((_,i)=>[petal(i*.5236+.26,.3,.71,.36,.62,.11),2]),[torus(.315,.035,0,0,0,12).rotateX(Math.PI/2).translate(0,.75,0),3],...two(s=>loop_(s,.24,.2,.05).map(g=>[g.translate(0,.77,.37),1])),...two(s=>[[cutout([[0,0],[.09*s,-.02],[.2*s,-.42],[.1*s,-.36],[.04*s,-.44]],.02).translate(0,.77,.39),0]])]}),
  1:()=>({l:[...two(s=>loop_(s,.23,.21,.07).map(g=>[g.translate(0,.98,-.31),1])),...two(s=>[[cutout([[0,0],[.06*s,-.02],[.13*s,-.26],[.06*s,-.21],[.01*s,-.25]],.025).translate(0,.97,-.3),0]]),[lathe([[.3,.02],[.37,-.07],[.27,.06]],10).translate(0,1.12,.02),2],...[-1,0,1].map(i=>[cutout([[-.12,0],[.12,0],[.17,-.42],[0,-.54],[-.17,-.42]],.02).rotateX(.34).translate(0,1.1,.27).rotateY(i*.42),i?0:1])],glow:[[gemO(.065,0,.98,-.37,1.1),'#ff6a3a'],[starG(.055,.03).translate(0,1.09,-.36),'#ffe28a']]}),
  2:()=>({l:[...two(s=>loop_(s,.27,.25,.07).map(g=>[g.rotateZ(-.12).translate(.24,1.79,-.02),1])),[ico(.065,.24,1.79,-.03,1,1,1,0),3],...two(s=>[[cutout([[0,0],[.07*s,0],[.14*s,-.26],[.05*s,-.2]],.02).translate(.24,1.78,.03),0]])],glow:[[starG(.1,.04).translate(0,1.72,-.38),'#ffe28a'],[gemO(.035,0,1.72,-.42,1),'#ff6a3a']]}),
  4:()=>({l:[[torus(.085,.03,0,0,0,9).rotateY(Math.PI/2).translate(-.62,1.03,0),2],[torus(.075,.016,0,0,0,9).rotateY(Math.PI/2).translate(-.56,1.03,0),3]],glow:[[gemO(.03,-.62,1.13,0,1),'#ff9fd8']]}), 6:()=>({l:[[torus(.085,.03,0,0,0,9).rotateY(Math.PI/2).translate(.62,1.03,0),2],[torus(.075,.016,0,0,0,9).rotateY(Math.PI/2).translate(.56,1.03,0),3]],glow:[[gemO(.03,.62,1.13,0,1),'#ff9fd8']]}),
};
let prettyM;const prettyG={};
function dressUp_(o,on){                             // the clothes hang on the same bones as hats and packs, so they follow like those do
  if(on&&o.pretty?.kit!==o.kit){prettyM||=mat('#fff',{map:hide_(['#ffb7d9','#ff9cc6','#fff3fa','#ffd36b','#c9b6f2'],77),flatShading:true,roughness:.75,envMapIntensity:.5,side:THREE.DoubleSide,emissive:'#ff9fd8',emissiveIntensity:.1});const l=[];
    for(const j in PRETTY){const G=prettyG[j]||=(()=>{const q=PRETTY[j](),r=HERO.rest[j],at=g=>g&&g.translate(-r[0],-r[1],-r[2]);return {g:at(mergeT(q.l)),glow:at(q.glow&&mergeC(q.glow)),m:prettyM}})(),b=piece(G);b.traverse(m=>{if(m.isMesh)m.geometry=m.geometry.clone()});o.kit.add(b);o.bones.push([b,+j]);l.push(b)}o.pretty={kit:o.kit,l}}
  if(o.pretty)for(const b of o.pretty.l)b.visible=on&&o.pretty.kit===o.kit}
const ribbonG=(()=>{const N=46,p=[],ix=[];for(let i=0;i<=N;i++){const u=i/N,a=u*Math.PI*5,r=.62+.3*sin(u*Math.PI),w=.055*sin(u*Math.PI);for(const s of [-1,1])p.push(cos(a)*r,u*1.9+s*w,sin(a)*r)}for(let i=0;i<N;i++)ix.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);return g})(), flashG=new THREE.IcosahedronGeometry(1,2);
function endAura(o){o.aura.g.removeFromParent();o.aura.g.traverse(m=>m.material?.dispose());o.aura=null}
/* The light round a dancer at time t of the show k */
function aura(o,k,t,x,y,z,own){
  const D=SHOWS[k],full=k==='transform';if(t>D.len)return;let A=o.aura;if(!A){const g=new THREE.Group(),add=(q,c,op)=>{const m=new THREE.Mesh(q,magicM(c,op));g.add(m);return m};A=o.aura={g,k,was:-1,c1:add(circleG,'#ff9fd8',.9),c2:add(circleG,'#ffe28a',.8),c3:add(circleG,'#bff3ff',.7),r1:add(ribbonG,'#ff9fd8',.85),r2:add(ribbonG,'#fff0b0',.8),f:add(flashG,'#ffe6f6',.9)};A.r2.rotation.y=Math.PI;scene.add(g);if(own)sound('shift',full?1:.5)}
  const s=calm?0:t,[a,b]=D.turn,mid=smooth(a-.1,a+.25,t)*(1-smooth(b,D.flash+.1,t)),on=smooth(0,full?.5:.15,t)*(1-smooth(D.len-.4,D.len,t)),f=max(0,1-abs(t-D.flash)/.22),f1=full?max(0,1-abs(t-.75)/.16):0,pass=q=>A.was<q&&t>=q,h=groundAt(x,z,y+.6)+.06;
  A.g.position.set(x,h,z);A.c1.scale.setScalar(1.5*on+.01);A.c1.rotation.y=s*1.5;A.c2.scale.setScalar(1.05*mid+.01);A.c2.position.y=.2+1.6*smooth(a,b,t);A.c2.rotation.y=-s*3;A.c3.scale.setScalar(.8*mid+.01);A.c3.position.y=1.9-1.5*smooth(a,b,t);A.c3.rotation.y=s*4;
  A.r1.rotation.y=s*7;A.r2.rotation.y=Math.PI-s*6;for(const r of [A.r1,A.r2]){r.visible=mid>.02;r.scale.set(.6+mid*.4,mid,.6+mid*.4)}const fl=(f+f1)*(calm?.35:1);A.f.visible=fl>0;A.f.position.y=1;A.f.scale.setScalar(.45+fl*.6);A.f.material.opacity=fl*.55;
  if(pass(D.flash)){puff(x,y+1,z,full?90:40,MAGIC,7,6,1.2);blastAt(bigStarG,goldM_,x,h+.03,z,3,.7,1.5)}if(full&&pass(.75))puff(x,y+1.9,z,36,MAGIC,4,3,.8);if(!calm&&Math.random()<.5+mid*.5){const q=Math.random()*6.28;puff(x+cos(q)*.8,y+Math.random()*1.8,z+sin(q)*.8,1,Math.random()<.3?HEARTS_:MAGIC,.8,1.6,.8)}
  A.was=t}
const wearsMagic=(S,formed,showing,t)=>S&&ARMS[S.n]==='wand'&&formed&&(!showing||t>=SHOWS[showing].flash);

/* Your own weapon as the page shows it, and everybody else's from what the server says of them */
const showing_=e=>e===EMOTES.transform?'transform':e===EMOTES.transformS?'transformS':'', holdOf=(id,ticks)=>{const W=WEAPONS[id],k=(W.draw||W.charge?.secs||1e9)*120;return clamp(ticks/k,0,1)};
function myArm(k){                                   // k: how far between two ticks
  if(stage.on)return TABS[stage.tab]==='Weapons'&&stage.act==='stand'?{n:armed||1,mv:0,t:0,hold:0,look:p.yaw+stage.yaw,fy:0}:null;if(!inWorld()||!p.arm||laying||on_.watch)return null;return {n:p.arm,mv:p.mv,t:p.mvT+(p.mv?k:0),hold:p.mv?0:holdOf(ARMS[p.arm],p.hold),look:yaw,fy:-sin(pitch)}}
function theirArm(a){const n=a.hand&15;if(!ARMS[n])return null;const mv=a.hand>>4&15,M=ATTACKS[ARMS[n]][mv],t=a.ht*120;return {n,mv:M&&t<M.secs?mv:0,t,hold:!mv&&a.hand&256?holdOf(ARMS[n],t+8):0,look:mv||a.hand&256?a.yaw:a.look?.[0]??a.yaw,fy:a.look?clamp(-sin(a.look[1]),-1,1):0}}
function gearDraw(o,S,a,formed,own,now){             // after the body: trail, effects, clothes, light
  const k=showing_(a.emote),t=a.et||0;dressUp_(o,!!wearsMagic(S,formed,k,t));ribbon(o,S,now);gearFx(o,S,a.x,a.y,a.z,own);if(k&&(!o.aura||o.aura.k===k))aura(o,k,t,a.x,a.y,a.z,own);if(o.aura&&(!k||t>SHOWS[k].len))endAura(o);
  if(!k&&o.pretty?.l[0].visible&&!calm&&Math.random()<.06)puff(a.x+Math.random()*1.2-.6,a.y+Math.random()*1.5,a.z+Math.random()*1.2-.6,1,MAGIC,.3,.8,.9)}

/* ---------- Choosing and using ---------- */
const own_=n=>!n||have(WEAPONS[ARMS[n]].need), ARM_KEY=()=>'ghost-route-arm'+(multi?'':'-solo')+(AS&&':'+AS);
let armed=0, formed_=false, quietly=false, wandAt=0, waited=0;      // the weapon you chose; whether the wand has dressed you
function takeUp(n){if(!own_(n))return toast(`${WEAPONS[ARMS[n]].name}: ${howTo(WEAPONS[ARMS[n]].need)}`,2600);armed=n;try{localStorage.setItem(ARM_KEY(),ARMS[n]||'')}catch{}if(n&&laying)building(false);armBar()}
function recallArm(){let id;try{id=localStorage.getItem(ARM_KEY())}catch{}const n=max(0,ARMS.indexOf(id||null));armed=own_(n)?n:0;quietly=formed_;formed_=false;armBar()}
function armInput(code,down,e){                      // true: this key belongs to the weapons just now
  const a=whose('arm',code);if(!a)return false;
  if(!down){if(a==='wheel')wheelKey(false);else press(a,false);return false}
  if(!playing||!inWorld()||laying)return false;if(a==='wheel'){e?.preventDefault();if(!e?.repeat)wheelKey(true);return true}
  if(!armed)return false;e?.preventDefault();if(!e?.repeat&&!wheel_.on)press(a,true);return true}

/* The wheel_. Hold the key, lean toward a weapon, let go. A short tap keeps it open instead: then click, press a number or Enter, or the key again. Alone, the world nearly stops meanwhile; on the server it goes on, and you can still run */
const wheel_={on:false,pick:null,x:0,y:0,at:0,stay:false,k:0}, SEG=()=>ARMS.length, NS='http://www.w3.org/2000/svg';
const svg=(t,o,...k)=>{const e=document.createElementNS(NS,t);for(const q in o)e.setAttribute(q,o[q]);e.append(...k);return e};
const iconsFor=()=>COATED()+Object.keys(TOOLS).map(t=>tierOf(t,mine())), toolName=id=>TOOLS[id][tierOf(id,mine())].name;
let icons=null;
function drawIcons(){                                // each weapon photographed once, with the game's own renderer
  if(icons)return icons;const N=144,rt=new THREE.WebGLRenderTarget(N,N,{samples:4}),S=new THREE.Scene(),C=new THREE.OrthographicCamera(-1,1,1,-1,-9,9),buf=new Uint8Array(N*N*4),was=gl.getRenderTarget(),col=new THREE.Color(),a0=gl.getClearAlpha();gl.getClearColor(col);S.add(new THREE.HemisphereLight('#fff','#b08a9a',2.6));const sun_=new THREE.DirectionalLight('#fff',2.6);sun_.position.set(2,3,-1);S.add(sun_);
  icons=ARMS.map((id,n)=>{if(!n)return '';const o=new THREE.Group(),G=gearOf(id,WEAPONS[id].tool?tierOf(id,mine()):COATED()),put=(m,x,y,rot)=>{const w=new THREE.Group();m.rotation.y=Math.PI/2;w.add(m);w.rotation.z=rot;w.position.set(x,y,0);o.add(w)};put(piece(G,false),0,0,id==='daggers'?.6:id==='nunchucks'?.35:0);if(id==='daggers')put(piece(G,false),.1,0,-.6);if(id==='nunchucks'){put(piece(G,false),.34,0,-.35);for(let i=0;i<4;i++){const l=new THREE.Mesh(chainG,chainM);l.position.set(-.06+i*.13,.36+sin((i+.5)/4*Math.PI)*.05,0);l.scale.setScalar(1.6);o.add(l)}}
    if(!['nunchucks','daggers'].includes(id))o.rotation.z=-.6;S.add(o);o.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(o),c=b.getCenter(V3()),r=max(b.max.x-b.min.x,b.max.y-b.min.y)*.54;Object.assign(C,{left:c.x-r,right:c.x+r,top:c.y+r,bottom:c.y-r});C.position.set(0,0,0);C.updateProjectionMatrix();
    gl.setRenderTarget(rt);gl.setClearColor('#000',0);gl.clear();gl.render(S,C);gl.readRenderTargetPixels(rt,0,0,N,N,buf);S.remove(o);
    const cv=document.createElement('canvas');cv.width=cv.height=N;const g=cv.getContext('2d'),im=g.createImageData(N,N);for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=((N-1-y)*N+x)*4,j=(y*N+x)*4,A=buf[i+3]/255||1;for(let q=0;q<3;q++)im.data[j+q]=255*(buf[i+q]/255/A)**(1/2.2);im.data[j+3]=buf[i+3]}g.putImageData(im,0,0);return cv.toDataURL()});
  gl.setRenderTarget(was);gl.setClearColor(col,a0);rt.dispose();icons.coat=iconsFor();return icons}
function buildWheel(){
  if(icons?.coat!==iconsFor())icons=null;const I=drawIcons(),n=SEG(),R=230,r=104,step=Math.PI*2/n,at=(a,q)=>[sin(a)*q,-cos(a)*q].map(v=>v.toFixed(1)).join(' '),S=$('wheelRing');S.replaceChildren();
  wheel_.cells=ARMS.map((id,i)=>{const a=i*step,h=step/2-.018,g=svg('g',{class:'seg'+(own_(i)?'':' shut')+(i===armed?' held':'')}),m=(R+r)/2+4,x=sin(a)*m,y=-cos(a)*m;g.append(svg('path',{d:`M${at(a-h,r)}L${at(a-h,R)}A${R} ${R} 0 0 1 ${at(a+h,R)}L${at(a+h,r)}A${r} ${r} 0 0 0 ${at(a-h,r)}Z`}));
    if(id)g.append(svg('image',{href:I[i],x:x-39,y:y-39,width:78,height:78}));else g.append(svg('path',{class:'fist',d:'M-17 14V-4q0-6 5.500-6t5.500 5v-6q0-6 5.500-6t5.500 6v2q0-5 5.500-5t5.500 6v14q0 12-14 12h-7q-12 0-12-8z',transform:`translate(${x-3} ${y})`}));
    if(!own_(i))g.append(svg('path',{class:'lock',d:'M-7-1v-4a7 7 0 0 1 14 0v4h2v11h-18v-11zm3 0h8v-4a4 4 0 0 0-8 0z',transform:`translate(${x+22} ${y+18})`}));
    S.append(g);return g})}
function pickSeg(i){if(i===wheel_.pick)return;wheel_.pick=i;wheel_.cells.forEach((g,j)=>g.classList.toggle('on',j===i));const n=i??armed,W=WEAPONS[ARMS[n]],l=W&&ATTACKS[ARMS[n]],q=(a,M)=>`${K(a)}: ${M.name}`;
  $('wheelName').textContent=!W?'Empty hands':W.tool?toolName(ARMS[n]):W.name;$('wheelKind').textContent=W?W.kind+(n===armed?', in hand':own_(n)?'':', locked'):n===armed?'Nothing in hand':'';$('wheelText').textContent=!W?tell('{ghost} is a punch, {dash} dashes and {slide} slides.'):own_(n)?W.text:howTo(W.need)+'.';$('wheelMoves').textContent=W&&own_(n)?[q('alt',W.alt),q('spec',W.spec)].join('. '):''}
function openWheel(){if(wheel_.on||!inWorld())return;for(const k of ['atk','alt','spec'])keys[k]=false;Object.assign(wheel_,{on:true,x:0,y:0,at:performance.now(),stay:false,pick:undefined});buildWheel();$('wheel').hidden=false;$('hud').classList.add('wheeling');pickSeg(null)}
function closeWheel(take){if(!wheel_.on)return;const n=wheel_.pick;wheel_.on=false;$('hud').classList.remove('wheeling');$('wheel').hidden=true;for(const k of ['atk','alt','spec'])delete edge[k];if(take&&n!=null&&n!==armed)takeUp(n)}
function wheelKey(down){if(down)wheel_.on?closeWheel(true):openWheel();else if(wheel_.on&&!wheel_.stay){if(wheel_.pick==null&&performance.now()-wheel_.at<230)wheel_.stay=true;else closeWheel(true)}}
const leanWheel=(x,y)=>{const l=hypot(x,y),k=l>90?90/l:1;wheel_.x=x*k;wheel_.y=y*k;$('wheelDot').setAttribute('transform',`translate(${wheel_.x} ${wheel_.y})`);pickSeg(l<26?null:Math.round((Math.atan2(x,-y)+Math.PI*2)/(Math.PI*2/SEG()))%SEG())};
function wheelInput(e){                              // keys while it is open. Running on is allowed
  const n=SEG(),step=d=>pickSeg(((wheel_.pick??armed)+d+n)%n);
  if(e.code==='ArrowRight'||e.code==='ArrowDown')step(1);else if(e.code==='ArrowLeft'||e.code==='ArrowUp')step(-1);else if(/^Digit\d$/.test(e.code)){pickSeg((+e.code[5]||10));closeWheel(true)}else if(e.code==='Backquote'){pickSeg(0);closeWheel(true)}else if(e.code==='Enter')closeWheel(true);else if(e.code==='Escape'||e.code==='Backspace')closeWheel(false);else return false;e.preventDefault();return true}

/* A controller: sticks and buttons become the same keys. Works in the races too, where the right trigger throws the bottle */
const pad={was:[],stick:{}};
function readPad(dt){
  const g=[...navigator.getGamepads?.()||[]].find(q=>q?.connected&&q.mapping==='standard');if(!g){return}const on=g.buttons.map(b=>b.pressed||b.value>.45),hit=i=>on[i]&&!pad.was[i],off=i=>!on[i]&&pad.was[i],[x,y,X,Y]=g.axes.map(v=>abs(v)<.18?0:(abs(v)-.18)/.82*Math.sign(v)),was=pad.was;
  if(asking?.[1]==='pad'){const i=on.findIndex((v,i)=>v&&!was[i]);if(i>=0&&i!==9)giveKey(i);pad.was=on;return}
  if(hit(9)){if(playing)pause();else if(!$('resume').hidden&&!$('main').hidden)$('resume').click();else if(net&&!$('online').hidden)backToRace();pad.was=on;return}
  if(playing){
    const arms=inWorld()&&!laying,at=k=>bind[k].pad,over=['atk','alt','spec'].map(at),act=(i,k)=>{if(i<0)return;if(hit(i))STEADY.includes(k)||layerOf(k)==='arm'?press(k,true):perform_(k);if(off(i)&&(STEADY.includes(k)||layerOf(k)==='arm'))press(k,false)};
    if(arms){if(hit(at('wheel')))openWheel();if(off(at('wheel'))&&wheel_.on)closeWheel(true);if(wheel_.on){if(hit(1)){closeWheel(false)}const a=X||Y?[X,Y]:[x,y];if(hypot(...a)>.3)leanWheel(a[0]*90,a[1]*90)}else if(armed)for(const k of ['atk','alt','spec'])act(at(k),k)}
    if(laying)for(const k of ['place','take','turn','raise','lower'])if(laying)act(at(k),k);
    if(!wheel_.on){for(const k in bind)if(playing&&layerOf(k)==='base'&&!(arms&&(at(k)===at('wheel')||armed&&over.includes(at(k))))&&!(laying&&['place','take','turn','raise','lower'].some(q=>at(q)===at(k))))act(at(k),k);
      yaw-=X*abs(X)*3.4*dt;pitch=clamp(pitch+Y*abs(Y)*2.2*dt,-.85,1.2)}
    const lean={f:y<-.35,b:y>.35,l:x<-.35,r:x>.35};if(!(wheel_.on&&!X&&!Y))for(const k in lean)if(lean[k]!==!!pad.stick[k]){press(k,lean[k]);pad.stick[k]=lean[k]}
  }pad.was=on}
if(calm)$('hud').classList.add('calm');

/* The corner that says what you hold, and whether the special is ready */
function armBar(){const W=WEAPONS[ARMS[armed]];$('arm').hidden=!inWorld();$('armIcon').hidden=!W;if(W){if(icons?.coat!==iconsFor())icons=null;$('armIcon').src=drawIcons()[armed]}$('armName').textContent=W?W.tool?toolName(ARMS[armed]):W.name:touching?'Weapons':'Empty hands';$('armKeys').textContent=W?`${K('spec')}: ${W.spec.name}`:`${K('wheel')}: weapons`}
function gearFrame(dt){touchFrame();                              // once a frame, before the world moves
  readPad(dt);if(wheel_.on&&(!playing||!inWorld()))closeWheel(false);if(!inWorld()){if(!$('arm').hidden)$('arm').hidden=true;return}
  if(armed&&!own_(armed))takeUp(0);const W=WEAPONS[ARMS[p.arm]],spec=W&&ATTACKS[ARMS[p.arm]].at(-1),left=p.cool|0,k=W&&left?1-min(1,left/spec.cool):1;$('armBar').style.transform=`scaleX(${k})`;$('armBar').classList.toggle('full',k>=1);$('armBar').parentNode.hidden=!W;
  const h=W&&!p.mv?holdOf(ARMS[p.arm],p.hold):0;$('aim').style.setProperty('--pull',h>.12||W?.draw&&h>0?h:0);
  // the wand dresses its bearer the first time it is taken up, with a show if they stand still for it
  const now=performance.now(),wand=ARMS[p.arm]==='wand';if(emote&&SHOWS[emote]&&(emoteT>SHOWS[emote].len||p.mv||p.hold||!wand))emote=null;
  if(wand)wandAt=now;else{waited=0;if(formed_&&now-wandAt>12e4)formed_=false}
  if(wand&&!formed_&&!p.prep&&playing&&!wheel_.on){waited+=dt;let seen;try{seen=localStorage.getItem('ghost-route-magic')}catch{}const how=quietly?0:seen?set.magic:2,still=p.ground&&!p.slide&&!p.swim&&p.down<=0&&hypot(p.vx,p.vz)<1.2;
    if(how&&still&&!p.mv&&!p.hold&&!keys.f&&!keys.b&&!keys.l&&!keys.r)transform(how===2?'transform':'transformS');else if(!how||p.mv||p.hold||waited>6)transform('')}}
function transform(show){formed_=true;if(show){try{localStorage.setItem('ghost-route-magic','1')}catch{}emote=show;emoteT=0}else if(!quietly){puff(p.x,p.y+1,p.z,40,MAGIC,5,4,.8);sound('chime')}quietly=false;if(!net.solo)send_({k:'form',show})}
/* Tips can be switched off. The choice travels with the account, like the one above */
const showTips=()=>{$('tips').value=set.tips;document.body.classList.toggle('notips',!set.tips)};
try{set.tips=JSON.parse(localStorage.getItem('ghost-route-settings'))?.tips===0?0:1}catch{set.tips=1}showTips();
$('tips').onchange=()=>{set.tips=+$('tips').value;showTips();keepWardrobe();try{localStorage.setItem('ghost-route-settings',JSON.stringify(set))}catch{}};
/* Frames drawn in the last half second, and how long the last message took to the server and back. Kept on this device only */
let frames_=0,framesAt=0;const showMeter=on=>{$('meterOn').value=+on;$('meter').hidden=!on;frames_=framesAt=0};
function meter(now){if($('meter').hidden)return;if(framesAt)frames_++;else framesAt=now;if(now-framesAt<500)return;
  const ms=net&&!net.solo?on_.wire?.now:null;$('meter').textContent=`${Math.round(frames_*1000/(now-framesAt))} fps`+(ms==null?'':`, ping ${Math.round(ms)} ms`);frames_=0;framesAt=now}
try{showMeter(localStorage.getItem('ghost-route-meter')==='1')}catch{showMeter(false)}
$('meterOn').onchange=()=>{const v=$('meterOn').value;showMeter(v==='1');try{localStorage.setItem('ghost-route-meter',v)}catch{}};
if($('magic')){try{const n=JSON.parse(localStorage.getItem('ghost-route-settings'))?.magic;set.magic=[0,1,2].includes(n)?n:2}catch{set.magic=2}$('magic').value=set.magic;$('magic').onchange=()=>{set.magic=+$('magic').value;keepWardrobe();try{localStorage.setItem('ghost-route-settings',JSON.stringify(set))}catch{}}}
const showView=()=>emote&&SHOWS[emote]&&!calm&&!stage.on?smooth(0,.45,emoteT)*(1-smooth(SHOWS[emote].len-.45,SHOWS[emote].len,emoteT)):0;       // how far the camera has come round
