import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openDatabase} from '../server/database.mjs';
import {sharedChargingStatus,saveSharedCharging,getSharedCharging,deleteSharedCharging} from '../server/shared-charging.mjs';
import {cachedOCM,cacheBounds} from '../lib/ocm-cache.mjs';
function fixture(){return {...openDatabase(':memory:','drizzle'),key:Buffer.alloc(32,7).toString('base64')};}
test('Shared key is encrypted, metadata is safe and replacement clears only the shared catalogue cache',async()=>{
 const state=fixture();try{
  assert.equal(sharedChargingStatus(state).configured,false);await saveSharedCharging('test-shared-key-only',state);
  assert.equal(sharedChargingStatus(state).configured,true);assert.ok(!JSON.stringify(sharedChargingStatus(state)).includes('test-shared-key-only'));
  const persisted=state.sqlite.prepare('SELECT payload FROM server_settings').get().payload;assert.ok(!persisted.includes('test-shared-key-only'));
  const first=await getSharedCharging(state);assert.equal(first.key,'test-shared-key-only');
  state.sqlite.prepare('INSERT INTO charging_cache VALUES (?,?,?)').run(first.scope+':bbox',Date.now()+10000,'{}');state.sqlite.prepare('INSERT INTO charging_cache VALUES (?,?,?)').run('personal:bbox',Date.now()+10000,'{}');
  await saveSharedCharging('replacement-test-key',state);assert.notEqual((await getSharedCharging(state)).scope,first.scope);assert.equal(state.sqlite.prepare('SELECT COUNT(*) n FROM charging_cache').get().n,1);
  await assert.rejects(saveSharedCharging('bad key',state));assert.equal((await getSharedCharging(state)).key,'replacement-test-key');
  deleteSharedCharging(state);assert.equal(await getSharedCharging(state),null);assert.equal(state.sqlite.prepare('SELECT COUNT(*) n FROM charging_cache').get().n,1);
 }finally{state.sqlite.close();}
});
test('Identical shared requests coalesce and reuse a key-free cache for every account',async()=>{
 const s=fixture();let calls=0;try{
  const bounds={north:50.123,south:49.456,east:15.789,west:14.234};const outward=cacheBounds(bounds);assert.ok(outward.north>=bounds.north&&outward.south<=bounds.south&&outward.east>=bounds.east&&outward.west<=bounds.west);
  const fetcher=async(url,init)=>{calls++;assert.equal(init.headers['X-API-Key'],'test-only-key');const box=new URL(url).searchParams.get('boundingbox');assert.ok(box.includes('50.13'));return new Response('[]');};
  const options={shared:true,fetcher};await Promise.all([cachedOCM(s.db,'test-only-key','@server-ocm:coalesce',bounds,options),cachedOCM(s.db,'test-only-key','@server-ocm:coalesce',bounds,options)]);await cachedOCM(s.db,'test-only-key','@server-ocm:coalesce',bounds,options);assert.equal(calls,1);
  assert.ok(!s.sqlite.prepare('SELECT payload FROM charging_cache').get().payload.includes('test-only-key'));assert.equal(s.sqlite.prepare("SELECT count FROM server_limits WHERE id='ocm:shared'").get().count,1);
 }finally{s.sqlite.close();}
});
test('Shared upstream limit applies across keys and cache misses and recovers after the minute',async()=>{
 const s=fixture();let calls=0;const fetcher=async()=>{calls++;return new Response('[]');};try{
  const bounds={north:51,south:50,east:15,west:14};for(let i=0;i<12;i++)await cachedOCM(s.db,'test-only-key','@server-ocm:limit-'+i,bounds,{shared:true,fetcher});
  await assert.rejects(cachedOCM(s.db,'test-only-key','@server-ocm:blocked',bounds,{shared:true,fetcher}),/limit/);assert.equal(calls,12);
  s.sqlite.prepare("UPDATE server_limits SET until=0 WHERE id='ocm:shared'").run();await cachedOCM(s.db,'test-only-key','@server-ocm:recovered',bounds,{shared:true,fetcher});assert.equal(calls,13);
 }finally{s.sqlite.close();}
});
