import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {getServerState} from './state.mjs';
import {sessionUser} from './auth.mjs';
import {mpoDataset} from './mpo-data.mjs';
import {updateMpo} from './mpo-update.mjs';
import {sharedChargingStatus,saveSharedCharging,deleteSharedCharging} from './shared-charging.mjs';
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
function overview(state){const data=mpoDataset();return {
 ocm:sharedChargingStatus(state),
 mpo:{asOf:data.asOf,count:data.count,importedAt:data.importedAt,sourceUrl:data.sourceUrl,custom:!!state.sqlite.prepare("SELECT 1 FROM server_catalogues WHERE id='mpo'").get(),job:state.sqlite.prepare("SELECT attempted,running_until,checked,status,error FROM server_jobs WHERE id='mpo'").get()??null},
 invitations:state.sqlite.prepare('SELECT id,created,expires,used,revoked FROM server_invitations ORDER BY created DESC LIMIT 50').all()
 };}
export async function adminRequest(request){
 const state=getServerState(),user=sessionUser(state,request.headers.get('cookie'));
 if(!user)return json({error:'Přihlaste se.'},401);
 if(!user.isAdmin)return json({error:'Přístup je povolen pouze správci serveru.'},403);
 if(request.method==='GET')return json(overview(state));
 if(request.method!=='POST')return json({error:'Metoda není povolena.'},405);
 if(request.headers.get('origin')!==state.origin||new URL(request.url).origin!==state.origin)return json({error:'Požadavek není povolen.'},403);
 try{
  if(!request.headers.get('content-type')?.startsWith('application/json'))return json({error:'Očekáván JSON.'},415);
  const text=await request.text();if(text.length>2000)return json({error:'Příliš velký požadavek.'},413);
  const input=JSON.parse(text);
  if(input.action==='ocm-save'){await saveSharedCharging(input.key,state);return json({...overview(state),message:'Společný Open Charge Map klíč je šifrovaně uložený a používá se pro všechny účty. Funkčnost se ověří při plánování.'});}
  if(input.action==='ocm-delete'){deleteSharedCharging(state);return json({...overview(state),message:'Společný klíč je odstraněný. Osobní klíče uživatelů a MPO zůstávají dostupné.'});}
  if(input.action==='mpo-update'){const result=await updateMpo(state);return json({...overview(state),message:result.changed?'Nové vydání MPO bylo načteno.':'MPO bylo zkontrolováno, data jsou beze změny.'});}
  if(input.action==='invitation-create'){
   const days=input.days;if(![1,7,30].includes(days))return json({error:'Zvolte platnost pozvánky 1, 7 nebo 30 dní.'},400);
   const count=state.sqlite.prepare('SELECT COUNT(*) AS n FROM server_invitations WHERE used IS NULL AND revoked IS NULL AND expires>?').get(Date.now()).n;
   if(count>=100)return json({error:'Je aktivních 100 pozvánek. Nejprve některou zrušte.'},429);
   const code=randomBytes(32).toString('base64url'),now=Date.now(),id=randomUUID();
   state.sqlite.prepare('INSERT INTO server_invitations(id,hash,created,expires,creator) VALUES (?,?,?,?,?)').run(id,createHash('sha256').update(code).digest('hex'),now,now+days*86400000,user.userId);
   // Fragment is never sent in HTTP requests or referrers; the login UI removes it.
   return json({...overview(state),code,link:state.origin+'/login#invitation='+encodeURIComponent(code),message:'Jednorázová pozvánka byla vytvořena. Kód se zobrazí pouze nyní.'});
  }
  if(input.action==='invitation-revoke'){
   if(typeof input.id!=='string'||input.id.length>80)return json({error:'Neplatná pozvánka.'},400);
   state.sqlite.prepare('UPDATE server_invitations SET revoked=? WHERE id=? AND used IS NULL AND revoked IS NULL').run(Date.now(),input.id);
   return json({...overview(state),message:'Pozvánka byla zrušena.'});
  }
  return json({error:'Neznámá akce.'},400);
 }catch(e){return json({error:e.status?e.message:'Požadavek administrace se nepodařilo zpracovat.'},e.status??400);}
}
