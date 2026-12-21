import {readFile} from 'node:fs/promises'
import {runInNewContext} from 'node:vm'
import {test} from 'node:test'
import assert from 'node:assert/strict'

const source=await readFile(new URL('../laravel/public/live-stats.js',import.meta.url),'utf8')
const context={}
runInNewContext(source,context)
const {forWorker,baselineHashrate}=context.fleetLiveStats
const day=864e5
const cycleStart=Date.UTC(2026,0,1,7)
const bot={i:2,start:(cycleStart+8*3600e3)/day,unit:'worker-a'}

test('worker preview matches the live rate and accepted-share timeline',()=>{
 assert.equal(baselineHashrate(2),255)
 assert.deepEqual(
  {...forWorker(bot,0,800,60,cycleStart+60*60e3)},
  {hashrate:224,acceptedShares:114}
 )
 assert.deepEqual(
  {...forWorker(bot,0,800,60,cycleStart+60*day)},
  {hashrate:0,acceptedShares:null}
 )
})

test('accepted shares reset at the daily cycle boundary and remain deterministic',()=>{
 const firstDay=forWorker(bot,0,800,60,cycleStart+60*60e3)
 const nextDayTime=cycleStart+day+60*60e3
 const nextDay=forWorker(bot,0,800,60,nextDayTime)
 assert.equal(forWorker(bot,0,800,60,nextDayTime).acceptedShares,nextDay.acceptedShares)
 assert.equal(forWorker(bot,0,800,60,cycleStart+day).acceptedShares,0)
 assert.notEqual(firstDay.acceptedShares,nextDay.acceptedShares)
})
