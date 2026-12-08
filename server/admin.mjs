import {existsSync} from 'node:fs';
import {mkdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {Writable} from 'node:stream';
import {createInterface} from 'node:readline/promises';
import {backup} from 'node:sqlite';
import {getServerState} from './state.mjs';
import {hashPassword} from './auth.mjs';
import {rotateInvitation} from './invitation.mjs';
if(existsSync('.env'))process.loadEnvFile('.env');
const state=getServerState(),[command,email]=process.argv.slice(2);
if(command==='invitation')console.log(state.registrationCode);
else if(command==='rotate-invitation')console.log(rotateInvitation(state.directory,process.env.REGISTRATION_CODE));
else if(command==='users')console.table(state.sqlite.prepare('SELECT email,name,EXISTS(SELECT 1 FROM server_admins a WHERE a.owner=server_users.id) AS admin FROM server_users ORDER BY email').all());
else if(command==='grant-admin'||command==='revoke-admin'){
 if(!email)throw new Error('Use: node server/admin.mjs '+command+' user@example.cz');
 const user=state.sqlite.prepare('SELECT id FROM server_users WHERE email=?').get(email.trim().toLowerCase());if(!user)throw new Error('Account not found. Register the account first.');
 if(command==='grant-admin')state.sqlite.prepare('INSERT OR IGNORE INTO server_admins(owner) VALUES (?)').run(user.id);
 else state.sqlite.prepare('DELETE FROM server_admins WHERE owner=?').run(user.id);
 console.log(command==='grant-admin'?'Administrator role granted. Open /admin after signing in.':'Administrator role revoked.');
}
else if(command==='reset-password'){
 if(!email||!process.stdin.isTTY)throw new Error('Use an interactive terminal: node server/admin.mjs reset-password user@example.cz');
 const user=state.sqlite.prepare('SELECT id FROM server_users WHERE email=?').get(email.toLowerCase());if(!user)throw new Error('Account not found.');
 let muted=false;const output=new Writable({write(chunk,_encoding,callback){if(!muted)process.stdout.write(chunk);callback();}});
 const rl=createInterface({input:process.stdin,output,terminal:true});async function secret(prompt){process.stdout.write(prompt);muted=true;try{return await rl.question('');}finally{muted=false;process.stdout.write('\n');}}
 let password,confirmation;try{password=await secret('New password (at least 12 characters): ');confirmation=await secret('Repeat password: ');}finally{rl.close();}
 if(password!==confirmation||password.length<12||password.length>256)throw new Error('Passwords must match and contain 12–256 characters.');
 const hash=await hashPassword(password);await state.db.batch([state.db.prepare('UPDATE server_users SET password_hash=? WHERE id=?').bind(hash,user.id),state.db.prepare('DELETE FROM server_sessions WHERE owner=?').bind(user.id)]);console.log('Password changed; all account sessions revoked.');
}else if(command==='backup'){
 const directory=join(state.directory,'backups');await mkdir(directory,{recursive:true,mode:0o700});const destination=join(directory,'evrouter-'+new Date().toISOString().replace(/[:.]/g,'-')+'.db');await backup(state.sqlite,destination);console.log(destination);console.log('Also back up encryption.key and registration.code securely, separately from this database.');
}else{console.log('Commands: invitation | rotate-invitation | users | grant-admin EMAIL | revoke-admin EMAIL | reset-password EMAIL | backup');process.exitCode=1;}
state.sqlite.close();
