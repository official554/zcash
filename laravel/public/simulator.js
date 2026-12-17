// The local simulator and synced fleet share these display rules. Only virtual credits enter this ledger.
const simulator=(()=>{
 const bots=['Pixel','Echo','Spark','Bolt','Nova','Nexus','Titan','Omega']
 const botModels=['Sprout','Scout','Courier','Builder','Mechanic','Navigator','Guardian','Captain']
 const cost=[300,800,1500,3000,5000,8000,12000,20000]
 const rate=[75,208,390,780,1300,2160,3240,5400]
 const term=60,dayMs=86400000,offset=8*3600000
 const day=(now=Date.now())=>Math.floor((now+offset)/dayMs)
 const percent=i=>Number((100*rate[i]/cost[i]).toFixed(2))+'%'
 const legacyActivity=new Map(botModels.flatMap((model,i)=>[
  ['Activated '+model,'Activated '+bots[i]],
  [model+' output',bots[i]+' output']
 ]))
 const activityName=label=>legacyActivity.get(label)??label
 const outputs=new Set(bots.map(name=>name+' output'))
 const isOutput=label=>outputs.has(activityName(label))
 const isEarning=label=>!['Welcome credit','Admin credit','Withdrawal released'].includes(label)&&!label.startsWith('Top-up')
 const cents=n=>Math.round(n*100)
 function add(pilot,label,amount,date=day()){
  pilot.balance=(cents(pilot.balance)+cents(amount))/100
  pilot.log.unshift([label,amount,date])
 }
 function schedule(bot){
  const activated=Number.isSafeInteger(bot.activated)?bot.activated:bot.start*dayMs-offset
  const legacyPaid=Number.isInteger(bot.legacyPaid)?Math.max(0,Math.min(term,bot.legacyPaid)):
   Math.max(0,Math.min(term,(Number.isInteger(bot.last)?bot.last:bot.start)-bot.start))
  const paid=Math.max(legacyPaid,Number.isInteger(bot.paid)?Math.min(term,Math.max(0,bot.paid)):legacyPaid)
  const lastCreditAt=Number.isSafeInteger(bot.lastCreditAt)?bot.lastCreditAt:
   legacyPaid?(bot.start+legacyPaid)*dayMs-offset:activated
  return {activated,legacyPaid,paid,lastCreditAt}
 }
 function activate(pilot,i,now=Date.now()){
  if(!Number.isInteger(i)||!bots[i]||pilot.balance<cost[i])return false
  const start=day(now)
  pilot.fleet.push({i,start,last:start,activated:now,legacyPaid:0,paid:0,lastCreditAt:now})
  add(pilot,'Activated '+bots[i],-cost[i],start)
  return true
 }
 function settle(pilot,now=Date.now()){
  const entries=[]
  let earned=0
  for(const bot of pilot.fleet){
   if(!Number.isInteger(bot.start)||!Number.isInteger(bot.i)||!bots[bot.i])continue
   let {legacyPaid,paid,lastCreditAt}=schedule(bot)
   const due=Math.min(term-paid,Math.max(0,Math.floor((now-lastCreditAt)/dayMs)))
   for(let i=0;i<due;i++){
    lastCreditAt+=dayMs
    entries.push([bots[bot.i]+' output',rate[bot.i],day(lastCreditAt)])
    earned+=rate[bot.i]
    paid++
   }
   if(due){
    bot.legacyPaid=legacyPaid
    bot.paid=paid
    bot.lastCreditAt=lastCreditAt
    bot.last=bot.start+paid
   }
  }
  if(entries.length){
   pilot.balance=(cents(pilot.balance)+cents(earned))/100
   pilot.log=entries.concat(pilot.log).sort((a,b)=>b[2]-a[2])
  }
  return earned
 }
 function daily(pilot,now=Date.now()){
  const today=day(now)
  let next=0,posted=0,active=0,nextAt=null
  for(const b of pilot.fleet){
   if(!Number.isInteger(b.i)||!bots[b.i])continue
   const {paid,lastCreditAt}=schedule(b)
   if(paid<term){
    const dueAt=lastCreditAt+dayMs
    if(nextAt===null||dueAt<nextAt){nextAt=dueAt;next=rate[b.i]}
    else if(dueAt===nextAt)next+=rate[b.i]
    active++
   }
  }
  for(const [label,amount,date] of pilot.log){
   if(date===today&&isOutput(label))posted+=amount
  }
  return {active,next,posted,nextAt}
 }
 function due(pilot,now=Date.now()){
  return pilot.fleet.some(bot=>{
   if(!Number.isInteger(bot.i)||!bots[bot.i])return false
   const {paid,lastCreditAt}=schedule(bot)
   return paid<term&&now>=lastCreditAt+dayMs
  })
 }
 function earnings(pilot,from,type=''){
  return pilot.log.reduce((total,[label,n,date])=>
   date>=from&&n>0&&isEarning(label)&&activityName(label).startsWith(type)?total+n:total,0)
 }
 // Group positive ledger earnings by their Manila posting day, in cents.
 function breakdown(pilot,dayIndex){
  const parts=[0,0,0]
  for(const [label,value,date] of pilot.log){
   if(date!==dayIndex||value<=0||!isEarning(label))continue
   const source=isOutput(label)?0:/^(Referral|Team milestone)/.test(label)?1:2
   parts[source]+=cents(value)
  }
  return {total:(parts[0]+parts[1]+parts[2])/100,parts:parts.map(n=>n/100)}
 }
 const methods=['InstaPay','GCash','Maya']
 const suggestedTopUp=(i,balance)=>i<0?'':String(Math.max(300,(cents(cost[i])-cents(balance))/100))
 function validAmount(value){
  return /^\d{1,5}(?:\.\d{0,2})?$/.test(String(value))&&Number(value)>=300&&Number(value)<=50000
 }
 function topUp(pilot,value,method,today=day()){
  if(!methods.includes(method)||!validAmount(value))return false
  add(pilot,'Top-up · '+method+' simulation',Number(value),today)
  return true
 }
 // The demo QR contains only plain text. It cannot route money or change a balance.
 function qrText(value){
  if(!validAmount(value))throw new RangeError('Invalid virtual credit amount')
  return 'ZCASH SIMULATOR\n'+Number(value).toFixed(2)+' virtual credits\nDEMO ONLY - NO PAYMENT'
 }
 return {bots,botModels,cost,rate,term,day,percent,activityName,isOutput,add,activate,settle,daily,due,earnings,breakdown,methods,suggestedTopUp,validAmount,topUp,qrText}
})()
if(typeof module!=='undefined')module.exports=simulator
