import {readFile} from 'node:fs/promises'
import {runInNewContext} from 'node:vm'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {simulatedRate} from '../source/metrics.mjs'
import {schedule} from '../source/cycle.mjs'

const liveStatsSource=await readFile(new URL('../laravel/public/live-stats.js',import.meta.url),'utf8')
const source=await readFile(new URL('../laravel/public/worker-performance.js',import.meta.url),'utf8')
const context={}
runInNewContext(liveStatsSource,context)
runInNewContext(source,context)
const {createStore}=context.fleetWorkerPerformance
const centerLiveStats=context.fleetLiveStats
const day=864e5
const cycleStart=Date.UTC(2026,0,1,7)
const now=cycleStart+60e3
const shares=new Map([['worker-a',5],['worker-b',9]])
const liveStats={
 baselineHashrate:()=>100,
 forWorker(bot,slot,price,term,at){
  if(at>=cycleStart+term*day)return{hashrate:0,acceptedShares:null}
  return{hashrate:100,acceptedShares:shares.get(bot.unit)}
 }
}
const makeBot=unit=>({
 i:0,
 start:(cycleStart+8*36e5)/day,
 activated:cycleStart,
 paid:0,
 unit,
})

function liveCenterReadings(bot,slot,price,term,at){
 const activated=bot.activated??bot.start*day-288e5
 const end=activated+term*day
 if(at>=end)return{hashrate:null,acceptedShares:null}
 const dayNumber=Math.max(0,Math.floor((at-activated)/day))
 const start=activated+dayNumber*day
 const id=bot.unit||[bot.i,slot,bot.start].join('-')
 const seed=Array.from(id).reduce((value,char)=>Math.imul(value,31)+char.charCodeAt(0),0)
 const cycle=schedule(start,Array.from(id).reduce((value,char)=>Math.imul(value,31)+char.charCodeAt(0),dayNumber),price)
 const second=Math.floor(at/1000)
 const stop=cycle.events.at(-1).time+1800
 const rate=second*1000<cycle.start+3800||second*1000>=stop
  ?0
  :simulatedRate(second,bot.i,seed)
 return{hashrate:rate,acceptedShares:cycle.at(at).count}
}

test('Home worker readings match the Live Mining Center for the same worker and time',()=>{
 const store=createStore(centerLiveStats)
 const bot=makeBot('worker-a')

 for(const at of [cycleStart+5e3,now,cycleStart+day+60e3,cycleStart+60*day]){
  const expected=liveCenterReadings(bot,0,100,60,at)
  const actual=store.sample(bot,0,100,60,50,50,at)
  assert.equal(actual.hashrate,expected.hashrate)
  assert.equal(actual.acceptedShares,expected.acceptedShares)
 }
})

test('worker readings stay independent and match their current source values when switching cards',()=>{
 shares.set('worker-a',5)
 shares.set('worker-b',9)
 const store=createStore(liveStats)
 const first=store.sample(makeBot('worker-a'),0,100,60,50,50,now)
 assert.equal(first.hashrate,100)
 assert.equal(first.acceptedShares,5)
 assert.equal(first.activeStreams,4)
 assert.equal(first.unlockedStreams,4)
 assert.equal(first.samples.length,60)

 const second=store.sample(makeBot('worker-b'),1,100,60,50,50,now)
 assert.equal(second.acceptedShares,9)
 shares.set('worker-a',8)
 const resumed=store.sample(makeBot('worker-a'),0,100,60,50,50,now+1000)
 assert.equal(resumed.acceptedShares,8)
 assert.equal(store.sample(makeBot('worker-b'),1,100,60,50,50,now+2000).acceptedShares,9)
})

test('CPU capacity controls processing visuals without changing Live Mining Center readings',()=>{
 shares.set('worker-a',5)
 const store=createStore(liveStats)
 const first=store.sample(makeBot('worker-a'),0,100,60,100,50,now)
 assert.equal(first.utilization,50)
 assert.equal(first.selectedCapacity,50)
 assert.equal(first.hashrate,100)
 assert.equal(first.acceptedShares,5)

 shares.set('worker-a',20)
 const idle=store.sample(makeBot('worker-a'),0,100,60,0,50,now+1000)
 assert.equal(idle.status,'active')
 assert.equal(idle.processing,false)
 assert.equal(idle.utilization,0)
 assert.equal(idle.selectedCapacity,0)
 assert.equal(idle.hashrate,100)
 assert.equal(idle.activeStreams,0)
 assert.equal(idle.acceptedShares,20)

 const premium=store.sample(makeBot('worker-a'),0,100,60,100,100,now+2000)
 assert.equal(premium.utilization,100)
 assert.equal(premium.selectedCapacity,100)
 assert.equal(premium.activeStreams,8)
 assert.equal(premium.unlockedStreams,8)
 assert.equal(premium.hashrate,100)
 assert.equal(premium.acceptedShares,20)
})

test('workload responds to current hashrate while selected capacity remains separate',()=>{
 const store=createStore({
  baselineHashrate:()=>100,
  forWorker:()=>({hashrate:50,acceptedShares:3})
 })
 const fullCapacity=store.sample(makeBot('worker-a'),0,100,60,100,100,now)
 assert.equal(fullCapacity.selectedCapacity,100)
 assert.equal(fullCapacity.utilization,50)
 assert.equal(fullCapacity.activeStreams,4)

 const halfCapacity=store.sample(makeBot('worker-a'),0,100,60,50,100,now+1000)
 assert.equal(halfCapacity.selectedCapacity,50)
 assert.equal(halfCapacity.utilization,25)
 assert.equal(halfCapacity.activeStreams,2)
})

test('expired workers show the same unavailable readings as the Live Mining Center',()=>{
 const store=createStore(liveStats)
 const expired=store.sample(makeBot('worker-a'),0,100,60,50,50,cycleStart+day*60)
 assert.equal(expired.status,'offline')
 assert.equal(expired.hashrate,null)
 assert.equal(expired.acceptedShares,null)
})
