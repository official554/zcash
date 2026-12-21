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
    state={samples:[],lastSampleAt:0,lastRawShares:null,acceptedShares:0,shareRemainder:0}
    states.set(id,state)
   }
   const cycleStart=bot.activated??bot.start*DAY_MS-288e5
   const cycleEnd=cycleStart+term*DAY_MS
   const cpuCapacity=Math.max(0,Math.min(maximum,Math.round(capacity)))
   const stats=liveStats.forWorker(bot,slot,price,term,now)
   const centerOffline=now>=cycleEnd||stats.acceptedShares===null
   const legacyPaid=Number.isInteger(bot.legacyPaid)?bot.legacyPaid:
    Number.isInteger(bot.last)&&Number.isInteger(bot.start)?Math.max(0,bot.last-bot.start):0
   const paid=Math.max(legacyPaid,Number.isInteger(bot.paid)?bot.paid:0)
   const offline=centerOffline||paid>=term
   const load=offline||stats.hashrate<=0?0:Math.min(1,rawAt(bot,slot,price,term,cpuCapacity,now))
   const processing=!offline&&load>0
   if(stats.acceptedShares!==null){
    if(state.lastRawShares===null||stats.acceptedShares<state.lastRawShares){
     const weightedShares=stats.acceptedShares*cpuCapacity/100
     state.acceptedShares=Math.floor(weightedShares)
     state.shareRemainder=weightedShares-state.acceptedShares
    }else{
     state.shareRemainder+=(stats.acceptedShares-state.lastRawShares)*cpuCapacity/100
     const newShares=Math.floor(state.shareRemainder)
     state.acceptedShares+=newShares
     state.shareRemainder-=newShares
    }
    state.lastRawShares=stats.acceptedShares
   }

   const firstSample=now-WINDOW_MS+SAMPLE_MS
   let sampleAt=state.lastSampleAt?state.lastSampleAt+SAMPLE_MS:firstSample
   if(sampleAt<firstSample)sampleAt=firstSample
   for(;sampleAt<=now;sampleAt+=SAMPLE_MS){
    state.samples.push({at:sampleAt,load:rawAt(bot,slot,price,term,cpuCapacity,sampleAt)})
   }
   state.lastSampleAt=state.samples.length?state.samples[state.samples.length-1].at:now
   while(state.samples.length&&state.samples[0].at<now-WINDOW_MS)state.samples.shift()

   const unlockedStreams=Math.min(MAX_STREAMS,Math.ceil(MAX_STREAMS*maximum/100))
   const activeStreams=processing?Math.min(unlockedStreams,Math.ceil(MAX_STREAMS*load)):0
   return{
    id,
    status:offline?'offline':'active',
    processing,
    hashrate:centerOffline?null:Math.round(stats.hashrate*cpuCapacity/100),
    acceptedShares:centerOffline?null:state.acceptedShares,
    utilization:Math.round(load*100),
    selectedCapacity:cpuCapacity,
    activeStreams,
    unlockedStreams,
    maxStreams:unlockedStreams,
    load,
    samples:state.samples,
   }
  }

  return Object.freeze({sample})
 }

 root.fleetWorkerPerformance=Object.freeze({createStore,MAX_STREAMS})
})(globalThis)
