/* ---------- The endless land ----------
   One seed, one land: the height of the ground and everything that stands on it follow from (seed, x, z) alone, so the server, every browser and the
   worker thread make the same land without sending any of it. Only + - * /, floor and sqrt are used for heights: every machine rounds those the same way.
   The land is made in cells of CELL metres. H holds heights every GAP metres; collision and drawing both use these triangles, so you stand on what you see.
   Landmarks and floating islands come from wonders.js: one in every block of 3 by 3 cells.
   cell: {cx, cz, H, biome, boxes, trees:[x,y,z,size,turn], rocks:[x,y,z,size,turn], nodes:[kind,x,y,z], foes:[kind,x,y,z], chest, fire, shrine, wonder}
   makeLand uses nothing from outside itself but makeWonders, because the worker gets it as text */
function makeLand(seed,gates=[]){                    // gates: boxes that always stand in the first cell
  const CELL=64, GAP=2, N=CELL/GAP, W=N+1, BLOCK=4, EDGE_=30000, cells=new Map(), sets=new Map(), shrines=new Map(), wonders=makeWonders(), {floor,sqrt,imul}=Math, abs=Math.abs, min=Math.min, max=Math.max;
  const dice=s=>()=>{s=s+0x6D2B79F5|0;let t=imul(s^s>>>15,1|s);t=t+imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
  const hash=(a,b,c)=>{let h=imul(a,374761393)+imul(b,668265263)+imul(c^seed,1274126177)|0;h=imul(h^h>>>13,1103515245);h=imul(h^h>>>15,1597334677);return (h^h>>>16)>>>0};
  const ease=(a,b,v)=>{v=min(1,max(0,(v-a)/(b-a)));return v*v*(3-2*v)}, D=.7071067811865476, GX=[1,-1,0,0,D,D,-D,-D], GZ=[0,0,1,-1,D,-D,D,-D];
  function noise(x,z,k){                             // smooth noise, about -1 to 1
    const i=floor(x),j=floor(z),u=x-i,v=z-j,g=(a,b)=>{const h=hash(i+a,j+b,k)&7;return GX[h]*(u-a)+GZ[h]*(v-b)},s=u*u*u*(u*(u*6-15)+10),t=v*v*v*(v*(v*6-15)+10),a=g(0,0),b=g(1,0),c=g(0,1),d=g(1,1);
    return ((a+(b-a)*s)*(1-t)+(c+(d-c)*s)*t)*1.5}
  // what kind of country this is: how much of each of BIOMES, 0 to 1, together 1
  function mix(x,z){const t=noise(x/760+3.1,z/760-7.7,11)*1.5,m=noise(x/610-1.3,z/610+5.2,12)*1.5,frost=ease(-.24,-.46,t),mesa=ease(.24,.46,t),e=ease(-.12,.18,m),r=1-frost-mesa;return [r*(1-e),r*e,frost,mesa]}
  function raw(x,z){                                 // the ground before anything is levelled for a camp or a shrine
    const r=sqrt(x*x+z*z);if(r>=EDGE_)return -7.5;
    const wx=x+noise(x/95,z/95,1)*16,wz=z+noise(x/95+40,z/95-40,2)*16,b=mix(x,z),c=noise(wx/520,wz/520,3)*1.35+.3;      // bent coordinates keep the hills from looking like noise
    let h=noise(wx/170,wz/170,4)*13+noise(wx/64,wz/64,5)*4.4+noise(x/23,z/23,6)*1.1+noise(x/9,z/9,7)*.28;const q=1-abs(noise(wx/330,wz/330,8));
    h+=5+c*9+q*q*q*44*ease(.1,.75,c)*(1-b[3]);
    if(b[3]>0){const f=(h+c*11)/7,k=floor(f),s=(k+ease(.44,.56,f-k))*7+noise(x/11,z/11,9)*.35;h+=(s-h)*b[3]}     // sandstone: steps of 7 m, one good climb each
    if(h<0)h*=.8;h=max(-7.5,min(82,h));const far=ease(28,110,r);h=4+(h-4)*far;return r>EDGE_-400?h+(-7.5-h)*ease(EDGE_-400,EDGE_-40,r):h}
  // one shrine in every block of 4 by 4 cells, at the first dry spot of a few tries. Block 0,0 has it where everybody arrives
  const blockOf=(x,z)=>[floor((floor(x/CELL+.5)+2)/BLOCK),floor((floor(z/CELL+.5)+2)/BLOCK)];
  function shrine(gx,gz){
    const key=gx+','+gz;let s=shrines.get(key);if(s)return s;const r=dice(hash(gx,gz,21)),code=(gx&255)<<8|gz&255;
    if(!gx&&!gz)s={x:0,z:0,y:4};else for(let i=0;i<8;i++){const cx=gx*BLOCK-2+floor(r()*BLOCK),cz=gz*BLOCK-2+floor(r()*BLOCK),x=cx*CELL+floor(r()*17)-8,z=cz*CELL+floor(r()*17)-8,y=raw(x,z);s={x,z,y:max(1.5,floor(y*4)/4)};if(y>1.5&&y<40)break}
    s.code=code;s.cell=floor(s.x/CELL+.5)+','+floor(s.z/CELL+.5);if(shrines.size>4000)shrines.clear();shrines.set(key,s);return s}
  const shrineAt=(x,z)=>shrine(...blockOf(x,z)), shrineOf=code=>shrine(code<<16>>24,code<<24>>24);
  // the cell of a block of 3 by 3 that has the landmark, and which one it is. Not where a shrine is. The first one, in sight of where everybody arrives, is always a giant tree on the ground
  function wonderIn(cx,cz){
    const a=floor((cx+1)/3),b=floor((cz+1)/3),k=hash(a,b,41)%9;if(!a&&!b)return cx===0&&cz===-1?'tree':null;const mine=(cx+1-a*3)+(cz+1-b*3)*3;
    for(let i=0;i<9;i++){const n=(k+i)%9,x=a*3-1+n%3,z=b*3-1+floor(n/3);if(shrine(...blockOf(x*CELL,z*CELL)).cell===x+','+z)continue;if(n!==mine)return null;
      if(hash(a,b,42)%16===0)return 'ring';const m=mix(x*CELL,z*CELL);return wonders.HOME[m.indexOf(max(...m))][(((a*4+b*7+hash(0,0,43))%10)+10)%10]}
    return null}
  const KINDS_=[['tree','tree','bush','bush','rock'],['tree','tree','bush','rock','ore'],['rock','geode','ore','tree','geode'],['rock','ore','rock','bush','ore']];
  const EASY=[['crab','leech'],['puffer','leech'],['drone','crab'],['spitter','crab']], MID=[['spitter','drone'],['hunter','puffer'],['wisp','drone'],['sharpshooter','aerobat']], HARD=[['mantis','hunter'],['hunter','wisp'],['sentinel','wisp'],['golem','sharpshooter']];
  function make(cx,cz){
    const x0=cx*CELL-CELL/2,z0=cz*CELL-CELL/2,H=new Float32Array(W*W),r=dice(hash(cx,cz,31)),boxes=[],trees=[],rocks=[],nodes=[],foes=[];
    for(let j=0;j<W;j++)for(let i=0;i<W;i++)H[j*W+i]=raw(x0+i*GAP,z0+j*GAP);
    const key=cx+','+cz,mx=cx*CELL,mz=cz*CELL,m=mix(mx,mz),biome=m.indexOf(max(...m)),out=sqrt(mx*mx+mz*mz),s=shrine(...blockOf(mx,mz)),holy=s.cell===key,seen=out<EDGE_-900&&wonderIn(cx,cz),o={cx,cz,key,H,biome,boxes,trees,rocks,nodes,foes,chest:null,fire:null,shrine:holy?s:null,wonder:null};
    const at=(x,z)=>sample(H,x-x0,z-z0),steep=(x,z)=>max(abs(at(x+1,z)-at(x-1,z)),abs(at(x,z+1)-at(x,z-1)))/2,round=v=>floor(v*4+.5)/4;
    const put=(kind,x,z,w,l,y0,y1,more)=>{const b={x0:x-w/2,x1:x+w/2,y0,y1,z0:z-l/2,z1:z+l/2,kind,ref:'p'+key+'/'+boxes.length,...more};boxes.push(b);return b};
    const level_=(x,z,y,flat,soft)=>{for(let j=0;j<W;j++)for(let i=0;i<W;i++){const X=x0+i*GAP-x,Z=z0+j*GAP-z,d=sqrt(X*X+Z*Z);if(d<soft)H[j*W+i]=y+(H[j*W+i]-y)*ease(flat,soft,d)}};
    let fx=mx+floor(r()*13)-6,fz=mz+floor(r()*13)-6,keep=0;const u=r(),fy=raw(fx,fz),foesOf=out<420?EASY:out<1300?MID:HARD,kind=k=>foesOf[biome][k%2];
    if(holy){fx=s.x;fz=s.z;keep=key==='0,0'?30:9;if(key!=='0,0')level_(fx,fz,s.y,6,14);if(key==='0,0'){for(const [a,b,h] of [[-14,-10,5],[14,-10,3.4],[-14,10,2.6],[14,12,4.4]])put('ruin',a,b,1.4,1.4,3,4+h);gates.forEach((b,i)=>boxes.push({...b,ref:'pgate'+i}))}}
    else if(seen){                                     // a landmark: on ground that can be levelled for it, or else in the sky, clear of the highest hill below
      let lo=1e9,hi=-1e9;for(let j=0;j<W;j++)for(let i=0;i<W;i++){const h=H[j*W+i];lo=min(lo,h);hi=max(hi,h)}const mid=round(raw(mx,mz)),[,sky,deep]=wonders.KINDS[seen],first=!cx&&cz===-1,air=!first&&(sky===2||sky===1&&(mid<1.5||hi-lo>15||r()<.45)),y=air?floor(max(hi,0))+deep+4+floor(r()*6):max(1.5,mid);
      fx=mx;fz=mz;keep=air?0:20;if(!air)level_(mx,mz,y,18,30);const w=o.wonder=wonders.build(seen,{x:mx,y,z:mz,air,r,ground:(x,z)=>at(x,z)});
      for(const [x,z,w_,l,y0,y1] of w.boxes)put('ruin',x,z,w_,l,y0,y1,{hush:true});nodes.push(...w.nodes);w.foes.forEach(([x,y,z],i)=>{if(out>200)foes.push([kind(i),x,y,z])});o.chest=w.chest;o.fire=w.fire;w.boxes=w.nodes=w.foes=null}
    else if(fy<.8&&u>.1||fy>62){keep=0}                  // open water, or a high ridge: nothing is built there
    else if(u<.17){                                  // a camp: broken walls round a fire, and whoever lives in them
      const y=max(1.5,round(fy)),n=2+floor(r()*2)+(out>700?1:0);keep=15;level_(fx,fz,y,11,19);o.fire=[fx,y,fz];
      for(let i=0,a=floor(r()*4);i<4;i++,a++){const q=a%4,side=q<2?1:-1,l=3+floor(r()*5),h=1.4+floor(r()*5)*.7;if(r()<.8)q%2?put('ruin',fx+side*9,fz+floor(r()*5)-2,1.2,l,y-1,y+h):put('ruin',fx+floor(r()*5)-2,fz+side*9,l,1.2,y-1,y+h)}
      for(let i=0;i<n;i++){const [a,b]=[[5,3],[-5,-3],[4,-5],[-4,5],[0,6]][i];foes.push([kind(i),fx+a,y,fz+b])}if(r()<.6)o.chest={x:fx+(r()<.5?6:-6),y,z:fz+(r()<.5?6:-6)}}
    else if(u<.29){                                  // stones that hang in the air, one jump apart, with a chest on the last
      const n=6+floor(r()*5),turn=r()<.5?1:-1,y=max(1.5,round(fy));keep=6;level_(fx,fz,y,4,10);let q=floor(r()*4),X=fx,Z=fz,Y=y;
      for(let i=0;i<n;i++){const w=i===n-1?6:2.5+floor(r()*4)*.5,[a,b]=[[1,0],[0,1],[-1,0],[0,-1]][q],d=w/2+3.6+r()*1.4,side=floor(r()*5)-2;X+=a*d+b*side;Z+=b*d+a*side;if(abs(X-mx)>24){X=mx+(X>mx?24:-24);q+=turn}if(abs(Z-mz)>24){Z=mz+(Z>mz?24:-24);q+=turn}if(i%2)q+=turn;q=(q+8)%4;
        Y=max(Y+1.5,at(X,Z)+2.5);const b_=put('slab',X,Z,w,w,Y-1.1,Y);if(boxes.some(e=>e!==b_&&e.x1>b_.x0&&e.x0<b_.x1&&e.z1>b_.z0&&e.z0<b_.z1&&abs(e.y1-b_.y1)<4)){boxes.pop();continue}if(i===n-1)o.chest={x:X,y:Y,z:Z}}
      const l=boxes.at(-1);if(l&&!o.chest)o.chest={x:(l.x0+l.x1)/2,y:l.y1,z:(l.z0+l.z1)/2}}
    else if(u<.36){                                  // a tower to climb, in two stages
      const y=max(1.5,round(fy)),h=6+floor(r()*2);keep=9;level_(fx,fz,y,7,14);put('ruin',fx,fz,7,7,y-1,y+h);put('ruin',fx+1.5,fz+1.5,4,4,y+h,y+h+5.5);nodes.push([biome===2?'geode':'flower',fx+1.5,y+h+5.5,fz+1.5]);if(out>300)foes.push(['leech',fx+3.8,y+h-2,fz])}
    else if(u<.42){                                  // a long wall to run along
      const y=max(1.5,round(fy)),x_=r()<.5;keep=8;level_(fx,fz,y,6,12);x_?put('ruin',fx,fz,34,1.4,y-6,y+7):put('ruin',fx,fz,1.4,34,y-6,y+7);if(r()<.5)o.chest={x:fx+(x_?0:3),y,z:fz+(x_?3:0)}}
    else if(u<.47&&out>300){const y=max(1.5,round(fy));keep=11;level_(fx,fz,y,8,16);foes.push([out>1500&&u>.462?['wyvern','colossus','queen'][floor(u*1e6)%3]:biome>1?'golem':'sentinel',fx,y,fz]);nodes.push(['ore',fx+5,y,fz+4],['geode',fx-5,y,fz-4])}
    // what grows and lies about, on ground that is dry and not steep, clear of whatever was built
    const spot_=()=>{const x=x0+3+r()*(CELL-6),z=z0+3+r()*(CELL-6),y=at(x,z);return y>1&&y<58&&steep(x,z)<.75&&!((x-fx)*(x-fx)+(z-fz)*(z-fz)<keep*keep)&&!boxes.some(b=>x+1.6>b.x0&&x-1.6<b.x1&&z+1.6>b.z0&&z-1.6<b.z1)?[x,y,z]:null};
    const wood=noise(mx/210+9,mz/210,14)*1.6+[.35,.75,.05,-.45][biome];
    for(let i=0,n=max(0,floor(4+wood*24));i<n;i++){const q=spot_();if(!q)continue;const size=.8+r()*.75;trees.push([...q,size,r()*6.28]);put('trunk',q[0],q[2],.7*size,.7*size,q[1]-1,q[1]+3.4*size,{hush:true})}
    for(let i=0,n=2+floor(r()*[3,3,6,8][biome]);i<n;i++){const q=spot_();if(!q)continue;const size=r()<.3?1.5+r()*1.6:.35+r()*.6;rocks.push([...q,size,r()*6.28]);if(size>1)put('boulder',q[0],q[2],size*1.5,size*1.5,q[1]-1,q[1]+size*.85,{hush:true})}
    for(let i=0,n=floor(r()*3.4);i<n;i++){const q=spot_();if(q)nodes.push([KINDS_[biome][floor(r()*5)],...q])}
    if(!foes.length&&!holy&&r()<.22&&out>90){const q=spot_();if(q)foes.push([kind(floor(r()*2)),...q])}
    if(!o.chest&&!holy&&r()<.025){const q=spot_();if(q)o.chest={x:q[0],y:q[1],z:q[2]}}
    return o}
  function sample(H,x,z){                            // the height of the triangle under a point of a cell
    x/=GAP;z/=GAP;let i=floor(x),j=floor(z);i=i<0?0:i>N-1?N-1:i;j=j<0?0:j>N-1?N-1:j;const u=x-i,v=z-j,k=j*W+i,b=H[k+1],c=H[k+W];return u+v<1?H[k]+u*(b-H[k])+v*(c-H[k]):H[k+W+1]+(1-u)*(c-H[k+W+1])+(1-v)*(b-H[k+W+1])}
  /* Made when first asked for, forgotten when too many are kept: making it again gives the same cell */
  function cell(cx,cz){const key=cx+','+cz;let o=cells.get(key);if(o)return o;return give(make(cx,cz))}
  function give(o){if(cells.size>=L.room)for(const k of cells.keys()){cells.delete(k);if(cells.size<L.room*.9)break}cells.set(o.key,o);return o}
  const cellAt=(x,z)=>cell(floor(x/CELL+.5),floor(z/CELL+.5));
  let lx=1e9,lz=0,lc=null;                           // most questions in a row are about the same cell
  function h(x,z){const cx=floor(x/CELL+.5),cz=floor(z/CELL+.5);if(cx!==lx||cz!==lz){lc=cell(cx,cz);lx=cx;lz=cz}return sample(lc.H,x-cx*CELL+CELL/2,z-cz*CELL+CELL/2)}
  function around(x,z){                              // every box within at least 32 m of here: the only ones collision has to look at
    const a=floor(x/32),b=floor(z/32),key=a+','+b;let l=sets.get(key);if(l)return l;l=[];const X=a*32+16,Z=b*32+16,R=48,c0=floor((X-R)/CELL+.5),c1=floor((X+R)/CELL+.5),d0=floor((Z-R)/CELL+.5),d1=floor((Z+R)/CELL+.5);
    for(let j=d0;j<=d1;j++)for(let i=c0;i<=c1;i++)for(const q of cell(i,j).boxes)if(q.x1>X-R&&q.x0<X+R&&q.z1>Z-R&&q.z0<Z+R)l.push(q);
    if(sets.size>600)sets.clear();sets.set(key,l);return l}
  // numbers for things in cells, as they are sent: 12 bits for each side of the cell and 4 for which one
  const idOf=(o,k)=>((o.cx+2048)*4096+o.cz+2048)*16+k, cellOf=id=>{const n=floor(id/16);return Number.isInteger(id)&&id>=0&&n<16777216&&abs(floor(n/4096)-2048)<=EDGE_/CELL&&abs(n%4096-2048)<=EDGE_/CELL?cell(floor(n/4096)-2048,n%4096-2048):null};
  const L={seed,gates,CELL,GAP,N,EDGE:EDGE_,BLOCK,room:2500,cells,cell,give,make,h,mix,raw,around,cellAt,shrine,shrineAt,shrineOf,blockOf,idOf,cellOf,
    node:id=>cellOf(id)?.nodes[id%16], foe:id=>cellOf(id)?.foes[id%16], chest:id=>id%16?null:cellOf(id)?.chest||null,
    slope(x,z){return [(h(x+.4,z)-h(x-.4,z))/.8,(h(x,z+.4)-h(x,z-.4))/.8]}};
  return L}
let land=null;                                       // the land that is under us now, or null anywhere else
const CLIFF={kind:'cliff',ref:'pland',x0:0,x1:0,z0:0,z1:0,y0:-1e3,y1:1e3}, EARTH={kind:'earth',y0:-1e3,y1:0}, LEAFY={kind:'leaf'}, BOUNCY={kind:'canopy'}, STEEP=1.55;      // a slope of more than 57 degrees is a wall
/* Hills. Up to MILD you run as on the flat; from there every step uphill is slower; past SLIP (42 degrees, where the ground turns to bare rock) there is no foothold and you slide down */
const MILD=.35, SLIP=.9, hillAt=()=>{if(p.y>land.h(p.x,p.z)+.05)return null;const [a,b]=land.slope(p.x,p.z),l=hypot(a,b);return l>MILD?{x:a/l,z:b/l,l}:null};
function onHill(H,inp,wish){                         // running on one: true when this took the place of running on the flat
  const up=inp.wx*H.x+inp.wz*H.z;if(!p.slip){if(up<=0||!wish||p.slide)return false;const k=(H.l-MILD)/(SLIP-MILD)*up;steer(inp.wx,inp.wz,RUN*(1-.72*k),90,9+50*k);return true}
  const f=max(0,up);steer(inp.wx-H.x*f,inp.wz-H.z*f,wish?RUN*.6:0,wish?16:3,0);      // you can steer across it, never up it
  const v=p.vx*H.x+p.vz*H.z,pull=v>0?70:v>-20?18:0;p.vx-=H.x*pull*DT;p.vz-=H.z*pull*DT;return true}
/* skid: slipped, and not yet standing again. Until then nothing gains height on the hill: not steering in the air, not a dash, not a jump off the rock */
function skidding(inp){
  if(p.swim||p.ground&&!p.slip)p.skid=0;else if(p.slip)p.skid=1;if(!p.skid||p.ground)return inp;const [a,b]=land.slope(p.x,p.z),l=hypot(a,b);if(l<MILD||p.y>land.h(p.x,p.z)+6)return inp;
  const x=a/l,z=b/l,cut=(u,v,down)=>{const k=u*x+v*z;return k>0?[u-x*(k+down),v-z*(k+down)]:[u,v]},[wx,wz]=cut(inp.wx,inp.wz,.6),[fx,fz]=cut(inp.fx,inp.fz,0),v=p.vx*x+p.vz*z;if(v>0){p.vx-=x*v;p.vz-=z*v}return {...inp,wx,wz,fx,fz,fy:min(inp.fy,0)}}
const boxesNear=(x,z)=>{if(land)boxes=land.around(x,z)};
const spotOf=i=>{if(!land)return checkpoints[i]||checkpoints[0];const s=land.shrineOf(i|0);return [s.x,s.y,-s.z]}, goodCp=i=>Number.isInteger(i)&&i>=0&&i<(land?65536:checkpoints.length);
/* Walking on it. Called by step() after each sideways move and after the vertical one */
function landSide(ax,v,d){
  const g=land.h(p.x,p.z);if(g<=p.y)return;const k=ax==='x'?0:1,s=land.slope(p.x,p.z)[k]*Math.sign(d);
  if(s<STEEP&&g-p.y<.6){p.y=g;if(p.vy<0&&p.ground)p.vy=0;return}
  p[ax]-=d;const n=d>0?-1:1,was=p[v];p[v]=0;p.wall={b:CLIFF,g:null,nx:k?0:n,nz:k?n:0};p.wallT=.15;
  if((p.dashT>0||p.dive)&&!p.ground){const o=k?'vx':'vz';p[o]=clamp(hypot(was,p[o]),21,VCAP)*(Math.sign(p[o])||-1);p.vy=clamp(p.vy,-9,7);p.dashT=0;p.dive=false;p.stuck=p.wslide=true}}
function landDown(on,wasGround,wasRide){
  if(on)return on;const into=domeInto();if(into){p.y=into.y;if(p.vy>0)return null;return into.soft?BOUNCY:LEAFY}
  const near_=wasGround&&!wasRide&&p.vy<=0&&p.vy>-1.5?.3:0,g=land.h(p.x,p.z),t=p.vy<=0&&domeAt(p.x,p.z,max(p.oy,p.y)+(wasGround?.6:.05));
  if(t&&t.y>g&&p.y<=t.y+near_){p.y=t.y;return t.soft?BOUNCY:LEAFY}if(p.y>g+near_)return null;
  const [a,b]=land.slope(p.x,p.z),l=hypot(a,b);if(p.vy>0&&p.y>=g)return null;p.y=max(p.y,g);
  if(l>STEEP){p.y=g;p.wall={b:CLIFF,g:null,nx:abs(a)>abs(b)?-Math.sign(a):0,nz:abs(a)>abs(b)?0:-Math.sign(b)};p.wallT=.15;const up=max(0,(p.vx*a+p.vz*b)/l);p.vx-=a/l*(up+18*DT);p.vz-=b/l*(up+18*DT);p.vy=max(p.vy,-6);p.skid=1;return null}      // too steep to stand on: you slide off, and may still jump away
  if(p.vy>0)return null;p.y=g;EARTH.y1=g;return EARTH}
