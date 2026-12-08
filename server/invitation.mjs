import {readFileSync,writeFileSync,renameSync,unlinkSync} from 'node:fs';
import {join} from 'node:path';
import {randomBytes} from 'node:crypto';
export const normalizeInvitation=value=>typeof value==='string'?value.trim():'';
export const readInvitation=directory=>normalizeInvitation(readFileSync(join(directory,'registration.code'),'utf8'));
export function rotateInvitation(directory,configuredCode){
 if(configuredCode)throw new Error('REGISTRATION_CODE is configured in the environment. Remove that override and restart before rotating the stored invitation.');
 const value=randomBytes(32).toString('base64'),temporary=join(directory,'.registration-'+randomBytes(8).toString('hex')+'.tmp');
 try{writeFileSync(temporary,value+'\n',{mode:0o600,flag:'wx'});renameSync(temporary,join(directory,'registration.code'));}finally{try{unlinkSync(temporary);}catch(e){if(e.code!=='ENOENT')throw e;}}
 return value;
}
