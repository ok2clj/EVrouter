import {test} from 'node:test';
import assert from 'node:assert/strict';
import {energyProfile,defaultVehicle} from '../lib/energy.mjs';
import {secondsForInterval,scaleSegments} from '../lib/road-segments.mjs';
import {heatPumpCOP} from '../lib/hvac.mjs';
const coords=[[14,50],[15,50]],vehicle={...defaultVehicle,load:0};
function run({type='ptc',temp=-5,humidity=90,distance=90,seconds=3600,settings={},points=coords,elevations=[0,0]}={}){
 return energyProfile(points,elevations,[{temp,humidity,wind:0,direction:0,rain:0}],{...vehicle,heatingType:type},distance,seconds,[],settings);
}
test('Heat pump uses less cabin energy than PTC in mild frost and converges to resistive backup in extreme cold',()=>{
 assert.ok(run({type:'heatPump'}).hvacEnergy<run().hvacEnergy);
 assert.equal(heatPumpCOP(-25),1);assert.equal(run({type:'heatPump',temp:-25}).hvacEnergy,run({temp:-25}).hvacEnergy);
});
test('HVAC uses elapsed time, increases winter energy per km on short trips and counts warmup only once',()=>{
 assert.ok(run({seconds:7200}).hvacEnergy>run({seconds:3600}).hvacEnergy);
 const short=run({distance:5,seconds:200}),long=run({distance:90,seconds:3600});assert.ok(short.hvacEnergy/5>long.hvacEnergy/90);
 const dense=Array.from({length:101},(_,i)=>[14+i/100,50]);
 const subdivided=run({points:dense,elevations:dense.map(()=>0)});assert.ok(Math.abs(subdivided.hvacEnergy-long.hvacEnergy)<.02);
});
test('Grid preconditioning reduces initial battery heating demand without removing steady heating',()=>{
 const cold=run({distance:5,seconds:200}),warm=run({distance:5,seconds:200,settings:{cabinPreconditioned:true}});assert.ok(warm.hvacEnergy<cold.hvacEnergy);assert.ok(warm.hvacEnergy>0);
});
test('Heat pump frost estimate reacts to humidity and manual defrost mode; PTC supports a defog allowance',()=>{
 const dry=run({type:'heatPump',temp:0,humidity:30}),wet=run({type:'heatPump',temp:0,humidity:95}),frequent=run({type:'heatPump',temp:0,settings:{defrostMode:'frequent'}}),off=run({type:'heatPump',temp:0,settings:{defrostMode:'off'}});
 assert.equal(dry.hvac.defrost,0);assert.ok(wet.hvac.defrost>0);assert.ok(frequent.hvac.defrost>wet.hvac.defrost);assert.equal(off.hvac.defrost,0);
 assert.ok(run({settings:{defrostMode:'frequent'}}).hvac.defrost>0);
});
test('Cooling and fans are accounted separately and disabled HVAC consumes no cabin energy',()=>{
 const hot=run({temp:35});assert.ok(hot.hvac.cooling>0);assert.equal(hot.hvac.heating,0);assert.ok(hot.hvac.fan>0);
 assert.equal(run({type:'off'}).hvacEnergy,0);
});
test('HVAC remains additive on steep descents and its components sum to the battery energy',()=>{
 const r=run({elevations:[5000,0]});assert.ok(r.hvacEnergy>0);assert.ok(Math.abs(r.energy-r.drivingEnergy-r.hvacEnergy)<1e-10);assert.ok(Math.abs(r.hvacEnergy-r.hvac.heating-r.hvac.cooling-r.hvac.fan-r.hvac.defrost)<1e-10);assert.equal(r.profile.at(-1).energy,r.energy);
});
test('Time allocation follows slow road sections and normalizes to the router total',()=>{
 const road=scaleSegments([{distance:50,duration:1800},{distance:50,duration:3600}],100);
 assert.equal(secondsForInterval(road,0,50,100,6000),2000);assert.equal(secondsForInterval(road,50,100,100,6000),4000);
 assert.equal(secondsForInterval([],0,50,100,6000),3000);
});
