import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,readFileSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
const run=(directory,extra={})=>execFileSync(process.execPath,['--input-type=module','-e',"import {getServerState} from './server/state.mjs';const s=getServerState();console.log(JSON.stringify({origin:s.origin,users:s.sqlite.prepare('SELECT COUNT(*) n FROM server_users').get().n}));s.sqlite.close();"],{env:{...process.env,APP_URL:'http://127.0.0.1:5182',DATA_DIR:directory,...extra},stdio:['ignore','pipe','pipe']}).toString();
test('Standalone bootstrap persists private secrets and refuses accidental key replacement',()=>{const directory=mkdtempSync(join(tmpdir(),'evrouter-state-'));try{assert.equal(JSON.parse(run(directory)).users,0);const key=readFileSync(join(directory,'encryption.key'),'utf8');assert.equal(Buffer.from(key.trim(),'base64').length,32);assert.equal(statSync(join(directory,'encryption.key')).mode&0o777,0o600);run(directory);assert.equal(readFileSync(join(directory,'encryption.key'),'utf8'),key);assert.throws(()=>run(directory,{RENAULT_TOKEN_KEY:Buffer.alloc(32,2).toString('base64')}));}finally{rmSync(directory,{recursive:true,force:true});}});
test('Standalone requires an explicit origin and refuses non-loopback plain HTTP',()=>{const directory=mkdtempSync(join(tmpdir(),'evrouter-origin-'));try{for(const APP_URL of ['', 'http://nas.example.test','https://server.example.test/path','https://user:password@server.example.test'])assert.throws(()=>run(directory,{APP_URL}));}finally{rmSync(directory,{recursive:true,force:true});}});
