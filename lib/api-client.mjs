// HTTP errors can have an empty or HTML body (expired login, reverse proxy, etc.).
// Never let response.json() hide the real status behind a JSON syntax error.
export async function fetchJSON(url,options={},fetcher=globalThis.fetch){
 const response=await fetcher(url,options);
 if(response.status===401)throw new Error('Pro tuto akci se přihlaste.');
 const text=await response.text();let data=null,valid=false;
 if(text.trim())try{data=JSON.parse(text);valid=true;}catch{}
 if(!response.ok)throw new Error(typeof data?.error==='string'?data.error:`Požadavek se nepodařil (HTTP ${response.status}). Zkuste to znovu.`);
 if(response.status===204)return null;
 if(!valid)throw new Error('Server vrátil neplatnou odpověď. Obnovte stránku a zkuste to znovu.');
 return data;
}
