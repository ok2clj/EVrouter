#!/usr/bin/env bash
# Disposable Docker integration test. The named test container and volume belong to this script.
set -euo pipefail
docker run -d --name evrouter-ci --init --read-only --tmpfs /tmp:rw,size=64m,mode=1777 --cap-drop=ALL --security-opt no-new-privileges --memory=1g -p 127.0.0.1:5183:3000 -e APP_URL=http://127.0.0.1:5183 evrouter:ci >/dev/null
trap 'docker rm -fv evrouter-ci >/dev/null 2>&1 || true' EXIT
for attempt in $(seq 1 60); do
  if curl --silent --fail http://127.0.0.1:5183/api/health >/dev/null; then break; fi
  sleep 1
done
curl --silent --fail http://127.0.0.1:5183/api/health >/dev/null
EVROUTER_TEST_INVITATION=$(docker exec evrouter-ci node server/admin.mjs invitation)
export EVROUTER_TEST_INVITATION
node --input-type=module <<'JS'
import assert from 'node:assert/strict';
const origin='http://127.0.0.1:5183';
const login=await fetch(origin+'/api/auth',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({action:'register',email:'docker@example.test',name:'Docker test',password:'only-a-test-password-for-ci',registrationCode:process.env.EVROUTER_TEST_INVITATION})});
assert.equal(login.status,200,await login.clone().text());
const cookie=login.headers.get('set-cookie').split(';')[0];
assert.deepEqual(await (await fetch(origin+'/api/records',{headers:{cookie}})).json(),[]);
assert.ok((await (await fetch(origin+'/api/stations',{headers:{cookie}})).json()).stations.length>2000);
console.log('Docker registration, authenticated records and station data passed.');
JS
docker exec evrouter-ci node server/admin.mjs grant-admin docker@example.test
docker exec evrouter-ci node --input-type=module -e 'import {saveSharedCharging} from "./server/shared-charging.mjs";await saveSharedCharging("only-a-docker-shared-test-key");console.log("Encrypted test-only shared key saved.");'
docker restart evrouter-ci >/dev/null
for attempt in $(seq 1 30); do
  if curl --silent --fail http://127.0.0.1:5183/api/health >/dev/null; then break; fi
  sleep 1
done
curl --silent --fail http://127.0.0.1:5183/api/health >/dev/null
node --input-type=module <<'JS'
import assert from 'node:assert/strict';
const origin='http://127.0.0.1:5183';
const r=await fetch(origin+'/api/auth',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({action:'login',email:'docker@example.test',password:'only-a-test-password-for-ci'})});
assert.equal(r.status,200,await r.text());
const cookie=r.headers.get('set-cookie').split(';')[0];
const admin=await fetch(origin+'/api/admin',{headers:{cookie}});assert.equal(admin.status,200);const metadata=await admin.json();assert.ok(metadata.mpo.count>2000);assert.equal(metadata.ocm.configured,true);
const charging=await (await fetch(origin+'/api/charging-source',{headers:{cookie}})).json();assert.deepEqual(charging,{configured:true,sharedConfigured:true,personalConfigured:false});
console.log('Docker restart persistence, administrator role, shared OCM and catalogue metadata passed.');
JS
