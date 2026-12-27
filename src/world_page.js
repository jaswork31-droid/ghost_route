/* ---------- The shared world: the page's side ----------
   The server decides where everybody is. This part builds an island, shows who is near, and holds the World page of the menu */
const inWorld=()=>net?.mode==='world', HOME_KEY='ghost-route-home', party_={list:[],lead:0}, asks=[];      // asks: party invitations waiting for an answer
const stayHome=on=>{on_.home=on;try{on?sessionStorage.setItem(HOME_KEY,'1'):sessionStorage.removeItem(HOME_KEY)}catch{}};             // also remembered through a reload
let lastCity=null;                                   // the solo city to put back after a visit to the world
function loadIsland(id){
  if(!island)lastCity=[seed,level];island=id;seed=0;level='sky';openCourse(regionCourse(id));streets=[];hints=[];skyStars=[];
  chunks=[{type:'start',d0:-WIDE,L:WIDE*2,s:1,h:0,from:0,to:0,boxes,movers,plates,walkers,roads:[],open:[],drive:[],plans:{street:[],high:[],cut:[]}}];
  clearBodies();buildCity(11);populateTown(0);weather();if(phys){phys.free();phys=null;try{phys=startPhysics(Jolt)}catch{}}save.best=null;save.runs=[];arch.position.z=-FINISH;markPortals();newRun();
}
/* Portals and shrines: a turning veil of light in each gate, a lantern on each shrine */
const signs=new THREE.Group();scene.add(signs);
const veilM=c=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{t:edgeM.uniforms.t,c:{value:new THREE.Color(c)}},
  vertexShader:'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 q;uniform float t;uniform vec3 c;void main(){float r=length(q*vec2(1.,.95)),a=atan(q.y,q.x),w=.5+.5*sin(a*3.+r*9.-t*2.2),e=smoothstep(1.,.86,r);gl_FragColor=vec4(c*(.25+w*.55+smoothstep(.7,.96,r)*1.6)*e,1.);}`});
const VEIL={race:veilM('#ff7a3a'),region:veilM('#5fd8ff')}, veilG=new THREE.PlaneGeometry(5,5.2), shrineG=merge([new THREE.CylinderGeometry(.5,.62,.3,10).translate(0,.15,0),new THREE.CylinderGeometry(.16,.22,1.1,8).translate(0,.8,0)]), flameG=new THREE.OctahedronGeometry(.26,0).translate(0,1.65,0);
const stoneM=mat('#e6d3b8'), litM=new THREE.MeshBasicMaterial({color:new THREE.Color('#ffb14a').multiplyScalar(2.2)}), unlitM=mat('#8a7d74');
function markPortals(){
  for(const o of signs.children)o.tagged?.tag?.remove();signs.clear();if(!island)return;const R=ISLANDS[island];
  for(const q of R.portals){const o=new THREE.Mesh(veilG,VEIL[q.to==='race'?'race':'region']);o.position.set(q.x,q.y+2.7,q.z);o.rotation.y=q.yaw;o.layers.set(1);o.tagged={q};signs.add(o)}
  R.shrines.forEach(([x,y,z],i)=>{const o=new THREE.Group(),s=new THREE.Mesh(shrineG,stoneM),f=new THREE.Mesh(flameG,unlitM);s.castShadow=true;o.add(s,f);o.position.set(x+1.6,y,z);o.flame=f;o.shrine=i;signs.add(o)});
}
function drawSigns(now){
  for(const o of signs.children){if(o.tagged){const q=o.tagged.q;tag(o.tagged,q.name,q.x,q.y+5,q.z)}
    else{const on=cp===o.shrine||on_.link.me?.cp===o.shrine;o.flame.material=on?litM:unlitM;o.flame.rotation.y=now/900;o.flame.position.y=calm?0:sin(now/700)*.06}}
}
/* Going there and back */
function goHome(){say_('');if(!on_.you?.named){on_.tab='World';show('online');drawPage();return}stayHome(true);send_({k:'world'})}
function leaveIsland(then){                           // back to the title screen, with the solo city that was there before
  stayHome(false);if(net)leaveRace();if(!island){then?.();return}
  wipe('Ghost Route',()=>{const [s,l]=lastCity;island=null;signs.clear();loadCity(s,l);home();then?.()});
}
Object.assign(HEAR,{
  world(m){                                           // the server has kept a place for us on this island: build it, then say so
    on_.wait=on_.results=null;if(net)leaveRace();playing=false;on_.after=null;if(loading){on_.after=m;return}
    const go=()=>{loaded();send_({k:'here'})};
    if(island===m.region&&warm===chunks)return go();
    $('load').hidden=false;$('loadCity').textContent=ISLANDS[m.region]?.name||'';$('loadStep').textContent='Raising the islands';$('loadBar').value=0;
    setTimeout(()=>{if(!Object.hasOwn(ISLANDS,m.region))return location.reload();loadIsland(m.region);
      if(courseSum()!==m.sum){$('load').hidden=true;send_({k:'away'});stayHome(false);show('online');say_('This browser builds the island slightly differently from the server, so it cannot join. Try Chrome or Edge.');return}
      play(true,()=>on_.after?hear(on_.after):go());$('loadCity').textContent=ISLANDS[m.region].name},40)},
  home(m){                                            // we are in
    if(island!==m.region)return;beginRace(m);on_.arrived=performance.now();$('hud').classList.add('world');toast(ISLANDS[m.region].name,2200)},
  w:m=>{if(on_.link.on&&inWorld())on_.link.snap(m)},
  who(m){if(!inWorld())return;const was=on_.names.get(m.who.id);on_.names.set(m.who.id,m.who);if(was&&m.who.id!==on_.race.id)dropActor(m.who.id);drawPage()},
  portal(){if(!inWorld())return;onlinePause();on_.tab='Play';on_.portal=true;drawPage()},
  lost(){if(net)leaveRace();setTimeout(goHome,1500)},
  away(){}, bye(){on_.bye=true;toast('The server is restarting. You will be back in a moment.',6000);say_('The server is restarting. This page reconnects by itself.')},
  greeted(m){toast(`${m.name} waves at you`,2200);on_.waved=m.pid},
  named(m){on_.naming=false;if(m.ok){say_('');if(on_.wantIn){on_.wantIn=false;goHome()}}else say_(m.why)},
  party(m){const had=party_.list;Object.assign(party_,m);const n=m.list.length;if(n>had.length)toast(had.length?'Somebody joined your party':'You are in a party',1800);else if(!n&&had.length)toast('You are no longer in a party',1800);drawPage()},
  invited(m){const i=asks.findIndex(q=>q.pid===m.pid);if(i>=0)asks.splice(i,1);asks.push({...m,at:performance.now()});if(!inWorld()||!$('menu').hidden)toast(`${m.name} invites you to a party`,3000);drawPage()},
});
/* What F does right now: answer an invitation, or wave to whoever is closest in front of you */
const waiting_=()=>{while(asks.length&&performance.now()-asks[0].at>60e3)asks.shift();return asks[0]};
function nearest(){let best=null,d0=7;for(const [id,a] of on_.at||[]){const q=on_.names.get(id);if(!q||id===on_.race.id)continue;const d=hypot(a.x-p.x,a.y-p.y,a.z-p.z);if(d<d0){d0=d;best=q}}return best}
function interact(){
  if(!inWorld())return;const a=waiting_();if(a){asks.shift();send_({k:'accept',pid:a.pid});return}
  const q=nearest();if(q){send_({k:'greet',pid:q.pid});if(p.ground&&hypot(p.vx,p.vz)<1.5){emote='wave';emoteT=0}}
}
const TIPS=['WASD to run, Space to jump. Hold Space while you fall to glide.','Jump at a wall and keep pushing to climb it. Your grip lasts about 8 metres.','Touch a shrine and a fall brings you back there.','Walk into a gate of light to travel. The orange one leads to the Ghost Route races.'];
function hudWorld(now){
  drawSigns(now);if(now-(on_.drawn||0)<200)return;on_.drawn=now;const R=ISLANDS[on_.race.region],n=on_.names.size;
  $('sub').textContent=`${R.name}, ${n===1?'nobody else here yet':n+' players here'}`+(on_.wait?`. Looking for a race, ${on_.wait.since} s`:on_.room?'. In a race lobby: Esc to see it':'');
  const a=waiting_(),q=nearest(),say=a?`F: join ${a.name}'s party`:q?`F: wave to ${q.name}`:'';$('prompt').hidden=!say;$('prompt').textContent=say;
  const age=(now-on_.arrived)/1000,tip=TIPS[age/9|0];$('hint').hidden=!tip||!!say;if(tip)$('hint').textContent=tip;
  $('racers').replaceChildren(...party_.list.filter(q=>q.pid!==on_.you?.id).map(q=>el('li',{},el('span',{}),el('span',{},q.name),el('span',{},q.at===R.name?'here':q.at))));
}
/* The World page of the menu */
const PAGE_WORLD=()=>{
  const me_=on_.you,l=[],row=(...k)=>el('div',{className:'row'},...k),nameBox=btn=>{const i=el('input',{id:'onWho',maxLength:16,autocomplete:'off',value:me_.named?me_.name:''}),go=()=>{if(on_.naming)return;on_.naming=true;send_({k:'name',name:i.value})};i.onkeydown=e=>{if(e.key==='Enter')go()};return row(el('label',{htmlFor:'onWho'},'Name'),i,act_(btn,go,me_.named?'item':'go'))};
  if(!me_.named)return [el('h3',{},'Choose your name'),el('p',{},'Everyone in the world has a name of their own. 2 to 16 letters or digits. No email or password: this browser remembers who you are.'),nameBox('Take this name')];
  l.push(inWorld()?row(act_('Back to the island',backToRace,'go'),act_('Leave the world',()=>{send_({k:'away'});leaveIsland()})):row(act_(on_.home?'Back to the island':'Enter the world',goHome,'go')));
  for(const a of asks.filter(a=>performance.now()-a.at<60e3))l.push(row(el('span',{},`${a.name} invites you to a party.`),act_('Join party',()=>{asks.splice(asks.indexOf(a),1);send_({k:'accept',pid:a.pid});drawPage()})));
  const P=party_.list;if(P.length)l.push(el('h3',{},'Your party'),el('ol',{},...P.map(q=>el('li',{className:q.pid===me_.id?'mine':''},el('span',{className:'who'},q.name),el('span',{className:'small'},(q.pid===party_.lead?'leader, ':'')+q.at),
      q.code&&act_('Join their race',()=>{send_({k:'join',code:q.code});on_.tab='Play';drawPage()}),q.pid!==me_.id&&Object.values(ISLANDS).some(R=>R.name===q.at)&&act_('Go to them',()=>{stayHome(true);send_({k:'goto',pid:q.pid});if(inWorld())backToRace()}),party_.lead===me_.id&&q.pid!==me_.id&&act_('Remove',()=>send_({k:'kick',pid:q.pid}))))),row(act_('Leave party',()=>send_({k:'quit'}))));
  if(inWorld()){const here=[...on_.names.values()].filter(q=>q.pid!==me_.id),pals=new Set(on_.friends.map(f=>f.pid)),mates=new Set(P.map(q=>q.pid));
    l.push(el('h3',{},'On this island'),here.length?el('ol',{},...here.map(q=>el('li',{},el('span',{className:'who'},q.name),!mates.has(q.pid)&&act_('Invite to party',()=>send_({k:'invite',pid:q.pid})),pals.has(q.pid)?el('span',{className:'small'},'friend'):act_('Add friend',()=>send_({k:'friendly',pid:q.pid}))))):el('p',{},'Nobody else yet. Friends you add can join you here.'))}
  l.push(el('h3',{},'Your name'),nameBox('Change'),el('p',{className:'small'},'You can change it once every 7 days.'));
  return l};
