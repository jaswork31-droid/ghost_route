// Passwords. They are never stored or logged: only a salted scrypt hash is, and working one out is slow on purpose, so a stolen database does not give them away
const crypto=require('crypto'), LONG=100, COST={N:16384,r:8,p:1}, AT_ONCE=3, WAIT=24;
class Doors{
  constructor(){this.tries=new Map();this.busy=0;this.line=[];this.LONG=LONG}
  weak(pass,name=''){return typeof pass!=='string'||[...pass].length<8?'Use at least 8 characters.':pass.length>LONG?`Use at most ${LONG} characters.`:/^(.)\1*$/u.test(pass)||/^(12345678|password|qwertyui)/i.test(pass)||pass.toLowerCase()===name.toLowerCase()?'That is too easy to guess.':null}
  /* It runs beside the game, a few at a time, so that a crowd at the door never slows the world down */
  async hash(pass,salt){
    if(this.busy>=AT_ONCE){if(this.line.length>=WAIT)throw Object.assign(Error('Many people are signing in. Try again in a moment.'),{busy:true});await new Promise(f=>this.line.push(f))}else this.busy++;
    try{return await new Promise((ok,no)=>crypto.scrypt(pass.normalize('NFKC'),salt,32,COST,(e,k)=>e?no(e):ok(k)))}finally{const next=this.line.shift();if(next)next();else this.busy--}}
  async lock(pass){const salt=crypto.randomBytes(16).toString('hex');return [salt,(await this.hash(pass,salt)).toString('hex')]}
  async open(pass,row){const k=await this.hash(pass,row?.salt||'nobody');return !!row&&crypto.timingSafeEqual(k,Buffer.from(row.pass,'hex'))}      // no such player takes just as long
  /* Wrong tries, counted for the visitor, the name and the address, until the hour is over. A try counts before its answer is known, so many at once do not slip through */
  may(who){if(who.some(([k,most])=>(this.tries.get(k)||0)>=most))return false;for(const [k] of who)this.tries.set(k,(this.tries.get(k)||0)+1);return true}
  fine(who){for(const [k] of who)this.tries.set(k,Math.max(0,(this.tries.get(k)||0)-1))}
  clear(){this.tries.clear()}
}
module.exports={Doors};
