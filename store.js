// Everything that outlives a race: players, runs, captures, friends and messages, in one SQLite file
const {DatabaseSync}=require('node:sqlite'),crypto=require('crypto'),{COURSES}=require('./sim'),{nameKey,badName}=require('./names');
const WEEK=7*864e5, MEDALS=['Bronze','Silver','Gold','Platinum','Secret'];
// Changes to the database's shape, in order. PRAGMA user_version counts those already made; each runs once, whole or not at all
const CHANGES=[
  db=>{                                               // unique names, and where each player was in the world. Of two old players with one name the first keeps it, the other is asked for a new one
    db.exec(`ALTER TABLE players ADD COLUMN uname TEXT;ALTER TABLE players ADD COLUMN named_at INTEGER DEFAULT 0;CREATE UNIQUE INDEX players_uname ON players(uname);
      CREATE TABLE places(player INTEGER PRIMARY KEY,region TEXT,x REAL,y REAL,z REAL,yaw REAL,cp INTEGER,at INTEGER)`);
    const put=db.prepare('UPDATE OR IGNORE players SET uname=? WHERE id=?');for(const p of db.prepare('SELECT id,name FROM players ORDER BY id').all())if(p.name&&!/^Runner [A-Z2-9]{3}$/.test(p.name)&&!badName(p.name))put.run(nameKey(p.name),p.id)},
];
const RENAME=7*864e5;                                 // how often a name can be changed
const goals=c=>({silver:+(c.times.street*1.1).toFixed(2),gold:c.times.street,platinum:+(c.times.cut*.92).toFixed(2)});
module.exports=function open(file){
  const db=new DatabaseSync(file);db.exec(`PRAGMA journal_mode=WAL;PRAGMA synchronous=NORMAL;
    CREATE TABLE IF NOT EXISTS players(id INTEGER PRIMARY KEY,code TEXT UNIQUE,key TEXT UNIQUE,name TEXT,wear TEXT,rating REAL DEFAULT 1000);
    CREATE TABLE IF NOT EXISTS runs(id INTEGER PRIMARY KEY,player INTEGER,course INTEGER,t REAL,help INTEGER,at INTEGER,wear TEXT,rec TEXT);
    CREATE INDEX IF NOT EXISTS runs_by ON runs(course,player,t);
    CREATE TABLE IF NOT EXISTS tally(player INTEGER,course INTEGER,caps INTEGER DEFAULT 0,style INTEGER DEFAULT 0,medals INTEGER DEFAULT 0,PRIMARY KEY(player,course));
    CREATE TABLE IF NOT EXISTS friends(a INTEGER,b INTEGER,PRIMARY KEY(a,b));
    CREATE TABLE IF NOT EXISTS notes(id INTEGER PRIMARY KEY,player INTEGER,kind TEXT,by INTEGER,course INTEGER,t REAL,mine REAL,run INTEGER,at INTEGER,seen INTEGER DEFAULT 0,done INTEGER DEFAULT 0);
    CREATE INDEX IF NOT EXISTS notes_by ON notes(player,id);`);
  if(!db.prepare('PRAGMA table_info(players)').all().some(c=>c.name==='wins'))db.exec('ALTER TABLE players ADD COLUMN wins INTEGER DEFAULT 0');     // databases made before wins were counted
  const all=f=>{db.exec('BEGIN IMMEDIATE');try{const r=f();db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}};
  for(let v=db.prepare('PRAGMA user_version').get().user_version;v<CHANGES.length;v++)all(()=>{CHANGES[v](db);db.exec('PRAGMA user_version='+(v+1))});
  const made=new Map(),q=sql=>{let s=made.get(sql);if(!s)made.set(sql,s=db.prepare(sql));return s}, hash=k=>crypto.createHash('sha256').update(k).digest('hex');
  const D={db,MEDALS,goals,
    login(key){if(typeof key==='string'&&/^[0-9a-f]{64}$/.test(key)){const p=q('SELECT * FROM players WHERE key=?').get(hash(key));if(p)return {...p,secret:key}}
      const secret=crypto.randomBytes(32).toString('hex');for(;;){const code=[...crypto.randomBytes(6)].map(b=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b&31]).join('');if(q('SELECT 1 FROM players WHERE code=?').get(code))continue;
        const id=Number(q('INSERT INTO players(code,key,name,wear) VALUES(?,?,?,?)').run(code,hash(secret),'Runner #'+code,'{}').lastInsertRowid);return {...q('SELECT * FROM players WHERE id=?').get(id),secret}}},
    known:key=>typeof key==='string'&&/^[0-9a-f]{64}$/.test(key)&&!!q('SELECT 1 FROM players WHERE key=?').get(hash(key)),
    dress:(id,wear)=>q('UPDATE players SET wear=? WHERE id=?').run(JSON.stringify(wear),id),
    /* The only way a name is ever written. Returns why not, or null. The unique index decides who was first */
    claim(id,name,now=Date.now()){
      const bad=badName(name);if(bad)return bad;const me=q('SELECT name,uname,named_at FROM players WHERE id=?').get(id),key=nameKey(name),same=me.uname===key;
      if(same&&me.name===name)return null;if(me.uname&&!same&&now-me.named_at<RENAME)return `You can change your name again in ${Math.ceil((RENAME-now+me.named_at)/864e5)} days.`;
      try{q('UPDATE players SET name=?,uname=?,named_at=? WHERE id=?').run(name,key,same?me.named_at:now,id);return null}
      catch(e){if(/UNIQUE/.test(e.message))return 'Somebody already has that name.';throw e}},
    place:id=>q('SELECT region,x,y,z,yaw,cp FROM places WHERE player=?').get(id),
    savePlaces(l,now=Date.now()){if(l.length)all(()=>{for(const [id,o] of l)q('INSERT OR REPLACE INTO places VALUES(?,?,?,?,?,?,?,?)').run(id,o.region,o.x,o.y,o.z,o.yaw,o.cp,now)})},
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
    friends:a=>q('SELECT p.id pid,p.name,p.code FROM friends f JOIN players p ON p.id=f.b WHERE f.a=? ORDER BY p.name LIMIT 100').all(a),
    linked:id=>q('SELECT a id FROM friends WHERE b=? UNION SELECT b FROM friends WHERE a=?').all(id,id).map(x=>x.id),
    note(player,kind,by,course,t,mine,run){const id=Number(q('INSERT INTO notes(player,kind,by,course,t,mine,run,at) VALUES(?,?,?,?,?,?,?,?)').run(player,kind,by,course,t,mine??null,run??null,Date.now()).lastInsertRowid);
      q('DELETE FROM notes WHERE player=? AND id NOT IN (SELECT id FROM notes WHERE player=? ORDER BY id DESC LIMIT 50)').run(player,player);return id},
    notes:id=>q('SELECT n.id,n.kind,n.by pid,p.name,n.course,n.t,n.mine,n.run,n.at,n.seen,n.done FROM notes n JOIN players p ON p.id=n.by WHERE n.player=? ORDER BY n.id DESC').all(id),
    noteOf:(id,me)=>q('SELECT * FROM notes WHERE id=? AND player=?').get(id,me), close:id=>q('UPDATE notes SET done=1 WHERE id=?').run(id), seen:id=>q('UPDATE notes SET seen=1 WHERE player=?').run(id),
    sent:(by,since)=>q("SELECT COUNT(*) n FROM notes WHERE by=? AND kind='challenge' AND at>?").get(by,since).n,
  };return D};
