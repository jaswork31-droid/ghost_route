/* ---------- Emotes for two: the page's side ----------
   One player offers and holds a waiting pose (EMOTES, marked duo). Whoever stands close may accept with F, and the server pairs them: see duo() in world.js.
   While it lasts both are drawn from one place, the leader's, and by one clock, so that hands meet however late the news of the other arrives. The leader does the main thing.
   at(t,lead,mate): where to stand, in the leader's own directions: right, up, back, turned by. lead and follow: poses, like EMOTES */
const PAIR=/^(\w+)([<>])(\d+)$/, GAP_=.95, fixed_=k=>routine(1,[[0,k]]), pose_=(o,R,b=0)=>strike(o,R,b);
const spot_=(o,x,y,z)=>{const c=cos(o.yaw),s=sin(o.yaw);return [o.x+x*c+z*s,y,o.z-x*s+z*c]}, hold_=(o,x,y,z)=>{reach(o,3,4,-1,...spot_(o,-x,y,z),-.15,-.25,0);reach(o,5,6,-1,...spot_(o,x,y,z),.15,-.25,0)};
/* Jumping in circles is measured from a video of two friends: a hop every 0.519 s, once round in 3.43 s, how high the head is through a hop, the lean (12 to 16 degrees) and the bend of the arms.
   Their feet are mostly out of the picture, so the legs are posed after the few moments that show them */
const ROUND={beat:.519,round:3.43,rise:.2,y:[1,.94,.76,.56,.3,.09,0,.11,.36,.63,.85,.96]}, hopAt=t=>t/ROUND.beat+.5, hopY=t=>{const b=(hopAt(t)%1)*12,i=b|0;return (ROUND.y[i]+(ROUND.y[(i+1)%12]-ROUND.y[i])*(b-i))*ROUND.rise*min(1,t/.5)};
const ROUNDS=routine(1,[[0,{C:[-.21,0,0],N:[.2,0,0],LL:[-.2,-1,-.35,-.1,-1,.45],RL:[.2,-1,-.35,.1,-1,.4],F:[-.4,-.4]}],[.25,{C:[-.23,0,0],LL:[-.35,-1,.05,-.25,-.8,.6],RL:[.4,-1,-.3,.15,-1,.1],F:[-.3,0]}],
  [.5,{C:[-.28,0,0],LL:[-.5,-.85,.25,-.35,-.35,.9],RL:[.25,-1,-.5,.05,-1,.5],F:[-.6,0]}],[.75,{C:[-.2,0,0],LL:[-.25,-1,-.05,-.15,-1,.45],RL:[.15,-1,.02,.05,-1,.1],F:[-.4,-.5]}]]);
const hopper={crisp:true,go(o,t){pose_(o,ROUNDS,hopAt(t));return [0,hopY(t)]},hands(o){hold_(o,.16,o.P[4]+.02,-.51)}};
const KISSES={lean:fixed_({C:[-.16,0,0],N:[.05,0,.2],LL:[-.12,-1,-.1,0,-1,.12],RL:[.14,-1,.12,0,-1,.14]}),up:fixed_({C:[-.12,0,0],N:[.14,0,.2],LL:[-.1,-1,0,0,-1,.05],RL:[.12,-1,.05,.05,-.15,1],F:[-.45,-.6]})};
const near_=t=>smooth(.25,1,t)*(1-smooth(2.1,2.8,t)), kissing=(key,x,y)=>({go(o,t){pose_(o,t>.9&&t<2.3?key:KISSES.lean)},hands(o,t){const k=near_(t);if(k>.3)hold_(o,x,o.P[4]+y,-.38)}});
const HUGS={jump:.35,up:.85,spin:1.1,down:4.7,len:5.4,arms:fixed_({LA:[-.5,-.35,-.8,.1,.1,-1],RA:[.5,-.35,-.8,-.1,.1,-1],C:[.12,0,0],N:[-.12,0,0],LL:[-.25,-1,-.12,0,-1,.15],RL:[.25,-1,-.12,0,-1,.15]}),
  lie:fixed_({LA:[-.7,.35,-.4,-.5,.5,.3],RA:[.3,-.6,-.7,-.6,.1,-.7],C:[-.25,0,0],N:[-.35,.35,0],LL:[-.1,.05,-1,0,-1,-.1],RL:[.1,.22,-1,0,-1,-.25],F:[-.5,-.5]}),reach:fixed_({LA:[-.4,.5,-.8,0,.4,-1],RA:[.4,.5,-.8,0,.4,-1],C:[-.1,0,0],LL:[-.15,-1,-.4,0,-1,.6],RL:[.15,-1,-.2,0,-1,.7],F:[-.4,-.4]})};
const heldUp=t=>smooth(HUGS.jump,HUGS.up,t)*(1-smooth(HUGS.down,HUGS.len-.1,t)), spinOf=t=>(calm?1:3)*Math.PI*2*smooth(HUGS.spin,HUGS.down,t);
const RIDER=fixed_({LA:[-.1,-.1,-1,.45,-.35,-.8],RA:[.1,-.1,-1,-.45,-.35,-.8],C:[-.2,0,0],N:[.2,.25,.1],LL:[-.7,-.3,-.8,.1,-.75,-.5],RL:[.7,-.3,-.8,-.1,-.75,-.5],F:[-.3,-.3]});
const DUETS={
  hop:{at(t,lead){const f=(t<.6?t*t/1.2:t-.3)/ROUND.round*Math.PI*2+(lead?0:Math.PI);return [sin(f)*.51,0,cos(f)*.51-GAP_/2,f]},lead:hopper,follow:hopper},
  kiss:{at(t,lead){const g=GAP_-near_(t)*.27;return lead?[0,0,(g-GAP_)/2,0]:[0,0,-(GAP_+g)/2,Math.PI]},lead:kissing(KISSES.lean,.24,-.05),follow:kissing(KISSES.up,.17,.08),
    each(o,t,was,x,y,z){if(was<1.15&&t>=1.15)puff(x,y+1.45,z,calm?6:16,HEARTS_,1.2,1.6,1.4)}},
  hug:{at(t,lead){const k=heldUp(t),s=spinOf(t),hop=sin(clamp((t-HUGS.jump)/(HUGS.up-HUGS.jump),0,1)*Math.PI)*.18;if(lead)return [0,0,0,s];const x=.2*k,z=-GAP_+(GAP_-.46)*k,c=cos(s),n=sin(s);return [x*c+z*n,.24*k+hop,-x*n+z*c,s+Math.PI*(1-k*.5)]},
    lead:{go(o,t){pose_(o,HUGS.arms);return [.1*heldUp(t),0]},hands(o,t){const k=heldUp(t);if(k>.35){reach(o,5,6,-1,...spot_(o,.33,o.y+.74,-.46),.2,-.3,0);reach(o,3,4,-1,...spot_(o,-.1,o.y+.72,-.46),-.2,-.3,0)}}},
    follow:{go(o,t){const k=heldUp(t);pose_(o,k>.45?HUGS.lie:HUGS.reach);o.th[1]=o.th[1]*(1-k)+o.rig.rest[0][1]/o.rig.leg*k;return [1.2*k,0]}}},
  piggy:{ride:true,at(t,lead,mate){if(lead)return [0,0,0,0];const dx=mate.P[3]-mate.x,dz=mate.P[5]-mate.z,c=cos(mate.yaw),s=sin(mate.yaw);return [dx*c-dz*s,mate.P[4]-mate.y-.36+sin(clamp(t/.4,0,1)*Math.PI)*.2,dx*s+dz*c+.4,0]},      // sits on the leader's back, wherever running has moved it to since the last picture
    lead:null,follow:{go(o,t){pose_(o,RIDER);o.th[1]=o.rig.rest[0][1]/o.rig.leg;return [-.12,0]}}}
};
function carrying(o){                                 // the arms of whoever carries somebody: back, round the knees
  hold_(o,.3,o.P[1]+.04,-.02)}
/* Who is with whom. Mine comes from the server at once, the others' with their place */
function duetOf(id,a){
  const mine=id===on_.race?.id,m=!mine&&a.act&&PAIR.exec(a.act),D=mine?on_.duo:m&&Object.hasOwn(DUETS,m[1])?{id:m[1],lead:m[2]==='>',with:+m[3]}:null;if(!D)return null;
  const us=mine||on_.duo&&D.with===on_.race.id,F=D.lead?a:D.with===on_.race.id?on_.here:on_.at.get(D.with)?.from,mate=D.with===on_.race.id?me:crew.get(D.with),E=DUETS[D.id];if(!F||!mate&&E.ride&&!D.lead)return null;
  const t=us?(performance.now()-on_.duo.t0)/1000:a.et,[x,y,z,w]=E.at(t,D.lead,mate),c=cos(F.yaw),s=sin(F.yaw);
  return {t,F,E,lead:D.lead,emote:D.lead?E.lead:E.follow,carry:!!E.ride&&D.lead,rides:!!E.ride&&!D.lead,to:{x:F.x+x*c+z*s,y:F.y+y,z:F.z-x*s+z*c,yaw:F.yaw+w}}}
/* From where somebody really is to their place beside the other, and back again when it is over */
function besides(o,a,d,dt){
  const q=o.aside||={k:0,x:0,y:0,z:0,yaw:0};if(d){const w=d.to.yaw-a.yaw;Object.assign(q,{x:d.to.x-a.x,y:d.to.y-a.y,z:d.to.z-a.z,yaw:Math.atan2(sin(w),cos(w))});if(d.E.each&&d.lead)d.E.each(o,d.t,o.duoT??0,(d.to.x+d.F.x-sin(d.F.yaw)*GAP_)/2,d.F.y,(d.to.z+d.F.z-cos(d.F.yaw)*GAP_)/2)}
  o.duoT=d?.t;q.k=clamp(q.k+(d?dt:-dt)/.3,0,1);const s=smooth(0,1,q.k);return {x:a.x+q.x*s,y:a.y+q.y*s,z:a.z+q.z*s,yaw:a.yaw+q.yaw*s}}
Object.assign(HEAR,{duo(m){on_.duo=m.id?{id:m.id,lead:m.lead,with:m.with,t0:performance.now()}:null;emote=null;if(m.id&&DUETS[m.id].ride)toast(tell(m.lead?'{use} puts them down. Run and jump as you like':'{use} gets you down'),2600)}});
function offered(){                                   // the closest player who is waiting for somebody
  let best=null,d0=4.5;for(const [id,a] of on_.at||[]){const q=on_.names.get(id),D=q&&Object.hasOwn(EMOTES,a.act||'')&&EMOTES[a.act][2].duo;if(!D||id===on_.race.id)continue;const d=hypot(a.x-p.x,a.y-p.y,a.z-p.z);if(d<d0){d0=d;best={...q,say:D.say.replace('*',q.name)}}}return best}
