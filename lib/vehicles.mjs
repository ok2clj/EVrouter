import {hvacDefaults} from './hvac.mjs';
export const vehicleDefaults={id:'default',name:'Můj elektromobil',vehicleType:'car',capacity:77,consumption:18,referenceSpeed:90,maxSpeed:180,mass:2100,power:150,acPower:11,connectors:'both',degradation:5,load:100,...hvacDefaults};
export function vehicleForType(type){
 if(type==='motorcycle')return {...vehicleDefaults,id:'motorcycle',name:'Moje elektromotorka',vehicleType:type,capacity:10,consumption:7,referenceSpeed:50,maxSpeed:120,mass:200,load:80,acPower:1.8,power:0,connectors:'schuko',heatingType:'off'};
 if(type==='scooter')return {...vehicleDefaults,id:'scooter',name:'Můj elektroskútr',vehicleType:type,capacity:5.6,consumption:4,referenceSpeed:45,maxSpeed:45,mass:150,load:80,acPower:.6,power:0,connectors:'schuko',heatingType:'off'};
 return {...vehicleDefaults};
}
// Battery and charger values refer to the older S02 LS manual. Consumption and
// total vehicle mass remain editable estimates, not catalogue measurements.
export function silenceS02Preset(battery=5.6){return {...vehicleForType('scooter'),id:'silence-s02-ls-'+battery,name:`Silence S02 LS · ${battery.toLocaleString('cs-CZ')} kWh`,capacity:battery,maxSpeed:45,referenceSpeed:45,consumption:4,mass:battery===2?140:153,degradation:0};}
export const connectorLabel=connector=>connector==='schuko'?'Zásuvka 230 V · AC':connector==='type2'?'Type 2 · AC':'CCS · DC';
export const vehicleLabel=type=>type==='scooter'?'Skútr / moped':type==='motorcycle'?'Motorka':'Auto';
