import {randomUUID} from 'node:crypto';
import {getServerState} from './state.mjs';
import {seal,unseal} from '../lib/renault/crypto.mjs';
const id='charging.ocm',owner='server:ocm',purpose='charging-shared';
export function sharedChargingStatus(state=getServerState()){
 const row=state.sqlite.prepare('SELECT payload FROM server_settings WHERE id=?').get(id);
 return {configured:!!row,updatedAt:row?JSON.parse(row.payload).updatedAt:null};
}
export async function getSharedCharging(state=getServerState()){
 const row=state.sqlite.prepare('SELECT payload FROM server_settings WHERE id=?').get(id);if(!row)return null;
 const saved=JSON.parse(row.payload),{key}=await unseal(saved.sealed,state.key,owner,purpose);
 return {key,scope:'@server-ocm:'+saved.revision};
}
export async function saveSharedCharging(key,state=getServerState()){
 if(typeof key!=='string'||!/^[!-~]{8,256}$/.test(key.trim()))throw Object.assign(new Error('Zkontrolujte formát Open Charge Map klíče (8–256 znaků bez mezer).'),{status:400});
 const payload={sealed:await seal({key:key.trim()},state.key,owner,purpose),revision:randomUUID(),updatedAt:new Date().toISOString()};
 state.sqlite.exec('BEGIN IMMEDIATE');try{
  state.sqlite.prepare('INSERT INTO server_settings(id,payload) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload').run(id,JSON.stringify(payload));
  state.sqlite.prepare("DELETE FROM charging_cache WHERE id LIKE '@server-ocm:%'").run();state.sqlite.exec('COMMIT');
 }catch(e){state.sqlite.exec('ROLLBACK');throw e;}
}
export function deleteSharedCharging(state=getServerState()){
 state.sqlite.exec('BEGIN IMMEDIATE');try{state.sqlite.prepare('DELETE FROM server_settings WHERE id=?').run(id);state.sqlite.prepare("DELETE FROM charging_cache WHERE id LIKE '@server-ocm:%'").run();state.sqlite.exec('COMMIT');}catch(e){state.sqlite.exec('ROLLBACK');throw e;}
}
