import {authRequest} from '../../../lib/runtime-identity.mjs';
export const dynamic='force-dynamic';
export async function POST(request:Request){return authRequest(request);}
