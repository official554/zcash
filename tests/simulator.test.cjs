const test=require('node:test')
const assert=require('node:assert/strict')
const sim=require('../public/simulator.js')
const pilot=(balance=0)=>({fleet:[],log:[],balance})
const dayMs=86400000,offset=8*3600000,atDay=(day,ms=0)=>day*dayMs-offset+ms
test('the activation shortcut covers the exact deficit or the minimum',()=>{
 assert.equal(sim.suggestedTopUp(1,300.12),'499.88')
 assert.equal(sim.suggestedTopUp(0,56),'300')
 assert.equal(sim.suggestedTopUp(7,0),'20000')
 assert.equal(sim.suggestedTopUp(-1,22),'')
})
test('Manila calendar changes only at midnight',()=>{
 const t=Date.parse('2026-12-15T16:00:00Z')
 assert.equal(sim.day(t),sim.day(t-1)+1)
})
test('demo range, amount precision, method and strictly text-only QR',()=>{
 const p=pilot()
 for(const n of ['','0','-5','300.001','1e3','300a','299.99','50000.01',50001,'NaN','Infinity']){
  assert.equal(sim.topUp(p,n,'InstaPay',4),false)
  assert.throws(()=>sim.qrText(n))
 }
 assert.equal(sim.topUp(p,300,'unknown',4),false)
 assert.equal(p.balance,0)
 for(const value of ['300.00','800.25','50000']){
  assert(sim.topUp(p,value,'InstaPay',4))
  assert.equal(sim.qrText(value),'ZCASH SIMULATOR\n'+Number(value).toFixed(2)+' virtual credits\nDEMO ONLY - NO PAYMENT')
 }
 assert.equal(p.balance,51100.25)
 assert.equal(p.log.length,3)
 assert.equal(sim.earnings(p,4),0)
 assert.equal(sim.settle(p,50),0)
})
test('top-ups are not earnings, including old logs and mixed payment labels',()=>{
 const p=pilot()
 const now=Date.parse('2026-12-15T16:00:00Z'),today=sim.day(now)
 for(const method of sim.methods)sim.topUp(p,300,method,today)
 sim.add(p,'Top-up',300,today)
 sim.add(p,'Welcome credit',50,today)
 sim.add(p,'Referral commission',90,today)
 sim.add(p,'Check-in reward',6,today)
 sim.add(p,'Sprout output',75,today)
 assert.equal(sim.earnings(p,today),171)
 assert.equal(sim.earnings(p,today,'Pixel'),75)
 assert.equal(sim.daily(p,now).posted,75)
 assert.equal(sim.daily(p,now).next,0)
})
test('each bot credits at 24-hour intervals from its activation and stops after 60 credits',()=>{
 const costs=[300,800,1500,3000,5000,8000,12000,20000],rates=[75,216,435,930,1650,2800,4400,8000]
 const activation=Date.parse('2026-12-15T09:23:41.123Z'),today=sim.day(activation)
 for(const [i,price] of costs.entries()){
  let p=pilot(0.25)
  assert.equal(sim.activate(p,i,activation),false)
  assert(sim.topUp(p,price,'Maya',today))
  assert(sim.activate(p,i,activation))
  assert.equal(p.balance,0.25)
  assert.deepEqual(sim.daily(p,activation),{active:1,next:rates[i],posted:0,nextAt:activation+dayMs})
  assert.equal(sim.settle(p,activation+dayMs-1),0)
  assert.equal(sim.settle(p,activation+dayMs),rates[i])
  p=JSON.parse(JSON.stringify(p))
  assert.equal(sim.settle(p,activation+dayMs),0)
  assert.equal(sim.settle(p,activation+8*dayMs),rates[i]*7)
  assert.equal(p.balance,0.25+rates[i]*8)
  assert.equal(sim.settle(p,activation+60*dayMs),rates[i]*52)
  assert.equal(sim.settle(p,activation+70*dayMs),0)
  assert.equal(p.balance,0.25+rates[i]*60)
  assert.equal(p.fleet[0].last,today+60)
  assert.equal(p.fleet[0].paid,60)
  assert.equal(p.log.length,62)
  assert.deepEqual(sim.daily(p,activation+60*dayMs),{active:0,next:0,posted:rates[i],nextAt:null})
  assert.deepEqual(p.log.slice(0,60).map(r=>r[2]),Array.from({length:60},(_,i)=>today+60-i))
 }
})
test('bots activated at different times keep independent credit timers',()=>{
 const activation=Date.parse('2026-12-15T09:00:00Z'),p=pilot(2000)
 assert(sim.activate(p,1,activation))
 assert(sim.activate(p,0,activation+12*3600000))
 assert.equal(sim.settle(p,activation+dayMs),216)
 assert.deepEqual(sim.daily(p,activation+dayMs),{
  active:2,next:75,posted:216,nextAt:activation+36*3600000
 })
 assert.equal(sim.settle(p,activation+36*3600000),75)
 assert.deepEqual(sim.daily(p,activation+36*3600000),{
  active:2,next:216,posted:75,nextAt:activation+48*3600000
 })
})
test('existing calendar credits are preserved and future credits continue 24 hours apart',()=>{
 const activation=Date.parse('2026-12-15T09:00:00Z'),start=sim.day(activation)
 const lastCreditAt=(start+2)*dayMs-offset,p=pilot(150)
 p.fleet.push({i:0,start,last:start+2,activated:activation})
 p.log.push(['Pixel output',75,start+1],['Pixel output',75,start+2])
 assert.deepEqual(sim.daily(p,lastCreditAt),{
  active:1,next:75,posted:75,nextAt:lastCreditAt+dayMs
 })
 assert.equal(sim.settle(p,lastCreditAt+dayMs-1),0)
 assert.equal(sim.settle(p,lastCreditAt+dayMs),75)
 assert.equal(p.balance,225)
 assert.equal(p.fleet[0].paid,3)
})
test('dashboard breakdown agrees with the ledger, including legacy bots',()=>{
 const p=pilot()
 for(const [label,value] of [['Sprout output',75],['Echo output',216],['Referral commission',90],['Team milestone',250],['Capsule reward',4],['Check-in reward',2.22],['Welcome credit',50],['Top-up · GCash simulation',500],['Withdrawal released',45],['Admin credit',30],['Activated Bolt',-3000]])sim.add(p,label,value,101)
 sim.add(p,'Gift code',300,100)
 assert.deepEqual(sim.breakdown(p,101),{total:637.22,parts:[291,340,6.22]})
 assert.deepEqual(sim.breakdown(p,102),{total:0,parts:[0,0,0]})
 assert.equal(sim.breakdown(p,100).total+sim.breakdown(p,101).total,sim.earnings(p,100))
})
