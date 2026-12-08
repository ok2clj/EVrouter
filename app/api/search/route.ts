import {env} from 'cloudflare:workers';
import {getChatGPTUser} from '../../chatgpt-auth';
import {searchPlaces,GeocodingError} from '../../../lib/geocoding.mjs';
const headers={'Cache-Control':'private, no-store'};
export async function GET(req:Request){
 if(!await getChatGPTUser())return Response.json({error:'Pro vyhledávání míst se přihlaste.'},{status:401,headers});
 const params=new URL(req.url).searchParams;if(params.get('mode')!=='manual')return Response.json({error:'Obnovte stránku a potvrďte vyhledávání tlačítkem Hledat.'},{status:400,headers});
 const query=params.get('q')??'';
 try{return Response.json(await searchPlaces(query,env.DB!),{headers});}
 catch(e){console.warn('[EVrouter search]',e instanceof GeocodingError?'upstream unavailable':'database or internal failure');return Response.json({error:e instanceof GeocodingError?e.message:'Vyhledávání nelze spustit. Ověřte migrace databáze a protokol kontejneru.'},{status:e instanceof GeocodingError?e.status:503,headers:{...headers,'Retry-After':String(e instanceof GeocodingError?e.retryAfter:2)}});}
}
