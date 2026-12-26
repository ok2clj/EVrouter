import {energyProfile,locateStation,planCharging} from './energy.mjs';
export function sampleGeometry(full){const count=Math.min(100,full.length);return Array.from({length:count},(_,i)=>full[Math.round(i*(full.length-1)/(count-1))]);}
export function environmentURLs(coords){const samples=Array.from({length:5},(_,i)=>coords[Math.round(i*(coords.length-1)/4)]);return {
 elevation:`https://api.open-meteo.com/v1/elevation?latitude=${coords.map(p=>p[1]).join(',')}&longitude=${coords.map(p=>p[0]).join(',')}`,
 weather:`https://api.open-meteo.com/v1/forecast?latitude=${samples.map(p=>p[1]).join(',')}&longitude=${samples.map(p=>p[0]).join(',')}&current=temperature_2m,wind_speed_10m,precipitation&hourly=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,precipitation&forecast_days=10&timezone=UTC`
};}
export function parseElevations(data,count){if(!Array.isArray(data?.elevation)||data.elevation.length!==count||!data.elevation.every(Number.isFinite))throw new Error('Neúplná výšková data.');return data.elevation;}
export function parseWeather(raw,coords,departure,duration){const data=Array.isArray(raw)?raw:[raw];if(data.length!==5)throw new Error('Neúplná předpověď pro trasu.');return data.map((w,i)=>{const arrival=Date.parse(departure)+duration*1000*i/4;if(!w.hourly?.time?.length)throw new Error('Chybí časová řada předpovědi.');const times=w.hourly.time.map(t=>Date.parse(t+'Z'));const index=times.reduce((best,t,j)=>Math.abs(t-arrival)<Math.abs(times[best]-arrival)?j:best,0);if(!Number.isFinite(times[index])||Math.abs(times[index]-arrival)>3600000)throw new Error('Čas je mimo dostupnou předpověď.');const values={temp:w.hourly.temperature_2m?.[index],wind:w.hourly.wind_speed_10m?.[index],direction:w.hourly.wind_direction_10m?.[index],rain:w.hourly.precipitation?.[index]};if(!Object.values(values).every(Number.isFinite))throw new Error('Neúplné údaje počasí.');const p=coords[Math.round(i*(coords.length-1)/4)];const humidity=w.hourly.relative_humidity_2m?.[index];return {...values,humidity:Number.isFinite(humidity)&&humidity>=0&&humidity<=100?humidity:null,time:w.hourly.time[index]+'Z',lon:p[0],lat:p[1]};});}
const cache=new Map();
const pending=new Map();
export async function fetchEnvironmentJSON(url,fetcher=globalThis.fetch){const cached=cache.get(url);if(cached&&Date.now()-cached.at<600000)return cached.data;if(pending.has(url))return pending.get(url);const request=(async()=>{const r=await fetcher(url,{signal:AbortSignal.timeout(20000),credentials:'omit',referrerPolicy:'strict-origin-when-cross-origin'});if(!r.ok){let reason='';try{const data=await r.json();reason=typeof data.reason==='string'?' – '+data.reason.slice(0,200):'';}catch{}throw new Error(`HTTP ${r.status}${reason}`);}const data=await r.json();if(cache.size>=20)cache.delete(cache.keys().next().value);cache.set(url,{at:Date.now(),data});return data;})().finally(()=>pending.delete(url));pending.set(url,request);return request;}
export async function completeEnvironment(base,vehicle,settings,fetcher=globalThis.fetch){
 const coords=sampleGeometry(base.geometry.coordinates),urls=environmentURLs(coords);
 const warnings=[...base.warnings];let elevations=coords.map(()=>null),weather=[],currentWeather=null;
 // The server computes the route; each visitor requests their own
 // environmental data directly, using the provider's normal browser API and limits.
 // Do not retry 429, spoof proxy headers, or move requests between servers.
 try{elevations=parseElevations(await fetchEnvironmentJSON(urls.elevation,fetcher),coords.length);}catch(e){warnings.push('Výšková data nejsou dostupná. Výpočet nezohledňuje převýšení. '+e.message);}
 try{const raw=await fetchEnvironmentJSON(urls.weather,fetcher);weather=parseWeather(raw,coords,settings.departure,base.duration);const first=Array.isArray(raw)?raw[0]:raw;if(Number.isFinite(first.current?.temperature_2m)&&Number.isFinite(first.current?.wind_speed_10m))currentWeather=first.current;}catch(e){warnings.push('Předpověď není dostupná. Použito 15 °C, bezvětří a sucho. '+e.message);}
 const available=weather.length===5;const modelWeather=available?weather:Array.from({length:5},()=>({temp:15,wind:0,direction:0,rain:0}));
 const energy=energyProfile(coords,elevations,modelWeather,vehicle,base.distance,base.duration,base.roadSegments??[],settings);
 if(energy.speedModel!=='segments')warnings.push('Rychlosti úseků nejsou dostupné. Spotřeba vychází z průměrné rychlosti celé trasy.');
 if((vehicle.vehicleType??'car')==='car'&&vehicle.heatingType!=='off'&&Math.abs(energy.hvacCabinEndTemperature-(vehicle.cabinTemperature??21))>2)warnings.push('Model HVAC na konci jízdy nedosahuje požadované teploty kabiny. Cesta je krátká nebo nastavený maximální příkon nestačí; ověřte parametry vozu.');
 warnings.push('HVAC je orientační model kabiny, nikoli kalibrace konkrétního auta. Zahrnuje dobu jízdy, vyhřátí/vychlazení a odhad odmrazování. Nezahrnuje ohřev baterie, sluneční zisky ani provoz HVAC při nabíjení a dalších zastávkách.');
 if((vehicle.vehicleType??'car')==='car'&&vehicle.heatingType!=='off'&&vehicle.heatingType==='heatPump'&&settings.defrostMode!=='off'&&weather.some(w=>w.humidity==null))warnings.push('Vlhkost není dostupná ve všech místech. Pro odhad odmrazování se tam používá náhradních 80 %.');
 const stations=base.stations.map(s=>locateStation(s,coords,energy.profile));
 const charging=planCharging(energy.profile,stations,vehicle,settings);
 return {...base,...energy,stations,charging,weather,currentWeather,weatherAvailable:available,elevationsAvailable:elevations.every(Number.isFinite),warnings,environmentPending:false,environmentLoadedAt:new Date().toISOString()};
}
