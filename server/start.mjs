import {existsSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
if(existsSync('.env'))process.loadEnvFile('.env');
if(Number(process.versions.node.split('.')[0])<24)throw new Error('Standalone server requires Node.js 24 or newer.');
process.env.EVROUTER_RUNTIME='standalone';
const manifest=JSON.parse(readFileSync('dist/server/evrouter-runtime.json','utf8'));if(manifest.runtime!=='standalone')throw new Error('Run npm run build:server before start:server.');
const {getServerState}=await import('./state.mjs');const state=getServerState();
// Only the explicitly configured public host is accepted from the reverse proxy.
process.env.VINEXT_TRUSTED_HOSTS=new URL(state.origin).host;
const {startProdServer}=await import('vinext/server/prod-server');
const {server}=await startProdServer({port:Number(process.env.PORT??3000),host:process.env.HOST??'0.0.0.0',outDir:resolve('dist')});
console.log('EVrouter standalone ready. Registration code: use node server/admin.mjs invitation.');

server.requestTimeout=30000;
server.headersTimeout=15000;
server.timeout=90000;
let stopping=false;
function shutdown(){if(stopping)return;stopping=true;server.close(()=>{try{state.sqlite.exec('PRAGMA wal_checkpoint(TRUNCATE)');state.sqlite.close();}finally{process.exit(0);}});server.closeIdleConnections();setTimeout(()=>process.exit(1),25000).unref();}
process.on('SIGTERM',shutdown);process.on('SIGINT',shutdown);
