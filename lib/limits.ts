// Best-effort per-worker throttling for the pilot; use a distributed limiter before public scale.
const lastRequest=new Map<string,number>();
export function allowPlan(user:string){const now=Date.now(),last=lastRequest.get(user)??0;if(now-last<30000)return false;if(lastRequest.size>1000)for(const [key,time] of lastRequest)if(now-time>30000)lastRequest.delete(key);lastRequest.set(user,now);return true;}
