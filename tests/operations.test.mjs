import {test} from 'node:test'
import assert from 'node:assert/strict'
import {schedule} from '../source/cycle.mjs'
const start=Date.parse('2026-12-15T07:11:00Z')
test('zero start, irregular, deterministic on reopening and capped standby for all levels',()=>{
for(const cost of [300,800,1500,3000,5000,8000,12000,20000]){
 const a=schedule(start,52,cost)
 assert.equal(a.at(start).sum,0)
 assert.equal(a.end,start+86400000)
 assert.equal(a.at(start+2000).status,'Connecting')
 assert.deepEqual(a.at(start+3340000),schedule(start,52,cost).at(start+3340000))
 assert.notDeepEqual(a.events[2],schedule(start,55,cost).events[2])
 assert.equal(a.at(a.end-1).sum,cost*25)
 assert.equal(a.at(a.end-1).status,'Target Completed')
 let prev=0
 for(const e of a.events){assert(e.sum>=prev&&e.sum<=a.target);prev=e.sum}
 assert.equal(schedule(a.end,53,cost).at(a.end).sum,0)
}})
test('activation near midnight still gets a full 24-hour cycle',()=>{
 const activated=start+86390000
 const a=schedule(activated,19,300)
 assert.equal(a.end,activated+86400000)
 assert.equal(a.at(activated).sum,0)
 assert.equal(a.at(a.end-1).sum,7500)
})
