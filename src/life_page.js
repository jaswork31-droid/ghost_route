/* ---------- Life on the islands: the page's side ----------
   Draws the creatures, treasure, people and water that life.js decides about, shows hearts and finds, and runs the whole island by itself for singleplayer */
const wild=new THREE.Group(), things=new THREE.Group();scene.add(wild,things);     // creatures and loot; what stands on the island
let life=null;                                       // {hp, drops, bells, span, event} as last heard, on whichever island we are
const SOLO_KEY='maworld-solo'+(AS&&':'+AS);
function clearLife(){life=null;building(false);for(const o of wild.children)o.tag?.remove();wild.clear();$('life').hidden=$('talk').hidden=$('boss').hidden=true;casts.clear();talking=null;$('hud').classList.remove('under','hurt')}
function arrive(m){                                  // we are on the island, alone or on the server
  beginRace(m);recallArm();on_.arrived=performance.now();$('hud').classList.add('world');$('life').hidden=false;const l=m.life;life={...l,lids:new Set(l.lids),drops:new Map(),shots:new Map(),aims:new Map(),discs:[],counts:''};net.span=l.span;landState(l);for(const d of l.drops)life.drops.set(d.id,{...d,t0:-1e9});for(const o of l.discs)hear({k:'disc',o});toast(ISLANDS[m.region].name,2200)}

/* Singleplayer: the server's rules, run here. The link has the same shape as makeLink's, so everything else on the page cannot tell the difference. It stands still while the menu is open */
/* Alone you choose which endless land there is. The last one is remembered, and the gate in First Light leads there */
const LAND_KEY='maworld-land'+(AS&&':'+AS), okSeed=n=>Number.isInteger(+n)&&+n>0&&+n<1e6, landSeed=()=>{try{const n=localStorage.getItem(LAND_KEY);if(okSeed(n))return +n}catch{}return ISLANDS.wilds.land}, keepLand=n=>{try{localStorage.setItem(LAND_KEY,n)}catch{}};
/* One singleplayer world, one seed, one save: another seed starts it again. pickLand asks first if there is anything to lose */
const WORLDLY=['lights','chests','finds','embers','made','done','quest','beat','bag'];      // of what you have earned alone, the part that comes from the world. The rest is Ghost Route's
const soloKeys=()=>{try{const dug=new RegExp(`^maworld-dug:\\d+${AS&&':'+AS}$`);return Object.keys(localStorage).filter(k=>k===SOLO_KEY||k===BUILT_KEY||dug.test(k))}catch{return []}};
function pickLand(n){
  n=clamp(Math.floor(+n)||1,1,999999);if(n===landSeed())return describe();const none=record_();
  if(!soloKeys().length&&WORLDLY.every(k=>JSON.stringify(wardrobe.won[k])===JSON.stringify(none[k])))return newLand(n);
  $('landSeed').value=n;$('landAskTop').textContent=`Are you sure you want to switch from seed ${landSeed()} to ${n}?`;$('landAsk').hidden=false;$('landNo').focus()}
function newLand(n){
  if(net?.solo)on_.link.safe=null;clearTimeout(dugAt);dugAt=0;dug_=null;for(const k of soloKeys())localStorage.removeItem(k);      // nothing of the old world may be written again when we leave it
  const none=record_();for(const k of WORLDLY)wardrobe.won[k]=none[k];onlyOwned(wardrobe.fits,wardrobe.won);writeWardrobe();redress();keepLand(n);
  const back=()=>{show('solo');$('landGo').focus()};island?leaveIsland(back,'Maworld'):back()}
let landSaid=[];function describeLand(){              // like the city's: which one it is, and what is there
  const n=landSeed(),s=soloSave();$('landSeed').value=n;$('landAsk').hidden=true;$('landIs').textContent=`Land ${n}. ${s.region==='wilds'?'You left off there.':'The gate in First Light leads there too.'}`;
  if(landSaid[0]!==n){const L=makeLand(n),m=L.mix(0,0),w=new Set();for(let i=-4;i<=4;i++)for(let k=-4;k<=4;k++){const o=L.cell(i,k).wonder;if(o)w.add(wonderName(o.kind))}landSaid=[n,`You arrive in the ${LAND_NAME[m.indexOf(max(...m))]}. Landmarks near there: ${[...w].join(', ').toLowerCase()}.`]}
  $('landRoute').textContent=landSaid[1]}
function toLand(){if(!$('landAsk').hidden)return $('landNo').focus();const n=landSeed(),s=soloSave();net?.solo&&land?.seed===n?backToRace():s.region==='wilds'&&s.seed===n?enterSolo():enterSolo('wilds')}
function soloSave(){let s;try{s=JSON.parse(localStorage.getItem(SOLO_KEY))}catch{}
  const R=Object.hasOwn(ISLANDS,s?.region)?s.region:'haven',ok=s&&s.region===R&&[s.x,s.y,s.z,s.yaw].every(Number.isFinite);
  return ok?{region:R,x:s.x,y:s.y,z:s.z,yaw:s.yaw,cp:clamp(num_(s.cp),0,ISLANDS[R].land?65535:ISLANDS[R].shrines.length-1),seed:ISLANDS[R].land&&num_(s.seed)||landSeed(),hp:clamp(num_(s.hp),1,HEARTS)}:{region:R}}
function keepSolo(){keepDigs();const K=on_.link,s=K?.safe;if(s)try{localStorage.setItem(SOLO_KEY,JSON.stringify({...s,seed:land?.seed,cp:K.me.cp,hp:K.q.hp||HEARTS}))}catch{}}
function soloLink(){
  const K={on:false,me:null,err:[0,0,0],tracks:new Map(),left:0,server:()=>net.T};
  K.begin=m=>{
    openWorld({seed:1,mode:'world',region:m.region,pieces:soloBuilt()[m.region].map(q=>[q,0])});net.solo=true;K.on=true;K.me=newRunner();const s=m.from;
    if(s?.x!==undefined){K.me.cp=s.cp;const at={...K.me.p,x:s.x,y:s.y+.05,z:s.z,ox:s.x,oy:s.y,oz:s.z,yaw:s.yaw};if(stands(at))K.me.p=at;else{cp=s.cp;K.me.p=spawn()}}p=K.me.p;K.safe={region:m.region,x:p.x,y:p.y,z:p.z,yaw:p.yaw};
    K.q={id:m.id,r:K.me,hp:s?.hp||HEARTS,get won(){return wardrobe.won}};
    K.life=openLife(m.region,{...SOLO_ENV,say:(q,m)=>hear(m),tell:hear,near:(x,y,z,m)=>hear({...m,x,y,z}),more:(q,n)=>earn(w=>w.embers+=n),portal:(q,to)=>setTimeout(()=>{if(net?.solo)to==='race'?(pause(),show('solo')):enterSolo(to.slice(7))}),
      earn(q,kind,key,embers=0){if(wardrobe.won[kind].includes(key))return false;const was=structuredClone(wardrobe.won);earn(w=>{w[kind].push(key);w.embers+=embers});lit(was,wardrobe.won);return true}});m.life=K.life.state(K.q)};
  K.frame=(read,dt)=>{
    if(playing)for(K.left+=wheel_.on?dt*.15:dt;K.left>=DT&&K.on;K.left-=DT){
      worldStep();runStep(K.me,read());K.life.one(K.q);K.life.all([K.q]);const b=K.me.p;if(b.ground&&!K.q.out&&stands(b))K.safe={region:net.region,x:b.x,y:b.y,z:b.z,yaw:b.yaw};if(net.T%600===0)keepSolo()}
    p=K.me.p;return K.left/DT};
  K.others=()=>{const k=((K.life.T%2)+K.left/DT)*DT;return new Map(K.life.foes.map(f=>[f.id,{x:f.x+f.vx*k,y:f.y,z:f.z+f.vz*k,yaw:f.yaw,pose:K.life.look(f),act:f.hp,et:(K.life.T-f.at)/120,vx:f.vx,vy:f.vy,vz:f.vz}]))};
  return K}
function enterSolo(to){                              // to: another island, through a portal
  if(loading)return;if(!on_.solo){offline();stayHome(false);send_({k:'away'});send_({k:'leave'});on_.room=on_.wait=on_.results=null}
  on_.solo=true;if(net)leaveRace();playing=false;const s=to?{region:to,hp:soloSave().hp,seed:landSeed()}:soloSave();
  toIsland(s.region,()=>{loaded();on_.link=soloLink();arrive({mode:'world',region:s.region,id:1,from:s,players:[{id:1,pid:0,name:'You'}],phantoms:[],done:[],bottles:[]});keepSolo()},null,s.seed)}

/* What the rules say happened. Sounds are for what you do yourself */
const lit=(was,now)=>{if(!island||now.lights.length<=was.lights.length)return;const n=ISLANDS[island].lights.length;fx('star');puff(p.x,p.y+1,p.z,26,STYLES.stars[2],5,3,.7);toast(`Light found: ${now.lights.filter(k=>k.startsWith(island+':')).length} of ${n} here`,1800)};
const flash=()=>{const c=$('hud').classList;c.remove('hurt');void $('hud').offsetWidth;c.add('hurt');setTimeout(()=>c.remove('hurt'),300)};
Object.assign(HEAR,{
  hp(m){if(!life)return;life.hp=m.hp;if(m.why==='hit'){sound('hurt');shake=max(shake,.7);flash();if(!m.hp)toast('Down! The shrine takes you back',1400)}else if(m.why==='heal')sound('heal');else if(m.why==='back')toast('Back at your last shrine',1400)},
  dodge(){toast('Dodged!',700)},
  drop(m){life?.drops.set(m.d.id,{...m.d,t0:performance.now(),from:m.from})},
  took(m){const d=life?.drops.get(m.id);if(!d)return;life.drops.delete(m.id);puff(d.x,d.y+.5,d.z,8,d.kind==='heart'?[2.4,.5,.4]:SPARK,2,2,.35);if(m.by===on_.race.id&&d.kind==='ember')sound('ember',1,.95+Math.random()*.1)},
  event(m){if(!life)return;life.event=m.id&&{id:m.id,until:m.until};if(m.id)toast(EVENTS[m.id].text,4000)},
  bells(m){if(!life)return;life.bells=m.bells;life.span=net.span=m.span;const b=ISLANDS[net.region].bells[m.i];if(hypot(b.x-p.x,b.z-p.z)<6)sound('bell');puff(b.x,b.y+2,b.z,20,ICE,4,2,.6);
    const n=m.bells.filter(t=>t>net.T).length;toast(m.span[1]>net.T?'All the bells ring: a bridge of light stands in the west':`${n} of ${m.bells.length} bells ringing. Ring them all within ${BELLT} seconds`,3500)},
  opened(m){sound('chest');const c=chestAt_(m.i);puff(c.x,c.y+1,c.z,34,STYLES.stars[2],4,5,.9);toast(land?'Chest opened. Whoever is here may take what falls out':`Chest opened: ${c.embers||10} embers`,2200)},
  sealed(){toast('Sealed by three bells',2000)},
  found(m){sound('finish');toast((m.mark?'Landmark found: ':'Secret found: ')+m.name,3000)},
  pow(m){if(!net)return;const me_=m.by===on_.race.id;
    if(m.w==='chip'){puff(m.x,m.y,m.z,12,DUST,4,2.5,.35);const o=things.children.find(o=>o.node===m.i);if(o)o.hitAt=performance.now();if(me_)sound('smack',.4)}else if(m.w==='hit'){const n=min(m.n,4),kind=ARMS[m.a];puff(m.x,m.y,m.z,n>1?26:14,kind==='wand'?MAGIC:SPARK,4+n*2,2.5,kind==='wand'?.7:.35);if(kind==='wand')puff(m.x,m.y,m.z,8,HEARTS_,3,3,.8);if(me_){sound('smack',min(1,n/3));shake=max(shake,.12+n*.09)}}else if(m.w==='boom'){puff(m.x,m.y,m.z,60,SPARK,9,5,.5);puff(m.x,m.y,m.z,30,DUST,6,3,.7);if(hypot(m.x-p.x,m.z-p.z)<14)shake=max(shake,.6)}else if(m.w==='blink')puff(m.x,m.y,m.z,26,ICE,3,2,.5);else if(m.w==='down')puff(m.x,m.y,m.z,40,DUST,5,4,.6);else if(m.to!==on_.race.id)puff(m.x,m.y,m.z,16,SPARK,4,2.5,.35)},
});
const useIt=(what,i)=>net.solo?on_.link.life.use(on_.link.q,what,i):send_({k:'use',what,i});

const wildM=mat('#fff',{vertexColors:true,flatShading:true,roughness:.8}), ball=(r,x,y,z,sy=1)=>new THREE.IcosahedronGeometry(r,1).scale(1,sy,1).translate(x,y,z);
/* Loot, lights, chests, bells, water, the bridge and the people */
const glowM=(c,k,o)=>new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(k),...o}), haloM=c=>glowM(c,1,{transparent:true,opacity:.22,blending:THREE.AdditiveBlending,depthWrite:false});
const ITEMM={}, itemG=new THREE.DodecahedronGeometry(.24), emberG=new THREE.OctahedronGeometry(.2).scale(1,1.4,1), heartG=merge([ball(.17,-.12,.1,0),ball(.17,.12,.1,0),new THREE.ConeGeometry(.27,.4,8).rotateX(Math.PI).translate(0,-.12,0)]), heartM=glowM('#ff4a32',1.6), lightG=new THREE.IcosahedronGeometry(.2,1), lightM=glowM('#fff0b0',2.2), haloG=new THREE.SphereGeometry(.55,14,10), haloW=haloM('#ffd08a');
const chestG=mergeC([[bx(1.3,.62,.85,0,.31,0),'#8a5a38'],[bx(.16,.66,.9,-.42,.32,0),'#e2452b'],[bx(.16,.66,.9,.42,.32,0),'#e2452b']]), lidG=mergeC([[bx(1.36,.3,.9,0,.15,-.45),'#9a6a44'],[bx(.18,.34,.95,-.42,.16,-.45),'#e2452b'],[bx(.18,.34,.95,.42,.16,-.45),'#e2452b'],[bx(.24,.26,.1,0,0,-.93),'#ffd08a']]);
const postG=mergeC([[bx(.24,2.7,.24,-.9,1.35,0),'#cbb394'],[bx(.24,2.7,.24,.9,1.35,0),'#cbb394'],[bx(2.3,.26,.34,0,2.75,0),'#e2452b']]), bellG=lathe([[0,0],[.16,-.02],[.24,-.2],[.3,-.55],[.46,-.78],[.42,-.8]],16), bellM=mat('#d9a441',{metalness:.7,roughness:.35,side:THREE.DoubleSide}), bellOn=glowM('#bff3ff',1.5,{side:THREE.DoubleSide});
const spanM=glowM('#8fe4ff',1.5,{transparent:true,opacity:.62,depthWrite:false}), poolM=mat('#2f9fb0',{transparent:true,opacity:.74,roughness:.1,envMapIntensity:1.1,normalMap:rep(rippleTex,3,3),normalScale:new THREE.Vector2(.35,.35),side:THREE.DoubleSide}), ringM=glowM('#ff7a3a',1.4,{transparent:true,opacity:.7});
also(poolM,'pool',s=>{Object.assign(s.uniforms,{mirror:basin.mirror,mirOn:basin.on,mirPx:basin.px});s.fragmentShader='uniform sampler2D mirror;uniform float mirOn;uniform vec2 mirPx;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`if(mirOn>0.&&gl_FrontFacing){vec2 q=gl_FragCoord.xy*mirPx;q.y=1.-q.y;q+=(normal-normalize(vNormal)).xy*.07;vec3 r=vec3(0.);for(int i=-2;i<=2;i++)r+=texture2D(mirror,clamp(q+vec2(0.,float(i)*.004),.002,.998)).rgb*(i==0?.36:i*i==1?.22:.1);
  float f=.14+.8*pow(1.-saturate(dot(normalize(vNormal),normalize(vViewPosition))),3.);outgoingLight=mix(outgoingLight,min(r,vec3(2.5)),f);diffuseColor.a=max(diffuseColor.a,f);}
  #include <opaque_fragment>`)});
/* The height of the water to mirror this frame, or null: the sea where low ground is in view, else the nearest pool you look down on */
function waterInView(){const e=cam.position;if(land)return e.y>.1&&[...drawn.values()].some(o=>o.low<.4&&!unseen(o.c.cx*64,0,o.c.cz*64,46,false))?0:null;
  let y=null,near=120;for(const q of ISLANDS[island]?.pools||[]){const d=hypot(max(0,abs(e.x-q.x)-q.w/2),max(0,abs(e.z-q.z)-q.l/2));if(d<near&&e.y>q.y+.05&&!unseen(q.x,q.y,q.z,hypot(q.w,q.l)/2,false)){near=d;y=q.y}}return y}
function markThings(){
  things.children.forEach(o=>o.tag?.remove());things.clear();if(!island)return;const R=ISLANDS[island],put=(o,x,y,z,yaw=0)=>{o.position.set(x,y,z);o.rotation.y=yaw;things.add(o);return o},M=(g,m,shade)=>{const o=new THREE.Mesh(g,m);o.castShadow=o.receiveShadow=!!shade;return o};
  for(const q of R.pools||[])put(M(new THREE.PlaneGeometry(q.w,q.l).rotateX(-Math.PI/2),poolM),q.x,q.y,q.z).layers.set(1);
  (R.lights||[]).forEach(([x,y,z],i)=>{const o=new THREE.Group();o.add(M(lightG,lightM),M(haloG,haloW));o.light=island+':'+i;o.y0=y;put(o,x,y,z)});
  (R.chests||[]).forEach((c,i)=>{const o=new THREE.Group(),lid=M(lidG,wildM,true);lid.position.set(0,.62,.45);o.add(M(chestG,wildM,true),lid);o.lid=lid;o.chest=i;if(c.sealed){o.seal=M(haloG,haloM('#5fd8ff'));o.seal.scale.setScalar(2);o.seal.position.y=.5;o.add(o.seal)}put(o,c.x,c.y,c.z,c.yaw||0)});
  (R.bells||[]).forEach((c,i)=>{const o=new THREE.Group(),b=M(bellG,bellM,true);b.position.y=2.6;o.add(M(postG,wildM,true),b);o.bellMesh=b;o.bell=i;put(o,c.x,c.y,c.z,c.yaw||0)});
  (R.nodes||[]).forEach(([kind,x,y,z],i)=>{const o=M(NODEG[kind]??=mergeC(NODE_LOOK[kind]),wildM,true);o.node=i;put(o,x,y,z,i*2.4)});
  if(R.bridge){const q=R.bridge,o=put(M(bx(q.w,.25,q.l,0,-.125,0),spanM),q.x,q.y,q.z);o.bridge=true;o.visible=false}
  if(R.ring){const o=put(M(new THREE.RingGeometry(R.ring.r-.22,R.ring.r,64).rotateX(-Math.PI/2),ringM),R.ring.x,R.ring.y+.04,R.ring.z);o.sign='Sparring ring'}
}
let talking=null;                                    // {who, pages, i}
function drawLife(mv,now){
  drawBuilt(now);drawBuild();
  if(!life)return;const R=ISLANDS[net.region],won=mine(),t=calm?0:now/1000;drawBeasts(now);drawShots(now);poolM.normalMap.offset.set(t*.02,t*.013);
  for(const o of things.children){
    if(o.light){o.visible=!won.lights.includes(o.light);o.position.y=o.y0+sin(t*1.6+o.position.x)*.12}
    else if(o.lid){const open=land?life.lids.has(o.chest):won.chests.includes(net.region+':'+o.chest),to=open?1.9:0;o.lid.rotation.x+=(to-o.lid.rotation.x)*min(1,mv*6);if(o.seal)o.seal.visible=!open&&net.T>=life.span[1]}
    else if(o.bellMesh){const on=life.bells[o.bell]>net.T||life.span[1]>net.T;o.bellMesh.material=on?bellOn:bellM;o.bellMesh.rotation.z=on?sin(t*7)*.35:0}
    else if(o.bridge)o.visible=net.T>=life.span[0]&&net.T<life.span[1]&&(life.span[1]-net.T>600||calm||sin(t*12)>-.3);      // it flickers for its last five seconds
    else if(o.sign)tag(o,o.sign,o.position.x,o.position.y+.5,o.position.z)}
  for(const [id,d] of life.drops){
    if(net.T>d.until){life.drops.delete(id);continue}let o=wild.children.find(o=>o.drop===id);if(!o){o=d.kind==='heart'?new THREE.Mesh(heartG,heartM):d.kind==='ember'?new THREE.Mesh(emberG,litM):new THREE.Mesh(itemG,ITEMM[d.kind]??=mat(ITEMS[d.kind].color,{flatShading:true,emissive:ITEMS[d.kind].color,emissiveIntensity:.25}));o.drop=id;wild.add(o)}
    const f=clamp((now-d.t0)/900,0,1);o.scale.setScalar(1+min(1,(d.n||1)*.11));o.position.set(d.x,d.y+.5+(d.from||0)*(1-f*f)+sin(t*3+d.x)*.08,d.z);o.rotation.y=t*2}
  for(const o of [...wild.children])if(o.drop&&!life.drops.has(o.drop))wild.remove(o);
  (R.people||[]).forEach((q,i)=>{const o=actor('n'+i,q.wear),d=hypot(q.x-p.x,q.z-p.z),a={x:q.x,y:q.y,z:q.z,yaw:d<9?Math.atan2(q.x-p.x,q.z-p.z):q.yaw,pose:0,vx:0,vy:0,vz:0};a.yaw=o.yawNow=(o.yawNow??q.yaw)+Math.atan2(sin(a.yaw-(o.yawNow??q.yaw)),cos(a.yaw-(o.yawNow??q.yaw)))*min(1,mv*5);
    if(d<70&&drawActor(o,a,mv))tag(o,q.name+questMark(q),q.x,q.y,q.z);else hideActor(o)});drawLines(now);drawBoss();
  if(talking&&hypot(talking.who.x-p.x,talking.who.z-p.z)>6)talk(null);
  $('hud').classList.toggle('under',land?cam.position.y<0&&land.h(cam.position.x,cam.position.z)<0:(R.pools||[]).some(o=>abs(cam.position.x-o.x)<o.w/2&&abs(cam.position.z-o.z)<o.l/2&&cam.position.y<o.y&&cam.position.y>o.y-o.d-1));
  const counts=`${life.hp} ${won.lights.length} ${won.embers}`;if(counts!==life.counts){life.counts=counts;$('hearts').replaceChildren(...[...Array(HEARTS)].map((_,i)=>el('i',{className:i<life.hp?'on':''})));$('hearts').setAttribute('aria-label',`${life.hp} of ${HEARTS} hearts`);
    $('finds').textContent=(R.lights.length?`${won.lights.filter(k=>k.startsWith(net.region+':')).length} of ${R.lights.length} lights, `:'')+`${won.embers} ember${won.embers===1?'':'s'}`}
}
/* What F can do here: a chest you have not opened before anything else, then the closest: a person, a bell that is still, something to gather */
function usable(){
  if(!life||!life.hp)return null;if(casts.has(on_.race.id))return {d:0,say:biting?'F: pull!':'F: take the line in',go:()=>useIt('fish',0)};const R=ISLANDS[net.region],l=[],add=(o,far,say,go)=>{const d=hypot(o.x-p.x,o.y-p.y,o.z-p.z);if(d<far)l.push({d:/chest/.test(say)?d-4:d,say,go})};
  for(const q of R.people||[])add(q,3.4,`F: talk to ${q.name}`,()=>talk(q));(R.chests||[]).forEach((c,i)=>{if(!mine().chests.includes(net.region+':'+i))add(c,3.4,'F: open the chest',()=>useIt('chest',i))});
  (R.bells||[]).forEach((c,i)=>{if(net.T>life.bells[i]&&net.T>life.span[1])add(c,3.4,'F: ring the bell',()=>useIt('bell',i))});
  if(land)for(const c of landCells(p.x,p.z)){const i=land.idOf(c,0);if(c.chest&&!life.lids.has(i))add(c.chest,3.4,'F: open the chest',()=>useIt('chest',i));c.nodes.forEach(([k,x,y,z],j)=>{if(nodeUp(i+j))add({x,y,z},3.2,`F: gather from the ${NODES[k].name}`,()=>useIt('node',i+j))})}
  (R.nodes||[]).forEach(([k,x,y,z],i)=>{if(life.nodes[i])add({x,y,z},3.2,`F: gather from the ${NODES[k].name}`,()=>useIt('node',i))});
  if(!l.length&&castAt(p))return {d:0,say:'F: fish here',go:()=>useIt('fish',0)};
  if(!l.length)for(const k of stationsNear())return {d:0,say:`F: use the ${STATIONS[k]}`,go:()=>openBag('Make')};return l.sort((a,b)=>a.d-b.d)[0]}
function talk(q){                                    // open, turn the page, or close
  if(q&&talking?.who!==q)talking={who:q,i:0,...sayOf(q)};else if(q&&++talking.i>=talking.pages.length&&talking.quest)ask('quest',{id:talking.quest});if(!q||talking.i>=talking.pages.length)talking=null;
  $('talk').hidden=!talking;if(talking){$('talkName').textContent=talking.who.name;$('talkText').textContent=tell(talking.pages[talking.i]);$('talkMore').textContent=talking.i<talking.pages.length-1?K('use')+': go on':K('use')+(talking.quest?talking.ready?': hand it in':': I will do it. Walk away to say no':': goodbye')}}
