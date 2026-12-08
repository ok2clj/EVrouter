import {test} from 'node:test';
import assert from 'node:assert/strict';
import {zipSync,strToU8} from 'fflate';
import {openDatabase} from '../server/database.mjs';
import {discoverMpoFile,mpoFileUrl,parseMpoWorkbook,updateMpo} from '../server/mpo-update.mjs';
const url='https://mpo.gov.cz/assets/test/Seznam_verDS_2026_11_30_v00.xlsx';
function workbook({badHeader=false,count=1000}={}){
 const cell=(col,row,value)=>`<c r="${col}${row}" t="inlineStr"><is><t>${value}</t></is></c>`;
 const headers={B:'ulice',E:'obec',F:'provozní doba',G:badHeader?'changed':'LAT',H:'LON',J:'Provozovatel',M:'typ dobíjení',N:'výkon',O:'standard',R:'typ dobíjení',S:'výkon',T:'standard',W:'typ dobíjení',X:'výkon',Y:'standard'};
 let rows='<row r="1">'+cell('B',1,'Seznam podle stavu evidence k 30. 11. 2026')+'</row><row r="7">'+Object.entries(headers).map(([c,v])=>cell(c,7,v)).join('')+'</row>';
 for(let row=8;row<count+8;row++)rows+=`<row r="${row}">`+Object.entries({B:'Ulice',E:'Praha',G:'50.1',H:'14.4',J:'Test operator',M:'AC',N:'22',O:'Typ 2'}).map(([c,v])=>cell(c,row,v)).join('')+'</row>';
 return zipSync({'xl/sharedStrings.xml':strToU8('<sst/>'),'xl/worksheets/sheet1.xml':strToU8('<worksheet><sheetData>'+rows+'</sheetData></worksheet>')});
}
test('MPO discovery chooses newest date and revision and rejects external download URLs',()=>{
 const latest=discoverMpoFile(`<a href="${url}">new</a><a href="/assets/test/Seznam_verDS_2026_11_30_v01.xlsx">revision</a><a href="https://evil.test/Seznam_verDS_2027_01_01_v00.xlsx">ignore</a>`);assert.ok(latest.url.endsWith('v01.xlsx'));
 for(const candidate of ['https://evil.test/a.xlsx','http://mpo.gov.cz/assets/a.xlsx','https://mpo.gov.cz.evil.test/assets/a.xlsx','https://mpo.gov.cz/assets/a.xlsx?key=secret'])assert.throws(()=>mpoFileUrl(candidate));
 assert.throws(()=>discoverMpoFile('<html>maintenance</html>'));
});
test('MPO parser validates headers, workbook date, quantity and AC connections',()=>{
 const parsed=parseMpoWorkbook(workbook(),url);assert.equal(parsed.count,1000);assert.equal(parsed.asOf,'2026-11-30');assert.deepEqual(parsed.stations[0].connections,[{connector:'type2',power:22,powerKnown:true}]);
 assert.throws(()=>parseMpoWorkbook(workbook({badHeader:true}),url),/sloupců/);assert.throws(()=>parseMpoWorkbook(workbook({count:2}),url),/úplnosti/);assert.throws(()=>parseMpoWorkbook(workbook(),url.replace('11_30','10_31')),/Datum/);
});
test('MPO update atomically persists valid data, retains it on failure and limits repeated checks',async()=>{
 const {sqlite}=openDatabase(':memory:','drizzle'),state={sqlite},current={asOf:'2026-10-31',count:1000,sha256:'old'};
 const bytes=workbook(),fetcher=async address=>new Response(address.endsWith('.xlsx')?bytes:`<a href="${url}">download</a>`);
 try{
  assert.deepEqual(await updateMpo(state,{fetcher,current}),{changed:true});
  const saved=sqlite.prepare("SELECT payload FROM server_catalogues WHERE id='mpo'").get().payload;assert.equal(JSON.parse(saved).count,1000);
  await assert.rejects(updateMpo(state,{fetcher,current}),e=>e.status===429);
  sqlite.prepare("UPDATE server_jobs SET attempted=0").run();
  const same=await updateMpo(state,{fetcher,current:JSON.parse(saved)});assert.equal(same.changed,false);
  sqlite.prepare("UPDATE server_jobs SET attempted=0").run();
  await assert.rejects(updateMpo(state,{current,fetcher:async()=>new Response('broken')}));
  assert.equal(sqlite.prepare("SELECT payload FROM server_catalogues WHERE id='mpo'").get().payload,saved);
  assert.equal(sqlite.prepare("SELECT status FROM server_jobs WHERE id='mpo'").get().status,'error');
 }finally{sqlite.close();}
});
