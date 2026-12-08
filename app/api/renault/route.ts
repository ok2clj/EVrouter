import {env} from 'cloudflare:workers';
import {getChatGPTUser} from '../../chatgpt-auth';
import {sameOrigin} from '../../../lib/validation';
import {createRenaultClient,RenaultError,publicConnection} from '../../../lib/renault/client.mjs';
import {seal,unseal} from '../../../lib/renault/crypto.mjs';
import {z} from 'zod';
const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'};
const country=z.enum(['CZ','SK','DE','AT','FR','GB','NL','BE','PL','ES','IT']);
const credentials={email:z.string().email().max(254),password:z.string().min(1).max(1024),country:country.default('CZ')};
const actionSchema=z.discriminatedUnion('action',[
 z.object({action:z.literal('login'),...credentials,consent:z.literal(true)}),
 z.object({action:z.literal('send-code'),challengeId:z.string().uuid(),emailId:z.string().min(1).max(200)}),
 z.object({action:z.literal('verify'),challengeId:z.string().uuid(),code:z.string().regex(/^\d{4,10}$/),password:credentials.password}),
 z.object({action:z.literal('select'),vehicleId:z.string().uuid()}),
 z.object({action:z.literal('battery')}),
 z.object({action:z.literal('cancel')})
]);
function resources(){if(!env.RENAULT_TOKEN_KEY||!env.DB)throw new RenaultError('Propojení Renault není na serveru nakonfigurované.',503);return {db:env.DB,key:env.RENAULT_TOKEN_KEY};}
function reply(body:unknown,status=200){return Response.json(body,{status,headers});}
function failure(e:unknown){if(e instanceof RenaultError)return reply({error:e.message,reauth:e.reauth},e.status);if(e instanceof z.ZodError)return reply({error:'Zkontrolujte zadané údaje.'},400);return reply({error:'Propojení Renault se nepodařilo. Zkuste to později.'},502);}
async function limit(db:D1Database,id:string,max:number,windowMs:number){const now=Date.now();const row=await db.prepare(`INSERT INTO renault_requests (id,until,count) VALUES (?, ?, 1)
ON CONFLICT(id) DO UPDATE SET count=CASE WHEN until<=? THEN 1 ELSE count+1 END,until=CASE WHEN until<=? THEN ? ELSE until END
WHERE until<=? OR count<? RETURNING count`).bind(id,now+windowMs,now,now,now+windowMs,now,max).first();if(!row)throw new RenaultError('Příliš mnoho pokusů. Před dalším přihlášením či načtením vyčkejte.',429);}
async function readSession(db:D1Database,key:string,owner:string){const row=await db.prepare('SELECT sealed,updated FROM renault_connections WHERE owner=?').bind(owner).first<{sealed:string;updated:string}>();if(!row)throw new RenaultError('Nejprve propojte účet My Renault.',409);return {session:await unseal(row.sealed,key,owner,'connection'),row};}
async function saveNew(db:D1Database,key:string,owner:string,session:any){const sealed=await seal(session,key,owner,'connection');await db.prepare('INSERT INTO renault_connections (owner,sealed,updated) VALUES (?,?,?) ON CONFLICT(owner) DO UPDATE SET sealed=excluded.sealed,updated=excluded.updated').bind(owner,sealed,crypto.randomUUID()).run();}
async function updateExisting(db:D1Database,key:string,owner:string,session:any,revision:string){const sealed=await seal(session,key,owner,'connection');const result=await db.prepare('UPDATE renault_connections SET sealed=?,updated=? WHERE owner=? AND updated=?').bind(sealed,crypto.randomUUID(),owner,revision).run();if(!result.meta.changes)throw new RenaultError('Propojení se mezitím změnilo. Obnovte jeho stav.',409);}
async function readChallenge(db:D1Database,key:string,owner:string,id:string){const row=await db.prepare('UPDATE renault_challenges SET attempts=attempts+1 WHERE owner=? AND id=? AND expires>? AND attempts<5 RETURNING sealed,expires').bind(owner,id,new Date().toISOString()).first<{sealed:string;expires:string}>();if(!row)throw new RenaultError('Ověření vypršelo nebo bylo překročeno 5 pokusů. Připojte účet znovu.',409);return {challenge:await unseal(row.sealed,key,owner,'challenge'),expires:row.expires};}
export async function GET(){const u=await getChatGPTUser();if(!u)return reply({error:'Přihlaste se do EVrouteru.'},401);try{const {db,key}=resources();await db.prepare('DELETE FROM renault_challenges WHERE owner=? AND expires<=?').bind(u.userId,new Date().toISOString()).run();const row=await db.prepare('SELECT sealed FROM renault_connections WHERE owner=?').bind(u.userId).first<{sealed:string}>();if(!row)return reply({connected:false,configured:true});const session=await unseal(row.sealed,key,u.userId,'connection');return reply(publicConnection(session));}catch(e){return failure(e);}}
export async function POST(req:Request){const u=await getChatGPTUser();if(!u)return reply({error:'Přihlaste se do EVrouteru.'},401);if(!sameOrigin(req))return reply({error:'Požadavek není povolen.'},403);
 try{const raw=await req.text();if(raw.length>6000)return reply({error:'Požadavek je příliš velký.'},413);const input=actionSchema.parse(JSON.parse(raw));const {db,key}=resources();const client=createRenaultClient();
  if(input.action==='login'){
   await limit(db,'login:'+u.userId,5,15*60000);
   const result=await client.begin(input.email,input.password,input.country);
   if(result.challenge){const id=crypto.randomUUID(),expires=new Date(Date.now()+10*60000).toISOString();const sealed=await seal(result.challenge,key,u.userId,'challenge');await db.prepare('INSERT INTO renault_challenges (owner,id,sealed,expires,attempts) VALUES (?,?,?,?,0) ON CONFLICT(owner) DO UPDATE SET id=excluded.id,sealed=excluded.sealed,expires=excluded.expires,attempts=0').bind(u.userId,id,sealed,expires).run();return reply({requiresCode:true,challengeId:id,emails:result.challenge.emails,expires});}
   const session={...result.session,vehicles:await client.vehicles(result.session),selectedId:null,battery:null};await saveNew(db,key,u.userId,session);await db.prepare('DELETE FROM renault_challenges WHERE owner=?').bind(u.userId).run();return reply(publicConnection(session));
  }
  if(input.action==='send-code'){
   await limit(db,'code:'+u.userId,3,10*60000);const {challenge}=await readChallenge(db,key,u.userId,input.challengeId);const next=await client.sendCode(challenge,input.emailId);const sealed=await seal(next,key,u.userId,'challenge');const result=await db.prepare('UPDATE renault_challenges SET sealed=? WHERE owner=? AND id=?').bind(sealed,u.userId,input.challengeId).run();if(!result.meta.changes)throw new RenaultError('Ověření již není aktivní.',409);return reply({codeSent:true});
  }
  if(input.action==='verify'){
   const {challenge}=await readChallenge(db,key,u.userId,input.challengeId);const login=await client.verify(challenge,input.code,input.password);const session={...login,vehicles:await client.vehicles(login),selectedId:null,battery:null};
   // Insert and consume atomically: a canceled or expired challenge cannot reconnect.
   const encrypted=await seal(session,key,u.userId,'connection');
   const result=await db.batch([
    db.prepare('INSERT INTO renault_connections (owner,sealed,updated) SELECT owner,?,? FROM renault_challenges WHERE owner=? AND id=? AND expires>? ON CONFLICT(owner) DO UPDATE SET sealed=excluded.sealed,updated=excluded.updated').bind(encrypted,crypto.randomUUID(),u.userId,input.challengeId,new Date().toISOString()),
    db.prepare('DELETE FROM renault_challenges WHERE owner=? AND id=?').bind(u.userId,input.challengeId)
   ]);
   if(!result[0].meta.changes)throw new RenaultError('Ověření již není aktivní.',409);return reply(publicConnection(session));
  }
  if(input.action==='cancel'){
   await db.prepare('DELETE FROM renault_challenges WHERE owner=?').bind(u.userId).run();
   const row=await db.prepare('SELECT sealed FROM renault_connections WHERE owner=?').bind(u.userId).first<{sealed:string}>();
   return reply(row?publicConnection(await unseal(row.sealed,key,u.userId,'connection')):{connected:false,configured:true});
  }
  const {session,row}=await readSession(db,key,u.userId);
  if(input.action==='select'){if(!session.vehicles.some((v:any)=>v.id===input.vehicleId))throw new RenaultError('Vozidlo není v propojeném účtu.',403);session.selectedId=input.vehicleId;session.battery=null;await updateExisting(db,key,u.userId,session,row.updated);return reply(publicConnection(session));}
  if(input.action==='battery'){
   const v=session.vehicles.find((v:any)=>v.id===session.selectedId);if(!v)throw new RenaultError('Vyberte vozidlo z nabídky.',400);
   if(session.battery&&Date.now()-Date.parse(session.battery.fetchedAt)<60000)return reply(publicConnection(session));
   await limit(db,'battery:'+u.userId,1,60000);session.battery=await client.battery(session,v);await updateExisting(db,key,u.userId,session,row.updated);return reply(publicConnection(session));
  }
 }catch(e){return failure(e);}return reply({error:'Neznámý požadavek.'},400);
}
export async function DELETE(req:Request){const u=await getChatGPTUser();if(!u)return reply({error:'Přihlaste se do EVrouteru.'},401);if(!sameOrigin(req))return reply({error:'Požadavek není povolen.'},403);try{const {db}=resources();await db.batch([db.prepare('DELETE FROM renault_connections WHERE owner=?').bind(u.userId),db.prepare('DELETE FROM renault_challenges WHERE owner=?').bind(u.userId)]);return reply({connected:false,configured:true});}catch(e){return failure(e);}}
