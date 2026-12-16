// Hosted profiles use only the authenticated API. The browser stores display
// preferences, never authority, balances, passwords, or copies of member records.
const synced=(()=>{
 const flag='fleet.synced', signin='/signin-with-chatgpt?return_to=%2F%3Fsync%3D1'
 const escape=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
 const date=n=>new Date(n).toLocaleString('en-PH',{timeZone:'Asia/Manila',dateStyle:'medium',timeStyle:'short'})
 let data=null,busy=false,reading=false,counter=0
 const get=k=>{try{return sessionStorage.getItem(k)}catch{return null}}
 const put=(k,v)=>{try{v?sessionStorage.setItem(k,v):sessionStorage.removeItem(k)}catch{}}
 const shouldStart=()=>new URLSearchParams(location.search).get('sync')==='1'||!!get(flag)
 function save(pilot){put('fleet.ui.'+data.id,JSON.stringify({read:!!pilot.read,hideBalance:!!pilot.hideBalance}))}
 function leave(){
  data=null;put(flag,'');location.assign('/signout-with-chatgpt?return_to=%2F')
 }
 function showFailure(message){
  data=null;put(flag,'');s=null
  modal.close()
  document.body.classList.remove('detail','condensed','profile-view')
  document.body.classList.add('account-page')
  $('header').innerHTML=$('nav').innerHTML=''
  $('main').innerHTML='<section class="sync-login"><h2>Synced account</h2><p>'+escape(message)+'</p><a target="_top" href="'+signin+'">Sign in with ChatGPT</a><a href="/">Return to login</a></section>'
 }
 async function api(suffix='',body){
  const opts={cache:'no-store',credentials:'same-origin'}
  if(body)Object.assign(opts,{method:'POST',headers:{'Content-Type':'application/json','X-Fleet-Request':'1'},body:JSON.stringify({key:crypto.randomUUID(),...body})})
  const response=await fetch('/api/fleet'+suffix,opts)
  const value=await response.json().catch(()=>({error:'Unable to load your fleet.'}))
  if(!response.ok||value.error)throw Object.assign(Error(value.error||'Please try again.'),{status:response.status})
  return value
 }
 async function load(force){
  const stamp=++counter
  const latest=await api('?view=mine'+(!force&&data?'&revision='+[data.id,data.version,data.day].join('-'):''))
  if(stamp!==counter||latest.unchanged)return false
  if((data&&latest.id!==data.id)||(!data&&get(flag)&&get(flag)!==latest.id))throw Object.assign(Error('Your signed-in account changed. Sign in again.'),{status:401})
  data=latest
  put(flag,data.id)
  s=data.pilot
  try{const prefs=JSON.parse(get('fleet.ui.'+data.id));s.read=!!prefs?.read;s.hideBalance=!!prefs?.hideBalance}catch{}
  return true
 }
 async function connect(){
  if(busy)return
  busy=true
  $('main').innerHTML='<section class="sync-login" role="status">Opening your fleet…</section>'
  try{
   if(new URLSearchParams(location.search).get('sync')==='1'){
    history.replaceState(null,'',location.pathname+location.hash)
    put(flag,'')
    await api('',{action:'signin'})
    // Switching modes clears only the old auto-login marker.
    try{sessionStorage.removeItem('gridbot.active');localStorage.removeItem('gridbot.active')}catch{}
   }
   await load(true)
   selected=-1;page=period=0
   document.body.classList.remove('account-page')
   $('meta[name="theme-color"]').content='#17181b'
   routeBot()
  }catch(e){showFailure(e.message)}
  finally{busy=false}
 }
 async function refresh(manual=false){
  if(!data||reading||busy||document.hidden)return
  reading=true
  try{
   if(await load(false)){
    render()
    if(modal.open){
     if(modal.classList.contains('wallet-view'))wallet()
     else if(modal.classList.contains('fleet-view'))fleet()
     else if(modal.classList.contains('activity-view'))activity(modal.dataset.filter)
     else if(modal.classList.contains('sync-history'))requests()
     else if(modal.classList.contains('botSheet'))sheet(Number(modal.dataset.bot))
    }
   }
  }catch(e){if(e.status===401||e.status===404)showFailure(e.message);else if(manual)pop('Refresh failed','<p>'+escape(e.message)+'</p>')}
  finally{reading=false}
 }
 async function act(action,args={}){
  if(!data||busy)return
  busy=true;counter++
  const submit=modal.querySelector('button[type=submit]')
  if(submit)submit.disabled=true
  let saved=false
  try{
   const result=await api('',{action,...args,version:data.version,account:data.id})
   saved=true
   await load(true)
   render()
   if(action==='activate')return fleet()
   if(action==='request')return requests()
   if(action==='apply')return pop('Application submitted','<p>Your proposal was submitted for admin review.</p>')
   if(action==='rename'||action==='payout')return modal.close()
   pop(escape(result.action||'Saved'),'<p>'+money((result.value||0)/100)+' added to your virtual wallet.</p>')
  }catch(e){
   if(e.status===401)return showFailure(e.message)
   if(e.status===409){try{await load(true);render()}catch{}}
   const message=saved?'Saved. Refresh your fleet to see the update.':e.status?e.message:'Connection interrupted. Review your activity before retrying.'
   const error=modal.querySelector('.sync-form [role=alert]')
   if(error&&!saved)error.textContent=message
   else pop(saved?'Update saved':'Please check','<p>'+escape(message)+'</p>')
  }finally{busy=false;if(submit)submit.disabled=false}
 }
 function wallet(mode=0,i=-1){
  if(mode)return requestForm(mode===1?'deposit':'withdrawal',i)
  pop('Virtual wallet','<h1>'+money(s.balance)+'</h1><p>'+money(s.held)+' held for withdrawals · No cash value</p>'+
    '<div class="two">'+btn('Top up','wallet(1)','active')+btn('Withdraw','wallet(-1)','stat')+'</div>'+
    btn('Wallet requests','synced.requests()','primary')+btn('Transactions','activity()','link'))
  modal.className='wallet-view'
 }
 function requests(){
  pop('Wallet requests','<p>'+money(s.held)+' held · Virtual credits only</p>'+data.requests.map(r=>
    '<article class="sync-slip"><strong>'+escape(r.kind)+' · '+money(r.amount/100)+'</strong><b>'+escape(r.status)+'</b><small>'+date(r.created)+' · '+escape(r.channel)+'</small>'+
    '<small>Ref '+escape(r.id)+'</small>'+(r.note?'<p>'+escape(r.note)+'</p>':'')+(r.reason?'<p>Review · '+escape(r.reason)+'</p>':'')+'</article>').join('')+
    (data.requests.length?'':'<p>No requests yet.</p>')+btn('Back to wallet','wallet()','link'))
  modal.className='sync-history'
 }
 function form(title,intro,fields,label,fn){
  pop(title,'<p>'+intro+'</p><form class="sync-form">'+fields+'<div role="alert"></div><button type="submit" class="primary">'+label+'</button></form>')
  const f=modal.querySelector('form')
  f.onsubmit=async event=>{
   event.preventDefault()
   const submit=f.querySelector('[type=submit]')
   if(submit.disabled)return
   submit.disabled=true
   try{await fn(new FormData(f))}catch(e){f.querySelector('[role=alert]').textContent=e.message}finally{submit.disabled=false}
  }
 }
 function requestForm(kind,i){
  const deposit=kind==='deposit',channels=deposit?['GCash','Maya','InstaPay']:['GCash','Maya']
  form(deposit?'Request a deposit':'Request a withdrawal',
   (deposit?'The admin reviews your top-up.':'The requested amount is held until review.')+' Virtual credits only. No money is transferred.',
   '<label>Virtual amount<input name="amount" required type="number" inputmode="decimal" min="'+(deposit?300:1)+'" max="'+(deposit?50000:Math.min(100000,s.balance))+'" step=".01" placeholder="'+(deposit?'300 – 50,000':'Available '+money(s.balance))+'" value="'+(deposit?simulator.suggestedTopUp(i,s.balance):'')+'"></label>'+
   '<label>Simulated method<select name="channel">'+channels.map(c=>'<option '+(s.payout===c?'selected':'')+'>'+c+'</option>').join('')+'</select></label>'+
   '<label>Note (optional)<input name="note" maxlength="180" placeholder="For the reviewer"></label>'+
   '<label>Demo receipt (optional)<input type="file" name="file" accept="image/png,image/webp,image/jpeg"></label><small>PNG, JPG or WebP up to 2 MB. Use sample data only. Never upload banking or personal information.</small>',
   'Submit for review',async fields=>{
    const image=fields.get('file')
    if(image.size>2097152)throw Error('Use an image up to 2 MB.')
    const encoded=image.size?await new Promise((ok,fail)=>{
     const reader=new FileReader()
     reader.onload=()=>ok(reader.result);reader.onerror=()=>fail(Error('Couldn’t load the receipt.'))
     reader.readAsDataURL(image)
    }):''
    await act('request',{kind,amount:fields.get('amount'),note:fields.get('note'),channel:fields.get('channel'),image:encoded})
   })
 }
 function applications(){
  form('Franchise applications','Send a sample proposal to the simulator admin. Leave out personal information.',
    '<label>City or area<input required name="city" minlength="2" maxlength="80"></label><label>Proposal<textarea required rows="4" name="proposal" minlength="5" maxlength="800"></textarea></label>',
    'Send application',fields=>act('apply',Object.fromEntries(fields)))
  for(const a of data.applications)modal.insertAdjacentHTML('beforeend','<article class="sync-slip"><b>'+escape(a.city)+'</b><small>Submitted · '+date(a.created)+'</small><p>'+escape(a.proposal)+'</p></article>')
 }
 const entry=()=>'<div class="sync-choice"><a target="_top" href="'+signin+'">Continue with ChatGPT</a><small>Synced profiles share email and activity with the simulator admin.</small></div>'
 function tools(){
  return '<div class="me-group"><div class="sync-tools">'+(data?
     '<strong>Synced account</strong>'+btn('Wallet requests','synced.requests()'):
     '<strong>Device profile</strong><a target="_top" href="'+signin+'">Sign in to a separate synced fleet</a><small>Local credits stay here. Synced profiles share their email and activity with the simulator admin.</small>')+'</div></div>'
 }
 setInterval(()=>refresh(),20000)
 addEventListener('focus',()=>refresh())
 document.addEventListener('visibilitychange',()=>refresh())
 return {shouldStart,connect,leave,save,entry,act,tools,applications,wallet,requests,refresh,get active(){return !!data}}
})()
