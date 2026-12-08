export async function jsonFetch(url:string,init:RequestInit={},timeout=15000):Promise<any>{
 const r=await fetch(url,{...init,signal:AbortSignal.timeout(timeout),headers:{'User-Agent':'EVrouter/1.0 (+https://evrouter-cesty-7dec26.ok2clj.chatgpt.site)',...init.headers}});
 if(!r.ok){
  let reason='';try{const body:any=await r.json();if(typeof body.reason==='string')reason=body.reason.slice(0,200);}catch{}
  const source=new URL(url);const message=`${source.hostname}${source.pathname}: HTTP ${r.status}${reason?' – '+reason:''}`;
  console.warn('[EVrouter upstream]',message);throw new Error(message);
 }
 return r.json();
}
