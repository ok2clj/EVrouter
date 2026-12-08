import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {getServerState} from './state.mjs';
let cachedPayload=null,cachedData=null,bundled=null;
export function mpoDataset(){
 const row=getServerState().sqlite.prepare("SELECT payload FROM server_catalogues WHERE id='mpo'").get();
 if(row){if(cachedPayload!==row.payload){cachedData=JSON.parse(row.payload);cachedPayload=row.payload;}return cachedData;}
 return bundled??=JSON.parse(readFileSync(resolve('data/mpo-cz.json'),'utf8'));
}
