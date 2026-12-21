// All persisted amounts are integer hundredths of a virtual credit.
// Output is projected by activation ID and Manila day, never posted by a browser.
export const names=['Pixel','Echo','Spark','Bolt','Nova','Nexus','Titan','Omega']
export const costs=[300,800,1500,3000,5000,8000,12000,20000]
export const tierPercent=[1,2,2,2,2,3,3,3]
export const rates=costs.map((cost,index)=>Math.round(cost*tierPercent[index]/100))
export const term=60
export const day=ms=>Math.floor((ms+28800000)/86400000)
export const title=k=>k[0].toUpperCase()+k.slice(1)
export const newState=()=>({base:5000,held:0,fleet:[],members:0,payout:'GCash'})
export function check(ok,message='Invalid request.',status=400){
 if(!ok)throw Object.assign(new Error(message),{status})
}
export function amount(value,max=1000000){
 check(typeof value==='string'&&/^\d{1,7}(?:\.\d{1,2})?$/.test(value),'Use a positive amount with up to two decimals.')
 const [units,decimal='']=value.split('.')
 const cents=Number(units)*100+Number(decimal.padEnd(2,'0'))
 check(cents>0&&cents<=max*100,'Use an amount above zero and up to '+max.toLocaleString('en-US')+'.')
 return cents
}
export function field(v,min,max,label='Text'){
 const t=typeof v==='string'?v.trim():''
 check(t.length>=min&&t.length<=max,label+' must contain '+min+' to '+max+' characters.')
 return t
}
export function figures(state,now){
 let available=state.base,invested=0,active=0
 for(const b of state.fleet){
  const elapsed=Math.max(0,Math.min(term,day(now)-b.start))
  available+=elapsed*rates[b.i]*100
  if(elapsed<term){active++;if(!b.granted)invested+=costs[b.i]*100}
 }
 return {available,held:state.held,invested,active}
}
export function transactions(state,rows,now){
 const entries=[...rows]
 for(const b of state.fleet){
  const end=Math.min(day(now),b.start+term)
  for(let d=b.start+1;d<=end;d++)entries.push({
   label:names[b.i]+' output',amount:100*rates[b.i],at:d*86400000-28800000
  })
 }
 return entries.sort((a,b)=>b.at-a.at)
}
const licence=id=>'U'+id.replaceAll('-','').slice(0,12).toUpperCase()
export function summary(record,now){
 const state=JSON.parse(record.portfolio)
 return {id:record.id,licence:licence(record.id),email:record.email,name:record.name,created:record.created,login:record.login,
         version:record.version,...figures(state,now)}
}
export function publicView(record,rows,now){
 const state=JSON.parse(record.portfolio)
 const {base,...pilot}=state
 return {...pilot,name:record.name,licence:licence(record.id),
    balance:figures(state,now).available/100,held:state.held/100,
    fleet:state.fleet.map(b=>({...b,last:Math.min(day(now),b.start+term)})),
    log:transactions(state,rows,now).map(t=>[t.label,t.amount/100,day(t.at)])}
}
export const claims=['Daily check-in','Capsule claim','Gift claim']
export function apply(record,body,now,request=null){
 const state=JSON.parse(record.portfolio)
 const today=day(now),initial=figures(state,now),movement=[]
 let action='',description='',value=0,ref='',newRequest,decision,application
 const add=(label,n)=>{
  check(figures(state,now).available+n>=0,'Insufficient available credits.',409)
  state.base+=n
  movement.push([label,n])
 }
 const reason=()=>field(body.reason,3,240,'Reason')
 switch(body.action){
  case 'signin':
   action='Signed in';record.login=now;break
  case 'rename':
   record.name=field(body.name,1,18,'Name')
   check(/^[a-zA-Z0-9 _-]+$/.test(record.name),'Use letters, numbers, spaces, underscores or hyphens.')
   action='Changed display name';description=record.name;break
  case 'payout':
   check(['GCash','Maya'].includes(body.channel));state.payout=body.channel
   action='Changed simulated wallet';description=state.payout;break
  case 'claim':
   check(state.claim!==today,'Already claimed today.',409)
   state.claim=today;action=claims[0];value=(2+Math.floor(Math.random()*9))*100
   add('Check-in reward',value);break
  case 'spin':
   check(state.claim===today&&state.spin!==today,'Check in first. One spin per day.',409)
   state.spin=today;action=claims[1];value=(1+Math.floor(Math.random()*20))*100
   add('Capsule reward',value);break
  case 'gift':
   check(!state.gift&&['ZCASH','GRIDBOT'].includes(String(body.code).trim().toUpperCase()),'Code invalid or already used.')
   state.gift=true;action=claims[2];value=30000;add('Gift code',value);break
  case 'team':
   state.members++;action='Simulated referral';value=9000
   add('Referral commission',value)
   if(state.members===5){add('Team milestone',25000);value+=25000}
   break
  case 'adjust':{
   check(['credit','deduct'].includes(body.direction))
   description=reason()
   value=amount(body.amount)*(body.direction==='credit'?1:-1)
   action=value>0?'Admin credit':'Admin deduction';add(action,value);break
  }
  case 'grant':
  case 'activate':{
   const i=body.bot,grant=body.action==='grant'
   check(Number.isInteger(i)&&i>=0&&i<names.length,'Select a bot.')
   check(state.fleet.length<500,'This fleet has reached the 500 bot limit.')
   if(grant)check(['free','wallet'].includes(body.funding),'Choose how to fund this activation.')
   const free=grant&&body.funding==='free'
   value=free?0:-costs[i]*100
   action=free?'Granted bot':grant?'Activated for member':'Activated bot'
   description=names[i]+' · L'+(i+1)+(grant?' · '+reason():'')
   ref=crypto.randomUUID()
   state.fleet.push({i,unit:ref,start:today,activated:now,granted:free})
   add((free?'Granted ':'Activated ')+names[i],value)
   break
  }
  case 'request':{
   check(['deposit','withdrawal'].includes(body.kind))
   const deposit=body.kind==='deposit'
   value=amount(body.amount,deposit?50000:100000)
   check(value>=(deposit?30000:100),deposit?'Minimum deposit is 300 virtual credits.':'Minimum withdrawal is 1 virtual credit.')
   check((deposit?['InstaPay','GCash','Maya']:['GCash','Maya']).includes(body.channel),'Choose a supported demo method.')
   if(!deposit){add('Withdrawal held',-value);state.held+=value}
   ref=crypto.randomUUID()
   action=title(body.kind)+' requested'
   description=body.channel+' simulation'
   newRequest={id:ref,kind:body.kind,amount:value,channel:body.channel,note:field(body.note,0,180,'Note')}
   break
  }
  case 'review':{
   check(request&&request.member===record.id&&request.status==='pending','Request has already been reviewed or is unavailable.',409)
   check(['approved','rejected'].includes(body.decision))
   decision=body.decision
   const approve=decision==='approved'
   ref=request.id;value=request.amount;action=title(request.kind)+' '+decision
   description=field(body.reason,approve?0:3,240,'Review note')
   if(request.kind==='deposit'){
    if(approve)add('Top-up · '+request.channel+' simulation',value)
   }else{
    check(initial.held>=value,'Held balance needs reconciliation.',409)
    state.held-=value
    if(!approve)add('Withdrawal released',value)
    else movement.push(['Withdrawal completed',0])
   }
   break
  }
  case 'apply':
   ref=crypto.randomUUID();action='Franchise application'
   application={id:ref,city:field(body.city,2,80,'Location'),proposal:field(body.proposal,5,800,'Proposal')}
   description=application.city
   break
  default:check(false,'Unknown action.')
 }
 const balances=figures(state,now)
 check([balances.available,balances.held].every(n=>Number.isSafeInteger(n)&&n>=0),'Balance out of range.',409)
 record.portfolio=JSON.stringify(state)
 return {action,description,value,ref,newRequest,decision,application,movement,notify:claims.includes(action)||!!newRequest||!!application}
}
