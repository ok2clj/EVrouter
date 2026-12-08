'use client';
import {useEffect,useRef,useState} from 'react';
import {Crosshair,MapPin,X} from 'lucide-react';

type Point={name:string;lat:number;lon:number;accuracy?:number;focus?:boolean};
export default function MapLocationPanel({picking,onPicking,selected,onSelect,onApply,canAddVia}:{picking:boolean;onPicking:(value:boolean)=>void;selected:Point|null;onSelect:(point:Point|null)=>void;onApply:(point:Point,role:'start'|'end'|'via')=>void;canAddVia:boolean}){
 const [locating,setLocating]=useState(false),[error,setError]=useState('');
 const request=useRef(0);
 useEffect(()=>()=>{request.current++;},[]);
 function locate(){
  setError('');
  if(!window.isSecureContext){setError('Poloha zařízení vyžaduje zabezpečenou adresu HTTPS. Bod můžete vybrat kliknutím do mapy.');return;}
  if(!navigator.geolocation){setError('Tento prohlížeč neposkytuje polohu zařízení. Bod vyberte v mapě.');return;}
  const id=++request.current;setLocating(true);onPicking(false);
  navigator.geolocation.getCurrentPosition(position=>{
   if(request.current!==id)return;
   setLocating(false);
   const {latitude:lat,longitude:lon,accuracy}=position.coords;
   if(!Number.isFinite(lat)||!Number.isFinite(lon)||!Number.isFinite(accuracy)){setError('Zařízení nevrátilo platnou polohu. Bod vyberte v mapě.');return;}
   onSelect({name:`Moje poloha · ${lat.toFixed(6)}, ${lon.toFixed(6)}`,lat,lon,accuracy,focus:true});
  },failure=>{
   if(request.current!==id)return;
   setLocating(false);
   setError(failure.code===1?'Přístup k poloze je zamítnutý. Povolte jej v nastavení webu v prohlížeči, nebo bod vyberte v mapě.':failure.code===3?'Zjištění polohy trvalo příliš dlouho. Zkuste to znovu nebo bod vyberte v mapě.':'Polohu se nepodařilo zjistit. Zkuste to venku nebo bod vyberte v mapě.');
  },{enableHighAccuracy:true,timeout:15000,maximumAge:0});
 }
 function cancel(){request.current++;setLocating(false);onPicking(false);onSelect(null);setError('');}
 const supported=!!selected&&selected.lat>=34&&selected.lat<=72&&selected.lon>=-25&&selected.lon<=45;
 return <section className="panel map-location-panel" aria-label="Poloha v mapě">
  <div className="map-location-actions"><button type="button" className="secondary" disabled={locating} onClick={locate}><Crosshair size={17}/>{locating?'Zjišťuji polohu…':'Moje poloha'}</button><button type="button" className="secondary" aria-pressed={picking} onClick={()=>{request.current++;setLocating(false);setError('');onPicking(!picking);}}><MapPin size={17}/>{picking?'Ukončit výběr':'Vybrat bod v mapě'}</button>{(selected||locating)&&<button type="button" className="icon-button" aria-label="Zrušit výběr polohy" onClick={cancel}><X size={17}/></button>}</div>
  <div aria-live="polite">{error&&<p className="error-text" role="status">{error}</p>}{picking&&<p>Klikněte nebo klepněte na požadované místo v mapě. Dalším kliknutím bod upřesníte.</p>}{selected&&<div className="map-location-selection"><strong>Vybraná poloha: <span>{selected.lat.toFixed(6)}, {selected.lon.toFixed(6)}</span></strong>{selected.accuracy!==undefined&&<p>Přesnost zařízení přibližně ±{Math.ceil(selected.accuracy).toLocaleString('cs-CZ')} m. Oranžový kruh v mapě znázorňuje odhad nejistoty.</p>}{!supported&&<p className="error-text">Bod leží mimo podporovanou oblast Evropy (34–72° s. š., 25° z. d. až 45° v. d.).</p>}<div className="map-location-actions">{([{role:'start',label:'Použít jako start'},{role:'end',label:'Použít jako cíl'},{role:'via',label:'Přidat průjezdní bod'}] as const).map(({role,label})=><button type="button" className="secondary" key={role} disabled={!supported||(role==='via'&&!canAddVia)} onClick={()=>onApply({name:selected.name,lat:selected.lat,lon:selected.lon},role)}>{label}</button>)}</div>{!canAddVia&&<small>Cesta může mít nejvýše 8 bodů.</small>}</div>}</div>
  {!selected&&!picking&&!error&&<small>Poloha se zjistí až po stisknutí tlačítka. Přesnost závisí na zařízení; bod můžete ručně upřesnit v mapě.</small>}
 </section>;
}
