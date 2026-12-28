/* ---------- Caves, holes and things that fall: what you see of them ----------
   The rock is drawn in lumps of 16 m, each from the same grid the rules use (caves.js, land.js), one point a metre, so what you see is what you can stand on and dig into. A lump is made when it
   can be seen, nearest first, and again when somebody has dug in it. Which lumps can be seen is found by going from the one the camera is in through their open sides, and no further than the
   picture reaches: a cave round the corner costs nothing. Underground there is no sun. How much sky reaches a wall, and the light of crystals, mushrooms and fires, is worked out once and kept
   in its corners; the lamp you carry is added by the shader.
   Something felled leaves the ordinary meshes and comes down piece by piece, until each piece bursts */
const LUMP=16, SEE_=()=>[62,84,110][gfx.detail], lampU={p:{value:new THREE.Vector3()},k:{value:0},t:windT};
const lumpsG=new THREE.Group();landG.add(lumpsG);
/* Light under the ground. bake: colour of the light and, last, how much sky; the fourth number of the colour is how much a thing glows */
const inCave=m=>also(m,'cave',s=>{Object.assign(s.uniforms,{lampP:lampU.p,lampK:lampU.k,caveT:lampU.t});
  s.vertexShader='attribute vec4 bake;varying vec4 vBake;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvBake=bake;');
  s.fragmentShader='varying vec4 vBake;uniform vec3 lampP;uniform float lampK,caveT;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`{vec3 l=(viewMatrix*vec4(lampP,1.)).xyz+vViewPosition,n0=normalize(nonPerturbedNormal);float d2=dot(l,l),dent_=clamp(1.+1.5*dot(normal-n0,normalize(vec3(.35,.8,.45))),.45,1.7);
    outgoingLight=outgoingLight*vBake.a+diffuseColor.rgb*(vBake.rgb*dent_+vec3(1.,.8,.56)*lampK/(1.+d2*.05)*(.25+.75*max(0.,dot(normal,normalize(l)))))+vColor.rgb*vColor.a*(1.+.12*sin(caveT*1.7+vBake.g*9.));}
  #include <opaque_fragment>`)});
const caveM=inCave(grain(mat('#fff',{vertexColors:true,roughness:.85,envMapIntensity:.5}),GRAIN,2.9,1.1));
/* What shines down there. The same list for a block of the land as for its caves */
const SHINE={crystal:[[.62,.36,1.35],[.2,.72,1.25]],shroom:[[.2,.95,.78],[.95,.42,.5]],ruin:[[.3,.5,1.2],[1.1,.62,.3]],ore:[[1.35,.72,.3],[.8,.5,.35]],den:[[1.4,.58,.2],[.6,.34,.3]]}, shines=new Map();
function shineOf(gx,gz){
  const key=gx+','+gz;let l=shines.get(key);if(l)return l;l=[];const o=land.caves.system(gx,gz),add=(x,y,z,R,c)=>l.push({x,y,z,R,c});
  if(o){for(const q of o.halls){const [a,b]=SHINE[q.theme];add(q.x+q.r*.3,q.y+q.h*.45,q.z,q.r*1.9,a);add(q.x-q.r*.45,q.y+1.6,q.z+q.r*.3,q.r*1.5,b)}for(const q of o.mouths)add(q.x,q.y+2.4,q.z,15,[.82,.84,.95]);for(const q of o.prims)if(q.t===2)for(let y=q.y0-4;y<q.y1-6;y+=5)add(q.x,y,q.z,q.r*2+7,[.8,.86,1])}
  if(shines.size>60)shines.clear();shines.set(key,l);return l}
const shineNear=(x,y,z,r)=>{const l=[],[a,b]=land.blockOf(x,z);for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const q of shineOf(a+i,b+j))if(hypot(q.x-x,q.y-y,q.z-z)<q.R+r)l.push(q);return l};
/* The light at a point that faces n, into o[at…at+3]. deep: metres of rock above it, open: 0 to 1, how free it stands */
function shineOn(l,x,y,z,a,b,c,deep,open,o,at){
  let r=.04,g=.038,u=.068;for(const q of l){const X=q.x-x,Y=q.y-y,Z=q.z-z,d=Math.sqrt(X*X+Y*Y+Z*Z)||1;if(d>=q.R)continue;const k=(1-d/q.R)**1.6*(.42+.58*max(0,(X*a+Y*b+Z*c)/d));r+=q.c[0]*k;g+=q.c[1]*k;u+=q.c[2]*k}
  o[at]=r*open;o[at+1]=g*open;o[at+2]=u*open;o[at+3]=clamp(1.15*Math.exp(-max(0,deep-.6)/2.4),.02,1)}

/* One lump. s: the column of land.js, k: how many times 16 m up */
const N18=18, dG=new Float32Array(N18**3), cG=new Float32Array(N18**3), idG=new Int32Array(17**3), ORE_=rgb('#f2a04c'), GLEAM=rgb('#8f5cf5'), DIRT=rgb('#a98f86');
function lumpMesh(s,k,o){
  const own=land.gridOf(s,k),H=land.heights(s),y0=k*LUMP,at=(a,b,c)=>(c*N18+b)*N18+a;let some=false,under_=false;for(let i=0;i<own.length;i++)if(own[i]<=0){under_=true;break}if(!under_)return null;
  for(let c=-1;c<17;c++)for(let a=-1;a<17;a++){const inn=a>=0&&c>=0,X=s.x+a,Z=s.z+c,q=inn?s:land.under(X+.01,Z+.01),h=inn?H[c*17+a]:land.h(X,Z);
    for(let b=-1;b<17;b++){let v=4;const Y=y0+b;if(inn&&b>=0)v=own[(c*17+b)*17+a];else if(q&&Y>=q.lo&&Y<=q.hi){const e=Math.floor(Y/LUMP);v=land.gridOf(q,e)[((Z-q.z)*17+Y-e*LUMP)*17+X-q.x]}const n=at(a+1,b+1,c+1);cG[n]=v;dG[n]=min(h-Y,v)}}
  /* Points: one in each metre the surface goes through, in the middle of where it crosses the edges */
  const V=[],flat=[],EDGE8=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]],d=new Float32Array(8),w=new Float32Array(8);idG.fill(-1);
  for(let c=0;c<17;c++)for(let b=0;b<17;b++)for(let a=0;a<17;a++){const n=at(a,b,c);let m=0;for(let i=0;i<8;i++){const j=n+(i&1)+(i>>1&1)*N18+(i>>2&1)*N18*N18;d[i]=dG[j];w[i]=cG[j];if(d[i]>0)m|=1<<i}if(!m||m===255)continue;
    let x=0,y=0,z=0,q=0,cave=0;for(const [i,j] of EDGE8)if((m>>i&1)!==(m>>j&1)){const t=d[i]/(d[i]-d[j]),A=(m>>i&1)?j:i;x+=(i&1)+((j&1)-(i&1))*t;y+=(i>>1&1)+((j>>1&1)-(i>>1&1))*t;z+=(i>>2&1)+((j>>2&1)-(i>>2&1))*t;q++;if(w[A]<=0)cave++}
    x=x/q+a-1;y=y/q+b-1;z=z/q+c-1;const X=s.x+a,Y=y0+b,Z=s.z+c;if(cave){x+=jag(X,Y,Z)*.3;y+=jag(Y,Z,X)*.24;z+=jag(Z,X,Y)*.3}else y=land.h(s.x+x,s.z+z)-y0;idG[(c*17+b)*17+a]=V.length;V.push([x,y,z]);flat.push(!cave)}
  /* Faces: four points round every edge that goes from rock into the open. f: [a,b,c, does it belong to the ground above] */
  const F=[],id=(a,b,c)=>idG[(c*17+b)*17+a];
  for(let c=1;c<17;c++)for(let b=1;b<17;b++)for(let a=1;a<17;a++){const n=at(a,b,c);for(let e=0;e<3;e++){const m=n+[1,N18,N18*N18][e];if((dG[n]>0)===(dG[m]>0)||min(cG[n],cG[m])>=3.3)continue;const sol=dG[n]>0?n:m,air=dG[n]>0?m:n,top=cG[air]>0||cG[sol]>dG[sol]+.01&&cG[air]>-.3;
      const q=e===0?[id(a,b-1,c-1),id(a,b,c-1),id(a,b,c),id(a,b-1,c)]:e===1?[id(a-1,b,c-1),id(a-1,b,c),id(a,b,c),id(a,b,c-1)]:[id(a-1,b-1,c),id(a,b-1,c),id(a,b,c),id(a-1,b,c)];if(min(...q)<0)continue;if(dG[n]<=0)q.reverse();const far=(i,j)=>hypot(V[q[i]][0]-V[q[j]][0],V[q[i]][1]-V[q[j]][1],V[q[i]][2]-V[q[j]][2]);
      if(far(0,2)<far(1,3))F.push([q[0],q[1],q[2],top],[q[0],q[2],q[3],top]);else F.push([q[0],q[1],q[3],top],[q[1],q[2],q[3],top])}}
  if(!F.length)return null;some=F.some(f=>f[3]);
  const g=new THREE.Group();g.position.set(s.x,y0,s.z);const shine=shineNear(s.x+8,y0+8,s.z+8,16),rock=F.filter(f=>!f[3]),hollowAt=(x,y,z)=>{const a=clamp(x+1.5,0,17)|0,b=clamp(y+1.5,0,17)|0,c=clamp(z+1.5,0,17)|0;return -dG[at(a,b,c)]};
  if(rock.length){
    const K=carver(),P=K.H.stone.p,C=K.H.stone.c,r=rng(Math.imul(s.x*3+k,19349663)^Math.imul(s.z,83492791)),u=new THREE.Vector3(),v=new THREE.Vector3(),nn=new THREE.Vector3();let deco=0;const m4=land.mix(s.x+8,s.z+8),turf=[0,1,2].map(e=>m4.reduce((q,v,i)=>q+v*GRASS[i][e],0)*.85);
    for(const [a,b,c] of rock){const A=V[a],B=V[b],D=V[c];nn.crossVectors(u.set(B[0]-A[0],B[1]-A[1],B[2]-A[2]),v.set(D[0]-A[0],D[1]-A[1],D[2]-A[2])).normalize();const x=(A[0]+B[0]+D[0])/3,y=(A[1]+B[1]+D[1])/3,z=(A[2]+B[2]+D[2])/3,X=s.x+x,Y=y0+y,Z=s.z+z,deep=land.h(X,Z)-Y,up=nn.y;
      const vein=up<.8?land.caves.vein(X,Y,Z,deep):0,band=jag(floor_(Y*.8+sin(X*.21+Z*.17)*1.2),7,2),t=.5+band*.34+jag(floor_(X*2),floor_(Y*2),floor_(Z*2))*.12;let q=mixC(TINT.deep,TINT.stone,up<-.45?t*.55:up>.55?1:.28+t),glow=0;if(up>.55)q=mixC(q,DIRT,.45+band*.5);if(deep<2.6&&up>.2)q=mixC(q,turf,(2.6-deep)*.5);
      if(vein){const k=r()<.3?.8:.12+r()*.22;q=mixC(q,vein===1?ORE_:GLEAM,k);glow=k*(vein===1?.1:.3)}for(const e of [A,B,D]){P.push(...e);C.push(...q,glow)}
      const f=r();if(deco>46)continue;const free=hollowAt(x+nn.x*1.6,y+nn.y*1.6,z+nn.z*1.6);if(free<.7)continue;
      if(vein&&f<.42){deco++;const [e,h]=vein===2?['gem',.35+r()*.75]:['stone',.2+r()*.2];K.in(e);const q0=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),nn.clone().add(new THREE.Vector3(r()-.5,r()-.5,r()-.5).multiplyScalar(.7)).normalize());K.at(new M4().compose(new THREE.Vector3(x-nn.x*.1,y-nn.y*.1,z-nn.z*.1),q0,new THREE.Vector3(1,1,1)));
        if(vein===2)K.body(5,[{y:0,r:h*.26},{y:h*.66,r:h*.24},{y:h,r:.01}],r,()=>mixC(TINT.gem,TINT.violet,r()),{ends:0,lit:.34});else K.body(5,[{y:-.1,r:h},{y:h*.5,r:h*.9},{y:h*.9,r:h*.4}],r,()=>mixC(ORE_,TINT.pale,r()*.3),{ends:1,lit:.1});K.at()}
      else if(up<-.72&&f<.075){deco++;const h=.5+r()*min(1.9,free*.5+.4);CARVE.spike(K,{x,y:y+.15,z,w:.24+h*.16,h,down:1},r)}
      else if(up>.8&&f<.05&&free<9){deco++;if(f<.02)CARVE.spike(K,{x,y:y-.1,z,w:.25+r()*.2,h:.3+r()*.5},r);else if(f<.034)CARVE.pebble(K,{x,y,z,w:.18+r()*.3},r);else if(deep>5)for(let i=0;i<3;i++)CARVE.shroom(K,{x:x+r()*.7-.35,y:y+.2+r()*.3,z:z+r()*.7-.35,R:.13+r()*.13,h:.12,low:.35,lit:1},r,true)}}
    g.add(shadedMesh(K.H,caveM,(X,Y,Z,a,b,c,o,i)=>{const open=clamp(.34+.44*hollowAt(X+a*1.4,Y+b*1.4,Z+c*1.4),.3,1);shineOn(shine,s.x+X,y0+Y,s.z+Z,a,b,c,land.h(s.x+X,s.z+Z)-y0-Y,open,o,i)}))}
  const topF=F.filter(f=>f[3]);if(topF.length&&o.lod===0){
    const n=topF.length*3,P=new Float32Array(n*3),R=new Float32Array(n*3),U=new Float32Array(n*2),C=new Float32Array(n*4),src=o.mesh.geometry.attributes.color.array,X0=o.c.cx*64-32,Z0=o.c.cz*64-32;let i=0;
    for(const f of topF)for(let e=0;e<3;e++,i++){const [x,y,z]=V[f[e]],X=s.x+x,Z=s.z+z,[a,b]=land.slope(X,Z),l=1/hypot(a,1,b);P.set([x,y+.012,z],i*3);R.set([-a*l,l,-b*l],i*3);U.set([(X-X0)/8,(Z-Z0)/8],i*2);
      const u=clamp((X-X0)/2,0,31.99),v=clamp((Z-Z0)/2,0,31.99),A=u|0,B=v|0,m=(B*33+A)*4;for(let j=0;j<4;j++)C[i*4+j]=(src[m+j]*(1-u+A)+src[m+4+j]*(u-A))*(1-v+B)+(src[m+132+j]*(1-u+A)+src[m+136+j]*(u-A))*(v-B)}
    const q=new THREE.BufferGeometry();for(const [name,A,w] of [['position',P,3],['normal',R,3],['uv',U,2],['color',C,4]])q.setAttribute(name,new THREE.BufferAttribute(A,w));const m=new THREE.Mesh(q,groundM);m.receiveShadow=true;g.add(m)}
  g.top=some;return g}
/* Which sides of a lump are joined by open space: six bits for each side. sky: it is open to above */
function lumpDoors(s,k){
  const g=land.gridOf(s,k),H=land.heights(s),y0=k*LUMP,seen=new Uint8Array(4096),pass=[0,0,0,0,0,0],air=(a,b,c)=>min(H[c*17+a]-y0-b,g[(c*17+b)*17+a])<=0;let sky=false;const st=[];
  for(let i=0;i<4096;i++){if(seen[i])continue;seen[i]=1;if(!air(i&15,i>>4&15,i>>8))continue;let m=0;st.push(i);while(st.length){const n=st.pop(),a=n&15,b=n>>4&15,c=n>>8;if(H[c*17+a]-y0-b<1.2&&g[(c*17+b)*17+a]<.5)sky=true;
      for(const [f,ok,j] of [[0,a>0,n-1],[1,a<15,n+1],[2,b>0,n-16],[3,b<15,n+16],[4,c>0,n-256],[5,c<15,n+256]]){if(!ok){m|=1<<f;continue}if(!seen[j]){seen[j]=1;if(air(j&15,j>>4&15,j>>8))st.push(j)}}}
    for(let f=0;f<6;f++)if(m>>f&1)pass[f]|=m}
  return {pass,sky}}
const STEP6=[[-1,0,0],[1,0,0],[0,-1,0],[0,1,0],[0,0,-1],[0,0,1]], lumps_=new Map(), hallsG=new Map();     // lumps_: everything known about a lump, by where it is
const dropLump=q=>{if(q.g){for(const m of q.g.children)m.geometry.dispose();lumpsG.remove(q.g);q.g=null}}, dropHall=q=>{for(const m of q.children)m.geometry.dispose();landG.remove(q)};
function forgetCaves(){for(const q of lumps_.values())dropLump(q);lumps_.clear();for(const q of hallsG.values())dropHall(q);hallsG.clear();shines.clear();for(const f of downs.splice(0))landG.remove(f.g);news.length=0}
const sectAt=(i,j)=>{const x=i*LUMP+8,z=j*LUMP+8,c=land.cells.get(Math.round(x/64)+','+Math.round(z/64));if(!c?.sect)return null;return [c,c.sect[floor_((z-c.cz*64+32)/16)*4+floor_((x-c.cx*64+32)/16)]]};
function lumpAt(i,k,j){                              // null where nothing is hollow
  const key=i+','+k+','+j;let q=lumps_.get(key);if(q)return q;const o=sectAt(i,j);if(!o?.[1]||(k+1)*LUMP<o[1].lo||k*LUMP>o[1].hi)return null;q={i,k,j,s:o[1],c:o[0],g:null,made:-1,v:0,seen:0,...lumpDoors(o[1],k)};lumps_.set(key,q);return q}
/* A hole was dug: the lumps it reaches are made again */
function dugAt_([x,y,z,r]){const X=x/4,Y=y/4,Z=z/4,R=r/10+4.5;for(const a of [-3,3])for(const b of [-3,3])tiles.delete(floor_((X+a)/PLOT_)+','+floor_((Z+b)/PLOT_));      // the grass that grew there
  for(let i=floor_((X-R)/16);i<=floor_((X+R)/16);i++)for(let j=floor_((Z-R)/16);j<=floor_((Z+R)/16);j++)for(let k=floor_((Y-R)/16);k<=floor_((Y+R)/16);k++){const key=i+','+k+','+j,q=lumps_.get(key),o=sectAt(i,j);if(!q||!o?.[1])continue;q.s=o[1];q.v++;Object.assign(q,lumpDoors(q.s,k))}}
/* The ground above leaves out what is hollow, once the lumps that take its place are there */
function groundHoles(o){
  const {c}=o;if(o.lod!==0||!c.sect)return;const full=rowsIx(32),l=[],X0=c.cx*64-32,Z0=c.cz*64-32,near=new Float32Array(33*33);let any=false;
  for(let j=0;j<33;j++)for(let i=0;i<33;i++){const x=min(X0+i*2,X0+63.99),z=min(Z0+j*2,Z0+63.99);near[j*33+i]=land.gapAt(x,z)}
  const ready=(i,j)=>{const x=X0+i*2+1,z=Z0+j*2+1,q=lumps_.get(floor_(x/16)+','+floor_(land.h(x,z)/16)+','+floor_(z/16));return q&&q.made>=0};
  for(let j=0;j<32;j++)for(let i=0;i<32;i++){const a=j*33+i,m=min(near[a],near[a+1],near[a+33],near[a+34],land.gapAt(X0+i*2+1,Z0+j*2+1));if(m<.35&&ready(i,j)){any=true;continue}l.push(a,a+33,a+1,a+1,a+33,a+34)}
  if(!any&&!o.holed)return;o.holed=any;o.mesh.geometry.setIndex(any?[...l,...full.array.slice(32*32*6)]:full)}

let lapse=0, deepK=0;                                // lapse: which picture this is; deepK: 0 above, 1 under the ground
function cavesFrame(e,all,dt){
  lapse++;const inside_=e.y<land.h(e.x,e.z)-.25&&!land.solid(e.x,e.y,e.z),list=[],far=SEE_();let out=!inside_;const [I,K,J]=[floor_(e.x/16),floor_(e.y/16),floor_(e.z/16)];
  const near=q=>hypot(max(abs(q.i*16+8-e.x)-8,0),max(abs(q.k*16+8-e.y)-8,0),max(abs(q.j*16+8-e.z)-8,0)),see=(q,from)=>{q.seen=lapse;q.d=near(q);list.push(q);q.from=from};
  const walk=l=>{for(let n=0;n<l.length&&n<900;n++){const q=l[n];if(q.sky)out=true;for(let f=0;f<6;f++){if(q.from>=0&&!(q.pass[q.from]>>f&1))continue;const [a,b,c]=STEP6[f];if((a?(e.x-(q.i*16+8))*a:b?(e.y-(q.k*16+8))*b:(e.z-(q.j*16+8))*c)>8)continue;const t=lumpAt(q.i+a,q.k+b,q.j+c);if(!t||t.seen===lapse||near(t)>far||unseen(t.i*16+8,t.k*16+8,t.j*16+8,14.5,false))continue;see(t,f^1);l.push(t)}}};
  if(inside_){const q=lumpAt(I,K,J);if(q){see(q,-1);walk([q])}}
  if(out)for(const o of drawn.values()){if(o.lod!==0||!o.c.sect)continue;for(const s of o.c.sect)if(s){const i=Math.round(s.x/16),j=Math.round(s.z/16);if(hypot(s.x+8-e.x,s.z+8-e.z)>far+12||unseen(s.x+8,s.H?land.heights(s)[144]:land.h(s.x+8,s.z+8),s.z+8,22,false))continue;const H=land.heights(s);let a=1e9,b=-1e9;for(let n=0;n<289;n+=8){a=min(a,H[n]);b=max(b,H[n])}
      for(let k=floor_((a-1)/16);k<=floor_((b+1)/16);k++){const q=lumpAt(i,k,j);if(q&&q.seen!==lapse&&q.sky){see(q,-1);walk([q])}}}}
  // make what is missing, the nearest first
  const until=performance.now()+(all?1200:3.5);let made=0;for(const q of list.sort((a,b)=>a.d-b.d))if(q.made!==q.v&&(performance.now()<until||q.made>=0&&q.d<9&&made<4)){const o=drawn.get(q.c.key);if(!o||o.lod!==0)continue;const g=lumpMesh(q.s,q.k,o);dropLump(q);q.g=g;q.made=q.v;made++;if(g)lumpsG.add(g);o.holes=true}
  for(const o of drawn.values())if(o.holes){o.holes=false;groundHoles(o)}
  for(const q of lumps_.values()){if(q.g)q.g.visible=q.seen===lapse;if(lapse-q.seen>(q.d>9?1500:4000)||!drawn.get(q.c.key)||drawn.get(q.c.key).lod!==0){dropLump(q);lumps_.delete(q.i+','+q.k+','+q.j)}}
  // what stands in the halls
  const shown_=new Set();for(const o of drawn.values())if(o.lod<2)o.c.halls.forEach((w,i)=>{const id=land.idOf(o.c,250+i),q=lumps_.get(floor_(w.x/16)+','+floor_((w.y+3)/16)+','+floor_(w.z/16)),[r]=w.hall;let on=q?.seen===lapse;if(!on)for(const t of list)if(abs(t.i*16+8-w.x)<r+8&&abs(t.j*16+8-w.z)<r+8&&abs(t.k*16+8-w.y-4)<13){on=true;break}
    if(!on||land.gone.has(id))return;shown_.add(id);let g=hallsG.get(id);if(!g){if(performance.now()>until+4&&!all)return;g=hallO(w,o.c,i);hallsG.set(id,g);landG.add(g)}g.used=lapse});
  for(const [id,g] of hallsG){g.visible=shown_.has(id);if(lapse-g.used>1500||land.gone.has(id)){dropHall(g);hallsG.delete(id)}}
  deepK+=((inside_?clamp((land.h(e.x,e.z)-e.y)/5,0,1):0)-deepK)*(all?1:1-Math.exp(-dt*4));lampU.p.value.set(p.x,p.y+1.7,p.z);const own=clamp((land.h(p.x,p.z)-p.y-1)/4,0,1);lampU.k.value+=(own*1.05-lampU.k.value)*(all?1:1-Math.exp(-dt*3));scene.environmentIntensity=1-.62*deepK;
  return inside_&&!out}
const hallO=(w,c,i)=>{const s=shineNear(w.x,w.y+4,w.z,w.hall[0]+4);return wonderO(w,c,false,Math.imul(c.cx,19349663)^Math.imul(c.cz,83492791)^i+7,(X,Y,Z,a,b,cc,o,n)=>{const q=w.q*Math.PI/2,x=w.x+X*cos(q)+Z*sin(q),z=w.z-X*sin(q)+Z*cos(q),a2=a*cos(q)+cc*sin(q),c2=-a*sin(q)+cc*cos(q);shineOn(s,x,w.y+Y,z,a2,b,c2,land.h(x,z)-w.y-Y,1,o,n)})};

/* ---------- Falling. news: what has been told and comes true at a tick; downs: what is on its way down {g, t0, end, step(seconds, share)} */
const news=[], downs=[], bitG=new THREE.DodecahedronGeometry(.5), bitM=mat('#fff',{flatShading:true,roughness:.8}), BITS=260, bitsO=new THREE.InstancedMesh(bitG,bitM,BITS), bits=[];bitsO.setColorAt(0,new THREE.Color());bitsO.frustumCulled=false;bitsO.castShadow=true;bitsO.count=0;landG.add(bitsO);
/* Pieces fly out of a thing that bursts, bounce and shrink away */
function shatter(x,y,z,n,cols,size,force){if(quiet)return;for(let i=0;i<(calm?n/3:n);i++){if(bits.length>=BITS)bits.shift();const a=Math.random()*6.283,f=force*(.35+Math.random()*.75);bits.push({x:x+cos(a)*size,y:y+Math.random()*size,z:z+sin(a)*size,vx:cos(a)*f,vy:force*(.5+Math.random()*.9),vz:sin(a)*f,s:size*(.2+Math.random()*.4),c:cols[i%cols.length],l:.8+Math.random()*.7,t:0,r:Math.random()*6})}}
const bitV=new THREE.Vector3(), bitS=new THREE.Vector3(), bitQ=new THREE.Quaternion(), bitE=new THREE.Euler(), bitX=new M4(), bitC=new THREE.Color();
function bitsFrame(dt){
  let n=0;for(let i=bits.length;i--;){const b=bits[i];b.t+=dt;if(b.t>b.l){bits.splice(i,1);continue}b.vy-=26*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;const g=land.floorAt(b.x,b.z,b.y+1);if(g!==null&&b.y<g+b.s*.4&&b.vy<0){b.y=g+b.s*.4;b.vy*=-.35;b.vx*=.6;b.vz*=.6}const k=b.s*min(1,(b.l-b.t)*4);bitsO.setMatrixAt(n,bitX.compose(bitV.set(b.x,b.y,b.z),bitQ.setFromEuler(bitE.set(b.r+b.t*7,b.r*2,b.t*5)),bitS.set(k,k*.8,k)));bitsO.setColorAt(n++,bitC.setRGB(...b.c))}
  bitsO.count=n;bitsO.visible=n>0;if(n){bitsO.instanceMatrix.needsUpdate=true;bitsO.instanceColor.needsUpdate=true}}
/* The rows and walls of a cell, without what has fallen */
const standing=(c,k,l)=>l.filter((_,i)=>!land.gone.has(land.idOf(c,k+i)));
function treeRows(o){const {c}=o,K=[0,1,2,3].map(i=>rgb(LEAVES[c.biome][i])),l=standing(c,64,c.trees);
  o.trunk=rowsOf(l.map(([x,y,z,s,a])=>[x,y,z,s,s,a,BARK_[c.biome]]));o.crown=rowsOf(l.map(([x,y,z,s,a])=>[x,y,z,s*1.08,s,a,K[floor_(a*7919)%4]]));o.heart=rowsOf(l.map(([x,y,z,s,a])=>[x,y,z,s,s,a,K[floor_(a*7919)%4].map(v=>v*.42)]));
  o.rocks=rowsOf(standing(c,160,c.rocks).map(([x,y,z,s,a])=>[x,y+s*.12,z,s,s,a,ROCK[c.biome].map((v,i)=>v*.62+SAND[i]*.34)]))}
const BARK_=[[.42,.29,.2],[.3,.2,.17],[.35,.27,.24],[.42,.29,.2]];
function cellChanged(id){const c=land.cellOf(id),o=c&&drawn.get(c.key),k=id%256;if(!o)return;if(k<192)treeRows(o);else if(k<250)putStones(o);else if(k===255){dropWonder(o)}for(const q of o.things||[])if(q.chest!==undefined)q.visible=true}
const MESH_=(g,m,c)=>{const o=new THREE.InstancedMesh(g,m,1);o.setMatrixAt(0,new M4());o.setColorAt(0,new THREE.Color().setRGB(...c));o.castShadow=o.receiveShadow=true;o.frustumCulled=false;return o};
const crash_=(x,y,z,big)=>{const d=hypot(x-p.x,z-p.z);if(d<40&&!calm)shake=max(shake,big*(1-d/40))};
function topple(m,t){                                // m: {i,t,d,by}, t: thingOf
  const own=m.by===(on_.race?.id??1),g=new THREE.Group(),end=t.kind==='tree'?FELL.tree.falls(t):0;
  if(t.kind==='tree'){const b=t.c.biome,s=t.size,col=rgb(LEAVES[b][floor_(abs(t.turn*7919)%4)]),in_=new THREE.Group();in_.rotation.y=t.turn;in_.scale.setScalar(s);in_.add(MESH_(trunkG[b],barkM,BARK_[b]),MESH_(crownNear[b],leafM,col),MESH_(heartG_[b],heartM_,col.map(v=>v*.42)));
    const lean=new THREE.Group();lean.add(in_);g.add(lean);g.position.set(t.x,t.y,t.z);const ax=new THREE.Vector3(cos(m.d),0,-sin(m.d));
    shatter(t.x,t.y+.6,t.z,7,[[.7,.5,.3],BARK_[b]],.4*s,3);return {g,end,step(s_,k){lean.quaternion.setFromAxisAngle(ax,(k**2.3)*1.5+sin(min(1,k*3)*3.14)*.02)},over(){const L=4.6*s;for(let i=1;i<6;i++){const q=L*i/5,x=t.x+sin(m.d)*q,z=t.z+cos(m.d)*q,y=land.floorAt(x,z,t.y+3)??t.y;shatter(x,y+.4,z,i<3?6:12,i<3?[BARK_[b],[.72,.52,.32]]:[col,col.map(v=>v*.7),[.72,.52,.32]],.5*s,4.5);puff(x,y+.3,z,12,DUST,4,2,.6)}crash_(t.x,t.y,t.z,.35);if(own)sound('land',1)}}}
  if(t.kind==='rock'){const c=ROCK[t.c.biome].map((v,i)=>v*.62+SAND[i]*.34);return {g,end:.1,step(){},over(){shatter(t.x,t.y+t.size*.3,t.z,14+t.size*10,[c,c.map(v=>v*.7),c.map(v=>min(1,v*1.25))],t.size*.6,5);puff(t.x,t.y+.5,t.z,24,DUST,5,3,.6);crash_(t.x,t.y,t.z,.2);if(own)sound('smack',1)}}}
  // walls and landmarks: every piece of them falls by itself, the lowest first, and bursts where it lands
  const l=[];if(t.kind==='ruin'){for(const b of t.c.boxes)if(b.id===t.id){const w=b.x1-b.x0,h=b.y1-b.y0,d=b.z1-b.z0,n=[w,h,d].map(v=>clamp(Math.round(v/1.7),1,4));for(let i=0;i<n[0];i++)for(let j=0;j<n[1];j++)for(let k=0;k<n[2];k++){const K=carver(),r=rng(i*7+j*31+k*97+(b.x0|0));CARVE.block(K,{x:0,y:-h/n[1]/2,z:0,w:w/n[0],h:h/n[1],l:d/n[2],worn:1},r);const q=heapMeshes(K);q.position.set(b.x0+(i+.5)*w/n[0],b.y0+(j+.5)*h/n[1],b.z0+(k+.5)*d/n[2]);l.push(q)}}}
  else l.push(...wonderBits(t.w,t.c));
  let lo=1e9,hi=-1e9;for(const q of l){lo=min(lo,q.position.y);hi=max(hi,q.position.y);g.add(q)}const spread=t.kind==='wonder'?.55:.25;
  for(const q of l){const r=Math.random;q.t0=(q.position.y-lo)/(hi-lo||1)*spread+r()*.18;q.v=0;const a=r()*6.28;q.w=[r()*3-1.5,r()*2-1,r()*3-1.5];q.u=[cos(a)*r()*2,sin(a)*r()*2]}
  let first=true;return {g,end:t.kind==='wonder'?4:2.6,step(s_,k,dt){for(let i=g.children.length;i--;){const q=g.children[i];if(s_<q.t0)continue;q.v+=(q.air?14:26)*dt;q.position.y-=q.v*dt;q.position.x+=q.u[0]*dt;q.position.z+=q.u[1]*dt;q.rotation.x+=q.w[0]*dt;q.rotation.y+=q.w[1]*dt;q.rotation.z+=q.w[2]*dt;const {x,y,z}=q.position,f=land.floorAt(x,z,y+3)??land.h(x,z);if(y<f+min(1.2,q.big*.4)){shatter(x,f+.4,z,clamp(q.big*4,3,14),q.cols||[TINT.stone,TINT.pale,TINT.deep],clamp(q.big*.3,.25,1),5);puff(x,f+.3,z,8,DUST,5,2.5,.8);if(first||q.big>3){first=false;crash_(x,f,z,.6);if(own)sound('land',1)}g.remove(q);q.traverse?.(m=>m.geometry?.dispose())}}},over(){for(const q of g.children)q.traverse(m=>m.geometry?.dispose())}}}
function downsFrame(dt){
  for(let i=news.length;i--;){const m=news[i];if(net.T<m.t)continue;news.splice(i,1);if(m.k==='dig'){dugAt_(m.b);const [x,y,z,r]=m.b;if(hypot(x/4-p.x,y/4-p.y,z/4-p.z)<60){const v=land.caves.vein(x/4,y/4,z/4,land.h(x/4,z/4)-y/4);shatter(x/4,y/4,z/4,m.f?16:9,v===2?[TINT.violet,TINT.stone]:v?[ORE_,TINT.stone]:[TINT.stone,TINT.deep,DIRT],r/22,4);puff(x/4,y/4,z/4,m.f?26:12,DUST,4,2,.5);if(m.by===(on_.race?.id??1))sound('smack',.7)}continue}
    const c=land.cellOf(m.i);if(m.k==='fell'&&c&&drawn.has(c.key)){const f=topple(m,thingOf(m.i));f.s=0;landG.add(f.g);downs.push(f)}cellChanged(m.i)}
  for(let i=downs.length;i--;){const f=downs[i];f.s+=dt;f.step(f.s,min(1,f.s/f.end),dt);if(f.s>=f.end||f.s>.3&&!f.g.children.length){f.over();landG.remove(f.g);downs.splice(i,1)}}
  bitsFrame(dt)}
/* What the server tells. Alone the rules have already changed the land themselves */
const landState=l=>{if(!land||net.solo)return;for(const b of l.digs||[])land.dig(b,0);const g=l.gone||[];for(const id of [...land.gone])if(!g.includes(id))land.fell(id,0,false);for(const id of g)land.fell(id,0)};
Object.assign(HEAR,{dig(m){if(!land)return;if(!net.solo)land.dig(m.b,m.t);news.push(m)},digs(m){if(!land||net.solo)return;for(const b of m.l){land.dig(b,0);dugAt_(b)}},fell(m){if(!land)return;if(!net.solo)land.fell(m.i,m.t);news.push(m)},back(m){if(!land)return;if(!net.solo)land.fell(m.i,m.t,false);news.push(m)}});
const caveWhere=()=>{if(!land||p.y>land.h(p.x,p.z)-2)return '';let best=null,d=1e9;const [a,b]=land.blockOf(p.x,p.z);for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const q of land.caves.system(a+i,b+j)?.halls||[]){const e=hypot(q.x-p.x,q.y-p.y,q.z-p.z);if(e<d){d=e;best=q}}return `${best&&d<best.r+2?HALLS_[best.theme]:'Caves'}, ${Math.round(land.h(p.x,p.z)-p.y)} m under the ground`};
const HALLS_={crystal:'Crystal Hall',shroom:'Glowing Hollow',ruin:'Buried Ruins',ore:'Old Mine',den:"Hermit's Den"};

/* The camera's arm in the land. It starts above your head, pushed out of the rock if the tunnel is low or the wall is near, and ends before anything the lens would cut into:
   rock, walls, boulders and what can be mined. The lens is .2 away and up to .33 wide to the side, hence the distances kept. It gives way at once and stretches again slowly */
const eyeArm={d:6.5,o:[0,0,0]};
function landEye(x,y,z,dx,dy,dz,back,dt){
  const o=eyeArm.o,balls=[],deep=y<land.h(x,z)-1,D=(a,b,c)=>land.dens(a,b,c);o[0]=x;o[1]=y;o[2]=z;
  for(let i=0;i<10;i++){const d=D(...o)+.5;if(d<=0)break;const g=[0,1,2].map(k=>{const u=[...o],v=[...o];u[k]+=.3;v[k]-=.3;return D(...u)-D(...v)}),l=hypot(...g)||1;for(let k=0;k<3;k++)o[k]-=g[k]/l*min(d,.25)}
  if(D(...o)>-.36){o[0]=x;o[1]=y-1.1;o[2]=z}         // squeezed in from all sides: from your chest
  for(const q of things.children)if(q.node!==undefined&&q.visible){const {x:a,y:b,z:c}=q.position;if(hypot(a-x,b-y,c-z)<back+2)balls.push([a,b+.5,c,1.25])}
  for(const c of new Set([[-8,-8],[8,-8],[-8,8],[8,8]].map(([a,b])=>land.cellAt(x+a,z+b))))standing(c,160,c.rocks).forEach(([a,b,e,s])=>{if(hypot(a-x,b-y,e-z)<back+s*2)balls.push([a,b+s*.12,e,s*1.05+.35])});
  const near=boxes.filter(b=>b.y1-b.y0>(deep?.5:1.4)&&b.kind!=='gate'&&b.x1>x-back-1&&b.x0<x+back+1&&b.z1>z-back-1&&b.z0<z+back+1),
    shut=s=>{const a=o[0]+dx*s,b=o[1]+dy*s,c=o[2]+dz*s;return D(a,b,c)>-.36||near.some(q=>a>q.x0-.35&&a<q.x1+.35&&b>q.y0-.35&&b<q.y1+.35&&c>q.z0-.35&&c<q.z1+.35)||balls.some(q=>hypot(a-q[0],b-q[1],c-q[2])<q[3])};
  let d=0;for(let s=.1;s<=back+.01&&!shut(s);s+=.15)d=s;if(d>back-.16)d=back;eyeArm.d=d<eyeArm.d?d:min(d,eyeArm.d+max(1.2,eyeArm.d*4)*dt);return eyeArm}
