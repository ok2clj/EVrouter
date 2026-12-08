import {getChatGPTUser} from '../../chatgpt-auth';
import mpo from '../../../data/mpo-cz.json';
import {mergeStations} from '../../../lib/charging-sources.mjs';
export async function GET(){
 if(!await getChatGPTUser())return Response.json({error:'Přihlaste se.'},{status:401});
 return Response.json({stations:mergeStations(mpo.stations),asOf:mpo.asOf},{headers:{'Cache-Control':'private, max-age=3600'}});
}
