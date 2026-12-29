/* ---------- Phones and tablets: fingers instead of keys ----------
   Left half: a stick that appears under the thumb. Right half: drag to look. The buttons press the same actions as keys do, so every rule, weapon and binding works unchanged.
   A finger on a button may also drag to look, so you can hold a jump and turn. The first finger switches all this on, a mouse switches it off again */
const fingers=new Map(), REACH_=52;
const TOUCHES=[...['jump','dash','slide','sprint','ghost','atk','alt','spec','place','take','turn','raise','lower'].map(a=>[a,TOUCH_NAME[a]]),['menu','Menu'],...['bag','say','build','tonic'].map(a=>[a,TOUCH_NAME[a]]),['restart','Restart'],['emotes','Emote']];
for(const [a,name] of TOUCHES){const b=el('button',{type:'button',className:'tb'},name);b.dataset.t=a;$(['menu','bag','restart','emotes','say','build','tonic'].includes(a)?'tTop':'touch').append(b)}
/* Which buttons there are right now. A button with nothing to do is not shown */
const touchSet=()=>net&&(on_.watch||!on_.link.me)?['menu']:laying?['place','take','turn','raise','lower','jump','build','menu']:inWorld()?['jump','dash','slide','sprint',...armed?['atk','alt','spec']:['ghost'],...healer()?['tonic']:[],'bag',...ISLANDS[net.region].plot?['build']:[],...net.solo?[]:['say'],'emotes','menu']:['jump','dash','slide','ghost','emotes',...net?[]:['restart'],'menu'];
function touchDo(a,down){
  if(a==='sprint')return down&&press(a,!keys.sprint);      // a tap: on until the stick is let go, so that the thumb is free
  if(STEADY.includes(a)||layerOf_(a)==='arm')return press(a,down);
  if(!down)return;if(a==='menu')pause();else if(a==='emotes')emoteList(!$('tEmotes').hidden);else if(a==='restart')start(true);else DEEDS[a]?.()}
const layerOf_=a=>['atk','alt','spec'].includes(a)?'arm':'base';
function emoteList(shut){$('tEmotes').hidden=shut;if(!shut)$('tEmotes').replaceChildren(...Object.values(EMOTES).filter(e=>!e[2].hide).map((e,i)=>have(e[1])&&el('button',{type:'button',className:'item',onclick(){emoteList(true);doEmote(i)}},e[0])).filter(Boolean))}
/* How far the stick is pushed is how fast you run: nothing in the middle, slow and exact for small pushes, everything just before the rim (CURVE_ 1 would be a straight line) */
const DEAD_=8, CURVE_=1.6, pushed=l=>l<=DEAD_?0:max(2,Math.round(15*min(1,(l-DEAD_)/(REACH_*.94-DEAD_))**CURVE_));
function lean_(f,x,y){const l=hypot(x,y),s=pushed(l),k=l>REACH_?REACH_/l:1;$('tStick').firstChild.style.transform=`translate(${x*k}px,${y*k}px)`;const on={f:y<-l*.38,b:y>l*.38,l:x<-l*.38,r:x>l*.38};thumb_=s&&s|(Math.round(Math.atan2(x,-y)/Math.PI*32)&63)<<4;for(const q in on){const v=s>0&&on[q];if(v!==!!f.held[q]){f.held[q]=v;press(q,v)}}}
function lift_(id){const f=fingers.get(id);if(!f)return;fingers.delete(id);if(f.held){thumb_=0;press('sprint',false);for(const q in f.held)if(f.held[q])press(q,false);$('tStick').hidden=true}if(f.act){touchDo(f.act,false);f.b.classList.remove('on')}}
$('touch').addEventListener('pointerdown',e=>{
  if(e.pointerType==='mouse')return;e.preventDefault();const b=e.target.closest('.tb'),f={x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY};try{$('touch').setPointerCapture(e.pointerId)}catch{}
  if(b){f.act=b.dataset.t;f.b=b;b.classList.add('on')}
  else{emoteList(true);if(e.clientX<innerWidth*.45&&![...fingers.values()].some(q=>q.held)){f.held={};const s=$('tStick');s.hidden=false;s.style.left=f.x+'px';s.style.top=f.y+'px';s.firstChild.style.transform=''}}
  fingers.set(e.pointerId,f);if(f.act)touchDo(f.act,true)});
$('touch').addEventListener('pointermove',e=>{const f=fingers.get(e.pointerId);if(!f)return;if(f.held)return lean_(f,e.clientX-f.x0,e.clientY-f.y0);
  if(!f.act||hypot(e.clientX-f.x0,e.clientY-f.y0)>12||f.far){if(!f.far){f.far=true;if(f.act){f.x=e.clientX;f.y=e.clientY}}yaw-=(e.clientX-f.x)*.0056;pitch=clamp(pitch+(e.clientY-f.y)*.0046,-.85,1.2);f.x=e.clientX;f.y=e.clientY}});
for(const k of ['pointerup','pointercancel','lostpointercapture'])$('touch').addEventListener(k,e=>lift_(e.pointerId));
/* Things on the screen that name a key are buttons for a finger: the prompt, somebody talking, the weapon corner, the kinds of piece */
const tap=(id,f)=>$(id).addEventListener('pointerdown',e=>{if(!touching||e.pointerType==='mouse')return;e.preventDefault();e.stopPropagation();f(e)});
tap('prompt',()=>interact());tap('talk',()=>interact());tap('arm',()=>{openWheel();wheel_.stay=true});
tap('kinds',e=>{const i=[...$('kinds').children].indexOf(e.target.closest('span'));if(i>=0)buildKey({code:'Digit'+(i+1)})});
const point_=e=>{const k=236/($('wheel').querySelector('svg').getBoundingClientRect().width/2)*.45;leanWheel((e.clientX-innerWidth/2)*k,(e.clientY-innerHeight/2)*k)};
tap('wheel',e=>{try{$('wheel').setPointerCapture(e.pointerId)}catch{}point_(e)});$('wheel').addEventListener('pointermove',e=>{if(touching&&e.pointerType!=='mouse'&&wheel_.on)point_(e)});$('wheel').addEventListener('pointerup',e=>{if(touching&&e.pointerType!=='mouse')closeWheel(wheel_.pick!=null)});
/* Fingers or a mouse? */
function byTouch(on){if(on===touching)return;touching=on;document.body.classList.toggle('touch',on);if(on&&document.pointerLockElement)document.exitPointerLock();if(!on)for(const id of [...fingers.keys()])lift_(id);armBar();drawKeys();$('full').hidden=!on||!document.fullscreenEnabled}
addEventListener('pointerdown',e=>byTouch(e.pointerType!=='mouse'),true);if(touchy)byTouch(true);
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen({navigationUI:'hide'}).then(()=>screen.orientation?.lock?.('landscape')).catch(()=>{});
document.addEventListener('fullscreenchange',()=>$('full').textContent=document.fullscreenElement?'Leave full screen':'Full screen');
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)pause()});
let touchWas='';function touchFrame(){            // once a frame
  const on=touching&&playing&&!wheel_.on;if($('touch').hidden===on){$('touch').hidden=!on;if(!on){for(const id of [...fingers.keys()])lift_(id);emoteList(true)}}
  const run_=$('touch').querySelector('[data-t=sprint]');run_.classList.toggle('on',!!keys.sprint);run_.ariaPressed=!!keys.sprint;
  if(!on)return;const l=touchSet(),key=l.join();if(key===touchWas)return;touchWas=key;$('touch').classList.toggle('armed',l.includes('atk'));$('touch').classList.toggle('laying',l.includes('place'));for(const b of $('touch').querySelectorAll('.tb')){const a=b.dataset.t;b.hidden=!l.includes(a);if(a==='ghost')b.textContent=inWorld()?'Punch':'Throw'}
  for(const [id,f] of fingers)if(f.act&&!l.includes(f.act))lift_(id)}
