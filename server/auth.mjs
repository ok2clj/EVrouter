import {randomBytes,randomUUID,createHash,timingSafeEqual,scrypt} from 'node:crypto';
import {promisify} from 'node:util';
import {normalizeInvitation} from './invitation.mjs';
const derive=promisify(scrypt),options={N:65536,r:8,p:2,maxmem:96*1024*1024};
const digest=value=>createHash('sha256').update(value).digest('hex');
let hashing=0;
export async function hashPassword(password){if(hashing>=2)throw Object.assign(new Error('Server je zaneprázdněný, zkuste to později.'),{status:503});hashing++;try{const salt=randomBytes(16).toString('hex'),hash=await derive(password,salt,64,options);return `scrypt-v1$${salt}$${hash.toString('hex')}`;}finally{hashing--;}}
export async function verifyPassword(password,encoded){if(hashing>=2)throw Object.assign(new Error('Server je zaneprázdněný, zkuste to později.'),{status:503});hashing++;try{const [version,salt,hash]=encoded.split('$');if(version!=='scrypt-v1'||!salt||!hash)return false;const actual=await derive(password,salt,64,options),expected=Buffer.from(hash,'hex');return actual.length===expected.length&&timingSafeEqual(actual,expected);}finally{hashing--;}}
const dummy='scrypt-v1$00000000000000000000000000000000$'+'00'.repeat(64);
function tokenFromCookie(state,cookie=''){const matches=cookie.split(';').map(v=>v.trim()).filter(v=>v.startsWith(state.cookieName+'='));if(matches.length!==1)return null;const token=matches[0].slice(state.cookieName.length+1);return /^[a-f0-9]{64}$/.test(token)?token:null;}
export function sessionUser(state,cookie){const token=tokenFromCookie(state,cookie??'');if(!token)return null;const row=state.sqlite.prepare('SELECT u.id,u.email,u.name,EXISTS(SELECT 1 FROM server_admins a WHERE a.owner=u.id) AS admin FROM server_sessions s JOIN server_users u ON u.id=s.owner WHERE s.hash=? AND s.expires>?').get(digest(token),Date.now());return row?{userId:row.id,email:row.email,displayName:row.name,fullName:row.name,isAdmin:!!row.admin}:null;}
function cookie(state,token,age){return `${state.cookieName}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${age}${state.secure?'; Secure':''}`;}
function limit(state,id,max,window){const now=Date.now();state.sqlite.prepare('DELETE FROM server_limits WHERE until<=?').run(now);const row=state.sqlite.prepare(`INSERT INTO server_limits(id,until,count) VALUES (?,?,1) ON CONFLICT(id) DO UPDATE SET count=count+1 WHERE count<? RETURNING count`).get(id,now+window,max);if(!row)throw Object.assign(new Error('Příliš mnoho pokusů. Vyčkejte před dalším přihlášením.'),{status:429});}
function response(data,status=200,extra={}){return Response.json(data,{status,headers:{'Cache-Control':'no-store','Referrer-Policy':'no-referrer',...extra}});}
export async function handleAuth(state,request){
 if(request.method!=='POST')return response({error:'Metoda není povolena.'},405);
 if(request.headers.get('origin')!==state.origin||new URL(request.url).origin!==state.origin)return response({error:'Požadavek není povolen. Ověřte veřejnou URL a proxy.'},403);
 try{
  if(!request.headers.get('content-type')?.startsWith('application/json'))return response({error:'Očekáván JSON.'},415);
  const text=await request.text();if(text.length>5000)return response({error:'Příliš velký požadavek.'},413);const input=JSON.parse(text);
  if(input.action==='logout'){const token=tokenFromCookie(state,request.headers.get('cookie')??'');if(token)state.sqlite.prepare('DELETE FROM server_sessions WHERE hash=?').run(digest(token));return response({ok:true},200,{'Set-Cookie':cookie(state,'',0)});}
  if(input.action==='password'){
   const user=sessionUser(state,request.headers.get('cookie'));if(!user)return response({error:'Přihlaste se.'},401);limit(state,'password:'+user.userId,5,15*60000);
   if(typeof input.password!=='string'||input.password.length>256||typeof input.newPassword!=='string'||input.newPassword.length<12||input.newPassword.length>256)return response({error:'Nové heslo musí mít 12–256 znaků.'},400);
   const row=state.sqlite.prepare('SELECT password_hash FROM server_users WHERE id=?').get(user.userId);if(!await verifyPassword(input.password,row.password_hash))return response({error:'Nesprávné současné heslo.'},401);
   const hash=await hashPassword(input.newPassword);state.sqlite.exec('BEGIN IMMEDIATE');try{state.sqlite.prepare('UPDATE server_users SET password_hash=? WHERE id=?').run(hash,user.userId);state.sqlite.prepare('DELETE FROM server_sessions WHERE owner=?').run(user.userId);state.sqlite.exec('COMMIT');}catch(e){state.sqlite.exec('ROLLBACK');throw e;}return response({ok:true},200,{'Set-Cookie':cookie(state,'',0)});
  }
  if(!['login','register'].includes(input.action))return response({error:'Neznámá akce.'},400);
  limit(state,'auth:global',60,60000);
  const email=typeof input.email==='string'?input.email.trim().toLowerCase():'';if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||typeof input.password!=='string'||input.password.length<1||input.password.length>256)return response({error:'Zkontrolujte e-mail a heslo.'},400);
  limit(state,'auth:'+digest(email),10,15*60000);
  let user=state.sqlite.prepare('SELECT * FROM server_users WHERE email=?').get(email);
  if(input.action==='register'){
   const code=normalizeInvitation(input.registrationCode),codeHash=digest(code),legacy=timingSafeEqual(Buffer.from(codeHash),Buffer.from(digest(state.registrationCode)));
   const invitation=legacy?null:state.sqlite.prepare('SELECT id FROM server_invitations WHERE hash=? AND used IS NULL AND revoked IS NULL AND expires>?').get(codeHash,Date.now());
   if(!legacy&&!invitation)return response({error:'Neplatný, použitý nebo prošlý pozvánkový kód.'},403);
   const name=typeof input.name==='string'?input.name.trim():'';if(name.length<1||name.length>80||input.password.length<12)return response({error:'Zadejte jméno do 80 znaků a heslo alespoň 12 znaků.'},400);
   if(user)return response({error:'Účet nelze vytvořit. Zkuste přihlášení nebo kontaktujte správce.'},409);
   const password_hash=await hashPassword(input.password);user={id:randomUUID(),email,name};state.sqlite.exec('BEGIN IMMEDIATE');try{
    if(invitation){const consumed=state.sqlite.prepare('UPDATE server_invitations SET used=? WHERE id=? AND used IS NULL AND revoked IS NULL AND expires>?').run(Date.now(),invitation.id,Date.now());if(consumed.changes!==1)throw Object.assign(new Error('Pozvánka již není platná.'),{status:403});}
    state.sqlite.prepare('INSERT INTO server_users (id,email,name,password_hash,created) VALUES (?,?,?,?,?)').run(user.id,email,name,password_hash,Date.now());state.sqlite.exec('COMMIT');
   }catch(e){state.sqlite.exec('ROLLBACK');if(e.code?.startsWith('ERR_SQLITE'))return response({error:'Účet nelze vytvořit.'},409);throw e;}
  }else if(!await verifyPassword(input.password,user?.password_hash??dummy)||!user)return response({error:'Nesprávný e-mail nebo heslo.'},401);
  state.sqlite.prepare('DELETE FROM server_sessions WHERE expires<=?').run(Date.now());
  const token=randomBytes(32).toString('hex'),age=7*86400;state.sqlite.prepare('INSERT INTO server_sessions (hash,owner,expires) VALUES (?,?,?)').run(digest(token),user.id,Date.now()+age*1000);
  return response({ok:true},200,{'Set-Cookie':cookie(state,token,age)});
 }catch(e){return response({error:e.status?e.message:'Požadavek se nepodařilo zpracovat.'},e.status??400);}
}
