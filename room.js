// One race. The server's word is final: it runs everybody's physics from their key presses, decides every clash, ghost and finish.
const {openSim,COURSES}=require('./sim'),{STAGES}=require('./progress');
const LANE=1.3, GRACE=360, SHIELD=360, KEEP=25*120, LAGMAX=60, BACKLOG=480, WAIT=60, SNAP=6, GOAL=3, BUMP=5, SPARE=10, {hypot}=Math;
const STYLE={jump:1,slidejump:3,walljump:3,dash:2,dive:2,bounce:5};
const cm=v=>Math.round(v*100);
class Room{
  get mask(){return 1023|1023<<18} get held(){return this.S.HELD}      // the buttons a race knows and the thumb stick (STICKAT), and which of them are held rather than pressed
  constructor(hub,o){Object.assign(this,{hub,mode:o.mode,course:o.course,code:o.code||null,quick:!!o.quick,two:false,solo:!!o.solo,rival:o.rival||null,phantomsFrom:o.phantoms||[],seats:[],viewers:new Set(),state:'lobby',T:0,born:Date.now(),host:null})}
  get live(){return this.state==='race'}
  add(pl){                                            // a seat belongs to a player, not to a connection: they may drop and come back
    if(this.state!=='lobby'||this.seats.length>=8)return false;
    const id=[1,2,3,4,5,6,7,8].find(i=>!this.seats.some(s=>s.id===i));this.seats.push({id,pl,ready:false});this.host??=pl.id;this.lobby();return true}
  seat(pl){return this.seats.find(s=>s.pl.id===pl.id)}
  all(m){const s=typeof m==='string'?m:JSON.stringify(m);for(const q of this.seats)q.pl.send(s);for(const v of this.viewers)v.send(s)}
  lobby(){if(this.state==='lobby')this.all({k:'room',mode:this.mode,course:this.course,code:this.code,quick:this.quick,solo:this.solo,two:this.two,host:this.host,players:this.seats.map(s=>({id:s.id,pid:s.pl.id,name:s.pl.name,rating:Math.round(s.pl.rating),spare:this.earned(s)}))})}
  earned(s){return !!this.code&&this.hub.caps(s.pl.id)>=SPARE}               // the second bottle is earned by catching ghosts, and only used where the host allows it
  leave(pl,gone){                                     // gone: the line dropped. During a race the seat is held for 20 s
    this.viewers.delete(pl);const s=this.seat(pl);if(!s)return;
    if(this.live&&gone&&!s.r.finished){s.lost=Date.now();return}
    if(this.live){s.out=true;this.all({k:'out',id:s.id});this.checkEnd();if(this.seats.every(q=>q.out))this.close();return}
    this.seats=this.seats.filter(q=>q!==s);if(!this.seats.length)return this.close();if(this.host===pl.id)this.host=this.seats[0].pl.id;this.lobby();if(this.state==='load')this.checkReady()}
  close(){this.state='closed';for(const v of this.viewers)v.room=null;for(const s of this.seats)if(s.pl.room===this)s.pl.room=null;this.hub.rooms.delete(this)}
  load(){if(this.state!=='lobby')return;this.state='load';this.loadBy=Date.now()+45e3;for(const s of this.seats){s.ready=false;this.hub.depart?.(s.pl)}this.all({k:'load',course:this.course,mode:this.mode})}
  ready(pl){const s=this.seat(pl);if(this.live){if(s||this.viewers.has(pl))this.sync(pl,s);return}if(s&&this.state==='load'){s.ready=true;this.checkReady()}}
  checkReady(){if(this.state==='load'&&this.seats.length&&(this.seats.every(s=>s.ready)||Date.now()>this.loadBy))this.begin()}
  begin(){
    const c=COURSES[this.course];this.S=openSim(this.course,{fx:n=>this.style(n),track:on=>this.feats(on)});this.S.openWorld({seed:c.seed,mode:this.mode});this.state='race';this.T=-420;this.start=performance.now()+3500;this.nextId=1;this.first=0;this.finishers=[];
    this.S.net.auth=true;this.S.net.onHit=(n,vx,vz)=>this.all({k:'hit',h:[n.id,n.k.t,n.k.x,n.k.z,vx,vz]});
    this.phantoms=this.mode==='hunt'?this.hunted(c):this.phantomsFrom.map((h,i)=>({id:101+i,...h}));
    this.seats.forEach((s,i)=>Object.assign(s,{r:this.S.newRunner((i-(this.seats.length-1)/2)*LANE),q:new Map(),at:0,last:[0,0,0],carry:0,margin:null,lag:20,past:[],bottle:null,spare:null,slots:this.two&&this.earned(s)?2:1,shield:0,caps:0,frags:0,style:0,chain:0,trickAt:-999,trickIs:'',lost:s.pl.on?0:Date.now(),out:false,t:null,apart:new Set()}));
    for(const s of this.seats)this.sync(s.pl,s);for(const v of this.viewers)this.sync(v,null);
  }
  hunted(c){                                          // loops cut from the house runs: two in every section, the shortcut ones rare
    const o=[];c.starts.forEach((d,i)=>['high','cut'].forEach((route,j)=>{const r=c.bots[route];if(!r)return;let a=0;while(-r[a*5+2]<d+14+j*22&&a<r.length/5-80)a++;o.push({id:101+o.length,name:j?'Rare ghost':'Wild ghost',rare:!!j,loop:true,off:i*37,back:0,r:r.slice(a*5,(a+70)*5)})}));
    return o}
  sync(pl,s){                                         // everything needed to join in, at the start or halfway
    const n=this.S.net,on=this.T>0;if(s)s.at=Math.max(0,this.T);
    pl.send({k:'race',mode:this.mode,course:this.course,seed:n.seed,start:this.start,t:Math.max(0,this.T),me:s&&this.S.wire(s.r),id:s?s.id:0,goal:GOAL,code:this.code,
      players:this.seats.filter(q=>!q.out).map(q=>({id:q.id,pid:q.pl.id,name:q.pl.name,wear:q.pl.wear,pb:this.hub.pb(q.pl.id,this.course)})),phantoms:this.phantoms,
      rel:n.rel.map(g=>this.ghostOf(g)),hits:this.S.crowd.filter(q=>q.k&&this.T-q.k.t<900).map(q=>[q.id,q.k.t,q.k.x,q.k.z,0,0]),cars:on?this.S.carState():null,gates:this.S.gateState(),done:this.finishers.map(q=>[q.id,q.t]),bottles:s?[s.bottle,s.spare].filter(Boolean).map(b=>({kind:b.kind,name:b.name,until:b.until})):[]});
    if(s)s.lost=0}
  ghostOf(g){return {id:g.id,by:g.by,of:g.of,name:g.name,kind:g.kind,t0:g.t0,r:g.r}}
  input(pl,m){
    const s=this.seat(pl),T=this.T;if(!this.live||!s||s.out||!Number.isInteger(m.t)||!Array.isArray(m.i)||m.i.length%3||m.i.length>360||!m.i.every(Number.isInteger))return;
    const n=m.i.length/3,end=m.t+n-1;for(let j=0;j<n;j++){const t=m.t+j,i=[m.i[j*3]&this.mask,m.i[j*3+1]&65535,Math.max(-15e3,Math.min(15e3,m.i[j*3+2]))];
      if(t>s.at){if(t<=T+BACKLOG)s.q.set(t,i)}else if(t>T-2*WAIT)s.carry|=i[0]&~this.held}       // too late for its own tick: a press still counts, one tick later
    s.margin=Math.min(s.margin??999,m.t-T);if(Number.isInteger(m.v))s.lag=Math.max(0,Math.min(LAGMAX,end-m.v))}      // how far behind their own runner this player sees the others
  /* A runner only moves on keys their player really pressed. If those are late, the runner waits for them, up to WAIT ticks, and then catches up tick by tick in the world as it was.
     Guessing instead means taking it back later, and the player sees that as being flung about. f runs one tick; idle says what to press once waiting is over */
  turn(s,f,idle){
    const {S,T}=this;let back=false;while(s.at<T&&this.live){const t=s.at+1;let i=s.q.get(t);if(i){s.q.delete(t);s.last=i}else if(!s.lost&&T-t<WAIT)break;else i=idle();
      if(s.carry){i=[i[0]|s.carry,i[1],i[2]];s.carry=0}if(t<T){S.worldAt(t);back=true}s.at=t;f(i,t)}
    if(back)S.worldAt(T)}
  run(now){
    if(this.state==='load')return this.checkReady();if(!this.live)return;
    const stood=!this.stood&&now-this.ran>60;this.ran=now;this.stood=stood;if(stood)return;      // the whole server stood still: read what arrived meanwhile before going on. Never twice in a row, or a server that is always slow would never go on
    const to=Math.floor((now-this.start)*.12);for(let n=0;this.T<to&&this.live;n++){if(n>BACKLOG){this.start+=(to-this.T)/.12;for(const s of this.seats)s.moved=true;for(const v of this.viewers)v.moved=true;break}this.T++;if(this.T>0)this.tick()}}   // a stalled server slows the race down rather than skipping it, and tells everybody the new clock: without that they stay ahead of it for good, and nothing they press counts
  tick(){
    const {S,T}=this;S.worldStep();
    for(const s of this.seats){if(s.out)continue;if(s.lost&&Date.now()-s.lost>2e4){this.leave(s.pl);if(!this.live)return;continue}
      const q=s.r;if(q.finished)s.at=T;else this.turn(s,(i,t)=>{if(q.finished)return;
        this.cur=s;S.runStep(q,i);this.cur=null;if(s.bottle&&T>s.bottle.until){s.bottle=s.spare;s.spare=null;this.all({k:'empty',by:s.id})}if(i[0]&S.KEYBITS.ghostP&&s.bottle&&q.p.down<=0)this.release(s,i[1]/65536*Math.PI*2);if(q.finished)s.end=t},()=>s.lost?[0,s.last[1],0]:[s.last[0]&S.HELD,s.last[1],s.last[2]]);
      const p=q.p;s.past[T%128]=[p.x,p.y,p.z,p.vx,p.vz,p.h];
      if(q.finished&&s.t===null)this.finish(s);
      if(this.mode==='hunt'&&s.t===null&&s.frags>=GOAL&&p.ground&&Math.abs(p.y-6.6)<.05&&Math.abs(p.x)<3.4&&Math.abs(p.z-(6-S.finish))<3.4){q.finished=true;this.finish(s)}}
    if(T>GRACE)this.clashes();
    if(T%SNAP===0)this.snapshot();
    if(T>240*120||this.first&&T>this.first+(this.mode==='hunt'?240:30*120))this.end();else this.checkEnd()}
  checkEnd(){if(this.live&&this.seats.every(s=>s.out||s.t!==null)&&this.seats.some(s=>!s.out))this.end()}
  /* Ghost capture. You must run into them: the hit goes to whoever closes in faster. Where the other one was is judged by what the attacker saw at that moment (lag compensation) */
  clashes(){
    const {T,S}=this;
    for(const a of this.seats){const p=a.r.p;if(a.out||a.t!==null||p.down>0)continue;const full=a.bottle&&(a.slots<2||a.spare);
      for(const b of [...this.seats,...this.phantoms]){const ph=!b.pl;if(a===b||ph&&full)continue;let x,y,z,vx,vz,h=1.7;
        if(ph){const g=S.phantomAt(b,T),w=S.phantomAt(b,T-6);if(!g||!w)continue;({x,y,z}=g);vx=(x-w.x)*20;vz=(z-w.z)*20}
        else{if(b.out||b.t!==null||T<b.shield)continue;const g=b.past[(T-a.lag)%128];if(!g)continue;[x,y,z,vx,vz,h]=g}
        const dx=x-p.x,dz=z-p.z,d=hypot(dx,dz),touch=d<1.05&&y<p.y+p.h+.15&&y+h+.15>p.y;
        if(!touch){if(d>1.6||Math.abs(y-p.y)>2.2)a.apart.add(b.id);continue}
        if(!a.apart.has(b.id))continue;
        const mine=(p.vx*dx+p.vz*dz)/(d||1),theirs=-(vx*dx+vz*dz)/(d||1);if(!ph&&(mine<=theirs||mine+theirs<1))continue;
        if(!ph&&hypot(b.r.p.x-p.x,b.r.p.z-p.z)<2.5)this.bump(a,b);if(!full)this.capture(a,b);break}}}
  bump(a,b){                                          // a small push apart along the line between them, if they really are beside each other and not only looked it: you feel it, but nobody loses the race to it
    const p=a.r.p,q=b.r.p,dx=q.x-p.x,dz=q.z-p.z,d=hypot(dx,dz),x=d>.01?dx/d:0,z=d>.01?dz/d:-1;p.vx-=x*BUMP;p.vz-=z*BUMP;q.vx+=x*BUMP;q.vz+=z*BUMP;
    a.apart.delete(b.id);b.apart.delete(a.id);this.all({k:'bump',a:a.id,b:b.id})}
  capture(a,b){
    const {S,T}=this,ph=!b.pl;let r=ph?b.r:b.r.rec,at=ph?(b.loop?Math.floor((T+b.off)%((b.r.length/5-1)*6)/6):Math.min(r.length/5-1,Math.floor(T/6))):Math.max(0,r.length/5-1-Math.round(a.lag/6));
    const [kind,i]=S.trick(r,at);const got={of:b.id,name:ph?b.name:b.pl.name,kind,r,from:Math.max(0,i-4),until:T+KEEP};if(a.bottle)a.spare=got;else a.bottle=got;a.apart.delete(b.id);a.caps++;
    if(ph&&b.loop){b.back=T+8*120;this.all({k:'back',id:b.id,back:b.back})}else if(!ph)b.shield=T+SHIELD;
    if(this.mode==='hunt'){if(ph)a.frags+=b.rare?2:1;else if(b.frags){b.frags--;a.frags++}}
    this.all({k:'bottle',by:a.id,of:b.id,name:got.name,kind,until:got.until})}
  release(s,yaw){                                     // the throw takes 30 ticks, so everybody hears of the ghost before it turns solid
    const {S,T}=this,b=s.bottle,g={id:this.nextId++,by:s.id,of:b.of,name:b.name,kind:b.kind,...S.throwClip(s.r.p,yaw,S.clipOf(b.r,b.from),T)};s.bottle=s.spare;s.spare=null;S.addGhost(g);this.all({k:'ghost',g:this.ghostOf(g)})}
  feats(on){                                          // things done on the way that unlock clothes: the same rules as in a solo run
    const s=this.cur,c=this.course;if(!s||!this.hub.earn)return;const G=s.G??={...STAGES[c],mark:(kind,k)=>this.hub.earn(s.pl,kind,k),star:i=>this.hub.earn(s.pl,'stars',c+':'+i)};G.got=s.pl.won?.sky[c]||0;this.S.feats(on,G)}
  style(name){const s=this.cur,v=STYLE[name];if(!s||!v)return;const T=this.T;if(name===s.trickIs&&T-s.trickAt<200)s.chain=1;else s.chain=T-s.trickAt<200?Math.min(10,s.chain+1):1;s.trickAt=T;s.trickIs=name;s.style+=v*s.chain}   // different moves in quick succession multiply
  finish(s){
    s.t=+((s.end||this.T)/120).toFixed(3);this.finishers.push(s);if(!this.first)this.first=this.T;
    s.won=this.hub.saveRun(this,s);this.all({k:'fin',id:s.id,t:s.t,place:1+this.finishers.filter(q=>q.t<s.t).length})}                 // no snapshot here: the others have not taken this tick yet
  snapshot(){
    const {S,T}=this,ps=this.seats.filter(s=>!s.out).map(s=>{const p=s.r.p;return [s.id,cm(p.x),cm(p.y),cm(p.z),cm(p.yaw),S.poseOf(p),s.r.cp,s.bottle?1:0,s.frags,s.t===null?0:1,s.last[1],s.last[2],Math.max(0,T-s.at)]});
    const cars=T%120===0?`,"cars":${JSON.stringify(S.carState())},"gates":${JSON.stringify(S.gateState())}`:'',head=`{"k":"s","t":${T},"ps":${JSON.stringify(ps)}${cars}`;
    for(const s of this.seats)if(!s.out&&!s.lost){if(s.pl.send(head+(s.moved?`,"start":${this.start}`:'')+`,"m":${s.margin},"mt":${s.at},"me":${JSON.stringify(S.wire(s.r))}}`,true)!==false)s.moved=false;s.margin=null}
    for(const v of this.viewers)if(v.send(head+(v.moved?`,"start":${this.start}}`:'}'),true)!==false)v.moved=false}
  end(){
    const l=this.seats.filter(s=>!s.out),far=s=>this.mode==='hunt'?s.frags*1000:-s.r.p.z;l.sort((a,b)=>(a.t??1e9)-(b.t??1e9)||far(b)-far(a));
    this.snapshot();this.state='lobby';this.hub.settle(this,l);
    this.all({k:'results',mode:this.mode,course:this.course,quick:this.quick,solo:this.solo,list:l.map((s,i)=>({id:s.id,pid:s.pl.id,name:s.pl.name,place:i+1,t:s.t,caps:s.caps,style:s.style,frags:s.frags,helped:s.r.helped,...s.won}))});
    this.seats=this.seats.filter(s=>!s.out&&!s.lost);if(!this.seats.length)return this.close();if(!this.seat({id:this.host}))this.host=this.seats[0].pl.id;this.S=null;this.lobby()}
}
module.exports={Room,GOAL,SPARE};
