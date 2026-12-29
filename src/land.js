/* ---------- The endless land ----------
   One seed, one land: the height of the ground and everything that stands on it follow from (seed, x, z) alone, so the server, every browser and the
   worker thread make the same land without sending any of it. Only + - * /, floor and sqrt are used for heights: every machine rounds those the same way.
   The land is made in cells of CELL metres. H holds heights every GAP metres; collision and drawing both use these triangles, so you stand on what you see.
   Landmarks and floating islands come from wonders.js: one in every block of 3 by 3 cells.
   cell: {cx, cz, H, biome, boxes, trees:[x,y,z,size,turn], rocks:[x,y,z,size,turn], nodes:[kind,x,y,z], foes:[kind,x,y,z], chest, fire, shrine, wonder,
          caves: the holes that reach into it, halls: what stands in the halls under it, sect: its 16 columns of rock where something is hollow, or null}
   What changes, a hole that is dug or a tree that has been felled, changes at a tick that everybody is told beforehand (see turn), so a replayed prediction finds the land as it was.
   makeLand uses nothing from outside itself but makeWonders and makeCaves, because the worker gets it as text */
function makeLand(seed,gates=[]){                    // gates: boxes that always stand in the first cell
  const CELL=64, GAP=2, N=CELL/GAP, W=N+1, BLOCK=4, EDGE_=30000, cells=new Map(), sets=new Map(), shrines=new Map(), wonders=makeWonders(), DEEP=-44, {floor,sqrt,imul}=Math, abs=Math.abs, min=Math.min, max=Math.max;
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
  const caves=makeCaves({raw,hash,dice,shrineAt,CELL});
  function make(cx,cz){
    const x0=cx*CELL-CELL/2,z0=cz*CELL-CELL/2,H=new Float32Array(W*W),r=dice(hash(cx,cz,31)),boxes=[],trees=[],rocks=[],nodes=[],foes=[];
    for(let j=0;j<W;j++)for(let i=0;i<W;i++)H[j*W+i]=raw(x0+i*GAP,z0+j*GAP);
    const key=cx+','+cz,mx=cx*CELL,mz=cz*CELL,m=mix(mx,mz),biome=m.indexOf(max(...m)),out=sqrt(mx*mx+mz*mz),s=shrine(...blockOf(mx,mz)),holy=s.cell===key,seen=out<EDGE_-900&&wonderIn(cx,cz),o={cx,cz,key,H,biome,boxes,trees,rocks,nodes,foes,chest:null,fire:null,shrine:holy?s:null,wonder:null,caves:[],halls:[]};const sys=caves.system(...blockOf(mx,mz)),X1=x0+CELL,Z1=z0+CELL;
    if(sys)o.caves=sys.prims.filter(q=>{const m=q.r+5,a=q.t?q.x:min(q.x0,q.x1),b=q.t?q.x:max(q.x0,q.x1),c=q.t?q.z:min(q.z0,q.z1),d=q.t?q.z:max(q.z0,q.z1);return b+m>x0&&a-m<X1&&d+m>z0&&c-m<Z1});
    const at=(x,z)=>sample(H,x-x0,z-z0),steep=(x,z)=>max(abs(at(x+1,z)-at(x-1,z)),abs(at(x,z+1)-at(x,z-1)))/2,round=v=>floor(v*4+.5)/4;
    const num=k=>((cx+2048)*4096+cz+2048)*256+k;let walls=192;const put=(kind,x,z,w,l,y0,y1,more)=>{const b={id:holy?0:num(walls<249?walls++:249),x0:x-w/2,x1:x+w/2,y0,y1,z0:z-l/2,z1:z+l/2,kind,ref:'p'+key+'/'+boxes.length,...more};boxes.push(b);return b};
    const level_=(x,z,y,flat,soft)=>{for(let j=0;j<W;j++)for(let i=0;i<W;i++){const X=x0+i*GAP-x,Z=z0+j*GAP-z,d=sqrt(X*X+Z*Z);if(d<soft)H[j*W+i]=y+(H[j*W+i]-y)*ease(flat,soft,d)}};
    let fx=mx+floor(r()*13)-6,fz=mz+floor(r()*13)-6,keep=0;const u=r(),fy=raw(fx,fz),foesOf=out<420?EASY:out<1300?MID:HARD,kind=k=>foesOf[biome][k%2];
    if(holy){fx=s.x;fz=s.z;keep=key==='0,0'?30:9;if(key!=='0,0')level_(fx,fz,s.y,6,14);if(key==='0,0'){for(const [a,b,h] of [[-14,-10,5],[14,-10,3.4],[-14,10,2.6],[14,12,4.4]])put('ruin',a,b,1.4,1.4,3,4+h);gates.forEach((b,i)=>boxes.push({...b,ref:'pgate'+i}))}}
    else if(seen){                                     // a landmark: on ground that can be levelled for it, or else in the sky, clear of the highest hill below
      let lo=1e9,hi=-1e9;for(let j=0;j<W;j++)for(let i=0;i<W;i++){const h=H[j*W+i];lo=min(lo,h);hi=max(hi,h)}const mid=round(raw(mx,mz)),[,sky,deep]=wonders.KINDS[seen],first=!cx&&cz===-1,air=!first&&(sky===2||sky===1&&(mid<1.5||hi-lo>15||r()<.45)),y=air?floor(max(hi,0))+deep+4+floor(r()*6):max(1.5,mid);
      fx=mx;fz=mz;keep=air?0:20;if(!air)level_(mx,mz,y,18,30);const w=o.wonder=wonders.build(seen,{x:mx,y,z:mz,air,r,ground:(x,z)=>at(x,z)});
      for(const [x,z,w_,l,y0,y1] of w.boxes)put('ruin',x,z,w_,l,y0,y1,{hush:true,id:num(255)});walls=192;nodes.push(...w.nodes);w.foes.forEach(([x,y,z],i)=>{if(out>200)foes.push([kind(i),x,y,z])});o.chest=w.chest;o.fire=w.fire;w.boxes=w.nodes=w.foes=null}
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
    const spot_=()=>{const x=x0+3+r()*(CELL-6),z=z0+3+r()*(CELL-6),y=at(x,z);return y>1&&y<58&&steep(x,z)<.75&&!((x-fx)*(x-fx)+(z-fz)*(z-fz)<keep*keep)&&!boxes.some(b=>x+1.6>b.x0&&x-1.6<b.x1&&z+1.6>b.z0&&z-1.6<b.z1)&&!(o.caves.length&&caves.carve(o.caves,x,y-1,z)<2)?[x,y,z]:null};
    const wood=noise(mx/210+9,mz/210,14)*1.6+[.35,.75,.05,-.45][biome];
    for(let i=0,n=max(0,floor(4+wood*24));i<n;i++){const q=spot_();if(!q)continue;const size=.8+r()*.75;put('trunk',q[0],q[2],.7*size,.7*size,q[1]-1,q[1]+3.4*size,{hush:true,id:num(64+trees.length)});trees.push([...q,size,r()*6.28])}
    for(let i=0,n=2+floor(r()*[3,3,6,8][biome]);i<n;i++){const q=spot_();if(!q)continue;const size=r()<.3?1.5+r()*1.6:.35+r()*.6;if(size>1)put('boulder',q[0],q[2],size*1.5,size*1.5,q[1]-1,q[1]+size*.85,{hush:true,id:num(160+rocks.length)});rocks.push([...q,size,r()*6.28])}
    for(let i=0,n=floor(r()*3.4);i<n;i++){const q=spot_();if(q)nodes.push([KINDS_[biome][floor(r()*5)],...q])}
    if(!foes.length&&!holy&&r()<.22&&out>90){const q=spot_();if(q)foes.push([kind(floor(r()*2)),...q])}
    if(!o.chest&&!holy&&r()<.025){const q=spot_();if(q)o.chest={x:q[0],y:q[1],z:q[2]}}
    // the halls under this cell: what stands in them is built like a landmark
    if(sys)for(const q of sys.halls)if(q.x>=x0&&q.x<X1&&q.z>=z0&&q.z<Z1&&o.halls.length<4){const d=dice(hash(floor(q.x),floor(q.z),62)),w=wonders.build('hall',{x:q.x,y:q.y,z:q.z,air:false,r:d,ground:()=>q.y,hall:q}),low=(n,x,y,z)=>{for(let k=0;k<6;k++){const f=caves.floorOf(o.caves,n[x],n[z],n[y]);if(f!==null){n[y]=f;return n}n[x]+=(q.x-n[x])*.3;n[z]+=(q.z-n[z])*.3}return n},id=num(250+o.halls.length);
      for(const [x,z,w_,l,a,b] of w.boxes)put('ruin',x,z,w_,l,a,b,{hush:true,id});for(const n of w.nodes)low(n,1,2,3);if(w.chest&&q.theme!=='ruin')low(w.chest,'x','y','z');if(w.fire)low(w.fire,0,1,2);for(const n of w.foes)low(n,0,1,2);nodes.push(...w.nodes);if(out>60||q.theme==='den')w.foes.forEach(([x,y,z],i)=>foes.push([q.theme==='den'&&!i&&out>900?(biome>1?'golem':'sentinel'):foesOf[(biome+i)%4][i%2],x,y,z]));o.chest??=w.chest;w.chest=o.chest===w.chest?w.chest:null;o.fire??=w.fire;w.theme=q.theme;w.hall=[q.r,q.h];w.boxes=w.nodes=w.foes=null;o.halls.push(w)}
    if(sys)for(const q of sys.mouths)if(q.x>=x0&&q.x<X1&&q.z>=z0&&q.z<Z1)o.mouth=q;
    return o}
  function sample(H,x,z){                            // the height of the triangle under a point of a cell
    x/=GAP;z/=GAP;let i=floor(x),j=floor(z);i=i<0?0:i>N-1?N-1:i;j=j<0?0:j>N-1?N-1:j;const u=x-i,v=z-j,k=j*W+i,b=H[k+1],c=H[k+W];return u+v<1?H[k]+u*(b-H[k])+v*(c-H[k]):H[k+W+1]+(1-u)*(c-H[k+W+1])+(1-v)*(b-H[k+W+1])}
  /* Made when first asked for, forgotten when too many are kept: making it again gives the same cell */
  function cell(cx,cz){const key=cx+','+cz;let o=cells.get(key);if(o)return o;return give(make(cx,cz))}
  function give(o){if(cells.size>=L.room)lx=1e9;if(cells.size>=L.room)for(const k of cells.keys()){cells.delete(k);if(cells.size<L.room*.9)break}cells.set(o.key,o);o.sect=null;for(const q of o.caves)addTo(o,q);for(const q of digs.get(o.key)||[])addTo(o,q);return o}
  const cellAt=(x,z)=>cell(floor(x/CELL+.5),floor(z/CELL+.5));
  let lx=1e9,lz=0,lc=null;                           // most questions in a row are about the same cell
  function h(x,z){const cx=floor(x/CELL+.5),cz=floor(z/CELL+.5);if(cx!==lx||cz!==lz){lc=cell(cx,cz);lx=cx;lz=cz}return sample(lc.H,x-cx*CELL+CELL/2,z-cz*CELL+CELL/2)}
  function around(x,z){                              // every box within at least 32 m of here: the only ones collision has to look at
    const a=floor(x/32),b=floor(z/32),key=a+','+b;let l=sets.get(key);if(l)return l;l=[];const X=a*32+16,Z=b*32+16,R=48,c0=floor((X-R)/CELL+.5),c1=floor((X+R)/CELL+.5),d0=floor((Z-R)/CELL+.5),d1=floor((Z+R)/CELL+.5);
    for(let j=d0;j<=d1;j++)for(let i=c0;i<=c1;i++)for(const q of cell(i,j).boxes)if(q.x1>X-R&&q.x0<X+R&&q.z1>Z-R&&q.z0<Z+R&&!gone.has(q.id))l.push(q);
    if(sets.size>600)sets.clear();sets.set(key,l);return l}
  // numbers for things in cells, as they are sent: 12 bits for each side of the cell and 8 for which one: things to gather from 0, trees from 64, rocks from 160, walls from 192, halls from 250, and 255 for the landmark
  const idOf=(o,k)=>((o.cx+2048)*4096+o.cz+2048)*256+k, cellOf=id=>{const n=floor(id/256);return Number.isInteger(id)&&id>=0&&n<16777216&&abs(floor(n/4096)-2048)<=EDGE_/CELL&&abs(n%4096-2048)<=EDGE_/CELL?cell(floor(n/4096)-2048,n%4096-2048):null};
  /* Rock: see caves.js. A sect is a column of 16 by 16 m; its grid is made in lumps of 16 m, when somebody first asks */
  const SECT=16,S1=17,digs=new Map(),gone=new Set(),log=[];let now=0,at_=0;
  const spanOf=q=>q.t===3?[q.y-q.r-1,q.y+q.r+1]:q.t===0?[min(q.y0,q.y1)-2,max(q.y0,q.y1)+q.r*1.55+2]:q.t===1?[q.y-2,q.y+q.h+2.5]:[q.y0-2,q.y1];
  const wide=q=>q.t===0?[min(q.x0,q.x1)-q.r,max(q.x0,q.x1)+q.r,min(q.z0,q.z1)-q.r,max(q.z0,q.z1)+q.r]:[q.x-q.r,q.x+q.r,q.z-q.r,q.z+q.r], meets_=(q,x,z,w,m)=>{const [a,b,c,d]=wide(q);return b>x-m&&a<x+w+m&&d>z-m&&c<z+w+m};
  const sectOf=(o,i,j)=>{o.sect??=Array(16).fill(null);return o.sect[j*4+i]??={x:o.cx*CELL-CELL/2+i*SECT,z:o.cz*CELL-CELL/2+j*SECT,l:[],lo:1e9,hi:-1e9,H:null,grid:new Map(),v:0,key:o.key+'/'+(j*4+i)}};
  const addTo=(o,q)=>{for(let j=0;j<4;j++)for(let i=0;i<4;i++)if(meets_(q,o.cx*CELL-CELL/2+i*SECT,o.cz*CELL-CELL/2+j*SECT,SECT,4)){const s=sectOf(o,i,j),[a,b]=spanOf(q);s.l.push(q);s.lo=min(s.lo,floor(a)-1);s.hi=max(s.hi,floor(b)+2)}};
  const heights=s=>{if(!s.H){const [cx,cz]=[floor((s.x+8)/CELL+.5),floor((s.z+8)/CELL+.5)],o=cell(cx,cz);s.H=new Float32Array(S1*S1);for(let j=0;j<S1;j++)for(let i=0;i<S1;i++)s.H[j*S1+i]=sample(o.H,s.x+i-cx*CELL+CELL/2,s.z+j-cz*CELL+CELL/2)}return s.H};
  /* Under and beside the water nothing is hollow, or the sea would have to run in */
  function gridOf(s,k){let g=s.grid.get(k);if(g)return g;g=new Float32Array(S1*S1*S1);const H=heights(s);for(let c=0,n=0;c<S1;c++)for(let b=0;b<S1;b++)for(let a=0;a<S1;a++,n++)g[n]=max(caves.carve(s.l,s.x+a,k*SECT+b,s.z+c),min(4,(2.2-H[c*S1+a])*2));s.grid.set(k,g);return g}
  const under=(x,z)=>{h(x,z);const l=lc.sect;return l&&l[floor((z-lc.cz*CELL+CELL/2)/SECT)*4+floor((x-lc.cx*CELL+CELL/2)/SECT)]};
  /* How deep in the rock a point is: above zero in it, below zero in the open. Between the points of the grid it is a straight mixture, exactly what is drawn */
  function dens(x,y,z){
    const s=under(x,z);if(!s||y<s.lo||y>s.hi)return h(x,z)-y;const k=floor(y/SECT),g=gridOf(s,k),H=heights(s),X=x-s.x,Y=y-k*SECT,Z=z-s.z,a=floor(X),b=floor(Y),c=floor(Z),u=X-a,v=Y-b,w=Z-c;
    const e=(i,j,l)=>{const p=c+l,q=min(16,p),t=min(16,a+i);return min(H[q*S1+t]-k*SECT-b-j,g[(q*S1+b+j)*S1+t])},f=(j,l)=>{const p=e(0,j,l);return p+(e(1,j,l)-p)*u},m=l=>{const p=f(0,l);return p+(f(1,l)-p)*v},p=m(0);return p+(m(1)-p)*w}
  const solid=(x,y,z)=>under(x,z)?dens(x,y,z)>0:y<h(x,z);
  /* The ground below y, or null where y is inside the rock */
  function floorAt(x,z,y){
    const g=h(x,z),s=under(x,z);if(!s||g>s.hi&&y>=g)return g<=y?g:null;let t=min(y,g+.05),a=dens(x,t,z);if(a>0)return y>=g?g:null;
    while(t>s.lo-1){const u=t-.5,b=dens(x,u,z);if(b>0)return u+.5*b/(b-a);a=b;t=u}return s.lo-1}
  const hAt=(x,z,y)=>under(x,z)?floorAt(x,z,y+.6)??y+99:h(x,z);
  function lean(x,z,y){const s=under(x,z);if(!s)return L.slope(x,z);const f=hAt(x,z,y);if(f>y+50)return [0,0];const a=dens(x+.4,f,z)-dens(x-.4,f,z),b=dens(x,f,z+.4)-dens(x,f,z-.4),d=max(.1,dens(x,f-.4,z)-dens(x,f+.4,z));return [a/d,b/d]}
  const roomAt=(x,y,z,t)=>under(x,z)?!(dens(x,y+.55,z)>0||dens(x,y+t-.1,z)>0):h(x,z)<=y+.5;
  // how far the holes in the rock are from the ground here; 4 where there are none. The page leaves the ground out where this is small
  function gapAt(x,z){const s=under(x,z),y=h(x,z);if(!s||y>s.hi||y<s.lo)return 4;const k=floor(y/SECT),g=gridOf(s,k),a=floor(x-s.x+.5),c=floor(z-s.z+.5),b=floor(y-k*SECT),v=y-k*SECT-b,n=(min(16,c)*S1+b)*S1+min(16,a);return g[n]+(g[n+S1]-g[n])*v}
  /* A hole dug by hand: [x,y,z in quarter metres, radius in tenths]. It is written into the grids that exist, and taken out again when an earlier tick is brought back */
  const ballOf=([x,y,z,r])=>({t:3,x:x/4,y:y/4,z:z/4,r:r/10});
  function hollow(q){
    const b=ballOf(q),cs=[];for(let i=floor((b.x-b.r-4)/CELL+.5);i<=floor((b.x+b.r+4)/CELL+.5);i++)for(let j=floor((b.z-b.r-4)/CELL+.5);j<=floor((b.z+b.r+4)/CELL+.5);j++)cs.push(i+','+j);let old=null,had=null;
    return {on(){lx=1e9;old=[];had=new Set();for(const k of cs){let l=digs.get(k);if(!l)digs.set(k,l=[]);l.push(b);const o=cells.get(k);if(!o)continue;addTo(o,b);for(const s of o.sect||[])if(s&&s.l[s.l.length-1]===b){s.v++;
        for(const [k,g] of s.grid){had.add(g);const H=s.H,y0=k*SECT;if(b.y+b.r+4<y0||b.y-b.r-4>y0+16)continue;for(let c=max(0,floor(b.z-b.r-3-s.z)),c1=min(16,b.z+b.r+4-s.z);c<=c1;c++)for(let e=max(0,floor(b.y-b.r-3-y0)),e1=min(16,b.y+b.r+4-y0);e<=e1;e++)for(let a=max(0,floor(b.x-b.r-3-s.x)),a1=min(16,b.x+b.r+4-s.x);a<=a1;a++){
          const n=(c*S1+e)*S1+a,X=s.x+a-b.x,Y=y0+e-b.y,Z=s.z+c-b.z,d=max(sqrt(X*X+Y*Y+Z*Z)-b.r,min(4,(2.2-H[c*S1+a])*2),DEEP-y0-e);if(d<g[n]){old.push([g,n,g[n]]);g[n]=d}}}}}},
      off(){lx=1e9;for(const [g,n,v] of old.reverse())g[n]=v;for(const k of cs){const l=digs.get(k);l.splice(l.indexOf(b),1);for(const s of cells.get(k)?.sect||[])if(s){const i=s.l.indexOf(b);if(i>=0){s.l.splice(i,1);s.v++;for(const [k,g] of s.grid)if(!had.has(g))s.grid.delete(k)}}}}}}
  /* Something has fallen (or grown again): it is no longer solid */
  const fallen=(id,down)=>({on(){down?gone.add(id):gone.delete(id);sets.clear();L.felled++},off(){down?gone.delete(id):gone.add(id);sets.clear();L.felled++}});
  function turn(t){while(at_<log.length&&log[at_].t<=t)log[at_++].on();while(at_>0&&log[at_-1].t>t)log[--at_].off();now=t;while(at_>0&&log[0].t<t-900){log.shift();at_--}}
  function change(t,c){c.t=t;const was=now;if(log.length&&log[log.length-1].t>t)turn(t-1);let i=log.length;while(i>at_&&log[i-1].t>t)i--;log.splice(i,0,c);turn(was)}
  const L={seed,gates,caves,DEEP,dens,solid,floorAt,hAt,lean,roomAt,gapAt,gridOf,heights,under,turn,gone,digs,felled:0,get now(){return now},dig:(q,t)=>change(t,hollow(q)),fell:(id,t,down=true)=>change(t,fallen(id,down)),part:id=>id%256,CELL,GAP,N,EDGE:EDGE_,BLOCK,room:2500,cells,cell,give,make,h,mix,raw,around,cellAt,shrine,shrineAt,shrineOf,blockOf,idOf,cellOf,
    node:id=>cellOf(id)?.nodes[id%256], foe:id=>cellOf(id)?.foes[id%256], chest:id=>id%256?null:cellOf(id)?.chest||null,
    slope(x,z){return [(h(x+.4,z)-h(x-.4,z))/.8,(h(x,z+.4)-h(x,z-.4))/.8]}};
  return L}
let land=null;                                       // the land that is under us now, or null anywhere else
const CLIFF={kind:'cliff',ref:'pland',x0:0,x1:0,z0:0,z1:0,y0:-1e3,y1:1e3}, EARTH={kind:'earth',y0:-1e3,y1:0}, LEAFY={kind:'leaf'}, BOUNCY={kind:'canopy'}, STEEP=1.55;      // a slope of more than 57 degrees is a wall
/* Hills. Up to MILD you run as on the flat; from there every step uphill is slower; past SLIP (42 degrees, where the ground turns to bare rock) there is no foothold and you slide down */
const MILD=.35, SLIP=.9, hillAt=()=>{if(p.y>land.hAt(p.x,p.z,p.y)+.05)return null;const [a,b]=land.lean(p.x,p.z,p.y),l=hypot(a,b);return l>MILD?{x:a/l,z:b/l,l}:null};
function onHill(H,inp,wish,go){                       // running on one: true when this took the place of running on the flat
  const up=inp.wx*H.x+inp.wz*H.z;if(!p.slip){if(up<=0||!wish||p.slide)return false;const k=(H.l-MILD)/(SLIP-MILD)*up;steer(inp.wx*min(1,go),inp.wz*min(1,go),RUN*max(1,go)*(1-.72*k),90,9+50*k);return true}
  const f=max(0,up);steer(inp.wx-H.x*f,inp.wz-H.z*f,wish?RUN*.6:0,wish?16:3,0);      // you can steer across it, never up it
  const v=p.vx*H.x+p.vz*H.z,pull=v>0?70:v>-20?18:0;p.vx-=H.x*pull*DT;p.vz-=H.z*pull*DT;return true}
/* skid: slipped, and not yet standing again. Until then nothing gains height on the hill: not steering in the air, not a dash, not a jump off the rock */
function skidding(inp){
  if(p.swim||p.ground&&!p.slip)p.skid=0;else if(p.slip)p.skid=1;if(!p.skid||p.ground)return inp;const [a,b]=land.lean(p.x,p.z,p.y),l=hypot(a,b);if(l<MILD||p.y>land.hAt(p.x,p.z,p.y)+6)return inp;
  const x=a/l,z=b/l,cut=(u,v,down)=>{const k=u*x+v*z;return k>0?[u-x*(k+down),v-z*(k+down)]:[u,v]},[wx,wz]=cut(inp.wx,inp.wz,.6),[fx,fz]=cut(inp.fx,inp.fz,0),v=p.vx*x+p.vz*z;if(v>0){p.vx-=x*v;p.vz-=z*v}return {...inp,wx,wz,fx,fz,fy:min(inp.fy,0)}}
const boxesNear=(x,z)=>{if(land)boxes=land.around(x,z)};
const spotOf=i=>{if(!land)return checkpoints[i]||checkpoints[0];const s=land.shrineOf(i|0);return [s.x,s.y,-s.z]}, goodCp=i=>Number.isInteger(i)&&i>=0&&i<(land?65536:checkpoints.length);
/* Walking on it. Called by step() after each sideways move and after the vertical one */
function landSide(ax,v,d){
  const g=land.hAt(p.x,p.z,p.y);if(g<=p.y)return;const k=ax==='x'?0:1,s=land.lean(p.x,p.z,p.y)[k]*Math.sign(d);
  if(s<STEEP&&g-p.y<.6){p.y=g;if(p.vy<0&&p.ground)p.vy=0;return}
  p[ax]-=d;const n=d>0?-1:1,was=p[v];p[v]=0;p.wall={b:CLIFF,g:null,nx:k?0:n,nz:k?n:0};p.wallT=.15;
  if((p.dashT>0||p.dive)&&!p.ground){const o=k?'vx':'vz';p[o]=clamp(hypot(was,p[o]),21,VCAP)*(Math.sign(p[o])||-1);p.vy=clamp(p.vy,-9,7);p.dashT=0;p.dive=false;p.stuck=p.wslide=true}}
/* Walls and ceilings of rock, in caves and holes: you are held an arm's length from them, along the way they face, so you slide past every bend */
function inRock(){
  if(!land.under(p.x,p.z))return;
  for(const a of [.6,p.h-.45]){const y=p.y+a,d=land.dens(p.x,y,p.z)+HW;if(d<=0||a<.5)continue;const e=.3,gx=land.dens(p.x+e,y,p.z)-land.dens(p.x-e,y,p.z),gy=land.dens(p.x,y+e,p.z)-land.dens(p.x,y-e,p.z),gz=land.dens(p.x,y,p.z+e)-land.dens(p.x,y,p.z-e),l=hypot(gx,gz),g=hypot(l,gy);
    if(l<.72*g||l<.05)continue;const nx=-gx/l,nz=-gz/l,k=min(.5,d*2*e/l),v=p.vx*nx+p.vz*nz,was=hypot(p.vx,p.vz);p.x+=nx*k;p.z+=nz*k;if(v<0){p.vx-=nx*v;p.vz-=nz*v}
    if(p.ground&&!p.slide)continue;const X=abs(nx)>abs(nz);p.wall={b:CLIFF,g:null,nx:X?Math.sign(nx):0,nz:X?0:Math.sign(nz)};p.wallT=.15;if(p.dashT>0||p.dive){setSpeed(p.vx,p.vz,clamp(was,21,VCAP));p.vy=clamp(p.vy,-9,7);p.dashT=0;p.dive=false;p.stuck=p.wslide=true}}
  if(land.dens(p.x,p.y+p.h,p.z)>0&&p.y>p.oy){p.y=p.oy;p.vy=min(p.vy,0);p.sprung=false}}
function landDown(on,wasGround,wasRide){
  inRock();
  if(on)return on;const into=domeInto();if(into){p.y=into.y;if(p.vy>0)return null;return into.soft?BOUNCY:LEAFY}
  const near_=wasGround&&!wasRide&&p.vy<=0&&p.vy>-1.5?.3:0,g=land.hAt(p.x,p.z,p.y),t=p.vy<=0&&domeAt(p.x,p.z,max(p.oy,p.y)+(wasGround?.6:.05));
  if(t&&t.y>g&&p.y<=t.y+near_){p.y=t.y;return t.soft?BOUNCY:LEAFY}if(p.y>g+near_)return null;
  const [a,b]=land.lean(p.x,p.z,p.y),l=hypot(a,b);if(p.vy>0&&p.y>=g)return null;p.y=max(p.y,g);
  if(l>STEEP){p.y=g;p.wall={b:CLIFF,g:null,nx:abs(a)>abs(b)?-Math.sign(a):0,nz:abs(a)>abs(b)?0:-Math.sign(b)};p.wallT=.15;const up=max(0,(p.vx*a+p.vz*b)/l);p.vx-=a/l*(up+18*DT);p.vz-=b/l*(up+18*DT);p.vy=max(p.vy,-6);p.skid=1;return null}      // too steep to stand on: you slide off, and may still jump away
  if(p.vy>0)return null;p.y=g;EARTH.y1=g;return EARTH}
