import {getServerState} from './state.mjs';
import {sessionUser,handleAuth} from './auth.mjs';
export const standalone=true;
export async function readIdentity(headers){return sessionUser(getServerState(),headers.get('cookie'));}
export async function authRequest(request){return handleAuth(getServerState(),request);}
export {adminRequest} from './admin-api.mjs';
