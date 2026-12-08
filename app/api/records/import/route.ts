import {env} from 'cloudflare:workers';
import {getChatGPTUser} from '../../../chatgpt-auth';
import {planSchema,vehicleSchema,sameOrigin} from '../../../../lib/validation';
import {z} from 'zod';
const schema=z.object({version:z.literal(1),records:z.array(z.object({kind:z.enum(['profile','trip']),payload:z.unknown()})).max(200)});
export async function POST(request:Request){
 const user=await getChatGPTUser();if(!user)return Response.json({error:'Přihlaste se.'},{status:401});if(!sameOrigin(request))return new Response(null,{status:403});
 try{const raw=await request.text();if(raw.length>1000000)return new Response(null,{status:413});const input=schema.parse(JSON.parse(raw));
  const normalized=input.records.map(r=>({kind:r.kind,payload:JSON.stringify(r.kind==='profile'?vehicleSchema.parse(r.payload):planSchema.parse(r.payload))}));
  const existing=await env.DB!.prepare('SELECT kind,payload FROM records WHERE owner=?').bind(user.userId).all<{kind:string;payload:string}>();
  const keys=new Set(existing.results.map(r=>{try{return r.kind+':'+JSON.stringify(r.kind==='profile'?vehicleSchema.parse(JSON.parse(r.payload)):planSchema.parse(JSON.parse(r.payload)));}catch{return r.kind+':'+r.payload;}}));
  let duplicates=0;const additions=normalized.filter(r=>{const key=r.kind+':'+r.payload;if(keys.has(key)){duplicates++;return false;}keys.add(key);return true;});
  const available=Math.max(0,200-existing.results.length),selected=additions.slice(0,available);
  const result=selected.length?await env.DB!.batch(selected.map(r=>env.DB!.prepare("INSERT INTO records (id,owner,kind,payload,updated) SELECT ?,?,?,?,? WHERE (SELECT COUNT(*) FROM records WHERE owner=?)<200").bind(crypto.randomUUID(),user.userId,r.kind,r.payload,new Date().toISOString(),user.userId))):[];
  const imported=result.reduce((n,r)=>n+(r.meta.changes??0),0);return Response.json({imported,duplicates,limited:additions.length-imported},{headers:{'Cache-Control':'private, no-store'}});
 }catch{return Response.json({error:'Neplatný export EVrouteru. Import očekává verzi 1 a nejvýše 200 platných profilů a cest.'},{status:400});}
}
