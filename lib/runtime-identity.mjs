// Sites runtime. The standalone build replaces this entire module, not a header flag.
export const standalone=false;
export async function readIdentity(headers){
 const userId=headers.get('oai-authenticated-user-id'),email=headers.get('oai-authenticated-user-email');if(!userId||!email)return null;
 let name=null;try{if(headers.get('oai-authenticated-user-full-name-encoding')==='percent-encoded-utf-8')name=decodeURIComponent(headers.get('oai-authenticated-user-full-name')??'')||null;}catch{}
 return {userId,email,displayName:name??email,fullName:name};
}
export async function authRequest(_request){return new Response(null,{status:404});}
export async function adminRequest(_request){return new Response(null,{status:404});}
