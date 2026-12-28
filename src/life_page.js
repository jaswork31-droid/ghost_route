/* ---------- Life on the islands: the page's side ----------
   Draws the creatures, treasure, people and water that life.js decides about, shows hearts and finds, and runs the whole island by itself for singleplayer */
const wild=new THREE.Group(), things=new THREE.Group();scene.add(wild,things);     // creatures and loot; what stands on the island
let life=null;                                       // {hp, drops, bells, span, event} as last heard, on whichever island we are
const SOLO_KEY='maworld-solo'+(AS&&':'+AS);
function clearLife(){life=null;building(false);for(const o of wild.children)o.tag?.remove();wild.clear();$('life').hidden=$('talk').hidden=true;talking=null;$('hud').classList.remove('under','hurt')}
function arrive(m){                                  // we are on the island, alone or on the server
  beginRace(m);on_.arrived=performance.now();$('hud').classList.add('world');$('life').hidden=false;const l=m.life;life={...l,drops:new Map(),counts:''};net.span=l.span;for(const d of l.drops)life.drops.set(d.id,{...d,t0:-1e9});toast(ISLANDS[m.region].name,2200)}

/* Singleplayer: the server's rules, run here. The link has the same shape as makeLink's, so everything else on the page cannot tell the difference. It stands still while the menu is open */
function soloSave(){let s;try{s=JSON.parse(localStorage.getItem(SOLO_KEY))}catch{}
  const R=Object.hasOwn(ISLANDS,s?.region)?s.region:'haven',ok=s&&s.region===R&&[s.x,s.y,s.z,s.yaw].every(Number.isFinite);
  return ok?{region:R,x:s.x,y:s.y,z:s.z,yaw:s.yaw,cp:clamp(num_(s.cp),0,ISLANDS[R].shrines.length-1),hp:clamp(num_(s.hp),1,HEARTS)}:{region:R}}
function keepSolo(){const K=on_.link,s=K?.safe;if(s)try{localStorage.setItem(SOLO_KEY,JSON.stringify({...s,cp:K.me.cp,hp:K.q.hp||HEARTS}))}catch{}}
function soloLink(){
  const K={on:false,me:null,err:[0,0,0],tracks:new Map(),left:0,server:()=>net.T};
  K.begin=m=>{
    openWorld({seed:1,mode:'world',region:m.region,pieces:soloBuilt()[m.region].map(q=>[q,0])});net.solo=true;K.on=true;K.me=newRunner();const s=m.from;
    if(s?.x!==undefined){K.me.cp=s.cp;const at={...K.me.p,x:s.x,y:s.y+.05,z:s.z,ox:s.x,oy:s.y,oz:s.z,yaw:s.yaw};if(stands(at))K.me.p=at;else{cp=s.cp;K.me.p=spawn()}}p=K.me.p;K.safe={region:m.region,x:p.x,y:p.y,z:p.z,yaw:p.yaw};
    K.q={id:m.id,r:K.me,hp:s?.hp||HEARTS,get won(){return wardrobe.won}};
    K.life=openLife(m.region,{...SOLO_ENV,say:(q,m)=>hear(m),tell:hear,near:(x,y,z,m)=>hear({...m,x,y,z}),more:(q,n)=>earn(w=>w.embers+=n),portal:(q,to)=>setTimeout(()=>{if(net?.solo)to==='race'?(pause(),show('solo')):enterSolo(to.slice(7))}),
      earn(q,kind,key,embers=0){if(wardrobe.won[kind].includes(key))return false;const was=structuredClone(wardrobe.won);earn(w=>{w[kind].push(key);w.embers+=embers});lit(was,wardrobe.won);return true}});m.life=K.life.state(K.q)};
  K.frame=(read,dt)=>{
    if(playing)for(K.left+=dt;K.left>=DT&&K.on;K.left-=DT){
      worldStep();runStep(K.me,read());K.life.one(K.q);K.life.all([K.q]);const b=K.me.p;if(b.ground&&!K.q.out&&stands(b))K.safe={region:net.region,x:b.x,y:b.y,z:b.z,yaw:b.yaw};if(net.T%600===0)keepSolo()}
    p=K.me.p;return K.left/DT};
  K.others=()=>{const k=((K.life.T%2)+K.left/DT)*DT;return new Map(K.life.foes.map(f=>[f.id,{x:f.x+f.vx*k,y:f.y,z:f.z+f.vz*k,yaw:f.yaw,pose:f.state,act:f.hp,et:(K.life.T-f.at)/120,vx:f.vx,vy:f.vy,vz:f.vz}]))};
  return K}
function enterSolo(to){                              // to: another island, through a portal
  if(loading)return;if(!on_.solo){offline();stayHome(false);send_({k:'away'});send_({k:'leave'});on_.room=on_.wait=on_.results=null}
  on_.solo=true;if(net)leaveRace();playing=false;const s=to?{region:to,hp:soloSave().hp}:soloSave();
  toIsland(s.region,()=>{loaded();on_.link=soloLink();arrive({mode:'world',region:s.region,id:1,from:s,players:[{id:1,pid:0,name:'You'}],phantoms:[],done:[],bottles:[]});keepSolo()})}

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
  opened(m){sound('chest');const c=ISLANDS[net.region].chests[m.i];puff(c.x,c.y+1,c.z,34,STYLES.stars[2],4,5,.9);toast(`Chest opened: ${c.embers||10} embers`,2200)},
  sealed(){toast('Sealed by three bells',2000)},
  found(m){sound('finish');toast('Secret found: '+m.name,3000)},
  pow(m){if(!net)return;const me_=m.by===on_.race.id;
    if(m.w==='chip'){puff(m.x,m.y,m.z,12,DUST,4,2.5,.35);const o=things.children.find(o=>o.node===m.i);if(o)o.hitAt=performance.now();if(me_)sound('smack',.4)}else if(m.w==='hit'){puff(m.x,m.y,m.z,m.n>1?26:14,SPARK,4+m.n*2,2.5,.35);if(me_){sound('smack',m.n/2);shake=max(shake,.2+m.n*.12)}}else if(m.w==='down')puff(m.x,m.y,m.z,40,DUST,5,4,.6);else if(m.to!==on_.race.id)puff(m.x,m.y,m.z,16,SPARK,4,2.5,.35)},
});
const useIt=(what,i)=>net.solo?on_.link.life.use(on_.link.q,what,i):send_({k:'use',what,i});

/* Creatures: a few faceted shapes each, coloured per vertex, with arms or wings that move */
const wildM=mat('#fff',{vertexColors:true,flatShading:true,roughness:.8}), ball=(r,x,y,z,sy=1)=>new THREE.IcosahedronGeometry(r,1).scale(1,sy,1).translate(x,y,z), eyes_=(x,y,z,r,c='#fff3d9')=>[-1,1].flatMap(s=>[[ball(r,x*s,y,z),c],[ball(r*.5,x*s,y,z-r*.72),'#10302f']]);
const LOOK={
  burr(){const l=[[ball(.55,0,.58,0,.92),'#7a4a6a'],[ball(.4,0,.5,-.2,.8),'#e6b48a'],...eyes_(.17,.62,-.55,.11)];
    for(let i=0;i<34;i++){const y=1-i/33*1.5,a=i*2.4,r=Math.sqrt(max(0,1-y*y)),v=new THREE.Vector3(cos(a)*r,y,sin(a)*r);if(v.z<-.45&&v.y<.6)continue;l.push([new THREE.ConeGeometry(.09,.42,5).translate(0,.62,0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v)).translate(0,.58,0),i%4?'#5a3350':'#e2452b'])}
    return {body:l,parts:[[-.22,.12,-.1],[.22,.12,-.1]].map(at=>({at,l:[[ball(.15,0,0,0,.7),'#c98a5a']]}))}},
  kite(){const wing=s=>[[new THREE.ConeGeometry(.75,1.7,3).scale(1,1,.12).rotateX(Math.PI/2).rotateZ(-s*Math.PI/2).translate(s*.8,0,.1),'#2f8f9a'],[new THREE.ConeGeometry(.35,.8,3).scale(1,1,.16).rotateX(Math.PI/2).rotateZ(-s*Math.PI/2).translate(s*.75,.05,.1),'#fff3d9']];
    return {body:[[ball(.42,0,.4,0,.75),'#3aa6a0'],[new THREE.ConeGeometry(.12,.4,5).rotateX(-Math.PI/2).translate(0,.34,-.52),'#ffb14a'],...eyes_(.17,.5,-.34,.09),...[0,1,2].map(i=>[new THREE.OctahedronGeometry(.2-i*.04).translate(0,.38-i*.04,.62+i*.36),i%2?'#fff3d9':'#e2452b'])],parts:[-1,1].map(s=>({at:[s*.25,.42,0],l:wing(s)}))}},
  warden(){const arm=s=>[[bx(.5,1,.5,0,-.45,0),'#cbb394'],[ball(.48,0,-1.15,0),'#b39a7c'],[bx(.56,.14,.56,0,-.2,0),'#e2452b']];
    return {body:[[bx(1.5,1.2,1,0,1.45,0),'#d9c4a0'],[bx(1.1,.5,.8,0,.65,0),'#b39a7c'],[bx(.42,.6,.5,-.36,.3,0),'#cbb394'],[bx(.42,.6,.5,.36,.3,0),'#cbb394'],[bx(.8,.6,.7,0,2.35,-.1),'#e6d3b8'],[bx(1.7,.18,1.1,0,2.02,0),'#7a8f4a'],[ball(.17,0,2.35,-.45),'#ff7a3a'],[bx(.3,.3,.06,0,1.5,-.52),'#e2452b']],parts:[-1,1].map(s=>({at:[s*1.05,1.95,0],l:arm(s)}))}},
};
const LOOKED={}, slamM=new THREE.MeshBasicMaterial({color:new THREE.Color('#ff5a2a').multiplyScalar(1.8),transparent:true,opacity:.6,depthWrite:false}), slamG=new THREE.RingGeometry(.93,1,48).rotateX(-Math.PI/2);
function beast(id,type){
  let o=wild.children.find(o=>o.foe===id);if(o)return o;const G=LOOKED[type]??=(q=>({body:mergeC(q.body),parts:q.parts.map(e=>({at:e.at,g:mergeC(e.l)}))}))(LOOK[type]());
  o=new THREE.Group();o.foe=id;const b=new THREE.Mesh(G.body,wildM);b.castShadow=b.receiveShadow=true;o.add(b);o.parts=G.parts.map(e=>{const w=new THREE.Mesh(e.g,wildM);w.castShadow=true;w.position.set(...e.at);o.add(w);return w});
  if(FOES[type].move==='slam'){o.ring=new THREE.Mesh(slamG,slamM);wild.add(o.ring)}wild.add(o);return o}
const typeOf=id=>{const l=ISLANDS[net.region].foes||[];return l[id.slice(1)-1]?.[0]||'burr'};       // numbered in the order they are listed; whatever comes later are guests of a swarm
function drawBeasts(now){
  const here=new Set();
  for(const [id,a] of on_.at||[]){
    if(typeof id!=='string')continue;here.add(id);const type=typeOf(id),F=FOES[type],o=beast(id,type),t=calm?0:now/1000,sp=hypot(a.vx,a.vz),st=a.pose,[l,r]=o.parts,wind=st===WARN?clamp(a.et/F.wind,0,1):0;
    let k=st===GONE?1-a.et/.3:1;o.visible=k>0;if(o.ring)o.ring.visible=false;if(!o.visible){if(o.tag)o.tag.hidden=true;continue}
    const hurt_=st===HURT||a.act<(o.hp??a.act)?1:0;if(a.act!==o.hp){if(o.hp>a.act)o.hitAt=now;o.hp=a.act}const pop=max(0,1-(now-(o.hitAt||-1e9))/180);
    o.position.set(a.x,a.y,a.z);o.rotation.set(0,a.yaw,0);let sx=1+pop*.25,sy=1-pop*.25;
    if(type==='burr'){const hop=st===STRIKE?0:abs(sin(t*9+a.x))*min(1,sp/3)*.18;o.position.y+=hop;sy*=1-wind*.35;sx*=1+wind*.15;if(wind)o.position.x+=calm?0:sin(now/16)*.04;if(st===STRIKE)o.rotation.x=-a.et*14;if(st===HURT)o.rotation.x=a.et*9;l.position.y=.12+max(0,sin(t*14))*.12*min(1,sp);r.position.y=.12+max(0,-sin(t*14))*.12*min(1,sp)}
    else if(type==='kite'){const f=st===STRIKE?-.5:sin(t*(wind?16:6)+a.z)*.45+wind*.5;l.rotation.z=-f;r.rotation.z=f;o.position.y+=wind*.6;o.rotation.x=st===STRIKE?-.6:0}
    else{const w=sin(t*5)*min(1,sp/3)*.5;l.rotation.x=r.rotation.x=0;if(st===WARN)l.rotation.x=r.rotation.x=wind*2.9;else if(st===STRIKE)l.rotation.x=r.rotation.x=2.9-min(1,a.et/.12)*2.2;else{l.rotation.x=w;r.rotation.x=-w}
      if((wind||st===STRIKE)&&o.ring){o.ring.visible=true;o.ring.position.set(a.x,groundAt(a.x,a.z,a.y+.5)+.06,a.z);o.ring.scale.setScalar((F.reach+1)*(st===STRIKE?1:max(.05,wind)))}if(st===STRIKE&&o.st!==STRIKE){puff(a.x,a.y,a.z,40,DUST,8,2,.6);if(hypot(a.x-p.x,a.z-p.z)<12)shake=max(shake,.4)}}
    o.st=st;o.scale.set(sx*k,sy*k,sx*k);tag(o,`${F.name} ${'♥'.repeat(max(0,a.act))}`,a.x,a.y+F.h-1.7,a.z);if(st===IDLE_&&a.act===F.hp||hypot(a.x-p.x,a.z-p.z)>30)o.tag.hidden=true}
  for(const o of [...wild.children])if(o.foe&&!here.has(o.foe)){o.tag?.remove();if(o.ring)wild.remove(o.ring);wild.remove(o)}
}
/* Loot, lights, chests, bells, water, the bridge and the people */
const glowM=(c,k,o)=>new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(k),...o}), haloM=c=>glowM(c,1,{transparent:true,opacity:.22,blending:THREE.AdditiveBlending,depthWrite:false});
const ITEMM={}, itemG=new THREE.DodecahedronGeometry(.24), emberG=new THREE.OctahedronGeometry(.2).scale(1,1.4,1), heartG=merge([ball(.17,-.12,.1,0),ball(.17,.12,.1,0),new THREE.ConeGeometry(.27,.4,8).rotateX(Math.PI).translate(0,-.12,0)]), heartM=glowM('#ff4a32',1.6), lightG=new THREE.IcosahedronGeometry(.2,1), lightM=glowM('#fff0b0',2.2), haloG=new THREE.SphereGeometry(.55,14,10), haloW=haloM('#ffd08a');
const chestG=mergeC([[bx(1.3,.62,.85,0,.31,0),'#8a5a38'],[bx(.16,.66,.9,-.42,.32,0),'#e2452b'],[bx(.16,.66,.9,.42,.32,0),'#e2452b']]), lidG=mergeC([[bx(1.36,.3,.9,0,.15,-.45),'#9a6a44'],[bx(.18,.34,.95,-.42,.16,-.45),'#e2452b'],[bx(.18,.34,.95,.42,.16,-.45),'#e2452b'],[bx(.24,.26,.1,0,0,-.93),'#ffd08a']]);
const postG=mergeC([[bx(.24,2.7,.24,-.9,1.35,0),'#cbb394'],[bx(.24,2.7,.24,.9,1.35,0),'#cbb394'],[bx(2.3,.26,.34,0,2.75,0),'#e2452b']]), bellG=lathe([[0,0],[.16,-.02],[.24,-.2],[.3,-.55],[.46,-.78],[.42,-.8]],16), bellM=mat('#d9a441',{metalness:.7,roughness:.35,side:THREE.DoubleSide}), bellOn=glowM('#bff3ff',1.5,{side:THREE.DoubleSide});
const spanM=glowM('#8fe4ff',1.5,{transparent:true,opacity:.62,depthWrite:false}), poolM=mat('#2f9fb0',{transparent:true,opacity:.74,roughness:.1,envMapIntensity:1.1,normalMap:rep(rippleTex,3,3),normalScale:new THREE.Vector2(.35,.35),side:THREE.DoubleSide}), ringM=glowM('#ff7a3a',1.4,{transparent:true,opacity:.7});
function markThings(){
  things.children.forEach(o=>o.tag?.remove());things.clear();if(!island)return;const R=ISLANDS[island],put=(o,x,y,z,yaw=0)=>{o.position.set(x,y,z);o.rotation.y=yaw;things.add(o);return o},M=(g,m,shade)=>{const o=new THREE.Mesh(g,m);o.castShadow=o.receiveShadow=!!shade;return o};
  for(const q of R.pools||[])put(M(new THREE.PlaneGeometry(q.w,q.l).rotateX(-Math.PI/2),poolM),q.x,q.y,q.z).receiveShadow=true;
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
  if(!life)return;const R=ISLANDS[net.region],won=mine(),t=calm?0:now/1000;drawBeasts(now);poolM.normalMap.offset.set(t*.02,t*.013);
  for(const o of things.children){
    if(o.light){o.visible=!won.lights.includes(o.light);o.position.y=o.y0+sin(t*1.6+o.position.x)*.12}
    else if(o.lid){const c=R.chests[o.chest],open=won.chests.includes(net.region+':'+o.chest),to=open?1.9:0;o.lid.rotation.x+=(to-o.lid.rotation.x)*min(1,mv*6);if(o.seal)o.seal.visible=!open&&net.T>=life.span[1]}
    else if(o.bellMesh){const on=life.bells[o.bell]>net.T||life.span[1]>net.T;o.bellMesh.material=on?bellOn:bellM;o.bellMesh.rotation.z=on?sin(t*7)*.35:0}
    else if(o.bridge)o.visible=net.T>=life.span[0]&&net.T<life.span[1]&&(life.span[1]-net.T>600||calm||sin(t*12)>-.3);      // it flickers for its last five seconds
    else if(o.sign)tag(o,o.sign,o.position.x,o.position.y+.5,o.position.z)}
  for(const [id,d] of life.drops){
    if(net.T>d.until){life.drops.delete(id);continue}let o=wild.children.find(o=>o.drop===id);if(!o){o=d.kind==='heart'?new THREE.Mesh(heartG,heartM):d.kind==='ember'?new THREE.Mesh(emberG,litM):new THREE.Mesh(itemG,ITEMM[d.kind]??=mat(ITEMS[d.kind].color,{flatShading:true,emissive:ITEMS[d.kind].color,emissiveIntensity:.25}));o.drop=id;wild.add(o)}
    const f=clamp((now-d.t0)/900,0,1);o.position.set(d.x,d.y+.5+(d.from||0)*(1-f*f)+sin(t*3+d.x)*.08,d.z);o.rotation.y=t*2}
  for(const o of [...wild.children])if(o.drop&&!life.drops.has(o.drop))wild.remove(o);
  (R.people||[]).forEach((q,i)=>{const o=actor('n'+i,q.wear),d=hypot(q.x-p.x,q.z-p.z),a={x:q.x,y:q.y,z:q.z,yaw:d<9?Math.atan2(q.x-p.x,q.z-p.z):q.yaw,pose:0,vx:0,vy:0,vz:0};a.yaw=o.yawNow=(o.yawNow??q.yaw)+Math.atan2(sin(a.yaw-(o.yawNow??q.yaw)),cos(a.yaw-(o.yawNow??q.yaw)))*min(1,mv*5);
    if(d<70&&drawActor(o,a,mv))tag(o,q.name,q.x,q.y,q.z);else hideActor(o)});
  if(talking&&hypot(talking.who.x-p.x,talking.who.z-p.z)>6)talk(null);
  $('hud').classList.toggle('under',(R.pools||[]).some(o=>abs(cam.position.x-o.x)<o.w/2&&abs(cam.position.z-o.z)<o.l/2&&cam.position.y<o.y&&cam.position.y>o.y-o.d-1));
  const counts=`${life.hp} ${won.lights.length} ${won.embers}`;if(counts!==life.counts){life.counts=counts;$('hearts').replaceChildren(...[...Array(HEARTS)].map((_,i)=>el('i',{className:i<life.hp?'on':''})));$('hearts').setAttribute('aria-label',`${life.hp} of ${HEARTS} hearts`);
    $('finds').textContent=(R.lights.length?`${won.lights.filter(k=>k.startsWith(net.region+':')).length} of ${R.lights.length} lights, `:'')+`${won.embers} ember${won.embers===1?'':'s'}`}
}
/* What F can do here, closest first: a person, a chest you have not opened, a bell that is still */
function usable(){
  if(!life||!life.hp)return null;const R=ISLANDS[net.region],l=[],add=(o,far,say,go)=>{const d=hypot(o.x-p.x,o.y-p.y,o.z-p.z);if(d<far)l.push({d,say,go})};
  for(const q of R.people||[])add(q,3.4,`F: talk to ${q.name}`,()=>talk(q));(R.chests||[]).forEach((c,i)=>{if(!mine().chests.includes(net.region+':'+i))add(c,3.4,'F: open the chest',()=>useIt('chest',i))});
  (R.bells||[]).forEach((c,i)=>{if(net.T>life.bells[i]&&net.T>life.span[1])add(c,3.4,'F: ring the bell',()=>useIt('bell',i))});
  (R.nodes||[]).forEach(([k,x,y,z],i)=>{if(life.nodes[i])add({x,y,z},3.2,`F: gather from the ${NODES[k].name}`,()=>useIt('node',i))});
  if(!l.length)for(const k of stationsNear())return {d:0,say:`F: use the ${STATIONS[k]}`,go:()=>openBag('Make')};return l.sort((a,b)=>a.d-b.d)[0]}
function talk(q){                                    // open, turn the page, or close
  if(q&&talking?.who!==q)talking={who:q,i:0,pages:q.talk.find(([need])=>!need||!meets(need,mine()))[1]};else if(q)talking.i++;if(!q||talking.i>=talking.pages.length)talking=null;
  $('talk').hidden=!talking;if(talking){$('talkName').textContent=talking.who.name;$('talkText').textContent=talking.pages[talking.i];$('talkMore').textContent=talking.i<talking.pages.length-1?'F: go on':'F: goodbye'}}
