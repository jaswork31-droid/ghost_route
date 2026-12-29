/* ---------- How it looks: quality levels, and the light they share ----------
   Everything here can be turned down in Settings, Graphics. The choice belongs to the device, so it stays in this browser and never travels with the account */
const LOOK_KEY='ghost-route-graphics', GFX={          // name, note, [value, label] from cheap to costly
  sharp:['Sharpness',[[.5,'Half'],[.75,'Three quarters'],[1,'Full'],[1.5,'Extra']]],
  shadow:['Shadows',[[0,'Simple'],[1,'Soft'],[2,'Very soft']]],
  mirror:['Reflections',[[0,'Sky only'],[1,'Simple'],[2,'Full'],[3,'Sharp']]],
  air:['Light in the air',[[0,'Simple'],[1,'Medium'],[2,'Full']]],
  corner:['Shade in corners',[[0,'Off'],[1,'On'],[2,'Fine']]],
  detail:['Grass, leaves and stone',[[0,'Few'],[1,'Many'],[2,'All']]],
  edge:['Smooth edges',[[0,'Off'],[2,'On'],[4,'Fine']]]};
const LEVELS_=[['low','Low',[.5,0,0,0,0,0,0]],['medium','Medium',[.75,1,1,1,1,1,2]],['high','High',[1,1,2,2,1,2,4]],['ultra','Ultra',[1.5,2,3,2,2,2,4]]].map(([id,name,v])=>({id,name,v:Object.fromEntries(Object.keys(GFX).map((k,i)=>[k,v[i]]))}));
const touchy=matchMedia('(pointer:coarse)').matches&&!matchMedia('(any-pointer:fine)').matches;                    // a phone or a tablet, without a mouse
let touching=false;const TOUCH_NAME={f:'the stick',jump:'Jump',dash:'Dash',slide:'Slide',sprint:'Sprint',ghost:'Throw',use:'Use',bag:'Bag',build:'Build',tonic:'Eat',say:'Chat',atk:'Hit',alt:'Second',spec:'Special',wheel:'the weapon corner',place:'Place',take:'Take',turn:'Turn',raise:'Up',lower:'Down'};      // see touch_page.js
function guessLevel(){                               // which level to begin with. It goes down by itself where that was too much
  let card='';try{const g=gl.getContext(),x=g.getExtension('WEBGL_debug_renderer_info');card=g.getParameter(x?x.UNMASKED_RENDERER_WEBGL:g.RENDERER)||''}catch{}
  if(/swiftshader|llvmpipe|basic render|software/i.test(card)||navigator.deviceMemory<=2||navigator.hardwareConcurrency<=2)return 0;
  if(touchy)return navigator.deviceMemory<=4||navigator.hardwareConcurrency<=4?0:1;
  if(/RTX|Radeon.*RX [6-9]|Apple M\d+ (Pro|Max|Ultra)/i.test(card))return 3;return /Intel|Mali|Adreno|PowerVR|Apple GPU/i.test(card)&&!/Arc/i.test(card)?1:2;
}
const gfx=(()=>{let s;try{s=JSON.parse(localStorage.getItem(LOOK_KEY))}catch{}const g={auto:s?.auto!==false,at:Number.isInteger(s?.at)&&s.at>=0&&s.at<4?s.at:guessLevel()};
  for(const k in GFX){const v=!g.auto&&s?.[k];g[k]=GFX[k][1].some(q=>q[0]===v)?v:LEVELS_[g.at].v[k]}return g})();
const levelNow=()=>LEVELS_.find(l=>Object.keys(GFX).every(k=>l.v[k]===gfx[k])), keepLook=()=>{try{localStorage.setItem(LOOK_KEY,JSON.stringify(gfx))}catch{}};
const sharpness=()=>clamp(min(devicePixelRatio,2)*gfx.sharp,.5,3);
function applyLook(){                                // everything that is not asked again every frame
  quality=sharpness();const size=touchy||!gfx.shadow?1024:2048;if(sun.shadow.mapSize.x!==size){sun.shadow.mapSize.set(size,size);sun.shadow.map?.dispose();sun.shadow.map=null}
  sun.shadow.radius=[1,2,3][gfx.shadow];if(sceneRT.samples!==gfx.edge){sceneRT.dispose();sceneRT.samples=gfx.edge}
  Object.assign(airM.defines,{STEPS:[8,20,34][gfx.air],RAYS:[0,10,16][gfx.corner]});airM.needsUpdate=true;stale=true;resize();
}
function setLook(o,auto=false){Object.assign(gfx,o,{auto});keepLook();applyLook();drawLook()}
/* Slower than 42 frames a second for a while. On Automatic the next lower level comes first; then, and with a level you chose yourself, only fewer pixels */
function tooSlow(){if(gfx.auto&&gfx.at>0){const at=gfx.at-1;return setLook({...LEVELS_[at].v,at},true)}if(quality>.6){quality=max(.6,quality*.8);resize()}}
function drawLook(){const l=gfx.auto?'auto':levelNow()?.id||'own';for(const b of document.querySelectorAll('#levels button'))b.setAttribute('aria-pressed',b.dataset.id===l);
  $('levelNote').textContent=gfx.auto?`Now ${LEVELS_[gfx.at].name.toLowerCase()}. Goes down by itself when the game runs slowly.`:l==='own'?'Your own mix.':l==='ultra'?'For fast computers.':l==='low'?'For phones and older computers.':'';for(const k in GFX)$('g_'+k).value=gfx[k]}
function startLook(){
  $('levels').append(...[{id:'auto',name:'Automatic'},...LEVELS_].map((l,i)=>{const b=el('button',{className:'item',type:'button',onclick(){const at=i?i-1:guessLevel();setLook({...LEVELS_[at].v,at},!i)}},l.name);b.dataset.id=l.id;return b}));
  $('looks').append(...Object.entries(GFX).flatMap(([k,[name,l]])=>{const s=el('select',{id:'g_'+k,onchange:()=>setLook({[k]:+s.value})},...l.map(([v,t])=>el('option',{value:v},t)));return [el('label',{htmlFor:'g_'+k},name),s]}));
  for(const b of document.querySelectorAll('#setTabs button'))b.onclick=()=>{for(const q of document.querySelectorAll('#setTabs button')){q.setAttribute('aria-pressed',q===b);$(q.dataset.for).hidden=q!==b}};applyLook();drawLook();
}

/* Soft shadows: a shadow is sharp where it touches what throws it and wide further off, as under a real sun. First look for what stands in the way,
   then blur by how far away it is. The turn of the points changes from pixel to pixel, so few of them are enough. shadowRadius carries the quality: 1 simple, 2 soft, 3 very soft */
{ const C=THREE.ShaderChunk,k='shadowmap_pars_fragment',a=C[k].indexOf('vec2 texelSize'),b=C[k].indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )');if(a<0||b<0)throw Error('three.js changed: soft shadows');
  C[k]=C[k].slice(0,a)+`vec2 px_=1./shadowMapSize;float turn_=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832;
    if(shadowRadius<1.5){shadow=0.;for(int i=0;i<4;i++){float a_=turn_+float(i)*1.5708;shadow+=texture2DCompare(shadowMap,shadowCoord.xy+vec2(cos(a_),sin(a_))*px_*1.3,shadowCoord.z);}shadow*=.25;}
    else{float n_=shadowRadius>2.5?22.:12.,sum_=0.,near_=0.;for(int i=0;i<8;i++){float r_=sqrt((float(i)+.5)/8.),a_=float(i)*2.39996+turn_;float z_=unpackRGBAToDepth(texture2D(shadowMap,shadowCoord.xy+vec2(cos(a_),sin(a_))*r_*.014));if(z_<shadowCoord.z-.0008){sum_+=z_;near_+=1.;}}
      if(near_>0.){float wide_=clamp((shadowCoord.z-sum_/near_)*.17,.0007,.016);shadow=0.;for(int i=0;i<22;i++){if(float(i)>=n_)break;float r_=sqrt((float(i)+.5)/n_),a_=float(i)*2.39996+turn_;shadow+=texture2DCompare(shadowMap,shadowCoord.xy+vec2(cos(a_),sin(a_))*r_*wide_,shadowCoord.z-wide_*.05);}shadow/=n_;}}
    `+C[k].slice(b)}

/* The sky as a light: the sky you see, clouds and glow round the sun included, is drawn into a high-range picture that every surface is lit by and reflects. The disc of the sun is left out: the sun is a lamp of its own */
function skyLight(wet_){
  const s=new THREE.Scene(),m=overhead.material.clone(),o=new THREE.Mesh(overhead.geometry,m);m.uniforms.grad.value=wet_?skyRain:sky;m.uniforms.noise.value=noiseTex;m.uniforms.rain.value=+wet_;m.uniforms.t.value=40;m.fragmentShader=m.fragmentShader.replace('smoothstep(.9988,.9993,s)*3.','pow(s,220.)*2.').replace('gl_FragColor=vec4(c,1.)','gl_FragColor=vec4(c*.78,1.)');o.frustumCulled=false;s.add(o);
  const t=PM.fromScene(s,0,.1,100).texture;m.dispose();return t}

const also=(m,name,f)=>{const a=m.onBeforeCompile,k=m.customProgramCacheKey.bind(m),old=k();m.onBeforeCompile=(s,g)=>{a.call(m,s,g);f(s)};m.customProgramCacheKey=()=>name+old;return m};
/* Light that goes into snow and leaves and comes out elsewhere: round the edge of the shade, and through from behind. directLight still holds the sun with its shadow at this point.
   how much: an expression between 0 and 1. */
const through=(m,color,much='1.',k=1)=>also(m,'through'+color+much+k,s=>{s.uniforms.thruC={value:new THREE.Color(color).multiplyScalar(k)};s.fragmentShader='uniform vec3 thruC;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
  #if NUM_DIR_LIGHTS>0
    {vec3 sunD=directionalLights[0].direction,eyeD=normalize(vViewPosition);float lam=dot(normal,sunD),wrap_=saturate((lam+.55)/1.55)-saturate(lam),back_=pow(saturate(dot(eyeD,-normalize(sunD+normal*.35))),3.);
    outgoingLight+=(${much})*thruC*(directLight.color*(back_*.55+wrap_*.12)+directionalLights[0].color*wrap_*.05);}
  #endif
  #include <opaque_fragment>`)});
/* Grain for things without a picture of their own: colour, dents, roughness and dirt in the hollows, laid on from three sides in world space */
const grain=(m,S,metres,k=1)=>also(m,'grain'+metres+k,s=>{Object.assign(s.uniforms,{gM:{value:S.map},gN:{value:S.normalMap},gR:{value:S.roughnessMap}});
  s.vertexShader='varying vec3 gP,gW;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
    {mat4 M=modelMatrix;
    #ifdef USE_INSTANCING
      M=M*instanceMatrix;
    #endif
    gP=(M*vec4(position,1.)).xyz/${metres.toFixed(2)};gW=mat3(M)*normal;}`);
  s.fragmentShader='varying vec3 gP,gW;uniform sampler2D gM,gN,gR;vec3 gK;vec3 tri(sampler2D t){return texture2D(t,gP.zy).rgb*gK.x+texture2D(t,gP.xz).rgb*gK.y+texture2D(t,gP.xy).rgb*gK.z;}\n'+s.fragmentShader
    .replace('#include <map_fragment>','#include <map_fragment>\n{vec3 w_=pow(abs(normalize(gW))+.001,vec3(4.));gK=w_/(w_.x+w_.y+w_.z);}diffuseColor.rgb*=tri(gM);')
    .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nvec3 orm_=tri(gR);diffuseColor.rgb*=mix(1.,orm_.r,.8);roughnessFactor*=mix(1.,orm_.g*1.35,.8);')
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>\n{vec2 a=texture2D(gN,gP.zy).xy-.5,b=texture2D(gN,gP.xz).xy-.5,c=texture2D(gN,gP.xy).xy-.5;normal=normalize(normal+mat3(viewMatrix)*(vec3(0.,a.y,a.x)*gK.x+vec3(b.x,0.,b.y)*gK.y+vec3(c.x,c.y,0.)*gK.z)*${(1.6*k).toFixed(2)});}`)});
