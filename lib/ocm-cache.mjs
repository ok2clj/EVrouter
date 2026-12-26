import {fetchOCM} from './charging-sources.mjs';
const pending=new Map();
// Request and cache the same outward-rounded box, so a nearby route is covered too.
export function cacheBounds(bounds){return {north:Math.ceil(bounds.north*100)/100,south:Math.floor(bounds.south*100)/100,east:Math.ceil(bounds.east*100)/100,west:Math.floor(bounds.west*100)/100};}
export async function cachedOCM(db,key,scope,bounds,{shared=false,fetcher=globalThis.fetch}={}){
 const box=cacheBounds(bounds),id=scope+':v2-sockets:'+[box.north,box.south,box.east,box.west].join(',');
 const cached=await db.prepare('SELECT payload FROM charging_cache WHERE id=? AND expires>?').bind(id,Date.now()).first();if(cached)return JSON.parse(cached.payload);
 if(pending.has(id))return pending.get(id);
 const promise=(async()=>{
  if(shared){const now=Date.now();const allowed=await db.prepare(`INSERT INTO server_limits(id,until,count) VALUES ('ocm:shared',?,1) ON CONFLICT(id) DO UPDATE SET count=CASE WHEN until<=? THEN 1 ELSE count+1 END,until=CASE WHEN until<=? THEN excluded.until ELSE until END WHERE until<=? OR count<12 RETURNING count`).bind(now+60000,now,now,now).first();if(!allowed)throw new Error('Společný Open Charge Map limit je nyní vyčerpaný. Vyčkejte minutu; české stanice MPO zůstávají dostupné.');}
  const data=await fetchOCM(key,box,fetcher);
  await db.prepare('DELETE FROM charging_cache WHERE expires<=?').bind(Date.now()).run();
  await db.prepare('INSERT INTO charging_cache(id,expires,payload) VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET expires=excluded.expires,payload=excluded.payload').bind(id,Date.now()+3600000,JSON.stringify(data)).run();
  return data;
 })().finally(()=>pending.delete(id));pending.set(id,promise);return promise;
}
