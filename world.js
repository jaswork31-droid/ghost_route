// One copy of a region of the shared world. It takes the clock and the input handling of a race; joining, leaving, ticking and snapshots are its own
const {Room}=require('./room'),{openSim,ISLANDS,THINGS,CATALOGUE}=require('./sim'),{EMOTES}=CATALOGUE,{WEAPONS,ARMS,ARMAT,KEYBITS,HELD}=THINGS;
const SNAP=6, FAR=18, NEAR=70, SIGHT=160, LOSE=175, HOLD=2e4, IDLE=60, SAVE=30*120, TALK=8, FORMED=120*120, {hypot}=Math, cm=v=>Math.round(v*100);
class World extends Room{
  constructor(hub,region,size,host=null){              // host: {pid,name} of the player whose island this is
    super(hub,{mode:'world',course:region});Object.assign(this,{region,size,host,site:host?'home:'+host.pid:region,state:'race',T:0,start:performance.now(),S:openSim(region)});
    this.S.openWorld({seed:1,mode:'world',region,pieces:ISLANDS[region].plot?hub.D.pieces(this.site).filter(o=>Object.hasOwn(this.S.PIECES,o.kind)).map(o=>[o,0]):[]});this.S.net.auth=true;
    this.life=this.S.openLife(region,{say:(s,m)=>s.pl.send(m),tell:m=>this.all(m),near:(x,y,z,m)=>{const o=JSON.stringify({...m,x:+x.toFixed(2),y:+y.toFixed(2),z:+z.toFixed(2)});for(const s of this.seats)if(s.here&&hypot(s.r.p.x-x,s.r.p.y-y,s.r.p.z-z)<NEAR)s.pl.send(o)},
      earn:(s,kind,key,embers)=>hub.earn(s.pl,kind,key,embers),more:(s,k)=>hub.embers(s.pl,k),portal:(s,to)=>hub.portal(s.pl,to),
      trade:(s,cost,gives,made)=>hub.trade(s.pl,cost,gives,made),quest:(s,k,what)=>hub.quest(s.pl,k,what),count:CATALOGUE.count,may:(s,o)=>this.may(s.pl.id,o),keep:(s,o,cost)=>hub.keep(this.site,s.pl,o,cost),drop:(s,o)=>hub.drop(o),digs:()=>hub.D.digs(),dug:b=>hub.D.dug(b),lag:36});this.sum=this.S.courseSum()}
  /* Here the buttons also hold weapons. Which one somebody has in hand is part of every input, and counts only while it is theirs */
  get mask(){return (1<<ARMAT+4)-1} get held(){return HELD|KEYBITS.atk|15<<ARMAT}
  holds(s,n){const N=ARMS[n];return !!N&&CATALOGUE.meets(WEAPONS[N].need,s.won)}
  /* On a home island its owner decides everything, and friends they trust may add pieces and take their own away. On common ground everybody adds, and your pieces are yours and those friends' */
  may(me,o){const h=this.host?.pid;if(h===me)return true;if(h)return this.hub.helps(h,me)&&(!o||o.by===me);return !o||o.by===me||this.hub.helps(o.by,me)}
  get full(){return this.seats.length>=this.size}
  add(pl,at){                                         // at: where to stand, if that is still a good place; otherwise the first shrine
    const old=this.seat(pl);if(old){old.pl=pl;old.here=false;pl.world=this;return old}if(this.full)return null;
    let id=1;while(this.seats.some(s=>s.id===id))id++;const s={id,pl,r:this.S.newRunner(),q:new Map(),at:this.T,last:[0,0,0],carry:0,margin:null,lag:0,lost:0,out:false,here:false,seen:new Map(),heard:0,act:'',actT:0,mine:'',moved:false,armed:false,spoke:0,hp:pl.hp||this.S.HEARTS,get won(){return this.pl.won},get pid(){return this.pl.id}};
    if(at&&this.S.stands(at))this.put(s,at);else{const p=s.r.p,a=Math.random()*6.283,q={x:p.x+Math.cos(a)*3,y:p.y,z:p.z+Math.sin(a)*3,yaw:0};if(this.S.stands(q))this.put(s,q)}
    s.safe=this.whereOf(s);this.seats.push(s);pl.world=this;return s}
  put(s,q){const p=s.r.p;Object.assign(p,{x:q.x,y:q.y,z:q.z,ox:q.x,oy:q.y,oz:q.z,vx:0,vy:0,vz:0,yaw:q.yaw||0,ground:true});if(this.S.goodCp(q.cp))s.r.cp=q.cp}
  whereOf(s){const p=s.r.p;return {region:this.region,x:+p.x.toFixed(2),y:+p.y.toFixed(2),z:+p.z.toFixed(2),yaw:+p.yaw.toFixed(2),cp:s.r.cp,hp:s.hp}}
  placeOf(s){return this.host&&this.host.pid!==s.pl.id?null:s.safe}      // a visit is not where you live
  who(s){return {id:s.id,pid:s.pl.id,name:s.pl.name,wear:s.pl.wear}}
  sync(pl,s){                                         // the browser has built the island: everything it needs to join in, whenever that is
    if(!s)return;const first=!s.here;Object.assign(s,{here:true,lost:0,heard:this.T,at:this.T,moved:false,mine:''});s.seen.clear();s.q.clear();
    pl.send({k:'home',mode:'world',region:this.region,seed:1,start:this.start,t:this.T,me:this.S.wire(s.r),id:s.id,players:this.seats.filter(q=>q.here).map(q=>this.who(q)),phantoms:[],rel:[],hits:[],cars:[],gates:[],done:[],bottles:[],host:this.host,pieces:this.S.net.pieces.map(o=>[o,this.S.net.built.find(b=>b.built===o.id)?.from||0]),names:this.names(),life:this.life.state(s)});
    if(first)for(const q of this.seats)if(q!==s)q.pl.send({k:'who',who:this.who(s)})}
  names(){return Object.fromEntries([...new Set(this.S.net.pieces.map(o=>o.by))].map(id=>[id,this.hub.D.player(id)?.name||'Somebody']))}
  ready(pl){this.sync(pl,this.seat(pl))}
  rename(pl){const s=this.seat(pl);if(s?.here)this.all({k:'who',who:this.who(s)})}
  input(pl,m){const s=this.seat(pl);if(!s?.here)return;super.input(pl,m);s.heard=this.T}
  leave(pl,gone){                                     // gone: the line dropped, so the seat is held for 20 s
    const s=this.seat(pl);if(!s)return;this.part(s);const at=this.placeOf(s);if(at)this.hub.savePlace(pl.id,at);
    if(gone){s.lost=Date.now();return}
    pl.hp=s.hp;this.seats=this.seats.filter(q=>q!==s);pl.world=null;for(const q of this.seats)q.seen.delete(s.id);this.all({k:'out',id:s.id});if(!this.seats.length)this.close()}
  close(){this.state='closed';this.save();for(const s of this.seats)if(s.pl.world===this)s.pl.world=null;this.seats=[];this.hub.worlds.delete(this)}
  save(){this.hub.savePlaces(this.seats.filter(s=>this.placeOf(s)).map(s=>[s.pl.id,s.safe]))}
  load(){} checkReady(){} lobby(){}
  tick(){
    const {S,T}=this;S.worldStep();
    for(const s of [...this.seats]){
      if(s.lost){if(Date.now()-s.lost>HOLD){this.leave(s.pl);if(!this.live)return;continue}}
      if(!s.here)continue;
      this.turn(s,i=>{const arm=i[0]>>ARMAT;if(arm&&!this.holds(s,arm))i=[i[0]&(1<<ARMAT)-1,i[1],i[2]];if(s.duo?.ride&&!s.duo.lead){if(i[0]&KEYBITS.jumpP)this.part(s);i=[i[0]&15<<ARMAT,i[1],i[2]]}S.runStep(s.r,i);this.life.one(s)},
        ()=>s.lost||T-s.heard>IDLE?[s.last[0]&15<<ARMAT,s.last[1],0]:[s.last[0]&this.held,s.last[1],s.last[2]]);       // silence lets go of the keys: nobody runs off an island on a dead line
      { const q=s.r.p,h=q.arm+16*q.mv+(q.hold>8?256:0)+(s.formed?512:0);if(h!==s.hand||q.mv&&q.mvT<s.handN){s.hand=h;s.handT=T}s.handN=q.mvT;if(s.formed&&!ARMS[q.arm]?.startsWith('wand')&&T-s.handT>FORMED)s.formed=false }
      const p=s.r.p;if(s.act&&!s.duo?.ride&&(!p.ground||p.punch||p.mv||hypot(p.vx,p.vz)>1.5))s.act='';
      if(s.duo&&(!s.act||s.hp<=0||s.duo.end&&T>=s.duo.end||s.duo.ride&&s.duo.lead&&(p.down>0||p.mv||p.punch||p.slide||p.dive||p.dashT>0||p.climb||p.glide||p.swim||p.wallrun||p.wslide)))this.part(s);
      if(T%12===0){if(p.ground&&S.stands(p))s.safe=this.whereOf(s)}}
    if(!this.live)return;for(const s of this.seats)if(s.duo?.ride&&s.duo.lead){const {x,y,z,ox,oy,oz,vx,vy,vz,yaw,ground}=s.r.p;Object.assign(s.duo.with.r.p,{x,y,z,ox,oy,oz,vx,vy,vz,yaw,ground})}      // who is carried is where the other one is
    this.life.all(this.seats.filter(s=>s.here&&!s.lost));
    if(T%SNAP===0)this.snapshot();if(T%SAVE===0)this.save()}
  use(pl,kind,i){const s=this.seat(pl);if(s?.here)this.life.use(s,kind,i)}
  act(pl,f){const s=this.seat(pl);if(s?.here)f(this.life,s)}
  emote(pl,id){const s=this.seat(pl),p=s?.r.p;if(s&&!s.duo&&p.ground&&hypot(p.vx,p.vz)<=1.5){s.act=id;s.actT=this.T}}
  /* Emotes for two. Holding the waiting pose is the leader's yes to whoever is close, accepting is the other's. Either of them ends it by moving, by F, by leaving or by being hit;
     a ride ends when the carrier does more than run and jump, or when the rider jumps off */
  duo(pl,pid){const l=this.near(pl,pid);if(!l)return;const [f,s]=l,D=Object.hasOwn(EMOTES,s.act)&&EMOTES[s.act][2].duo,a=s.r.p,b=f.r.p;
    if(!D||s.duo||f.duo||s.lost||f.hp<=0||b.down>0||hypot(a.x-b.x,a.z-b.z)>5||Math.abs(a.y-b.y)>1.5)return;
    const to=D.ride?{x:a.x,y:a.y,z:a.z,yaw:a.yaw}:{x:a.x-Math.sin(a.yaw)*.95,y:a.y,z:a.z-Math.cos(a.yaw)*.95,yaw:a.yaw+Math.PI};if(!this.S.stands(to))return pl.send({k:'nodig',why:'There is no room for two here'});
    const id=s.act,o={id,ride:!!D.ride,end:D.len?this.T+D.len*120:0};this.put(f,to);s.duo={...o,lead:true,with:f};f.duo={...o,lead:false,with:s};
    for(const q of [s,f]){q.act=id+(q===s?'>':'<')+q.duo.with.id;q.actT=this.T;q.pl.send({k:'duo',id,lead:q===s,with:q.duo.with.id})}}
  part(s){if(!s?.duo)return;const {with:o,ride,lead}=s.duo;for(const q of [s,o]){q.duo=null;q.act='';q.pl.send({k:'duo'})}
    if(ride){const [a,f]=lead?[s,o]:[o,s],p=a.r.p,q={x:p.x+Math.sin(p.yaw)*.8,y:p.y,z:p.z+Math.cos(p.yaw)*.8,yaw:p.yaw};if(this.S.stands(q))this.put(f,q)}}
  /* Somebody has taken the wand in hand: they are dressed by it from now on, and dance for it first if they like and stand still */
  form(pl,show){const s=this.seat(pl);if(!s?.here||ARMS[s.r.p.arm]!=='wand'||s.formed)return;s.formed=true;if(show==='transform'||show==='transformS')this.emote(pl,show)}
  near(pl,pid){const a=this.seat(pl),b=this.seats.find(s=>s.pl.id===pid&&s.here);return a&&b&&a!==b&&hypot(a.r.p.x-b.r.p.x,a.r.p.y-b.r.p.y,a.r.p.z-b.r.p.z)<TALK?[a,b]:null}
  byFire(pl){const s=this.seat(pl),h=ISLANDS[this.region].hearth,p=s?.r.p;return !!(p&&h&&hypot(p.x-h[0],p.y-h[1],p.z-h[2])<7)}
  hears(pl,far=40){const s=this.seat(pl);return s?.here?this.seats.filter(q=>q.here&&hypot(q.r.p.x-s.r.p.x,q.r.p.y-s.r.p.y,q.r.p.z-s.r.p.z)<far).map(q=>q.pl):[]}      // who is close enough to hear this player
  greet(pl,pid){const l=this.near(pl,pid);if(!l||this.T-l[0].spoke<180)return;l[0].spoke=this.T;this.emote(pl,'wave');l[1].pl.send({k:'greeted',pid:pl.id,name:pl.name})}
  /* Interest management: each player hears only of those in sight, the distant ones less often, and only of what changed.
     What was sent is written down only when the socket took it: a row lost to a clogged line is sent again */
  snapshot(){
    const {S,T}=this,rows=this.seats.filter(s=>s.here).map(s=>{const p=s.r.p,v=[s.id,cm(p.x),cm(p.y),cm(p.z),cm(p.yaw),S.poseOf(p),s.act,s.actT,s.hand|0,s.handT|0];return {id:s.id,s,p,v,held:Math.max(0,T-s.at),key:v.join()}}),
      foes=this.life.foes.map(f=>{const v=[f.id,cm(f.x),cm(f.y),cm(f.z),cm(f.yaw),this.life.look(f),f.hp,f.at];return {id:f.id,p:f,v,key:v.join()}}),all=[...rows,...foes],grid=new Map(),box=v=>Math.floor(v/LOSE);
    for(const b of all){const k=box(b.p.x)*4096+box(b.p.z);let l=grid.get(k);if(!l)grid.set(k,l=[]);l.push(b)}      // squares as wide as anybody can see, so whatever matters to a player is in the nine round them
    // creatures travel exactly like players: what they do in the place of the pose, their hearts in the place of the emote
    for(const a of rows){const {s,p}=a;if(s.lost)continue;const ps=[],gone=[],set=[],close=[],here=new Set();for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){const l=grid.get((box(p.x)+i)*4096+box(p.z)+j);if(l)close.push(...l)}
      for(const b of close){if(b===a)continue;here.add(b.id);const id=b.id,was=s.seen.get(id),d=hypot(b.p.x-p.x,b.p.y-p.y,b.p.z-p.z);
        if(d>(was?LOSE:SIGHT)){if(was)gone.push(id);continue}
        const every=d<NEAR?SNAP:FAR;if(was&&every===FAR&&(T/SNAP+(b.s?id:0))%3)continue;if(was===b.key&&!b.held)continue;ps.push([...b.v,every+64*(b.held||0)]);set.push([id,b.key])}
      for(const id of s.seen.keys())if(!here.has(id))gone.push(id);      // far off, or gone for good like the guests of an event that is over
      const now=[p.x,p.y,p.z,p.vx,p.vy,p.vz,p.dash,p.down,p.arm,p.mv,s.r.cp].join(),mine=now!==s.mine||T%120===0||s.moved;if(!mine&&!ps.length&&!gone.length&&T%24)continue;
      const head=`{"k":"w","t":${T}`+(gone.length?`,"gone":${JSON.stringify(gone)}`:'')+(s.moved?`,"start":${this.start}`:'')+`,"m":${s.margin}`+(mine?`,"mt":${s.at},"me":${JSON.stringify(S.wire(s.r))}`:'');
      if(!s.pl.send(s.pl.bin&&ps.length&&S.packSnap(head+'}',ps)||head+(ps.length?`,"ps":${JSON.stringify(ps)}`:'')+'}',true))continue;for(const [id,key] of set)s.seen.set(id,key);for(const id of gone)s.seen.delete(id);if(mine){s.mine=now;s.margin=null}s.moved=false}}
}
module.exports={World};
