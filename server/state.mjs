import {mkdirSync,readFileSync,writeFileSync,chmodSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {randomBytes} from 'node:crypto';
import {openDatabase} from './database.mjs';
import {readInvitation,normalizeInvitation} from './invitation.mjs';
const symbol=Symbol.for('evrouter.standalone.state.v1');
export function getServerState(){
 if(globalThis[symbol])return globalThis[symbol];
 const input=process.env.APP_URL;if(!input)throw new Error('Set APP_URL to the public HTTPS address (or a loopback HTTP address for local testing).');
 const url=new URL(input);if(url.username||url.password||url.pathname!=='/'||url.search||url.hash||!['https:','http:'].includes(url.protocol))throw new Error('APP_URL must be an origin without path, credentials or query.');
 if(url.protocol!=='https:'&&!['localhost','127.0.0.1','[::1]'].includes(url.hostname))throw new Error('Public APP_URL requires HTTPS.');
 const directory=resolve(process.env.DATA_DIR??'data-server');mkdirSync(directory,{recursive:true,mode:0o700});chmodSync(directory,0o700);
 function persistentSecret(name,provided){const path=join(directory,name);let existing;try{existing=readFileSync(path,'utf8').trim();}catch(e){if(e.code!=='ENOENT')throw e;}
  if(existing&&provided&&existing!==provided)throw new Error('Configured secret differs from persisted '+name+'. Migrate encrypted data before rotating it.');
  if(existing)return existing;const value=provided||randomBytes(32).toString('base64');writeFileSync(path,value+'\n',{mode:0o600,flag:'wx'});chmodSync(path,0o600);return value;
 }
 const key=persistentSecret('encryption.key',process.env.RENAULT_TOKEN_KEY);if(Buffer.from(key,'base64').length!==32)throw new Error('RENAULT_TOKEN_KEY must encode 32 random bytes.');
 persistentSecret('registration.code',normalizeInvitation(process.env.REGISTRATION_CODE));
 const database=openDatabase(join(directory,'evrouter.db'),resolve('drizzle'));chmodSync(join(directory,'evrouter.db'),0o600);
 globalThis[symbol]={...database,directory,key,get registrationCode(){return readInvitation(directory);},origin:url.origin,secure:url.protocol==='https:',cookieName:url.protocol==='https:'?'__Host-evrouter_session':'evrouter_session_dev'};
 return globalThis[symbol];
}
