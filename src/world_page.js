/* ---------- The shared world: the page's side ----------
   The server decides where everybody is. This part builds an island, shows who is near, and holds the World page of the menu */
const inWorld=()=>net?.mode==='world', HOME_KEY='ghost-route-home', party_={list:[],lead:0}, asks=[];      // asks: party invitations waiting for an answer
const stayHome=on=>{on_.home=on;try{on?sessionStorage.setItem(HOME_KEY,'1'):sessionStorage.removeItem(HOME_KEY)}catch{}};             // also remembered through a reload
let lastCity=null;                                   // the solo city to put back after a visit to the world
function loadIsland(id,seed_){                        // seed_: which endless land
  if(!island)lastCity=[seed,level];island=id;seed=0;level='sky';openCourse(regionCourse(id,seed_));streets=[];hints=[];skyStars=[];
  chunks=[{type:'start',d0:land?-8:-WIDE,L:WIDE*2,s:1,h:0,from:0,to:0,boxes,movers,plates,walkers,roads:[],open:[],drive:[],plans:{street:[],high:[],cut:[]}}];
  clearBodies();buildCity(11);populateTown(0);weather();if(phys){phys.free();phys=null;try{phys=startPhysics(Jolt)}catch{}}save.best=null;save.runs=[];arch.position.z=-FINISH;markPortals();markThings();newRun();
}
function toIsland(id,go,wrong,seed_){                      // build it unless it is still standing, then go. wrong() may call it off once it is built
  if(island===id&&warm===chunks&&(!land||land.seed===(seed_??ISLANDS[id].land)))return go();
  $('load').hidden=false;$('loadName').textContent='Maworld';$('loadCity').textContent=ISLANDS[id].name;$('loadStep').textContent='Raising the islands';$('loadBar').value=0;
  setTimeout(()=>{loadIsland(id,seed_);if(!wrong?.())play(true,go)},40)}
/* Portals and shrines: a turning veil of light in each gate, a lantern on each shrine */
const signs=new THREE.Group();scene.add(signs);
const logsG=merge([0,1,2].map(i=>new THREE.CylinderGeometry(.13,.15,1.3,7).rotateZ(1.25).rotateY(i*2.1).translate(0,.2,0)));
const veilM=c=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{t:edgeM.uniforms.t,c:{value:new THREE.Color(c)}},
  vertexShader:'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 q;uniform float t;uniform vec3 c;void main(){float r=length(q*vec2(1.,.95)),a=atan(q.y,q.x),w=.5+.5*sin(a*3.+r*9.-t*2.2),e=smoothstep(1.,.86,r);gl_FragColor=vec4(c*(.25+w*.55+smoothstep(.7,.96,r)*1.6)*e,1.);}`});
const VEIL={race:veilM('#ff7a3a'),region:veilM('#5fd8ff')}, veilG=new THREE.PlaneGeometry(5,5.2), shrineG=merge([new THREE.CylinderGeometry(.5,.62,.3,10).translate(0,.15,0),new THREE.CylinderGeometry(.16,.22,1.1,8).translate(0,.8,0)]), flameG=new THREE.OctahedronGeometry(.26,0).translate(0,1.65,0);
const stoneM=mat('#e6d3b8'), litM=new THREE.MeshBasicMaterial({color:new THREE.Color('#ffb14a').multiplyScalar(2.2)}), unlitM=mat('#8a7d74');
function markPortals(){
  for(const o of signs.children)o.tagged?.tag?.remove();signs.clear();if(!island)return;const R=ISLANDS[island];
  for(const q of R.portals){const o=new THREE.Mesh(veilG,VEIL[q.to==='race'?'race':'region']);o.position.set(q.x,q.y+2.7,q.z);o.rotation.y=q.yaw;o.layers.set(1);o.tagged={q};signs.add(o)}
  if(R.hearth){const o=new THREE.Group(),l=new THREE.Mesh(logsG,mat('#6b4529'));l.castShadow=true;o.add(l);o.fire=[[0,.45,0,2.1],[.2,.32,.1,1.4],[-.18,.3,-.12,1.3]].map(([x,y,z,s])=>{const f=new THREE.Mesh(blazeG,blazeM);f.position.set(x,y,z);f.scale.setScalar(f.s=s*.27);o.add(f);return f});o.position.set(...R.hearth);signs.add(o)}
  R.shrines.forEach(([x,y,z],i)=>{const o=new THREE.Group(),s=new THREE.Mesh(shrineG,stoneM),f=new THREE.Mesh(flameG,unlitM);s.castShadow=true;o.add(s,f);o.position.set(x+1.6,y,z);o.flame=f;o.shrine=i;signs.add(o)});
}
function drawSigns(now){
  for(const o of signs.children){if(o.tagged){const q=o.tagged.q;tag(o.tagged,q.name,q.x,q.y+5,q.z)}
    else if(o.fire){const h=o.position;if(!calm){o.fire.forEach((f,i)=>f.scale.set(f.s,f.s*(1+sin(now/90+i*2)*.14),f.s));if(Math.random()<.08&&hypot(h.x-p.x,h.z-p.z)<50)puff(h.x,h.y+1,h.z,1,SPARK,.6,2.2,.8)}}
    else{const on=cp===o.shrine||on_.link?.me?.cp===o.shrine;o.flame.material=on?litM:unlitM;o.flame.rotation.y=now/900;o.flame.position.y=calm?0:sin(now/700)*.06}}
}
/* Going there and back */
function goHome(){say_('');if(!on_.you?.named){on_.tab='World';show('online');drawPage();return}stayHome(true);send_({k:'world'})}
function leaveIsland(then,name=then?'Ghost Route':'Maworld'){                          // back to the title screen, with the solo city that was there before
  stayHome(false);if(net)leaveRace();on_.solo=false;if(!island){then?.();return}
  wipe(name,()=>{const [s,l]=lastCity;island=null;markPortals();markThings();loadCity(s,l);home();then?.()});
}
Object.assign(HEAR,{
  world(m){                                           // the server has kept a place for us on this island: build it, then say so
    if(on_.solo)return send_({k:'away'});on_.wait=on_.results=null;offline();playing=false;on_.after=null;if(loading){on_.after=m;return}
    const go=()=>{loaded();send_({k:'here'})};
    if(!Object.hasOwn(ISLANDS,m.region))return location.reload();
    toIsland(m.region,()=>on_.after?hear(on_.after):go(),()=>{if(courseSum()===m.sum)return false;$('load').hidden=true;send_({k:'away'});stayHome(false);show('online');say_('This browser builds the island slightly differently from the server, so it cannot join. Try Chrome or Edge.');return true})},
  home(m){                                            // we are in
    if(island!==m.region||on_.solo||loading||!on_.link)return;arrive(m)},
  w:m=>{if(on_.wire.on&&inWorld())on_.wire.snap(m)},
  who(m){if(!inWorld())return;const was=on_.names.get(m.who.id);on_.names.set(m.who.id,m.who);if(was&&m.who.id!==on_.race.id)dropActor(m.who.id);drawPage()},
  portal(){if(!inWorld())return;onlinePause();on_.tab='Play';on_.portal=true;drawPage()},
  partyrace(m){on_.results=null;sound('land',.5);toast(m.by===on_.you?.id?`The party races in ${m.secs} seconds`:`${m.name} takes the party to ${courseName(m.course)} in ${m.secs} seconds. Esc, then Leave, to stay behind`,m.secs*1000)},
  lost(){if(on_.solo)return;offline();setTimeout(goHome,1500)},
  away(){}, bye(){on_.bye=true;toast('The server is restarting. You will be back in a moment.',6000);say_('The server is restarting. This page reconnects by itself.')},
  greeted(m){toast(`${m.name} waves at you`,2200);on_.waved=m.pid},
  named(m){on_.naming=false;say_(m.ok?'':m.why)},
  party(m){const had=party_.list;Object.assign(party_,m);const n=m.list.length;if(n>had.length)toast(had.length?'Somebody joined your party':'You are in a party',1800);else if(!n&&had.length)toast('You are no longer in a party',1800);drawPage()},
  invited(m){const i=asks.findIndex(q=>q.pid===m.pid);if(i>=0)asks.splice(i,1);asks.push({...m,at:performance.now()});if(!inWorld()||!$('menu').hidden)toast(`${m.name} invites you to a party`,3000);drawPage()},
});
/* What the server keeps for you: outfits, settings and everything you have earned */
function saveSoon(){if(!ONLINE)return;clearTimeout(on_.saveT);on_.saveT=setTimeout(sendSaves,600)}
const sendSaves=()=>{if(proven){const {at,fits}=netCloset();send_({k:'save',n:wardrobe.dirty,at,fits,prefs:set})}}, sky_=w=>Object.values(w.sky).join();
Object.assign(HEAR,{
  won(m){const was=proven;proven=m.won;if(laying)buildBar();fillBag();if(!was)return;announce(allOpen(was),allOpen(proven));if(sky_(was)!==sky_(proven)&&net){fx('star');puff(p.x,p.y+1,p.z,26,STYLES.stars[2],5,3,.7)}if(inWorld()&&!net.solo){lit(was,proven);questNews(was,proven)}},
  kept(m){if(m.n===wardrobe.dirty){wardrobe.dirty=0;writeWardrobe()}},
  saves({saves:s}){                                   // changes made here that never arrived go first; otherwise the server's copy counts
    const now=()=>{onlyOwned();writeWardrobe();if(!stage.trying)redress();if(stage.on)fill()};if(!s||wardrobe.dirty){wardrobe.dirty||=1;now();return sendSaves()}
    Object.assign(netCloset(),{at:s.at,fits:s.fits.map(f=>({name:f.name,wear:lookFrom(f.wear)}))});now();
    let mine;try{mine=localStorage.getItem('ghost-route-settings')}catch{}if(!mine){for(const [k,,a,b] of SLIDERS)if(Number.isFinite(s.prefs[k])){set[k]=clamp(s.prefs[k],a,b);const e=$('s_'+k);e.value=set[k];$('o_'+k).textContent=e.value+SLIDERS.find(q=>q[0]===k)[5]}if([0,1,2].includes(s.prefs.magic))$('magic').value=set.magic=s.prefs.magic;if([0,1].includes(s.prefs.tips)){set.tips=s.prefs.tips;showTips()}setVolumes()}},
  blocked(m){on_.blocked=m.list;drawPage()},
  befriended:m=>toast(m.both?`You and ${m.name} are friends: you can visit each other`:`${m.name} added you as a friend`,3000),
  said(m){spoken.set(m.pid,{text:m.text,until:performance.now()+7000});logLine(el('li',{className:m.to},el('b',{},m.name+(m.to==='party'?' (party): ':': ')),m.text));if(m.to==='party'&&(!net||!$('menu').hidden)&&m.pid!==on_.you?.id)toast(`${m.name}: ${m.text}`,3000)},
  hushed:m=>logLine(el('li',{className:'note'},m.why)),
});
/* Chat. Enter opens it, Enter sends, Escape closes. Everything goes in as text, never as markup */
const spoken=new Map(), logLine=li=>{$('log').append(li);while($('log').children.length>20)$('log').firstChild.remove()}, bubble=(o,pid,now)=>{const l=spoken.get(pid);if(l&&now<l.until)o.tag.dataset.say=l.text;else delete o.tag.dataset.say};
let toParty=false;
const sayTo=on=>{toParty=on&&party_.list.length>1;$('sayTo').textContent=(toParty?'Party':net?.mode==='world'?'Nearby':'Race')+(party_.list.length>1?' (Tab)':'')};
function openSay(){for(const k in keys)keys[k]=false;for(const k in edge)delete edge[k];$('sayBox').hidden=false;sayTo(toParty);$('say').value='';$('say').focus()}
function closeSay(){if($('sayBox').hidden)return;$('sayBox').hidden=true;$('say').blur()}
$('say').onkeydown=e=>{if(e.isComposing)return;if(e.key==='Escape'){e.preventDefault();closeSay()}else if(e.key==='Tab'&&party_.list.length>1){e.preventDefault();sayTo(!toParty)}else if(e.key==='Enter'){e.preventDefault();const text=$('say').value.trim();if(text)send_({k:'say',text,to:toParty?'party':'near'});closeSay()}};
$('say').onblur=closeSay;$('sayBox').onsubmit=e=>e.preventDefault();
const visitTo=pid=>{stayHome(true);send_({k:'goto',pid});if(inWorld())backToRace()};
/* What F does right now: answer an invitation, or wave to whoever is closest in front of you */
const waiting_=()=>{while(asks.length&&performance.now()-asks[0].at>60e3)asks.shift();return asks[0]};
function nearest(){let best=null,d0=7;for(const [id,a] of on_.at||[]){const q=on_.names.get(id);if(!q||id===on_.race.id)continue;const d=hypot(a.x-p.x,a.y-p.y,a.z-p.z);if(d<d0){d0=d;best=q}}return best}
const byFire=()=>{const h=inWorld()&&ISLANDS[on_.race.region].hearth;return !!h&&hypot(p.x-h[0],p.y-h[1],p.z-h[2])<6.5}, maySit=()=>byFire()&&emote!=='sit'&&p.ground&&hypot(p.vx,p.vz)<=1.5;
function interact(){
  if(!inWorld())return;const a=waiting_();if(a){asks.shift();send_({k:'accept',pid:a.pid});return}
  if(on_.duo)return send_({k:'part'});const o=offered();if(o)return send_({k:'duo',pid:o.pid});
  const u=usable();if(u)return u.go();if(maySit())return doEmote(Object.keys(EMOTES).indexOf('sit'));
  const q=nearest();if(q){send_({k:'greet',pid:q.pid});if(p.ground&&hypot(p.vx,p.vz)<1.5){emote='wave';emoteT=0}}
}
const TIPS=['{f}, {l}, {b} and {r} to walk, {jump} to jump. Hold {sprint} to run.','Hold {jump} while you fall to glide. Sprinting takes every jump farther.','Hold {wheel} for your pickaxe and rod. In the Endless Land everything can be dug up and felled.','Jump at a wall and keep pushing to climb it. Your grip lasts about 8 metres.','Steep hills slow you down, and on bare rock you slide back: look for a gentler way up.','Touch a shrine and a fall brings you back there. Shrines and the fire mend your hearts.','{ghost} is a punch. Dash, slide or dive through an attack to dodge it.','Small lights hang about the islands. {use} talks, opens and rings.','Walk into a gate of light to travel. The orange one leads to the Ghost Route races.','There is a fire to sit by, east of where you start, and a lake to the south.','The green gate in the east of the meadow opens on The Endless Land, which has no end anybody has found.','Trees, rocks and bushes give materials: hit them or press {use}. {bag} opens your bag.','Make things at a workbench. On your own island and in The Commons, {build} builds.','Hold {wheel} for the weapon wheel. Each weapon is earned in the world, and none can be bought.','Press {say} to talk to people near you.'];
function hudWorld(now){
  drawSigns(now);if(now-(on_.drawn||0)<200)return;on_.drawn=now;const R=ISLANDS[on_.race.region],n=on_.names.size;
  const where=on_.race.host?on_.race.host.pid===on_.you?.id?'Your island':on_.race.host.name+"'s island":net.region==='home'?'Your island':R.name;$('sub').textContent=(net.solo?where+(land?` (seed ${land.seed})`:''):`${where}, ${n===1?'nobody else here yet':n+' players here'}`)+(land?`. ${landWhere()}`:'')+(life?.event?`. ${EVENTS[life.event.id].name}, ${max(0,Math.ceil((life.event.until-net.T)/120))} s`:'')+(on_.wait?`. Looking for a race, ${on_.wait.since} s`:on_.room?'. In a race lobby: Esc to see it':'');
  const a=waiting_(),q=nearest(),u=usable(),o=offered(),D=on_.duo,say=a?`F: join ${a.name}'s party`:D?D.id!=='piggy'?'F: let go':D.lead?'F: put them down':'F: get down':o?'F: '+o.say:u?u.say:maySit()?'F: sit by the fire':q?`F: wave to ${q.name}`:'';$('prompt').hidden=!say;$('prompt').textContent=say.replace(/^F:/,()=>K('use')+':');
  const age=(now-on_.arrived)/1000,tip=TIPS.slice(0,net.solo?-1:undefined)[age/9|0];$('hint').hidden=!tip||!!say;if(tip)$('hint').textContent=tell(tip);
  $('racers').replaceChildren(...party_.list.filter(q=>q.pid!==on_.you?.id).map(q=>el('li',{},el('span',{}),el('span',{},q.name),el('span',{},q.at===R.name?'here':q.at))));
}
/* The leader of a party takes everybody along in one step */
const partyRace=()=>party_.lead===on_.you?.id&&party_.list.length>1&&!on_.room?[el('h3',{},'Race as a party'),el('p',{},'Everybody in your party who is not racing already goes along, wherever they are. They have five seconds to say no.'),el('div',{className:'row'},pickCourse(),...['race','hunt'].map((mode,i)=>act_(MODENAME[mode]+' together',()=>send_({k:'partyrace',mode,course:on_.course}),i?'item':'go')))]:[];
/* Playing on from any device. What is typed is kept here, because the page is drawn again whenever something changes */
const cloud_={name:'',pass:'',fresh:'',other:false,sure:false,busy:false};
Object.assign(HEAR,{
  cloud(m){cloud_.busy=false;if(m.ok){cloud_.fresh='';toast('Saved to the cloud',2200)}say_(m.ok?'Cloud save is on. On another device, sign in with your name and this password.':m.why);drawPage()},
  signed(m){                                          // another player from here on: nothing of the last one may be sent as theirs
    clearTimeout(on_.saveT);proven=null;wardrobe.dirty=0;Object.assign(netCloset(),{at:0,fits:[0,1,2].map(i=>({name:'Outfit '+(i+1),wear:{...DEFAULT}}))});writeWardrobe();
    try{if(m.key){localStorage.setItem(KEY_,m.key);sessionStorage.setItem(HOME_KEY,'1')}else{localStorage.removeItem(KEY_);sessionStorage.removeItem(HOME_KEY)}localStorage.setItem(NAME_,m.name)}catch{return say_('This browser does not let the game keep anything, so you cannot sign in here.')}
    location.reload()}});
const field_=(id,label,key,o)=>[el('span',{style:'display:inline-flex;gap:8px;align-items:center;max-width:100%'},el('label',{htmlFor:id},label),el('input',{id,value:cloud_[key],oninput:e=>cloud_[key]=e.target.value,...o}))];
const form_=(go,...k)=>el('form',{className:'row',onsubmit:e=>{e.preventDefault();if(!cloud_.busy)go()}},...k), press_=(text,cls)=>el('button',{className:cls,type:'submit',disabled:cloud_.busy},text);
const signInBox=()=>{const me_=on_.you,lose=me_.named&&!me_.cloud;return [
  lose&&el('p',{},`${me_.name} has no password yet, so signing in as somebody else here loses that player. Choose a password for ${me_.name} first to keep both.`),
  form_(()=>{if(lose&&!cloud_.sure){cloud_.sure=true;return drawPage()}cloud_.busy=true;say_('Signing in.');send_({k:'signin',name:cloud_.name,pass:cloud_.pass});drawPage()},
    ...field_('inName','Name','name',{maxLength:40,autocomplete:'username'}),...field_('inPass','Password','pass',{type:'password',maxLength:100,autocomplete:'current-password'}),press_(lose&&cloud_.sure?`Lose ${me_.name} and sign in`:'Sign in',lose?'item':'go'))]};
const cloudBox=()=>{const me_=on_.you;return [el('h3',{},'Cloud save'),
  el('p',{},me_.cloud?'On. Your name, bag, outfits, finds, buildings and the place where you stand are saved. Sign in with your name and password to play on from any device.':'Your name, bag, outfits, finds, buildings and the place where you stand are saved, but only this browser can open them. Choose a password to play on from any device.'),
  form_(()=>{cloud_.busy=true;say_('');send_({k:'password',pass:cloud_.fresh});drawPage()},el('input',{type:'text',value:me_.name,autocomplete:'username',readOnly:true,hidden:true}),...field_('newPass',me_.cloud?'New password':'Password','fresh',{type:'password',maxLength:100,autocomplete:'new-password'}),press_(me_.cloud?'Change password':'Turn on cloud save',me_.cloud?'item':'go')),
  el('p',{className:'small'},(me_.cloud?'Changing it signs out your other devices. ':'At least 8 characters. ')+'Nobody can look a password up for you, so keep it somewhere safe.'),
  el('div',{className:'row'},me_.cloud&&act_('Sign out here',()=>send_({k:'signout'})),act_(cloud_.other?'Stay as '+me_.name:'Sign in as somebody else',()=>{cloud_.other=!cloud_.other;cloud_.sure=false;drawPage()})),
  ...(cloud_.other?signInBox():[])]};
/* The World page of the menu */
const PAGE_WORLD=()=>{
  const me_=on_.you,l=[],row=(...k)=>el('div',{className:'row'},...k),nameBox=btn=>{const i=el('input',{id:'onWho',maxLength:16,autocomplete:'off',value:me_.named?me_.name:''}),go=()=>{if(on_.naming)return;on_.naming=true;send_({k:'name',name:i.value})};i.onkeydown=e=>{if(e.key==='Enter')go()};return row(el('label',{htmlFor:'onWho'},'Name'),i,act_(btn,go,me_.named?'item':'go'))};
  if(!me_.named)return [el('h3',{},'Choose your name'),el('p',{},'Everyone in the world has a name of their own. 2 to 16 letters or digits. This browser remembers who you are, and a password can be added later.'),nameBox('Take this name'),el('h3',{},'Played before?'),el('p',{},'Sign in to get back your bag, your outfits and the place where you stood.'),...signInBox()];
  l.push(inWorld()?row(act_(land?'Back to the game':'Back to the island',backToRace,'go'),land&&act_('Go to the main island',()=>{send_({k:'spawn'});backToRace()}),act_('Bag',()=>openBag()),act_('Wardrobe',()=>show('wardrobe')),act_('Settings',()=>show('settings')),act_('Controls',()=>show('keys')),act_('Leave the world',()=>{send_({k:'away'});leaveIsland()})):row(act_(on_.home?'Back to the island':'Enter the world',goHome,'go'),act_('Wardrobe',()=>show('wardrobe')),act_('Settings',()=>show('settings'))));
  if(!me_.cloud)l.push(...cloudBox());
  for(const a of asks.filter(a=>performance.now()-a.at<60e3))l.push(row(el('span',{},`${a.name} invites you to a party.`),act_('Join party',()=>{asks.splice(asks.indexOf(a),1);send_({k:'accept',pid:a.pid});drawPage()})));
  const P=party_.list;if(P.length)l.push(el('h3',{},'Your party'),el('ol',{},...P.map(q=>el('li',{className:q.pid===me_.id?'mine':''},el('span',{className:'who'},q.name),el('span',{className:'small'},(q.pid===party_.lead?'leader, ':'')+q.at),
      q.code&&act_('Join their race',()=>{send_({k:'join',code:q.code});on_.tab='Play';drawPage()}),q.pid!==me_.id&&Object.values(ISLANDS).some(R=>R.name===q.at)&&act_('Go to them',()=>visitTo(q.pid)),party_.lead===me_.id&&q.pid!==me_.id&&act_('Remove',()=>send_({k:'kick',pid:q.pid}))))),row(act_('Leave party',()=>send_({k:'quit'}))),...partyRace());
  if(inWorld()){const here=[...on_.names.values()].filter(q=>q.pid!==me_.id),pals=new Set(on_.friends.map(f=>f.pid)),mates=new Set(P.map(q=>q.pid));
    l.push(el('h3',{},'On this island'),here.length?el('ol',{},...here.map(q=>el('li',{},el('span',{className:'who'},q.name),!mates.has(q.pid)&&act_('Invite to party',()=>send_({k:'invite',pid:q.pid})),pals.has(q.pid)?el('span',{className:'small'},'friend'):act_('Add friend',()=>send_({k:'friendly',pid:q.pid})),
      ...(on_.more===q.pid?[act_('Block',()=>send_({k:'block',pid:q.pid})),act_('Report chat',()=>{on_.more=0;send_({k:'report',pid:q.pid,why:'chat'});drawPage()}),act_('Report name',()=>{on_.more=0;send_({k:'report',pid:q.pid,why:'name'});drawPage()})]:[act_('More',()=>{on_.more=q.pid;drawPage()})])))):el('p',{},'Nobody else yet. Friends you add can join you here.'))}
  if(on_.blocked?.length)l.push(el('h3',{},'Blocked'),el('ol',{},...on_.blocked.map(q=>el('li',{},el('span',{className:'who'},q.name),act_('Unblock',()=>send_({k:'unblock',pid:q.pid}))))));
  l.push(el('h3',{},'Your name'),nameBox('Change'),el('p',{className:'small'},'You can change it once every 7 days.'));if(me_.cloud)l.push(...cloudBox());
  return l};
