/* ---------- Life on the islands: hearts, punches, creatures, treasure, bells and events ----------
   Used by the server for everybody and by the page for the world you explore alone, so the rules are the same in both. Never loaded for a race.
   openLife(region, env) keeps one island. Every tick: one(q) for each player after they moved, then all(players).
   A player q: {id, r: runner, won: what they have found so far, hp}. env says what happens: say(q,m) to one player, near(x,y,z,m) and tell(m) to everybody,
   quest(q,id,what) begins, counts on ('more') or finishes a quest and says whether it did; count is the catalogue's.
   earn(q,kind,key,embers) returns whether it was new, more(q,n) gives embers, portal(q,to), trade(q,cost,gives,made) pays and receives in one step or not at all.
   What is built: may(q,piece) says who may take a piece away or, without a piece, add one; keep(q,piece,cost) pays for it, stores it and returns it with its number, drop(q,piece) deletes it and gives its cost back */
const HEARTS=5, BELLT=40, SPANT=60, LOOTT=40, EVERY=300, FILLS=600;           // seconds: a bell rings, the bridge of light stays, loot lies about, between two events, until a chest of the endless land is full again
/* A new creature is a new line. see: how far it notices you; leash: how far it goes from home; reach, wind: how close it comes and how long it warns you; hit: hearts; back: seconds until it returns; loot: materials
   fly: how high it hangs; keep: a distance it likes to hold; perch: waits where it was put, even on a wall; weave: turns quickly; heavy: small hits do not stop it. move is what the attack is:
   lunge, swoop: it throws itself at you. slam: everybody around it who is on the ground. shoot: shots, spread. laser: a straight line, fixed for the last moment. blink: it is suddenly behind you. burst: it blows itself up
   moves: several attacks in turn, each changing what it names */
const FOES={
  crab:{name:'Sky Crab',hp:3,r:.75,h:1,speed:5.5,see:13,leash:22,reach:4,wind:.5,hit:1,push:9,rest:1.2,back:20,embers:2,loot:{stone:1},move:'lunge',dash:13,len:.35,side:true},
  leech:{name:'Cloud Leech',hp:1,r:.5,h:.8,speed:7.5,see:9,leash:20,reach:4.5,wind:.35,hit:1,push:6,rest:.8,back:20,embers:1,loot:{plant:1},move:'lunge',dash:13,len:.4,perch:true},
  drone:{name:'Sky Drone',hp:2,r:.7,h:1,fly:2.3,speed:7,see:18,leash:28,reach:7,wind:.7,hit:1,push:8,rest:1.6,back:25,embers:2,loot:{},move:'swoop',dash:15,len:.55},
  puffer:{name:'Sky Puffer',hp:2,r:.7,h:1.2,fly:1,speed:5,see:15,leash:24,reach:3.2,wind:.95,hit:2,push:16,rest:1,back:30,embers:3,loot:{plant:1},move:'burst',dash:0,len:.1,area:4.4},
  aerobat:{name:'Aerobat',hp:3,r:.7,h:.8,fly:3.2,speed:12,see:22,leash:34,reach:9,wind:.4,hit:1,push:8,rest:.8,back:30,embers:3,loot:{cloth:1},move:'swoop',dash:22,len:.5,weave:.9},
  spitter:{name:'Platform Spitter',hp:4,r:.8,h:1.5,speed:2.5,see:22,leash:18,reach:18,wind:.8,hit:1,push:6,rest:1.7,back:35,embers:4,loot:{plant:3},move:'shoot',shots:1,shot:{kind:'orb',speed:13,g:9,r:.45,disc:10},len:.3,keep:9},
  sharpshooter:{name:'Sky Sharpshooter',hp:4,r:.6,h:1.7,speed:4.5,see:28,leash:20,reach:24,wind:1,hit:1,push:8,rest:1.6,back:35,embers:4,loot:{crystal:1},move:'shoot',shots:1,shot:{kind:'bolt',speed:26,r:.3},len:.3,keep:12},
  hunter:{name:'Wind Hunter',hp:6,r:.7,h:1.3,speed:10,see:20,leash:30,reach:8,wind:.45,hit:1,push:10,rest:.7,back:40,embers:5,loot:{cloth:1,crystal:1},move:'lunge',dash:25,len:.32,weave:.5},
  mantis:{name:'Air Mantis',hp:5,r:.8,h:1.2,fly:6.5,speed:8,see:18,leash:28,reach:5,wind:.6,hit:2,push:9,rest:2,back:40,embers:5,loot:{plant:2,crystal:1},move:'swoop',dash:9,len:.55,perch:true},
  hawk:{name:'Thermal Hawk',hp:6,r:.9,h:1,fly:4.5,speed:11,see:30,leash:42,reach:17,wind:.8,hit:1,push:15,rest:2,back:40,embers:5,loot:{plant:2},move:'swoop',dash:27,len:.8},
  wisp:{name:'Spiral Wisp',hp:5,r:.6,h:1.6,speed:4,see:20,leash:26,reach:13,wind:1.1,hit:1,push:8,rest:1.4,back:45,embers:6,loot:{stardust:1},move:'blink',dash:11,len:.3},
  golem:{name:'Sky Golem',hp:16,r:1.4,h:2.8,speed:3.6,see:15,leash:14,reach:4,wind:1,hit:2,push:16,rest:1.5,back:70,embers:12,loot:{stone:5,crystal:2},move:'slam',dash:0,len:.25,heavy:true},
  sentinel:{name:'Sky Sentinel',hp:14,r:1.1,h:2.4,speed:2.8,see:26,leash:16,reach:22,wind:1.4,hit:2,push:9,rest:1.9,back:70,embers:12,loot:{metal:4,ingot:1},move:'laser',dash:0,len:.35,heavy:true,keep:10},
  wyvern:{name:'Obsidian Wyvern',hp:70,r:2.4,h:2.2,fly:5.5,speed:10,see:48,leash:60,reach:20,wind:1,hit:2,push:16,rest:1.8,back:240,embers:40,loot:{stardust:5,crystal:8,ingot:2},heavy:true,boss:true,move:'swoop',dash:26,len:.95,
    shot:{kind:'fire',speed:22,r:.5},moves:[{},{move:'shoot',shots:5,spread:.2,reach:26,wind:1.1,len:.4,hit:1},{},{move:'shoot',shots:9,spread:.35,reach:26,wind:1.3,len:.4,hit:1}]},
  colossus:{name:'Tempest Colossus',hp:60,r:2.3,h:4.6,speed:4,see:26,leash:24,reach:6,wind:1.1,hit:2,push:18,rest:1.5,back:240,embers:35,loot:{stone:12,metal:6,ingot:3,stardust:2},heavy:true,boss:true,move:'slam',dash:0,len:.3,
    shot:{kind:'rock',speed:17,g:14,r:.6},moves:[{},{move:'shoot',shots:3,spread:.3,reach:24,wind:1,len:.35,hit:1,push:12},{wind:.8,reach:7},{move:'shoot',shots:7,spread:.24,reach:24,wind:1.3,len:.35,hit:1,push:12}]},
  queen:{name:'Hollow Queen',hp:80,r:1.1,h:3.5,speed:5,see:30,leash:30,reach:22,wind:1.2,hit:1,push:12,rest:1.3,back:240,embers:45,loot:{stardust:6,cloth:4,crystal:6},heavy:true,boss:true,move:'shoot',dash:0,len:.35,shots:14,spread:.449,
    shot:{kind:'bolt',speed:15,r:.3},moves:[{},{move:'blink',dash:15,len:.35,reach:18,hit:2},{move:'slam',reach:7,wind:1,hit:2,push:16}]},
};
const IDLE_=0, CHASE=1, WARN=2, STRIKE=3, HURT=4, GONE=5;
/* A new event is a new entry. begin and step get the island's life; it ends by itself after secs, or when step returns true */
const EVENTS={
  shower:{name:'Ember shower',text:'Embers are falling all over the island',secs:60,step(L){if(L.T%150===0)L.rain()}},
  swarm:{name:'Drone swarm',text:'Drones are coming up from below. Drive them off together',secs:90,begin(L){L.guests(4)},step:L=>!L.foes.some(f=>f.guest&&f.state!==GONE)},
};
function openLife(id,env){
  const R=ISLANDS[id], DEEP_=land?land.DEEP-4:WATER, far=(a,b)=>hypot(a.x-b.x,a.y-b.y,a.z-b.z), L={T:0,foes:[],drops:[],shots:[],discs:[],bells:(R.bells||[]).map(()=>0),span:[0,0],nodes:land?new Map():(R.nodes||[]).map(([k])=>({left:NODES[k].hits,until:0})),event:null,next:EVERY*120,players:[]};let n=0;
  const foe=(type,x,y,z,o)=>{const F=FOES[type];return {id:'f'+ ++n,type,F,home:{x,y,z},x,y:y+(F.fly||0),z,yaw:0,vx:0,vy:0,vz:0,hp:F.hp,state:IDLE_,at:0,wait:0,think:n*7%60,goal:null,prey:null,hits:new Map(),turn:0,perched:!!F.perch,...o}};
  for(const [type,x,y,z] of R.foes||[])L.foes.push(foe(type,x,y,z));
  /* The endless land has no lists: what stands near a point is asked of its cells. lairs: the creatures of each cell that somebody is, or was, close to. A cell nobody is near keeps
     its creatures here, wounds and all, but they take no time; one whose creatures are all well is forgotten, because making it again gives the same ones */
  const G=land, AWAKE=200, ASLEEP=250, KEPT=600, lairs=new Map(), lids=new Map(), shrinesBy=o=>{if(!G)return R.shrines;const s=G.shrineAt(o.x,o.z);return [[s.x,s.y,s.z]]}, nodeOf=i=>G?G.node(i):R.nodes?.[i], chestOf=i=>G?G.chest(i):R.chests?.[i], nodeState=i=>{let o=G?L.nodes.get(i):L.nodes[i];if(!o)L.nodes.set(i,o={left:NODES[nodeOf(i)[0]].hits,until:0});return o};
  const nodesBy=b=>{if(!G)return (R.nodes||[]).map((q,i)=>[i,q]);const l=[];for(const c of new Set([[-9,-9],[9,-9],[-9,9],[9,9]].map(([x,z])=>G.cellAt(b.x+x,b.z+z))))c.nodes.forEach((q,k)=>l.push([G.idOf(c,k),q]));return l};
  function wake(players){
    const C=G.CELL,near=new Set(),r=Math.ceil(AWAKE/C);
    for(const q of players){const {x,z}=q.r.p,a=Math.round(x/C),b=Math.round(z/C);for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++)if(hypot((a+i)*C-x,(b+j)*C-z)<AWAKE)near.add((a+i)+','+(b+j))}
    let few=max(10,L.T<9?1e4:0);for(const k of near)if(!lairs.has(k)&&few-->0){const [a,b]=k.split(',').map(Number),c=G.cell(a,b);lairs.set(k,{x:a*C,z:b*C,on:true,foes:c.foes.map(([type,x,y,z],i)=>foe(type,x,y,z,{id:'f'+G.idOf(c,i)}))})}
    L.foes=[];for(const [k,o] of lairs){o.on=near.has(k)||o.on&&players.some(q=>hypot(q.r.p.x-o.x,q.r.p.z-o.z)<ASLEEP);if(o.on)L.foes.push(...o.foes);else if(o.foes.every(f=>f.state===GONE?L.T-f.at>f.F.back*120:f.hp===f.F.hp))lairs.delete(k)}
    if(lairs.size>KEPT*max(1,players.length))for(const [k,o] of lairs)if(!o.on){lairs.delete(k);if(lairs.size<=KEPT)break}}
  const go=(f,s)=>{f.state=s;f.at=L.T}, well=q=>q.hp>0&&!q.out, calmPlace=o=>shrinesBy(o).some(([x,y,z])=>hypot(o.x-x,o.z-z)<7&&abs(o.y-y)<5), inRing=o=>R.ring&&hypot(o.x-R.ring.x,o.z-R.ring.z)<R.ring.r&&abs(o.y-R.ring.y)<4;
  const drop=(kind,x,y,z,from=0,many=1)=>{const d={id:++n,kind,...(many>1&&{n:many}),x:+x.toFixed(2),y:+y.toFixed(2),z:+z.toFixed(2),until:L.T+LOOTT*120};if(L.drops.length>120)L.drops.shift();L.drops.push(d);env.tell({k:'drop',d,from})};
  L.state=q=>({hp:q.hp,nodes:G?Object.fromEntries([...L.nodes].filter(([,o])=>o.left<=0).map(([i])=>[i,0])):L.nodes.map(o=>o.left>0?1:0),lids:[...lids.keys()],drops:L.drops,discs:L.discs,bells:L.bells,span:L.span,event:L.event&&{id:L.event.id,until:L.event.until},...D?.state(q)});
  L.rain=()=>{const l=R.shower;for(let i=0;i<9;i++){const [x0,x1,z0,z1]=l[Math.random()*l.length|0],x=x0+Math.random()*(x1-x0),z=z0+Math.random()*(z1-z0),y=groundAt(x,z,90);if(y>-6)return drop('ember',x,y,z,14)}};
  L.guests=k=>{const [x,y,z]=R.den;for(let i=0;i<k;i++)L.foes.push(foe('drone',x+cos(i*2.4)*5,y,z+sin(i*2.4)*5,{guest:true}))};
  L.start=id=>{const E=EVENTS[id];L.event={id,until:L.T+E.secs*120};env.tell({k:'event',id,until:L.event.until});E.begin?.(L)};
  const end=()=>{L.event=null;L.next=L.T+EVERY*120;L.foes=L.foes.filter(f=>!f.guest);env.tell({k:'event',id:null})};
  /* Harm. A dash, a slide or a dive at the right moment avoids it; so does having been hit just now */
  L.hurt=(q,hearts,dx,dz,push)=>{const b=q.r.p;if(!well(q)||L.T<(q.safeT||0))return false;if(b.dashT>0||b.slide||b.dive){if(L.T>(q.slip||0)){q.slip=L.T+60;env.say(q,{k:'dodge'})}return false}
    const l=hypot(dx,dz)||1;q.hp=max(0,q.hp-hearts);q.safeT=L.T+150;Object.assign(b,{vx:dx/l*push,vz:dz/l*push,vy:6,ground:false,wallrun:false,dashT:-1,ride:null});env.near(b.x,b.y+1,b.z,{k:'pow',w:'ouch',to:q.id});
    if(!q.hp){q.out=L.T+190;b.down=1.6}env.say(q,{k:'hp',hp:q.hp,why:'hit'});return true};
  /* What a creature shows: its state, and for one with several attacks also which one comes next */
  L.look=f=>f.state+8*(f.F.moves?f.turn%f.F.moves.length:0);
  /* Things in flight, from creatures and from players: {kind, x,y,z, vx,vy,vz, g: how it falls, r, hit, from: a creature or a player, life: seconds, disc: leaves a platform for that many seconds} */
  L.shoot=o=>{const s={g:0,...o,id:++n,until:L.T+(o.life||2.5)*120};L.shots.push(s);const r=v=>+v.toFixed(2);env.near(s.x,s.y,s.z,{k:'shot',s:{id:s.id,kind:s.kind,x:r(s.x),y:r(s.y),z:r(s.z),vx:r(s.vx),vy:r(s.vy),vz:r(s.vz),g:s.g,by:s.from.id,back:s.back}});return s};
  const wallAt=(x,y,z)=>boxes.some(b=>x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1&&y>b.y0&&y<b.y1)||!!G&&G.solid(x,y,z);
  const touches=(q,x,y,z,r)=>{const b=q.r.p;return hypot(b.x-x,b.z-z)<r+.42&&y>b.y-r&&y<b.y+b.h+r};
  function flying(s,players,d){
    boxesNear(s.x,s.z);
    const steps=Math.ceil(hypot(s.vx,s.vy,s.vz)*d/.28)||1,k=d/steps;s.vy-=s.g*d;
    if(s.back){const b=s.q.r.p;if(!s.home&&L.T>=s.until-300+s.back){s.home=true;s.hits.clear()}if(s.home){const dx=b.x-s.x,dy=b.y+1.1-s.y,dz=b.z-s.z,l=hypot(dx,dy,dz),v=min(40,hypot(s.vx,s.vy,s.vz)+30*d);if(l<1.2||!players.includes(s.q)||s.q.out)return landed(s);s.vx=dx/l*v;s.vy=dy/l*v;s.vz=dz/l*v}}
    for(let i=0;i<steps;i++){s.x+=s.vx*k;s.y+=s.vy*k;s.z+=s.vz*k;if(!s.home&&wallAt(s.x,s.y,s.z)){if(!s.back)return landed(s);s.home=true;s.hits.clear();return}
      if(s.q){for(const f of L.foes)if(f.state!==GONE&&!s.hits.has(f)&&hypot(f.x-s.x,f.z-s.z)<f.F.r+s.r&&s.y>f.y-s.r-.25&&s.y<f.y+f.F.h+s.r+.25){if(s.splash)return landed(s);s.hits.add(f);wound(f,s.q,s.hit,s.push,s.vx,s.vz,s.hit>=5);if(!s.back)return landed(s)}
        for(const o of rivals(s.q))if(!s.hits.has(o)&&touches(o,s.x,s.y,s.z,s.r)){if(s.splash)return landed(s);s.hits.add(o);L.hurt(o,hearts(s.hit),s.vx,s.vz,min(14,s.push));if(!s.back)return landed(s)}continue}
      for(const q of players)if(well(q)&&touches(q,s.x,s.y,s.z,s.r)&&L.hurt(q,s.hit,s.vx,s.vz,s.push))return landed(s)}
    if(L.T>=s.until||s.y<DEEP_)landed(s)}
  function landed(s){s.done=true;if(s.splash)blast(s.q,s.x-s.vx*.012,s.y-s.vy*.012,s.z-s.vz*.012,s.splash,s.hit,s.push);env.near(s.x,s.y,s.z,{k:'shotend',id:s.id,x:+s.x.toFixed(2),y:+s.y.toFixed(2),z:+s.z.toFixed(2)});
    if(s.disc&&s.y>DEEP_&&L.discs.length<12){const from=L.T+(env.lag||1),o={id:s.id,x:Math.round(s.x*2)/2,y:Math.round((max(s.y,groundAt(s.x,s.z,s.y+1))+.7)*4)/4,z:Math.round(s.z*2)/2,from,to:from+s.disc*120};L.discs.push(o);discAt(o);env.tell({k:'disc',o})}}
  function defeat(f,q){go(f,GONE);for(const q of L.players)if(f.hits.has(q.id)){if(!q.won.beat.includes(f.type))env.earn(q,'beat',f.type);for(const k in q.won.quest){const D=QUESTS[k]?.down;if(D?.[0]===f.type&&q.won.quest[k]<=D[1]&&!q.won.done.includes(k))env.quest(q,k,'more')}}env.near(f.x,f.y+.6,f.z,{k:'pow',w:'down',by:q?.id});const y=groundAt(f.x,f.z,f.y+1);if(y<DEEP_+1)return;let a=0;const all=(kind,k)=>{for(let i=0;i<k;i++,a++)drop(kind,f.x+cos(a*2.4)*(.9+a*.06),y,f.z+sin(a*2.4)*(.9+a*.06))};all('ember',f.F.embers);for(const [k,n] of Object.entries(f.F.loot))all(k,n);if(Math.random()<.4||f.F.heavy)drop('heart',f.x,y,f.z)}
  /* Harm to a creature. push: how hard it is thrown; firm: enough to stop a heavy one. A creature that was just stopped is not stopped again at once, so nothing can be held still by a quick weapon */
  function wound(f,q,n,push,dx,dz,firm,fist){
    f.hp-=n;f.hits.set(q.id,(f.hits.get(q.id)||0)+n);env.near(f.x,f.y+f.F.h*.6,f.z,{k:'pow',w:'hit',by:q.id,n,a:q.r.p.arm|0});if(f.hp<=0)return defeat(f,q);
    if(f.F.heavy&&!firm||!fist&&L.T<(f.poise||0))return;f.poise=L.T+(f.F.heavy?400:95);const k=f.F.heavy?5:push,l=hypot(dx,dz)||1;Object.assign(f,{vx:dx/l*k,vz:dz/l*k,vy:f.F.fly?2:5,fixed:null});go(f,HURT)}
  const sight=(a,b)=>{const l=hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]),n=Math.ceil(l/.4);for(let i=1;i<n;i++)if(wallAt(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n,a[2]+(b[2]-a[2])*i/n))return false;return true}, mid=f=>[f.x,f.y+f.F.h/2,f.z], hearts=n=>n>=5?2:1;
  /* Which way a blow throws: mostly the way it was struck, a little away from where it came from. Two who rush at each other are side by side by the time they touch,
     so the line between them says nothing. What stands behind the blow, as with a blast all round, is thrown straight away */
  const along=(dx,dz,vx,vz)=>{const d=hypot(dx,dz)||1,v=hypot(vx,vz)||1,x=dx/d,z=dz/d,a=vx/v,b=vz/v;return x*a+z*b<-.2&&d>1?[x,z]:[a+x*.35,b+z*.35]};
  const rivals=q=>inRing(q.r.p)?L.players.filter(o=>o!==q&&well(o)&&inRing(o.r.p)):[];      // players can only hit each other inside the ring
  /* The moment an attack lands. The runner's own simulation says when; who is hit, and how hard, is only ever decided here */
  function blow(q,M){
    const b=q.r.p,fx=-sin(b.look),fz=-cos(b.look),eye=[b.x,b.y+1,b.z];if(M.shot)return fire(q,M);if(M.area)return blast(q,b.x,b.y+.6,b.z,M.area,M.hit,M.push);
    const at=(o,r,h)=>{const dx=o.x-b.x,dz=o.z-b.z,d=hypot(dx,dz);return d-r<M.reach&&o.y-b.y<2.6+(M.reach-2.7)*.4&&b.y-o.y<h+.8&&(d<1||(dx*fx+dz*fz)/d>M.cone)?[dx,dz]:null};
    for(const f of [...L.foes])if(f.state!==GONE){const d=at(f,f.F.r,f.F.h);if(d&&sight(eye,mid(f)))wound(f,q,M.hit,M.push,...along(...d,fx,fz),M.hit>=5)}
    if(M.dig&&D)D.mine(q,M);else if(M.cast)fish(q);else{for(const [i,[,x,y,z]] of nodesBy(b))if(at({x,y,z},.6,2))chip(q,i,min(2,M.hit)*(M.dig||1));D?.bash(q,min(3,M.hit),M.reach-.6)}
    for(const o of rivals(q)){const d=at(o.r.p,.4,1.7);if(d)L.hurt(o,hearts(M.hit),...along(...d,fx,fz),min(14,M.push))}}
  function blast(q,x,y,z,r,n,push){                   // everything around a point, unless a wall is between
    D?.blast(q,x,y,z,r*.7,n);for(const f of [...L.foes])if(f.state!==GONE&&hypot(f.x-x,f.y+f.F.h/2-y,f.z-z)-f.F.r<r&&sight([x,y+.3,z],mid(f)))wound(f,q,n,push,f.x-x,f.z-z,n>=4);
    for(const o of rivals(q)){const p=o.r.p;if(hypot(p.x-x,p.y+.8-y,p.z-z)<r)L.hurt(o,hearts(n),p.x-x,p.z-z,min(14,push))}}
  /* Where the crosshair of a player points: along the view from behind their shoulder, to the first wall, or to a creature close to that line */
  function aimAt(q){const b=q.r.p,s=-b.fy,c=Math.sqrt(max(0,1-s*s)),t=Math.asin(clamp(s,-1,1))+.14,o=t<0?t*.55:t,X=b.x+sin(b.look)*cos(o)*6.5,Y=b.y+2.2+sin(o)*6.5,Z=b.z+cos(b.look)*cos(o)*6.5;let x,y,z;
    for(let k=7;k<62;k+=.4){x=X-sin(b.look)*c*k;y=Y-s*k;z=Z-cos(b.look)*c*k;if(wallAt(x,y,z)||y<DEEP_)break;const f=L.foes.find(f=>f.state!==GONE&&hypot(f.x-x,f.y+f.F.h/2-y,f.z-z)<f.F.r+.55);if(f)return mid(f)}return [x,y,z]}
  function fire(q,M){
    const b=q.r.p,S=M.shot,k=M.grow?b.pow:0,hit=M.hit+Math.round((M.grow||0)*k),v=S.speed+(S.grow||0)*k,[tx,ty,tz]=aimAt(q),o={kind:S.kind,r:S.r,hit,push:M.push+k*8,from:q,q,hits:new Set(),splash:S.splash,back:S.back&&Math.round(S.back*120),g:S.g||0};
    if(S.rain){for(let i=0;i<S.n;i++){const a=i*2.4,r=S.rain*Math.sqrt((i+.5)/S.n);L.shoot({...o,hits:new Set(),x:tx+cos(a)*r,y:ty+11+i*1.3,z:tz+sin(a)*r,vx:0,vy:-S.speed,vz:0})}return}
    const x=b.x-sin(b.look)*.6,y=b.y+1.15,z=b.z-cos(b.look)*.6,dx=tx-x,dy=ty-y,dz=tz-z,l=hypot(dx,dy,dz)||1,h=hypot(dx,dz)/l*v,a0=Math.atan2(dx,dz),n=S.n||1;
    for(let i=0;i<n;i++){const a=a0+(i-(n-1)/2)*(S.spread||0);L.shoot({...o,hits:new Set(),x,y,z,vx:sin(a)*h,vz:cos(a)*h,vy:dy/l*v+o.g*min(1,l/v)/2})}}
  function strike(q){                                 // shortcut: no rewind to what the player saw, the reach is generous instead; rewind if far-away players miss often
    const b=q.r.p,fx=-sin(b.yaw),fz=-cos(b.yaw),n=hypot(b.vx,b.vz)>14||b.dive||b.dashT>-.2?2:1,at=(o,r,h)=>{const dx=o.x-b.x,dz=o.z-b.z,d=hypot(dx,dz);return d-r<2.7&&o.y-b.y<2.6&&b.y-o.y<h+.6&&(d<1.2||(dx*fx+dz*fz)/d>.3)?along(dx,dz,fx,fz):null};
    for(const f of L.foes){if(f.state===GONE)continue;const d=at(f,f.F.r,f.F.h);if(!d)continue;wound(f,q,n,11+n*3,...d,n>1,true)}
    for(const [i,[,x,y,z]] of nodesBy(b))if(at({x,y,z},.6,2))chip(q,i,n);D?.bash(q,n,2);
    for(const o of rivals(q)){const d=at(o.r.p,.4,1.7);if(d)L.hurt(o,n,...d,10)}
  }
  /* Materials: a few blows and what it holds lies on the ground, for whoever walks over it */
  function chip(q,i,n=1){
    const o=nodeState(i),[kind,x,y,z]=nodeOf(i),N=NODES[kind];if(o.left<=0)return;o.left-=n;if(G)o.until=L.T+N.back*120;env.near(x,y+.8,z,{k:'pow',w:'chip',i,by:q.id});if(o.left>0)return;
    o.until=L.T+N.back*120;env.tell({k:'node',i,up:0});let a=i;for(const [item,k] of Object.entries(N.gives))for(let j=0;j<k;j++,a+=2.4)drop(item,x+cos(a)*.9,y,z+sin(a)*.9)}
  const D=G&&openGather({L,G,env,drop,chip,nodesBy,nodeState,lids});
  L.fellFor=(q,id,n)=>D?.hit(q,id,n);L.settle=o=>D?.settle(o);
  /* Making things, at the right station: one that belongs to the island or one that somebody built */
  const spots=()=>[...(R.stations||[]).map(([kind,x,y,z])=>({kind,x,y,z})),...(net?.pieces||[]).filter(o=>PIECES[o.kind].station).map(o=>({kind:PIECES[o.kind].station,x:o.x/2,y:o.y/4,z:o.z/2}))];
  L.at=q=>new Set(spots().filter(o=>far(o,q.r.p)<4.5).map(o=>o.kind));
  L.craft=(q,id)=>{const C=CRAFTS.find(c=>c.id===id);if(!C||!well(q))return;const no=why=>env.say(q,{k:'nocraft',why});if(!L.at(q).has(C.at))return no(`You need a ${STATIONS[C.at]} for that`);
    if(C.made&&q.won.made.includes(C.made))return no('You have this already');if(C.after&&!q.won.made.includes(C.after))return no(`Make the ${CRAFTS.find(c=>c.id===C.after).name.replace(/ \(.*/,'').toLowerCase()} first`);if(C.item&&(q.won.bag[C.item[0]]||0)+C.item[1]>STACK)return no('Your bag is full of those');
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
  /* Taking on a quest, or handing it in: beside the person who gives it, and only when it is time for that */
  L.quest=(q,k)=>{const Q=Object.hasOwn(QUESTS,k)&&QUESTS[k],o=Q&&Q.at===id&&R.people.find(o=>o.name===Q.who);if(!o||!well(q)||far(o,q.r.p)>6.5)return;const {s}=questOf(k,q.won,env.count);if(s==='new'&&env.quest(q,k,'begin'))env.say(q,{k:'quest',id:k});else if(s==='ready'&&env.quest(q,k,'finish'))env.say(q,{k:'quest',id:k,done:1})};
  /* Fishing: the line goes out, some seconds later something bites, and only then is it worth pulling. When that is, and what it was, nobody hears before it happens */
  const reel=(q,m)=>{q.line=null;env.near(q.r.p.x,q.r.p.y,q.r.p.z,{k:'line',by:q.id});env.say(q,{k:'reel',...m})};
  function fish(q){
    const b=q.r.p,o=q.line;if(!well(q)||L.T<(q.pick||0))return;q.pick=L.T+30;
    const R_=TOOLS.rod[tierOf('rod',q.won)],odds=(f,i)=>f[land?2:1]*(i===1||i===2?R_.luck:1);
    if(!o){const at=castAt(b);if(!at)return ARMS[b.arm]==='rod'&&env.say(q,{k:'nodig',why:'Stand still beside water to cast'});q.line={bite:L.T+(240+Math.random()*600)*R_.wait|0,x:b.x,z:b.z,on:false};return env.near(b.x,b.y,b.z,{k:'line',by:q.id,at:at.map(v=>+v.toFixed(2))})}
    if(!o.on)return reel(q,{early:1});let r=Math.random()*FISH.reduce((s,f,i)=>s+odds(f,i),0);const [k]=FISH.find((f,i)=>(r-=odds(f,i))<0)||FISH[0];if((q.won.bag[k]||0)>=STACK)return reel(q,{full:k});env.trade(q,{},{[k]:1});reel(q,{got:k})}
  /* What F does to a thing on the island. The caller has checked nothing: distance and state are checked here */
  L.use=(q,kind,i)=>{
    if(kind==='fish')return fish(q);
    if(kind==='node'){const N=nodeOf(i);if(N&&well(q)&&L.T>=(q.pick||0)&&far({x:N[1],y:N[2],z:N[3]},q.r.p)<3.4){q.pick=L.T+48;chip(q,i)}return}
    const o=kind==='chest'?chestOf(i):kind==='bell'?R.bells?.[i]:null,b=q.r.p;if(!o||!well(q)||far(o,b)>3.8)return;
    if(kind==='chest'&&G){                            // a chest out here is for whoever comes first, and fills again after a while. So which ones a player has opened is not kept, only how many
      if(lids.has(i))return;lids.set(i,L.T+FILLS*120);env.tell({k:'lid',i,up:1});const n=q.won.chests.filter(k=>k.startsWith(id+':')).length;if(n<5)env.earn(q,'chests',id+':'+n);      // they count for what chests unlock, which is never more than five; there is no end of chests here
      env.say(q,{k:'opened',i});const rare=hypot(o.x,o.z)>1300,l=['ember','ember','ember','ember','ember','ember','heart',...(rare?['ember','ember','ember','ember','ingot','stardust','crystal','crystal']:['plank','cloth','crystal'])];l.forEach((k,j)=>drop(k,o.x+cos(j*2.4)*(1.1+j*.07),o.y,o.z+sin(j*2.4)*(1.1+j*.07)));return}
    if(kind==='chest'){if(q.won.chests.includes(id+':'+i))return;if(o.sealed&&L.T>=L.span[1])return env.say(q,{k:'sealed'});if(env.earn(q,'chests',id+':'+i,o.embers||10))env.say(q,{k:'opened',i})}
    else{if(L.T<L.bells[i]||L.T<L.span[1])return;L.bells[i]=L.T+BELLT*120;if(L.bells.every(t=>t>L.T)){L.span=[L.T+36,L.T+SPANT*120];if(net)net.span=L.span}env.tell({k:'bells',i,bells:L.bells,span:L.span})}};
  L.one=q=>{
    const T=L.T,b=q.r.p;q.hp??=HEARTS;
    if(q.line){const o=q.line;if(q.out||hypot(b.x-o.x,b.z-o.z)>1||b.punch>0||b.mv&&ARMS[b.arm]!=='rod')reel(q,{});else if(!o.on&&T>=o.bite){o.on=true;env.say(q,{k:'bite'})}else if(T>o.bite+BITE)reel(q,{lost:1})}
    if(q.out){if(T>=q.out){q.out=0;q.hp=HEARTS;q.safeT=T+240;cp=q.r.cp;const {yaw,arm=0,cool=0,altT=0}=b;q.r.p=Object.assign(spawn(),{yaw,arm,cool,altT,prep:0,was:1});env.say(q,{k:'hp',hp:q.hp,why:'back'})}return}
    if(b.punch>(q.fist||0))q.swing=T+9;q.fist=b.punch;if(q.swing&&T>=q.swing){q.swing=0;strike(q)}
    const M=b.arm&&b.mv&&ATTACKS[ARMS[b.arm]][b.mv];if(M&&(b.mvT!==q.mvT||b.mv!==q.mv)&&M.at.includes(b.mvT))blow(q,M);q.mvT=b.mvT;q.mv=b.mv;
    if(T%12)return;
    let got=null;const bag=q.won.bag;
    for(const d of L.drops)if(!d.gone&&hypot(d.x-b.x,d.z-b.z)<1.8&&abs(d.y-b.y)<2.2&&(d.kind==='heart'?q.hp<HEARTS:d.kind==='ember'||(bag[d.kind]||0)+(got?.[d.kind]||0)+(d.n||1)<=STACK)){
      d.gone=true;env.tell({k:'took',id:d.id,by:q.id});if(d.kind==='ember')env.more(q,1);else if(d.kind==='heart'){q.hp++;env.say(q,{k:'hp',hp:q.hp,why:'heal'})}else{got??={};got[d.kind]=(got[d.kind]||0)+(d.n||1)}}
    if(got){env.trade(q,{},got);env.say(q,{k:'got',got})}
    (R.lights||[]).forEach(([x,y,z],i)=>{if(hypot(x-b.x,y-b.y-.9,z-b.z)<1.9&&!q.won.lights.includes(id+':'+i))env.earn(q,'lights',id+':'+i)});
    for(const o of R.secrets||[])if(far(o,b)<o.r&&!q.won.finds.includes(id+':'+o.id)&&env.earn(q,'finds',id+':'+o.id))env.say(q,{k:'found',name:o.name});
    const seen=G&&G.cellAt(b.x,b.z).wonder;if(seen&&far(seen,b)<20&&!q.won.finds.includes(id+':'+seen.kind)&&env.earn(q,'finds',id+':'+seen.kind,10))env.say(q,{k:'found',name:wonderName(seen.kind),mark:1});      // landmarks: the first of each kind counts
    if(T%144===0&&q.hp<HEARTS&&T>(q.safeT||0)&&(shrinesBy(b).some(([x,y,z])=>hypot(x-b.x,y-b.y,z-b.z)<4)||R.hearth&&hypot(R.hearth[0]-b.x,R.hearth[1]-b.y,R.hearth[2]-b.z)<6.5)){q.hp++;env.say(q,{k:'hp',hp:q.hp,why:'heal'})}
    const g=R.portals.find(o=>hypot(b.x-o.x,b.z-o.z)<4&&abs(b.y-o.y)<3);if(!g)q.armed=true;else if(q.armed&&hypot(b.x-g.x,b.z-g.z)<1.8){q.armed=false;env.portal(q,g.to)}      // it works again once you have stepped away
  };
  L.all=players=>{
    const T=++L.T;L.players=players;if(net)net.span=L.span;D?.step(players);
    if(G&&T%12===1)wake(players);
    if(T%60===0){L.nodes.forEach((o,i)=>{if((G||o.left<=0)&&T>=o.until){if(o.left<=0)env.tell({k:'node',i,up:1});if(G)L.nodes.delete(i);else o.left=NODES[R.nodes[i][0]].hits}});for(const [i,t] of lids)if(T>=t){lids.delete(i);env.tell({k:'lid',i,up:0})}L.drops=L.drops.filter(d=>!d.gone&&d.until>T);const E=L.event;if(E&&(T>=E.until||EVENTS[E.id].step(L)===true))end();else if(!E&&T>=L.next&&R.events?.length&&players.length)L.start(R.events[(T/120|0)%R.events.length])}
    else if(L.event?.id==='shower')EVENTS.shower.step(L);
    if(T%2)return;for(const f of L.foes)live(f,players,2*DT);if(L.shots.length){for(const s of L.shots)flying(s,players,2*DT);L.shots=L.shots.filter(s=>!s.done)}if(L.discs.length)L.discs=L.discs.filter(o=>o.to>T);if(G&&players.length)boxesNear(players[0].r.p.x,players[0].r.p.z);
  };
  const fair=(q,f)=>well(q)&&far(q.r.p,f)<(f.hits.has(q.id)?f.F.leash*1.3:f.F.see)&&hypot(q.r.p.x-f.home.x,q.r.p.z-f.home.z)<f.F.leash&&abs(q.r.p.y-f.y)<(f.F.boss?30:f.F.fly||f.F.keep?11:f.F.perch?8:5)&&!calmPlace(q.r.p);
  // whom to go for: the closest, sooner whoever has hurt it, and rather somebody no other creature is after already
  const pick=(f,l)=>{let best=null,s0=1e9;for(const q of l)if(fair(q,f)){const s=far(q.r.p,f)-4*(f.hits.get(q.id)||0)+3*L.foes.reduce((k,o)=>k+(o!==f&&o.prey===q&&o.state!==GONE?1:0),0)-(f.prey===q?2:0);if(s<s0){s0=s;best=q}}return best};
  const mouth=f=>[f.x-sin(f.yaw)*f.F.r,f.y+f.F.h*.62,f.z-cos(f.yaw)*f.F.r];
  function volley(f,b,A){const [x,y,z]=mouth(f),S=A.shot,at=b||{x:x-sin(f.yaw)*9,y:f.y-.5,z:z-cos(f.yaw)*9},dx=at.x-x,dz=at.z-z,l=hypot(dx,dz)||1,t=l/S.speed,a0=Math.atan2(dx,dz);
    for(let i=0;i<A.shots;i++){const a=a0+(i-(A.shots-1)/2)*(A.spread||0),aim=S.disc?.2:.9;L.shoot({kind:S.kind,x,y,z,vx:sin(a)*S.speed,vz:cos(a)*S.speed,vy:(at.y+aim-y)/t+(S.g||0)*t/2,g:S.g||0,r:S.r,hit:A.hit,push:A.push,from:f,disc:S.disc,life:S.disc?max(.3,t):3})}}
  function beam(f,b){const [x,y,z]=mouth(f),dx=b.x-x,dy=b.y+.8-y,dz=b.z-z,l=hypot(dx,dy,dz)||1;let k=0;while(k<26&&!wallAt(x+dx/l*k,y+dy/l*k,z+dz/l*k))k+=.4;return [x+dx/l*k,y+dy/l*k,z+dz/l*k].map(v=>+v.toFixed(2))}
  function nearLine(f,to,p){const [x,y,z]=mouth(f),d=[to[0]-x,to[1]-y,to[2]-z],q=[p.x-x,p.y+p.h/2-y,p.z-z],l=d[0]**2+d[1]**2+d[2]**2||1,k=clamp((q[0]*d[0]+q[1]*d[1]+q[2]*d[2])/l,0,1);return hypot(q[0]-d[0]*k,q[2]-d[2]*k)<.75&&abs(q[1]-d[1]*k)<p.h/2+.25}
  function live(f,players,d){
    const {F}=f,A=F.moves?{...F,...F.moves[f.turn%F.moves.length]}:F,age=(L.T-f.at)/120;
    if(f.state===GONE){if(!f.guest&&age>F.back&&!players.some(q=>far(q.r.p,f.home)<14)){Object.assign(f,{...f.home,y:f.home.y+(F.fly||0),vx:0,vy:0,vz:0,hp:F.hp,prey:null,goal:null,perched:!!F.perch});f.hits.clear();go(f,IDLE_)}return}
    if(G&&L.T<f.nap)return;let d_=1e9;for(const q of players)d_=min(d_,far(q.r.p,f));if(d_>=75){f.vx=f.vy=f.vz=0;f.nap=L.T+min(60,(d_-75)*2);return}      // asleep: nobody close. In the endless land it does not even look again until somebody could have come
    boxesNear(f.x,f.z);
    if(L.T>=f.think||f.prey&&!fair(f.prey,f)){f.think=L.T+40;f.prey=pick(f,players);if(!f.prey&&f.hp<F.hp&&f.state===IDLE_&&age>6)f.hp=F.hp,f.hits.clear()}
    const b=f.prey?.r.p,face=(x,z)=>{f.yaw=Math.atan2(-x,-z)},toward=(x,z,v)=>{const dx=x-f.x,dz=z-f.z,l=hypot(dx,dz);if(l<.3){f.vx=f.vz=0;return true}f.vx=dx/l*v;f.vz=dz/l*v;face(dx,dz);return false};
    if(f.state===IDLE_){if(f.prey){f.perched=false;go(f,CHASE)}else if(f.perched){f.vx=f.vz=0;return}else if(!f.goal||toward(f.goal[0],f.goal[1],F.speed*.35)||age>5){const a=Math.random()*6.283,r=1+Math.random()*5;f.goal=[f.home.x+cos(a)*r,f.home.z+sin(a)*r];f.at=L.T}}
    else if(f.state===CHASE){if(!f.prey){f.goal=[f.home.x,f.home.z];go(f,IDLE_)}else{const l=hypot(b.x-f.x,b.z-f.z);if(F.keep&&l<F.keep*.7){const u=(f.x-b.x)/(l||1),w=(f.z-b.z)/(l||1);toward(f.x+u*3,f.z+w*3,F.speed);face(b.x-f.x,b.z-f.z)}else if(L.T<f.wait&&!F.keep&&l<A.reach+2)toward(f.x*2-b.x,f.z*2-b.z,F.speed*.4),face(b.x-f.x,b.z-f.z);else if(l>A.reach*.8){toward(b.x,b.z,F.speed);if(F.weave){const k=sin(L.T*.05+f.home.x)*F.weave,x=f.vx;f.vx+=f.vz*k;f.vz-=x*k}}else f.vx=f.vz=0;if(l<A.reach&&L.T>=f.wait&&abs(b.y-f.y)<(F.fly||F.keep?F.boss?20:F.fly?F.fly+4:10:2.4)){f.fixed=null;go(f,WARN)}}}
    else if(f.state===WARN){f.vx=f.vz=0;if(b&&!f.fixed)face(b.x-f.x,b.z-f.z);
      if(A.move==='blink'&&b&&!f.fixed&&age>A.wind*.45){f.fixed=true;const x=b.x+sin(b.yaw)*2.6,z=b.z+cos(b.yaw)*2.6,g=groundAt(x,z,b.y+1);env.near(f.x,f.y+1,f.z,{k:'pow',w:'blink'});if(g>b.y-1.5&&free(x,g+.1,z,F.h)){Object.assign(f,{x,y:g,z,vy:0});face(b.x-x,b.z-z);env.near(x,g+1,z,{k:'pow',w:'blink'})}}
      if(A.move==='laser'&&b&&!f.fixed&&age>A.wind-.45){f.fixed=beam(f,b);env.near(f.x,f.y,f.z,{k:'aim',id:f.id,to:f.fixed})}
      if(age>A.wind){f.hit=new Set();const x=b?b.x-f.x:-sin(f.yaw),z=b?b.z-f.z:-cos(f.yaw),l=hypot(x,z)||1;f.vx=f.vz=0;if(A.move==='shoot')volley(f,b,A);else if(A.move==='burst'){go(f,STRIKE);env.near(f.x,f.y+.5,f.z,{k:'pow',w:'boom',r:A.area});for(const q of players){const p=q.r.p,d=hypot(p.x-f.x,p.y+.8-f.y-.5,p.z-f.z);if(d<A.area)L.hurt(q,A.hit,p.x-f.x,p.z-f.z,A.push)}f.hits.clear();return go(f,GONE)}
      else if(A.dash){f.vx=x/l*A.dash;f.vz=z/l*A.dash;f.vy=F.fly?clamp((b?b.y+.7-f.y:-2)/A.len*1.3,-14,4):3}go(f,STRIKE)}}
    else if(f.state===STRIKE){if(A.move!=='shoot')for(const q of players){const p=q.r.p,dx=p.x-f.x,dz=p.z-f.z,l=hypot(dx,dz);if(f.hit.has(q))continue;if(A.move==='slam'?l<A.reach+1&&p.y-f.y<.8&&f.y-p.y<2:A.move==='laser'?f.fixed&&nearLine(f,f.fixed,p):l<F.r+.7&&p.y<f.y+F.h&&p.y+p.h>f.y){f.hit.add(q);const v=hypot(f.vx,f.vz)>1?[f.vx,f.vz]:[-sin(f.yaw),-cos(f.yaw)];L.hurt(q,A.hit,...along(dx,dz,...v),A.push)}}
      if(age>A.len){f.wait=L.T+F.rest*(F.boss&&f.hp<F.hp/2?.55:1)*120;f.fixed=null;f.turn++;f.vx=f.vz=0;go(f,CHASE)}}
    else if(f.state===HURT){const k=Math.exp(-3*d);f.vx*=k;f.vz*=k;if(age>.5)go(f,CHASE)}
    // move: it stops at walls and edges by itself, but a punch can throw it over one
    const thrown=f.state===HURT,x=f.x+f.vx*d,z=f.z+f.vz*d,h=groundAt(x,z,f.y+(F.fly?30:.9)),out=hypot(x-f.home.x,z-f.home.z)>F.leash+4;
    if(F.fly?free(x,f.y,z,F.h)&&!out:free(x,f.y+.5,z,F.h-.5)&&(thrown||h>f.y-1.3&&!out&&!(G&&h<-.8))){f.x=x;f.z=z}else{f.vx=f.vz=0;f.goal=null}
    if(F.fly){if(f.state!==STRIKE){const at=groundAt(f.x,f.z,f.y+1),tired=f.state===CHASE&&L.T<f.wait&&f.prey,y=(at>-90?max(at,b?b.y:-99):f.home.y)+(tired?min(F.fly,1.5):F.fly);f.vy+=(clamp((y-f.y)*2,-9,6)-f.vy)*min(1,6*d)}f.y=max(f.y+f.vy*d,groundAt(f.x,f.z,f.y+1)+.1)}
    else{const g=groundAt(f.x,f.z,f.y+.9);f.vy-=GRAV*d;f.y+=f.vy*d;if(f.y<=g){f.y=g;f.vy=0}if(f.y<DEEP_)defeat(f,L.players.find(q=>f.hits.has(q.id)))}
  }
  return L;
}
