/* ---------- Quests and fish ----------
   Data and one rule, used by the server and by every browser. A new quest is a new entry and nothing else.
   at, who: the region and the name of the person who gives it and takes it back. after: a need (see count in the catalogue) before they speak of it
   What it asks is one of down: [kind of FOES, how many, counted from when you took it on], bring: {item: how many}, which are handed over, or need: anything the catalogue can count
   embers, gives: {item: how many}: what you get. A weapon or a piece of clothing is a reward when its own need says 'done:<id>'
   ask: what they say when they offer it, say: the task in one line, thanks: what they say at the end */
const QUESTS={
  supper:{name:'Supper for Two',at:'haven',who:'Marlo',bring:{silverfin:3},embers:15,gives:{stew:2},say:'Catch three Silverfins',
    ask:['Stand still at the edge of the water, face it, and press {use}. When the float goes under, press {use} again. Not before!','Bring me three Silverfins and I will cook for both of us.'],thanks:['Three, and all of them fat ones. Here, two bowls. A stew mends three hearts.']},
  starfin:{name:'The One That Shines',at:'haven',who:'Marlo',after:'done:supper',bring:{starfin:1},embers:30,say:'Catch a Starfin. The sea of the Endless Land has more of them',
    ask:['There is a fish that glows like a lantern. I have seen it twice in forty years.','They say the sea in the Endless Land has more of them. Bring me one, and my old spear is yours. I am done with chasing.'],thanks:['Look at it. Look at it! ... No, I will let it go again tonight.','A promise is a promise: the spear is yours.']},
  crabs:{name:'Crab Season',at:'haven',who:'Sable',after:'embers:10',down:['crab',6],embers:15,say:'Drive off six Sky Crabs',
    ask:['The crabs are getting bold. Yesterday one of them took my lunch.','Drive off six of them, here or anywhere, and I will show you what two sticks and a chain can do.'],thanks:['Six! I heard the last one from here.','These are nunchucks. Mind your elbows.']},
  lamps:{name:'A Lamp for Every Night',at:'haven',who:'Wick',after:'finds:1',need:'lights:18',embers:25,say:'Find eighteen small lights',
    ask:['You found the nook under the lake. Then you are the one I have been waiting for.','Every light you bring home is a night nobody gets lost. Find eighteen of them, on whatever island, and you may have my bow. It wants somebody who looks up.'],thanks:['Eighteen. Come and see how it looks from the cliff after dark.','And here is the bow, as I said.']},
  drones:{name:'Clear Skies',at:'reach',who:'Orrin',after:'chests:3',down:['drone',8],embers:25,say:'Bring down eight Sky Drones',
    ask:['The drones report to something. I would sleep better if there were fewer of them.','Bring down eight and take my hammer. My back will thank you.'],thanks:['Quiet up there. I had forgotten what that sounds like.','The hammer is by the pillar. Swing it once and wait for it to come round.']},
  colossus:{name:'The Mountain That Walks',at:'reach',who:'Orrin',after:'done:drones',need:'beat:colossus',embers:40,gives:{stardust:3},say:'Bring down the Tempest Colossus, west of the ring in High Reach',
    ask:['West of here, over the stepping stone, something is asleep that I took for a hill.','It shakes the ground, so be in the air. It throws rocks, so do not stand still. Take friends if you have any.'],thanks:['So that was the thunder. Take these. I found them where it used to lie.']},
  queen:{name:'An Audience',at:'crown',who:'Ivo',after:'beat:wyvern',need:'beat:queen',embers:60,say:'Defeat the Hollow Queen, through the gate in the Broken Crown',
    ask:['The throne in the north is empty because she left it. The gate over there leads to where she holds court now.','A ring of light goes out from her: jump it, or find the gap. Then she is behind you. Then the floor. Always in that order, she is very proper.','End it, and you shall have the blade that was made for her guard.'],thanks:['Then the crown is only a word again. Good.','The blade is yours. She never deserved the people who carried it.']},
  stores:{name:'Room for One More',at:'commons',who:'Tamsin',after:'made:1',bring:{plank:10,stone:20},embers:20,gives:{ingot:4},say:'Bring ten Planks and twenty Stone',
    ask:['More people come here every week, and all of them want a roof.','If you bring ten planks and twenty stone for the common store, I can spare some ingots.'],thanks:['That is a whole house, that is. Here are the ingots.']},
};
/* How far somebody is with a quest: s is shut, new, on, ready or done; n of `of`. count: the catalogue's, which the server and the page each hand in */
function questOf(id,won,count){
  const Q=QUESTS[id],on=won.quest[id];if(won.done.includes(id))return {s:'done',n:1,of:1};if(!on){if(Q.after){const [n,of]=count(Q.after,won);if(n<of)return {s:'shut',n:0,of:1}}return {s:'new',n:0,of:1}}
  const l=Q.bring&&Object.entries(Q.bring),[n,of]=Q.down?[on-1,Q.down[1]]:l?[l.reduce((s,[k,v])=>s+min(v,won.bag[k]||0),0),l.reduce((s,[,v])=>s+v,0)]:count(Q.need,won);return {s:n>=of?'ready':'on',n:min(n,of),of}}
/* What bites. [item, how often in a pool, how often in the sea] */
const FISH=[['silverfin',66,50],['sunfish',22,33],['starfin',3,10],['wood',9,7]], BITE=150;      // BITE: ticks to pull, which has to leave room for a slow line
const waterTop=(x,z)=>{if(land)return land.h(x,z)<-1.2?0:null;const o=ISLANDS[net.region]?.pools?.find(o=>abs(x-o.x)<o.w/2-.5&&abs(z-o.z)<o.l/2-.5);return o?o.y:null};
/* Where a line would land for somebody who stands like this: a few metres ahead, if there is water a little below their feet */
function castAt(b){if(!b.ground||b.swim||hypot(b.vx,b.vz)>1.5)return null;for(const d of [4,5.5,7]){const x=b.x-sin(b.yaw)*d,z=b.z-cos(b.yaw)*d,y=waterTop(x,z);if(y!==null&&b.y>y-.6&&b.y<y+4)return [x,y,z]}return null}
