'use client';
import {useState} from 'react';
import {BatteryCharging} from 'lucide-react';
import {operatorOptions} from '../lib/operators.mjs';
export default function OperatorControls({stations,settings,onChange,show,onShow,compatibleOnly,onCompatible,visibleCount,scope,busy}:{stations:any[];settings:any;onChange:(mode:string,operators:string[])=>void;show:boolean;onShow:(v:boolean)=>void;compatibleOnly:boolean;onCompatible:(v:boolean)=>void;visibleCount:number;scope:string;busy:boolean}){
 const [query,setQuery]=useState('');const selected:string[]=settings.operators??[],mode=settings.operatorMode??'any';
 const options=operatorOptions(stations);for(const id of selected)if(!options.some(o=>o.id===id))options.push({id,label:id,count:0});
 const filtered=options.filter(o=>o.label.toLocaleLowerCase('cs').includes(query.toLocaleLowerCase('cs'))).sort((a,b)=>Number(selected.includes(b.id))-Number(selected.includes(a.id))||b.count-a.count);
 function toggle(id:string){onChange(mode==='any'?'prefer':mode,selected.includes(id)?selected.filter(v=>v!==id):[...selected,id]);}
 return <section className="panel operator-panel"><div className="section-title"><h2><BatteryCharging size={19}/> Nabíječky a provozovatelé</h2><span className="operator-count" role="status">{visibleCount} míst{show?' v mapové vrstvě':''}</span></div>
 <div className="station-visibility"><label><input type="checkbox" checked={show} onChange={e=>onShow(e.target.checked)}/> Zobrazit nabíječky v mapě</label><label><input type="checkbox" checked={compatibleOnly} onChange={e=>onCompatible(e.target.checked)}/> V mapě jen kompatibilní s autem a AC/DC</label></div>
 <p>{scope} Klikněte na skupinu pro přiblížení nebo na stanici pro podrobnosti. Zelená označuje plánovanou zastávku, zlatá preferovaného provozovatele.</p>
 <div className="operator-fields"><label>Výběr pro mapu a plánování<select aria-label="Výběr provozovatelů" disabled={busy} value={mode} onChange={e=>onChange(e.target.value,selected)}><option value="any">Všichni provozovatelé</option><option value="prefer">Upřednostnit vybrané</option><option value="only">Pouze vybraní</option></select></label><label>Vyhledat provozovatele<input type="search" value={query} placeholder="Např. ČEZ, PRE, E.ON…" onChange={e=>setQuery(e.target.value)}/></label></div>
 <div className="operator-list" role="group" aria-label="Provozovatelé nabíječek">{filtered.map(op=><label key={op.id}><input disabled={busy||(!selected.includes(op.id)&&selected.length>=100)} type="checkbox" checked={selected.includes(op.id)} onChange={()=>toggle(op.id)}/><span>{op.label}</span><small>{op.count||'mimo oblast'}</small></label>)}{!filtered.length&&<p>Žádný odpovídající provozovatel.</p>}</div>
 <div className="operator-selection"><span>Vybráno {selected.length} provozovatelů</span>{selected.length>0&&<button type="button" className="text-button" disabled={busy} onClick={()=>onChange('any',[])}>Zrušit výběr</button>}</div>
 {mode==='only'&&!selected.length&&<div className="alert">Vyberte alespoň jednoho provozovatele. Nyní nejsou povoleny žádné nabíječky.</div>}
 <p className="operator-explanation">{mode==='prefer'?'Při porovnání plánů se k nepreferované zastávce přičte váha 20 minut. Uvedený čas cesty tuto váhu neobsahuje. Ostatní stanice zůstávají povolené, pokud jsou potřeba nebo výrazně rychlejší.':mode==='only'?'Ostatní provozovatelé se nezobrazují a plánovač je nesmí použít. Filtr může znemožnit dojezd s rezervou.':'Plánovač vybírá ze všech kompatibilních provozovatelů.'} Výběr se pamatuje v tomto prohlížeči a ukládá s cestou k účtu. Jde o provozovatele stanice, nikoli dostupnost přes roamingovou kartu. Obsazenost, ceny a přístup pro konkrétní auto ověřte u provozovatele.</p>
 </section>;
}
