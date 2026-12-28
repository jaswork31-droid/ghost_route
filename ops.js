// What the owner of a server needs besides the game: backups sent elsewhere, numbers to watch, and word of a report. All of it is off until its settings are there
const crypto=require('crypto'),fs=require('fs'),path=require('path'),zlib=require('zlib'),{promisify}=require('util');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex'), mac=(k,s,how)=>crypto.createHmac('sha256',k).update(s).digest(how);
/* The headers that sign a request to any storage that speaks S3 (Amazon, Cloudflare R2, Backblaze B2, MinIO): AWS Signature Version 4 */
function sign({url,method='PUT',key,secret,region='auto',body='',now=new Date(),headers={}}){
  const u=new URL(url),at=now.toISOString().replace(/[-:]|\.\d+/g,''),day=at.slice(0,8),hash=sha(body),h={host:u.host,'x-amz-content-sha256':hash,'x-amz-date':at,...headers},names=Object.keys(h).sort(),scope=`${day}/${region}/s3/aws4_request`;
  const ask=[method,u.pathname,u.searchParams.toString(),...names.map(n=>n+':'+h[n]),'',names.join(';'),hash].join('\n'),k=[day,region,'s3','aws4_request'].reduce((k,s)=>mac(k,s),'AWS4'+secret);
  delete h.host;return {...h,authorization:`AWS4-HMAC-SHA256 Credential=${key}/${scope},SignedHeaders=${names.join(';')},Signature=${mac(k,['AWS4-HMAC-SHA256',at,scope,sha(ask)].join('\n'),'hex')}`}}
async function sendBackup(file,C){                    // shortcut: the whole file goes in one request and through memory, send it in parts once the database passes a few hundred MB
  const body=await promisify(zlib.gzip)(await fs.promises.readFile(file)),url=C.BACKUP_URL.replace(/\/$/,'')+'/'+path.basename(file)+'.gz';
  const r=await fetch(url,{method:'PUT',body,headers:sign({url,key:C.BACKUP_KEY,secret:C.BACKUP_SECRET,region:C.BACKUP_REGION,body}),signal:AbortSignal.timeout(12e4)});if(!r.ok)throw Error('the storage answered '+r.status);return body.length}
/* A chat webhook (Discord reads content, Slack reads text). Names and words stay in the database: the message only says that there is something to look at */
const tellOwner=(C,text)=>C.REPORT_WEBHOOK?fetch(C.REPORT_WEBHOOK,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({content:text,text}),signal:AbortSignal.timeout(1e4)}).then(r=>{if(!r.ok)throw Error('the webhook answered '+r.status)}):Promise.resolve();
/* How long the whole process stood still. Races and islands wait for it (see turn() in room.js), but players notice anything above half a second */
class Pulse{
  constructor(log){Object.assign(this,{log,last:0,count:0,longest:0,at:null})}
  beat(now){const gap=this.last?now-this.last:0;this.last=now;if(gap<150)return;this.count++;this.longest=Math.max(this.longest,Math.round(gap));this.at=new Date().toISOString();if(gap>500)this.log('froze',{ms:Math.round(gap)})}
  get now(){return {count:this.count,longest:this.longest,last:this.at}}}
const metrics=o=>Object.entries(o).map(([k,v])=>`# TYPE ghost_route_${k} gauge\nghost_route_${k} ${v}\n`).join('');        // the text form Prometheus and Grafana read
const sameKey=(a,b)=>!!b&&crypto.timingSafeEqual(Buffer.from(sha(String(a))),Buffer.from(sha(b)));
module.exports={sign,sendBackup,tellOwner,Pulse,metrics,sameKey};
