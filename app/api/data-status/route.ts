import {jsonFetch} from '../../../lib/upstream';
export const dynamic='force-dynamic';
// Fixed, non-personal probe. No route, identity or arbitrary URL can be supplied.
let cached:{at:number;data:unknown}|undefined;
let pending:Promise<unknown>|undefined;
export async function GET(){
 if(cached&&Date.now()-cached.at<300000)return Response.json(cached.data,{headers:{'Cache-Control':'no-store'}});
 if(!pending)pending=(async()=>{
  const data:Record<string,unknown>={checkedAt:new Date().toISOString()};
  for(const [name,url] of Object.entries({elevation:'https://api.open-meteo.com/v1/elevation?latitude=50.0755&longitude=14.4378',weather:'https://api.open-meteo.com/v1/forecast?latitude=50.0755&longitude=14.4378&current=temperature_2m&forecast_days=1'})){
   try{const response=await jsonFetch(url);data[name]={ok:true,value:name==='elevation'?response.elevation:response.current};}catch(e){data[name]={ok:false,reason:e instanceof Error?e.message:'Chyba datového zdroje'};}
  }
  cached={at:Date.now(),data};return data;
 })().finally(()=>{pending=undefined;});
 return Response.json(await pending,{headers:{'Cache-Control':'no-store'}});
}
