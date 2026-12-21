;(function(root){
 const DAY_MS=864e5
 const RATES=[48,110,255,490,860,1400,2300,4150]
 const previewCache=new Map()

 function seedFor(text,initial=0){
  return Array.from(text).reduce((value,char)=>Math.imul(value,31)+char.charCodeAt(0),initial)
 }

 function hashrate(second,workerIndex,seed){
  let noise=Math.imul(second+seed,73244475)
  noise=Math.imul(noise^(noise>>>16),73244475)
  return Math.round(RATES[workerIndex]*(.85+.1*Math.sin(second*.62)+.18*((noise>>>0)/4294967296)))
 }

 function dayPreview(start,seed,baseTarget){
  const end=start+DAY_MS
  const target=baseTarget*25
  const duration=Math.max(1,end-start)
  let state=seed>>>0
  const random=()=>{
   state=Math.imul(1664525,state)+1013904223>>>0
   return state/4294967296
  }
  const events=[]
  const finalEventLimit=start+Math.floor(duration*.98)
  let time=start+Math.min(8500,Math.floor(duration*.3))
  let weight=0
  for(;time<=finalEventLimit;){
   events.push({time,weight:weight+=.25+random()*1.5})
   time+=Math.floor(12e3+random()*38e3)
  }
  for(const event of events){
   event.sum=event===events.at(-1)?target:Math.min(target-1,Math.round(event.weight/weight*target))
  }
  return{
   events,target,end,start,
   at(time){
    let low=0,high=events.length
    while(low<high){
     const middle=low+high>>1
     if(events[middle].time<=time)low=middle+1
     else high=middle
    }
    const previous=events[low-1],next=events[low]
    const since=previous?time-previous.time:Infinity
    const status=!next&&since>=1800?'Target Completed':
     since<1800?'Reward Received':
     time-start<1600?'Initializing':
     time-start<3800?'Connecting':
     next.time-time<3200?'Processing':
     low%19===11&&since<7500?'Maintenance':'Mining'
    return{count:low,sum:previous?.sum||0,status}
   }
  }
 }

 function cachedDayPreview(start,seed,baseTarget){
  const key=`${start}:${seed>>>0}:${baseTarget}`
  let preview=previewCache.get(key)
  if(!preview){
   preview=dayPreview(start,seed,baseTarget)
   if(previewCache.size>=64)previewCache.delete(previewCache.keys().next().value)
   previewCache.set(key,preview)
  }
  return preview
 }

 function forWorker(bot,slot,price,term,now=Date.now()){
  const cycleStart=bot.activated??bot.start*DAY_MS-288e5
  const cycleEnd=cycleStart+term*DAY_MS
  if(now>=cycleEnd)return{hashrate:0,acceptedShares:null}

  const dayIndex=Math.max(0,Math.floor((now-cycleStart)/DAY_MS))
  const start=cycleStart+dayIndex*DAY_MS
  const workerId=bot.unit||[bot.i,slot,bot.start].join('-')
  const workerSeed=seedFor(workerId)
  const preview=cachedDayPreview(start,seedFor(workerId,dayIndex),price)
  const sampleTime=Math.floor(now/1000)*1000
  const lastEvent=preview.events.at(-1)
  const currentRate=sampleTime<start+3800||!lastEvent||sampleTime>=lastEvent.time+1800
   ?0
   :hashrate(Math.floor(now/1000),bot.i,workerSeed)

  return{hashrate:currentRate,acceptedShares:preview.at(now).count}
 }

 root.fleetLiveStats=Object.freeze({
  hashrate,
  dayPreview,
  forWorker,
  baselineHashrate(workerIndex){return RATES[workerIndex]||0}
 })
})(globalThis)
