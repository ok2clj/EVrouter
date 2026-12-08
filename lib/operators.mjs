// Group spelling/legal-name variants; this is the physical operator, not roaming access.
export function operatorInfo(station){
 const name=String(station.operator??'').trim();
 const key=name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 for(const [id,label,pattern] of [
  ['cez','ČEZ',/^cez\b/],['pre','PRE',/^(prazska energetika|pre|prepoint)\b/],
  ['eon','E.ON',/^e on\b|^eon\b/],['ionity','IONITY',/^ionity\b/],
  ['tesla','Tesla',/^tesla\b/],['innogy','innogy',/^innogy\b/],
  ['shell','Shell',/^shell\b/],['orlen','ORLEN',/^orlen\b/],['mol','MOL',/^mol\b/],
  ['lidl','Lidl',/^lidl\b/],['chargee','Chargee',/^chargee\b/]
 ])if(pattern.test(key))return {id,label};
 return {id:key||'unknown',label:name||'Neznámý provozovatel'};
}
export function operatorAllowed(station,settings={}){
 return settings.operatorMode!=='only'||(settings.operators??[]).includes(operatorInfo(station).id);
}
export function operatorPreferred(station,settings={}){
 return settings.operatorMode==='prefer'&&(settings.operators??[]).includes(operatorInfo(station).id);
}
export function operatorOptions(stations){
 const result=new Map();for(const s of stations){const op=operatorInfo(s),value=result.get(op.id);if(value)value.count++;else result.set(op.id,{...op,count:1});}
 return [...result.values()].sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label,'cs'));
}
