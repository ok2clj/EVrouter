import {getChatGPTUser} from '../../chatgpt-auth';
import {mpoDataset} from '../../../lib/mpo-data.mjs';
import {mergeStations} from '../../../lib/charging-sources.mjs';
export async function GET(){
 if(!await getChatGPTUser())return Response.json({error:'Přihlaste se.'},{status:401});
 const mpo=mpoDataset();return Response.json({stations:mergeStations(mpo.stations),asOf:mpo.asOf},{headers:{'Cache-Control':'private, no-store'}});
}
