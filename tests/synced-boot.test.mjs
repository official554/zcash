import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import vm from 'node:vm'

const script=readFileSync(new URL('../laravel/public/synced.js',import.meta.url),'utf8')
const accountScript=readFileSync(new URL('../laravel/public/account.js',import.meta.url),'utf8')
const appScripts=[
 readFileSync(new URL('../public/app.js',import.meta.url),'utf8'),
 readFileSync(new URL('../laravel/public/app.js',import.meta.url),'utf8')
]

test('synced dashboard script initializes before the app creates its modal',()=>{
 const context=vm.createContext({})
 assert.doesNotThrow(()=>vm.runInContext(script,context))
 assert.equal(vm.runInContext('typeof synced',context),'object')
})

test('sync failures offer retry instead of returning to the simulator',()=>{
 assert.match(script,/<a href="\/\?sync=1">Try again<\/a>/)
 assert.doesNotMatch(script,/Return to simulator/)
})

test('both app bundles avoid an undefined topup variable during navigation',()=>{
 for(const appScript of appScripts)assert.doesNotMatch(appScript,/\bif\s*\(\s*topup\s*\)/)
})

test('synced top-up views define the credit header helper they use',()=>{
 assert.match(script,/function creditHeader\(title,action\)/)
 assert.match(script,/creditHeader\('Top up'/)
 assert.match(script,/creditHeader\('Top-up history'/)
})

test('approved top-ups show a brief loading state and success message',()=>{
 assert.match(script,/function showApprovedTopup\(request\)/)
 assert.match(script,/topup-approval-loading/)
 assert.match(script,/Top-up approved/)
 assert.match(script,/},1000\)/)
 assert.match(script,/},2000\)/)
})

test('unauthenticated app visits redirect into Laravel account flow',()=>{
 const redirects=[]
 const context=vm.createContext({
  location:{replace:path=>redirects.push(path)},
  synced:{shouldStart:()=>false}
 })
 vm.runInContext(accountScript,context)
 vm.runInContext('account.start()',context)
 assert.deepEqual(redirects,['/sync'])
})

test('Laravel-authenticated visits enter the synced fleet',()=>{
 let connected=0
 const context=vm.createContext({
  location:{replace:()=>assert.fail('authenticated visitor was redirected')},
  synced:{shouldStart:()=>true,connect:()=>connected++}
 })
 vm.runInContext(accountScript,context)
 vm.runInContext('account.start()',context)
 assert.equal(connected,1)
})
