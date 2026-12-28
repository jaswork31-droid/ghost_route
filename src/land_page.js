/* ---------- The endless land: what you see of it ----------
   land.js decides what there is; this only draws the part of it that is near. Nothing here is ever asked by the rules, so a cell that is not drawn still exists.
   Ground: one mesh a cell, finer the nearer it is (LODS), with a skirt that hides the step between two sizes. Trees, rocks and grass: one instanced mesh a kind,
   filled every frame from ready-made rows of the cells in view. Cells ahead are made in a worker thread; without one they are made here, a few each frame */
const VIEW=7, LODS=[1,2,4], landG=new THREE.Group(), drawn=new Map(), ZERO3=new THREE.Vector3();scene.add(landG);
const GRASS=['#86b955','#c79a4c','#dbe6ea','#e0a878'].map(rgb), ROCK=['#b3a392','#a08b80','#9fb2c2','#c8694c'].map(rgb), SAND=rgb('#ecd3a2'), DEEP=rgb('#3f6f74'), SNOW=rgb('#f7fbff');
const LEAVES=[['#79c04a','#9ad052','#5fa845','#ffc0cc'],['#e2452b','#f07a2e','#f5a64c','#c9372a'],['#5f9a8c','#7cb3a6','#cfe6ea','#4d8579'],['#b9b04a','#d2a640','#8fa548','#e2703a']];
const LAND_LOOK=[LOOKS.street,LOOKS.works,LOOKS.high,[[1.12,1.04,.98],[.002,.0,.008],[1.04,1.05,1.03],1.1]], LAND_NAME=['Meadows','Ember Woods','Frostlands','Red Steps'];
const jag=(x,y,z)=>{const v=sin(x*12.99+y*78.23+z*37.72)*43758.55;return v-floor_(v)-.5};
const groundM=(()=>{const n=noiseField(.05,'FBm',21),s=surface(n,()=>0,grey(.7,1.06),{bump:3.4,rough:[.72,.28]});return mat('#fff',{...s,vertexColors:true,roughness:1,envMapIntensity:.45,normalScale:new THREE.Vector2(.8,.8)})})();
// Seen from above the picture lies flat; on a cliff it is laid on from the two sides instead, so it never smears
groundM.onBeforeCompile=s=>{s.vertexShader='varying vec3 lP,lN;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlP=position/8.;lN=normal;');s.fragmentShader='varying vec3 lP,lN;\n'+s.fragmentShader.replace('#include <map_fragment>','{vec3 w=pow(abs(normalize(lN)),vec3(4.));w/=w.x+w.y+w.z;diffuseColor*=texture2D(map,lP.xz)*w.y+texture2D(map,lP.zy)*w.x+texture2D(map,lP.xy)*w.z;}')};
also(groundM,'soil',s=>{s.fragmentShader=s.fragmentShader
  .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nfloat snow_=1.-vColor.a,near_=1.-smoothstep(10.,45.,length(vViewPosition));diffuseColor.rgb*=mix(1.,texture2D(map,lP.xz*5.3).r*1.25,.55*near_*(1.-snow_*.75));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.76,.82,.9)*max(vColor.r,.75),snow_*.6);roughnessFactor=mix(roughnessFactor,.55,snow_);')
  .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n{vec2 q=texture2D(normalMap,lP.xz*5.3).xy-.5;normal=normalize(normal+mat3(viewMatrix)*vec3(q.x,0.,q.y)*near_*mix(1.3,.5,snow_));}')
  // snow glitters: grains that happen to lie so that they throw the sun at you
  .replace('#include <opaque_fragment>',`if(snow_>.3&&near_>0.){vec3 c=floor(lP*180.),h=fract(sin(vec3(dot(c,vec3(12.99,78.23,37.72)),dot(c,vec3(39.35,11.14,83.16)),dot(c,vec3(73.16,52.24,9.15))))*43758.55);
    vec3 half_=normalize(directionalLights[0].direction+normalize(vViewPosition));outgoingLight+=directLight.color*snow_*near_*1.6*step(.9,h.x)*pow(saturate(dot(normalize(normal+(h-.5)*1.3),half_)),60.);}
  #include <opaque_fragment>`)});
/* Bare rock where it is too steep to stand, with layers, cracks, dents and dirt of its own at two sizes; clumps in the grass; and wet sand at the water's edge, which mirrors like the sea it belongs to */
const shoreOn={value:0};
also(groundM,'rock',s=>{Object.assign(s.uniforms,{gM:{value:GRAIN.map},gN:{value:GRAIN.normalMap},gR:{value:GRAIN.roughnessMap},mirror:basin.mirror,mirPx:basin.px,shoreOn});
  s.fragmentShader=`uniform sampler2D gM,gN,gR,mirror;uniform vec2 mirPx;uniform float shoreOn;float rock_,wetS;vec3 rW,rX,rY;
    vec3 tri3(sampler2D t,vec3 q,float k){return textureGrad(t,q.zy*k,rX.zy*k,rY.zy*k).rgb*rW.x+textureGrad(t,q.xz*k,rX.xz*k,rY.xz*k).rgb*rW.y+textureGrad(t,q.xy*k,rX.xy*k,rY.xy*k).rgb*rW.z;}
    vec3 dent(vec3 q,float k){vec2 a=textureGrad(gN,q.zy*k,rX.zy*k,rY.zy*k).xy-.5,b=textureGrad(gN,q.xz*k,rX.xz*k,rY.xz*k).xy-.5,c=textureGrad(gN,q.xy*k,rX.xy*k,rY.xy*k).xy-.5;return vec3(0.,a.y,a.x)*rW.x+vec3(b.x,0.,b.y)*rW.y+vec3(c.x,c.y,0.)*rW.z;}\n`+s.fragmentShader
  // the rock is only worked out where there is rock: most of the land is not
  .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    {vec3 n=normalize(lN);rX=dFdx(lP);rY=dFdy(lP);rW=pow(abs(n),vec3(4.));rW/=rW.x+rW.y+rW.z;rock_=1.-smoothstep(.68,.82,n.y);wetS=(1.-smoothstep(.25,1.15,lP.y*8.))*smoothstep(.93,.985,n.y);
    float clump=texture2D(map,lP.xz*1.7).r;diffuseColor.rgb*=mix(1.,.72+clump*.42,(1.-rock_)*(1.-wetS)*.8)*(1.-.36*wetS);
    if(rock_>.01){vec3 o=tri3(gR,lP,1.),o2=tri3(gR,lP,4.);vec2 l=vec2(.37,lP.y*1.5+clump*.3);float layer=textureGrad(gM,l,vec2(0.,rX.y*1.5),vec2(0.,rY.y*1.5)).r,crack=smoothstep(.0,.55,o.r*o2.r);
      diffuseColor.rgb*=mix(1.,mix(.58,1.3,smoothstep(.72,1.,layer))*mix(.5,1.15,crack),rock_);roughnessFactor=mix(roughnessFactor,.55+.4*o2.g,rock_);}
    roughnessFactor=mix(roughnessFactor,.24,wetS);}`)
  .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    {vec2 g=texture2D(normalMap,lP.xz*1.7).xy-.5;vec3 q=vec3(g.x,0.,g.y)*1.1*(1.-rock_)*(1.-wetS);if(rock_>.01)q+=(dent(lP,1.)*1.5+dent(lP,4.)*1.1)*rock_;normal=normalize(mix(normal,normalize(vNormal),wetS*.7)+mat3(viewMatrix)*q);}`)
  .replace('#include <opaque_fragment>',`if(shoreOn>0.&&wetS>0.){vec2 q=gl_FragCoord.xy*mirPx;q.y=1.-q.y;q+=(normal-normalize(vNormal)).xy*.05;vec3 r=vec3(0.);for(int i=-2;i<=2;i++)r+=texture2D(mirror,clamp(q+vec2(0.,float(i)*.007),.002,.998)).rgb*(i==0?.36:i*i==1?.22:.1);
    float f=.06+.74*pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);outgoingLight=mix(outgoingLight,min(r,vec3(2.5)),f*wetS*shoreOn);}
  #include <opaque_fragment>`)});
through(groundM,'#7db4ff','1.-vColor.a',.34);
const GRAIN=surface(noiseField(.035,'Ridged',31),()=>0,grey(.74,1),{bump:5,rough:[.5,.45]});
const stoneL=mat('#fff',{vertexColors:true,roughness:.88,envMapIntensity:.5});

/* Masks: leaves and grass are flat cards whose picture says which parts are there */
const cardTex=f=>{const t=paint(128,128,g=>{g.clearRect(0,0,128,128);f(g,rng(17))});t.anisotropy=4;return t};
const leafTex=cardTex((g,r)=>{for(let i=0;i<34;i++){const a=r()*6.28,d=Math.sqrt(r())*48;g.save();g.translate(64+cos(a)*d,64+sin(a)*d);g.rotate(r()*6.28);const v=190+r()*65|0;g.fillStyle=`rgb(${v},${v},${v})`;g.beginPath();g.moveTo(0,-15);g.quadraticCurveTo(10,-2,0,15);g.quadraticCurveTo(-10,-2,0,-15);g.fill();g.restore()}});
const bladeTex=cardTex((g,r)=>{for(let i=0;i<15;i++){const x=10+i*7.6+r()*5,h=60+r()*62,b=(r()-.5)*34,k=g.createLinearGradient(0,128,0,128-h);k.addColorStop(0,'#8c8c8c');k.addColorStop(1,'#fff');g.fillStyle=k;g.beginPath();g.moveTo(x-4,128);g.quadraticCurveTo(x+b*.3,128-h*.6,x+b,128-h);g.quadraticCurveTo(x+b*.3+4,128-h*.5,x+4,128);g.fill()}});
grain(stoneL,GRAIN,3.2);grain(wildM,GRAIN,1.6,.7);
const windT={value:0}, sway=(m,k)=>{m.onBeforeCompile=s=>{s.uniforms.windT=windT;s.vertexShader='uniform float windT;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
  {vec3 o=vec3(instanceMatrix[3]);float w=sin(windT*1.7+o.x*.21+o.z*.17+position.y*.6)*.6+sin(windT*3.9+o.x*.7+position.x)*.4;transformed.xz+=w*${k}*max(position.y,0.);}`);s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')};m.customProgramCacheKey=()=>'sway'+k;return m};
const leafM=sway(mat('#fff',{map:leafTex,alphaTest:.42,side:THREE.DoubleSide,roughness:.85,envMapIntensity:.5}),'.022'), bladeM=sway(mat('#fff',{map:bladeTex,alphaTest:.4,side:THREE.DoubleSide,roughness:.95,envMapIntensity:.4}),'.22');
through(leafM,'#fff','diffuseColor.rgb',1.5);through(bladeM,'#fff','diffuseColor.rgb',.9);

/* Shapes grown from noise: a bent trunk, crowns of leaf cards round a darker heart, and boulders */
function cards(l){                                  // l: [x,y,z, size, how it is turned, the way its light falls]
  const p=[],n=[],u=[],q=new THREE.Quaternion(),e=new THREE.Euler(),v=new THREE.Vector3();for(const [x,y,z,s,r,N] of l){q.setFromEuler(e.set(r[0],r[1],r[2]));for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){v.set(a*s/2,b*s/2,0).applyQuaternion(q);p.push(v.x+x,v.y+y,v.z+z);n.push(...N);u.push(a*.5+.5,b*.5+.5)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));return g}
const CROWNS=[[[0,4.5,0,1.8,1.5],[.9,3.7,.4,1.1,.9]],[[0,4.7,0,1.7,1.4],[1.3,4,.5,1.2,.9],[-1.1,4.1,-.6,1.3,.9]],[[0,2.2,0,1.75,.5],[0,3.3,0,1.35,.5],[0,4.3,0,.95,.5],[0,5.2,0,.5,.6]],[[0,4.9,0,2.3,.55],[1.4,4.4,.8,1.1,.4]]];      // for each kind of country: balls of leaves [x,y,z, width, height]
const crownNear=CROWNS.map((B,k)=>{const r=rng(40+k),l=[];for(const [x,y,z,w,h] of B)for(let i=0,n=Math.round(20+w*22);i<n;i++){const v=1-2*(i+.5)/n,a=i*2.39996,s=Math.sqrt(1-v*v),d=.72+r()*.34,N=[cos(a)*s,v*.8+.25,sin(a)*s];l.push([x+cos(a)*s*w*d,y+v*h*d,z+sin(a)*s*w*d,.95+r()*.55,[r()*6.28,r()*6.28,r()*6.28],N])}return cards(l)});
const knobbly=(g,k,f=1.3)=>{const a=g.attributes.position;for(let i=0;i<a.count;i++){const x=a.getX(i),y=a.getY(i),z=a.getZ(i),n=1+k*(sin(x*2.1*f+1)*sin(y*2.7*f+2)+sin(z*3.1*f+x*f)*.6+sin(y*5.3*f+z*4.1)*.35);a.setXYZ(i,x*n,y*n,z*n)}g.computeVertexNormals();return g};
const crownFar=CROWNS.map(B=>{const g=merge(B.map(([x,y,z,w,h])=>knobbly(new THREE.IcosahedronGeometry(1,1),.12).scale(w*1.02,h*1.05,w*1.02).translate(x,y,z)));g.computeVertexNormals();return g});
const heartG_=CROWNS.map(B=>merge(B.map(([x,y,z,w,h])=>new THREE.IcosahedronGeometry(1,1).scale(w*.72,h*.72,w*.72).translate(x,y,z))));
const trunkG=[0,1,2,3].map(k=>{const top=[3.9,4.1,5.2,4.7][k],g=new THREE.CylinderGeometry(.09,.3,top,7,6).translate(0,top/2-.25,0),a=g.attributes.position;for(let i=0;i<a.count;i++){const y=a.getY(i),b=y/top;a.setXYZ(i,a.getX(i)*(1+(y<.2?.5:0))+sin(b*3.1+k)*.16*b*(k===2?0:1),y,a.getZ(i)*(1+(y<.2?.5:0))+cos(b*2.7+k*2)*.14*b*(k===2?0:1))}
  const l=[g];if(k!==2)for(const [t,tz] of [[.8,0],[-.7,2.1]])l.push(new THREE.CylinderGeometry(.04,.1,1.5,5).translate(0,.75,0).rotateZ(t).rotateY(tz).translate(0,top*.62,0));const o=merge(l);o.computeVertexNormals();return o});
const rockNear=knobbly(new THREE.IcosahedronGeometry(1,4),.1).scale(.86,.72,.86), rockFar=knobbly(new THREE.IcosahedronGeometry(1,1),.1).scale(.86,.72,.86), tuftG=(()=>{const l=[0,1.05,2.1].map(a=>[0,.36,0,.8,[0,a,0],[0,1,0]]);return cards(l)})();
const barkM=mat('#fff',{roughness:.95,flatShading:true}), heartM_=mat('#fff',{roughness:1}), rockM=mat('#fff',{...SURF.plaster,roughness:.9,flatShading:true}), farM=mat('#fff',{roughness:.9,flatShading:true});
grain(barkM,GRAIN,.9,1.2);grain(farM,GRAIN,4,.6);
/* Heaps under the trees: fallen leaves in the Ember Woods, drifts in the Frostlands. Only there to be looked at, so no rule knows of them */
const driftM=through(grain(mat('#fff',{roughness:.6}),groundM,8,.6),'#7db4ff','1.',.4), moundG=knobbly(new THREE.IcosahedronGeometry(1,4),.09,1.6).scale(1,.42,1), litterG=(()=>{const r=rng(61),l=[];for(let i=0;i<46;i++){const v=(i+.5)/46,a=i*2.39996,s=Math.sqrt(1-v*v),N=[cos(a)*s,v*.7+.3,sin(a)*s];l.push([cos(a)*s*1.05,v*.42,sin(a)*s*1.05,.42+r()*.3,[r()*6.28,r()*6.28,r()*6.28],N])}return cards(l)})();
/* One mesh for all there is of a kind. rows: for each one 16 numbers of place and 3 of colour, copied in from the cells in view */
const herd=(g,m,cap,cast)=>{const o=new THREE.InstancedMesh(g,m,cap);o.setColorAt(0,new THREE.Color(1,1,1));o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);o.instanceColor.setUsage(THREE.DynamicDrawUsage);o.frustumCulled=false;o.castShadow=cast;o.receiveShadow=true;o.cap=cap;o.n=0;o.count=0;landG.add(o);return o};
const HERDS=[0,1,2,3].map(k=>({trunk:herd(trunkG[k],barkM,2600,true),near:herd(crownNear[k],leafM,260,true),heart:herd(heartG_[k],heartM_,260,false),far:herd(crownFar[k],farM,2600,false)})), stones=[herd(rockNear,rockM,420,true),herd(rockFar,farM,2200,false)], tufts=herd(tuftG,bladeM,7000,false), mounds=herd(moundG,heartM_,300,true), litter=herd(litterG,leafM,300,false), drifts=herd(moundG,driftM,300,true), ALL_HERDS=[...HERDS.flatMap(h=>Object.values(h)),...stones,tufts,mounds,litter,drifts];tufts.layers.set(1);
const pour=(o,q)=>{if(!q?.n)return;const n=min(q.n,o.cap-o.n);if(n<=0)return;o.instanceMatrix.array.set(n<q.n?q.m.subarray(0,n*16):q.m,o.n*16);o.instanceColor.array.set(n<q.n?q.c.subarray(0,n*3):q.c,o.n*3);o.n+=n};
const rowsOf=l=>{const q={n:l.length,m:new Float32Array(l.length*16),c:new Float32Array(l.length*3)},M=new M4();l.forEach(([x,y,z,sx,sy,turn,c],i)=>{M.makeRotationY(turn).scale(new THREE.Vector3(sx,sy,sx)).setPosition(x,y,z);q.m.set(M.elements,i*16);q.c.set(c,i*3)});return q};

/* Fire: a drop of light whose skin is pushed about by noise and whose edge is eaten away. Its colours are far above white, which is what makes it bloom */
const blazeM=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{t:windT,n:{value:noiseTex}},
  vertexShader:`varying vec3 q;varying float e,h;uniform float t;void main(){vec3 o=vec3(modelMatrix[3]);float k=t*3.+o.x+o.z*1.7+modelMatrix[0].x*5.;h=position.y;vec3 s=position;float up=max(h,0.);s.xz*=mix(1.,.12,up*up);s.y=h<0.?h*.5:h*1.9;
    s.x+=(sin(k*2.1+h*4.)*.16+sin(k*4.3-h*7.)*.09)*up;s.z+=(cos(k*1.8+h*4.6)*.16+sin(k*3.7+h*6.)*.08)*up;q=position;q.y-=t*1.2;vec4 v=modelViewMatrix*vec4(s,1.);e=abs(dot(normalize(normalMatrix*normal),normalize(-v.xyz)));gl_Position=projectionMatrix*v;}`,
  fragmentShader:`varying vec3 q;varying float e,h;uniform sampler2D n;void main(){float a=texture2D(n,vec2(q.x*.22+q.z*.17,q.y*.2)).r,k=smoothstep(.22,.62,a+e*.55-max(h,0.)*.28);gl_FragColor=vec4(mix(vec3(2.2,.42,.08),vec3(3.6,2.1,.7),k*e)*k*.75,1.);}`}), blazeG=new THREE.SphereGeometry(.3,14,12).translate(0,0,0);
{const a=blazeG.attributes.position;for(let i=0;i<a.count;i++)a.setXYZ(i,a.getX(i)/.3,a.getY(i)/.3,a.getZ(i)/.3)}
const blaze=(s=.42)=>{const o=new THREE.Mesh(blazeG,blazeM);o.scale.setScalar(s);return o}, fireLight=new THREE.PointLight('#ff8a3a',0,20,1.5);scene.add(fireLight);

/* The sea. Its shader knows how deep the ground lies from a small map of heights round the camera: thin and green over sand, foam where it meets the shore */
const DEPTHS=128, depthTex=new THREE.DataTexture(new Uint8Array(DEPTHS*DEPTHS),DEPTHS,DEPTHS,THREE.RedFormat);depthTex.minFilter=depthTex.magFilter=THREE.LinearFilter;
const seaM=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{...basin,deep:{value:depthTex},from:{value:new THREE.Vector2()},rip:{value:rippleTex},n:{value:noiseTex},t:windT,haze:{value:HAZE},sunDir:{value:new THREE.Vector3(38,92,-92).normalize()},size:{value:VIEW*2*64+128}},
  vertexShader:`varying vec3 w;void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}`,
  fragmentShader:`varying vec3 w;uniform sampler2D mirror;uniform float on;uniform vec2 px;uniform sampler2D deep,rip,n;uniform vec2 from;uniform float t,size;uniform vec3 haze,sunDir;
  void main(){vec2 m=(w.xz-from)/size;float d=m.x<0.||m.y<0.||m.x>1.||m.y>1.?6.:7.5-texture2D(deep,m).r*12.;if(d<-2.4)discard;      // not in the caves
    vec3 e=cameraPosition-w;float far=length(e);vec3 v=e/far;
    vec2 a=texture2D(rip,w.xz*.045+vec2(t*.018,t*.011)).xy+texture2D(rip,w.zx*.11-vec2(t*.03,-t*.017)).xy-1.;float calm_=1.-smoothstep(60.,300.,far)*.8;vec3 N=normalize(vec3(a.x*.55*calm_,1.,a.y*.55*calm_));
    float f=.05+.95*pow(1.-max(dot(N,abs(v)),0.),mix(5.,3.4,on)),k=smoothstep(0.,4.5,d);vec3 R=reflect(-v,N),sky=mix(haze*1.02,vec3(.36,.66,.9),smoothstep(0.,.55,R.y));
    if(on>0.){vec2 q=gl_FragCoord.xy*px;q.y=1.-q.y;q+=N.xz*vec2(.03,.035)*mix(1.,.45,smoothstep(20.,160.,far));vec3 r=vec3(0.);for(int i=-2;i<=2;i++)r+=texture2D(mirror,clamp(q+vec2(0.,float(i)*.006),.002,.998)).rgb*(i==0?.36:i*i==1?.22:.1);sky=min(r,vec3(2.5));}
    vec3 c=mix(vec3(.28,.74,.68),vec3(.03,.25,.36),k);c=mix(c,sky,f);c+=vec3(1.,.8,.5)*pow(max(dot(R,sunDir),0.),220.)*4.;
    float edge=1.-smoothstep(.0,.9,d+a.x*.5+sin(t*1.1+w.x*.12+w.z*.1)*.18),fo=edge*smoothstep(.36,.6,texture2D(n,w.xz*.12+vec2(t*.02,0.)).r+edge*.35);c=mix(c,vec3(1.05),clamp(fo,0.,1.)*.85);
    float g=smoothstep(110.,430.,far);gl_FragColor=vec4(mix(c,haze,g),max(max(mix(.38,.93,k),f),max(fo,g)));}`});
const sea=new THREE.Mesh(new THREE.PlaneGeometry(1400,1400).rotateX(-Math.PI/2),seaM);sea.renderOrder=2;sea.layers.set(1);sea.frustumCulled=false;landG.add(sea);

/* The ground of a cell at a step of 1, 2 or 4 rows of heights */
const INDEX={};function rowsIx(n){return INDEX[n]??=(()=>{const W=n+1,l=[];for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=j*W+i;l.push(a,a+W,a+1,a+1,a+W,a+W+1)}
  const S=W*W,side=[i=>i,i=>n*W+i,i=>i*W,i=>i*W+n];side.forEach((f,k)=>{for(let i=0;i<n;i++){const a=f(i),b=f(i+1),c=S+k*W+i,d=c+1;l.push(a,b,c,b,d,c,a,c,b,b,c,d)}});return new THREE.BufferAttribute(new Uint16Array(l),1)})()}
function groundG(c,step){
  const n=land.N/step,W=n+1,G=land.GAP,N=land.N+1,x0=c.cx*64-32,z0=c.cz*64-32,V=W*W+4*W,P=new Float32Array(V*3),R=new Float32Array(V*3),U=new Float32Array(V*2),C=new Float32Array(V*4),H=(i,j)=>i<0||j<0||i>=N||j>=N?land.raw(x0+i*G,z0+j*G):c.H[j*N+i],B=[];
  for(let j=0;j<5;j++)for(let i=0;i<5;i++)B.push(land.mix(x0+i*16,z0+j*16));let lo=1e9,hi=-1e9;
  for(let j=0,k=0;j<W;j++)for(let i=0;i<W;i++,k++){
    const a=i*step,b=j*step,x=a*G,z=b*G,h=H(a,b),dx=(H(a-1,b)-H(a+1,b))/(2*G),dz=(H(a,b-1)-H(a,b+1))/(2*G),l=1/Math.sqrt(dx*dx+dz*dz+1),wx=x0+x,wz=z0+z;lo=min(lo,h);hi=max(hi,h);P[k*3]=x;P[k*3+1]=h;P[k*3+2]=z;R[k*3]=dx*l;R[k*3+1]=l;R[k*3+2]=dz*l;U[k*2]=x/8;U[k*2+1]=z/8;
    const u=min(3,x/16|0),v=min(3,z/16|0),s=x/16-u,t=z/16-v,q=B[v*5+u].map((e,m)=>(e*(1-s)+B[v*5+u+1][m]*s)*(1-t)+(B[v*5+u+5][m]*(1-s)+B[v*5+u+6][m]*s)*t);
    const patch=1+.13*sin(wx*.071+sin(wz*.053)*2.1)+.07*jag(wx,1,wz),rock=smooth(.17,.32,1-l),shore=1-smooth(.7,1.9,h+jag(wz,2,wx)*.5),under_=smooth(0,-4,h),snow=q[2]*smooth(14,24,h);
    const dip=clamp((H(a-2,b)+H(a+2,b)+H(a,b-2)+H(a,b+2))/4-h,0,1),shade_=1-dip*.38;C[k*4+3]=1-clamp(q[2]*1.15,0,1)*(1-shore)*(1-rock)*(1-under_);     // hollows get less of the sky; the fourth number says how little of this is snow
    for(let m=0;m<3;m++){let g=0,r=0;for(let b=0;b<4;b++){g+=GRASS[b][m]*q[b];r+=ROCK[b][m]*q[b]}g=g*patch;g+=(SAND[m]-g)*shore;g+=(r*(.86+.28*(jag(floor_(h*1.3),3,0)+.5))-g)*rock;g+=(SNOW[m]-g)*snow*(1-rock);g+=(DEEP[m]-g)*under_;C[k*4+m]=g*shade_}}
  const S=W*W;[i=>i,i=>n*W+i,i=>i*W,i=>i*W+n].forEach((f,e)=>{for(let i=0;i<W;i++){const a=f(i),k=S+e*W+i;for(const [A,w] of [[P,3],[R,3],[U,2],[C,4]])for(let m=0;m<w;m++)A[k*w+m]=A[a*w+m];P[k*3+1]-=step*1.6}});
  const g=new THREE.BufferGeometry();for(const [k,A,w] of [['position',P,3],['normal',R,3],['uv',U,2],['color',C,4]])g.setAttribute(k,new THREE.BufferAttribute(A,w));g.setIndex(rowsIx(n));
  g.boundingSphere=new THREE.Sphere(new THREE.Vector3(32,(lo+hi)/2,32),hypot(46,(hi-lo)/2+4));return g}
/* Walls, towers and hanging stones: the box that is solid, laid in cut stone like the landmarks, in the colour of the country */
function stonesG(c){                                 // without what has fallen
  const P=[],C=[],x0=c.cx*64-32,z0=c.cz*64-32;
  for(const b of c.boxes){if(b.hush||land.gone.has(b.id))continue;const w=b.x1-b.x0,h=b.y1-b.y0,l=b.z1-b.z0,cx=(b.x0+b.x1)/2,cz=(b.z0+b.z1)/2;if(b.kind==='slab'){const K=carver();CARVE.stone(K,{x:cx-x0,y:b.y1,z:cz-z0,w},rng(floor_(cx*8+cz*64)));const q=K.H.stone;for(const v of q.p)P.push(v);q.c.forEach((v,i)=>{if(i%4<3)C.push(v)});continue}
    const K=carver(),r=rng(floor_(cx*8)*31^floor_(cz*8)*17^floor_(b.y1*4));CARVE.block(K,{x:cx-x0,y:b.y0,z:cz-z0,w,h,l,worn:1},r);const m=land.mix(cx,cz),tone=[0,1,2].map(e=>.62+.38*m.reduce((s,v,i)=>s+v*ROCK[i][e],0)/TINT.stone[e]),green=[0,1,2].map(e=>m.reduce((s,v,i)=>s+v*GRASS[i][e],0)*.6+TINT.moss[e]*.4);
    if(w>1.3&&l>1.3&&r()<.6)CARVE.moss(K,{x:cx-x0+(r()-.5)*w*.3,y:b.y1+.02,z:cz-z0+(r()-.5)*l*.3,w:min(w,2+r()*3),l:min(l,2+r()*3)},r);for(const h of ['stone','soft']){const q=K.H[h],t=h==='soft'?green.map((v,i)=>v/TINT.moss[i]):tone;for(const v of q.p)P.push(v);q.c.forEach((v,i)=>{if(i%4<3)C.push(v*t[i%4])})}}
  if(c.mouth){                                       // the way into a cave: boulders on both sides and across the top, so that you see it from afar
    const {x,y,z,k}=c.mouth,a=k/16*Math.PI*2,u=cos(a),v=sin(a),K=carver(),r=rng(c.cx*911^c.cz*353),rise=(()=>{let t=0;while(t<14&&land.h(x+u*t,z+v*t)-y<4.2)t+=.5;return t-2})(),put=(side,on,up,w,h,l,moss)=>{on+=rise;const X=x-v*side+u*on,Z=z+u*side+v*on;CARVE.rock(K,{x:X-x0,y:up===null?land.h(X,Z)-h*.3:y+up,z:Z-z0,w,h,l,moss,bare:!moss},r)};
    for(const s of [-1,1]){put(s*5.3,.4,null,3.4,4.2,3.2,s>0);put(s*4.9,2.6,2.6,3,3.4,3.2,s<0);put(s*6.8,-2,null,2,1.7,1.8,false);put(s*5.6,-4,null,1.2,.9,1.1,true)}put(-1.7,2.6,4.9,4.6,2.3,3.4,true);put(2.2,2.9,4.7,4.2,2.8,3.6,false);put(.4,4.6,6.2,4.4,2.2,3.6,true);
    for(const h of ['stone','soft']){for(const q of K.H[h].p)P.push(q);K.H[h].c.forEach((q,i)=>{if(i%4<3)C.push(q)})}}
  if(!P.length)return null;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setAttribute('normal',new THREE.BufferAttribute(crease(P,.8),3));return g}

/* A cell comes into view, changes its fineness, and goes. o: {c, lod, mesh, stone, rows, things} */
function showCell(c,lod){
  let o=drawn.get(c.key);if(!o){o={c,lod:-1,things:null};drawn.set(c.key,o);
    treeRows(o);const hr=rng(Math.imul(c.cx,83492791)^Math.imul(c.cz,29349667)),heap=[];if(c.biome===1||c.biome===2)for(const [x,,z] of c.trees)if(hr()<.55){const a=hr()*6.28,d=1.5+hr()*1.6,X=x+cos(a)*d,Z=z+sin(a)*d,h=land.h(X,Z),[u,v]=land.slope(X,Z),k=.7+hr()*.8;if(h>1.8&&abs(u)+abs(v)<.5)heap.push([X,h-.04,Z,k,k*(.55+hr()*.4),hr()*6.28,rgb(LEAVES[1][hr()*4|0])])}
    if(c.biome===1){o.litter=rowsOf(heap);o.mound=rowsOf(heap.map(q=>[...q.slice(0,6),q[6].map(v=>v*.5)]))}else o.drift=rowsOf(heap.map(q=>[...q.slice(0,6),[.8,.86,.94]]));
    putStones(o)}
  if(o.lod===lod)return;const g=groundG(c,LODS[lod]);if(o.mesh){o.mesh.geometry.dispose();o.mesh.geometry=g}else{o.mesh=new THREE.Mesh(g,groundM);o.mesh.position.set(c.cx*64-32,0,c.cz*64-32);o.mesh.receiveShadow=true;landG.add(o.mesh)}o.low=g.boundingSphere.center.y-Math.sqrt(max(0,(g.boundingSphere.radius)**2-46**2))+4;o.mesh.castShadow=lod===0;o.lod=lod;o.holed=false;o.holes=lod===0&&!!c.sect}
function putStones(o){const {c}=o;if(o.stone){o.stone.geometry.dispose();landG.remove(o.stone);o.stone=null}const s=stonesG(c);if(s){o.stone=new THREE.Mesh(s,stoneL);o.stone.castShadow=o.stone.receiveShadow=true;o.stone.position.set(c.cx*64-32,0,c.cz*64-32);landG.add(o.stone)}}
function hideCell(o){for(const m of [o.mesh,o.stone])if(m){m.geometry.dispose();landG.remove(m)}dropWonder(o);bareCell(o);drawn.delete(o.c.key)}
function bareCell(o){for(const q of o.things||[]){q.tag?.remove();q.removeFromParent()}o.things=null}
function fillCell(o){                               // what you can use: made only close by, and in the same lists as on the islands, so everything there works on them unchanged
  const {c}=o,l=o.things=[],put=(g,q,x,y,z,yaw=0)=>{q.position.set(x,y,z);q.rotation.y=yaw;g.add(q);l.push(q);return q},M=(g,m)=>{const q=new THREE.Mesh(g,m);q.castShadow=q.receiveShadow=true;return q};
  c.nodes.forEach(([k,x,y,z],i)=>{put(things,M(NODEG[k]??=mergeC(NODE_LOOK[k]),wildM),x,y,z,i*2.4).node=land.idOf(c,i)});
  if(c.chest){const q=new THREE.Group(),lid=M(lidG,wildM);lid.position.set(0,.62,.45);q.add(M(chestG,wildM),lid);q.lid=lid;q.chest=land.idOf(c,0);put(things,q,c.chest.x,c.chest.y,c.chest.z)}
  if(c.shrine&&c.shrine.code){const {x,y,z,code}=c.shrine,q=new THREE.Group(),f=new THREE.Mesh(flameG,unlitM);q.add(M(shrineG,stoneM),f);q.flame=f;q.shrine=code;put(signs,q,x+1.6,y,z)}
  for(const f of [c.fire,...c.halls.map(w=>w.fire)])if(f){const q=new THREE.Group(),a=blaze(.55),b=blaze(.34),d=blaze(.3);a.position.y=.4;b.position.set(.26,.3,.12);d.position.set(-.22,.28,-.2);q.add(M(logsG,mat('#6b4529')),a,b,d);put(landG,q,...f)}}
const forgetLand=()=>{for(const o of [...drawn.values()])hideCell(o);tiles.clear();landG.of=null;landG.at_=null;landG.visible=false;fireLight.intensity=0;hand?.terminate();hand=null;forgetCaves()};

/* Cells ahead of you are made in a worker thread */
let hand=null, asked=new Set();
function hire(){hand?.terminate();asked=new Set();hand=null;const of=land;
  try{const u=URL.createObjectURL(new Blob([`${makeWonders};${makeCaves};${makeLand};let L;onmessage=e=>{const m=e.data;if(m.seed!==undefined){L=makeLand(m.seed,m.gates);return}for(const [x,z] of m.want){const o=L.make(x,z);postMessage(o,[o.H.buffer])}}`],{type:'text/javascript'}));hand=new Worker(u);URL.revokeObjectURL(u);
    hand.onmessage=e=>{const o=e.data;asked.delete(o.key);if(land===of&&!land.cells.has(o.key)){if(o.shrine)o.shrine=land.shrine(...land.blockOf(o.cx*64,o.cz*64));land.give(o)}};hand.onerror=()=>{hand=null;asked.clear()};hand.postMessage({seed:land.seed,gates:land.gates})}catch{hand=null}}

/* Grass round your feet, in squares of 8 m that are sown once and copied in while they can be seen */
const tiles=new Map(), PLOT_=8, sown=(a,b)=>{const key=a+','+b;let q=tiles.get(key);if(q)return q;const r=rng(Math.imul(a,73856093)^Math.imul(b,19349663)),l=[],m=land.mix(a*PLOT_+4,b*PLOT_+4),many=84*(m[0]+m[1]*.9+m[2]*.3+m[3]*.22);
  for(let i=0;i<many;i++){const x=(a+r())*PLOT_,z=(b+r())*PLOT_,h=land.h(x,z),[u,v]=land.slope(x,z);if(h<1.6||abs(u)+abs(v)>.8||land.gapAt(x,z)<.5)continue;const s=.6+r()*.6,k=1+r()*.3,bloom_=r()<.05,c=bloom_?rgb(['#ffd36b','#e2452b','#ff9ab8','#fff3d9'][r()*4|0]):[0,1,2].map(e=>(GRASS[0][e]*m[0]+GRASS[1][e]*m[1]+GRASS[2][e]*m[2]+GRASS[3][e]*m[3])*k);l.push([x,h-.04,z,s,s*(.8+r()*.6),r()*3.1,c])}
  q=rowsOf(l);q.y=land.h(a*PLOT_+4,b*PLOT_+4);if(tiles.size>420)tiles.delete(tiles.keys().next().value);tiles.set(key,q);return q};

function landFrame(now){
  if(!land){if(landG.of)forgetLand();landG.visible=false;return}
  const fresh=landG.of!==land;if(fresh){forgetLand();landG.of=land;hire()}landG.visible=true;windT.value=calm?0:now/1000%3600;
  const e=cam.position,cx=Math.round(e.x/64),cz=Math.round(e.z/64),key=cx+','+cz,all=fresh||hypot(cx-landG.cx,cz-landG.cz)>3;      // all: just arrived, or put somewhere else
  if(landG.at_!==key){landG.at_=key;landG.cx=cx;landG.cz=cz;landG.todo=[];const l=[];
    for(let j=-VIEW-2;j<=VIEW+2;j++)for(let i=-VIEW-2;i<=VIEW+2;i++){const d=hypot(i,j);if(d<VIEW+.6)landG.todo.push([d,cx+i,cz+j,d<1.8?0:d<3.7?1:2]);if(d<VIEW+2.5){const k=(cx+i)+','+(cz+j);if(!land.cells.has(k)&&!asked.has(k)){asked.add(k);l.push([d,cx+i,cz+j])}}}
    landG.todo.sort((a,b)=>a[0]-b[0]);if(hand&&l.length&&!all)hand.postMessage({want:l.sort((a,b)=>a[0]-b[0]).map(q=>q.slice(1))});else asked.clear();
    for(const o of [...drawn.values()]){const d=hypot(o.c.cx-cx,o.c.cz-cz);if(d>VIEW+1.4)hideCell(o);else if(o.things&&d>2.7)bareCell(o)}landG.deep=true}
  // a few milliseconds of building a frame, nearest first; everything at once behind the loading screen
  const until=performance.now()+(all?1e9:3);let left=landG.todo.length;while(landG.todo.length&&performance.now()<until){const q=landG.todo[0],k=q[1]+','+q[2];if(!land.cells.has(k)&&hand&&!all&&q[0]>2.2&&asked.has(k)){landG.todo.push(landG.todo.shift());if(--left<=0)break;continue}landG.todo.shift();showCell(land.cell(q[1],q[2]),q[3]);const o=drawn.get(k);if(q[0]<2.3&&!o.things)fillCell(o)}
  if(landG.deep&&!landG.todo.length){landG.deep=false;const D=depthTex.image.data,S=seaM.uniforms.size.value,x=cx*64-S/2,z=cz*64-S/2;for(let j=0,k=0;j<DEPTHS;j++)for(let i=0;i<DEPTHS;i++,k++){const X=x+(i+.5)*S/DEPTHS,Z=z+(j+.5)*S/DEPTHS;D[k]=clamp((7.5+(land.cells.has(Math.round(X/64)+','+Math.round(Z/64))?land.h(X,Z):land.raw(X,Z)))/12,0,1)*255}seaM.uniforms.from.value.set(x,z);depthTex.needsUpdate=true}
  sea.position.set(e.x,0,e.z);seaM.uniforms.sunDir.value.copy(water.material.uniforms.sunDir.value);
  const dt=min(.05,max(0,(now-(landG.was||now))/1000));landG.was=now;downsFrame(dt);const shut=landG.shut=cavesFrame(e,all,dt);      // shut: under the ground, and no way out in sight
  // what stands in view
  for(const o of ALL_HERDS)o.n=0;let fire=null,fd=70;const lit_=[];
  for(const o of drawn.values()){const {c}=o,d=hypot(c.cx*64-e.x,c.cz*64-e.z),b=o.mesh.geometry.boundingSphere,seen=!unseen(c.cx*64,b.center.y+3,c.cz*64,b.radius+6,d<90);if(o.stone)o.stone.visible=seen&&!shut&&d<390;wonderSeen(o,e);if(shut&&o.wonder&&o.c.wonder.y>e.y+8)o.wonder.visible=false;
    if(c.fire){const f=hypot(c.fire[0]-p.x,c.fire[1]-p.y,c.fire[2]-p.z);if(f<120)lit_.push([f,c.fire]);if(f<fd){fd=f;fire=c.fire}}for(const w of c.halls)if(w.fire){const f=hypot(w.fire[0]-p.x,w.fire[1]-p.y,w.fire[2]-p.z);if(f<fd){fd=f;fire=w.fire}}if(!seen||shut)continue;const h=HERDS[c.biome],near=d<74*[.5,.85,1.15][gfx.detail];
    if(d<330)pour(h.trunk,o.trunk);if(near){pour(h.near,o.crown);pour(h.heart,o.heart)}else pour(h.far,o.crown);pour(stones[near?0:1],o.rocks);if(d<130){pour(mounds,o.mound);pour(litter,o.litter);pour(drifts,o.drift)}}
  const R=[2,4,5][gfx.detail],a=floor_(e.x/PLOT_),b=floor_(e.z/PLOT_);let sow=all?1e9:3;if(!shut)for(let j=-R;j<=R;j++)for(let i=-R;i<=R;i++){const x=(a+i+.5)*PLOT_,z=(b+j+.5)*PLOT_;if(hypot(x-e.x,z-e.z)>R*PLOT_)continue;const k=(a+i)+','+(b+j);if(!tiles.has(k)&&sow--<=0)continue;const q=sown(a+i,b+j);if(q.n&&!unseen(x,q.y,z,8,false))pour(tufts,q)}
  for(const o of ALL_HERDS){o.count=o.n;o.visible=o.n>0;if(o.n)for(const [q,w] of [[o.instanceMatrix,16],[o.instanceColor,3]]){q.clearUpdateRanges();q.addUpdateRange(0,o.n*w);q.needsUpdate=true}}
  // fires light what is round them, the mist above them and the sparks they throw
  if(fire){fireLight.position.set(fire[0],fire[1]+1.1,fire[2]);fireLight.intensity=(calm?26:26+sin(now/70)*4+sin(now/43)*3)*(1-smooth(45,70,fd));if(!calm&&Math.random()<.12&&fd<50)puff(fire[0],fire[1]+1,fire[2],1,SPARK,.6,2.4,.9)}else fireLight.intensity=0;
  lit_.sort((a,b)=>a[0]-b[0]);lamps.length=0;for(const [,f] of lit_.slice(0,8))lamps.push([f[0],f[1]+1,f[2]]);while(lamps.length<8)lamps.push([0,-500,0]);
}
const landLook=()=>{const m=land.mix(p.x,p.z),U=mixM.uniforms;['slope','offs','power'].forEach((n,j)=>U[n].value.set(...[0,1,2].map(e=>m.reduce((s,v,i)=>s+v*LAND_LOOK[i][j][e],0))));U.sat.value=m.reduce((s,v,i)=>s+v*LAND_LOOK[i][3],0)};
const landWhere=()=>{const deep=caveWhere();if(deep)return deep;const m=land.mix(p.x,p.z),d=hypot(p.x,p.z);const w=land.cellAt(p.x,p.z).wonder;return `${LAND_NAME[m.indexOf(max(...m))]}${w?`, ${wonderName(w.kind)}`:`, ${d<1000?Math.round(d/10)*10+' m':(d/1000).toFixed(1)+' km'} from where you arrived`}`};
const landCells=(x,z,r=6)=>new Set([[-r,-r],[r,-r],[-r,r],[r,r]].map(([a,b])=>land.cellAt(x+a,z+b)));      // the cells within reach of somebody
const nodeAt_=i=>land?land.node(i):ISLANDS[net.region].nodes[i], chestAt_=i=>land?land.chest(i):ISLANDS[net.region].chests[i], nodeUp=i=>land?life.nodes[i]!==0:!!life.nodes?.[i];
Object.assign(HEAR,{lid(m){if(!life)return;m.up?life.lids.add(m.i):life.lids.delete(m.i)}});
