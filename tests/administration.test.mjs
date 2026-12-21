import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync,readdirSync} from 'node:fs'
import {fleetAPI} from '../server/fleet.mjs'
import {apply,figures,newState,transactions,day,rates} from '../server/ledger.mjs'
import {endpoint,signal} from '../server/push.mjs'
const owner={userId:'owner-id',email:'owner@fleet.example'}
const pilot={userId:'pilot-1',email:'one@fleet.example'}
const other={userId:'pilot-2',email:'two@fleet.example'}
const origin='https://fleet.example'
const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIW2P4//8/AwAI/AL+Xyhk/wAAAABJRU5ErkJggg=='
// Execute the actual migrations and SQL with the transactional semantics of D1.batch.
function stub(){
 const sqlite=new DatabaseSync(':memory:')
 sqlite.exec('PRAGMA foreign_keys=ON')
 for(const f of readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())sqlite.exec(readFileSync('drizzle/'+f,'utf8'))
 function prepare(text,...params){
  const stmt=sqlite.prepare(text)
  return {bind:(...args)=>prepare(text,...args),first:()=>stmt.get(...params)||null,
    run:()=>stmt.run(...params),all:()=>({results:stmt.all(...params)})}
 }
 const DB={prepare,batch(statements){
  sqlite.exec('BEGIN IMMEDIATE')
  try{const ret=statements.map(s=>s.all());sqlite.exec('COMMIT');return ret}
  catch(e){sqlite.exec('ROLLBACK');throw e}
 }}
 const files=new Map()
 const BUCKET={get:async name=>files.get(name),put:async(name,body,meta)=>files.set(name,{body,...meta}),delete:async name=>files.delete(name)}
 const env={DB,BUCKET,FLEET_OWNER_EMAIL:owner.email}
 const send=(user,view,body,from=origin)=>fleetAPI(new Request(origin+'/api/fleet?view='+view,
   body?{method:'POST',headers:{origin:from,'content-type':'application/json','x-fleet-request':'1'},
    body:JSON.stringify({key:crypto.randomUUID(),...body})}:{}),env,user)
 const ok=async promise=>{const res=await promise,body=await res.json();assert.equal(res.status,200,JSON.stringify(body));return body}
 const get=(view,user=owner)=>ok(send(user,view))
 const mine=(user=pilot)=>get('mine',user)
 const login=(user=pilot)=>ok(send(user,'',{action:'signin'}))
 const write=async(body,user=pilot)=>{
  const {version,id}=await mine(user)
  return ok(send(user,'',{version,account:id,...body}))
 }
 const admin=async(body,user=pilot)=>{
  const {version,id}=await mine(user)
  return ok(send(owner,'',{version,member:id,...body}))
 }
 return {env,files,send,ok,get,mine,login,write,admin}
}
test('Admin access requires hosting identity, matching owner and pinned site ID',async()=>{
 const {send,get,login,mine,env}=stub()
 assert.equal((await send(null,'summary')).status,401)
 assert.equal((await send(pilot,'summary')).status,403)
 assert.equal((await send(pilot,'',{action:'signin'},'https://other.example')).status,403)
 assert.equal((await get('summary')).members.length,0)
 assert.equal((await send({...pilot,email:owner.email},'summary')).status,403)
 env.FLEET_OWNER_EMAIL=other.email
 assert.equal((await send(other,'summary')).status,403)
 await login();await login(other)
 const a=await mine(),b=await mine(other)
 assert.notEqual(a.id,b.id)
 assert.equal((await get('summary')).members.length,2)
 for(const view of ['summary','audit','alerts','member&id='+b.id,'signal','receipt&id='+b.id])
  assert.equal((await send(pilot,view)).status,403)
 for(const action of ['grant','review','adjust','seen','subscribe','unsubscribe'])
  assert.equal((await send(pilot,'',{member:b.id,action})).status,403)
 assert.equal((await send(pilot,'',{action:'claim',account:b.id,version:a.version})).status,401)
 assert.equal((await get('mine&revision='+[a.id,a.version,a.day].join('-'),other)).id,b.id)
 assert.equal((await get('mine&revision='+[a.id,a.version,a.day].join('-'),pilot)).unchanged,true)
})
test('Admin adjustments are exact, idempotent, scoped and auditable',async()=>{
 const {send,get,login,mine,admin}=stub()
 await login();await login();await login(other)
 const a=await mine()
 const change={member:a.id,version:a.version,action:'adjust',direction:'credit',amount:'101.23',reason:'Test credit',key:crypto.randomUUID()}
 await admin(change)
 assert.equal((await admin(change)).duplicate,true)
 assert.equal((await mine()).pilot.balance,151.23)
 assert.equal((await mine(other)).pilot.balance,50)
 assert.equal((await send(owner,'',{...change,key:crypto.randomUUID()})).status,409)
 const current=(await mine()).version
 for(const amount of ['0','-2','1.111','1e5','1000001','NaN','0.00'])assert.equal((await send(owner,'',{...change,key:crypto.randomUUID(),version:current,amount})).status,400)
 assert.equal((await send(owner,'',{...change,key:crypto.randomUUID(),version:current,direction:'deduct',amount:'151.24'})).status,409)
 await admin({action:'adjust',direction:'deduct',amount:'11.23',reason:'Review correction'})
 const p=await get('member&id='+a.id)
 assert.equal(p.available,14000);assert.equal(p.signins.length,2)
 assert.deepEqual(p.transactions.map(t=>t.amount).sort((a,b)=>a-b),[-1123,5000,10123])
 const {events}=await get('summary')
 assert.equal(events[0].actor,owner.email);assert.equal(events[0].member,a.id)
 assert.equal(events[0].description,'Review correction');assert.ok(events[0].at>0)
 assert.equal((await get('audit&before='+events[0].seq))[0].action,'Admin credit')
})
test('Receipt privacy, deposit approval once, duplicate protection and status history',async()=>{
 const {send,get,login,mine,write,admin,files}=stub()
 await login()
 const a=await mine()
 const deposit={action:'request',kind:'deposit',amount:'300.25',image:png,channel:'Maya',note:'Sample'}
 assert.equal((await send(pilot,'',{...deposit,account:a.id,version:a.version,image:'data:image/png;base64,eHl6'})).status,400)
 assert.equal(files.size,0)
 const {ref}=await write(deposit)
 assert.equal((await mine()).pilot.balance,50)
 const item=(await get('summary')).requests[0]
 assert.equal(item.attached,1);assert.equal(item.status,'pending');assert.equal(item.amount,30025)
 assert.equal((await send(pilot,'receipt&id='+ref)).status,403)
 const response=await send(owner,'receipt&id='+ref)
 assert.equal(response.headers.get('Content-Type'),'image/png')
 assert.equal(Buffer.from(await response.arrayBuffer()).toString('base64'),png.split(',')[1])
 const body={action:'review',decision:'approved',request:ref}
 const current=await mine()
 const review=()=>send(owner,'',{...body,member:a.id,version:current.version})
 const race=await Promise.all([review(),review()])
 assert.deepEqual(race.map(r=>r.status).sort(),[200,409])
 const saved=await mine()
 assert.equal(saved.pilot.balance,350.25)
 assert.equal(saved.requests[0].status,'approved')
 assert.equal((await send(owner,'',{...body,member:a.id,version:saved.version})).status,409)
 const second=await write(deposit)
 await admin({...body,decision:'rejected',request:second.ref,reason:'Duplicate receipt'})
 assert.equal((await mine()).pilot.balance,350.25)
})
test('Withdrawal funds are reserved, released or completed exactly once',async()=>{
 const {send,login,mine,write,admin}=stub()
 await login()
 const request={action:'request',kind:'withdrawal',amount:'20.50',channel:'GCash'}
 const {ref}=await write(request)
 const a=await mine()
 assert.equal(a.pilot.balance,29.5);assert.equal(a.pilot.held,20.5)
 assert.equal((await send(pilot,'',{...request,version:a.version,account:a.id,amount:'30'})).status,409)
 const reject={action:'review',request:ref,decision:'rejected'}
 assert.equal((await send(owner,'',{...reject,member:a.id,version:a.version})).status,400)
 await admin({...reject,reason:'Sample refund'})
 assert.equal((await mine()).pilot.balance,50);assert.equal((await mine()).pilot.held,0)
 const next=await write(request)
 await admin({action:'review',request:next.ref,decision:'approved'})
 const b=await mine()
 assert.equal(b.pilot.balance,29.5);assert.equal(b.pilot.held,0)
 assert.equal(b.pilot.log.reduce((n,t)=>n+t[1],0),b.pilot.balance)
})
test('Complimentary grants and paid activations are distinct and appear immediately',async()=>{
 const {login,mine,admin,get,write,send}=stub()
 await login()
 const a=await mine()
 assert.equal((await send(pilot,'',{action:'activate',funding:'free',account:a.id,version:a.version,bot:3})).status,409)
 await admin({action:'grant',funding:'free',bot:7,reason:'Welcome test'})
 assert.equal((await mine()).pilot.balance,50)
 await admin({action:'adjust',direction:'credit',amount:'1050',reason:'Activation test'})
 await admin({action:'grant',funding:'wallet',bot:1,reason:'Activate Echo'})
 await write({action:'activate',bot:0})
 const d=await get('summary'),m=d.members[0]
 assert.equal(m.invested,110000);assert.equal(m.active,3);assert.equal(m.available,0)
 assert.equal(d.counts[7],1);assert.equal(d.counts[1],1);assert.equal(d.counts[0],1)
 assert.equal((await mine()).pilot.fleet.length,3)
})
test('Interest rates are 1% for starter, 2% for advanced and 3% for premium bots',()=>{
 assert.deepEqual(rates,[3,16,30,60,100,240,360,600])
})
test('Daily outputs stop at the end of the term and never double count',()=>{
 const now=Date.parse('2026-12-15T15:59:59Z')
 const m={portfolio:JSON.stringify({...newState(),base:30000})}
 apply(m,{action:'activate',bot:0},now)
 const s=JSON.parse(m.portfolio)
 assert.equal(day(now+1000),day(now)+1)
 assert.equal(figures(s,now).available,0)
 assert.equal(figures(s,now+1000).available,300)
 assert.equal(figures(s,now+1000).available,300)
 const end=now+90*86400000
 assert.deepEqual(figures(s,end),{active:0,invested:0,available:18000,held:0})
 assert.equal(transactions(s,[],end).length,60)
})
test('Claim alerts, registration, applications and read markers are persistent',async()=>{
 const {send,get,login,mine,write,ok}=stub()
 await login()
 await write({action:'claim'})
 const a=await mine()
 assert.equal((await send(pilot,'',{action:'claim',account:a.id,version:a.version})).status,409)
 await write({action:'spin'});await write({action:'gift',code:'ZCASH'})
 await write({action:'apply',city:'Manila',proposal:'Sample kiosk application'})
 const d=await get('summary')
 assert.equal(d.unread,5)
 assert.deepEqual(d.alerts.map(e=>e.action),['Franchise application','Gift claim','Capsule claim','Daily check-in','Registered'])
 assert.equal((await get('member&id='+a.id)).applications[0].city,'Manila')
 await ok(send(owner,'',{action:'seen',seq:d.alerts[0].seq}))
 assert.equal((await get('summary')).unread,0)
 await login(other)
 assert.equal((await get('summary')).unread,1)
})
test('Push accepts only supported providers, signs an empty payload and prunes expired subscriptions without external calls',async t=>{
 const {env,ok,send,get}=stub()
 const {privateKey}=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify'])
 env.FLEET_PUSH_JWK=JSON.stringify(await crypto.subtle.exportKey('jwk',privateKey))
 const url='https://fcm.googleapis.com/fcm/send/mock'
 assert.throws(()=>endpoint('https://example.org/test'))
 assert.throws(()=>endpoint('http://fcm.googleapis.com/test'))
 await ok(send(owner,'',{action:'subscribe',endpoint:url}))
 assert.equal((await get('summary')).key.length,87)
 const calls=[]
 t.mock.method(globalThis,'fetch',async(address,opts)=>{calls.push([address,opts]);return new Response(null,{status:410})})
 await signal(env,origin);await signal(env,origin)
 assert.equal(calls.length,1);assert.equal(calls[0][0],url)
 assert.match(calls[0][1].headers.Authorization,/^vapid t=.+, k=/)
 assert.equal(calls[0][1].body.byteLength,0)
 assert.equal(calls[0][1].redirect,'error')
})
