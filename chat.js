// Text chat: what may be said, how often, and who hears it. Text goes out as text and is only ever shown as text
const {rudeWord}=require('./names'),{plainText}=require('./progress');
const LONG=140, BURST=4, EVERY=1500, STRIKES=5, WINDOW=10*60e3, HUSH=5*60e3, KEPT=300;
const LINK=/\b(?:https?:\/\/|www\.)\S+|\b[\w-]+\.(?:com|net|org|gg|io|co|ru|xyz|info|me|tv|link|app|dev)\b\S*/gi;
// returns [text, whether anything rude was hidden]
function filter(v){
  let rude=false;const hide=w=>rudeWord(w)?(rude=true,'*'.repeat(Math.min(6,[...w].length))):w;
  let t=plainText(v,LONG).replace(LINK,'[link]');
  t=t.replace(/(?<!\p{L})\p{L}(?:[ .\-_*]+\p{L}(?!\p{L})){2,}/gu,w=>rudeWord(w.replace(/[^\p{L}]/gu,''))?hide(w.replace(/[^\p{L}]/gu,'')):w);         // l e t t e r s  a p a r t
  return [t.split(' ').map(hide).join(' '),rude]}
class Chat{
  constructor(){this.log=[]}                          // the last lines, in memory only, so that a report can show what was said
  // may pl say this now? Returns {why} or {text}. hush: this player has just earned a pause
  take(pl,v,now=Date.now()){
    const c=pl.chat??={n:BURST,at:now,last:'',lastAt:0,strikes:[]};
    if(pl.muted>now)return {why:`You cannot chat for another ${Math.ceil((pl.muted-now)/6e4)} min.`};
    c.n=Math.min(BURST,c.n+(now-c.at)/EVERY);c.at=now;const [text,rude]=filter(v);if(!text)return {why:null};
    const strike=()=>{c.strikes=c.strikes.filter(t=>now-t<WINDOW);c.strikes.push(now);if(c.strikes.length<STRIKES)return false;c.strikes=[];return true}, pause={why:'You cannot chat for 5 min: too many messages, or too much swearing.',hush:now+HUSH};
    if(c.n<1)return strike()?pause:{why:'Slow down a little.'};c.n--;
    if(text===c.last&&now-c.lastAt<15e3)return {why:'You just said that.'};c.last=text;c.lastAt=now;if(rude&&strike())return pause;
    this.log.push({pid:pl.id,at:now,text});if(this.log.length>KEPT)this.log.shift();return {text}}
  said(pid,n=10){return this.log.filter(l=>l.pid===pid).slice(-n).map(l=>l.text)}
}
module.exports={Chat,filter};
