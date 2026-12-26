// Run after npm run build:server. Uses an isolated database and real production HTTP.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {DatabaseSync} from 'node:sqlite';
import {silenceS02Preset} from '../lib/vehicles.mjs';
import {defaultVehicle} from '../lib/energy.mjs';
const data=await mkdtemp(join(tmpdir(),'evrouter-http-')),port=process.env.TEST_PORT??'5181',origin='http://127.0.0.1:'+port;
let child,logs='';
async function start(publicOrigin=origin){child=spawn(process.execPath,['server/start.mjs'],{env:{...process.env,APP_URL:publicOrigin,PORT:port,HOST:'127.0.0.1',DATA_DIR:data},stdio:['ignore','pipe','pipe']});child.stdout.on('data',v=>logs+=v);child.stderr.on('data',v=>logs+=v);for(let n=0;n<100;n++){if(child.exitCode!==null)throw new Error('Production server failed: '+logs);try{const r=await fetch(origin+'/api/health');if(r.ok)return;}catch{}await new Promise(r=>setTimeout(r,100));}throw new Error('Server did not become ready: '+logs);}
async function stop(){if(child&&child.exitCode===null){child.kill('SIGTERM');await once(child,'exit');}}
async function post(path,payload,cookie='',extra={}){return fetch(origin+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',cookie,...extra},body:JSON.stringify(payload)});}
try{
 await start();
 assert.equal((await fetch(origin+'/api/records',{headers:{'oai-authenticated-user-id':'fake','oai-authenticated-user-email':'fake@example.test'}})).status,401);
 const home=await (await fetch(origin)).text();assert.ok(home.includes('/login'));assert.ok(!home.includes('Přihlásit se účtem ChatGPT'));
 assert.equal((await fetch(origin+'/login')).status,200);
 assert.ok(/<input(?=[^>]*id="location0")(?=[^>]*disabled)[^>]*>/.test(home),'Anonymous location input must be disabled');
 assert.ok(home.includes('Pro vyhledávání míst se přihlaste.'));
 const deniedSearch=await fetch(origin+'/api/search?q=Praha');assert.equal(deniedSearch.status,401);assert.equal((await deniedSearch.json()).error,'Pro vyhledávání míst se přihlaste.');

 const invitation=(await readFile(join(data,'registration.code'),'utf8')).trim();
 const cookieFor=async email=>{const r=await post('/api/auth',{action:'register',email,name:'HTTP test',password:'only-a-test-password-2026',registrationCode:' \n'+invitation+'\r\n '});assert.equal(r.status,200,await r.text());return r.headers.get('set-cookie').split(';')[0];};
 const alice=await cookieFor('alice@example.test'),bob=await cookieFor('bob@example.test');
 assert.equal((await fetch(origin+'/api/admin')).status,401);
 assert.equal((await fetch(origin+'/api/admin',{headers:{cookie:alice}})).status,403);
 assert.equal((await post('/api/admin',{action:'mpo-update'},bob,{'oai-authenticated-user-id':'admin'})).status,403);
 execFileSync(process.execPath,['server/admin.mjs','grant-admin','alice@example.test'],{env:{...process.env,APP_URL:origin,DATA_DIR:data},stdio:['ignore','pipe','pipe']});
 assert.equal((await fetch(origin+'/api/admin',{headers:{cookie:alice}})).status,200);
 const sharedOCM='shared-ocm-test-key-not-a-production-secret';
 assert.equal((await post('/api/admin',{action:'ocm-save',key:sharedOCM},bob)).status,403);
 assert.equal((await post('/api/admin',{action:'ocm-save',key:sharedOCM},alice,{Origin:'https://evil.test'})).status,403);
 const setShared=await post('/api/admin',{action:'ocm-save',key:sharedOCM},alice);assert.equal(setShared.status,200);const sharedOverview=await setShared.text();assert.ok(!sharedOverview.includes(sharedOCM));assert.equal(JSON.parse(sharedOverview).ocm.configured,true);
 const bobShared=await (await fetch(origin+'/api/charging-source',{headers:{cookie:bob}})).json();assert.deepEqual(bobShared,{configured:true,sharedConfigured:true,personalConfigured:false});
 assert.ok(!(await (await fetch(origin+'/api/admin',{headers:{cookie:alice}})).text()).includes(sharedOCM));
 assert.equal((await post('/api/admin',{action:'ocm-save',key:'bad key'},alice)).status,400);
 assert.ok((await (await fetch(origin,{headers:{cookie:alice}})).text()).includes('href="/admin"'));
 assert.equal((await post('/api/admin',{action:'invitation-create',days:7},alice,{Origin:'https://evil.test'})).status,403);
 const created=await post('/api/admin',{action:'invitation-create',days:7},alice);assert.equal(created.status,200);const invite=await created.json();assert.ok(invite.link.startsWith(origin+'/login#invitation='));
 const overview=await (await fetch(origin+'/api/admin',{headers:{cookie:alice}})).json();assert.ok(!JSON.stringify(overview).includes(invite.code));
 const consume=email=>post('/api/auth',{action:'register',email,name:'Invited',password:'only-a-test-password-2026',registrationCode:invite.code});
 const raced=await Promise.all([consume('invite-one@example.test'),consume('invite-two@example.test')]);assert.deepEqual(raced.map(r=>r.status).sort(),[200,403]);
 const invitedCookie=raced.find(r=>r.status===200).headers.get('set-cookie').split(';')[0];assert.equal((await fetch(origin+'/api/admin',{headers:{cookie:invitedCookie}})).status,403);
 const revokeInvite=await (await post('/api/admin',{action:'invitation-create',days:1},alice)).json();
 const revokeId=revokeInvite.invitations.find(i=>!i.used&&!i.revoked).id;
 assert.equal((await post('/api/admin',{action:'invitation-revoke',id:revokeId},alice)).status,200);
 assert.equal((await post('/api/auth',{action:'register',email:'revoked@example.test',name:'Revoked',password:'only-a-test-password-2026',registrationCode:revokeInvite.code})).status,403);
 assert.equal((await fetch(origin+'/api/search?q=Praha',{headers:{cookie:alice}})).status,400);assert.deepEqual(await (await fetch(origin+'/api/search?mode=manual&q=ab',{headers:{cookie:alice}})).json(),[]);

 const nextInvitation=execFileSync(process.execPath,['server/admin.mjs','rotate-invitation'],{env:{...process.env,APP_URL:origin,DATA_DIR:data},stdio:['ignore','pipe','pipe']}).toString().trim();assert.notEqual(nextInvitation,invitation);
 const createWith=registrationCode=>post('/api/auth',{action:'register',email:'rotation@example.test',name:'Rotation',password:'only-a-test-password-2026',registrationCode});
 assert.equal((await createWith(invitation)).status,403);
 assert.equal((await createWith(' \n'+nextInvitation+'\r\n ')).status,200);

 const saved=await post('/api/records',{kind:'profile',payload:{...defaultVehicle,name:'Alice vehicle',heatingType:'heatPump',cabinTemperature:20,cabinHeatLoss:85,hvacMaxPower:5}},alice);assert.equal(saved.status,200,await saved.clone().text());const {id}=await saved.json();
 const own=await (await fetch(origin+'/api/records',{headers:{cookie:alice}})).json();assert.equal(own.length,1);assert.equal(own[0].payload.name,'Alice vehicle');
 assert.equal(own[0].payload.heatingType,'heatPump');assert.equal(own[0].payload.cabinTemperature,20);assert.equal(own[0].payload.cabinHeatLoss,85);assert.equal(own[0].payload.hvacMaxPower,5);
 assert.equal((await post('/api/records',{kind:'profile',payload:{...defaultVehicle,hvacMaxPower:99}},alice)).status,400);
 assert.deepEqual(await (await fetch(origin+'/api/records',{headers:{cookie:bob}})).json(),[]);
 assert.equal((await post('/api/records',{kind:'profile',id,payload:defaultVehicle},bob)).status,404);
 assert.equal((await post('/api/records',{kind:'profile',payload:defaultVehicle},alice,{Origin:'https://evil.test'})).status,403);
 const exported={version:1,records:[{kind:'profile',owner:'bob',payload:{...defaultVehicle,name:'Imported profile'}},{kind:'trip',payload:{vehicle:defaultVehicle,points:[{name:'Praha',lat:50.0755,lon:14.4378},{name:'Brno',lat:49.1951,lon:16.6068}],manualStations:[],settings:{startSoc:90,reserve:15,maxCharge:90,departure:new Date().toISOString()}}}]};
 const imported=await post('/api/records/import',exported,alice);assert.equal(imported.status,200,await imported.clone().text());assert.equal((await imported.json()).imported,2);
 const repeat=await post('/api/records/import',exported,alice);assert.equal((await repeat.json()).duplicates,2);
 assert.deepEqual(await (await fetch(origin+'/api/records',{headers:{cookie:bob}})).json(),[]);
 assert.equal((await post('/api/records/import',{version:1,records:[{kind:'profile',payload:{name:'broken'}}]},alice)).status,400);

 const scooterPayload={...silenceS02Preset(2),heatingType:'ptc'};
 const smallProfile=await post('/api/records',{kind:'profile',payload:scooterPayload},bob);assert.equal(smallProfile.status,200,await smallProfile.clone().text());
 const smallOwn=await (await fetch(origin+'/api/records',{headers:{cookie:bob}})).json();assert.equal(smallOwn[0].payload.capacity,2);assert.equal(smallOwn[0].payload.acPower,.6);assert.equal(smallOwn[0].payload.heatingType,'off');assert.equal(smallOwn[0].payload.connectors,'schuko');
 const scooterTrip={vehicle:scooterPayload,points:[{name:'Start',lat:50,lon:14},{name:'Cíl',lat:50.1,lon:14.1}],manualStations:[{point:{name:'Ověřená zásuvka',lat:50.05,lon:14.05},power:.6,connector:'schuko'}],settings:{startSoc:90,reserve:15,maxCharge:90,departure:new Date().toISOString()}};
 assert.equal((await post('/api/records',{kind:'trip',payload:scooterTrip},bob)).status,200);
 assert.equal((await post('/api/records',{kind:'profile',payload:{...scooterPayload,capacity:.1}},bob)).status,400);
 const stations=await (await fetch(origin+'/api/stations',{headers:{cookie:alice}})).json();assert.ok(stations.stations.length>2000);
 const updatedCatalogue=JSON.parse(await readFile('data/mpo-cz.json','utf8'));updatedCatalogue.asOf='2026-11-30';updatedCatalogue.stations[0].name='Updated catalogue test station';
 const catalogueDB=new DatabaseSync(join(data,'evrouter.db'));catalogueDB.prepare("INSERT INTO server_catalogues(id,payload) VALUES ('mpo',?)").run(JSON.stringify(updatedCatalogue));catalogueDB.close();
 const freshCatalogue=await fetch(origin+'/api/stations',{headers:{cookie:alice}});assert.ok(freshCatalogue.headers.get('cache-control').includes('no-store'));const fresh=await freshCatalogue.json();assert.equal(fresh.asOf,'2026-11-30');assert.ok(fresh.stations.some(s=>s.name==='Updated catalogue test station'));
 const secret='ocm-only-a-test-key-never-sent-upstream';assert.equal((await post('/api/charging-source',{key:secret},alice)).status,200);
 assert.equal((await (await fetch(origin+'/api/charging-source',{headers:{cookie:alice}})).json()).configured,true);
 assert.equal((await (await fetch(origin+'/api/charging-source',{headers:{cookie:bob}})).json()).sharedConfigured,true);
 assert.ok(!(await readFile(join(data,'evrouter.db'))).includes(Buffer.from(secret)));
 assert.ok(!(await readFile(join(data,'evrouter.db'))).includes(Buffer.from(sharedOCM)));
 await stop();await start();
 assert.equal((await fetch(origin+'/api/admin',{headers:{cookie:alice}})).status,200);
 assert.equal((await (await fetch(origin+'/api/charging-source',{headers:{cookie:bob}})).json()).sharedConfigured,true);
 assert.equal((await post('/api/admin',{action:'ocm-delete'},alice)).status,200);
 assert.deepEqual(await (await fetch(origin+'/api/charging-source',{headers:{cookie:bob}})).json(),{configured:false,sharedConfigured:false,personalConfigured:false});
 assert.deepEqual(await (await fetch(origin+'/api/charging-source',{headers:{cookie:alice}})).json(),{configured:true,sharedConfigured:false,personalConfigured:true});
 assert.equal((await (await fetch(origin+'/api/stations',{headers:{cookie:alice}})).json()).asOf,'2026-11-30');
 assert.ok((await (await fetch(origin+'/api/records',{headers:{cookie:alice}})).json()).some(r=>r.id===id));
 assert.equal((await (await fetch(origin+'/api/charging-source',{headers:{cookie:alice}})).json()).configured,true);
 const logout=await post('/api/auth',{action:'logout'},alice);assert.equal(logout.status,200);assert.equal((await fetch(origin+'/api/records',{headers:{cookie:alice}})).status,401);
 assert.equal((await post('/api/auth',{action:'login',email:'alice@example.test',password:'only-a-test-password-2026'})).status,200);
 await stop();await start('https://evrouter.test');
 const proxyHeaders={Origin:'https://evrouter.test','Content-Type':'application/json','X-Forwarded-Host':'evrouter.test','X-Forwarded-Proto':'https'};
 const proxied=await fetch(origin+'/api/auth',{method:'POST',headers:proxyHeaders,body:JSON.stringify({action:'login',email:'alice@example.test',password:'only-a-test-password-2026'})});assert.equal(proxied.status,200,await proxied.clone().text());assert.ok(proxied.headers.get('set-cookie').includes('__Host-evrouter_session='));assert.ok(proxied.headers.get('set-cookie').includes('; Secure'));
 const proxyCookie=proxied.headers.get('set-cookie').split(';')[0];const proxyRecord=await fetch(origin+'/api/records',{method:'POST',headers:{...proxyHeaders,cookie:proxyCookie},body:JSON.stringify({kind:'profile',payload:{...defaultVehicle,name:'Proxy HTTPS profile'}})});assert.equal(proxyRecord.status,200,await proxyRecord.clone().text());
 assert.equal((await fetch(origin+'/api/auth',{method:'POST',headers:{...proxyHeaders,'X-Forwarded-Host':'evil.test'},body:JSON.stringify({action:'logout'})})).status,403);
 console.log('HTTPS reverse proxy: trusted public origin, Secure cookie and rejection of forged forwarded host passed.');
 console.log('Production HTTP: own-account login, spoof rejection, CSRF, isolation, records, station catalogue, encrypted OCM, restart persistence and logout passed.');
}finally{await stop();await rm(data,{recursive:true,force:true});}
