import {readFile} from 'node:fs/promises'
import {runInNewContext} from 'node:vm'
import {test} from 'node:test'
import assert from 'node:assert/strict'

const source=await readFile(new URL('../laravel/public/zec-rate.js',import.meta.url),'utf8')

function createRateClient(fetch){
 const balanceNodes=[{dataset:{zecPhp:'40360.75'},textContent:''},{dataset:{zecPhp:'1000'},textContent:''}]
 const rateNodes=[{textContent:''}]
 const window={
  document:{querySelectorAll(selector){return selector==='[data-zec-php]'?balanceNodes:rateNodes}},
  fetch
 }
 runInNewContext(source,{window,console:{error(){}}})
 return{client:window.fleetZecRate,balanceNodes,rateNodes}
}

test('PHP balances are divided by the live PHP-per-ZEC quote',async()=>{
 let calls=0
 const {client,balanceNodes,rateNodes}=createRateClient(async url=>{
  calls++
  assert.equal(url,'/api/zec-rate')
  return{ok:true,json:async()=>({php_per_zec:40360.75,source:'CoinGecko'})}
 })

 await client.refresh()

 assert.equal(client.format(40360.75),'1.00000 ZEC')
 assert.equal(client.format(1000),(1000/40360.75).toFixed(5)+' ZEC')
 assert.equal(client.format(0),'0.00000 ZEC')
 assert.equal(balanceNodes[0].textContent,'1.00000 ZEC')
 assert.match(rateNodes[0].textContent,/CoinGecko/)
 await client.refresh()
 assert.equal(calls,1)
})

test('unavailable market quotes do not produce a misleading ZEC balance',async()=>{
 const {client,balanceNodes,rateNodes}=createRateClient(async()=>({
  ok:false,json:async()=>({error:'Live ZEC/PHP rate is unavailable.'})
 }))

 await client.refresh()

 assert.equal(client.format(1000),'Unavailable')
 assert.equal(balanceNodes[1].textContent,'Unavailable')
 assert.match(rateNodes[0].textContent,/unavailable/i)
})
