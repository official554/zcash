import {test} from 'node:test'
import assert from 'node:assert/strict'
import {packetValid,simulatedRate} from '../source/metrics.mjs'
test('worker binding, freshness, required readings and valid zero',()=>{
 const now=Date.now()
 const p={unit:'a',level:1,revision:1,sol_s:0,accepted_shares:0,events:[],synced_at:new Date(now).toISOString()}
 const valid=change=>packetValid({...p,...change},'a',1,now)
 assert(valid({}))
 for(const change of [{unit:'b'},{level:2},{sol_s:null},{sol_s:-1},{accepted_shares:.5},{accepted_shares:null},{synced_at:'invalid'},{synced_at:new Date(now-91000).toISOString()}])assert(!valid(change))
})
test('simulation has variable reproducible samples',()=>{
 const series=()=>Array.from({length:60},(_,i)=>simulatedRate(1781120000+i,0,42))
 assert.deepEqual(series(),series())
 assert(new Set(series()).size>10)
})
