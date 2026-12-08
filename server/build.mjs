import {spawnSync} from 'node:child_process';
const result=spawnSync(process.execPath,['node_modules/vinext/dist/cli.js','build'],{stdio:'inherit',env:{...process.env,EVROUTER_RUNTIME:'standalone'}});
process.exit(result.status??1);
