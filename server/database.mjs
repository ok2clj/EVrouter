import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';

// The existing routes and Drizzle D1 driver share this small, tested adapter.
// A batch executes synchronously inside one SQLite transaction, with no await gap.
export function openDatabase(path,migrations){
 const sqlite=new DatabaseSync(path,{timeout:5000});
 sqlite.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');
 sqlite.exec('CREATE TABLE IF NOT EXISTS server_migrations (name TEXT PRIMARY KEY, checksum TEXT NOT NULL)');
 for(const name of readdirSync(migrations).filter(n=>/^\d+.*\.sql$/.test(n)).sort()){
  const sql=readFileSync(join(migrations,name),'utf8'),checksum=createHash('sha256').update(sql).digest('hex');
  const old=sqlite.prepare('SELECT checksum FROM server_migrations WHERE name=?').get(name);
  if(old){if(old.checksum!==checksum)throw new Error('Changed applied migration: '+name);continue;}
  sqlite.exec('BEGIN IMMEDIATE');try{sqlite.exec(sql);sqlite.prepare('INSERT INTO server_migrations VALUES (?,?)').run(name,checksum);sqlite.exec('COMMIT');}catch(e){sqlite.exec('ROLLBACK');throw e;}
 }
 sqlite.exec(`CREATE TABLE IF NOT EXISTS server_users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, password_hash TEXT NOT NULL, created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS server_sessions (hash TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES server_users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
 CREATE INDEX IF NOT EXISTS server_sessions_owner ON server_sessions(owner);
 CREATE TABLE IF NOT EXISTS server_limits (id TEXT PRIMARY KEY, until INTEGER NOT NULL, count INTEGER NOT NULL);`);
 sqlite.exec(`CREATE TABLE IF NOT EXISTS server_admins (owner TEXT PRIMARY KEY REFERENCES server_users(id) ON DELETE CASCADE);
 CREATE TABLE IF NOT EXISTS server_invitations (id TEXT PRIMARY KEY, hash TEXT NOT NULL UNIQUE, created INTEGER NOT NULL, expires INTEGER NOT NULL, used INTEGER, revoked INTEGER, creator TEXT NOT NULL REFERENCES server_users(id));
 CREATE TABLE IF NOT EXISTS server_catalogues (id TEXT PRIMARY KEY, payload TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS server_jobs (id TEXT PRIMARY KEY, attempted INTEGER NOT NULL, running_until INTEGER NOT NULL, checked INTEGER, status TEXT, error TEXT);`);
 sqlite.exec('CREATE TABLE IF NOT EXISTS server_settings (id TEXT PRIMARY KEY, payload TEXT NOT NULL)');
 function prepare(sql,params=[]){
  function execute(method){const s=sqlite.prepare(sql);if(method==='raw'){s.setReturnArrays(true);return s.all(...params);}
   if(method==='first')return s.get(...params)??null;
   const results=s.all(...params),changes=Number(sqlite.prepare('SELECT changes() n').get().n);
   return {success:true,results,meta:{changes,last_row_id:Number(sqlite.prepare('SELECT last_insert_rowid() n').get().n)}};
  }
  return {bind(...values){return prepare(sql,values);},async first(column){const row=execute('first');return column?row?.[column]??null:row;},async all(){return execute('all');},async raw(){return execute('raw');},async run(){return execute('all');},_execute(){return execute('all');}};
 }
 const db={prepare,async batch(statements){sqlite.exec('BEGIN IMMEDIATE');try{const result=statements.map(s=>s._execute());sqlite.exec('COMMIT');return result;}catch(e){sqlite.exec('ROLLBACK');throw e;}},async exec(sql){sqlite.exec(sql);return {count:1,duration:0};}};
 return {sqlite,db};
}
