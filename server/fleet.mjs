import {isOwner} from './access.mjs'
import {names,costs,term,check,day,apply,summary,transactions,publicView,newState} from './ledger.mjs'
import {publicKey,signal,endpoint} from './push.mjs'

const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','Cross-Origin-Resource-Policy':'same-origin'}
const json=(value,status=200)=>Response.json(value,{headers,status})
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v)
const stmt=(db,sql,...args)=>args.length?db.prepare(sql).bind(...args):db.prepare(sql)
const all=async(db,...args)=>(await stmt(db,...args).all()).results
const one=(db,...args)=>stmt(db,...args).first()
const revisionError='This account changed. Refresh and check its latest activity before retrying.'
const actorOps=['adjust','grant','review']
const userOps=['signin','rename','payout','claim','spin','gift','team','activate','request','apply']
const requestColumns='id,member,kind,amount,channel,note,status,created,reviewed,reason,receipt IS NOT NULL AS attached'
const auditColumns='seq,actor,role,member,action,description,amount,at,ref'
const owned=(db,user)=>one(db,'SELECT * FROM members WHERE uid=?',user.userId)
async function record(db,id){
 check(uuid(id),'Choose a member.')
 const m=await one(db,'SELECT * FROM members WHERE id=?',id)
 check(m,'Member not found.',404)
 return m
}
async function detail(db,m,now,admin=false){
 check(m,'Sign in as a synced member first.',404)
 const q=await db.batch([
   stmt(db,'SELECT label,amount,at FROM movements WHERE member=? ORDER BY id DESC',m.id),
   stmt(db,'SELECT '+requestColumns+' FROM requests WHERE member=? ORDER BY created DESC',m.id),
   stmt(db,'SELECT * FROM applications WHERE member=? ORDER BY created DESC',m.id),
   stmt(db,"SELECT at,action FROM audit WHERE member=? AND action IN ('Registered','Signed in') ORDER BY seq DESC",m.id),
   stmt(db,'SELECT * FROM members WHERE id=?',m.id)
 ])
 const [moves,requests,applications,signins,fresh]=q.map(r=>r.results)
 m=fresh[0]
 const state=JSON.parse(m.portfolio)
 if(!admin)return {pilot:publicView(m,moves,now),version:m.version,id:m.id,requests,applications,day:day(now)}
 return {...summary(m,now),requests,applications,signins,fleet:state.fleet,transactions:transactions(state,moves,now)}
}
async function overview(env,now){
 const db=env.DB
 const result=await db.batch([
  db.prepare('SELECT * FROM members ORDER BY created DESC'),
  db.prepare('SELECT '+requestColumns+' FROM requests ORDER BY created DESC'),
  db.prepare('SELECT * FROM applications ORDER BY created DESC'),
  db.prepare('SELECT '+auditColumns+' FROM audit ORDER BY seq DESC LIMIT 75'),
  db.prepare('SELECT '+auditColumns+' FROM audit WHERE notify=1 ORDER BY seq DESC LIMIT 75'),
  db.prepare("SELECT seen FROM admin_accounts WHERE role='owner'"),
  db.prepare("SELECT count(*) AS n FROM audit WHERE notify=1 AND seq>(SELECT seen FROM admin_accounts WHERE role='owner')")
 ])
 const [rows,requests,applications,events,alerts,[owner],[count]]=result.map(r=>r.results)
 const counts=names.map(()=>0)
 for(const m of rows)for(const b of JSON.parse(m.portfolio).fleet)if(day(now)<b.start+term)counts[b.i]++
 return {counts,members:rows.map(m=>summary(m,now)),requests,applications,events,alerts,seen:owner.seen,
   unread:count.n,names,costs,day:day(now),key:publicKey(env.FLEET_PUSH_JWK)}
}
async function readReceipt(env,id){
 check(uuid(id))
 const row=await one(env.DB,'SELECT receipt FROM requests WHERE id=?',id)
 check(row?.receipt,'No image attached.',404)
 const data=await env.BUCKET.get(row.receipt)
 check(data,'Receipt file unavailable.',404)
 return new Response(data.body,{headers:{...headers,'Content-Type':data.httpMetadata.contentType,
   'Content-Security-Policy':"default-src 'none'; sandbox",'Content-Disposition':'inline'}})
}
function imageData(text){
 check(typeof text==='string'&&text.length<2820000,'Use a PNG, JPEG or WebP demo image under 2 MB.')
 const match=/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(text)
 check(match,'Use a PNG, JPEG or WebP image.')
 let data
 try{data=Uint8Array.from(atob(match[2]),c=>c.charCodeAt(0))}catch{check(false,'Unable to read the image.')}
 const bytes=Array.from(data.slice(0,12))
 const first=String.fromCharCode(...bytes)
 check(data.length>16&&data.length<=2*1024*1024&&(
    (match[1]==='png'&&first.startsWith('\x89PNG\r\n\x1a\n'))||
    (match[1]==='jpeg'&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255)||
    (match[1]==='webp'&&first.startsWith('RIFF')&&first.endsWith('WEBP'))),'Invalid receipt image.')
 return {data,type:'image/'+match[1]}
}
async function change(env,user,body,now,origin){
 const db=env.DB
 const admin=actorOps.includes(body.action)
 check(admin||userOps.includes(body.action),'Unknown operation.')
 if(admin)check(await isOwner(user,env),'Admin access required.',403)
 check(uuid(body.key),'A unique operation ID is required.')
 const operation=user.userId+':'+body.key
 const duplicate=await one(db,'SELECT seq FROM audit WHERE operation=?',operation)
 if(duplicate)return {duplicate:true}
 let m=admin?await record(db,body.member):await owned(db,user)
 const first=!m&&body.action==='signin'
 check(first||m,'Sign in as a synced member first.',403)
 const batch=[]
 let outcome,upload
 if(first){
  m={id:crypto.randomUUID(),name:'Pilot',version:0,email:user.email,created:now,login:now,portfolio:JSON.stringify(newState())}
  batch.push(stmt(db,'INSERT INTO members(id,uid,name,email,created,login,version,portfolio) VALUES (?,?,?,?,?,?,?,?)',
    m.id,user.userId,m.name,m.email,now,now,0,m.portfolio))
  outcome={action:'Registered',description:'Synced account',value:5000,ref:'',movement:[['Welcome credit',5000]],notify:true}
 }else{
  if(!admin&&body.action!=='signin')check(body.account===m.id,'Session changed. Please sign in again.',401)
  if(body.action!=='signin')check(m.version===body.version,revisionError,409)
  if(body.action==='signin')m.email=user.email
  let request=null
  if(body.action==='review'){
   check(uuid(body.request),'Choose a wallet request.')
   request=await one(db,'SELECT * FROM requests WHERE id=? AND member=?',body.request,m.id)
  }
  if(body.action==='request'){
   const pending=await one(db,"SELECT COUNT(*) AS n FROM requests WHERE member=? AND status='pending'",m.id)
   check(pending.n<20,'Wait for pending requests to be reviewed.',409)
  }
  if(body.action==='apply'){
   const last=await one(db,'SELECT created FROM applications WHERE member=? ORDER BY created DESC LIMIT 1',m.id)
   check(!last||day(last.created)<day(now),'You already applied today.',409)
  }
  outcome=apply(m,body,now,request)
 }
 const {action,description,value,ref,newRequest,decision,application,movement,notify}=outcome
 // One audit slot per member revision makes the entire D1 batch a compare-and-swap.
 // A duplicate action or concurrent review aborts all its balance and request writes.
 batch.push(stmt(db,'INSERT INTO audit(operation,actor,role,member,version,action,description,amount,ref,at,notify) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
  operation,user.email,admin?'Admin':'Member',m.id,m.version+1,action,description,value,ref,now,Number(notify)))
 batch.push(stmt(db,'UPDATE members SET portfolio=?,name=?,email=?,login=?,version=version+1 WHERE id=? AND version=?',
  m.portfolio,m.name,m.email,m.login,m.id,m.version))
 for(const [label,amount] of movement)batch.push(stmt(db,'INSERT INTO movements(member,operation,label,amount,at) VALUES(?,?,?,?,?)',m.id,operation,label,amount,now))
 if(application)batch.push(stmt(db,'INSERT INTO applications(id,member,city,proposal,created) VALUES(?,?,?,?,?)',ref,m.id,application.city,application.proposal,now))
 if(decision)batch.push(stmt(db,"UPDATE requests SET status=?,reviewed=?,reason=? WHERE id=? AND member=? AND status='pending'",decision,now,description,ref,m.id))
 if(newRequest){
  if(body.image){
   const {data,type}=imageData(body.image)
   check(env.BUCKET,'Attachments are unavailable.',503)
   upload='receipts/'+ref
   await env.BUCKET.put(upload,data,{httpMetadata:{contentType:type}})
  }
  batch.push(stmt(db,"INSERT INTO requests(id,member,kind,amount,channel,note,receipt,status,created) VALUES(?,?,?,?,?,?,?,'pending',?)",
    ref,m.id,newRequest.kind,value,newRequest.channel,newRequest.note,upload||null,now))
 }
 try{await db.batch(batch)}catch(e){
  if(/unique constraint/i.test(String(e))){
   if(upload)await env.BUCKET.delete(upload).catch(()=>{})
   if(await one(db,'SELECT seq FROM audit WHERE operation=?',operation))return {duplicate:true}
   check(false,revisionError,409)
  }
  throw e
 }
 if(notify)await signal(env,origin).catch(()=>{})
 return {action,value,ref}
}
async function readJSON(req){
 check(req.headers.get('content-type')?.split(';')[0]==='application/json'&&req.headers.get('x-fleet-request')==='1','Invalid request format.',403)
 const origin=req.headers.get('origin')
 check(origin&&new URL(req.url).origin===origin&&['same-origin',null].includes(req.headers.get('sec-fetch-site')),'Please reload this site and try again.',403)
 check(req.body,'Missing form data.')
 const reader=req.body.getReader()
 const decoder=new TextDecoder()
 let text='',total=0
 while(true){
  const part=await reader.read()
  if(part.done)break
  total+=part.value.byteLength
  check(total<=2850000,'Attachment too large.',413)
  text+=decoder.decode(part.value,{stream:true})
 }
 try{const parsed=JSON.parse(text+decoder.decode());if(parsed&&typeof parsed.action==='string')return parsed}catch{}
 check(false,'Invalid form data.')
}
export async function fleetAPI(req,env,user){
 try{
  check(user?.userId&&user?.email,'Sign in with ChatGPT to continue.',401)
  check(env.DB,'Storage is unavailable.',503)
  const url=new URL(req.url),params=url.searchParams,db=env.DB,now=Date.now()
  if(req.method==='GET'){
   const view=params.get('view')
   if(view==='mine'){
    const m=await owned(db,user)
    if(m&&params.get('revision')===m.id+'-'+m.version+'-'+day(now))return json({unchanged:true})
    const result=await detail(db,m,now)
    return json({...result,admin:await isOwner(user,env)})
   }
   check(await isOwner(user,env),'Admin access required.',403)
   if(view==='summary')return json(await overview(env,now))
   if(view==='member')return json(await detail(db,await record(db,params.get('id')),now,true))
   if(view==='receipt')return await readReceipt(env,params.get('id'))
   if(view==='signal'){
    const latest=await one(db,'SELECT action FROM audit WHERE notify=1 ORDER BY seq DESC LIMIT 1')
    return json({message:latest?latest.action+' · Open your admin inbox.':'New fleet activity.'})
   }
   if(view==='audit'||view==='alerts'){
    const before=Number(params.get('before'))
    check(Number.isSafeInteger(before)&&before>0)
    return json(await all(db,'SELECT '+auditColumns+' FROM audit WHERE seq<? '+(view==='alerts'?'AND notify=1 ':'')+'ORDER BY seq DESC LIMIT 75',before))
   }
   check(false,'Unknown view.',404)
  }
  check(req.method==='POST','Unsupported method.',405)
  const body=await readJSON(req)
  if(['seen','subscribe','unsubscribe'].includes(body.action)){
   check(await isOwner(user,env),'Admin access required.',403)
   if(body.action==='seen'){
    check(Number.isSafeInteger(body.seq)&&body.seq>=0)
    await stmt(db,"UPDATE admin_accounts SET seen=MAX(seen,MIN(?,COALESCE((SELECT MAX(seq) FROM audit),0))) WHERE uid=?",body.seq,user.userId).run()
   }else{
    const address=endpoint(body.endpoint).href
    if(body.action==='subscribe'){
     check(env.FLEET_PUSH_JWK,'Push setup unavailable.',503)
     await stmt(db,'INSERT OR REPLACE INTO push_devices(endpoint,uid,created) VALUES(?,?,?)',address,user.userId,now).run()
    }else await stmt(db,'DELETE FROM push_devices WHERE endpoint=? AND uid=?',address,user.userId).run()
   }
   return json({ok:true})
  }
  return json(await change(env,user,body,now,url.origin))
 }catch(error){
  if(error.status)return json({error:error.message},error.status)
  console.error('Fleet request failed:',error.name)
  return json({error:'Could not confirm the operation. Refresh the records before trying again.'},500)
 }
}
