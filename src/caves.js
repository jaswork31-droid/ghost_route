/* ---------- Caves and digging ----------
   Under the endless land lies rock that can be hollow. How hollow is one number for every metre of a grid: how far it is from there to the nearest hole, below zero inside one. The surface where
   it is zero is what you see and what you stand on, so a cave is smooth and a hole can be dug anywhere. The grid is worked out only where there is a cave or somebody has dug; everywhere else
   the ground is the plain height of land.js, as before, and costs nothing.
   A cave system is worked out for a block of 4 by 4 cells at once: a mouth in a hillside, tunnels, halls, perhaps a shaft to the sky and a second way out. It keeps inside its block.
   prims: {t:0 tunnel, x0,y0,z0, x1,y1,z1, r} {t:1 hall, x,y,z, r,h, cols} {t:2 shaft, x,z,y0,y1,r}   y is always the floor
   halls: {x,y,z,r,h,theme, doors: where its tunnels begin and its pillars stand}   Only + - * / floor and sqrt, and nothing from outside: the worker gets this file as text too */
function makeCaves({raw,hash,dice,shrineAt,CELL}){
  const {floor,sqrt}=Math,abs=Math.abs,min=Math.min,max=Math.max,D=[1,.9238795,.7071068,.3826834,0],systems=new Map(),DEEP=-44;
  const dir=i=>{i=(i%16+16)%16;const k=i%8,c=k<=4?D[k]:-D[8-k],s=k<=4?D[4-k]:D[k-4];return i<8?[c,s]:[-c,-s]};
  // noise without curves: straight between its points, so that walls come out in facets
  function lumps(x,y,z,k){const i=floor(x),j=floor(y),l=floor(z),u=x-i,v=y-j,w=z-l,g=(a,b,c)=>(hash(i+a+(j+b)*7919,l+c,k)&1023)/511.5-1,e=(b,c)=>{const p=g(0,b,c);return p+(g(1,b,c)-p)*u},f=c=>{const p=e(0,c);return p+(e(1,c)-p)*v},p=f(0);return p+(f(1)-p)*w}
  /* How far the holes of a list are from a point. 4 at the most: farther does not matter */
  function carve(l,x,y,z){
    let c=4;for(const q of l){let s,f;
      if(q.t===3){const a=x-q.x,b=y-q.y,d=z-q.z;c=min(c,sqrt(a*a+b*b+d*d)-q.r);continue}      // dug by hand
      if(q.t===0){const a=q.x1-q.x0,b=q.z1-q.z0,k=min(1,max(0,((x-q.x0)*a+(z-q.z0)*b)/(a*a+b*b||1))),e=x-q.x0-a*k,g=z-q.z0-b*k;f=q.y0+(q.y1-q.y0)*k;const v=max(0,y-f-q.r*.55);s=sqrt(e*e+g*g+v*v)-q.r}
      else if(q.t===1){const e=(x-q.x)/q.r,g=(z-q.z)/q.r,v=max(0,y-q.y)/q.h;f=q.y;s=(sqrt(e*e+g*g+v*v)-1)*min(q.r,q.h)}
      else{const e=x-q.x,g=z-q.z;f=q.y0;s=max(sqrt(e*e+g*g)-q.r,y-q.y1)}
      if(s>5)continue;if(s>-3.5)s+=lumps(x/3.6,y/3.6,z/3.6,71)*(q.t===2?.5:.95);
      if(q.cols)for(const [a,b,w] of q.cols){const e=x-a,g=z-b,m=(y-q.y)/q.h-.42;s=max(s,w*(.75+m*m*3.2)-sqrt(e*e+g*g))}
      c=min(c,max(s,q.t===2?f-y:f+lumps(x/4,3,z/4,72)*.22-y))}
    return max(c,DEEP-y)}
  function system(gx,gz){
    const key=gx+','+gz;let o=systems.get(key);if(o!==undefined)return o;if(systems.size>400)systems.clear();o=null;const r=dice(hash(gx,gz,61)),X0=gx*256-160,Z0=gz*256-160,home=!gx&&!gz;
    if(home||r()>.1){
      const s=shrineAt(gx*256-32,gz*256-32),near=(x,z,d)=>(x-s.x)*(x-s.x)+(z-s.z)*(z-s.z)<d*d;let best=null,most=home?2:3.5;
      // a mouth: where cells meet, because camps and landmarks stand in their middles, looking into a slope
      for(let i=0;i<18;i++){const x=X0+64*(1+i%3)+floor(r()*17)-8,z=Z0+64*(1+floor(i/3)%3)+floor(r()*17)-8,y=raw(x,z);if(y<4||y>48||near(x,z,40))continue;
        for(let k=0;k<16;k+=2){const [a,b]=dir(k),up=raw(x+a*16,z+b*16)-y,on=raw(x+a*26,z+b*26)-y,out=raw(x-a*7,z-b*7)-y;if(out>1.5||out<-5)continue;const v=min(up,12)+min(on,14)*.5-abs(out)*.4;if(v>most){most=v;best={x,y,z,k}}}}
      if(best)o=dig(best,r,X0,Z0,near)}
    systems.set(key,o);return o}
  function dig({x,y,z,k},r,X0,Z0,near){
    const prims=[],halls=[],mouths=[{x,y,z,k}],[a0,b0]=dir(k),roof=(x,z,R)=>{const c=raw(floor(x/CELL+.5)*CELL,floor(z/CELL+.5)*CELL);let h=min(raw(x,z),c);for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]])h=min(h,raw(x+a*R,z+b*R));return h},
      inside=(x,z,m)=>x>X0+m&&x<X0+256-m&&z>Z0+m&&z<Z0+256-m,tunnel=(p,q,r_)=>{prims.push({t:0,x0:p[0],y0:p[1],z0:p[2],x1:q[0],y1:q[1],z1:q[2],r:r_});return q};
    const y0=y-.2,neck=[x+a0*13,y0-1,z+b0*13];tunnel([x-a0*6,y0,z-b0*6],neck,3.3);let from={x:neck[0],y:neck[1],z:neck[2],r:0},heading=k;
    const themes=['crystal','shroom','ruin','ore','den'],t0=floor(r()*5),n=5+floor(r()*4);
    for(let i=0;i<n;i++){
      if(i>1&&halls.length&&r()<.35){from=halls[floor(r()*halls.length)];heading=floor(r()*16)}
      for(let e=0;e<14;e++){const R=7+r()*(i?5.5:2),h=R*(.62+r()*.2)+1.6,turn=heading+(e?floor(r()*(3+e))-floor((3+e)/2):0),[a,b]=dir(turn),len=from.r+R+9+r()*12,X=from.x+a*len,Z=from.z+b*len;if(!inside(X,Z,R+8)||near(X,Z,16+R))continue;
        if(halls.some(o=>(o.x-X)*(o.x-X)+(o.z-Z)*(o.z-Z)<(o.r+R+4)*(o.r+R+4)))continue;const top=roof(X,Z,R)-h-4.5,Y=max(DEEP+2,min(from.y-1-r()*5.5,top)),run=len-from.r*.7-R*.7;if(top<DEEP+2||top+h+4.5<3.5||from.y-Y>run*.72)continue;
        const p=[from.x+a*from.r*.7,from.y,from.z+b*from.r*.7],q=[X-a*R*.7,Y,Z-b*R*.7],w=(r()-.5)*7,m=[(p[0]+q[0])/2-b*w,(p[1]+q[1])/2,(p[2]+q[2])/2+a*w],wide=2.5+r()*.9;if([.25,.5,.75].some(k=>raw(from.x+(X-from.x)*k,from.z+(Z-from.z)*k)<3.2))continue;tunnel(tunnel(p,m,wide),q,wide);from.doors?.push([p[0],p[2]]);
        const o={x:X,y:Y,z:Z,r:R,h,doors:[[q[0],q[2]]],theme:themes[(t0+halls.length)%5]};halls.push(o);const cols=[];if(R>9.5)for(let i=0,c=floor(r()*16);i<2+floor(r()*2);i++,c+=5){const [u,v]=dir(c);if((X+u*R*.62-q[0])*(X+u*R*.62-q[0])+(Z+v*R*.62-q[2])*(Z+v*R*.62-q[2])>14)cols.push([X+u*R*.62,Z+v*R*.62,1+r()*.5])}prims.push({t:1,x:X,y:Y,z:Z,r:R,h,cols:cols.length?cols:null});for(const [u,v] of cols)o.doors.push([u,v]);from=o;heading=turn;break}}
    if(!halls.length)return null;
    // a shaft of daylight into one of the halls, if it is not too deep and nothing is built above
    for(const o of halls){const [u,v]=dir(floor(r()*16)),X=o.x+u*o.r*.3,Z=o.z+v*o.r*.3,t=raw(X,Z),cx=X-floor(X/CELL+.5)*CELL,cz=Z-floor(Z/CELL+.5)*CELL;if(t-o.y-o.h>24||t<4||cx*cx+cz*cz<26*26||near(X,Z,24))continue;prims.push({t:2,x:X,z:Z,y0:o.y+o.h*.4,y1:t+8,r:2.5+r()});o.sky=[X,Z];break}
    // another way out from the last hall, uphill until it meets the ground
    const l=halls[halls.length-1];out:for(let e=0,c=floor(r()*16);e<16;e++){const [a,b]=dir(c+e*5);for(let t=l.r+10;t<62;t+=3){const X=l.x+a*t,Z=l.z+b*t,Y=l.y+(t-l.r*.7)*.62;if(!inside(X,Z,14)||near(X,Z,30))break;const cx=X-floor(X/CELL+.5)*CELL,cz=Z-floor(Z/CELL+.5)*CELL,g=raw(X,Z);if(g<Y+.5){if(g<3.5||cx*cx+cz*cz<30*30||halls.length<2)break;
        const s=t+4;tunnel([l.x+a*l.r*.7,l.y,l.z+b*l.r*.7],[l.x+a*s,l.y+(s-l.r*.7)*.62,l.z+b*s],2.9);l.doors.push([l.x+a*l.r*.7,l.z+b*l.r*.7]);mouths.push({x:X,y:g,z:Z,k:c+e*5+8});break out}}}
    return {prims,halls,mouths}}
  /* What lies in the rock: 0 stone, 1 metal, 2 crystal. Deeper down there is more of it. hue: how strongly it shows */
  function vein(x,y,z,depth){const a=lumps(x/5.5,y/5.5,z/5.5,73),b=lumps(x/6.5+40,y/6.5,z/6.5,74),k=min(.16,max(0,depth)*.008);return b>.62-k&&depth>7?2:a>.5-k&&depth>2.5?1:0}
  /* The floor of a hole at a place, from y+1.6 down: what the grid of land.js comes to there. Null inside the rock */
  function floorOf(l,x,z,y){const i=floor(x),j=floor(z),u=x-i,v=z-j,c=k=>{const e=n=>{const p=carve(l,i,k,j+n);return p+(carve(l,i+1,k,j+n)-p)*u},p=e(0);return p+(e(1)-p)*v};let k=floor(y+1.6),a=c(k);if(a>-.2)return null;for(let n=0;n<9;n++,k--){const b=c(k-1);if(b>0)return k-1+b/(b-a);a=b}return null}
  return {system,carve,floorOf,vein,lumps,DEEP}}
