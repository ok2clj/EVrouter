'use client';
import {useEffect,useRef,useState} from 'react';
import {connectorLabel} from '../lib/vehicles.mjs';
import {operatorInfo,operatorPreferred} from '../lib/operators.mjs';
type Point={name:string;lat:number;lon:number};
const styles=[{id:'liberty',name:'Standardní',description:'OpenFreeMap · Liberty'},{id:'positron',name:'Světlá',description:'OpenFreeMap · Positron'},{id:'dark',name:'Tmavá',description:'OpenFreeMap · Dark'},{id:'osm',name:'OpenStreetMap',description:'Záložní rastrový podklad'}];
const storageKey='evrouter.map-style.v1';
const lightweight=()=>/EVrouterAndroid\//.test(navigator.userAgent);
let libraries:Promise<boolean>|null=null;
function script(src:string,loaded:()=>boolean){if(loaded())return Promise.resolve();return new Promise<void>((resolve,reject)=>{let element=document.querySelector(`script[src="${src}"]`) as HTMLScriptElement|null;if(element?.dataset.failed){element.remove();element=null;}const created=!element;if(!element){element=document.createElement('script');element.src=src;}const target=element;const done=()=>{target.removeEventListener('load',done);target.removeEventListener('error',fail);resolve();};const fail=()=>{target.dataset.failed='1';target.removeEventListener('load',done);target.removeEventListener('error',fail);reject(new Error('Mapovou knihovnu nelze načíst.'));};target.addEventListener('load',done);target.addEventListener('error',fail);if(created)document.body.appendChild(target);});}
async function loadLibraries(){if(!libraries)libraries=(async()=>{await script('/leaflet.js',()=>!!(window as any).L);if(lightweight())return false;try{await script('/maplibre-gl.js',()=>!!(window as any).maplibregl);await script('/leaflet-maplibre-gl.js',()=>!!(window as any).L.maplibreGL);return true;}catch{return false;}})().catch(e=>{libraries=null;throw e;});return libraries;}
export default function RouteMap({result,points,alternatives=[],onSelect,stations=[],settings={},picking=false,selectedLocation=null,onPick}:{result:any;points:(Point|null)[];alternatives?:any[];onSelect?:(index:number)=>void;stations?:any[];settings?:any;picking?:boolean;selectedLocation?:{lat:number;lon:number;accuracy?:number;focus?:boolean}|null;onPick?:(point:Point)=>void}){
 const element=useRef<HTMLDivElement>(null),map=useRef<any>(null),overlay=useRef<any>(null),base=useRef<any>(null),stationLayer=useRef<any>(null),lastView=useRef<any>({});
 const [style,setStyle]=useState('liberty'),[ready,setReady]=useState(false),[vector,setVector]=useState(true),[error,setError]=useState('');
 useEffect(()=>{try{const saved=localStorage.getItem(storageKey);if(styles.some(s=>s.id===saved))setStyle(saved!);}catch{}},[]);
 useEffect(()=>{let canceled=false;let resizeTimer:ReturnType<typeof setTimeout>|undefined;
 loadLibraries().then(supported=>{if(canceled||!element.current)return;const L=(window as any).L;const m=L.map(element.current,{zoomControl:false}).setView([49.25,15.7],7);map.current=m;overlay.current=L.layerGroup().addTo(m);stationLayer.current=L.layerGroup().addTo(m);L.control.zoom({position:'bottomright'}).addTo(m);if(!supported){setVector(false);setStyle('osm');if(!lightweight())setError('Vektorové mapy se nepodařilo načíst. Je zobrazena záložní mapa OpenStreetMap.');}setReady(true);resizeTimer=setTimeout(()=>{if(!canceled&&map.current===m)m.invalidateSize();},100);}).catch(()=>{if(!canceled)setError('Mapu nelze načíst. Výpočet trasy funguje nezávisle.');});
 return()=>{canceled=true;clearTimeout(resizeTimer);map.current?.remove();map.current=null;overlay.current=null;base.current=null;stationLayer.current=null;};},[]);
 useEffect(()=>{if(!ready||!map.current)return;const L=(window as any).L,m=map.current;let disposed=false;let layer:any;setError('');
 try{
 if(style==='osm'){layer=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',maxZoom:19});layer.on('tileerror',()=>{if(!disposed)setError('Mapový podklad není dostupný. Vyberte jinou mapu.');});}
 else{layer=L.maplibreGL({style:`https://tiles.openfreemap.org/styles/${style}`,interactive:false,attributionControl:{customAttribution:'<a href="https://openfreemap.org/">OpenFreeMap</a> © <a href="https://openmaptiles.org/">OpenMapTiles</a> · © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}});}
 base.current=layer;layer.addTo(m);
 const gl=layer.getMaplibreMap?.();gl?.on('error',()=>{if(!disposed)setError('Vybraný mapový podklad se nepodařilo načíst. Zkuste jiný styl nebo OpenStreetMap.');});gl?.once('idle',()=>{if(!disposed)setError('');});
 }catch{setError('Vektorovou mapu nelze zobrazit. Zvolte záložní OpenStreetMap.');if(style!=='osm'){setVector(false);setStyle('osm');}}
 return()=>{disposed=true;if(layer&&m.hasLayer(layer))m.removeLayer(layer);if(base.current===layer)base.current=null;};
 },[ready,style]);
 useEffect(()=>{if(!ready||!map.current||!overlay.current)return;const L=(window as any).L;overlay.current.clearLayers();const ps=points.filter(Boolean) as Point[],bounds:number[][]=[];
 alternatives.forEach((r,i)=>{if(r.id!==result?.id)L.geoJSON(r.geometry,{style:{color:'#8295af',weight:5,opacity:.65}}).on('click',()=>onSelect?.(i)).bindTooltip(document.createTextNode(String(r.label))).addTo(overlay.current);});
 if(result?.routingVia)L.circleMarker([result.routingVia.lat,result.routingVia.lon],{radius:5,color:'#657a9d',weight:2,fillColor:'#ffffff',fillOpacity:1}).bindTooltip(document.createTextNode('Pomocný bod alternativního koridoru · není plánovaná zastávka')).addTo(overlay.current);
 if(result){L.geoJSON(result.geometry,{style:{color:'#ffffff',weight:8,opacity:.8,interactive:false}}).addTo(overlay.current);L.geoJSON(result.geometry,{style:{color:'#2456dc',weight:5,opacity:1}}).addTo(overlay.current);bounds.push(...result.geometry.coordinates.map((p:number[])=>[p[1],p[0]]));}
 ps.forEach((p,i)=>{const icon=L.divIcon({className:'map-marker',html:`<span>${i===0?'A':i===ps.length-1?'B':i}</span>`,iconSize:[30,30],iconAnchor:[15,15]});L.marker([p.lat,p.lon],{icon}).addTo(overlay.current).bindTooltip(document.createTextNode(String(p.name)));bounds.push([p.lat,p.lon]);});const pointKey=JSON.stringify(ps);if(bounds.length&&(lastView.current.geometry!==result?.geometry||lastView.current.points!==pointKey)){map.current.fitBounds(bounds,{padding:[70,70],maxZoom:10});lastView.current={geometry:result?.geometry,points:pointKey};}
 },[ready,result,points,alternatives]);
 useEffect(()=>{if(!ready||!map.current||!picking)return;const m=map.current;
 const pick=(event:any)=>{const lat=event.latlng.lat,lon=((event.latlng.lng+180)%360+360)%360-180;onPick?.({lat,lon,name:`Bod v mapě · ${lat.toFixed(6)}, ${lon.toFixed(6)}`});};
 m.on('click',pick);return()=>{m.off('click',pick);};
 },[ready,picking,onPick]);
 useEffect(()=>{if(!ready||!map.current||!selectedLocation)return;const L=(window as any).L,m=map.current,p=selectedLocation,layer=L.layerGroup().addTo(m);
 if(p.accuracy)L.circle([p.lat,p.lon],{radius:p.accuracy,color:'#b85c00',weight:1,fillOpacity:.08,interactive:false}).addTo(layer);
 L.circleMarker([p.lat,p.lon],{radius:8,color:'#ffffff',weight:3,fillColor:'#d46a00',fillOpacity:1,interactive:false}).addTo(layer).bindTooltip(document.createTextNode(`Vybraná poloha: ${p.lat.toFixed(6)}, ${p.lon.toFixed(6)}`));
 if(p.focus)m.setView([p.lat,p.lon],Math.max(m.getZoom(),16));
 return()=>{m.removeLayer(layer);};
 },[ready,selectedLocation]);
 useEffect(()=>{if(!ready||!map.current||!stationLayer.current)return;const L=(window as any).L,m=map.current,layer=stationLayer.current;
 function details(items:any[]){const box=document.createElement('div');box.className='station-popup';for(const s of items){const item=document.createElement('div');item.className='station-popup-item';const title=document.createElement('strong');title.textContent=s.name;item.appendChild(title);const add=(text:string)=>{const p=document.createElement('p');p.textContent=text;item.appendChild(p);};add(operatorInfo(s).label+(s.operator?' · '+s.operator:''));add((s.connections??[]).map((c:any)=>connectorLabel(c.connector)+' · '+(c.powerKnown?c.power+' kW':'výkon neznámý')).join(' / '));if(operatorPreferred(s,settings))add('Preferovaný provozovatel');if(result?.charging.stops.some((stop:any)=>stop.id===s.id))add('Plánovaná nabíjecí zastávka');if(s.hours)add('Přístup: '+s.hours);add('Zdroj: '+(s.source??'vlastní bod')+' · obsazenost a ceny neověřeny');if(s.url){try{const url=new URL(s.url);if(url.protocol==='https:'){const link=document.createElement('a');link.href=url.href;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Podrobnosti stanice';item.appendChild(link);}}catch{}}box.appendChild(item);}return box;}
 function draw(){layer.clearLayers();const groups=new Map<string,any[]>(),bounds=m.getBounds().pad(.1),zoom=m.getZoom();for(const s of stations){if(!bounds.contains([s.lat,s.lon]))continue;const p=m.project([s.lat,s.lon],zoom);const key=Math.floor(p.x/48)+':'+Math.floor(p.y/48);const group=groups.get(key);if(group)group.push(s);else groups.set(key,[s]);}
 const stopIds=new Set(result?.charging.stops.map((s:any)=>s.id)??[]);
 for(const items of groups.values()){const lat=items.reduce((v,s)=>v+s.lat,0)/items.length,lon=items.reduce((v,s)=>v+s.lon,0)/items.length;const planned=items.some(s=>stopIds.has(s.id)),preferred=items.some(s=>operatorPreferred(s,settings)),color=planned?'#108462':preferred?'#a96705':'#4265a7';
 if(items.length===1){const s=items[0];L.marker([lat,lon],{icon:L.divIcon({className:'station-marker'+(planned?' planned':''),html:'<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="'+(planned?8:preferred?6:4.5)+'" fill="'+color+'" stroke="#ffffff" stroke-width="1.5"/></svg>',iconSize:[24,24],iconAnchor:[12,12]}),zIndexOffset:planned?200:preferred?100:0,keyboard:true,title:operatorInfo(s).label+' · '+s.name}).bindTooltip(document.createTextNode(operatorInfo(s).label+' · '+s.name)).bindPopup(details(items),{maxWidth:340,minWidth:230}).addTo(layer);}
 else{const icon=L.divIcon({className:'station-cluster',html:'<span style="background:'+color+'">'+items.length+'</span>',iconSize:[36,36],iconAnchor:[18,18]});L.marker([lat,lon],{icon,keyboard:true,title:items.length+' nabíjecích míst · přiblížit'}).on('click',()=>{if(m.getZoom()<16){m.fitBounds(items.map(s=>[s.lat,s.lon]),{padding:[65,65],maxZoom:Math.min(16,m.getZoom()+3)});}else L.popup({maxWidth:340,minWidth:230}).setLatLng([lat,lon]).setContent(details(items)).openOn(m);}).addTo(layer);}
 }
 }
 draw();m.on('moveend zoomend',draw);return()=>{m.off('moveend zoomend',draw);layer.clearLayers();};
 },[ready,stations,settings,result]);
 function choose(value:string){if(!styles.some(s=>s.id===value))return;setStyle(value);try{localStorage.setItem(storageKey,value);}catch{}}
 return <><div ref={element} className={'map map-theme-'+style+(picking?' map-picking':'')} aria-label="Mapa trasy"/><div className="map-style-control"><label htmlFor="map-style">Mapový podklad</label><select id="map-style" value={style} onChange={e=>choose(e.target.value)}>{styles.map(s=><option key={s.id} value={s.id} disabled={!vector&&s.id!=='osm'}>{s.name}</option>)}</select><small>{styles.find(s=>s.id===style)?.description}</small></div>{error&&<div className="map-error" role="status">{error}</div>}</>;
}
