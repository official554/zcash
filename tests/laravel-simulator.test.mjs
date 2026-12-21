import {readFile} from 'node:fs/promises'
import {runInNewContext} from 'node:vm'
import {test} from 'node:test'
import assert from 'node:assert/strict'

const source=await readFile(new URL('../laravel/public/simulator.js',import.meta.url),'utf8')
const simulatorModule={exports:{}}
runInNewContext(source,{module:simulatorModule})
const simulator=simulatorModule.exports

test('server-provided bot interest rates drive synced daily and settlement totals',()=>{
 const activation=Date.parse('2026-12-15T09:00:00Z')
 const pilot={fleet:[],log:[],balance:300}

 assert(simulator.activate(pilot,0,activation))
 pilot.fleet[0].dailyRate=6
 assert.equal(simulator.outputRate(pilot.fleet[0]),6)
 assert.equal(simulator.daily(pilot,activation).next,6)
 assert.equal(simulator.settle(pilot,activation+86_400_000),6)
 assert.equal(pilot.log[0][1],6)
})
