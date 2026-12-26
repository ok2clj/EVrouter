import {aeroForInterval,scaleSegments,secondsForInterval} from './road-segments.mjs';
import {createCabin,cabinInterval} from './hvac.mjs';
import {vehicleDefaults} from './vehicles.mjs';
import {operatorAllowed,operatorPreferred} from './operators.mjs';
export const defaultVehicle = vehicleDefaults;
export const haversine=(a,b)=>{const r=Math.PI/180,dlat=(b[1]-a[1])*r,dlon=(b[0]-a[0])*r;return 6371*2*Math.asin(Math.min(1,Math.sqrt(Math.sin(dlat/2)**2+Math.cos(a[1]*r)*Math.cos(b[1]*r)*Math.sin(dlon/2)**2)));};
export function energyProfile(points,elevations,weather,vehicle,distance,duration,road=[],settings={}){
 const lengths=points.map((p,i)=>i?haversine(points[i-1],p):0),sum=lengths.reduce((a,b)=>a+b,0)||1;
 let km=0,energy=0,up=0,down=0; const profile=[{km:0,energy:0,elevation:elevations[0]??null,temp:weather[0]?.temp??null}];
 const segments=scaleSegments(road,distance);
 const speed=distance/(duration/3600),mass=vehicle.mass+vehicle.load;
 const cabin=createCabin(vehicle,settings,weather[0]?.temp??15),hvac={energy:0,heating:0,cooling:0,defrost:0,fan:0};let drivingEnergy=0;
 for(let i=1;i<points.length;i++){
  const d=lengths[i]/sum*distance,w=weather[Math.min(weather.length-1,Math.floor(i/points.length*weather.length))]??{temp:15,wind:0,direction:0,rain:0};
  const a=points[i-1],b=points[i],heading=Math.atan2((b[0]-a[0])*Math.cos(a[1]*Math.PI/180),b[1]-a[1])*180/Math.PI;
  const headwind=w.wind*Math.cos((w.direction-heading)*Math.PI/180);
  const aero=aeroForInterval(segments,km,km+d,headwind,speed,vehicle.referenceSpeed??90,vehicle.vehicleType&&vehicle.vehicleType!=='car');
  // Residual cold drivetrain/rolling losses; cabin heating is accounted below in kW × h.
  const thermal=1+Math.max(0,15-w.temp)*.003+Math.max(0,w.temp-25)*.001;
  const base=d*vehicle.consumption/100*aero*thermal*(1+vehicle.load/10000)*(w.rain>0?1.06:1);
  const height=elevations[i]!=null&&elevations[i-1]!=null?elevations[i]-elevations[i-1]:0;
  up+=Math.max(0,height);down+=Math.max(0,-height);
  const gravity=mass*9.81*height/3600000*(height>0?1/.88:.65);
  const accessories=cabinInterval(cabin,w,secondsForInterval(segments,km,km+d,distance,duration));
  for(const key of Object.keys(hvac))hvac[key]+=accessories[key];
  const floor=vehicle.vehicleType&&vehicle.vehicleType!=='car'?Math.min(.02,vehicle.consumption/100*.15):.02;
  const driving=Math.max(floor*d,base+gravity);drivingEnergy+=driving;energy+=driving+accessories.energy;km+=d;
  profile.push({km,energy,elevation:elevations[i]??null,temp:w.temp});
 }
 return {profile,energy,drivingEnergy,hvacEnergy:hvac.energy,hvac,hvacCabinEndTemperature:cabin.temperature,up,down,speedModel:segments.length?'segments':'average',consumption:energy/distance*100};
}
export function locateStation(station,coords,profile){
 let best={offset:Infinity,km:0,energy:0};const scale=Math.cos(station.lat*Math.PI/180);
 for(let i=1;i<coords.length;i++){
  const a=coords[i-1],b=coords[i],dx=(b[0]-a[0])*scale,dy=b[1]-a[1];
  const t=Math.max(0,Math.min(1,((station.lon-a[0])*scale*dx+(station.lat-a[1])*dy)/(dx*dx+dy*dy||1)));
  const p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],offset=Math.hypot((station.lon-p[0])*scale,station.lat-p[1])*111.195;
  if(offset<best.offset)best={offset,km:profile[i-1].km+(profile[i].km-profile[i-1].km)*t,energy:profile[i-1].energy+(profile[i].energy-profile[i-1].energy)*t};
 }
 return {...station,...best,detour:best.offset*1.5};
}
export function chargingMinutes(from,to,capacity,power,connector='ccs'){
 if(!(power>0)||to<from)return Infinity;
 if(connector==='type2'||connector==='schuko')return (to-from)/100*capacity/(power*.9)*60;
 let min=0;for(const [lo,hi,taper] of [[0,50,.8],[50,80,.6],[80,100,.3]])min+=Math.max(0,Math.min(to,hi)-Math.max(from,lo))/100*capacity/(power*taper)*60;return min;
}
export function compatibleConnections(station,vehicle,settings={}){
 const allowed=vehicle.connectors??'both',mode=settings.chargingMode??'both';
 return (station.connections??[{connector:station.connector??'ccs',power:station.power??50,powerKnown:station.powerKnown??false}]).filter(c=>['ccs','type2','schuko'].includes(c.connector)&&((allowed==='both'&&c.connector!=='schuko')||allowed===c.connector)&&(mode==='both'||(mode==='ac'?c.connector!=='ccs':c.connector==='ccs'))).map(c=>({...c,power:Math.min(c.power,c.connector!=='ccs'?(vehicle.acPower??11):vehicle.power)})).filter(c=>c.power>0);
}
export function planCharging(profile,stations,vehicle,settings){
 const capacity=vehicle.capacity*(1-vehicle.degradation/100),reserve=capacity*settings.reserve/100,limit=capacity*settings.maxCharge/100,total=profile.at(-1).energy;
 const startEnergy=capacity*settings.startSoc/100;
 const fail={feasible:false,arrival:null,stops:[],minutes:0,extraEnergy:0,capacity,reason:'Mezi kompatibilními nabíječkami není nalezen dosažitelný plán s požadovanou rezervou. Zvyšte počáteční nabití nebo přidejte ověřený nabíjecí bod.'};
 if(startEnergy-total>=reserve)return {feasible:true,arrival:(startEnergy-total)/capacity*100,stops:[],minutes:0,extraEnergy:0,capacity};
 const candidates=stations.filter(s=>s.km>1&&s.km<profile.at(-1).km-1&&s.offset<=8&&operatorAllowed(s,settings)).map(s=>({...s,compatible:compatibleConnections(s,vehicle,settings)})).filter(s=>s.compatible.length).sort((a,b)=>a.km-b.km);
 const detourEnergy=s=>s.detour*vehicle.consumption/100*1.2;
 const nodes=[];let best=null;
 for(const station of candidates){
  const extra=detourEnergy(station),departure=limit-extra,penalty=settings.operatorMode==='prefer'&&(settings.operators??[]).length&&!operatorPreferred(station,settings)?20:0;if(departure<reserve)continue;
  let selected=null;
  for(let i=-1;i<nodes.length;i++){
   const prev=i<0?{km:0,energy:0,departure:startEnergy,cost:0,score:0}:nodes[i];
   if(station.km<=prev.km+.2)continue;
   const arrival=prev.departure-(station.energy-prev.energy)-extra;if(arrival<reserve||arrival>=limit-.1)continue;
   for(const c of station.compatible){const chargeMin=chargingMinutes(arrival/capacity*100,settings.maxCharge,capacity,c.power,c.connector),detourMin=station.detour*2/40*60,cost=prev.cost+chargeMin+detourMin+5,score=prev.score+chargeMin+detourMin+5+penalty;
    if(!selected||score<selected.score)selected={...station,departure,arrivalEnergy:arrival,cost,score,prev:i,chargeMin,detourMin,chosen:c};}
  }
  if(!selected)continue;const index=nodes.push(selected)-1;const arrivalAtEnd=selected.departure-(total-selected.energy);
  if(arrivalAtEnd>=reserve&&(!best||selected.score<best.score))best={index,cost:selected.cost,score:selected.score,arrival:arrivalAtEnd/capacity*100};
 }
 if(!best)return fail;
 const stops=[];let cursor=best.index,extraEnergy=0;
 while(cursor>=0){const n=nodes[cursor];const {compatible,chosen,arrivalEnergy,prev,cost,score,...station}=n;stops.push({...station,...chosen,arrival:arrivalEnergy/capacity*100,departure:settings.maxCharge,charged:limit-arrivalEnergy,chargeMin:n.chargeMin,detourMin:n.detourMin});extraEnergy+=detourEnergy(n)*2;cursor=prev;}
 stops.reverse();return {feasible:true,arrival:best.arrival,stops,minutes:best.cost,extraEnergy,capacity};
}
