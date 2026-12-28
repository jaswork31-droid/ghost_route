// Every setting the server reads from its environment, checked once at the start. .env.example describes them
const path=require('path');
const RULES={PORT:[8080,0,65535],MAX_ROOMS:[60,1,1000],MAX_PLAYERS:[200,1,5000],WORLD_SIZE:[40,2,200],MAX_WORLDS:[8,1,200],MAX_HOMES:[60,1,1000],NEW_PER_HOUR:[60,1,1e6],DRAIN_SECONDS:[8,0,600]};
module.exports=function config(env=process.env){
  const c={},bad=[];
  for(const [k,[usual,lo,hi]] of Object.entries(RULES)){const v=env[k]===undefined||env[k]===''?usual:Number(env[k]);if(!Number.isInteger(v)||v<lo||v>hi)bad.push(`${k} must be a whole number from ${lo} to ${hi}, not "${env[k]}"`);c[k]=v}
  if(!['development','production',undefined,''].includes(env.NODE_ENV))bad.push('NODE_ENV must be development or production');
  const set=k=>env[k]||'',link=k=>{if(set(k)&&!/^https:\/\//.test(set(k))&&!/^http:\/\/localhost[:/]/.test(set(k)))bad.push(k+' must be an https address')};link('BACKUP_URL');link('REPORT_WEBHOOK');
  if(set('BACKUP_URL')&&!(set('BACKUP_KEY')&&set('BACKUP_SECRET')))bad.push('BACKUP_URL also needs BACKUP_KEY and BACKUP_SECRET');if(set('METRICS_KEY')&&set('METRICS_KEY').length<16)bad.push('METRICS_KEY must have at least 16 characters');
  if(bad.length)throw Error('Configuration: '+bad.join('; '));
  return {...c,DATA_DIR:env.DATA_DIR||path.join(__dirname,'data'),TRUST_PROXY:env.TRUST_PROXY==='1',PRODUCTION:env.NODE_ENV==='production',
    BACKUP_URL:set('BACKUP_URL'),BACKUP_KEY:set('BACKUP_KEY'),BACKUP_SECRET:set('BACKUP_SECRET'),BACKUP_REGION:set('BACKUP_REGION')||'auto',REPORT_WEBHOOK:set('REPORT_WEBHOOK'),METRICS_KEY:set('METRICS_KEY')};
};
