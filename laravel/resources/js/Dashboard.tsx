'use client'
import {useCallback,useEffect,useRef,useState, type ReactNode, type FormEvent} from 'react'
import {LayoutDashboard, Wallet, Users, Bot, Activity, Bell, ArrowDownLeft, ArrowUpRight,
 LockKeyhole, Layers, RefreshCw, Menu, X, Search, ArrowRight, ChevronRight, Paperclip, LogOut, Plus, Megaphone,
 CheckCheck, ShieldCheck, Inbox, ArrowUpRightSquare, BadgeCheck, CircleAlert, QrCode} from 'lucide-react'
type Row=Record<string,any>
const pages=[
 ['overview','Dashboard',LayoutDashboard],['wallet','Wallet',Wallet],['bots','Bot activations',Bot],
 ['members','Members',Users],['audit','Audit log',Activity],['alerts','Notifications',Bell],['qrs','Payment QR codes',QrCode]
] as const
const photos=['sprout','scout','spark','bolt','mechanic','navigator','guardian','captain']
const format=new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP',minimumFractionDigits:2})
const money=(v:number)=>format.format(v/100)
const date=(t:number)=>new Date(t).toLocaleString('en-PH',{timeZone:'Asia/Manila',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit'})
const sum=(rows:Row[],field:string)=>rows.reduce((total,r)=>total+r[field],0)
const problem=(e:unknown)=>e instanceof Error?e.message:'Could not complete the request.'
async function api(query:string,payload?:Row){
 const headers={'Accept':'application/json'}
 const res=await fetch('/api/fleet'+query,{cache:'no-store',credentials:'same-origin',headers,...(payload?{method:'POST',
  headers:{...headers,'Content-Type':'application/json','X-Fleet-Request':'1','X-CSRF-TOKEN':document.querySelector('meta[name="csrf-token"]')?.getAttribute('content')||''},body:JSON.stringify({key:crypto.randomUUID(),...payload})}:{})})
 const data:any=await res.json().catch(()=>null)
 if(!res.ok||!data)throw Object.assign(Error(data?.error||'Please reload to reconnect.'),{status:res.status})
 return data
}
function Empty({children}:{children:ReactNode}){return <div className="empty"><Inbox size={26}/><span>{children}</span></div>}
function Status({state}:{state:string}){return <span className={'badge '+state}>{state}</span>}
function Sheet({children,title,close}:{children:ReactNode,title:string,close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{const d=ref.current!;d.showModal();return ()=>d.close()},[])
 return <dialog ref={ref} aria-label={title} onCancel={e=>{e.preventDefault();close()}}>
  <header className="between"><h2>{title}</h2><button className="square" aria-label="Close" onClick={close}><X/></button></header>
  <div className="sheet-body">{children}</div>
 </dialog>
}
function DevicePush({k}:{k:string}){
 const [status,setStatus]=useState('Checking this browser…'),[active,setActive]=useState(false),[busy,setBusy]=useState(false)
 const supported=()=>!!(k&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window)
 useEffect(()=>{
  if(!k){setStatus('Server push credentials are not configured.');return}
  if(!supported()){setStatus('Browser push is unavailable here. Your inbox will still update.');return}
  navigator.serviceWorker.getRegistration('/admin').then(reg=>reg?.pushManager.getSubscription()).then(sub=>{
   setActive(!!sub)
   setStatus(sub?'Push is on for this browser.':'Get alerts for new members, claims and requests.')
  }).catch(()=>setStatus('Check your notification permissions.'))
 },[k])
 async function toggle(){
  if(!supported()||busy)return
  setBusy(true)
  try{
   if(!active&&await Notification.requestPermission()!=='granted')throw Error('Allow notifications for this site in your browser settings.')
   await navigator.serviceWorker.register('/admin-alerts.js',{scope:'/admin'})
   const registration=await navigator.serviceWorker.ready
   let sub=await registration.pushManager.getSubscription()
   if(active){
    if(sub){await api('',{action:'unsubscribe',endpoint:sub.endpoint});await sub.unsubscribe()}
    setActive(false);setStatus('Push is off for this browser.')
   }else{
    const raw=atob(k.replaceAll('-','+').replaceAll('_','/'))
    if(!sub)sub=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:Uint8Array.from(raw,c=>c.charCodeAt(0))})
    try{await api('',{action:'subscribe',endpoint:sub.endpoint,keys:sub.toJSON().keys})}catch(e){await sub.unsubscribe();throw e}
    setActive(true);setStatus('Push is on for this browser.')
   }
  }catch(e){setStatus(problem(e))}
  finally{setBusy(false)}
 }
 return <div className="box between push"><div><h3>Browser notifications</h3><small role="status">{status}</small></div>
  <button className="primary" disabled={busy||!k} onClick={toggle}><Bell/>{busy?'Updating…':active?'Turn off push':'Enable push'}</button></div>
}
export default function Dashboard(){
 const [data,setData]=useState<Row|null>(null),[error,setError]=useState(''),[notice,setNotice]=useState('')
 const [view,setView]=useState('overview'),[menu,setMenu]=useState(false),[search,setSearch]=useState('')
 const [status,setStatus]=useState('pending'),[kind,setKind]=useState('all')
 const [open,setOpen]=useState<Row|null>(null),[detail,setDetail]=useState<Row|null>(null),[tab,setTab]=useState('Transactions')
 const [busy,setBusy]=useState(false),[refreshing,setRefreshing]=useState(false),[formError,setFormError]=useState('')
 const [more,setMore]=useState<Row[]>([]),[end,setEnd]=useState(false),[older,setOlder]=useState(false)
 const [selected,setSelected]=useState(''),[choice,setChoice]=useState(0),[funding,setFunding]=useState('free')
 const [qrFile,setQrFile]=useState<File|null>(null),[qrOptionFile,setQrOptionFile]=useState<File|null>(null),[selectedQr,setSelectedQr]=useState('')
 const [direction,setDirection]=useState('credit')
 const stamp=useRef(0),detailStamp=useRef(0)
 const knownRequests=useRef<Set<string>|null>(null)
 const reload=useCallback(async(manual=false)=>{
  const id=++stamp.current
  if(manual)setRefreshing(true)
  try{
   const next=await api('?view=summary')
   if(id===stamp.current){setData(next);setError('')}
  }catch(e){
   if(id===stamp.current){
    if([401,403].includes((e as Row).status)){setData(null);setOpen(null);setDetail(null)}
    setError(problem(e))
   }
  }finally{if(id===stamp.current)setRefreshing(false)}
 },[])
 useEffect(()=>{
  const sync=()=>{if(!document.hidden)void reload()}
  const route=()=>{const key=location.hash.slice(1)
   setView(pages.find(p=>p[0]===key)?.[0]||'overview');setSearch('');setMenu(false);setMore([]);setEnd(false);setOpen(null);window.scrollTo(0,0)}
  route();void reload(true)
  const timer=setInterval(sync,7000)
  window.addEventListener('hashchange',route);document.addEventListener('visibilitychange',sync)
  return ()=>{clearInterval(timer);window.removeEventListener('hashchange',route);document.removeEventListener('visibilitychange',sync)}
 },[reload])
 useEffect(()=>{if(!notice)return;const t=setTimeout(()=>setNotice(''),4500);return ()=>clearTimeout(t)},[notice])
 useEffect(()=>{
  if(!data)return
  if(!knownRequests.current){
   knownRequests.current=new Set(data.requests.map((request:Row)=>request.id))
   const waiting=data.requests.find((request:Row)=>['deposit','subscription'].includes(request.kind)&&request.status==='pending'
    &&request.qr_required&&!request.qr_uploaded)
   if(waiting){
    setSelected(waiting.member);setDirection('credit');setChoice(0);setFunding('free')
    setOpen({type:'receipt',request:waiting,accounts:data.members,key:crypto.randomUUID()})
   }
   return
  }
  const seen=knownRequests.current
  const fresh=data.requests.find((request:Row)=>['deposit','subscription'].includes(request.kind)&&request.status==='pending'
   &&request.qr_required&&!request.qr_uploaded&&!seen.has(request.id))
  data.requests.forEach((request:Row)=>seen.add(request.id))
  if(fresh&&!open){
   setFormError('');setQrFile(null);setSelected(fresh.member);setDirection('credit');setChoice(0);setFunding('free')
   setOpen({type:'receipt',request:fresh,accounts:data.members,key:crypto.randomUUID()})
  }
 },[data])
 useEffect(()=>{
  if(!data||!open?.request)return
  const request=data.requests.find((item:Row)=>item.id===open.request.id)
  if(request&&(request!==open.request||open.accounts!==data.members)){
   setOpen(current=>current?{...current,request,accounts:data.members}:current)
  }
 },[data])
 if(!data)return <main className="denied">{error?<><h2>Couldn’t load administration</h2><p role="alert">{error}</p><a href="/admin">Sign in again</a></>:<p role="status">Loading fleet records…</p>}</main>
 const d=data,members:Row[]=d.members,requests:Row[]=d.requests
 const activePaymentQrs:Row[]=d.paymentQrs.filter((qr:Row)=>qr.active)
 const index=new Map(members.map(m=>[m.id,m]))
 const pending=requests.filter(r=>r.status==='pending'),deposits=pending.filter(r=>r.kind==='deposit'),withdrawals=pending.filter(r=>r.kind==='withdrawal')
 const match=(...fields:unknown[])=>fields.join(' ').toLowerCase().includes(search.trim().toLowerCase())
 const matches=(id:string,...fields:unknown[])=>match(index.get(id)?.name,index.get(id)?.email,index.get(id)?.licence,id,...fields)
 const sorted=(rows:Row[])=>[...rows].sort((a,b)=>a.created-b.created)
 const title=pages.find(p=>p[0]===view)?.[1]
 const account=open?.accounts?.find((m:Row)=>m.id===selected),sheet=open?.type
 const qrPayment=sheet==='receipt'&&(Boolean(open?.request?.qr_required)||(open?.request?.kind==='deposit'&&open?.request?.status==='pending'))&&['deposit','subscription'].includes(open?.request?.kind)
 const subscriptionProofReady=open?.request?.kind!=='subscription'||(open?.request?.confirmed&&open?.request?.attached)
 function go(key:string,k='all',filter='pending'){
  if(key==='wallet'){setKind(k);setStatus(filter)}
  setSearch('');setMenu(false);location.hash=key
 }
 function close(){if(!busy){detailStamp.current++;setOpen(null);setDetail(null);setFormError('')}}
 function show(type:string,member='',bot=0,request?:Row){
  if(busy)return
  detailStamp.current++;setFormError('');setQrFile(null);setSelected(member);setDirection('credit');setChoice(bot);setFunding('free')
  setOpen({type,request,accounts:members,key:crypto.randomUUID()})
 }
 async function member(id:string){
  show('member',id);setDetail(null);setTab('Transactions')
  const idStamp=detailStamp.current
  try{const profile=await api('?view=member&id='+id);if(detailStamp.current===idStamp)setDetail(profile)}
  catch(e){if(detailStamp.current===idStamp)setFormError(problem(e))}
 }
 function receipt(r:Row){show('receipt',r.member,0,r)}
 async function uploadQr(useSaved=false,paymentQrId=''){
  if(!open?.request||!account||(!useSaved&&!paymentQrId&&!qrFile)||busy)return
  if(!useSaved&&!paymentQrId&&qrFile&&qrFile.size>2*1024*1024){setFormError('Use a QR image up to 2 MB.');return}
  setFormError('');setBusy(true)
  try{
   const payload:Row={action:paymentQrId?'use_payment_qr':useSaved?'upload_default_qr':'upload_qr',member:account.id,version:account.version,request:open.request.id}
   if(paymentQrId)payload.payment_qr_id=paymentQrId
   if(qrFile&&!useSaved&&!paymentQrId){
    payload.image=await new Promise<string>((resolve,reject)=>{
     const reader=new FileReader()
     reader.onload=()=>typeof reader.result==='string'?resolve(reader.result):reject(Error('Could not read the QR image.'))
     reader.onerror=()=>reject(Error('Could not read the QR image.'))
     reader.readAsDataURL(qrFile)
    })
   }
   const response=await api('',payload)
   setNotice(response.action+' · '+account.email)
   setQrFile(null)
   await reload()
  }catch(e){setFormError(problem(e));await reload()}
  finally{setBusy(false)}
 }
 async function savePaymentQr(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  const form=e.currentTarget,fields=new FormData(form),name=String(fields.get('name')||'').trim()
  if(!qrOptionFile){setFormError('Choose a QR image to save.');return}
  if(qrOptionFile.size>2*1024*1024){setFormError('Use a QR image up to 2 MB.');return}
  setFormError('');setBusy(true)
  try{
   const image=await new Promise<string>((resolve,reject)=>{
    const reader=new FileReader()
    reader.onload=()=>typeof reader.result==='string'?resolve(reader.result):reject(Error('Could not read the QR image.'))
    reader.onerror=()=>reject(Error('Could not read the QR image.'))
    reader.readAsDataURL(qrOptionFile)
   })
   const response=await api('',{action:'create_payment_qr',name,image})
   setNotice(response.action)
   setQrOptionFile(null);form.reset();await reload()
  }catch(e){setFormError(problem(e))}
  finally{setBusy(false)}
 }
 async function setPaymentQrActive(qr:Row){
  if(busy)return
  setFormError('');setBusy(true)
  try{
   const response=await api('',{action:'set_payment_qr_active',id:qr.id,active:!qr.active})
   setNotice(response.action);await reload()
  }catch(e){setFormError(problem(e))}
  finally{setBusy(false)}
 }
 async function savePremiumSettings(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  if(busy)return
  const fields=new FormData(e.currentTarget)
  setFormError('');setBusy(true)
  try{
   const response=await api('',{
    action:'configure_premium',
    duration_days:fields.get('duration_days'),
    capacity_limit:fields.get('capacity_limit'),
   })
   setNotice(response.action)
   await reload()
  }catch(e){setFormError(problem(e))}
  finally{setBusy(false)}
 }
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  if(!account||busy||!open)return
  const fields=new FormData(e.currentTarget),body:Row={key:open.key,member:account.id,version:account.version,reason:fields.get('reason')||''}
  let question=''
  if(sheet==='adjust'){
   Object.assign(body,{action:'adjust',direction,amount:fields.get('amount')})
   question=(direction==='credit'?'Credit ':'Deduct ')+money(Math.round(Number(body.amount)*100))+' '+(direction==='credit'?'to':'from')
  }else if(sheet==='grant'){
   Object.assign(body,{action:'grant',bot:choice,funding})
   question='Activate '+d.names[choice]+(funding==='free'?' for free':' for '+money(d.costs[choice]*100))+' for'
  }else{
   const decision=(e.nativeEvent as SubmitEvent).submitter?.getAttribute('value')
   if(!decision)return
   if(decision==='rejected'&&String(body.reason).trim().length<3){setFormError('Give a reason for rejecting this request.');return}
   Object.assign(body,{action:'review',decision,request:open.request.id})
   const verb=decision==='approved'?'Approve':decision==='cancelled'?'Cancel':'Reject'
   question=verb+' this '+money(open.request.amount)+' '+open.request.kind+' for'
  }
  if(!(qrPayment&&body.action==='review'&&body.decision==='approved')
   &&!window.confirm(question+' '+account.email+(open.request?.kind==='subscription'?'? This records manual payment review; it does not process a payment.':'? Credits only.')))return
  setFormError('');setBusy(true)
  try{
   const response=await api('',body)
   setNotice(response.duplicate?'This action was already recorded.':response.action+' · '+account.email)
   setOpen(null);setDetail(null);await reload()
  }catch(e){setFormError(problem(e));await reload()}
  finally{setBusy(false)}
 }
 function person(id:string){
  const m=index.get(id)
  return <div className="person"><span className="avatar">{m?.name[0].toUpperCase()||'P'}</span><div><b>{m?.name||'Pilot'}</b><small>{m?.email||id}</small><small>{m?.licence}</small></div></div>
 }
 function queue(rows:Row[],empty:string){
  return rows.length?<div className="list">{rows.map(r=><button className="row request" key={r.id} onClick={()=>receipt(r)}>
   <span className={'mini '+r.kind}>{r.kind==='deposit'?<ArrowDownLeft/>:<ArrowUpRight/>}</span>
   <span className="grow"><b className="cap">{r.kind} {r.attached?<Paperclip size={14}/>:null}</b>
    <small>{index.get(r.member)?.email}</small><small>{r.channel} · {date(r.created)}</small></span>
   <span className="right"><b>{money(r.amount)}</b><Status state={r.status}/></span><ChevronRight/></button>)}</div>:<Empty>{empty}</Empty>
 }
 function events(rows:Row[],alerts=false){
  return rows.length?<div className="list">{rows.map(r=><button key={r.seq} className={'row event '+(alerts&&r.seq>d.seen?'unread':'')} onClick={()=>{
   const req=requests.find(v=>v.id===r.ref)
   if(req)receipt(req);else void member(r.member)
  }}><span className="grow"><b>{r.action}{r.amount?' · '+money(r.amount):''}</b>
   <small>{r.role} · {r.actor}</small>
   {r.role==='Admin'&&<small>For {index.get(r.member)?.email} · {index.get(r.member)?.licence}</small>}
   {r.description&&<small className="reason">{r.description}</small>}
   <small>{date(r.at)} · #{r.seq}</small></span><ChevronRight/></button>)}</div>:<Empty>No activity to display.</Empty>
 }
 const metrics=[
  {label:'Members',value:members.length,detail:'Synced accounts',icon:Users,go:()=>go('members')},
  {label:'Pending deposits',value:deposits.length,detail:money(sum(deposits,'amount')),icon:ArrowDownLeft,go:()=>go('wallet','deposit')},
  {label:'Pending withdrawals',value:withdrawals.length,detail:money(sum(withdrawals,'amount')),icon:ArrowUpRight,go:()=>go('wallet','withdrawal')},
  {label:'Total balances',value:money(sum(members,'available')),detail:'Available to members',icon:Wallet,go:()=>go('members')},
  {label:'Held funds',value:money(sum(members,'held')),detail:'Reserved for withdrawals',icon:LockKeyhole,go:()=>go('wallet','withdrawal')},
  {label:'Invested funds',value:money(sum(members,'invested')),detail:'Active paid bots',icon:Layers,go:()=>go('bots')}
 ]
 const filterBar=<label className="search"><Search/><input type="search" aria-label="Search records" placeholder="Search records" value={search} onChange={e=>setSearch(e.target.value)}/></label>
 const newAdjustment=<button className="primary" disabled={!members.length} onClick={()=>show('adjust')}><Plus/>Adjust balance</button>
 const alerts=view==='alerts',latest:Row[]=alerts?d.alerts:d.events
 const history=[...latest,...more.filter(v=>!latest.some(r=>r.seq===v.seq))]
 async function fetchOlder(){
  if(older)return
  const cursor=history.at(-1)?.seq
  setOlder(true)
  try{
   const extra=await api('?view='+view+'&before='+cursor)
   if(location.hash==='#'+view){setMore(prev=>[...prev,...extra]);setEnd(extra.length<75)}
  }catch(e){setError(problem(e))}
  finally{setOlder(false)}
 }
 async function markRead(){
  try{await api('',{action:'seen',seq:latest[0]?.seq||0});await reload()}catch(e){setError(problem(e))}
 }
 const filteredMembers=members.filter(m=>matches(m.id))
 const walletRows=requests.filter(r=>(status==='all'||r.status===status)&&(kind==='all'||r.kind===kind)&&matches(r.member,r.kind,r.channel,r.note,r.id))
 return <div className="console">
  {menu&&<button className="scrim" aria-label="Dismiss menu" onClick={()=>setMenu(false)}/>}
  <aside className={menu?'expanded':''}>
   <div className="between"><div className="logo"><span>Z</span>cash</div><button className="square mobile" aria-label="Close navigation" onClick={()=>setMenu(false)}><X/></button></div>
   <div className="eyebrow">Administration</div>
   <nav>{pages.map(([key,label,Icon])=><button key={key} aria-current={key===view?'page':undefined} onClick={()=>go(key)}><Icon/>{label}
    {key==='alerts'&&d.unread>0?<em>{d.unread}</em>:key==='wallet'&&pending.length>0?<em>{pending.length}</em>:null}</button>)}
    <a className="admin-promotions-link" href="/admin/promotions"><Megaphone/>Promotions</a></nav>
   <footer><a href="/"><ArrowUpRightSquare/>Open simulator</a><a href="/signout-with-chatgpt?return_to=%2F" target="_top"><LogOut/>Sign out</a>
    <div className="owner"><ShieldCheck/><div><b>Site owner</b><small>Administrator</small></div></div></footer>
  </aside>
  <main><header className="between toolbar">
   <div className="cluster"><button className="mobile square" aria-label="Open navigation" onClick={()=>setMenu(true)}><Menu/></button><h1>{title}</h1></div>
   <div className="cluster"><button className="square" aria-label="Refresh records" onClick={()=>reload(true)}><RefreshCw className={refreshing?'turn':''}/></button>
    <button className="square bell" aria-label={'Notifications, '+d.unread+' unread'} onClick={()=>go('alerts')}><Bell/>{d.unread>0?<i/>:null}</button></div>
  </header>
  <div className="subtitle"><BadgeCheck/>Fleet · Credits only · Manila time</div>
  {error&&<p className="warning" role="alert">{error}</p>}
  {notice&&<p className="success" role="status">{notice}</p>}
  {view==='overview'&&<>
   <div className="metrics">{metrics.map(({label,value,detail,icon:Icon,go:action})=><button key={label} onClick={action} className="box metric">
    <div className="between"><span>{label}</span><span className="mini"><Icon/></span></div>
    <strong>{value}</strong><small>{detail}</small></button>)}</div>
   <div className="shortcuts">{newAdjustment}<button onClick={()=>show('grant')} disabled={!members.length}><Bot/>Activate a bot</button><button onClick={()=>go('members')}><Users/>View members</button></div>
   <div className="split">
    <section className="box"><div className="heading between"><h2>Review queue</h2><button className="text" onClick={()=>go('wallet')}>Wallet <ArrowRight/></button></div>
     {queue(sorted(pending).slice(0,5),'All caught up. No pending requests.')}</section>
    <section className="box"><div className="heading between"><h2>Recent activity</h2><button className="text" onClick={()=>go('audit')}>View log <ArrowRight/></button></div>{events(d.events.slice(0,5))}</section>
   </div></>}
  {view==='wallet'&&<section className="box">
   <div className="heading between"><h2>Wallet requests</h2><div className="cluster"><button type="button" onClick={()=>go('qrs')}><QrCode/>Manage QR codes</button>{newAdjustment}</div></div>
   <div className="filters">{filterBar}
    <select aria-label="Request type" value={kind} onChange={e=>setKind(e.target.value)}><option value="all">All requests</option><option value="deposit">Deposits</option><option value="withdrawal">Withdrawals</option><option value="subscription">Premium subscriptions</option></select>
    <select aria-label="Request status" value={status} onChange={e=>setStatus(e.target.value)}><option value="all">All statuses</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="cancelled">Cancelled</option></select>
   </div>{queue(status==='pending'?sorted(walletRows):walletRows,'No matching wallet requests.')}</section>}
  {view==='members'&&<section className="box">
   <div className="heading between"><h2>Member records · {members.length}</h2>{filterBar}</div>
   <div className="list">{filteredMembers.map(m=><button className="row member" key={m.id} onClick={()=>member(m.id)}>
    {person(m.id)}<span className="cell"><small>Active bots</small><b>{m.active}</b></span>
    <span className="right"><b>{money(m.available)}</b><small>Available</small></span><ChevronRight/></button>)}
    {!filteredMembers.length&&<Empty>{search?'No matching members.':'Members appear here when they sign in with ChatGPT from the simulator.'}</Empty>}</div></section>}
  {view==='bots'&&<>
   <section className="box bot-info">
    <h2>Bot subscriptions</h2>
    <small>Each subscription costs 70% of the selected bot’s base price and doubles that bot’s displayed interest rate for the configured duration. An active bot subscription also unlocks the configured CPU capacity limit. Members pay from their available wallet balance; the server validates and deducts the price.</small>
    <form className="premium-settings" onSubmit={savePremiumSettings}>
     <label>Duration (days)<input required name="duration_days" type="number" min="1" max="3650" step="1" defaultValue={d.premiumSettings.duration_days} key={'duration-'+d.premiumSettings.updated_at}/></label>
     <label>CPU capacity limit (%)<input required name="capacity_limit" type="number" min="51" max="100" step="1" defaultValue={d.premiumSettings.capacity_limit} key={'capacity-'+d.premiumSettings.updated_at}/></label>
     <button className="primary" type="submit" disabled={busy}>{busy?'Saving…':'Save subscription settings'}</button>
    </form>
    {formError&&<p className="warning" role="alert">{formError}</p>}
    <small>The 70% fee is calculated from each bot’s server-side base price. Performance and credits are not mining income or purchase guarantees.</small>
   </section>
   <div className="box bot-info"><h2>{sum(members,'active')} active bots</h2><small>Grant a complimentary bot or activate one using the member’s virtual balance. Each activation runs for 60 days.</small>
   {!members.length&&<p>A synced member is required for activation.</p>}</div>
   <div className="catalog">{d.names.map((name:string,i:number)=><article key={name} className="box bot">
    <div className={'portrait p'+i}><span>L{i+1}</span><img src={'/bots/'+photos[i]+'.webp'} alt=""/></div>
    <div className="between"><h3>{name}</h3><b>{money(d.costs[i]*100)}</b></div>
    <small>{d.counts[i]} active</small>
    <button disabled={!members.length} onClick={()=>show('grant','',i)}>Grant or activate<ArrowRight/></button>
   </article>)}</div></>}
  {view==='qrs'&&<section className="box">
    <div className="heading"><h2>Saved payment QR options</h2></div>
    <div className="qr-library-intro"><small>Save labeled QR codes here, then select one when responding to a pending payment request. QR images are stored privately and are only visible to administrators and the member receiving a request.</small></div>
    <form className="qr-library-form" onSubmit={savePaymentQr}>
     <label>Option label<input required name="name" maxLength={80} placeholder="e.g. InstaPay · Main account"/></label>
     <label>QR image<input required type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={e=>{setQrOptionFile(e.target.files?.[0]||null);setFormError('')}}/></label>
     <small>PNG, JPG or WebP up to 2 MB. Use a clear QR image and a label that helps you identify its payment destination.</small>
     <button className="primary" type="submit" disabled={busy||!qrOptionFile}>{busy?'Saving…':'Add saved QR code'}</button>
    </form>
    {formError&&<p className="warning" role="alert">{formError}</p>}
    <div className="qr-library-list">{d.paymentQrs.length?d.paymentQrs.map((qr:Row)=><article className="box qr-library-card" key={qr.id}>
     <img src={'/api/fleet?view=payment-qr&id='+encodeURIComponent(qr.id)} alt={qr.name+' QR code'}/>
     <div className="grow"><b>{qr.name}</b><small>{date(new Date(qr.created_at).getTime())}</small><Status state={qr.active?'active':'cancelled'}/></div>
     <button disabled={busy} onClick={()=>void setPaymentQrActive(qr)}>{qr.active?'Pause option':'Enable option'}</button>
    </article>):<Empty>No saved QR options yet. Add one above.</Empty>}</div>
  </section>}
  {(view==='audit'||alerts)&&<>
   {alerts&&<DevicePush k={d.key}/>}
   <section className="box"><div className="heading between"><h2>{alerts?'Inbox · '+d.unread+' unread':'Account activity'}</h2>{alerts?<button disabled={!d.unread} onClick={markRead}><CheckCheck/>Mark all read</button>:null}</div>
    <div className="filters">{filterBar}<small>Search loaded entries</small></div>
    {events(history.filter(r=>matches(r.member,r.actor,r.description,r.role,r.action,r.ref,r.seq)),alerts)}
    {!end&&history.length>=75&&<div className="filters"><button onClick={fetchOlder} disabled={older}>Load older entries</button></div>}
   </section></>}
  </main>
  {open&&<Sheet key={sheet+open.key} title={sheet==='receipt'&&open.request?.qr_required?'Payment QR request':({member:'Member record',adjust:'Adjust balance',grant:'Activate a bot',receipt:'Request receipt'} as Row)[sheet]} close={close}>
   {sheet==='member'&&detail&&<>
    {person(detail.id)}
    <p className="meta">Joined {date(detail.created)}<br/>Last sign-in {date(detail.login)}<br/>Pilot ID {detail.licence}</p>
    <div className="ledger">{['available','held','invested'].map(k=><div key={k}><small className="cap">{k}</small><b>{money(detail[k])}</b></div>)}</div>
    <div className="shortcuts"><button className="primary" onClick={()=>show('adjust',detail.id)}>Adjust balance</button><button onClick={()=>show('grant',detail.id)}>Activate bot</button></div>
    <div className="tabs">{['Transactions','Sign-ins','Requests','Bots'].map(t=><button key={t} aria-pressed={t===tab} onClick={()=>setTab(t)}>{t}</button>)}</div>
    {tab==='Transactions'&&detail.transactions.map((t:Row,i:number)=><div className="line between" key={i}><span>{t.label}<small>{date(t.at)}</small></span><b>{money(t.amount)}</b></div>)}
    {tab==='Sign-ins'&&detail.signins.map((t:Row,i:number)=><div className="line between" key={i}><b>{t.action}</b><small>{date(t.at)}</small></div>)}
    {tab==='Requests'&&queue(detail.requests,'No wallet requests.')}
    {tab==='Bots'&&(detail.fleet.length?detail.fleet.map((b:Row)=><div key={b.unit} className="line between"><span>{d.names[b.i]} · {b.granted?'Granted':'Paid'}<small>{date(b.activated)}</small></span><b>{Math.max(0,60+b.start-d.day)} days left</b></div>):<Empty>No bots yet.</Empty>)}
   </>}
   {sheet==='member'&&!detail&&!formError&&<p>Loading member…</p>}
   {sheet==='receipt'&&account&&<>
    {person(account.id)}
    <div className="slip">
     <div className="between"><h3 className="cap">{open.request.kind}</h3><Status state={open.request.status}/></div>
     <strong>{money(open.request.amount)}</strong><small>Virtual credits · {open.request.channel}</small>
     {open.request.account_number&&<small>Account number · {open.request.account_number}</small>}
     <p>Submitted {date(open.request.created)}</p><small>Ref {open.request.id}</small>
     {open.request.note&&<p>{open.request.note}</p>}
     {open.request.reviewed&&<p>Reviewed {date(open.request.reviewed)}<br/>{open.request.reason}</p>}
     {open.request.attached?<a target="_blank" rel="noreferrer" href={'/api/fleet?view=receipt&id='+open.request.id}><img alt={open.request.kind==='subscription'?'Open payment proof':'Open attached receipt'} src={'/api/fleet?view=receipt&id='+open.request.id}/>Open {open.request.kind==='subscription'?'payment proof':'full receipt'}</a>:<small>No attachment</small>}
     {open.request.kind==='subscription'&&<small>{open.request.confirmed?'Member submitted payment proof.':'Awaiting member payment proof.'} · {open.request.subscription_days} days · {open.request.subscription_capacity}% CPU capacity</small>}
     {qrPayment&&<div className="qr-admin">
      {open.request.qr_uploaded
       ?<><img src={'/api/fleet?view=qr&id='+open.request.id} alt="Uploaded payment QR preview"/><small>QR uploaded · {open.request.kind==='subscription'?'Waiting for payment proof':'Ready for admin approval'}</small></>
       :open.request.status==='pending'
        ?<><label>Upload a QR for this request<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={e=>{setQrFile(e.target.files?.[0]||null);setFormError('')}}/></label>
         <small>PNG, JPG or WebP up to 2 MB. QR preview only; payment is handled outside this app.</small>
         {qrFile&&<button type="button" className="primary" disabled={busy} onClick={()=>void uploadQr()}>{busy?'Uploading…':'Upload QR to user'}</button>}
         {activePaymentQrs.length>0&&<><label>Saved QR option<select aria-label="Saved payment QR option" value={activePaymentQrs.find((qr:Row)=>qr.id===selectedQr)?.id||activePaymentQrs[0].id} disabled={busy} onChange={e=>setSelectedQr(e.target.value)}>
          {activePaymentQrs.map((qr:Row)=><option key={qr.id} value={qr.id}>{qr.name}</option>)}
         </select></label><button type="button" className="qr-default" disabled={busy} onClick={()=>void uploadQr(false,activePaymentQrs.find((qr:Row)=>qr.id===selectedQr)?.id||activePaymentQrs[0].id)}>{busy?'Sending…':'Send selected QR to user'}</button></>}
         <button type="button" className="qr-default" disabled={busy} onClick={()=>go('qrs')}><QrCode/>Add or manage saved QR codes</button>
         {open.request.channel==='InstaPay'&&<button type="button" className="qr-default" disabled={busy} onClick={()=>void uploadQr(true)}>{busy?'Sending…':'Use my InstaPay QR'}</button>}</>
        :<small>No QR upload is needed for this closed request.</small>}
     </div>}
    </div>
    <button className="text" onClick={()=>member(account.id)}>View member <ArrowRight/></button>
   </>}
   {(sheet==='adjust'||sheet==='grant'||(sheet==='receipt'&&open.request.status==='pending'))&&
    <form onSubmit={submit}>
     {sheet!=='receipt'&&<label>Member<select required value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Select a member</option>
      {open.accounts.map((m:Row)=><option value={m.id} key={m.id}>{m.name} · {m.email}</option>)}</select></label>}
     {account&&!qrPayment&&<div className="line between"><span>Available {money(account.available)}</span><span>Held {money(account.held)}</span></div>}
     {sheet==='adjust'&&<><label>Operation<select value={direction} onChange={e=>setDirection(e.target.value)}><option value="credit">Credit</option><option value="deduct">Deduct</option></select></label>
      <label>Virtual amount<input required type="number" inputMode="decimal" name="amount" placeholder="0.00" min="0.01" max="1000000" step="0.01"/></label></>}
     {sheet==='grant'&&<>
      <label>Bot<select value={choice} onChange={e=>setChoice(Number(e.target.value))}>{d.names.map((name:string,i:number)=><option key={name} value={i}>L{i+1} · {name}</option>)}</select></label>
      <label>Activation method<select value={funding} onChange={e=>setFunding(e.target.value)}><option value="free">Complimentary grant</option><option value="wallet">Use member balance · {money(d.costs[choice]*100)}</option></select></label>
      <small>{funding==='free'?'No charge to the member.':money(d.costs[choice]*100)+' will be deducted.'} 60-day activation.</small></>}
     {sheet==='receipt'
      ?qrPayment
       ?<div className="cluster">
        <button type="submit" className="primary" value="approved" disabled={busy||!open.request.qr_uploaded||!subscriptionProofReady}>{busy?'Approving…':'Approve'}</button>
        <button type="submit" className="cancel" value="cancelled" disabled={busy}>{busy?'Cancelling…':'Cancel request'}</button>
       </div>
       :<><label>Review note for member (required to reject)<textarea name="reason" maxLength={240} rows={3}/></label>
        <div className="cluster"><button type="submit" className="primary" value="approved" disabled={busy}>Approve</button>
        <button type="submit" className="danger" value="rejected" disabled={busy}>Reject</button>
        <button type="submit" className="cancel" value="cancelled" disabled={busy}>Cancel request</button></div></>
      :<><label>Reason for the audit log<textarea required minLength={3} name="reason" maxLength={240} rows={3}/></label>
       <button disabled={busy||!account} type="submit" className="primary">{busy?'Saving…':sheet==='grant'?'Review activation':'Review adjustment'}</button></>}
    </form>}
   {formError&&<><p className="warning" role="alert"><CircleAlert/>{formError}</p>
    {account&&<button disabled={busy} onClick={()=>member(account.id)}><RefreshCw/>Review current member record</button>}</>}
  </Sheet>}
 </div>
}
