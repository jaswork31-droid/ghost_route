// For the owner of the server, run where the database is:  node --no-warnings moderate.js reports
// The running game notices within two seconds. Codes are the 6 letters each report shows
const path=require('path'),fs=require('fs'),open=require('./store');
const HELP=`reports                    what players have reported and nobody has settled yet
look <code>                everything ever reported about one player, and whether they are paused
settle <report>            mark a report as dealt with
mute <code> <minutes>      no chat for that long (0 ends it)
ban <code> <days>          cannot connect for that long (0 ends it)
rename <code>              take the name away; they must choose another
backup                     write today's backup now`;
async function run([what,a,b],file,say=console.log){
  if(!['reports','look','settle','mute','ban','rename','backup'].includes(what)){say(HELP);return 1}
  if(!fs.existsSync(file)){say('No database at '+file+'. Set DATA_DIR to the folder the server uses.');return 1}
  const D=open(file),n=Number(b);try{
    if(what==='reports'){const l=D.reports();for(const r of l)say(`#${r.id}  ${new Date(r.at).toISOString().slice(0,16).replace('T',' ')}  ${r.name} (${r.code}) for: ${r.why}. Reported by ${r.people} player${r.people>1?'s':''}, this time ${r.byName} (${r.byCode})`+JSON.parse(r.said).map(t=>'\n      '+t).join(''));if(!l.length)say('Nothing to look at.');return 0}
    if(what==='settle'){const ok=D.settled(Number(a)||0);say(ok?'Settled.':'No such report.');return ok?0:1}
    if(what==='backup'){say(await D.backup()||'There is one from today already.');return 0}
    const p=D.byCode(String(a||'').toUpperCase());if(!p){say('No player with that code.');return 1}
    if(what==='look'){const s=D.standing(p.id),l=D.about(p.id),till=t=>t>Date.now()?'until '+new Date(t).toISOString().slice(0,16).replace('T',' ')+' UTC':'no';say(`${p.name} (${p.code}). Muted: ${till(s.muted)}. Banned: ${till(s.banned)}. Reports: ${l.length}`);for(const r of l)say(`#${r.id}  ${new Date(r.at).toISOString().slice(0,16).replace('T',' ')}  ${r.why}, by ${r.byName} (${r.byCode})${r.done?', settled':''}`+JSON.parse(r.said).map(t=>'\n      '+t).join(''));return 0}
    if(what==='rename'){D.unname(p.id);say(`${p.name} has to choose a new name.`);return 0}
    if(b===undefined||!(n>=0&&n<=36500)){say(what==='ban'?'For how many days?':'For how many minutes?');return 1}
    const until=n?Date.now()+n*(what==='ban'?864e5:6e4):0;D[what==='ban'?'ban':'hush'](p.id,until);say(`${p.name}: ${what} ${n?'until '+new Date(until).toISOString().slice(0,16).replace('T',' ')+' UTC':'ended'}.`);return 0
  }finally{D.db.close()}}
module.exports={run};
if(require.main===module){if(fs.existsSync('.env'))process.loadEnvFile();run(process.argv.slice(2),path.join(require('./config')().DATA_DIR,'ghost-route.db')).then(c=>process.exitCode=c,e=>{console.error(e.message);process.exitCode=1})}
