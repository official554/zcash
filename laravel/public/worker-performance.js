;(function(root){
 const DAY_MS=864e5,SAMPLE_MS=1000,WINDOW_MS=60e3,MAX_STREAMS=8

 function createStore(liveStats){
  const states=new Map()

  function key(bot,slot){
   return String(bot.unit||[bot.i,slot,bot.start].join('-'))
  }

  function rawAt(bot,slot,price,term,capacity,at){
   const cycleStart=bot.activated??bot.start*DAY_MS-288e5
   const cycleEnd=cycleStart+term*DAY_MS
   if(at>=cycleEnd)return 0
   const stats=liveStats.forWorker(bot,slot,price,term,at)
   if(capacity<=0||stats.hashrate<=0)return 0
   const nominal=liveStats.baselineHashrate(bot.i)
   return nominal>0?Math.max(0,Math.min(1,stats.hashrate/nominal*capacity/100)):0
  }

  function sample(bot,slot,price,term,capacity,maximum,now){
   const id=key(bot,slot)
   let state=states.get(id)
   if(!state){
    state={acceptedShares:0,lastRawShares:null,cycle:-1,skipNextDelta:false,samples:[],lastSampleAt:0}
    states.set(id,state)
   }
   const cycleStart=bot.activated??bot.start*DAY_MS-288e5
   const cycleEnd=cycleStart+term*DAY_MS
   const offline=now>=cycleEnd||Number(bot.paid??Math.max(0,Number(bot.last)-Number(bot.start)))>=term
   const cpuCapacity=Math.max(0,Math.min(maximum,Math.round(capacity)))
   const stats=liveStats.forWorker(bot,slot,price,term,now)
   const processing=!offline&&cpuCapacity>0
   const cycle=Math.max(0,Math.floor((now-cycleStart)/DAY_MS))
   const shares=Number.isSafeInteger(stats.acceptedShares)?stats.acceptedShares:null

   if(shares!==null){
    if(state.cycle!==cycle||state.lastRawShares===null){
     if(processing&&!state.skipNextDelta)state.acceptedShares+=shares
     state.cycle=cycle
    }else if(processing&&!state.skipNextDelta){
     state.acceptedShares+=Math.max(0,shares-state.lastRawShares)
    }
    state.lastRawShares=shares
   }else{
    state.lastRawShares=null
   }
   state.skipNextDelta=false

   const firstSample=now-WINDOW_MS+SAMPLE_MS
   let sampleAt=state.lastSampleAt?state.lastSampleAt+SAMPLE_MS:firstSample
   if(sampleAt<firstSample)sampleAt=firstSample
   for(;sampleAt<=now;sampleAt+=SAMPLE_MS){
    state.samples.push({at:sampleAt,load:rawAt(bot,slot,price,term,cpuCapacity,sampleAt)})
   }
   state.lastSampleAt=state.samples.length?state.samples[state.samples.length-1].at:now
   while(state.samples.length&&state.samples[0].at<now-WINDOW_MS)state.samples.shift()

   const unlockedStreams=Math.min(MAX_STREAMS,Math.ceil(MAX_STREAMS*maximum/100))
   const activeStreams=processing?Math.min(unlockedStreams,Math.ceil(MAX_STREAMS*cpuCapacity/100)):0
   return{
    id,
    status:offline?'offline':cpuCapacity===0?'idle':'active',
    processing,
    hashrate:processing?Math.round(stats.hashrate*cpuCapacity/100):0,
    acceptedShares:state.acceptedShares,
    utilization:processing?cpuCapacity:0,
    activeStreams,
    unlockedStreams,
    maxStreams:unlockedStreams,
    load:processing?Math.min(1,rawAt(bot,slot,price,term,cpuCapacity,now)):0,
    samples:state.samples,
   }
  }

  function resetBaselines(){
   for(const state of states.values())state.skipNextDelta=true
  }

  return Object.freeze({sample,resetBaselines})
 }

 root.fleetWorkerPerformance=Object.freeze({createStore,MAX_STREAMS})
})(globalThis)
