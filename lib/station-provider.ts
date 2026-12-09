import {env} from 'cloudflare:workers';import {mpoDataset} from './mpo-data.mjs';
import {getSharedCharging} from './shared-charging.mjs';
import {cachedOCM} from './ocm-cache.mjs';
import {unseal} from './renault/crypto.mjs';import {routeBounds,inBounds,mergeStations} from './charging-sources.mjs';
export async function stationsForRoutes(routes:any[],owner:string){
 const mpo=mpoDataset(),bounds=routeBounds(routes),warnings:string[]=[];let stations:any[]=mpo.stations.filter((s:any)=>inBounds(s,bounds));
 const sources:any[]=[{name:'MPO ČR',url:mpo.sourceUrl,date:mpo.asOf,count:stations.length}];
 let credentials:{key:string;scope:string}|null=null,shared=false;
 try{credentials=await getSharedCharging();shared=!!credentials;if(!credentials){const row=await env.DB!.prepare('SELECT sealed FROM charging_credentials WHERE owner=?').bind(owner).first<{sealed:string}>();if(row&&env.RENAULT_TOKEN_KEY){const {key}=await unseal(row.sealed,env.RENAULT_TOKEN_KEY,owner,'charging');credentials={key,scope:owner};}}}catch{warnings.push('Open Charge Map klíč nelze načíst. Kontaktujte správce; česká data MPO zůstávají dostupná.');}
 if(credentials){
  try{const data=await cachedOCM(env.DB!,credentials.key,credentials.scope,bounds,{shared});
   stations=[...data.stations,...stations];sources.push({name:'Open Charge Map',url:'https://openchargemap.org/',date:null,count:data.stations.length});if(data.truncated)warnings.push('Open Charge Map dosáhl limitu 2 000 míst v oblasti. Některé stanice mohou chybět.');
  }catch(e){warnings.push(e instanceof Error?e.message:'Open Charge Map není dostupný.');}
 }else warnings.push('Open Charge Map není připojen. Bez klíče jsou automaticky dostupné české stanice MPO; mimo ČR přidejte vlastní body nebo propojte Open Charge Map.');
 return {stations:mergeStations(stations),sources,warnings};
}
