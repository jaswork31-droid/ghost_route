/* ---------- Life on the islands: hearts, punches, creatures, treasure, bells and events ----------
   Used by the server for everybody and by the page for the world you explore alone, so the rules are the same in both. Never loaded for a race.
   openLife(region, env) keeps one island. Every tick: one(q) for each player after they moved, then all(players).
   A player q: {id, r: runner, won: what they have found so far, hp}. env says what happens: say(q,m) to one player, near(x,y,z,m) and tell(m) to everybody,
   earn(q,kind,key,embers) returns whether it was new, more(q,n) gives embers, portal(q,to), trade(q,cost,gives,made) pays and receives in one step or not at all.
   What is built: may(q,piece) says who may take a piece away or, without a piece, add one; keep(q,piece,cost) pays for it, stores it and returns it with its number, drop(q,piece) deletes it and gives its cost back */
const HEARTS=5, BELLT=40, SPANT=60, LOOTT=40, EVERY=300;           // seconds: a bell rings, the bridge of light stays, loot lies about, between two events
/* A new creature is a new line. see: how far it notices you; leash: how far it goes from home; reach, wind: how close it comes and how long it warns you; hit: hearts; move: what the attack is */
const FOES={
  burr:{name:'Burr',hp:2,r:.7,h:1,speed:6.5,see:14,leash:24,reach:4.5,wind:.5,hit:1,push:10,rest:1.1,back:20,embers:2,move:'lunge',dash:14,len:.4},
  kite:{name:'Kite',hp:2,r:.8,h:.8,fly:2.7,speed:8,see:20,leash:30,reach:8,wind:.7,hit:1,push:9,rest:1.6,back:25,embers:3,move:'swoop',dash:17,len:.6},
  warden:{name:'Warden',hp:8,r:1.2,h:2.6,speed:4.2,see:17,leash:20,reach:3.6,wind:.95,hit:2,push:15,rest:1.5,back:60,embers:10,move:'slam',dash:0,len:.25,heavy:true},
};
const IDLE_=0, CHASE=1, WARN=2, STRIKE=3, HURT=4, GONE=5;
/* A new event is a new entry. begin and step get the island's life; it ends by itself after secs, or when step returns true */
const EVENTS={
  shower:{name:'Ember shower',text:'Embers are falling all over the island',secs:60,step(L){if(L.T%150===0)L.rain()}},
  swarm:{name:'Burr swarm',text:'Burrs are coming up from below. Drive them off together',secs:90,begin(L){L.guests(4)},step:L=>!L.foes.some(f=>f.guest&&f.state!==GONE)},
};
function openLife(id,env){
  const R=ISLANDS[id], far=(a,b)=>hypot(a.x-b.x,a.y-b.y,a.z-b.z), L={T:0,foes:[],drops:[],bells:(R.bells||[]).map(()=>0),span:[0,0],nodes:(R.nodes||[]).map(([k])=>({left:NODES[k].hits,until:0})),event:null,next:EVERY*120,players:[]};let n=0;
  const foe=(type,x,y,z,o)=>{const F=FOES[type];return {id:'f'+ ++n,type,F,home:{x,y,z},x,y:y+(F.fly||0),z,yaw:0,vx:0,vy:0,vz:0,hp:F.hp,state:IDLE_,at:0,wait:0,think:n*7%60,goal:null,prey:null,hits:new Map(),...o}};
  for(const [type,x,y,z] of R.foes||[])L.foes.push(foe(type,x,y,z));
  const go=(f,s)=>{f.state=s;f.at=L.T}, well=q=>q.hp>0&&!q.out, calmPlace=o=>R.shrines.some(([x,y,z])=>hypot(o.x-x,o.z-z)<7&&abs(o.y-y)<5), inRing=o=>R.ring&&hypot(o.x-R.ring.x,o.z-R.ring.z)<R.ring.r&&abs(o.y-R.ring.y)<4;
  const drop=(kind,x,y,z,from=0)=>{const d={id:++n,kind,x:+x.toFixed(2),y:+y.toFixed(2),z:+z.toFixed(2),until:L.T+LOOTT*120};if(L.drops.length>80)L.drops.shift();L.drops.push(d);env.tell({k:'drop',d,from})};
  L.state=q=>({hp:q.hp,nodes:L.nodes.map(o=>o.left>0?1:0),drops:L.drops,bells:L.bells,span:L.span,event:L.event&&{id:L.event.id,until:L.event.until}});
  L.rain=()=>{const l=R.shower;for(let i=0;i<9;i++){const [x0,x1,z0,z1]=l[Math.random()*l.length|0],x=x0+Math.random()*(x1-x0),z=z0+Math.random()*(z1-z0),y=groundAt(x,z,90);if(y>-6)return drop('ember',x,y,z,14)}};
  L.guests=k=>{const [x,y,z]=R.den;for(let i=0;i<k;i++)L.foes.push(foe('burr',x+cos(i*2.4)*5,y,z+sin(i*2.4)*5,{guest:true}))};
  L.start=id=>{const E=EVENTS[id];L.event={id,until:L.T+E.secs*120};env.tell({k:'event',id,until:L.event.until});E.begin?.(L)};
  const end=()=>{L.event=null;L.next=L.T+EVERY*120;L.foes=L.foes.filter(f=>!f.guest);env.tell({k:'event',id:null})};
  /* Harm. A dash, a slide or a dive at the right moment avoids it; so does having been hit just now */
  L.hurt=(q,hearts,dx,dz,push)=>{const b=q.r.p;if(!well(q)||L.T<(q.safeT||0))return false;if(b.dashT>0||b.slide||b.dive){if(L.T>(q.slip||0)){q.slip=L.T+60;env.say(q,{k:'dodge'})}return false}
    const l=hypot(dx,dz)||1;q.hp=max(0,q.hp-hearts);q.safeT=L.T+150;Object.assign(b,{vx:dx/l*push,vz:dz/l*push,vy:6,ground:false,wallrun:false,dashT:-1,ride:null});env.near(b.x,b.y+1,b.z,{k:'pow',w:'ouch',to:q.id});
    if(!q.hp){q.out=L.T+190;b.down=1.6}env.say(q,{k:'hp',hp:q.hp,why:'hit'});return true};
  function defeat(f,q){go(f,GONE);env.near(f.x,f.y+.6,f.z,{k:'pow',w:'down',by:q?.id});const y=groundAt(f.x,f.z,f.y+1);if(y<-8)return;for(let i=0;i<f.F.embers;i++)drop('ember',f.x+cos(i*2.4)*1.2,y,f.z+sin(i*2.4)*1.2);if(Math.random()<.4||f.F.heavy)drop('heart',f.x,y,f.z)}
  function strike(q){                                 // shortcut: no rewind to what the player saw, the reach is generous instead; rewind if far-away players miss often
    const b=q.r.p,fx=-sin(b.yaw),fz=-cos(b.yaw),n=hypot(b.vx,b.vz)>14||b.dive||b.dashT>-.2?2:1,at=(o,r,h)=>{const dx=o.x-b.x,dz=o.z-b.z,d=hypot(dx,dz);return d-r<2.7&&o.y-b.y<2.6&&b.y-o.y<h+.6&&(d<1.2||(dx*fx+dz*fz)/d>.3)?[dx/(d||1),dz/(d||1)]:null};
    for(const f of L.foes){if(f.state===GONE)continue;const d=at(f,f.F.r,f.F.h);if(!d)continue;f.hp-=n;f.hits.set(q.id,(f.hits.get(q.id)||0)+n);env.near(f.x,f.y+f.F.h*.6,f.z,{k:'pow',w:'hit',by:q.id,n});
      if(f.hp<=0){defeat(f,q);continue}if(f.F.heavy&&n<2)continue;const k=f.F.heavy?5:11+n*3;Object.assign(f,{vx:d[0]*k,vz:d[1]*k,vy:f.F.fly?2:5});go(f,HURT)}
    (R.nodes||[]).forEach(([,x,y,z],i)=>{if(at({x,y,z},.6,2))chip(q,i,n)});
    if(inRing(b))for(const o of L.players)if(o!==q&&well(o)&&inRing(o.r.p)){const d=at(o.r.p,.4,1.7);if(d)L.hurt(o,n,...d,10)}      // players can only hit each other inside the ring
  }
  /* Materials: a few blows and what it holds lies on the ground, for whoever walks over it */
  function chip(q,i,n=1){
    const o=L.nodes[i],[kind,x,y,z]=R.nodes[i],N=NODES[kind];if(o.left<=0)return;o.left-=n;env.near(x,y+.8,z,{k:'pow',w:'chip',i,by:q.id});if(o.left>0)return;
    o.until=L.T+N.back*120;env.tell({k:'node',i,up:0});let a=i;for(const [item,k] of Object.entries(N.gives))for(let j=0;j<k;j++,a+=2.4)drop(item,x+cos(a)*.9,y,z+sin(a)*.9)}
  /* Making things, at the right station: one that belongs to the island or one that somebody built */
  const spots=()=>[...(R.stations||[]).map(([kind,x,y,z])=>({kind,x,y,z})),...(net?.pieces||[]).filter(o=>PIECES[o.kind].station).map(o=>({kind:PIECES[o.kind].station,x:o.x/2,y:o.y/4,z:o.z/2}))];
  L.at=q=>new Set(spots().filter(o=>far(o,q.r.p)<4.5).map(o=>o.kind));
  L.craft=(q,id)=>{const C=CRAFTS.find(c=>c.id===id);if(!C||!well(q))return;const no=why=>env.say(q,{k:'nocraft',why});if(!L.at(q).has(C.at))return no(`You need a ${STATIONS[C.at]} for that`);
    if(C.made&&q.won.made.includes(C.made))return no('You have this already');if(C.item&&(q.won.bag[C.item[0]]||0)+C.item[1]>STACK)return no('Your bag is full of those');
    if(!env.trade(q,C.cost,C.item?{[C.item[0]]:C.item[1]}:{},C.made))return no('You do not have what it takes');env.say(q,{k:'crafted',id})};
  L.eat=(q,id)=>{const I=Object.hasOwn(ITEMS,id)&&ITEMS[id];if(!I?.heal||!well(q)||q.hp>=HEARTS||!env.trade(q,{[id]:1},{}))return;q.hp=min(HEARTS,q.hp+I.heal);env.say(q,{k:'hp',hp:q.hp,why:'heal'})};
  /* Building. Everybody hears of a change before it counts, so that nobody's own prediction is caught out */
  L.build=(q,o)=>{
    const no=why=>env.say(q,{k:'nobuild',why}),b=q.r.p,G=R.plot;if(!Object.hasOwn(PIECES,o.kind)||![o.x,o.y,o.z,o.r].every(Number.isInteger)||o.r<0||o.r>3||!well(q)||!G||L.T<(q.built||0))return;q.built=L.T+12;
    if(!env.may(q))return no('Only the owner of this island may build here');if(hypot(o.x/2-b.x,o.y/4-b.y,o.z/2-b.z)>18)return no('Too far away');
    if(net.pieces.length>=G.limit)return no('This island is full');if(net.pieces.reduce((n,p)=>n+(p.by===q.pid?1:0),0)>=G.each)return no(`You can place ${G.each} pieces here`);
    const why=wrongPlace(o);if(why)return no(why);const l=boxesOf(o);if(L.players.some(k=>l.some(a=>overlap(a,k.r.p.x,k.r.p.y,k.r.p.z,k.r.p.h))))return no('Somebody is standing there');
    const {kind,x,y,z,r}=o,p=env.keep(q,{kind,x,y,z,r},PIECES[kind].cost);if(!p)return no('You do not have what it takes');const from=net.T+env.lag;pieceAt(p,from);env.tell({k:'built',p,from})};
  L.unbuild=(q,id)=>{const o=net?.pieces.find(o=>o.id===id),b=q.r.p;if(!o||!well(q)||L.T<(q.built||0)||hypot(o.x/2-b.x,o.y/4-b.y,o.z/2-b.z)>18)return;q.built=L.T+12;
    if(!env.may(q,o))return env.say(q,{k:'nobuild',why:'This belongs to somebody else'});env.drop(q,o);const to=net.T+env.lag;pieceGone(id,to);env.tell({k:'unbuilt',id,to})};
  /* What F does to a thing on the island. The caller has checked nothing: distance and state are checked here */
  L.use=(q,kind,i)=>{
    if(kind==='node'){const N=R.nodes?.[i];if(N&&well(q)&&L.T>=(q.pick||0)&&far({x:N[1],y:N[2],z:N[3]},q.r.p)<3.4){q.pick=L.T+48;chip(q,i)}return}
    const o=kind==='chest'?R.chests?.[i]:kind==='bell'?R.bells?.[i]:null,b=q.r.p;if(!o||!well(q)||far(o,b)>3.8)return;
    if(kind==='chest'){if(q.won.chests.includes(id+':'+i))return;if(o.sealed&&L.T>=L.span[1])return env.say(q,{k:'sealed'});if(env.earn(q,'chests',id+':'+i,o.embers||10))env.say(q,{k:'opened',i})}
    else{if(L.T<L.bells[i]||L.T<L.span[1])return;L.bells[i]=L.T+BELLT*120;if(L.bells.every(t=>t>L.T)){L.span=[L.T+36,L.T+SPANT*120];if(net)net.span=L.span}env.tell({k:'bells',i,bells:L.bells,span:L.span})}};
  L.one=q=>{
    const T=L.T,b=q.r.p;q.hp??=HEARTS;
    if(q.out){if(T>=q.out){q.out=0;q.hp=HEARTS;q.safeT=T+240;cp=q.r.cp;const yaw=b.yaw;q.r.p=spawn();q.r.p.yaw=yaw;env.say(q,{k:'hp',hp:q.hp,why:'back'})}return}
    if(b.punch>(q.fist||0))q.swing=T+9;q.fist=b.punch;if(q.swing&&T>=q.swing){q.swing=0;strike(q)}
    if(T%12)return;
    let got=null;const bag=q.won.bag;
    for(const d of L.drops)if(!d.gone&&hypot(d.x-b.x,d.z-b.z)<1.8&&abs(d.y-b.y)<2.2&&(d.kind==='heart'?q.hp<HEARTS:d.kind==='ember'||(bag[d.kind]||0)+(got?.[d.kind]||0)<STACK)){
      d.gone=true;env.tell({k:'took',id:d.id,by:q.id});if(d.kind==='ember')env.more(q,1);else if(d.kind==='heart'){q.hp++;env.say(q,{k:'hp',hp:q.hp,why:'heal'})}else{got??={};got[d.kind]=(got[d.kind]||0)+1}}
    if(got){env.trade(q,{},got);env.say(q,{k:'got',got})}
    (R.lights||[]).forEach(([x,y,z],i)=>{if(hypot(x-b.x,y-b.y-.9,z-b.z)<1.9&&!q.won.lights.includes(id+':'+i))env.earn(q,'lights',id+':'+i)});
    for(const o of R.secrets||[])if(far(o,b)<o.r&&!q.won.finds.includes(id+':'+o.id)&&env.earn(q,'finds',id+':'+o.id))env.say(q,{k:'found',name:o.name});
    if(T%144===0&&q.hp<HEARTS&&T>(q.safeT||0)&&(R.shrines.some(([x,y,z])=>hypot(x-b.x,y-b.y,z-b.z)<4)||R.hearth&&hypot(R.hearth[0]-b.x,R.hearth[1]-b.y,R.hearth[2]-b.z)<6.5)){q.hp++;env.say(q,{k:'hp',hp:q.hp,why:'heal'})}
    const g=R.portals.find(o=>hypot(b.x-o.x,b.z-o.z)<4&&abs(b.y-o.y)<3);if(!g)q.armed=true;else if(q.armed&&hypot(b.x-g.x,b.z-g.z)<1.8){q.armed=false;env.portal(q,g.to)}      // it works again once you have stepped away
  };
  L.all=players=>{
    const T=++L.T;L.players=players;if(net)net.span=L.span;
    if(T%60===0){L.nodes.forEach((o,i)=>{if(o.left<=0&&T>=o.until){o.left=NODES[R.nodes[i][0]].hits;env.tell({k:'node',i,up:1})}});L.drops=L.drops.filter(d=>!d.gone&&d.until>T);const E=L.event;if(E&&(T>=E.until||EVENTS[E.id].step(L)===true))end();else if(!E&&T>=L.next&&R.events&&players.length)L.start(R.events[(T/120|0)%R.events.length])}
    else if(L.event?.id==='shower')EVENTS.shower.step(L);
    if(T%2)return;for(const f of L.foes)live(f,players,2*DT);
  };
  const fair=(q,f)=>well(q)&&far(q.r.p,f)<(f.hits.has(q.id)?f.F.leash*1.3:f.F.see)&&hypot(q.r.p.x-f.home.x,q.r.p.z-f.home.z)<f.F.leash&&abs(q.r.p.y-f.y)<(f.F.fly?11:5)&&!calmPlace(q.r.p);
  // whom to go for: the closest, sooner whoever has hurt it, and rather somebody no other creature is after already
  const pick=(f,l)=>{let best=null,s0=1e9;for(const q of l)if(fair(q,f)){const s=far(q.r.p,f)-4*(f.hits.get(q.id)||0)+3*L.foes.reduce((k,o)=>k+(o!==f&&o.prey===q&&o.state!==GONE?1:0),0)-(f.prey===q?2:0);if(s<s0){s0=s;best=q}}return best};
  function live(f,players,d){
    const {F}=f,age=(L.T-f.at)/120;
    if(f.state===GONE){if(!f.guest&&age>F.back&&!players.some(q=>far(q.r.p,f.home)<14)){Object.assign(f,{...f.home,y:f.home.y+(F.fly||0),vx:0,vy:0,vz:0,hp:F.hp,prey:null,goal:null});f.hits.clear();go(f,IDLE_)}return}
    if(!players.some(q=>far(q.r.p,f)<75)){f.vx=f.vy=f.vz=0;return}
    if(L.T>=f.think||f.prey&&!fair(f.prey,f)){f.think=L.T+40;f.prey=pick(f,players);if(!f.prey&&f.hp<F.hp&&f.state===IDLE_&&age>6)f.hp=F.hp,f.hits.clear()}
    const b=f.prey?.r.p,face=(x,z)=>{f.yaw=Math.atan2(-x,-z)},toward=(x,z,v)=>{const dx=x-f.x,dz=z-f.z,l=hypot(dx,dz);if(l<.3){f.vx=f.vz=0;return true}f.vx=dx/l*v;f.vz=dz/l*v;face(dx,dz);return false};
    if(f.state===IDLE_){if(f.prey)go(f,CHASE);else if(!f.goal||toward(f.goal[0],f.goal[1],F.speed*.35)||age>5){const a=Math.random()*6.283,r=1+Math.random()*5;f.goal=[f.home.x+cos(a)*r,f.home.z+sin(a)*r];f.at=L.T}}
    else if(f.state===CHASE){if(!f.prey){f.goal=[f.home.x,f.home.z];go(f,IDLE_)}else{const l=hypot(b.x-f.x,b.z-f.z);if(L.T<f.wait&&l<F.reach+2)toward(f.x*2-b.x,f.z*2-b.z,F.speed*.4),face(b.x-f.x,b.z-f.z);else if(l>F.reach*.8)toward(b.x,b.z,F.speed);else f.vx=f.vz=0;if(l<F.reach&&L.T>=f.wait&&abs(b.y-f.y)<(F.fly?6:2.4))go(f,WARN)}}
    else if(f.state===WARN){f.vx=f.vz=0;if(b)face(b.x-f.x,b.z-f.z);if(age>F.wind){const x=b?b.x-f.x:-sin(f.yaw),z=b?b.z-f.z:-cos(f.yaw),l=hypot(x,z)||1;f.vx=x/l*F.dash;f.vz=z/l*F.dash;f.vy=F.fly?clamp((b?b.y+.7-f.y:-2)/F.len*1.3,-14,4):F.dash?3:0;f.hit=new Set();go(f,STRIKE)}}
    else if(f.state===STRIKE){for(const q of players){const p=q.r.p,dx=p.x-f.x,dz=p.z-f.z,l=hypot(dx,dz);if(f.hit.has(q))continue;if(F.move==='slam'?l<F.reach+1&&p.y-f.y<.8&&f.y-p.y<2:l<F.r+.7&&p.y<f.y+F.h&&p.y+p.h>f.y){f.hit.add(q);L.hurt(q,F.hit,dx,dz,F.push)}}
      if(age>F.len){f.wait=L.T+F.rest*120;f.vx=f.vz=0;go(f,CHASE)}}
    else if(f.state===HURT){const k=Math.exp(-3*d);f.vx*=k;f.vz*=k;if(age>.5)go(f,CHASE)}
    // move: it stops at walls and edges by itself, but a punch can throw it over one
    const thrown=f.state===HURT,x=f.x+f.vx*d,z=f.z+f.vz*d,h=groundAt(x,z,f.y+(F.fly?30:.9)),out=hypot(x-f.home.x,z-f.home.z)>F.leash+4;
    if(F.fly?free(x,f.y,z,F.h)&&!out:free(x,f.y+.5,z,F.h-.5)&&(thrown||h>f.y-1.3&&!out)){f.x=x;f.z=z}else{f.vx=f.vz=0;f.goal=null}
    if(F.fly){if(f.state!==STRIKE){const at=groundAt(f.x,f.z,f.y+1),y=(at>-90?max(at,b?b.y:-99):f.home.y)+F.fly;f.vy+=(clamp((y-f.y)*2,-6,6)-f.vy)*min(1,6*d)}f.y=max(f.y+f.vy*d,groundAt(f.x,f.z,f.y+1)+.1)}
    else{const g=groundAt(f.x,f.z,f.y+.9);f.vy-=GRAV*d;f.y+=f.vy*d;if(f.y<=g){f.y=g;f.vy=0}if(f.y<WATER)defeat(f,L.players.find(q=>f.hits.has(q.id)))}
  }
  return L;
}
