import {readFile} from 'node:fs/promises'
import {runInNewContext} from 'node:vm'
import {test} from 'node:test'
import assert from 'node:assert/strict'

const source=await readFile(new URL('../laravel/public/worker-performance.js',import.meta.url),'utf8')
const context={}
runInNewContext(source,context)
const {createStore}=context.fleetWorkerPerformance
const day=864e5
const cycleStart=Date.UTC(2026,0,1,7)
const now=cycleStart+60e3
const shares=new Map([['worker-a',5],['worker-b',9]])
const liveStats={
 baselineHashrate:()=>100,
 forWorker(bot){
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

test('worker state and accumulated shares stay independent while switching cards',()=>{
 shares.set('worker-a',5)
 shares.set('worker-b',9)
 const store=createStore(liveStats)
 const first=store.sample(makeBot('worker-a'),0,100,60,50,50,now)
 assert.equal(first.hashrate,50)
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

test('idle capacity stops simulated work and does not add idle-time shares',()=>{
 shares.set('worker-a',5)
 const store=createStore(liveStats)
 store.sample(makeBot('worker-a'),0,100,60,50,50,now)
 shares.set('worker-a',20)
 const idle=store.sample(makeBot('worker-a'),0,100,60,0,50,now+1000)
 assert.equal(idle.status,'active')
 assert.equal(idle.hashrate,0)
 assert.equal(idle.activeStreams,0)
 assert.equal(idle.acceptedShares,5)

 shares.set('worker-a',22)
 const resumed=store.sample(makeBot('worker-a'),0,100,60,50,50,now+2000)
 assert.equal(resumed.acceptedShares,7)
})

test('premium capacity unlocks all assigned streams without auto-selecting capacity',()=>{
 shares.set('worker-a',5)
 const store=createStore(liveStats)
 const standard=store.sample(makeBot('worker-a'),0,100,60,50,50,now)
 assert.equal(standard.utilization,50)
 assert.equal(standard.activeStreams,4)
 assert.equal(standard.maxStreams,4)
 const unlocked=store.sample(makeBot('worker-a'),0,100,60,50,100,now+1000)
 assert.equal(unlocked.utilization,50)
 assert.equal(unlocked.activeStreams,4)
 assert.equal(unlocked.unlockedStreams,8)
 const premium=store.sample(makeBot('worker-a'),0,100,60,100,100,now+2000)
 assert.equal(premium.utilization,100)
 assert.equal(premium.activeStreams,8)
 assert.equal(premium.unlockedStreams,8)
})

test('capacity changes reset the share baseline without clearing accumulated shares',()=>{
 shares.set('worker-a',5)
 const store=createStore(liveStats)
 store.sample(makeBot('worker-a'),0,100,60,50,50,now)
 shares.set('worker-a',12)
 store.resetBaselines()
 assert.equal(store.sample(makeBot('worker-a'),0,100,60,50,50,now+1000).acceptedShares,5)
 shares.set('worker-a',14)
 assert.equal(store.sample(makeBot('worker-a'),0,100,60,50,50,now+2000).acceptedShares,7)
})

test('expired workers stop processing but retain their displayed share total',()=>{
 shares.set('worker-a',5)
 const store=createStore(liveStats)
 store.sample(makeBot('worker-a'),0,100,60,50,50,now)
 const expiredBot={...makeBot('worker-a'),paid:60}
 const expired=store.sample(expiredBot,0,100,60,50,50,now+day*60)
 assert.equal(expired.status,'offline')
 assert.equal(expired.hashrate,0)
 assert.equal(expired.acceptedShares,5)
})
