import {env} from 'cloudflare:workers';import {mpoDataset} from './mpo-data.mjs';
import {unseal} from './renault/crypto.mjs';import {routeBounds,inBounds,mergeStations,fetchOCM} from './charging-sources.mjs';
export async function stationsForRoutes(routes:any[],owner:string){
 const mpo=mpoDataset(),bounds=routeBounds(routes),warnings:string[]=[];let stations:any[]=mpo.stations.filter((s:any)=>inBounds(s,bounds));
 const sources:any[]=[{name:'MPO ČR',url:mpo.sourceUrl,date:mpo.asOf,count:stations.length}];
 const row=await env.DB!.prepare('SELECT sealed FROM charging_credentials WHERE owner=?').bind(owner).first<{sealed:string}>();
 if(row&&env.RENAULT_TOKEN_KEY){
  try{const id=owner+':'+[bounds.north,bounds.south,bounds.east,bounds.west].map(n=>n.toFixed(2)).join(',');const cached=await env.DB!.prepare('SELECT payload FROM charging_cache WHERE id=? AND expires>?').bind(id,Date.now()).first<{payload:string}>();let data:any;
   if(cached)data=JSON.parse(cached.payload);else{const {key}=await unseal(row.sealed,env.RENAULT_TOKEN_KEY,owner,'charging');data=await fetchOCM(key,bounds);await env.DB!.prepare('DELETE FROM charging_cache WHERE expires<=?').bind(Date.now()).run();await env.DB!.prepare('INSERT INTO charging_cache (id,expires,payload) VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET expires=excluded.expires,payload=excluded.payload').bind(id,Date.now()+3600000,JSON.stringify(data)).run();}
   stations=[...data.stations,...stations];sources.push({name:'Open Charge Map',url:'https://openchargemap.org/',date:null,count:data.stations.length});if(data.truncated)warnings.push('Open Charge Map dosáhl limitu 2 000 míst v oblasti. Některé stanice mohou chybět.');
  }catch(e){warnings.push(e instanceof Error?e.message:'Open Charge Map není dostupný.');}
 }else warnings.push('Open Charge Map není připojen. Bez klíče jsou automaticky dostupné české stanice MPO; mimo ČR přidejte vlastní body nebo propojte Open Charge Map.');
 return {stations:mergeStations(stations),sources,warnings};
}
