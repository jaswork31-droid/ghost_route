// Everything that outlives a race: players, runs, captures, friends and messages, in one SQLite file
const {DatabaseSync,backup}=require('node:sqlite'),fs=require('fs'),path=require('path'),crypto=require('crypto'),{COURSES,THINGS:{canPay,STACK}}=require('./sim'),{nameKey,badName}=require('./names');
const WEEK=7*864e5, MEDALS=['Bronze','Silver','Gold','Platinum','Secret'];
// Changes to the database's shape, in order. PRAGMA user_version counts those already made; each runs once, whole or not at all
const CHANGES=[
  db=>{                                               // unique names, and where each player was in the world. Of two old players with one name the first keeps it, the other is asked for a new one
    db.exec(`ALTER TABLE players ADD COLUMN uname TEXT;ALTER TABLE players ADD COLUMN named_at INTEGER DEFAULT 0;CREATE UNIQUE INDEX players_uname ON players(uname);
      CREATE TABLE places(player INTEGER PRIMARY KEY,region TEXT,x REAL,y REAL,z REAL,yaw REAL,cp INTEGER,at INTEGER)`);
    const put=db.prepare('UPDATE OR IGNORE players SET uname=? WHERE id=?');for(const p of db.prepare('SELECT id,name FROM players ORDER BY id').all())if(p.name&&!/^Runner [A-Z2-9]{3}$/.test(p.name)&&!badName(p.name))put.run(nameKey(p.name),p.id)},
  db=>{                                               // what players have earned, their saved outfits and settings, blocking, reports, and pauses. Races from before count
    db.exec(`CREATE TABLE won(player INTEGER,kind TEXT,id TEXT,n INTEGER DEFAULT 1,at INTEGER,PRIMARY KEY(player,kind,id)) WITHOUT ROWID;
      CREATE TABLE saves(player INTEGER PRIMARY KEY,pick INTEGER,fits TEXT,prefs TEXT,at INTEGER);
      CREATE TABLE blocks(a INTEGER,b INTEGER,at INTEGER,PRIMARY KEY(a,b)) WITHOUT ROWID;
      CREATE TABLE reports(id INTEGER PRIMARY KEY,by INTEGER,about INTEGER,why TEXT,said TEXT,at INTEGER,done INTEGER DEFAULT 0);CREATE INDEX reports_open ON reports(done,id);CREATE INDEX reports_by ON reports(by,at);
      ALTER TABLE players ADD COLUMN muted INTEGER DEFAULT 0;ALTER TABLE players ADD COLUMN banned INTEGER DEFAULT 0`);
    const add=db.prepare('INSERT INTO won(player,kind,id,n,at) VALUES(?,?,?,1,?) ON CONFLICT DO UPDATE SET n=n+1'),once=db.prepare('INSERT OR IGNORE INTO won(player,kind,id,at) VALUES(?,?,?,?)'),best=new Map();
    for(const r of db.prepare('SELECT player,course,t,at FROM runs ORDER BY id').all()){if(!COURSES[r.course])continue;const k=r.player+':'+r.course,old=best.get(k);once.run(r.player,'levels',String(r.course),r.at);for(const c of new Set(COURSES[r.course].types))add.run(r.player,'regions',c,r.at);
      if(old!==undefined&&r.t<old)add.run(r.player,'records','',r.at);if(old!==undefined&&old-r.t>=2)once.run(r.player,'chal','beat',r.at);if(old===undefined||r.t<old)best.set(k,r.t)}},
  db=>db.exec('ALTER TABLE places ADD COLUMN hp INTEGER'),      // hearts, so that leaving does not mend them
  db=>db.exec(`CREATE TABLE items(player INTEGER,item TEXT,n INTEGER,PRIMARY KEY(player,item)) WITHOUT ROWID;
    CREATE TABLE pieces(id INTEGER PRIMARY KEY AUTOINCREMENT,site TEXT,kind TEXT,x INTEGER,y INTEGER,z INTEGER,r INTEGER,by INTEGER,at INTEGER);CREATE INDEX pieces_site ON pieces(site);
    CREATE TABLE homes(player INTEGER PRIMARY KEY,visit INTEGER DEFAULT 1,build INTEGER DEFAULT 0,at INTEGER)`),      // the bag, what is built where, and each player's own island
  db=>{db.exec(`CREATE TABLE logins(player INTEGER PRIMARY KEY,salt TEXT,pass TEXT,at INTEGER);CREATE TABLE keys(key TEXT PRIMARY KEY,player INTEGER,at INTEGER) WITHOUT ROWID;CREATE INDEX keys_player ON keys(player);
    CREATE TABLE meta(k TEXT PRIMARY KEY,v TEXT) WITHOUT ROWID`);db.prepare("INSERT INTO meta VALUES('since',?)").run(new Date().toISOString())},      // passwords, the devices signed in with them, and since when this database has been kept
  db=>db.exec('CREATE TABLE digs(id INTEGER PRIMARY KEY,x INTEGER,y INTEGER,z INTEGER,r INTEGER)'),      // the holes that have been dug in the endless land
];
const DUG=40000;                                      // so many holes are kept; the oldest close again when the server starts
const BY_KEY='SELECT * FROM players WHERE key=? OR id=(SELECT player FROM keys WHERE key=?)';
const RENAME=7*864e5;                                 // how often a name can be changed
const goals=c=>({silver:+(c.times.street*1.1).toFixed(2),gold:c.times.street,platinum:+(c.times.cut*.92).toFixed(2)});
/* Opening the file of a running game. A damaged one is put aside, never deleted, and the newest good backup takes its place. Backups lie next to it, one a day */
const KEEP=7, folder=file=>path.join(path.dirname(file),'backups'), backups=file=>{try{return fs.readdirSync(folder(file)).filter(f=>/^\d{4}-\d\d-\d\d\.db$/.test(f)).sort().reverse().map(f=>path.join(folder(file),f))}catch{return []}};
const damaged=file=>{let db;try{db=new DatabaseSync(file);return db.prepare('PRAGMA quick_check(1)').get().quick_check!=='ok'}catch(e){if([11,26].includes(e.errcode&255))return true;throw e}finally{db?.close()}};
function rescue(file,log=()=>{}){
  if(!fs.existsSync(file)||!damaged(file))return;const good=backups(file).find(f=>!damaged(f)),aside=file+'.damaged-'+Date.now();
  if(!good)throw Error(`The database ${file} is damaged and there is no good backup. Move it away to start with an empty one`);
  for(const end of ['','-wal','-shm'])if(fs.existsSync(file+end))fs.renameSync(file+end,aside+end);fs.copyFileSync(good,file+'.new');fs.renameSync(file+'.new',file);log('database_restored',{from:path.basename(good),kept:path.basename(aside)})}
function open(file){
  const old=file!==':memory:'&&fs.existsSync(file)&&fs.statSync(file).size>0;
  const db=new DatabaseSync(file);db.exec(`PRAGMA busy_timeout=3000;PRAGMA journal_mode=WAL;PRAGMA synchronous=NORMAL;
    CREATE TABLE IF NOT EXISTS players(id INTEGER PRIMARY KEY,code TEXT UNIQUE,key TEXT UNIQUE,name TEXT,wear TEXT,rating REAL DEFAULT 1000);
    CREATE TABLE IF NOT EXISTS runs(id INTEGER PRIMARY KEY,player INTEGER,course INTEGER,t REAL,help INTEGER,at INTEGER,wear TEXT,rec TEXT);
    CREATE INDEX IF NOT EXISTS runs_by ON runs(course,player,t);
    CREATE TABLE IF NOT EXISTS tally(player INTEGER,course INTEGER,caps INTEGER DEFAULT 0,style INTEGER DEFAULT 0,medals INTEGER DEFAULT 0,PRIMARY KEY(player,course));
    CREATE TABLE IF NOT EXISTS friends(a INTEGER,b INTEGER,PRIMARY KEY(a,b));
    CREATE TABLE IF NOT EXISTS notes(id INTEGER PRIMARY KEY,player INTEGER,kind TEXT,by INTEGER,course INTEGER,t REAL,mine REAL,run INTEGER,at INTEGER,seen INTEGER DEFAULT 0,done INTEGER DEFAULT 0);
    CREATE INDEX IF NOT EXISTS notes_by ON notes(player,id);`);
  if(!db.prepare('PRAGMA table_info(players)').all().some(c=>c.name==='wins'))db.exec('ALTER TABLE players ADD COLUMN wins INTEGER DEFAULT 0');     // databases made before wins were counted
  let deep=0;const all=f=>{if(deep)return f();db.exec('BEGIN IMMEDIATE');deep=1;try{const r=f();db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}finally{deep=0}};      // whole or not at all
  const have=db.prepare('PRAGMA user_version').get().user_version;if(have>CHANGES.length){db.close();throw Error(`The database was made by a newer version of the game (${have}, this one knows ${CHANGES.length}). Run that version, or restore a backup`)}
  if(old&&have<CHANGES.length){db.exec('PRAGMA wal_checkpoint(TRUNCATE)');fs.copyFileSync(file,`${file}.before-v${CHANGES.length}`)}       // the way back, should a change turn out wrong
  for(let v=db.prepare('PRAGMA user_version').get().user_version;v<CHANGES.length;v++)all(()=>{CHANGES[v](db);db.exec('PRAGMA user_version='+(v+1))});
  const made=new Map(),q=sql=>{let s=made.get(sql);if(!s)made.set(sql,s=db.prepare(sql));return s}, hash=k=>crypto.createHash('sha256').update(k).digest('hex');
  const D={db,all,MEDALS,goals,
    /* What a player has earned. Everything is a row that exists once, or a count that goes up inside the same transaction as the run it is for, so nothing is given twice */
    gain:(id,kind,key,now=Date.now())=>q('INSERT OR IGNORE INTO won(player,kind,id,at) VALUES(?,?,?,?)').run(id,kind,key,now).changes>0,
    more:(id,kind,key,k=1,now=Date.now())=>q('INSERT INTO won(player,kind,id,n,at) VALUES(?,?,?,?,?) ON CONFLICT DO UPDATE SET n=n+excluded.n').run(id,kind,key,k,now),
    won(id){const w={levels:[],records:0,wins:D.wins(id),golds:q('SELECT COUNT(*) n FROM tally WHERE player=? AND medals&4').get(id).n,sky:{},areas:[],secrets:[],chal:[],regions:{},lights:[],chests:[],finds:[],embers:0,made:[],beat:[],done:[],quest:{},bag:D.bag(id)};
      for(const r of q('SELECT kind,id,n FROM won WHERE player=?').all(id))if(r.kind==='records'||r.kind==='embers')w[r.kind]=r.n;else if(r.kind==='regions'||r.kind==='quest')w[r.kind][r.id]=r.n;else if(r.kind==='stars'){const [c,i]=r.id.split(':');w.sky[c]=(w.sky[c]||0)|1<<i}else w[r.kind].push(r.id);return w},
    /* The bag. trade takes everything in cost and adds everything in gives, or does nothing and says false. A full stack stays full */
    bag:id=>Object.fromEntries(q('SELECT item,n FROM items WHERE player=? AND n>0').all(id).map(r=>[r.item,r.n])),
    trade:(id,cost,gives,made)=>all(()=>{if(!canPay(D.bag(id),cost)||made&&!D.gain(id,'made',made))return false;for(const [k,n] of Object.entries(cost))q('UPDATE items SET n=n-? WHERE player=? AND item=?').run(n,id,k);
      for(const [k,n] of Object.entries(gives))q('INSERT INTO items VALUES(?,?,?) ON CONFLICT DO UPDATE SET n=MIN(n+excluded.n,?)').run(id,k,Math.min(n,STACK),STACK);return true}),
    /* A quest handed in: what it asked for is taken, what it promised is given, once, or nothing happens */
    quest:(id,k,{bring={},gives={},embers=0})=>all(()=>canPay(D.bag(id),bring)&&D.gain(id,'done',k)&&(D.trade(id,bring,gives),embers&&D.more(id,'embers','',embers),true)),
    /* Buildings: one row for each piece, written when it is placed and deleted when it is taken away. site: 'home:<player>' or the name of a region */
    pieces:site=>q('SELECT id,kind,x,y,z,r,by FROM pieces WHERE site=? ORDER BY id').all(site),
    build:(site,o,by,cost,now=Date.now())=>all(()=>D.trade(by,cost,{})?Number(q('INSERT INTO pieces(site,kind,x,y,z,r,by,at) VALUES(?,?,?,?,?,?,?,?)').run(site,o.kind,o.x,o.y,o.z,o.r,by,now).lastInsertRowid):0),
    unbuild:(o,cost)=>all(()=>q('DELETE FROM pieces WHERE id=?').run(o.id).changes>0&&D.trade(o.by,{},cost)),
    digs(){q('DELETE FROM digs WHERE id<=(SELECT MAX(id) FROM digs)-?').run(DUG);return q('SELECT x,y,z,r FROM digs ORDER BY id').all().map(o=>[o.x,o.y,o.z,o.r])}, dug:b=>q('INSERT INTO digs(x,y,z,r) VALUES(?,?,?,?)').run(...b),
    home:id=>q('SELECT visit,build FROM homes WHERE player=?').get(id), claimHome:(id,now=Date.now())=>q('INSERT OR IGNORE INTO homes(player,at) VALUES(?,?)').run(id,now).changes>0,
    openHome:(id,visit,build)=>q('UPDATE homes SET visit=?,build=? WHERE player=?').run(visit,build,id),
    keep:(id,s,now=Date.now())=>q('INSERT OR REPLACE INTO saves VALUES(?,?,?,?,?)').run(id,s.at,JSON.stringify(s.fits),JSON.stringify(s.prefs),now),
    kept(id){const s=q('SELECT * FROM saves WHERE player=?').get(id);return s?{at:s.pick,fits:JSON.parse(s.fits),prefs:JSON.parse(s.prefs)}:null},
    block:(a,b,now=Date.now())=>all(()=>{q('INSERT OR IGNORE INTO blocks VALUES(?,?,?)').run(a,b,now);q('DELETE FROM friends WHERE (a=? AND b=?) OR (a=? AND b=?)').run(a,b,b,a)}), unblock:(a,b)=>q('DELETE FROM blocks WHERE a=? AND b=?').run(a,b),
    blocked:a=>q('SELECT p.id pid,p.name FROM blocks b JOIN players p ON p.id=b.b WHERE b.a=? ORDER BY p.name').all(a), apart:(a,b)=>!!q('SELECT 1 FROM blocks WHERE (a=? AND b=?) OR (a=? AND b=?)').get(a,b,b,a),
    mutual:(a,b)=>q('SELECT COUNT(*) n FROM friends WHERE (a=? AND b=?) OR (a=? AND b=?)').get(a,b,b,a).n===2,
    report:(by,about,why,said,now=Date.now())=>q('INSERT INTO reports(by,about,why,said,at) VALUES(?,?,?,?,?)').run(by,about,why,JSON.stringify(said),now), reported:(by,since)=>q('SELECT COUNT(*) n FROM reports WHERE by=? AND at>?').get(by,since).n,
    about:id=>q('SELECT r.id,r.why,r.said,r.at,r.done,b.name byName,b.code byCode FROM reports r JOIN players b ON b.id=r.by WHERE r.about=? ORDER BY r.id').all(id),
    reports:()=>q('SELECT r.id,r.why,r.said,r.at,a.name,a.code,b.name byName,b.code byCode,(SELECT COUNT(DISTINCT by) FROM reports WHERE about=r.about) people FROM reports r JOIN players a ON a.id=r.about JOIN players b ON b.id=r.by WHERE done=0 ORDER BY r.id').all(), settled:id=>q('UPDATE reports SET done=1 WHERE id=?').run(id).changes,
    hush:(id,until)=>q('UPDATE players SET muted=? WHERE id=?').run(until,id), ban:(id,until)=>q('UPDATE players SET banned=? WHERE id=?').run(until,id), unname:id=>q("UPDATE players SET name='Runner #'||code,uname=NULL,named_at=0 WHERE id=?").run(id),
    standing:id=>q('SELECT name,uname,muted,banned FROM players WHERE id=?').get(id), touched:()=>q('PRAGMA data_version').get().data_version,      // changes when another program, such as moderate.js, writes
    async backup(now=new Date()){                     // one a day, written beside the game while it runs, and only given its name once it is whole
      if(file===':memory:')return null;const to=path.join(folder(file),now.toISOString().slice(0,10)+'.db');if(fs.existsSync(to))return null;fs.mkdirSync(folder(file),{recursive:true});
      fs.rmSync(to+'.part',{force:true});await backup(db,to+'.part');fs.renameSync(to+'.part',to);for(const old of backups(file).slice(KEEP))fs.unlinkSync(old);return to},
    login(key){if(typeof key==='string'&&/^[0-9a-f]{64}$/.test(key)){const p=q(BY_KEY).get(hash(key),hash(key));if(p)return {...p,secret:key}}
      const secret=crypto.randomBytes(32).toString('hex');for(;;){const code=[...crypto.randomBytes(6)].map(b=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b&31]).join('');if(q('SELECT 1 FROM players WHERE code=?').get(code))continue;
        const id=Number(q('INSERT INTO players(code,key,name,wear) VALUES(?,?,?,?)').run(code,hash(secret),'Runner #'+code,'{}').lastInsertRowid);return {...q('SELECT * FROM players WHERE id=?').get(id),secret}}},
    known:key=>typeof key!=='string'||!/^[0-9a-f]{64}$/.test(key)?null:(q(BY_KEY).get(hash(key),hash(key))||null),
    /* Signing in from anywhere. The first key of a player is in players, those of further devices are in keys; all are kept as hashes only */
    since:()=>q("SELECT v FROM meta WHERE k='since'").get().v, cloud:id=>q('SELECT salt,pass FROM logins WHERE player=?').get(id)||null,
    account(name){const p=q('SELECT id FROM players WHERE uname=?').get(nameKey(name))||q('SELECT id FROM players WHERE code=?').get(name.replace(/^runner\s*#?/i,'').trim().toUpperCase());return p?.id},
    setPass:(id,salt,pass,key,now=Date.now())=>all(()=>{q('INSERT OR REPLACE INTO logins VALUES(?,?,?,?)').run(id,salt,pass,now);q('DELETE FROM keys WHERE player=?').run(id);q('UPDATE players SET key=? WHERE id=?').run(hash(key),id)}),      // every other device has to sign in again
    signIn:(id,now=Date.now())=>all(()=>{const secret=crypto.randomBytes(32).toString('hex');q('INSERT INTO keys VALUES(?,?,?)').run(hash(secret),id,now);q('DELETE FROM keys WHERE player=? AND key NOT IN (SELECT key FROM keys WHERE player=? ORDER BY at DESC,key LIMIT 10)').run(id,id);return secret}),
    signOut:(id,key)=>all(()=>{if(!D.cloud(id))return false;q('DELETE FROM keys WHERE player=? AND key=?').run(id,hash(key));q('UPDATE players SET key=? WHERE id=? AND key=?').run(hash(crypto.randomBytes(32)),id,hash(key));return true}),
    dress:(id,wear)=>q('UPDATE players SET wear=? WHERE id=?').run(JSON.stringify(wear),id),
    /* The only way a name is ever written. Returns why not, or null. The unique index decides who was first */
    claim(id,name,now=Date.now()){
      const bad=badName(name);if(bad)return bad;const me=q('SELECT name,uname,named_at FROM players WHERE id=?').get(id),key=nameKey(name),same=me.uname===key;
      if(same&&me.name===name)return null;if(me.uname&&!same&&now-me.named_at<RENAME)return `You can change your name again in ${Math.ceil((RENAME-now+me.named_at)/864e5)} days.`;
      try{q('UPDATE players SET name=?,uname=?,named_at=? WHERE id=?').run(name,key,same?me.named_at:now,id);return null}
      catch(e){if(/UNIQUE/.test(e.message))return 'Somebody already has that name.';throw e}},
    place:id=>q('SELECT region,x,y,z,yaw,cp,hp FROM places WHERE player=?').get(id),
    savePlaces(l,now=Date.now()){if(l.length)all(()=>{for(const [id,o] of l)q('INSERT OR REPLACE INTO places(player,region,x,y,z,yaw,cp,hp,at) VALUES(?,?,?,?,?,?,?,?,?)').run(id,o.region,o.x,o.y,o.z,o.yaw,o.cp,o.hp??null,now)})},
    rate:(id,v)=>q('UPDATE players SET rating=? WHERE id=?').run(v,id),
    win:id=>q('UPDATE players SET wins=wins+1 WHERE id=?').run(id), wins:id=>q('SELECT wins FROM players WHERE id=?').get(id).wins,
    caps:id=>q('SELECT COALESCE(SUM(caps),0) n FROM tally WHERE player=?').get(id).n,
    byCode:c=>q('SELECT id,name,code FROM players WHERE code=?').get(c), player:id=>q('SELECT id,name,code FROM players WHERE id=?').get(id),
    pb:(id,c)=>q('SELECT MIN(t) t FROM runs WHERE player=? AND course=?').get(id,c).t,
    top:c=>q('SELECT id,player,t FROM runs WHERE course=? ORDER BY t,id LIMIT 1').get(c),
    run:id=>q('SELECT r.*,p.name FROM runs r JOIN players p ON p.id=r.player WHERE r.id=?').get(id),
    myRun:(id,c)=>q('SELECT id,t FROM runs WHERE player=? AND course=? AND rec IS NOT NULL ORDER BY t,id LIMIT 1').get(id,c),
    tally(id,c,caps,style,medals){q('INSERT INTO tally(player,course,caps,style,medals) VALUES(?,?,?,?,?) ON CONFLICT(player,course) DO UPDATE SET caps=caps+excluded.caps,style=MAX(style,excluded.style),medals=medals|excluded.medals').run(id,c,caps,style,medals)},
    medals:id=>q('SELECT course,medals FROM tally WHERE player=?').all(id),
    addRun(id,c,t,help,wear,rec,springs,now=Date.now()){
      const old=D.pb(id,c),top=D.top(c),run=Number(q('INSERT INTO runs(player,course,t,help,at,wear,rec) VALUES(?,?,?,?,?,?,?)').run(id,c,t,help?1:0,now,JSON.stringify(wear),JSON.stringify(rec)).lastInsertRowid);
      // recordings are big: keep only those that can still be raced (best ever and best this week, with and without ghosts, and any used in a challenge)
      const keep=[0,now-WEEK].flatMap(from=>[0,1].map(h=>q('SELECT id FROM runs WHERE player=? AND course=? AND help=? AND at>=? ORDER BY t,id LIMIT 1').get(id,c,h,from)?.id??0));
      q('UPDATE runs SET rec=NULL WHERE player=? AND course=? AND rec IS NOT NULL AND id NOT IN (?,?,?,?) AND id NOT IN (SELECT run FROM notes WHERE run IS NOT NULL)').run(id,c,...keep);
      const g=goals(COURSES[c]),m=1|(t<=g.silver?2:0)|(t<=g.gold?4:0)|(t<=g.platinum?8:0)|(springs>=3?16:0);
      return {run,old,best:old===null||t<old,record:!top||t<top.t,top,medals:m}},
    board(c,tab,help,me){                              // the best of each player, fastest first
      if(tab==='caps'||tab==='style')return q(`SELECT p.id pid,p.name,a.${tab} v FROM tally a JOIN players p ON p.id=a.player WHERE a.course=? AND a.${tab}>0 ORDER BY v DESC,p.id LIMIT 50`).all(c);
      const w=['r.course=?'],v=[c];if(help===0||help===1){w.push('r.help=?');v.push(help)}if(tab==='week'){w.push('r.at>=?');v.push(Date.now()-WEEK)}
      if(tab==='friends'){w.push('(r.player=? OR r.player IN (SELECT b FROM friends WHERE a=?))');v.push(me,me)}if(tab==='me'){return q(`SELECT r.id run,p.id pid,p.name,r.t v,r.help,r.at,r.rec IS NOT NULL race FROM runs r JOIN players p ON p.id=r.player WHERE ${w.join(' AND ')} AND r.player=? ORDER BY r.t LIMIT 20`).all(...v,me)}
      return q(`SELECT r.id run,p.id pid,p.name,MIN(r.t) v,r.help,r.at,r.rec IS NOT NULL race FROM runs r JOIN players p ON p.id=r.player WHERE ${w.join(' AND ')} GROUP BY r.player ORDER BY v,r.id LIMIT 50`).all(...v)},
    befriend:(a,b)=>q('INSERT OR IGNORE INTO friends VALUES(?,?)').run(a,b), unfriend:(a,b)=>q('DELETE FROM friends WHERE a=? AND b=?').run(a,b),
    friends:a=>q('SELECT p.id pid,p.name,p.code,EXISTS(SELECT 1 FROM friends g WHERE g.a=f.b AND g.b=f.a) mutual FROM friends f JOIN players p ON p.id=f.b WHERE f.a=? ORDER BY p.name LIMIT 100').all(a),
    linked:id=>q('SELECT a id FROM friends WHERE b=? UNION SELECT b FROM friends WHERE a=?').all(id,id).map(x=>x.id),
    note(player,kind,by,course,t,mine,run){const id=Number(q('INSERT INTO notes(player,kind,by,course,t,mine,run,at) VALUES(?,?,?,?,?,?,?,?)').run(player,kind,by,course,t,mine??null,run??null,Date.now()).lastInsertRowid);
      q('DELETE FROM notes WHERE player=? AND id NOT IN (SELECT id FROM notes WHERE player=? ORDER BY id DESC LIMIT 50)').run(player,player);return id},
    notes:id=>q('SELECT n.id,n.kind,n.by pid,p.name,n.course,n.t,n.mine,n.run,n.at,n.seen,n.done FROM notes n JOIN players p ON p.id=n.by WHERE n.player=? ORDER BY n.id DESC').all(id),
    noteOf:(id,me)=>q('SELECT * FROM notes WHERE id=? AND player=?').get(id,me), close:id=>q('UPDATE notes SET done=1 WHERE id=?').run(id), seen:id=>q('UPDATE notes SET seen=1 WHERE player=?').run(id),
    sent:(by,since)=>q("SELECT COUNT(*) n FROM notes WHERE by=? AND kind='challenge' AND at>?").get(by,since).n,
  };return D}
module.exports=Object.assign(open,{rescue,backups});
