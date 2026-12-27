// What each player has earned and may wear. The server works it out from races it ran itself; what a browser says it has earned is never read
const {COURSES,CATALOGUE}=require('./sim'),{SLOTS,EMOTES,needOf,meets}=CATALOGUE;
const has=(o,k)=>typeof k==='string'&&Object.hasOwn(o,k);
const cleanWear=w=>{const o={};if(w&&typeof w==='object'&&!Array.isArray(w))for(const slot in SLOTS)if(Object.hasOwn(w,slot)&&has(SLOTS[slot][2],w[slot]))o[slot]=w[slot];return o};      // only things that exist
const owned=(look,won)=>Object.fromEntries(Object.entries(look).filter(([s,id])=>meets(needOf(s,id),won)));      // what others see: anything not earned here is left out, and browsers then draw the standard piece
const mayEmote=(id,won)=>has(EMOTES,id)&&meets(EMOTES[id][1],won);
const plainText=(v,n)=>typeof v==='string'?[...v.normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu,' ').replace(/(\p{M}{2})\p{M}+/gu,'$1').replace(/\s+/g,' ').trim()].slice(0,n).join('').trim():'';
function cleanSave(m){                                // saved outfits and settings as a browser sends them. Null when there is nothing usable in it
  if(!Array.isArray(m.fits)||m.fits.length!==3||![0,1,2].includes(m.at))return null;const prefs={};
  if(m.prefs&&typeof m.prefs==='object'&&!Array.isArray(m.prefs))for(const [k,v] of Object.entries(m.prefs).slice(0,24))if(/^[a-z]\w{0,15}$/i.test(k)&&Number.isFinite(v))prefs[k]=v;
  return {at:m.at,fits:m.fits.map((f,i)=>({name:plainText(f?.name,20)||'Outfit '+(i+1),wear:cleanWear(f?.wear)})),prefs}}
// a course as the unlock rules want it: which stretch is which, and where the stars hang
const STAGES=COURSES.map(c=>({level:c.level,stars:c.stars,chunks:c.types.map((type,i)=>({type,d0:c.starts[i],L:(c.starts[i+1]??c.geo.FINISH-28)-c.starts[i],from:c.geo.checkpoints[i+1][1],to:c.geo.checkpoints[i+2]?.[1]??0}))}));
module.exports={cleanWear,owned,mayEmote,cleanSave,plainText,STAGES};
