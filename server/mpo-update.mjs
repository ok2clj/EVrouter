import {unzipSync,strFromU8} from 'fflate';
import {XMLParser} from 'fast-xml-parser';
import {createHash} from 'node:crypto';
import {MPO_URL} from '../lib/charging-sources.mjs';
import {mpoDataset} from './mpo-data.mjs';

const hosts=new Set(['mpo.gov.cz','www.mpo.gov.cz']);
export function mpoFileUrl(value){
 const url=new URL(value,MPO_URL);
 if(url.protocol!=='https:'||!hosts.has(url.hostname)||url.port||url.username||url.password||url.search||url.hash||!url.pathname.startsWith('/assets/')||!url.pathname.toLowerCase().endsWith('.xlsx'))throw new Error('Odkaz na seznam MPO nemá podporovaný tvar.');
 return url.href;
}
function fileDate(url){const m=new URL(url).pathname.match(/Seznam_verDS_(\d{4})_(\d{2})_(\d{2})_v(\d+)\.xlsx$/i);if(!m)return null;const date=`${m[1]}-${m[2]}-${m[3]}`;return new Date(date).toISOString().slice(0,10)===date?{date,revision:Number(m[4])}:null;}
export function discoverMpoFile(html){
 const candidates=[];
 for(const match of html.matchAll(/\bhref\s*=\s*["']([^"']+)["']/gi)){
  try{const url=mpoFileUrl(match[1].replace(/&amp;/g,'&')),info=fileDate(url);if(info)candidates.push({url,...info});}catch{}
 }
 candidates.sort((a,b)=>b.date.localeCompare(a.date)||b.revision-a.revision);
 if(!candidates.length)throw new Error('Na stránce MPO nebyl nalezen podporovaný XLSX seznam. Původní data zůstala zachována.');
 return candidates[0];
}
async function download(url,maxBytes,fetcher,signal){
 let response;try{response=await fetcher(url,{redirect:'error',signal,headers:{'User-Agent':'EVrouter/1.0 MPO catalogue update'}});}catch{throw new Error('MPO nyní neodpovídá nebo přesměrovalo zdroj. Zkuste aktualizaci později.');}
 if(!response.ok)throw new Error('Stažení MPO skončilo HTTP '+response.status+'.');
 if(Number(response.headers.get('content-length'))>maxBytes){await response.body?.cancel();throw new Error('Soubor MPO překročil povolenou velikost.');}
 const chunks=[];let size=0;const reader=response.body?.getReader();if(!reader)throw new Error('MPO vrátilo prázdnou odpověď.');
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>maxBytes)throw new Error('Soubor MPO překročil povolenou velikost.');chunks.push(value);}}catch(e){await reader.cancel();throw e;}finally{reader.releaseLock();}
 return Buffer.concat(chunks,size);
}
const list=value=>value===undefined?[]:Array.isArray(value)?value:[value];
const textValue=value=>typeof value==='object'?String(value?.['#text']??''):String(value??'');
function richText(node){if(typeof node==='string')return node;if(!node)return '';return node.t!==undefined?textValue(node.t):list(node.r).map(r=>textValue(r.t)).join('');}
const number=value=>{const s=String(value??'').replace(/\s/g,'').replace(',','.');return s&&Number.isFinite(Number(s))?Number(s):null;};
export function parseMpoWorkbook(bytes,fileUrl){
 const info=fileDate(mpoFileUrl(fileUrl));if(!info)throw new Error('Název souboru MPO neobsahuje podporované datum.');
 let total=0;const files=unzipSync(bytes,{filter:file=>{if(!['xl/sharedStrings.xml','xl/worksheets/sheet1.xml'].includes(file.name))return false;total+=file.originalSize;if(file.originalSize>20000000||total>25000000)throw new Error('Rozbalený XLSX je příliš velký.');return true;}});
 const parser=new XMLParser({ignoreAttributes:false,parseTagValue:false,trimValues:false,removeNSPrefix:true});
 const xml=name=>{if(!files[name])throw new Error('XLSX MPO nemá očekávanou strukturu.');const text=strFromU8(files[name]);if(/<!DOCTYPE|<!ENTITY/i.test(text))throw new Error('Nepodporovaný XML obsah MPO.');return parser.parse(text);};
 const strings=list(xml('xl/sharedStrings.xml').sst?.si).map(richText);
 const rows=list(xml('xl/worksheets/sheet1.xml').worksheet?.sheetData?.row).map(row=>{const cells={};for(const c of list(row.c)){const column=String(c['@_r']??'').replace(/\d/g,'');cells[column]=c['@_t']==='s'?strings[Number(c.v)]??'':c['@_t']==='inlineStr'?richText(c.is):String(c.v??'');}return {index:Number(row['@_r']),cells};});
 const title=rows.find(r=>r.index===1)?.cells.B??'',date=title.match(/(?:k\s+)(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/i);
 if(!date||`${date[3]}-${date[2].padStart(2,'0')}-${date[1].padStart(2,'0')}`!==info.date)throw new Error('Datum v sešitu MPO neodpovídá názvu souboru.');
 const header=rows.find(r=>r.index===7)?.cells??{};
 for(const [col,pattern] of Object.entries({B:/ulice/i,E:/obec/i,F:/provozn/i,G:/LAT/i,H:/LON/i,J:/provozovatel/i,M:/typ dob/i,N:/výkon/i,O:/standard/i,R:/typ dob/i,S:/výkon/i,T:/standard/i,W:/typ dob/i,X:/výkon/i,Y:/standard/i}))if(!pattern.test(header[col]??''))throw new Error('Rozložení sloupců MPO se změnilo. Import je potřeba upravit; původní data zůstala zachována.');
 const stations=[];let skipped=0;
 for(const {index,cells} of rows){
  if(index<8)continue;
  if(Object.values(cells).some(v=>/těžká/i.test(v)&&/vozidla|automobily/i.test(v)))break;
  const lat=number(cells.G),lon=number(cells.H);
  if(lat===null||lon===null||lat<48||lat>52||lon<12||lon>19){if(cells.B||cells.J)skipped++;continue;}
  const connections=[];
  for(const [modeCol,powerCol,standardCol] of [['M','N','O'],['R','S','T'],['W','X','Y']]){
   const standard=(cells[standardCol]??'').trim().toLowerCase(),mode=(cells[modeCol]??'').trim().toUpperCase(),power=number(cells[powerCol]);
   const connector=standard==='typ 2'&&mode==='AC'?'type2':standard==='ccs2'&&['DC','UFC'].includes(mode)?'ccs':null;if(!connector)continue;
   const known=power!==null&&power>0&&power<=1000,item={connector,power:known?power:connector==='type2'?3.7:50,powerKnown:known};
   if(!connections.some(c=>c.connector===item.connector&&c.power===item.power&&c.powerKnown===item.powerKnown))connections.push(item);
  }
  if(!connections.length){skipped++;continue;}
  const address=[cells.B,cells.E].filter(Boolean).map(v=>v.trim()).join(', ');
  stations.push({id:'mpo-'+index,name:((cells.J||'Dobíjecí stanice')+' · '+address).slice(0,500),lat:Math.round(lat*1e7)/1e7,lon:Math.round(lon*1e7)/1e7,connections,operator:cells.J??'',hours:(cells.F??'').trim(),url:MPO_URL,source:'MPO',sourceDate:info.date});
 }
 if(stations.length<1000||stations.length>50000||skipped>stations.length*.1)throw new Error('Seznam MPO neprošel kontrolou počtu a úplnosti záznamů. Původní data zůstala zachována.');
 return {source:'Ministerstvo průmyslu a obchodu ČR',sourceUrl:MPO_URL,fileUrl,asOf:info.date,importedAt:new Date().toISOString(),sha256:createHash('sha256').update(bytes).digest('hex'),count:stations.length,skippedRows:skipped,stations};
}
export async function updateMpo(state,{fetcher=globalThis.fetch,current=mpoDataset()}={}){
 const now=Date.now();
 state.sqlite.prepare("INSERT OR IGNORE INTO server_jobs(id,attempted,running_until) VALUES ('mpo',0,0)").run();
 const locked=state.sqlite.prepare("UPDATE server_jobs SET attempted=?,running_until=?,status='running',error=NULL WHERE id='mpo' AND running_until<? AND attempted<?").run(now,now+120000,now,now-60000);
 if(!locked.changes)throw Object.assign(new Error('Aktualizace již běží nebo byla právě spuštěna. Vyčkejte alespoň minutu.'),{status:429});
 try{
  const signal=AbortSignal.timeout(25000),html=await download(MPO_URL,2000000,fetcher,signal),file=discoverMpoFile(html.toString('utf8'));
  if(file.date<current.asOf)throw new Error('MPO nabízí starší vydání než nyní používaná data. Import byl zastaven.');
  const bytes=await download(file.url,10000000,fetcher,signal),hash=createHash('sha256').update(bytes).digest('hex');
  let changed=false;
  if(hash!==current.sha256||file.date!==current.asOf){const next=parseMpoWorkbook(bytes,file.url);if(next.count<current.count*.75)throw new Error('Počet stanic MPO nečekaně klesl o více než čtvrtinu. Původní data zůstala zachována.');state.sqlite.prepare("INSERT INTO server_catalogues(id,payload) VALUES ('mpo',?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload").run(JSON.stringify(next));changed=true;}
  state.sqlite.prepare("UPDATE server_jobs SET running_until=0,checked=?,status=?,error=NULL WHERE id='mpo'").run(Date.now(),changed?'updated':'unchanged');
  return {changed};
 }catch(e){const message=e.name==='TimeoutError'||e.name==='AbortError'?'Stažení MPO překročilo časový limit. Původní data zůstala zachována.':e.message??'Aktualizace MPO selhala.';state.sqlite.prepare("UPDATE server_jobs SET running_until=0,status='error',error=? WHERE id='mpo'").run(message.slice(0,500));throw Object.assign(new Error(message),{status:e.status??502});}
}
