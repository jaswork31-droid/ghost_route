// Display names. The server alone decides; the database's unique index on nameKey() settles two requests that arrive together
const cleanName=v=>typeof v==='string'?v.normalize('NFC').replace(/[^\p{L}\p{N} _.\-]/gu,'').replace(/\s+/g,' ').trim().slice(0,16):'';
const TWIN={а:'a',в:'b',с:'c',ԁ:'d',е:'e',ё:'e',һ:'h',н:'h',і:'i',ї:'i',ј:'j',к:'k',м:'m',о:'o',р:'p',ѕ:'s',т:'t',у:'y',х:'x',α:'a',β:'b',ε:'e',η:'n',ι:'i',κ:'k',μ:'m',ν:'v',ο:'o',ρ:'p',τ:'t',υ:'u',χ:'x',ω:'w',ı:'i',ß:'ss',ø:'o',ł:'l',đ:'d'};
// two names are the same when only case, accents, spaces, punctuation or look-alike letters of another alphabet differ
// shortcut: digits and letters that look alike (0 and O, 1 and l) still count as different; fold them if somebody abuses it
const nameKey=v=>[...v.normalize('NFKC').toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]/gu,'')].map(c=>TWIN[c]??c).join('');
const TAKEN_BY_US=/^(admin|administrator|moderator|mod|owner|staff|support|server|system|official|gamemaster|maworld|ghostroute|houseghost|wildghost|rareghost|null|undefined)\d*$|^(admin|moderator|official|gamemaster)/;
// shortcut: a short English list. Reports and a wider list belong to the moderation tools of Phase 6
const RUDE=/fuck|shit(?!a)|cunt|nigg(er|a)|faggot|retard|whore|slut|porn|penis|vagina|pussy|tranny|hitler|rapist|pedophil|kkk/, RUDE_WHOLE=/^(nazi|fag|kike|spic|chink|coon|rape|cock|dick|anal|cum|pedo|paedo)s?$/;
const plain=k=>k.replace(/0/g,'o').replace(/1/g,'i').replace(/3/g,'e').replace(/4/g,'a').replace(/5/g,'s').replace(/7/g,'t');
const rudeWord=w=>{const k=plain(nameKey(w));return RUDE.test(k)||RUDE_WHOLE.test(k)};
function badName(name){                              // why a name cannot be used, or null
  const key=nameKey(name);if(key.length<2)return 'Use at least 2 letters or digits.';
  if(TAKEN_BY_US.test(key))return 'That name is reserved.';
  if(RUDE.test(plain(key))||name.split(/[ _.\-]+/).some(w=>RUDE_WHOLE.test(plain(nameKey(w))))||RUDE_WHOLE.test(plain(key)))return 'Please choose another name.';
  return null}
module.exports={cleanName,nameKey,badName,rudeWord};
