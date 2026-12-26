import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaultVehicle,energyProfile,compatibleConnections,chargingMinutes,planCharging} from '../lib/energy.mjs';
import {silenceS02Preset} from '../lib/vehicles.mjs';
import {normalizeOCM} from '../lib/charging-sources.mjs';
import {findRoutes} from '../lib/routes.mjs';
import {decodePolyline6} from '../lib/motor-routes.mjs';
function encode(points){let lat=0,lon=0,encoded='';for(const p of points){for(const value of [Math.round(p[1]*1e6)-lat,Math.round(p[0]*1e6)-lon]){let n=value<0?~(value<<1):value<<1;while(n>=32){encoded+=String.fromCharCode((32|(n&31))+63);n>>>=5;}encoded+=String.fromCharCode(n+63);}lat=Math.round(p[1]*1e6);lon=Math.round(p[0]*1e6);}return encoded;}
const points=[{lon:14,lat:50},{lon:14.1,lat:50.1}],shape=encode(points.map(p=>[p.lon,p.lat]));
const response=(summary={})=>({trip:{status:0,summary:{length:10,time:300,has_toll:false,has_highway:false,...summary},legs:[{shape,maneuvers:[{length:10,time:300}]}]}});
test('Small scooters never acquire cabin heating even when a legacy profile contains PTC settings',()=>{
 const scooter={...silenceS02Preset(2),heatingType:'ptc'};const r=energyProfile([[14,50],[14.1,50]],[0,0],[{temp:0,wind:0,direction:0,rain:0}],scooter,10,1200);assert.equal(r.hvacEnergy,0);assert.ok(r.energy>0&&r.energy<1);
});
test('Scooter energy uses its own consumption reference speed rather than the car 90 km/h baseline',()=>{
 const v={...silenceS02Preset(),load:0};const r=energyProfile([[14,50],[14.1,50]],[0,0],[{temp:15,wind:0,direction:0,rain:0}],v,45,3600);assert.ok(Math.abs(r.energy-1.8)<1e-8);
});
test('Schuko is separate from Type 2/CCS and uses the actual 600W onboard charger',()=>{
 const v=silenceS02Preset(),station={connections:[{connector:'schuko',power:2.3},{connector:'type2',power:22},{connector:'ccs',power:150}]};
 assert.deepEqual(compatibleConnections(station,v),[{connector:'schuko',power:.6}]);assert.deepEqual(compatibleConnections(station,defaultVehicle).map(c=>c.connector),['type2','ccs']);
 assert.equal(chargingMinutes(20,80,5.6,.6,'schuko'),5.6*.6/(.6*.9)*60);assert.deepEqual(compatibleConnections(station,v,{chargingMode:'dc'}),[]);
});
test('OCM recognizes grounded E/F sockets and does not call Europlug or Type2 a Schuko outlet',()=>{
 const r=normalizeOCM([{ID:1,AddressInfo:{Title:'Socket test',Latitude:50,Longitude:14},Connections:[{ConnectionTypeID:28,PowerKW:2.3},{ConnectionTypeID:23},{ConnectionTypeID:13,PowerKW:.6}]}]);assert.equal(r[0].connections.length,2);assert.ok(r[0].connections.every(c=>c.connector==='schuko'));
});
test('A 2kWh scooter can plan several slow AC stops while preserving reserve',()=>{
 const v=silenceS02Preset(2),profile=[{km:0,energy:0},{km:100,energy:4}],stations=[30,60,90].map(km=>({id:'socket-'+km,km,energy:km*.04,offset:0,detour:0,connections:[{connector:'schuko',power:2.3,powerKnown:true}]}));
 const r=planCharging(profile,stations,v,{startSoc:90,reserve:15,maxCharge:90});assert.equal(r.feasible,true);assert.ok(r.stops.length>=2);assert.ok(r.stops.every(s=>s.connector==='schuko'&&s.power===.6&&s.arrival>=15));assert.ok(r.minutes>200);
});
test('Scooter routing uses the moped costing, waypoint order, top speed and checks actual exclusions',async()=>{
 const v=silenceS02Preset();const r=await findRoutes(points,async(url,init)=>{assert.equal(url,'https://valhalla1.openstreetmap.de/route');const body=JSON.parse(init.body);assert.equal(body.costing,'motor_scooter');assert.equal(body.costing_options.motor_scooter.top_speed,45);assert.equal(body.costing_options.motor_scooter.exclude_highways,true);assert.equal(body.costing_options.motor_scooter.exclude_tolls,true);assert.deepEqual(body.locations.map(p=>p.lon),[14,14.1]);return response();},{avoidTolls:true},v);
 assert.ok(r.routes[0].duration>=800);assert.deepEqual(r.routes[0].geometry.coordinates,points.map(p=>[p.lon,p.lat]));
 for(const summary of [{has_highway:true},{has_toll:true},{has_highway:undefined}])await assert.rejects(findRoutes(points,async()=>response(summary),{avoidTolls:true},v));
});
test('Motorcycles use their own routing mode and malformed shapes are rejected',async()=>{
 await findRoutes(points,async(url,init)=>{assert.equal(JSON.parse(init.body).costing,'motorcycle');return response();},{},{...silenceS02Preset(),vehicleType:'motorcycle',maxSpeed:90});
 assert.throws(()=>decodePolyline6('_'));assert.throws(()=>decodePolyline6('!'));
});
