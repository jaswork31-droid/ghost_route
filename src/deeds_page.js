/* ---------- Quests, fishing and bosses: the page's side ----------
   What somebody has to say about a quest, the list of quests in the bag, the line in the water and the health of a boss. quests.js and life.js decide what comes of it */
const questsOf=q=>Object.keys(QUESTS).filter(id=>QUESTS[id].at===net.region&&QUESTS[id].who===q.name).map(id=>({id,...questOf(id,mine(),count)})).filter(o=>!['shut','done'].includes(o.s));
const questMark=q=>{const l=questsOf(q);return l.some(o=>o.s==='ready')?' ✓':l.some(o=>o.s==='new')?' !':''}, healer=()=>Object.keys(ITEMS).find(k=>ITEMS[k].heal&&mine().bag[k]);
const stepsOf=({n,of})=>of>1?` (${n} of ${of})`:'';
/* What a person says: about a quest that is done or new, otherwise what they always say. quest: what the last page agrees to */
function sayOf(q){
  const l=questsOf(q),o=l.find(o=>o.s==='ready')||l.find(o=>o.s==='new'),pages=q.talk.find(([need])=>!need||!meets(need,mine()))[1];
  if(o)return {quest:o.id,ready:o.s==='ready',pages:QUESTS[o.id][o.s==='ready'?'thanks':'ask']};return {pages:l.length?[`${QUESTS[l[0].id].say}${stepsOf(l[0])}. Come back when it is done.`,...pages]:pages}}
/* Something you did counted for a quest, or finished what it asks */
function questNews(was,now){for(const id in now.quest){if(!was.quest[id]||now.done.includes(id))continue;const a=questOf(id,was,count),b=questOf(id,now,count);if(b.n>a.n)toast(b.s==='ready'?`${QUESTS[id].name}: done. Go back to ${QUESTS[id].who}`:`${QUESTS[id].name}${stepsOf(b)}`,b.s==='ready'?3000:1400)}}
BAG.Quests=()=>{
  const l=Object.keys(QUESTS).map(id=>({id,Q:QUESTS[id],...questOf(id,mine(),count)})),of=s=>l.filter(o=>s.includes(o.s)),gets=Q=>[Q.embers&&`${Q.embers} embers`,Q.gives&&listOf(Q.gives),...Object.values(WEAPONS).filter(W=>W.need.split('|').includes('done:'+Q.id)).map(W=>W.name)].filter(Boolean).join(', ');
  const list=l=>el('ol',{},...l.map(({id,Q,...o})=>bagRow(Q.name,`${Q.say}${stepsOf(o)}. For ${Q.who} in ${ISLANDS[Q.at].name}: ${gets({...Q,id})}`,o.s==='ready'&&el('b',{},'Go back')))),on=of(['on','ready']),done=of(['done']);
  return [el('h3',{},'What you have taken on'),on.length?list(on):el('p',{},'Nothing yet. Whoever has something to ask has a ! beside their name.'),...(done.length?[el('h3',{},`Done, ${done.length} of ${l.length}`),el('ol',{},...done.map(({Q})=>bagRow(Q.name,Q.who)))]:[])]};
/* The line, for everybody close by. shortcut: somebody who arrives while a line is out does not see it; put it in the snapshot if that matters */
const casts=new Map(), rodM=mat('#8a5a38'), rodG=new THREE.CylinderGeometry(.012,.03,1.7,5).translate(0,.85,0).rotateX(-.75).translate(.3,1,-.3), floatM=mat('#e2452b'), floatG=new THREE.SphereGeometry(.13,10,8), threadM=new THREE.LineBasicMaterial({color:'#fff3d9',transparent:true,opacity:.8});let biting=0;
Object.assign(HEAR,{
  line(m){if(!life)return;if(!m.at){casts.delete(m.by);if(m.by===on_.race.id)biting=0;return}casts.set(m.by,{at:m.at,t0:performance.now()});if(m.by===on_.race.id){biting=0;sound('land',.4)}},
  bite(){if(!life)return;biting=performance.now();sound('smack',.7);toast(`A bite! ${K('use')}`,1100)},
  reel(m){if(m.got){sound('ember',1,.8);toast(`Caught: ${ITEMS[m.got].name}`,1800)}else if(m.early)toast('Nothing on it yet. Wait for the float to go under',1800);else if(m.lost)toast('It got away',1300);else if(m.full)toast(`Your bag is full of ${ITEMS[m.full].name.toLowerCase()}`,1500)},
  quest(m){const Q=QUESTS[m.id];sound('finish');toast(m.done?`${Q.name}: finished${Q.embers?`. ${Q.embers} embers`:''}`:`New quest: ${Q.say}`,3200)},
});
function drawLines(now){
  for(const [id,l] of casts){
    const me_=id===on_.race.id,a=me_?p:on_.at?.get(id);let o=wild.children.find(o=>o.line===id);if(!a){casts.delete(id);continue}
    if(!o){o=new THREE.Group();o.line=id;o.rod=new THREE.Mesh(rodG,rodM);o.float=new THREE.Mesh(floatG,floatM);o.string=new THREE.Line(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(27),3)),threadM);o.string.frustumCulled=false;o.add(o.rod,o.float,o.string);wild.add(o)}
    const f=min(1,(now-l.t0)/500),dip=me_&&biting?-.22+sin(now/45)*.08*(calm?0:1):calm?0:sin(now/500)*.03;o.rod.position.set(a.x,a.y,a.z);o.rod.rotation.y=a.yaw;o.rod.visible=!(me_?ARMS[p.arm]==='rod':ARMS[a.hand&15]==='rod');
    const c=cos(a.yaw),s=sin(a.yaw),X=.3,Z=-.3-1.16,G=me_&&ARMS[p.arm]==='rod'&&me.gear?.tip,x0=G?G[0]:a.x+X*c+Z*s,z0=G?G[2]:a.z-X*s+Z*c,y0=G?G[1]:a.y+2.24,x=x0+(l.at[0]-x0)*f,z=z0+(l.at[2]-z0)*f,y=y0+(l.at[1]+dip-y0)*f+sin(f*3.14)*1.2;o.float.position.set(x,y,z);
    const q=o.string.geometry.attributes.position;for(let i=0;i<9;i++){const k=i/8;q.setXYZ(i,x0+(x-x0)*k,y0+(y+.1-y0)*k-sin(k*3.14)*.35,z0+(z-z0)*k)}q.needsUpdate=true}
  for(const o of [...wild.children])if(o.line!==undefined&&!casts.has(o.line)){o.string.geometry.dispose();wild.remove(o)}}
function drawBoss(){                                 // the closest one that is awake
  let best=null,d0=65;for(const [id,a] of on_.at||[])if(typeof id==='string'){const F=FOES[typeOf(id)],st=a.pose&7;if(F.boss&&st!==IDLE_&&st!==GONE&&hypot(a.x-p.x,a.z-p.z)<d0){d0=hypot(a.x-p.x,a.z-p.z);best=[F,max(0,a.act)]}}
  const e=$('boss');e.hidden=!best;if(best){e.firstChild.textContent=best[0].name;e.lastChild.firstChild.style.width=best[1]/best[0].hp*100+'%';e.setAttribute('aria-label',`${best[0].name}: ${best[1]} of ${best[0].hp}`)}}
