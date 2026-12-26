// An explicit, adjustable cabin model, not a calibration for any particular car.
export const hvacDefaults={heatingType:'ptc',cabinTemperature:21,cabinHeatLoss:90,hvacMaxPower:6};
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
function value(v,fallback,min,max){return Number.isFinite(v)?clamp(v,min,max):fallback;}
export function heatPumpCOP(temp){
 const curve=[[-20,1],[-10,1.5],[0,2.3],[10,3],[20,3.5]];
 if(temp<=curve[0][0])return curve[0][1];
 for(let i=1;i<curve.length;i++)if(temp<=curve[i][0]){const [a,x]=curve[i-1],[b,y]=curve[i];return x+(y-x)*(temp-a)/(b-a);}
 return curve.at(-1)[1];
}
export function createCabin(vehicle,settings={},outside=15){
 const target=value(vehicle.cabinTemperature,21,16,28);
 const openVehicle=vehicle.vehicleType==='motorcycle'||vehicle.vehicleType==='scooter';
 return {target,temperature:settings.cabinPreconditioned?target:outside,loss:value(vehicle.cabinHeatLoss,90,30,250)/1000,maxPower:value(vehicle.hvacMaxPower,6,1,12),type:openVehicle?'off':['ptc','heatPump','off'].includes(vehicle.heatingType)?vehicle.heatingType:'ptc',defrost:['off','auto','frequent'].includes(settings.defrostMode)?settings.defrostMode:'auto'};
}
export function cabinInterval(cabin,weather,seconds){
 const result={energy:0,heating:0,cooling:0,defrost:0,fan:0};
 if(cabin.type==='off'||!(seconds>0))return result;
 const outside=weather.temp,target=cabin.target,capacity=.018; // kWh/K, seats/interior included
 const cop=cabin.type==='heatPump'?heatPumpCOP(outside):1;
 const humidity=Number.isFinite(weather.humidity)?weather.humidity:80;
 const frost=cabin.type==='heatPump'&&cabin.defrost!=='off'&&outside>=-12&&outside<=7&&(cabin.defrost==='frequent'||humidity>=75||weather.rain>0);
 const duty=frost?(cabin.defrost==='frequent'?.22:.1):0;
 // During the assumed defrost fraction, resistive backup supplies cabin heat.
 const effectiveCOP=1/((1-duty)/cop+duty);
 for(let remaining=seconds;remaining>1e-8;){
  const dt=Math.min(30,remaining)/3600;remaining-=dt*3600;
  const loss=cabin.loss*(cabin.temperature-outside);
  const demand=capacity*(target-cabin.temperature)/dt+loss;
  const active=Math.abs(demand)>.005,fan=active?.08:0;
  const windows=active&&outside<10&&cabin.defrost==='frequent'?.3:0;
  const available=Math.max(0,cabin.maxPower-fan-windows);
  let heating=0,cooling=0,defrost=windows,thermal=0;
  if(demand>0){const input=Math.min(available,demand/effectiveCOP);thermal=input*effectiveCOP;heating=thermal/cop;defrost+=input-heating;}
  else if(demand<0){cooling=Math.min(available,-demand/2.5);thermal=-cooling*2.5;}
  cabin.temperature+=(thermal-loss)*dt/capacity;
  result.heating+=heating*dt;result.cooling+=cooling*dt;result.defrost+=defrost*dt;result.fan+=fan*dt;
 }
 result.energy=result.heating+result.cooling+result.defrost+result.fan;
 return result;
}
