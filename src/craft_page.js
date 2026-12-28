/* ---------- Bag, making and building: the page's side ----------
   Draws the plants and rocks to gather, everything people have built, and the bag, and turns keys into requests. life.js decides what comes of them, here or on the server */
const ask=(what,o={})=>{if(!net)return;if(!net.solo)return send_({k:what,...o});const {life:L,q}=on_.link;L[what](q,what==='build'?o:o.id)};
const BUILT_KEY='maworld-built'+(AS&&':'+AS);        // singleplayer: what you have built, for each island
const soloBuilt=()=>{let o;try{o=JSON.parse(localStorage.getItem(BUILT_KEY))}catch{}const ok=q=>q&&Object.hasOwn(PIECES,q.kind)&&['id','x','y','z','r'].every(k=>Number.isInteger(q[k]))&&q.r>=0&&q.r<4;
  return Object.fromEntries(Object.keys(ISLANDS).map(id=>[id,Array.isArray(o?.[id])?o[id].filter(ok):[]]))};
const keepBuilt=f=>{const o=soloBuilt();f(o[net.region]);try{localStorage.setItem(BUILT_KEY,JSON.stringify(o));return true}catch{return false}};
/* What life.js asks for when it runs in the browser. The server's versions are in world.js and server.js */
/* Alone, the holes you have dug are kept for each land, as one row of numbers. shortcut: the last 8000 of a land, about 150 kB; move them to IndexedDB if somebody digs more */
const DUG_KEY=()=>'maworld-dug:'+land.seed+(AS&&':'+AS);let dug_=null,dugAt=0;
function soloDigs(){dug_=[];try{const l=JSON.parse(localStorage.getItem(DUG_KEY()));if(Array.isArray(l)&&l.every(Number.isInteger))for(let i=0;i+3<l.length;i+=4)dug_.push(l.slice(i,i+4))}catch{}return dug_.slice()}
const keepDigs=()=>{if(!dugAt||!dug_||!land)return;dugAt=0;if(dug_.length>8000)dug_.splice(0,dug_.length-8000);try{localStorage.setItem(DUG_KEY(),JSON.stringify(dug_.flat()))}catch{}};addEventListener('pagehide',keepDigs);
const SOLO_ENV={lag:1,may:()=>true,digs:soloDigs,dug(b){dug_.push(b);if(!dugAt)dugAt=setTimeout(keepDigs,1500)},count:(need,won)=>count(need,won),
  quest(q,id,what){const Q=QUESTS[id];if(what==='finish'&&!canPay(wardrobe.won.bag,Q.bring||{}))return false;const was=structuredClone(wardrobe.won);
    earn(w=>{if(what!=='finish')return w.quest[id]=(w.quest[id]||0)+1;w.done.push(id);w.embers+=Q.embers||0;for(const [k,n] of Object.entries(Q.bring||{}))if(!(w.bag[k]-=n))delete w.bag[k];for(const [k,n] of Object.entries(Q.gives||{}))w.bag[k]=min(STACK,(w.bag[k]||0)+n)});questNews(was,wardrobe.won);return true},
  trade(q,cost,gives,made){const w=wardrobe.won;if(!canPay(w.bag,cost)||made&&w.made.includes(made))return false;earn(w=>{for(const [k,n] of Object.entries(cost))if(!(w.bag[k]-=n))delete w.bag[k];for(const [k,n] of Object.entries(gives))w.bag[k]=min(STACK,(w.bag[k]||0)+n);if(made)w.made.push(made)});return true},
  keep(q,o,cost){if(!canPay(wardrobe.won.bag,cost))return null;const p={...o,id:net.pieces.reduce((m,k)=>max(m,k.id),0)+1,by:0};return keepBuilt(l=>l.push(p))&&this.trade(q,cost,{})?p:null},
  drop(q,o){if(keepBuilt(l=>l.splice(l.findIndex(k=>k.id===o.id),1)))this.trade(q,{},PIECES[o.kind].cost)}};
const listOf=cost=>Object.entries(cost).map(([k,n])=>`${n} ${ITEMS[k].name.toLowerCase()}`).join(', ');
Object.assign(HEAR,{
  node(m){if(!life)return;life.nodes[m.i]=m.up;const [,x,y,z]=nodeAt_(m.i);if(hypot(x-p.x,z-p.z)<90)puff(x,y+1,z,m.up?10:22,m.up?ICE:DUST,3,3,.5)},
  got(m){sound('ember',1,.8);toast(Object.entries(m.got).map(([k,n])=>`+${n} ${ITEMS[k].name}`).join('  '),1100)},
  crafted(m){const C=CRAFTS.find(c=>c.id===m.id);sound('chest');bagNote(C.made?`${C.name.replace(/ \(.*/,'')} is yours. ${WEAPONS[C.made]?`Hold ${K('wheel')} to take it in hand.`:/\(tool/.test(C.name)?'It takes the place of the old one in your wheel.':'Put it on in the wardrobe.'}`:`Made ${C.item[1]} ${ITEMS[C.item[0]].name.toLowerCase()}.`);fillBag()},
  nodig(m){if(performance.now()-(toast.dug||0)>1500){toast.dug=performance.now();toast(m.why,1500)}},
  nocraft(m){bagNote(m.why+'.')},
  built(m){if(!net?.pieces||net.pieces.some(q=>q.id===m.p.id)){if(!net?.solo)return}else pieceAt(m.p,m.from);const q=m.p;puff(q.x/2,q.y/4+.6,q.z/2,18,DUST,4,2,.4);if(q.by===(on_.you?.id||0)||net.solo)sound('land',.5)},
  unbuilt(m){if(!net?.pieces)return;const q=net.pieces.find(q=>q.id===m.id);if(q)pieceGone(m.id,m.to);if(net.solo||q&&hypot(q.x/2-p.x,q.z/2-p.z)<9)sound('land',.5)},
  nobuild(m){toast(m.why,1500)},
  myhome(m){on_.myhome=m;if(!$('bag').hidden)fillBag();if(!$('online').hidden)drawPage()},
  claimed(){toast('This island is yours. G builds, I opens your bag',4500)},
});
/* Pieces, stations, plants and rocks. All of one kind share one mesh, however many there are */
const glowV=new THREE.MeshBasicMaterial({vertexColors:true}), ghostM=c=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.5,depthWrite:false});
const wedge=(w,h,d,side)=>{const g=new THREE.BufferGeometry(),X=w/2,Z=d/2,v=[[-X,0,-Z],[X,0,-Z],[X,0,Z],[-X,0,Z],...(side?[[X,h,-Z],[X,h,Z]]:[[-X,h,-Z],[X,h,-Z]])],f=side?[[0,1,2],[0,2,3],[1,4,5],[1,5,2],[0,4,1],[3,2,5],[0,3,5],[0,5,4]]:[[0,1,2],[0,2,3],[0,4,5],[0,5,1],[0,3,4],[1,5,2],[4,3,2],[4,2,5]];
  // each face is turned outwards, away from a point inside
  const p=[],inside=side?[X*.4,h*.3,0]:[0,h*.3,-Z*.4];for(const [a,b,c] of f){const [A,B,C]=[v[a],v[b],v[c]],n=new THREE.Vector3(B[0]-A[0],B[1]-A[1],B[2]-A[2]).cross(new THREE.Vector3(C[0]-A[0],C[1]-A[1],C[2]-A[2])),o=n.x*(A[0]-inside[0])+n.y*(A[1]-inside[1])+n.z*(A[2]-inside[2]);p.push(...A,...(o>0?[...B,...C]:[...C,...B]))}
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(p.length/3*2),2));g.computeVertexNormals();return g};
const partG=([x,y,z,w,h,d,,s])=>(s==='ball'||s==='orb'?new THREE.IcosahedronGeometry(.5,1).scale(w,h,d).translate(0,h/2,0):s==='cone'||s==='glowcone'?new THREE.ConeGeometry(w/2,h,6).translate(0,h/2,0):s==='wedge'||s==='side'?wedge(w,h,d,s==='side'):new THREE.BoxGeometry(w,h,d).translate(0,h/2,0)).translate(x,y,z);
const shown=q=>q[7]!=='hide', lit_=q=>['glow','orb','glowcone'].includes(q[7]), PIECEG={};
function pieceG(kind){return PIECEG[kind]??=(()=>{const l=PIECES[kind].parts.filter(shown),of=f=>{const k=l.filter(f);return k.length?mergeC(k.map(q=>[partG(q),q[6]])):null};return [of(q=>!lit_(q)),of(lit_)]})()}
const NODE_LOOK={
  tree:[[cone(.16,.1,1.1,0,0,0,6),'#8a5a38'],[cone(.95,.1,1.4,0,.8,0,7),'#5fa04a'],[cone(.7,.05,1.2,0,1.7,0,7),'#7cc24e']], rock:[[ball(.7,0,.38,0,.75),'#b9b1a6'],[ball(.42,.62,.24,.2,.8),'#a59c90'],[ball(.3,-.5,.18,.4,.8),'#cbc4b8']],
  bush:[[ball(.55,0,.42,0,.8),'#6fb04a'],[ball(.4,.42,.32,.1,.8),'#7cc24e'],...[[.2,.75,-.3],[-.3,.6,-.32],[.5,.5,-.25],[-.1,.86,.1]].map(q=>[ball(.09,...q),'#e2452b'])], ore:[[ball(.72,0,.4,0,.8),'#8a8078'],...[[.3,.75,-.35],[-.4,.55,-.4],[.55,.35,-.3],[-.1,.95,.1]].map(q=>[new THREE.OctahedronGeometry(.2).translate(...q),'#b7d0dc'])],
  geode:[[ball(.5,0,.12,0,.5),'#a59c90'],...[[0,1.3,0,0],[.3,.9,.1,-.35],[-.32,.8,-.1,.4],[.05,.7,-.35,0]].map(([x,h,z,t])=>[new THREE.CylinderGeometry(0,.17,h,5).translate(0,h/2,0).rotateZ(t).translate(x*.6,.1,z),'#6fd8f0'])],
  flower:[[cone(.05,.04,.8,0,0,0,5),'#5fa04a'],[shift_(tip(starG(.36),-.5,0),0,.95,0),'#ffd36b'],[ball(.12,0,.97,-.06),'#e2452b']]}, NODEG={};
const builtG=new THREE.Group();scene.add(builtG);let builtFor='', laying=null;
const PUT=new THREE.Matrix4(), stackOf=(g,m,l)=>{const o=new THREE.InstancedMesh(g,m,l.length);l.forEach((q,i)=>o.setMatrixAt(i,PUT.makeRotationY(q.r*Math.PI/2).setPosition(q.x/2,q.y/4,q.z/2)));o.castShadow=m===wildM;o.receiveShadow=m===wildM;o.frustumCulled=false;builtG.add(o)};
function drawBuilt(now){                             // called every frame; does nothing unless something was built or taken away
  const R=island&&ISLANDS[island],l=net?.region?net.pieces.filter(q=>net.built.every(b=>b.built!==q.id||b.from<=net.T)):[],is=(island||'')+':'+l.map(q=>q.id).join();
  if(is!==builtFor){builtFor=is;for(const o of builtG.children)o.dispose();builtG.clear();const by={};for(const [k,x,y,z,r=0] of R?.stations||[])(by[k]??=[]).push({x:x*2,y:y*4,z:z*2,r});for(const q of l)(by[q.kind]??=[]).push(q);
    for(const [k,l] of Object.entries(by)){const [a,b]=pieceG(k);if(a)stackOf(a,wildM,l);if(b)stackOf(b,glowV,l)}}
  if(net&&life)for(const o of things.children)if(o.node!==undefined){const up=+nodeUp(o.node),hit=max(0,1-(now-(o.hitAt||-1e9))/220);o.k=(o.k??up)+(up-(o.k??up))*.12;o.visible=o.k>.02;o.scale.set(o.k*(1+hit*.12),o.k*(1-hit*.18),o.k*(1+hit*.12))}
}
/* Building. G starts and ends it. A see-through piece shows where the next one goes, green when it may */
const okM=ghostM('#5fe08a'), badM=ghostM('#ff5a43'), preview=new THREE.Mesh(new THREE.BufferGeometry(),okM);preview.visible=false;preview.renderOrder=4;scene.add(preview);
const byKind=KINDS_OF.map((_,i)=>Object.keys(PIECES).filter(k=>PIECES[k].kind===i));
function building(on){
  if(on&&!ISLANDS[net.region].plot)return toast(net.solo?'You can build on your island and in The Commons':'You can build on your own island, and in The Commons',2200);
  if(on&&net.region==='home'&&on_.race.host&&on_.race.host.pid!==on_.you?.id&&!on_.race.help)toast('Friends trusted by the owner can build here',2000);
  laying=on?laying||{kind:'woodfloor',r:0,lift:0}:null;$('build').hidden=!on;preview.visible=false;if(on)buildBar()}
function buildBar(){
  const P=PIECES[laying.kind],bag=mine().bag;$('kinds').replaceChildren(...KINDS_OF.map((k,i)=>el('span',{className:i===P.kind?'on':''},`${i+1} ${k}`)));
  $('piece').replaceChildren(el('b',{},P.name),el('span',{className:canPay(bag,P.cost)?'':'short'},Object.entries(P.cost).map(([k,n])=>`${ITEMS[k].name} ${bag[k]||0}/${n}`).join(', ')))}
function buildKey(e){                                // true when the key was one for building
  const n='123456789'.indexOf(e.code.replace('Digit',''));if(e.code.startsWith('Digit')&&n>=0){const l=byKind[n],i=l.indexOf(laying.kind);laying.kind=l[(i+1)%l.length];laying.lift=0;buildBar();return true}
  const a=whose('lay',codeOf(e));if(!a)return false;if(a==='raise'||a==='lower'||!e.repeat)DEEDS[a](e);return true}
function aimed(){                                    // what the crosshair points at, up to 14 m from you
  const d=cam.getWorldDirection(new THREE.Vector3()),o=cam.position;let best=null,far=14+hypot(o.x-p.x,o.y-p.y-1,o.z-p.z);
  for(const b of [...boxes,...awnings]){let t0=0,t1=far,ax=1,s=0,out=false;for(const [k,A,B] of [['x',b.x0,b.x1],['y',b.y0,b.y1],['z',b.z0,b.z1]]){if(abs(d[k])<1e-6){if(o[k]<A||o[k]>B){out=true;break}continue}let a=(A-o[k])/d[k],c=(B-o[k])/d[k],e=-1;if(a>c){[a,c]=[c,a];e=1}if(a>t0){t0=a;ax=k;s=e}t1=min(t1,c);if(t0>t1){out=true;break}}
    if(!out&&t0>0&&t0<far){far=t0;best={b,ax,s}}}
  return best&&{...best,x:o.x+d.x*far,y:o.y+d.y*far,z:o.z+d.z*far}}
function drawBuild(){
  if(!laying)return;if(!inWorld()||!ISLANDS[net.region].plot)return building(false);if(!playing){preview.visible=false;return}
  const P=PIECES[laying.kind],a=aimed(),step=P.step||4,f=[-sin(yaw)*cos(pitch),-cos(yaw)*cos(pitch)];let x=a?a.x:p.x+f[0]*6,z=a?a.z:p.z+f[1]*6,y=a?a.y:p.y-.25;if(a&&a.ax!=='y'){x+=a.ax==='x'?a.s*.3:0;z+=a.ax==='z'?a.s*.3:0;if(!P.step)y=a.b.y0}
  const at=v=>Math.round(v*2/step)*step,q={kind:laying.kind,x:at(x),y:Math.round(y*4-.01)+laying.lift,z:at(z),r:laying.r},why=wrongPlace(q)||(boxesOf(q).some(b=>overlap(b,p.x,p.y,p.z,p.h))?'You are standing there':null)||(canPay(mine().bag,P.cost)?null:'You do not have what it takes');
  laying.at=q;laying.why=why;laying.on=a?.b.built&&net.pieces.find(o=>o.id===a.b.built)||null;if(laying.shown!==laying.kind){laying.shown=laying.kind;const l=P.parts.filter(shown).map(partG);preview.geometry=merge(l)}
  preview.visible=true;preview.material=why?badM:okM;preview.position.set(q.x/2,q.y/4,q.z/2);preview.rotation.y=q.r*Math.PI/2;preview.scale.setScalar(1.004);
  const o=laying.on,by=o&&!net.solo?o.by===on_.you?.id?', yours':`, by ${on_.names.size&&[...on_.names.values()].find(k=>k.pid===o.by)?.name||on_.race.names?.[o.by]||'somebody'}`:'';$('buildSay').textContent=o?`${K('take')} takes away the ${PIECES[o.kind].name.toLowerCase()}${by}. ${why||''}`:why||K('place')+' puts it here'}
const place_=()=>{if(!laying?.at)return;if(laying.why)return toast(laying.why,1300);ask('build',laying.at)}, takeAway=()=>{if(laying?.on)ask('unbuild',{id:laying.on.id});else toast('Point at something that was built',1300)};
/* The bag: a page of the menu */
let bagTab='Things';const bagNote=t=>$('bagNote').textContent=t;
function openBag(tab='Things'){if(!inWorld())return;building(false);pause();bagTab=tab;bagNote('');show('bag');fillBag()}
const bagRow=(name,small,...more)=>el('li',{},el('span',{className:'who'},name),small&&el('span',{className:'small'},small),...more);
const BAG={
  Things(){const bag=mine().bag,kinds=[...new Set(Object.values(ITEMS).map(o=>o.kind))];return kinds.flatMap(k=>[el('h3',{},k),el('ol',{},...Object.entries(ITEMS).filter(([,o])=>o.kind===k).map(([id,o])=>{const i=el('i',{className:'dot'});i.style.background=o.color;
    return el('li',{className:bag[id]?'':'none'},i,el('span',{className:'who'},o.name),el('span',{className:'small'},o.text||(o.from?'From '+o.from:'Made at the '+STATIONS[CRAFTS.find(c=>c.item?.[0]===id).at])),o.heal&&act_(`Have one${id===healer()?` (${K('tonic')})`:''}`,()=>ask('eat',{id})),el('span',{className:'num'},String(bag[id]||0)))}))])},
  Make(){const w=mine(),near=net?.solo||life?stationsNear():new Set();return Object.entries(STATIONS).flatMap(([at,name])=>[el('h3',{},`At the ${name}`),!near.has(at)&&el('p',{className:'small'},`You are not at a ${name}. ${ISLANDS.commons.name} has one, ${at==='bench'?'First Light has one too, ':''}and you can build your own.`),el('ol',{},...CRAFTS.filter(c=>c.at===at).map(c=>{const got=c.made&&w.made.includes(c.made),b=act_(got?'Yours':'Make',()=>ask('craft',{id:c.id}),'item');b.disabled=got||!near.has(at)||!canPay(w.bag,c.cost);
    return bagRow(c.name+(c.item?.[1]>1?` x ${c.item[1]}`:''),Object.entries(c.cost).map(([k,n])=>`${ITEMS[k].name} ${w.bag[k]||0}/${n}`).join(', '),b)}))]).filter(Boolean)},
  Home(){const row=(...k)=>el('div',{className:'row items'},...k),here=net?.region,go=(id,f)=>{const b=act_(id==='home'?(here==='home'&&(net.solo||on_.race.host?.pid===on_.you?.id)?'You are on your island':'Go to your island'):here==='commons'?'You are in The Commons':'Go to The Commons',f);b.disabled=/^You are/.test(b.textContent);return b};
    if(net?.solo)return [el('p',{},'A small island of your own, and common ground to build on. In singleplayer both are kept in this browser.'),row(go('home',()=>enterSolo('home')),go('commons',()=>enterSolo('commons')))];
    const h=on_.myhome||{visit:1,build:0},set_=o=>send_({k:'homeset',...{visit:h.visit,build:h.build,...o}}),pick=(t,on,o)=>{const b=act_(t,()=>set_(o));b.setAttribute('aria-pressed',on);return b};
    return [el('p',{},'Everybody has a small island of their own. The gate at First Light leads there, and so does this button.'),row(go('home',()=>send_({k:'visit'}))),el('h3',{},'Who may visit your island'),row(pick('Nobody',h.visit===0,{visit:0}),pick('Friends',h.visit===1,{visit:1}),pick('Everybody',h.visit===2,{visit:2})),
      el('h3',{},'Do you let friends build with you?'),row(pick('No',!h.build,{build:0}),pick('Yes',!!h.build,{build:1})),el('p',{className:'small'},'Friends who build with you can add pieces to your island and take their own away, and they can take away what you built in The Commons. Only you can take anything off your island.')]},
};
const stationsNear=()=>{const R=ISLANDS[net.region],l=[...(R.stations||[]).map(([k,x,y,z])=>[k,x,y,z]),...net.pieces.filter(q=>PIECES[q.kind].station).map(q=>[PIECES[q.kind].station,q.x/2,q.y/4,q.z/2])];return new Set(l.filter(([,x,y,z])=>hypot(x-p.x,y-p.y,z-p.z)<4.3).map(q=>q[0]))};
function fillBag(){if(!inWorld()||$('bag').hidden)return;const keep=[...$('bag').querySelectorAll('button')].indexOf(document.activeElement);
  $('bagTabs').replaceChildren(...Object.keys(BAG).map(t=>{const b=act_(t,()=>{bagTab=t;bagNote('');fillBag()});b.setAttribute('aria-pressed',t===bagTab);return b}));$('bagBody').replaceChildren(...BAG[bagTab]());if(keep>=0)$('bag').querySelectorAll('button')[keep]?.focus({preventScroll:true})}
$('bagBack').onclick=()=>backToRace();
