/* ---------- Weapons: what they are and how they are handled ----------
   Shared by the page and the server, and only ever used in the world: a race does not know any of this.
   Which weapon somebody holds and which buttons they press is part of their input (see KEYBITS), so wield() below runs in step with movement on both sides: at once in the browser, and with the last word on the server.
   What a blow or a shot does is decided in life.js, on the server or for somebody who plays alone. How it all looks is in weapon_page.js.

   A new weapon is a new entry. need: what makes it yours, in the same words as clothes use ('lights:5', 'made:katana', 'beat:golem', 'chests:1', 'done:crabs' for a quest). a|b: either will do.
   hit: the attacks that follow each other on the main button; alt: the second button; charge: the main button held for `secs` after the first blow, then let go; spec: the special. draw: seconds to draw fully; such a weapon shoots when you let go
   auto: the button can be held. tool: one of TOOLS in items.js, always yours, with no charged attack.
   An attack: name, a (its animation), secs, at [when it lands], hit (damage), reach, cone (cosine of half its width, -1 is all around), push.
     step, dash, leap, kick: how it moves you: a pace when you are slow, a rush ahead, a jump off the ground, a jump from anywhere. land: it waits until you are down
     area: a blast around you that wide instead of a blow. shot: what flies: kind, speed, g (how it falls), r, n and spread, splash (a blast where it lands), back (seconds until it turns round), pierce, rain; hit grows with the draw where grow is set
     dig: how many blows of the pickaxe it counts for, wide: how much wider its hole is. cast: throws the line
     cool: seconds until it can be used again. One special at a time: its rest is shared by all weapons */
const EQUIP=36, LINGER=84;                             // ticks: taking a weapon in hand; how long a row of blows waits for the next
const WEAPONS={
  katana:{name:'Katana',kind:'Blade',need:'made:katana|done:queen',text:'Quick, even cuts. The third one bites.',
    hit:[{name:'Cut',a:'cutR',secs:.36,at:[.15],hit:2,reach:3,cone:.2,push:6,step:7},{name:'Back cut',a:'cutL',secs:.36,at:[.15],hit:2,reach:3,cone:.2,push:6,step:7},{name:'Falling cut',a:'over',secs:.5,at:[.22],hit:3,reach:3.3,cone:.4,push:12,step:9}],
    alt:{name:'Rising cut',a:'rise',secs:.5,at:[.16],hit:3,reach:3,cone:.3,push:5,leap:11,cool:1.6}, charge:{secs:.5,name:'Drawing cut',a:'cutR',at:[.12,.24],len:.55,hit:4,reach:3.4,cone:0,push:9,dash:26},
    spec:{name:'Thousand petals',a:'flurry',secs:1,at:[.15,.28,.41,.54,.67,.85],hit:2,reach:4,cone:-.2,push:3,step:6,cool:9}},
  daggers:{name:'Dual Daggers',kind:'Blades',need:'chests:1',text:'Two short blades. Very fast, and very close.',
    hit:[{name:'Left',a:'cutL',secs:.2,at:[.09],hit:1,reach:2.4,cone:.25,push:3,step:8},{name:'Right',a:'cutR',secs:.2,at:[.09],hit:1,reach:2.4,cone:.25,push:3,step:8},{name:'Left',a:'cutL',secs:.2,at:[.09],hit:1,reach:2.4,cone:.25,push:3,step:8},{name:'Both',a:'cross',secs:.32,at:[.13],hit:3,reach:2.6,cone:.1,push:9,step:9}],
    alt:{name:'Lunge',a:'thrust',secs:.34,at:[.08,.2],hit:1,reach:2.4,cone:.2,push:4,dash:27,cool:1.2}, charge:{secs:.4,name:'Whirl',a:'spin',at:[.1,.22,.34],len:.45,hit:2,reach:2.7,cone:-1,push:7},
    spec:{name:'Swallow flurry',a:'flurry',secs:.95,at:[.1,.18,.26,.34,.42,.5,.58,.66,.8],hit:1,reach:2.9,cone:0,push:2,dash:15,cool:8}},
  scythe:{name:'Great Scythe',kind:'Great blade',need:'beat:wisp',text:'Slow, wide sweeps that catch everything in front of you.',
    hit:[{name:'Sweep',a:'sweepR',secs:.8,at:[.36],hit:4,reach:4.4,cone:-.15,push:10,step:6},{name:'Back sweep',a:'sweepL',secs:.8,at:[.36],hit:4,reach:4.4,cone:-.15,push:10,step:6}],
    alt:{name:'Reap',a:'spin',secs:.85,at:[.25,.6],hit:3,reach:4.4,cone:-1,push:8,cool:2.5}, charge:{secs:.7,name:'Harvest',a:'over',at:[.4],len:.8,hit:8,reach:4.8,cone:.3,push:14,step:9},
    spec:{name:'Crescent storm',a:'spin3',secs:1.5,at:[.25,.5,.75,1,1.3],hit:3,reach:4.9,cone:-1,push:5,step:7,cool:12}},
  nunchucks:{name:'Nunchucks',kind:'Chain',need:'beat:5|done:crabs',text:'Five blows before you can say so.',
    hit:[{name:'Flick',a:'cutR',secs:.2,at:[.1],hit:1,reach:2.8,cone:.1,push:3,step:7},{name:'Flick',a:'cutL',secs:.2,at:[.1],hit:1,reach:2.8,cone:.1,push:3,step:7},{name:'Under',a:'rise',secs:.24,at:[.11],hit:1,reach:2.8,cone:.1,push:3,step:7},{name:'Over',a:'over',secs:.24,at:[.12],hit:1,reach:2.8,cone:.1,push:3,step:7},{name:'Crack',a:'sweepR',secs:.38,at:[.17],hit:3,reach:3,cone:0,push:11,step:8}],
    alt:{name:'Wheel',a:'twirl',secs:.7,at:[.12,.27,.42,.57],hit:1,reach:3,cone:-.2,push:4,step:5,cool:1.6}, charge:{secs:.45,name:'Snap',a:'over',at:[.18],len:.42,hit:5,reach:3.2,cone:.2,push:15,step:9},
    spec:{name:'Dragonfly',a:'spin3',secs:1.1,at:[.1,.22,.34,.46,.58,.7,.82,.98],hit:1,reach:3.4,cone:-1,push:3,step:8,cool:8}},
  spear:{name:'Spear',kind:'Polearm',need:'made:spear|done:starfin',text:'Keeps them at a distance. The second button vaults you.',
    hit:[{name:'Thrust',a:'thrust',secs:.4,at:[.17],hit:2,reach:4.9,cone:.86,push:7,step:5},{name:'Thrust',a:'thrust',secs:.4,at:[.17],hit:2,reach:4.9,cone:.86,push:7,step:5},{name:'Long thrust',a:'lunge',secs:.56,at:[.24],hit:4,reach:5.5,cone:.84,push:12,step:9}],
    alt:{name:'Vault',a:'vault',secs:.55,at:[.12],hit:2,reach:3.4,cone:-.2,push:10,leap:14.5,dash:15,cool:1.4}, charge:{secs:.6,name:'Skewer',a:'lunge',at:[.1,.22,.34],len:.5,hit:3,reach:4.8,cone:.7,push:6,dash:30},
    spec:{name:'Whirlwind staff',a:'spin3',secs:1.2,at:[.2,.45,.7,1],hit:3,reach:4.4,cone:-1,push:13,step:5,cool:10}},
  hammer:{name:'War Hammer',kind:'Great weapon',need:'beat:golem|done:drones',text:'Slow. Nothing stays where it was.',
    hit:[{name:'Swing',a:'sweepR',secs:.9,at:[.44],hit:5,reach:3.4,cone:0,push:19,step:6},{name:'Overhead',a:'over',secs:1,at:[.5],hit:6,reach:3.6,cone:.3,push:17,step:6}],
    alt:{name:'Ground slam',a:'slam',secs:.95,at:[.5],hit:4,area:4.6,push:13,leap:9,land:true,fx:'slam',cool:2.6}, charge:{secs:.8,name:'Anvil',a:'over',at:[.42],len:.9,hit:11,reach:3.8,cone:.2,push:26,step:8},
    spec:{name:'Falling star',a:'slam',secs:1.15,at:[.75],hit:10,area:6.8,push:19,leap:16,land:true,fx:'slam',cool:13}},
  bow:{name:'Bow',kind:'Bow',need:'made:bow|done:lamps',text:'Hold to draw, let go to shoot. A full draw flies flat and far.',draw:.85,
    hit:[{name:'Arrow',a:'loose',secs:.26,at:[.02],hit:1,grow:5,push:7,shot:{kind:'arrow',speed:26,grow:30,g:9,r:.18}}],
    alt:{name:'Three at once',a:'loose',secs:.4,at:[.12],hit:2,push:6,shot:{kind:'arrow',speed:40,g:8,r:.18,n:3,spread:.12},cool:2.2},
    spec:{name:'Rain of arrows',a:'loose',secs:.6,at:[.2],hit:2,push:3,shot:{kind:'arrow',speed:30,r:.4,n:14,rain:3.4},cool:11}},
  bazooka:{name:'Bubble Bazooka',kind:'Launcher',need:'beat:sentinel',text:'A brass trumpet that lost its temper. Mind your own feet.',
    hit:[{name:'Shell',a:'recoil',secs:1.15,at:[.05],hit:5,push:16,shot:{kind:'shell',speed:27,g:5,r:.35,splash:3.3}}],
    alt:{name:'Blast jump',a:'kick',secs:.6,at:[.04],hit:2,area:3.2,push:14,kick:16.5,fx:'boom',cool:4}, charge:{secs:.8,name:'Triple shell',a:'recoil',at:[.05,.25,.45],len:1.2,hit:4,push:12,shot:{kind:'shell',speed:27,g:5,r:.35,splash:2.8}},
    spec:{name:'The big one',a:'recoil',secs:1.3,at:[.3],hit:11,push:24,shot:{kind:'bigshell',speed:17,g:3,r:.7,splash:6},cool:14}},
  boomerang:{name:'Boomerang',kind:'Thrown',need:'lights:5',text:'Hits on the way out and on the way back.',
    hit:[{name:'Throw',a:'throw_',secs:1.05,at:[.14],hit:2,push:6,away:true,shot:{kind:'boomerang',speed:24,r:.45,back:.42}}],
    alt:{name:'Swipe',a:'cutL',secs:.32,at:[.14],hit:2,reach:2.7,cone:0,push:9,step:7,cool:.5}, charge:{secs:.5,name:'Long throw',a:'throw_',at:[.14],len:1.55,hit:4,push:10,away:true,shot:{kind:'boomerang',speed:30,r:.55,back:.62}},
    spec:{name:'Flock',a:'throw_',secs:1.4,at:[.2],hit:3,push:7,away:true,shot:{kind:'boomerang',speed:22,r:.5,back:.55,n:5,spread:.42},cool:9}},
  wand:{name:'Magical Girl Wand',kind:'Magic',need:'made:wand',magic:true,text:'By the light of the smallest star.',
    hit:[{name:'Star bolt',a:'cast',secs:.36,at:[.12],hit:2,push:5,shot:{kind:'star',speed:25,r:.35}},{name:'Moon bolt',a:'castL',secs:.36,at:[.12],hit:2,push:5,shot:{kind:'moon',speed:25,r:.35}},{name:'Heart bolt',a:'cast',secs:.44,at:[.14],hit:3,push:7,shot:{kind:'heart',speed:25,r:.45}}],
    alt:{name:'Sparkle burst',a:'twirlUp',secs:.5,at:[.18],hit:3,area:3,push:14,fx:'sparkle',cool:3}, charge:{secs:.7,name:'Comet',a:'cast',at:[.12],len:.55,hit:6,push:14,shot:{kind:'comet',speed:21,r:.6,splash:2.6}},
    spec:{name:'Starburst',a:'starburst',secs:1.4,at:[.8],hit:9,area:7,push:15,fx:'starburst',cool:14}},
  pickaxe:{name:'Pickaxe',kind:'Tool',need:'',tool:true,auto:true,text:'Digs through rock and fells whatever stands. Hold the button to keep going. Better ones are made at a workbench.',
    hit:[{name:'Dig',a:'over',secs:.4,at:[.17],hit:1,reach:2.8,cone:.3,push:4,dig:1},{name:'Dig',a:'sweepR',secs:.4,at:[.17],hit:1,reach:2.8,cone:.3,push:4,dig:1}],
    alt:{name:'Heavy blow',a:'over',secs:.8,at:[.4],hit:2,reach:3,cone:.3,push:9,dig:2.2,wide:1.4,cool:1.4},
    spec:{name:'Rock breaker',a:'slam',secs:1,at:[.5],hit:3,reach:3.4,cone:0,push:12,dig:6,wide:2,leap:8,land:true,fx:'slam',cool:9}},
  rod:{name:'Fishing rod',kind:'Tool',need:'',tool:true,text:'Cast it beside water and pull when something bites. Better ones are made at a workbench.',
    hit:[{name:'Cast',a:'throw_',secs:.5,at:[.2],hit:1,reach:2.6,cone:.6,push:4,cast:true}],
    alt:{name:'Whip',a:'cutL',secs:.4,at:[.17],hit:1,reach:4.6,cone:.6,push:12,cool:.8},
    spec:{name:'Hook and pull',a:'thrust',secs:.6,at:[.22],hit:1,reach:8,cone:.86,push:-15,cool:6}},
};
const ARMS=[null,...Object.keys(WEAPONS)];           // the number a weapon has on the wire. New ones go at the end
/* Every attack of a weapon in one row, times in ticks: the blows, then the second button, the charged one and the special */
const ATTACKS=Object.fromEntries(Object.entries(WEAPONS).map(([id,W])=>{const k=s=>Math.round(s*120);
  return [id,[null,...W.hit,W.alt,W.charge||null,W.spec].map(M=>M&&{...M,secs:k(M.len||M.secs),at:M.at.map(k),cool:k(M.cool||0)})]}));
const hasArm=(n,won)=>!n||!!ARMS[n]&&meets(WEAPONS[ARMS[n]].need,won);
const ARMV=['arm','mv','mvT','combo','comboT','hold','was','queue','prep','altT','cool','pow'];      // what a runner in the world carries besides PV
function wield(inp){                                 // one tick. p.mv is the attack under way (its place in ATTACKS), p.mvT how long; p.hold how long the button has been down
  const n=ARMS[inp.arm]?inp.arm:0;p.look=Math.atan2(-inp.fx,-inp.fz);p.fy=inp.fy;
  if(p.arm!==n)Object.assign(p,{arm:n,mv:0,mvT:0,combo:0,comboT:0,hold:0,was:1,queue:0,prep:n?EQUIP:0,altT:p.altT|0,cool:p.cool|0,pow:0});      // was: a button held while you switch does not count
  if(p.cool)p.cool--;if(p.altT)p.altT--;if(p.prep)p.prep--;if(p.comboT&&!--p.comboT)p.combo=0;if(!n)return;
  const W=WEAPONS[ARMS[n]],l=ATTACKS[ARMS[n]],N=W.hit.length,press=inp.atk&&(!p.was||W.auto&&!p.mv);p.was=inp.atk?1:0;
  if(p.down>0||p.climb||p.swim){p.mv=p.mvT=p.hold=p.queue=0;return}      // these take both hands
  if(inp.spec)p.queue=3;else if(inp.alt)p.queue=2;else if(press&&!W.draw)p.queue=1;
  if(p.mv){const M=l[p.mv];if(M.land&&p.mvT===M.at[0]-1&&!p.ground){p.vy=min(p.vy,-30);return}if(++p.mvT<M.secs)return;p.mv=p.mvT=0}
  if(p.prep)return;
  const go=i=>{const M=l[i];Object.assign(p,{mv:i,mvT:0,hold:0,queue:0});if(M.dash)setSpeed(inp.fx,inp.fz,M.dash);else if(M.step&&hypot(p.vx,p.vz)<M.step)setSpeed(inp.fx,inp.fz,M.step);
    if(M.kick||M.leap&&p.ground){p.vy=M.kick||M.leap;p.ground=false;p.coyote=0;p.sprung=true}}, q=p.queue;p.queue=0;
  if(q===3&&!p.cool){p.cool=l[N+3].cool;return go(N+3)}
  if(q===2&&!p.altT){p.altT=l[N+1].cool;return go(N+1)}
  if(W.draw){if(inp.atk)p.hold=min(p.hold+1,W.draw*120);else if(p.hold){p.pow=p.hold/(W.draw*120);go(1)}return}
  if(q===1){const i=p.combo;p.combo=(i+1)%N;p.comboT=l[i+1].secs+LINGER;return go(i+1)}
  if(W.tool)return;const full=W.charge.secs*120;if(inp.atk)p.hold=min(p.hold+1,full);else if(p.hold){if(p.hold>=full)return go(N+2);p.hold=0}
}
