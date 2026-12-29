/* ---------- Controls: which key, mouse button and controller button does what ----------
   Every action has two inputs and a button of a controller. Mouse buttons count as keys called Mouse0, Mouse1 and Mouse2, and either Shift is the same key.
   Actions live in three layers. Within a layer a key does one thing. A weapon in hand, or building, lays its own keys over the few of the ground layer that may be covered (COVER) */
const ACTIONS={
  f:['Run forward',['KeyW','ArrowUp'],-1,'Moving'],b:['Run back',['KeyS','ArrowDown'],-1],l:['Run left',['KeyA',''],-1],r:['Run right',['KeyD',''],-1],tl:['Look left',['ArrowLeft',''],-1],tr:['Look right',['ArrowRight',''],-1],
  jump:['Jump, glide, climb',['Space',''],0],dash:['Dash',['ShiftLeft','Mouse0'],5],slide:['Slide and dive',['KeyE','Mouse2'],1],sprint:['Sprint, in the world',['ControlLeft','CapsLock'],10],ghost:['Throw a ghost, punch',['KeyQ',''],7],
  use:['Talk, open, gather',['KeyF',''],2,'Around you'],bag:['Bag',['KeyI',''],-1],build:['Build',['KeyG',''],-1],tonic:['Eat or drink to mend',['KeyT',''],-1],say:['Chat',['Enter',''],-1],restart:['Start the race again',['KeyR',''],-1],mute:['Sound on or off',['KeyM',''],-1],
  atk:['Attack',['Mouse0','KeyQ'],7,'Weapons in the world'],alt:['Second attack',['Mouse2','KeyV'],6],spec:['Special',['KeyR',''],3],wheel:['Weapon wheel',['Tab','Mouse1'],4],
  place:['Put it here',['Mouse0',''],-1,'While building'],take:['Take it away',['Mouse2',''],-1],turn:['Turn the piece',['KeyR',''],-1],raise:['Raise it',['KeyT',''],-1],lower:['Lower it',['KeyY',''],-1]};
Object.values(EMOTES).filter(e=>!e[2].hide).slice(0,EMOTE_KEYS.length).forEach((e,i)=>ACTIONS['e'+i]=[e[0],[(i<10?'Digit':'Key')+EMOTE_KEYS[i],''],-1,...i?[]:['Emotes and dances, standing still']]);
const STEADY=['f','b','l','r','tl','tr','jump','dash','slide','ghost','sprint'], layerOf=a=>['atk','alt','spec','wheel'].includes(a)?'arm':['place','take','turn','raise','lower'].includes(a)?'lay':'base', COVER=a=>['dash','slide','ghost','tonic','restart'].includes(a)||/^e\d/.test(a);
const meet=(a,b)=>a!==b&&(layerOf(a)===layerOf(b)||layerOf(a)==='base'&&!COVER(a)||layerOf(b)==='base'&&!COVER(b));      // may these two not share a key?
const PADS=['A','B','X','Y','LB','RB','LT','RT','Back','Start','Left stick','Right stick','Up','Down','Left','Right'], NAMES_OF={Mouse0:'Left click',Mouse1:'Middle click',Mouse2:'Right click',ShiftLeft:'Shift',ControlLeft:'Ctrl',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→'};
const keyName=c=>!c?'None':NAMES_OF[c]||c.replace(/^(Key|Digit)/,'').replace(/^Mouse/,'Mouse ').replace(/(Left|Right)$/,' $1').replace(/([a-z])([A-Z])/g,'$1 $2').trim();
const byDefault=()=>Object.fromEntries(Object.entries(ACTIONS).map(([a,[,k,pad]])=>[a,{keys:[...k],pad}]));
const bind=(()=>{                                    // your own keys over the defaults. A saved set that contradicts itself is ignored
  const own=byDefault();let s;try{s=JSON.parse(localStorage.getItem('ghost-route-keys'))||{}}catch{s={}}
  for(const a in own){const q=s[a];if(Array.isArray(q?.keys)&&q.keys.length===2&&q.keys.every(c=>typeof c==='string'&&c.length<20)&&q.keys.some(c=>c))own[a].keys=[...q.keys];if(Number.isInteger(q?.pad)&&q.pad>=-1&&q.pad<16&&q.pad!==9)own[a].pad=q.pad}
  if(Object.keys(s).length)for(const a in own)if(/^(e\d|sprint)/.test(a)&&!s[a])own[a].keys=own[a].keys.map(c=>Object.keys(own).some(b=>s[b]&&meet(a,b)&&own[b].keys.includes(c))?'':c);      // what was added later never takes a key you gave away
  const twice=Object.keys(own).some((a,i,l)=>l.slice(i+1).some(b=>meet(a,b)&&own[a].keys.some(c=>c&&own[b].keys.includes(c))));return twice?byDefault():own})();
const K=a=>touching&&TOUCH_NAME[a]?a==='ghost'&&inWorld()?'Punch':TOUCH_NAME[a]:keyName(bind[a].keys[0]||bind[a].keys[1]), tell=s=>(touching?s.replace('{f}, {l}, {b} and {r} to walk, {jump} to jump','Left thumb walks, right thumb looks, {jump} jumps').replace('Hold {sprint}','Tap {sprint}').replace('Hold {wheel} for','Tap {wheel} for').replace('hit them or press {use}','hit them or tap {use}').replace('press {use}','tap this').replace('Press {say}','{say} is'):s).replace(/\{(\w+)\}/g,(m,a)=>bind[a]?K(a):m);      // {use} in a text becomes the key you chose
const codeOf=e=>/^(Shift|Control)Right$/.test(e.code)?e.code.replace('Right','Left'):e.code, whose=(layer,code)=>Object.keys(bind).find(a=>layerOf(a)===layer&&bind[a].keys.includes(code));
const mouseDoes=(layer,n)=>whose(layer,'Mouse'+n)||(n&&n!==2?whose(layer,'Mouse0'):undefined);      // a button nobody asked for is a left click
const DEEDS={restart(){if(!net)start(true)},use:()=>interact(),bag:()=>openBag(),build(){if(inWorld())building(!laying)},tonic(){if(inWorld())healer()?ask('eat',{id:healer()}):toast('Nothing in your bag that mends hearts')},say(){if(net&&!net.solo)openSay()},
  mute(){muted=!muted;if(ac)setVolumes();toast(muted?'Sound off':'Sound on')},place:()=>place_(),take:()=>takeAway(),turn(e){laying.r=(laying.r+(e?.shiftKey?3:1))%4},raise(){laying.lift++},lower(){laying.lift--}};
const perform_=(a,e)=>STEADY.includes(a)?press(a,true):DEEDS[a]?DEEDS[a](e):doEmote(+a.slice(1));

/* The page: press what you want to change, then the key */
let asking=null;                                     // [action, 0 or 1 or 'pad']: the next key pressed goes there
const keepBinds=note=>{try{localStorage.setItem('ghost-route-keys',JSON.stringify(bind))}catch{}drawBinds(note);drawKeys();armBar()};
function giveKey(code){
  const [a,i]=asking;if(code==='Escape'){asking=null;return drawBinds()}
  const pad=i==='pad',clear=code==='Backspace'||code==='Delete',old=pad?bind[a].pad:bind[a].keys[i],name=c=>pad?'Pad '+PADS[c]:keyName(c),none=pad?-1:'',has=(q,c)=>pad?bind[q].pad===c:bind[q].keys.includes(c),set_=(q,from,to)=>{if(pad)bind[q].pad=to;else bind[q].keys[q===a?i:bind[q].keys.indexOf(from)]=to};
  if(clear){if(!pad&&!bind[a].keys[1-i])return drawBinds('Keep at least one key.');code=none}
  else if(!pad&&!(a==='sprint'&&code==='ControlLeft')&&(/^(Control|Meta|Alt|OS|F\d)/.test(code)||!code))return drawBinds('That key belongs to the browser or the computer.');
  else if(!pad&&/^Digit[1-9]$/.test(code)&&layerOf(a)==='lay')return drawBinds('1 to 9 choose a piece while you build.');
  else if(!pad&&bind[a].keys[1-i]===code){bind[a].keys[1-i]=old;}
  let note='';if(!clear){const taken=Object.keys(bind).filter(b=>meet(a,b)&&has(b,code));
    // a key that is taken changes places, unless the other action could not use the old one
    for(const b of taken){const free=old!==none&&!/^Control/.test(old)&&!Object.keys(bind).some(q=>q!==a&&q!==b&&meet(b,q)&&has(q,old));
      if(!pad&&(!free||taken.length>1))return drawBinds(`${name(code)} is already used: ${taken.map(q=>ACTIONS[q][0]).join(', ')}. Change that first.`)
      set_(b,code,free?old:none);note=`${ACTIONS[b][0]} is now ${free?name(old):'on no button'}.`}}
  set_(a,old,code);asking=null;keepBinds(note)}
function drawBinds(note=''){
  if($('keys').hidden)return;const f=document.activeElement?.id,b=(a,i,text)=>{const on=asking?.[0]===a&&asking[1]===i,q=act_(on?(i==='pad'?'Press a button':'Press a key'):text,()=>{asking=[a,i];drawBinds()});q.id=`bind_${a}_${i}`;q.setAttribute('aria-label',`${ACTIONS[a][0]}, ${i==='pad'?'controller':i?'second key':'first key'}: ${text}`);q.setAttribute('aria-pressed',on);return q};
  $('binds').replaceChildren(...Object.entries(ACTIONS).flatMap(([a,[name,,,group]])=>[group&&el('h3',{},group),el('span',{},name),el('div',{className:'items'},b(a,0,keyName(bind[a].keys[0])),b(a,1,keyName(bind[a].keys[1])),b(a,'pad',bind[a].pad<0?'Pad none':'Pad '+PADS[bind[a].pad]))]).filter(Boolean));
  $('bindNote').textContent=note||(asking?'Escape leaves it as it is, Delete clears it.':'');if(f&&$(f))$(f).focus()}
$('bindReset').onclick=()=>{asking=null;Object.assign(bind,byDefault());keepBinds('Every control is back to its default.')};
$('toKeys').onclick=()=>show('keys');$('keysBack').onclick=()=>{asking=null;back_()};
function drawKeys(){for(const e of document.querySelectorAll('[data-k]')){const l=e.dataset.k.split(' '),n=l.length>1?l.map(K):bind[l[0]].keys.filter(c=>c).map(keyName);e.textContent=l.length>1?n.join(n.every(q=>q.length===1)?'':' '):n.join(' / ')}}      // the keys named in How to play
addEventListener('keydown',e=>{if(asking&&!$('keys').hidden){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)giveKey(codeOf(e))}},true);
$('keys').addEventListener('pointerdown',e=>{if(!asking||e.target.closest('#keysBack,#bindReset'))return;if(asking[1]!=='pad'){e.preventDefault();e.stopPropagation();giveKey('Mouse'+e.button);const stop=q=>{q.preventDefault();q.stopPropagation()};addEventListener('click',stop,{capture:true,once:true});setTimeout(()=>removeEventListener('click',stop,true),400)}},true);
drawKeys();

