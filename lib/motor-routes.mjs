export function decodePolyline6(encoded){
 if(typeof encoded!=='string'||encoded.length>2000000)throw new Error('Neplatná geometrie trasy.');
 let index=0,lat=0,lon=0;const points=[];
 const next=()=>{let value=0,shift=0,byte;do{if(index>=encoded.length||shift>30)throw new Error('Neúplná geometrie trasy.');byte=encoded.charCodeAt(index++)-63;if(byte<0||byte>63)throw new Error('Neplatná geometrie trasy.');value|=(byte&31)<<shift;shift+=5;}while(byte>=32);return value&1?~(value>>>1):value>>>1;};
 while(index<encoded.length){lat+=next();lon+=next();const point=[lon/1e6,lat/1e6];if(Math.abs(point[0])>180||Math.abs(point[1])>90)throw new Error('Neplatné souřadnice trasy.');points.push(point);}
 return points;
}
export async function motorRoutes(points,fetchJSON,vehicle,settings){
 const scooter=vehicle.vehicleType==='scooter',speed=vehicle.maxSpeed??(scooter?45:120),costing=scooter?'motor_scooter':'motorcycle',noHighways=scooter||speed<80;
 const options={top_speed:speed,use_tracks:0,use_highways:noHighways?0:.5,exclude_highways:noHighways,use_tolls:settings.avoidTolls?0:.5,exclude_tolls:!!settings.avoidTolls};
 const data=await fetchJSON(settings.valhallaUrl??'https://valhalla1.openstreetmap.de/route',{method:'POST',headers:{'Content-Type':'application/json','X-Client-Id':'EVrouter-ok2clj-GitHub'},body:JSON.stringify({locations:points.map(p=>({lat:p.lat,lon:p.lon,type:'break'})),costing,costing_options:{[costing]:options},alternates:points.length===2?2:0,units:'kilometers',directions_type:'maneuvers'})},20000);
 const trips=[data.trip,...(data.alternates??[]).map(a=>a.trip)].filter(Boolean),routes=[];
 for(const trip of trips){
  if(trip.status!==0||!(trip.summary?.length>0)||!(trip.summary?.time>0))continue;
  // Preferences alone do not guarantee exclusion; check the returned route too.
  if(noHighways&&trip.summary.has_highway!==false)continue;
  if(settings.avoidTolls&&trip.summary.has_toll!==false)continue;
  const coordinates=[],legs=[];let adjusted=0;
  for(const leg of trip.legs??[]){const shape=decodePolyline6(leg.shape);coordinates.push(...(coordinates.length?shape.slice(1):shape));const steps=(leg.maneuvers??[]).filter(s=>s.length>0&&Number.isFinite(s.time)&&s.time>=0);const distance=steps.map(s=>s.length*1000),duration=steps.map(s=>Math.max(s.time,s.length/speed*3600));adjusted+=duration.reduce((n,t)=>n+t,0);legs.push({annotation:{distance,duration}});}
  if(coordinates.length<2)continue;
  routes.push({id:'route-'+routes.length,label:(scooter?'Skútr':'Motorka')+(routes.length?' · alternativa':'')+' · Valhalla',geometry:{type:'LineString',coordinates},distance:trip.summary.length*1000,duration:Math.max(trip.summary.time,trip.summary.length/speed*3600,adjusted),legs});
 }
 if(!routes.length)throw new Error('Pro vybranou motorku/skútr nebyla nalezena ověřená trasa s požadovaným vyloučením dálnic či mýtného. Zkuste jiné body; automobilovou trasu jsme jako náhradu nepoužili.');
 return {routes:routes.filter(r=>r.distance<=1800000).slice(0,3),alternativeWarning:'Trasa používá profil '+costing+' a maximální rychlost '+speed+' km/h. Přístupnost vychází z OSM; místní značení a oprávnění pro vaše provedení vozidla ověřte před jízdou. '+(points.length>2?'Při více bodech Valhalla neposkytuje alternativy.':'')};
}
