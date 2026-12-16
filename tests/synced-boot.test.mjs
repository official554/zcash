import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import vm from 'node:vm'

const script=readFileSync(new URL('../laravel/public/synced.js',import.meta.url),'utf8')

test('synced dashboard script initializes before the app creates its modal',()=>{
 const context=vm.createContext({})
 assert.doesNotThrow(()=>vm.runInContext(script,context))
 assert.equal(vm.runInContext('typeof synced',context),'object')
})
