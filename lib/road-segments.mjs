// OSRM annotations are modelled travel times, not measured speed or live traffic.
export function roadSegments(route){
 const result=[];for(const leg of route.legs??[]){const a=leg.annotation;if(!a||!Array.isArray(a.distance)||!Array.isArray(a.duration)||a.distance.length!==a.duration.length)return [];
 for(let i=0;i<a.distance.length;i++){const d=a.distance[i],t=a.duration[i];if(!Number.isFinite(d)||!Number.isFinite(t)||d<0||t<0||(d>0&&t===0))return [];if(d>0)result.push({distance:d/1000,duration:t});}}
 return result;
}
export function aeroForInterval(segments,start,end,wind,fallback,reference=90,motorcycle=false){
 const factor=speed=>Math.max(motorcycle?.4:.65,Math.min(motorcycle?4:1.7,1+(motorcycle?.55:.35)*((Math.max(0,speed+wind))**2/reference**2-1)));
 let position=0,sum=0,covered=0;for(const s of segments){const next=position+s.distance,overlap=Math.max(0,Math.min(end,next)-Math.max(start,position));if(overlap>0){sum+=overlap*factor(s.distance/s.duration*3600);covered+=overlap;}position=next;if(position>=end)break;}
 return covered>0?sum/covered:factor(fallback);
}
export function scaleSegments(segments,distance){if(!Array.isArray(segments)||!segments.length||segments.some(s=>!(s.distance>0)||!(s.duration>0)||!Number.isFinite(s.distance)||!Number.isFinite(s.duration)))return [];const sum=segments.reduce((n,s)=>n+s.distance,0);if(Math.abs(sum-distance)>Math.max(.1,distance*.05))return [];return segments.map(s=>({...s,distance:s.distance*distance/sum}));}
export function secondsForInterval(segments,start,end,distance,duration){
 if(!segments.length)return duration*(end-start)/distance;
 const sum=segments.reduce((n,s)=>n+s.duration,0);let position=0,seconds=0;
 for(const s of segments){const next=position+s.distance,overlap=Math.max(0,Math.min(end,next)-Math.max(start,position));seconds+=s.duration*overlap/s.distance;position=next;if(position>=end)break;}
 return seconds*duration/sum;
}
