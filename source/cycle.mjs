export function schedule(start,seed,capital){
 const day=86400000,end=start+day
 const target=capital*25,span=Math.max(1,end-start)
 let n=seed>>>0
 function rand(){n=(Math.imul(1664525,n)+1013904223)>>>0;return n/4294967296}
 const events=[],limit=start+Math.floor(span*.98)
 let time=start+Math.min(8500,Math.floor(span*.3)),weight=0
 while(time<=limit){
 events.push({time,weight:weight+=.25+rand()*1.5})
 time+=Math.floor(12000+rand()*38000)
 }
 for(const event of events)event.sum=event===events.at(-1)?target:Math.min(target-1,Math.round(event.weight/weight*target))
 return {events,target,end,start,at(now){
 let l=0,r=events.length
 while(l<r){let m=(l+r)>>1;if(events[m].time<=now)l=m+1;else r=m}
 const prev=events[l-1],next=events[l],delta=prev?now-prev.time:Infinity
 const status=!next&&delta>=1800?'Target Completed':delta<1800?'Reward Received':now-start<1600?'Initializing':now-start<3800?'Connecting':next.time-now<3200?'Processing':l%19===11&&delta<7500?'Maintenance':'Mining'
 return {count:l,sum:prev?.sum||0,status}
 }}
}
