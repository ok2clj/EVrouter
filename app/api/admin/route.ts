import {adminRequest} from '../../../lib/runtime-identity.mjs';
export const dynamic='force-dynamic';
export async function GET(request:Request){return adminRequest(request);}
export async function POST(request:Request){return adminRequest(request);}
