// Parties: up to 8 players who stay together. Kept in memory by player id, so a dropped line or another window does not break one up
const SIZE=8, WAIT=60e3, AWAY=5*60e3;
class Parties{
  constructor(tell){this.tell=tell;this.of=new Map();this.asked=new Map()}                // tell(pid): send that player the state of their party
  get(pid){return this.of.get(pid)}
  together(a,b){const p=this.of.get(a);return !!p&&p===this.of.get(b)}
  changed(p){for(const id of p.members)this.tell(id)}
  invite(from,to,now=Date.now()){                    // returns why not, or null
    const p=this.of.get(from);if(from===to)return 'You cannot invite yourself.';if(p?.members.has(to))return 'You are already in a party together.';if(p&&p.members.size>=SIZE)return `A party holds ${SIZE} players.`;
    const l=this.asked.get(to)||new Map();for(const [k,t] of l)if(now-t>WAIT)l.delete(k);if(l.has(from))return 'They have your invitation already.';if(l.size>=5)return 'They have too many invitations waiting.';
    l.set(from,now);this.asked.set(to,l);return null}
  accept(pid,from,now=Date.now()){
    const l=this.asked.get(pid),t=l?.get(from);if(t===undefined||now-t>WAIT)return 'That invitation has expired.';l.delete(from);if(!l.size)this.asked.delete(pid);
    let p=this.of.get(from);if(p&&p.members.size>=SIZE)return 'That party is full.';if(p?.members.has(pid))return null;this.leave(pid);
    if(!p){p={lead:from,members:new Set([from]),away:new Map()};this.of.set(from,p)}p.members.add(pid);this.of.set(pid,p);this.changed(p);return null}
  leave(pid){const p=this.of.get(pid);if(!p)return;p.members.delete(pid);p.away.delete(pid);this.of.delete(pid);if(p.members.size<2){for(const id of p.members){this.of.delete(id);this.tell(id)}p.members.clear()}else{if(p.lead===pid)p.lead=[...p.members][0];this.changed(p)}this.tell(pid)}
  kick(by,pid){const p=this.of.get(by);if(p&&p.lead===by&&by!==pid&&p.members.has(pid))this.leave(pid)}
  here(pid,on,now=Date.now()){const p=this.of.get(pid);if(!p)return;if(on)p.away.delete(pid);else p.away.set(pid,now);this.changed(p)}
  tidy(now=Date.now()){for(const p of new Set(this.of.values()))for(const [id,t] of p.away)if(now-t>AWAY)this.leave(id);
    for(const [to,l] of this.asked){for(const [k,t] of l)if(now-t>WAIT)l.delete(k);if(!l.size)this.asked.delete(to)}}
}
module.exports={Parties};
