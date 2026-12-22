// Hosted profiles use only the authenticated API. The browser stores display
// preferences, never authority, balances, passwords, or copies of member records.
const synced=(()=>{
 const flag='fleet.account', signin='/login'
 const escape=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
 const date=n=>new Date(n).toLocaleString('en-PH',{timeZone:'Asia/Manila',dateStyle:'medium',timeStyle:'short'})
 let data=null,busy=false,reading=false,counter=0,refreshTimer=0,refreshStarted=false,topupAmount='300',pendingTopup=null,cpuPulseTimer=0
 let withdrawalSheetState=null,topupSheetState=null
 function cleanupSheetState(){
  const state=withdrawalSheetState||topupSheetState
  if(!state)return
  document.body.style.overflow=state.previousOverflow
  if(!state.navHidden)document.querySelector('nav')?.classList.remove('nav-scroll-hidden')
  withdrawalSheetState=null
  topupSheetState=null
 }
 document.querySelector('dialog')?.addEventListener('close',()=>{
  cleanupSheetState()
 })
 const get=k=>{try{return sessionStorage.getItem(k)}catch{return null}}
 const put=(k,v)=>{try{v?sessionStorage.setItem(k,v):sessionStorage.removeItem(k)}catch{}}
 function save(pilot){put('fleet.ui.'+data.id,JSON.stringify({read:!!pilot.read,hideBalance:!!pilot.hideBalance}))}
 async function leave(){
  data=null;put(flag,'')
  const token=document.querySelector('meta[name="csrf-token"]')?.content
  try{
   const response=await fetch('/logout',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/x-www-form-urlencoded','X-CSRF-TOKEN':token||'','Accept':'application/json'},body:new URLSearchParams({_token:token||''})})
   if(!response.ok)throw Error('Could not sign out. Reload and try again.')
   location.replace(response.url&&response.url!==location.href?response.url:'/')
  }catch(e){showFailure(e.message||'Could not sign out. Reload and try again.')}
 }
 function showFailure(message,signInRequired=false){
  data=null;put(flag,'');s=null
  modal.close()
  document.body.classList.remove('detail','condensed','profile-view','home-dashboard')
  document.documentElement.classList.remove('home-dashboard')
  document.body.classList.add('account-page')
  $('header').innerHTML=$('nav').innerHTML=''
  const action=signInRequired
   ?'<a target="_top" href="'+signin+'">Sign in again</a>'
   :'<a href="/">Try again</a>'
  $('main').innerHTML='<section class="sync-login"><h2>Could not open your fleet</h2><p>'+escape(message)+'</p>'+action+'</section>'
 }
 async function api(suffix='',body){
  const opts={cache:'no-store',credentials:'same-origin',headers:{'Accept':'application/json'}}
  if(body)Object.assign(opts,{method:'POST',headers:{...opts.headers,'Content-Type':'application/json','X-Fleet-Request':'1','X-CSRF-TOKEN':document.querySelector('meta[name="csrf-token"]')?.content||''},body:JSON.stringify({key:crypto.randomUUID(),...body})})
  const response=await fetch('/api/fleet'+suffix,opts)
  const value=await response.json().catch(()=>({error:'Unable to load your fleet.'}))
  if(!response.ok||value.error)throw Object.assign(Error(value.error||'Please try again.'),{status:response.status})
  return value
 }
 async function preview(slot){
  if(!Number.isSafeInteger(slot)||slot<0)throw Error('Choose a bot.')
  return api('?view=preview&slot='+encodeURIComponent(slot))
 }
 async function transactions(filters={}){
  const query=new URLSearchParams({view:'transactions'})
  for(const [key,value] of Object.entries(filters)){
   if(value!==undefined&&value!==null&&value!=='')query.set(key,String(value))
  }
  return api('?'+query.toString())
 }
 async function load(force){
  const stamp=++counter
  const latest=await api('?view=mine'+(!force&&data?'&revision='+encodeURIComponent(data.revision||''):''))
  if(stamp!==counter||latest.unchanged)return false
  if(data&&latest.id!==data.id)throw Object.assign(Error('Your signed-in account changed. Sign in again.'),{status:401})
  data=latest
  put(flag,data.id)
  s=data.pilot
  s.promotions=Array.isArray(data.promotions)?data.promotions:[]
  try{const prefs=JSON.parse(get('fleet.ui.'+data.id));s.read=!!prefs?.read;s.hideBalance=!!prefs?.hideBalance}catch{}
  return true
 }
 function localProfiles(){
  const profiles=[]
  try{
   for(const key of Object.keys(localStorage)){
    if(!key.startsWith('gridbot.pilot.'))continue
    const raw=localStorage.getItem(key)
    if(!raw)continue
    try{
     const profile=JSON.parse(raw)
     if(!profile||typeof profile!=='object'||!Array.isArray(profile.fleet)||profile.fleet.length>500||!Number.isFinite(Number(profile.balance))||Number(profile.balance)<0)continue
     profiles.push({key,raw,profile})
    }catch(error){console.error('Could not read a saved browser profile.',error)}
   }
  }catch(error){
   console.error('Could not inspect saved browser profiles.',error)
   return null
  }
  return profiles
 }
 let legacyImportCandidates=[]
 function showLegacyImportChoices(){
  if(!legacyImportCandidates.length)return pop('No profiles to review','<p>No saved browser profiles are available to review.</p>')
  const choices=legacyImportCandidates.map((item,index)=>{
   const balance=Number(item.profile.balance)
   return '<div class="legacy-import-choice"><strong>Profile '+(index+1)+'</strong><span>'+money(balance)+'</span><small>'+item.profile.fleet.length+' bots · saved on this browser</small>'+btn('Review','synced.reviewLegacyImport('+index+')','link')+'</div>'
  }).join('')
  pop('Found browser profiles','<p>Your account is the only sign-in now. Choose one old browser profile to import. This one-time import starts only after you confirm.</p><div class="legacy-import-list">'+choices+'</div>'+btn('Not now','synced.dismissLegacyImport()','link'))
 }
 function offerLegacyImport(){
  if(!data||data.pilot.legacyProfileImport||modal.open)return
  const dismissedKey='fleet.legacy-import-dismissed.'+data.id
  if(get(dismissedKey))return
  const profiles=localProfiles()
  if(profiles===null){
   pop('Local profiles unavailable','<p>This browser did not allow access to saved local profiles. Your account is ready; review browser storage settings before trying again.</p>')
   return
  }
  if(!profiles.length)return
  legacyImportCandidates=profiles
  showLegacyImportChoices()
 }
 function dismissLegacyImport(){
  if(data)put('fleet.legacy-import-dismissed.'+data.id,'1')
  legacyImportCandidates=[]
  modal.close()
 }
 function reviewLegacyImport(index){
  const candidate=legacyImportCandidates[index]
  if(!candidate)return
  const profile=candidate.profile
  const balance=Number(profile.balance)
  const botsInProfile=profile.fleet.map(bot=>Number.isInteger(bot?.i)&&bots[bot.i]?bots[bot.i]:'Unknown bot')
  pop('Review browser profile','<p>Reported wallet balance: <strong>'+money(balance)+'</strong></p><p>Bot schedules to add: '+botsInProfile.map(escape).join(', ')+'</p><p>This profile is unverified and can be edited in browser storage. Importing adds its wallet balance and bot schedules to your account. Detailed old activity, referrals, passwords, and recovery codes are not imported. This cannot be undone.</p>'+btn('Import into this account','synced.importLegacyProfile('+index+')','primary')+btn('Back','synced.showLegacyImportChoices()','link'))
 }
 async function importLegacyProfile(index){
  const candidate=legacyImportCandidates[index]
  if(!candidate)return
  let raw
  try{raw=localStorage.getItem(candidate.key)}catch(error){
   console.error('Could not read the selected browser profile.',error)
   return pop('Import unavailable','<p>This browser no longer allows access to the selected profile.</p>')
  }
  if(raw!==candidate.raw){
   const profiles=localProfiles()
   legacyImportCandidates=profiles||[]
   return pop('Profile changed','<p>The saved profile changed after you reviewed it. Review the updated balance and bots before importing.</p>'+btn('Review updated profiles','synced.showLegacyImportChoices()','primary'))
  }
  const profile=candidate.profile
  const payload={
   balance:Number(profile.balance).toFixed(2),
   fleet:profile.fleet.map(bot=>({
    i:bot?.i,
    start:bot?.start,
    last:bot?.last,
    activated:bot?.activated,
    legacyPaid:bot?.legacyPaid,
    paid:bot?.paid,
    lastCreditAt:bot?.lastCreditAt,
    granted:bot?.granted===true,
   })),
  }
  await act('import_legacy_profile',{legacyProfile:payload})
 }
 async function connect(){
  if(busy)return
  busy=true
  startRefresh()
  document.documentElement.dataset.fleetConnectPending='1'
  document.dispatchEvent(new Event('fleet:dashboard-connect-start'))
  $('main').innerHTML='<section class="sync-login" aria-hidden="true"></section>'
  try{
   if(new URLSearchParams(location.search).has('sync')){
    history.replaceState(null,'',location.pathname+location.hash)
   }
   put(flag,'')
   try{await load(true)}catch(error){
    if(error.status!==404)throw error
    await api('',{action:'signin'})
    await load(true)
   }
   selected=-1;page=period=0
   document.body.classList.remove('account-page')
   $('meta[name="theme-color"]').content='#141519'
   routeBot()
   window.fleetProfile.promptAfterLogin()
   if(modal.open)modal.addEventListener('close',offerLegacyImport,{once:true})
   else offerLegacyImport()
   document.body.classList.add('auth-dashboard-ready')
   document.documentElement.dataset.fleetReady='true'
   document.dispatchEvent(new Event('fleet:dashboard-ready'))
  }catch(e){
   showFailure(e.message,e.status===401)
   document.body.classList.add('auth-dashboard-ready')
   document.documentElement.dataset.fleetFailed='true'
   document.dispatchEvent(new Event('fleet:dashboard-error'))
  }
  finally{busy=false}
 }
 async function refresh(manual=false){
  if(!data||reading||busy||document.hidden)return
  reading=true
  try{
   if(await load(false)){
    render()
    if(modal.open){
     if(modal.classList.contains('topup-wait'))topupWaiting(modal.dataset.request)
     else if(modal.classList.contains('premium-wait'))premiumWaiting(modal.dataset.request)
     else {
      const balance=modal.querySelector('[data-balance]')
      if(balance)balance.textContent=money(s.balance)
     }
    }
   }
  }catch(e){if(e.status===401||e.status===404)showFailure(e.message,e.status===401);else if(manual)pop('Refresh failed','<p>'+escape(e.message)+'</p>')}
  finally{reading=false}
 }
 function scheduleRefresh(){
  clearTimeout(refreshTimer)
  const delay=!document.hidden&&modal.open&&(modal.classList.contains('topup-wait')||modal.classList.contains('premium-wait'))?3000:20000
  refreshTimer=setTimeout(async()=>{await refresh();scheduleRefresh()},delay)
 }
 function startRefresh(){
  if(refreshStarted)return
  refreshStarted=true
  modal.addEventListener('close',scheduleRefresh)
  addEventListener('focus',()=>refresh())
  document.addEventListener('visibilitychange',()=>refresh())
  scheduleRefresh()
 }
 async function act(action,args={},afterRequest=null){
  if(!data||busy)return
  busy=true;counter++
  const submit=modal.querySelector('button[type=submit]')
  const submitText=submit?.textContent
  if(submit){submit.disabled=true;submit.textContent='Saving…';submit.setAttribute('aria-busy','true')}
  let saved=false
  try{
   const result=await api('',{action,...args,version:data.version,account:data.id})
   saved=true
   await load(true)
   render()
   if(action==='import_legacy_profile'){
    legacyImportCandidates=[]
    return pop('Profile imported','<p>'+money((result.value||0)/100)+' in reported local balance and '+(result.botCount||0)+' bot schedules were added to your account. The imported values are unverified.</p>')
   }
   if(action==='claim')return checkin()
   if(action==='activate')return fleet()
   if(action==='request')return afterRequest?afterRequest(result.ref):args.kind==='deposit'?topupHistory():requests()
   if(action==='request_premium')return premiumWaiting(result.ref)
   if(action==='subscribe_bot'){
    const expires=s.premiumUntil?' until '+escape(date(s.premiumUntil)):''
    return pop('Bot subscription active','<p>'+money(Math.abs(Number(result.value)||0)/100)+' was deducted from your available balance. The selected bot’s displayed interest rate is doubled while its subscription is active'+expires+'. Premium CPU capacity is available, but your selected CPU capacity stays unchanged until you adjust it.</p>')
   }
   if(action==='purchase_premium'){
    const expires=s.premiumUntil?' until '+escape(date(s.premiumUntil)):''
    return pop('Premium activated','<p>'+money(Math.abs(Number(result.value)||0)/100)+' was deducted from your wallet. Your subscription is active'+expires+'.</p>')
   }
   if(action==='confirm_premium')return premiumWaiting(args.request)
   if(action==='cancel_premium')return openPremium()
   if(action==='set_cpu_capacity')return
   if(action==='cancel_topup')return topupForm(true)
   if(action==='apply')return pop('Application submitted','<p>Your proposal was submitted for admin review.</p>')
   if(action==='rename'||action==='payout')return modal.close()
   pop(escape(result.action||'Saved'),'<p>'+money((result.value||0)/100)+' added to your ZEC wallet.</p>')
  }catch(e){
   if(e.status===401)return showFailure(e.message)
   if(e.status===409){try{await load(true);render()}catch{}}
   const message=saved?'Saved. Refresh your fleet to see the update.':e.status?e.message:'Connection interrupted. Review your activity before retrying.'
   const error=modal.querySelector('.sync-form [role=alert]')
   if(error&&!saved)error.textContent=message
   else pop(saved?'Update saved':'Please check','<p>'+escape(message)+'</p>')
  }finally{busy=false;if(submit){submit.disabled=false;submit.textContent=submitText||'Try again';submit.removeAttribute('aria-busy')}}
 }
 function leaveWallet(){
  if(modal.classList.contains('wallet-matched-view'))modal.close()
 }
 function wallet(mode=0,i=-1){
  if(mode===1)return topupForm()
  if(mode===-1)return requestForm('withdrawal',i)
  panel('wallet-matched-view',`<div class="wallet-matched-screen">
   <div class="wallet-drag-handle" aria-hidden="true"></div>
   <header class="wallet-matched-header">
    <button type="button" class="wallet-matched-back" aria-label="Back" onclick="synced.leaveWallet()">‹</button>
    <h2>Wallet</h2>
    <button type="button" class="wallet-matched-close" aria-label="Close" onclick="modal.close()">✕</button>
   </header>
   <nav class="wallet-matched-tabs" role="tablist" aria-label="Wallet action">
    <button type="button" role="tab" aria-selected="true" class="is-active" onclick="synced.leaveWallet();synced.topupForm()">Top up</button>
    <button type="button" role="tab" aria-selected="false" onclick="synced.leaveWallet();synced.wallet(-1)">Withdraw</button>
   </nav>
   <section class="wallet-matched-card" aria-label="ZEC equivalent of PHP wallet balance">
    <img src="card%20wallet.png?v=wallet-3" alt="" aria-hidden="true">
    <strong data-zec-php="${s.balance}">${window.fleetZecRate.format(s.balance)}</strong>
    <div><span>ZEC</span><b data-zec-php="${s.balance}">${window.fleetZecRate.format(s.balance)}</b></div>
   </section>
   <p class="wallet-matched-held">${money(s.held)} held for withdrawals</p>
   <div class="wallet-matched-actions">
    ${btn('Top up','synced.leaveWallet();synced.topupForm()','primary')}
    ${btn('Withdraw','synced.leaveWallet();synced.wallet(-1)','wallet-matched-withdraw')}
   </div>
   <div class="wallet-matched-links">
    ${btn('Wallet requests','synced.requests()','link')}
    ${btn('Transactions','activity()','link')}
   </div>
  </div>`)
  modal.classList.add('is-open')
  window.fleetZecRate.refresh()
 }
 function creditHeader(title,action){
  return '<div class="row credit-header"><button class="backCredit" aria-label="Back" onclick="'+action+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 5l-7 7 7 7"/></svg></button><h2>'+title+'</h2><button class="link credit-close" type="button" aria-label="Close" onclick="synced.closeTopup()">✕</button></div>'
 }
 function topupForm(preserve=false){
  if(preserve&&pendingTopup)topupAmount=pendingTopup.amount
  else if(!preserve)topupAmount='300'
  pendingTopup=null
  const quick=[300,800,1500,3000,5000,8000]
  showTopupSheet(`<div class="topup-sheet">
   <div class="topup-drag-handle" aria-hidden="true"></div>
   ${creditHeader('Top up','synced.wallet()')}
   <div class="row credit-tools"><small>Balance ${money(s.balance)}</small>${btn('Top-up history','synced.topupHistory()','link')}</div>
   <section class="center amount-card">
    <label for="credits">ZEC credits</label>
    <div class="entry">₱<input id="credits" aria-label="ZEC credit amount" inputmode="none" placeholder="0" autocomplete="off" aria-describedby="limits"></div>
    <small id="limits" aria-live="polite"></small>
    <div class="quick">${quick.map(n=>btn('₱'+n.toLocaleString('en-US'),'synced.setTopupAmount('+n+')')).join('')}</div>
    <div class="payment-options" role="radiogroup" aria-label="Payment option">
     <button type="button" class="payment-option is-selected" role="radio" aria-checked="true" data-payment="InstaPay" title="InstaPay">
      <img src="Payment-Icons/Color/instapay.svg" alt="InstaPay">
     </button>
     <button type="button" class="payment-option" role="radio" aria-checked="false" aria-disabled="true" title="Visa" disabled>
      <img src="Payment-Icons/Color/visa.svg" alt="Visa">
     </button>
     <button type="button" class="payment-option" role="radio" aria-checked="false" aria-disabled="true" title="PayPal" disabled>
      <img src="Payment-Icons/Color/paypal.svg" alt="PayPal">
     </button>
     <button type="button" class="payment-option" role="radio" aria-checked="false" aria-disabled="true" title="Apple Pay" disabled>
      <img src="Payment-Icons/Color/apple-pay.svg" alt="Apple Pay">
     </button>
     <button type="button" class="payment-option" role="radio" aria-checked="false" aria-disabled="true" title="Google Pay" disabled>
      <img src="Payment-Icons/Color/google-pay.svg" alt="Google Pay">
     </button>
     <button type="button" class="payment-option" role="radio" aria-checked="false" aria-disabled="true" title="Venmo" disabled>
      <img src="Payment-Icons/Color/venmo.svg" alt="Venmo">
     </button>
    </div>
     <p class="payment-option-notice" role="status" aria-live="polite"></p>
   </section>
   <div class="keys">${[1,2,3,4,5,6,7,8,9,'.',0,'⌫'].map((value,index)=>btn(value,'synced.topupDigit('+index+')')).join('')}</div>
   ${btn('Review top-up','synced.reviewTopup()','primary')}
  </div>`)
  const field=modal.querySelector('#credits')
  field.value=topupAmount
  field.oninput=()=>setTopupAmount(field.value,true)
  field.onkeydown=event=>{if(event.key==='Enter')reviewTopup()}
  modal.querySelector('.keys button:last-child').setAttribute('aria-label','Delete digit')
  setTopupAmount(topupAmount)
  modal.querySelectorAll('.payment-option:not([data-payment="InstaPay"])').forEach(button=>{
   button.disabled=false
   button.setAttribute('aria-disabled','false')
   button.addEventListener('click',()=>{
    const instaPay=modal.querySelector('[data-payment="InstaPay"]')
    modal.querySelectorAll('.payment-option').forEach(option=>option.classList.remove('is-selected'))
    instaPay?.classList.add('is-selected')
    modal.querySelectorAll('.payment-option').forEach(option=>{
     option.setAttribute('aria-checked',String(option===instaPay))
    })
    const notice=modal.querySelector('.payment-option-notice')
    if(notice)notice.textContent='Not available in your country/region'
   })
  })
 }
 function setTopupAmount(value,typed=false){
  const text=String(value).replace(/^0+(?=\d)/,'').replace(/^\./,'0.')
  const valid=text===''||/^\d{1,5}(\.\d{0,2})?$/.test(text)
  topupAmount=valid?text:''
  const field=modal.querySelector('#credits')
  if(!field)return
  if(!typed||valid)field.value=valid?topupAmount:''
  field.style.width=Math.min(8,Math.max(1.2,field.value.length+.12))+'ch'
  const allowed=simulator.validAmount(topupAmount)
  field.setAttribute('aria-invalid',String(!allowed&&field.value!==''))
  modal.querySelector('.primary').disabled=!allowed
  const hint=modal.querySelector('#limits')
  hint.textContent=!valid?'Use up to five digits and two decimal places.':Number(topupAmount)>50000?'Maximum ₱50,000':Number(topupAmount)>0&&Number(topupAmount)<300?'Minimum ₱300':'₱300 to ₱50,000'
  hint.classList.toggle('shortfall',!allowed&&field.value!=='')
 }
 function topupDigit(index){
  const field=modal.querySelector('#credits')
  const current=field.value
  if(index===11)return setTopupAmount(current.slice(0,-1))
  const digit='123456789.0'[index]
  if(!/^\d{0,5}(\.\d{0,2})?$/.test(current+digit))return
  setTopupAmount(current+digit)
 }
 async function reviewTopup(){
  if(!simulator.validAmount(topupAmount))return
  pendingTopup={amount:topupAmount,channel:'InstaPay'}
  const amount=Number(pendingTopup.amount)
  showTopupSheet(`<div class="topup-sheet">
   <div class="topup-drag-handle" aria-hidden="true"></div>
   ${creditHeader('Review top-up','synced.topupForm(true)')}
   <section class="topup-confirm-card">
    <small>Top-up amount</small>
    <h1>${money(amount)}</h1>
    <div class="topup-confirm-row"><span>Payment method</span><strong>InstaPay</strong></div>
    <div class="topup-confirm-row"><span>Balance after approval</span><strong>${money(s.balance+amount)}</strong></div>
   </section>
   <p class="topup-confirm-note" role="status">Submitting creates a request for admin review. Your balance changes only after approval.</p>
   ${btn('Submit for review','synced.confirmTopupRequest()','primary')}
  </div>`)
 }
 async function confirmTopupRequest(){
  if(!pendingTopup||!simulator.validAmount(pendingTopup.amount))return
  const {amount,channel}=pendingTopup,button=modal.querySelector('.primary')
  if(button)button.disabled=true
  await act('request',{kind:'deposit',amount,channel,note:''},topupWaiting)
  if(button?.isConnected)button.disabled=false
 }
 function showApprovedTopup(request){
  pendingTopup=null
  if(!modal.open)return
  if(modal.dataset.request===request.id&&
    (modal.classList.contains('topup-approval-loading')||modal.classList.contains('topup-success')))return
  modal.dataset.request=request.id
  const amount=request.amount/100
  panel('credit synced-credit review topup-approval-loading',
   '<section class="center"><span class="qr-spinner" role="status" aria-label="Confirming approval"></span><h2>Confirming approval</h2><p>Updating your zec wallet…</p></section>')
  setTimeout(()=>{
   if(!modal.open||modal.dataset.request!==request.id||!modal.classList.contains('topup-approval-loading'))return
   panel('credit synced-credit review credit-success topup-success',
    '<div class="row credit-header"><h2>Top-up complete</h2><button class="link" aria-label="Close" onclick="modal.close()">✕</button></div>'+
    '<section class="center"><div class="success-mark"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5"><path d="M5 12l5 5L20 7"/></svg></div>'+
    '<h2>Top-up approved</h2><h1 class="green">+'+money(amount)+'</h1><p>ZEC credits added to your wallet.</p>'+
    '<div class="priceBox">'+row('<small>New balance</small>','<b>'+money(s.balance)+'</b>')+'</div></section>'+
    btn('Done','modal.close()','primary'))
   setTimeout(()=>{
    if(modal.open&&modal.dataset.request===request.id&&modal.classList.contains('topup-success'))modal.close()
   },2000)
  },1000)
 }
 function topupWaiting(id){
  const request=data.requests.find(item=>item.id===id)
  if(!request)return pop('Top-up request unavailable','<p>Refresh your wallet history and try again.</p>')
  if(request.status==='approved'){
   showApprovedTopup(request)
   return
  }
  const ready=!!request.qr_uploaded,pending=request.status==='pending'
  const title=request.status==='rejected'?'Top-up declined':'Review top-up'
  const state=request.status==='rejected'
    ?'<p role="status">This request was declined.'+(request.reason?' '+escape(request.reason):'')+'</p>'
    :request.status==='cancelled'
     ?'<p role="status">This request was cancelled.</p>'
     :'<p class="qr-waiting" role="status">Processing</p>'
  const qr=ready
   ?'<div class="topup-qr"><img src="/api/fleet?view=qr&id='+encodeURIComponent(request.id)+'" alt="QR preview uploaded by the admin"></div>'
   :'<div class="topup-qr qr-loading" aria-label="Waiting for QR code"><span class="qr-spinner" aria-hidden="true"></span></div>'
  const balances=pending
   ?'<div class="priceBox">'+row('<small>Current balance</small>','<b>'+money(s.balance)+'</b>')+
    row('<small>After approval</small>','<b>'+money(s.balance+request.amount/100)+'</b>')+'</div>'
   :'<div class="priceBox">'+row('<small>Current balance</small>','<b>'+money(s.balance)+'</b>')+'</div>'
  panel('credit synced-credit review topup-wait','<div class="row credit-header"><h2>'+title+'</h2><button class="link" aria-label="Close" onclick="modal.close()">✕</button></div>'+
   '<section class="center review-card">'+
    '<span class="context-label">'+escape(request.channel)+' QR preview</span>'+
    '<h1>'+money(request.amount/100)+'</h1>'+qr+state+
    balances+
   '</section>'+
   (pending&&!ready?btn('Edit amount',"synced.cancelTopup('"+request.id+"')",'link revise-credit'):''))
  modal.dataset.request=request.id
  scheduleRefresh()
 }
 async function cancelTopup(id){
  if(!id||busy||!confirm('Cancel this pending request so you can edit the amount?'))return
  await act('cancel_topup',{request:id})
 }
 function pulseCapacityLock(section){
  if(!section)return
  clearTimeout(cpuPulseTimer)
  section.classList.remove('is-locked')
  void section.offsetWidth
  section.classList.add('is-locked')
  cpuPulseTimer=setTimeout(()=>section.classList.remove('is-locked'),1500)
 }
 function cpuClick(event){
  const input=event.currentTarget
  if(!input)return
  const bot=s?.fleet?.find(item=>String(item.unit||'')===String(input.dataset.unit||''))
  const maximum=Number.isInteger(bot?.cpuCapacityLimit)?bot.cpuCapacityLimit:50
  const capacity=Math.max(0,Math.min(100,Math.round(Number(input.value)||0)))
  if(capacity<=maximum)return
  pulseCapacityLock(input.closest('.home-capacity'))
  openPremium(input.dataset.unit)
 }
 function cpuPreview(value,unit){
  const input=document.getElementById('cpu-capacity')
  const output=document.getElementById('cpu-capacity-value')
  if(!input||!output)return
  const bot=s?.fleet?.find(item=>String(item.unit||'')===String(unit||''))
  if(!bot)return
  const capacity=Math.max(0,Math.min(100,Math.round(Number(value)||0)))
  const maximum=Number.isInteger(bot.cpuCapacityLimit)?bot.cpuCapacityLimit:50
  if(capacity>maximum){
   const current=Number.isInteger(bot.cpuCapacity)?bot.cpuCapacity:50
   input.value=String(Math.min(current,maximum))
   const section=input.closest('.home-capacity')
   pulseCapacityLock(section)
   output.value=input.value+'%'
   section?.querySelector('.home-capacity-fill')?.style.setProperty('width',input.value+'%')
   input.setAttribute('aria-valuetext',input.value+'% of '+maximum+'% available')
   if(!bot.subscriptionActive)openPremium(unit)
   return
  }
  output.value=capacity+'%'
  input.closest('.home-capacity')?.querySelector('.home-capacity-fill')?.style.setProperty('width',capacity+'%')
  input.setAttribute('aria-valuetext',capacity+'% of '+maximum+'% available')
 }
 async function setCapacity(value,unit){
  const capacity=Math.max(0,Math.min(100,Math.round(Number(value)||0)))
  const bot=s?.fleet?.find(item=>String(item.unit||'')===String(unit||''))
  if(!bot)return
  const maximum=Number.isInteger(bot.cpuCapacityLimit)?bot.cpuCapacityLimit:50
  if(capacity>maximum){cpuPreview(capacity,unit);return}
  await act('set_cpu_capacity',{capacity,unit})
 }
 function openPremium(preferredUnit){
  if(!data){
   pop('Sign in to subscribe','<p>Sign in to your Zcash account to subscribe to an active bot.</p>')
   return
  }
  const pending=data?.requests?.find(request=>request.kind==='subscription'&&request.status==='pending')
  if(pending)return premiumWaiting(pending.id)
  if(modal.open&&modal.classList.contains('premium-upgrade'))return
  const days=Number(s.premiumDurationDays)||0
  const balance=Number(s.balance)||0
  const percent=Number(s.botSubscriptionPercent)||70
  const bots=s.fleet.filter(bot=>Number.isInteger(bot.i)&&bot.i>=0&&bot.i<simulator.bots.length
   &&Number(bot.paid??Math.max(0,Number(bot.last)-Number(bot.start)))<simulator.term)
  const selected=bots.find(bot=>bot.unit===preferredUnit)||bots.find(bot=>!bot.subscriptionActive)||bots[0]
  const options=bots.map(bot=>`<option value="${escape(bot.unit)}"${bot.subscriptionActive?' disabled':''}${bot===selected?' selected':''}>${escape(simulator.bots[bot.i])} · L${bot.i+1}${bot.subscriptionActive?' · SUBSCRIBED':''}</option>`).join('')
  const plan=bots.length
   ?`<label class="premium-bot-choice">Choose an active bot<select id="premiumBotChoice" onchange="synced.updatePremiumPlan(this.value)">${options}</select></label>
     <div class="premium-plan"><strong data-premium-price>—</strong><span data-premium-output></span></div>
     <button type="button" class="primary" data-premium-buy onclick="synced.buyBotSubscription(this.dataset.unit)"${selected?'':' disabled'}>Subscribe to selected bot</button>`
   :'<p>Activate a bot and then you can subscribe to it.</p><button type="button" class="primary" onclick="modal.close();go(1)">Browse bots</button>'
  const selectedStatus=selected?.subscriptionActive
   ?'<span class="premium-active">BOT SUBSCRIPTION ACTIVE</span><p>This bot’s interest boost and CPU unlock remain active until '+escape(date(selected.subscriptionExpiresAt)) +'. CPU capacity is stored separately for each bot.</p>'
   :''
  panel('premium-upgrade','<div class="premium-content">'+
   '<button type="button" class="link" aria-label="Close" onclick="modal.close()">Close</button>'+
   '<h2>'+(selected?.subscriptionActive?'Bot subscription details':'Subscribe to a bot')+'</h2>'+
   selectedStatus+
   '<p>Each bot needs its own subscription for premium benefits. Subscribing to one bot does not upgrade the others; they continue at their standard rate and CPU limit until subscribed. A subscription costs '+percent+'% of that bot’s base price, doubles its displayed daily interest rate for '+days+' days, and unlocks CPU capacity up to '+(Number(s.premiumCapacityLimit)||100)+'% for that bot only.</p>'+
   plan+
   '<div class="premium-wallet-balance"><span>Available wallet balance</span><strong>'+money(balance)+'</strong></div>'+
   (bots.length?'<button type="button" class="link" onclick="synced.topupForm()">Top up wallet</button>':'')+
   '</div>')
  if(selected)updatePremiumPlan(selected.unit)
 }
 function updatePremiumPlan(unit){
  const bot=s?.fleet?.find(item=>item.unit===unit)
  const price=bot&&simulator.cost[bot.i]*Number(s.botSubscriptionPercent||70)
  const priceElement=modal.querySelector('[data-premium-price]')
  const outputElement=modal.querySelector('[data-premium-output]')
  const button=modal.querySelector('[data-premium-buy]')
  if(!bot||!priceElement||!outputElement||!button)return
  const percent=Number(s.botSubscriptionPercent)||70
  const basePrice=simulator.cost[bot.i]
  const baseRate=simulator.rate[bot.i]
  const basePercent=Number(simulator.percent(bot.i).replace('%',''))||0
  priceElement.textContent=money(price/100)
  outputElement.textContent=percent+'% of '+money(basePrice)+' base price · '+basePercent+'% → '+(basePercent*2)+'% interest · '+money(baseRate)+' → '+money(baseRate*2)+' credits/day · '+(Number(s.premiumDurationDays)||0)+' days'
  button.dataset.unit=unit
  button.disabled=bot.subscriptionActive||Math.round((Number(s.balance)||0)*100)<price
  button.textContent=bot.subscriptionActive?'Already subscribed'
   :button.disabled?'Top up wallet first':'Subscribe for '+money(price/100)
 }
 async function buyBotSubscription(unit){
  const bot=s?.fleet?.find(item=>item.unit===unit)
  if(!bot||busy||bot.subscriptionActive)return
  const percent=Number(s.botSubscriptionPercent)||70
  const price=simulator.cost[bot.i]*percent
  const rate=simulator.outputRate(bot)
  if(Math.round((Number(s.balance)||0)*100)<price){
   pop('Top up required','<p>Your available wallet balance is not enough for this bot subscription.</p>'+
    btn('Top up wallet','synced.topupForm()','primary'))
   return
  }
  const question='Subscribe to '+simulator.bots[bot.i]+' for '+money(price/100)+' ('+percent+'% of its '+money(simulator.cost[bot.i])+' base price)? Its displayed daily credit rate will double from '+money(rate)+' to '+money(rate*2)+' for '+(Number(s.premiumDurationDays)||0)+' days. The subscription unlocks up to '+(Number(s.premiumCapacityLimit)||100)+'% CPU capacity for this bot only, without changing its selected CPU capacity.'
  if(!confirm(question))return
  await act('subscribe_bot',{unit})
 }
 function premiumWaiting(id){
  const request=data?.requests?.find(item=>item.id===id&&item.kind==='subscription')
  if(!request)return pop('Premium request unavailable','<p>Refresh your requests and try again.</p>')
  if(modal.open&&modal.classList.contains('premium-wait')&&modal.dataset.request===id&&busy)return
  const active=!!s.premiumActive
  const qr=request.qr_uploaded
   ?'<img class="premium-qr" src="/api/fleet?view=qr&id='+encodeURIComponent(id)+'" alt="Payment QR provided by the administrator">'
   :'<p role="status">Waiting for the administrator to provide payment instructions.</p>'
  let action=''
  if(active||request.status==='approved'){
   action='<span class="premium-active">PREMIUM ACTIVE</span><p>Premium was approved. Capacity up to '+(Number(s.premiumCapacity)||request.subscription_capacity)+'% is unlocked until '+(s.premiumUntil?escape(date(s.premiumUntil)):'your plan expires')+'.</p>'
  }else if(request.status==='pending'&&request.confirmed){
   action='<p role="status">Payment proof submitted. The administrator will review it before Premium is activated.</p>'
  }else if(request.status==='pending'&&request.qr_uploaded){
   action='<label data-request="'+escape(id)+'">Upload payment proof<input type="file" accept="image/png,image/jpeg,image/webp" onchange="synced.submitPremiumProof(this.parentNode.dataset.request,this)"></label>'+
    '<small>PNG, JPG or WebP up to 2 MB. Submit proof only after paying using the administrator’s QR.</small>'+
    '<button type="button" class="primary" data-request="'+escape(id)+'" onclick="synced.cancelPremium(this.dataset.request)">Cancel request</button>'
  }else if(request.status==='pending'){
   action='<button type="button" class="primary" data-request="'+escape(id)+'" onclick="synced.cancelPremium(this.dataset.request)">Cancel request</button>'
  }else{
   action='<p role="status">Request '+escape(request.status)+(request.reason?': '+escape(request.reason):'')+'.</p>'
  }
  panel('premium-upgrade premium-wait','<div class="premium-content">'+
   '<button type="button" class="link" aria-label="Close" onclick="modal.close()">Close</button>'+
   '<h2>Premium payment review</h2>'+
   '<div class="premium-plan"><strong>'+money(request.amount/100)+'</strong><span>'+request.subscription_days+' days · up to '+request.subscription_capacity+'% CPU capacity</span></div>'+
   qr+action+
   '<small>Payment is handled outside this app and reviewed manually by an administrator. This app does not process payments. Performance figures and credits are not actual ZEC mining output or guaranteed earnings.</small>'+
   '</div>')
  modal.dataset.request=id
 }
 async function submitPremiumProof(id,input){
  const file=input?.files?.[0]
  if(!file||busy)return
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>2*1024*1024){
   pop('Invalid payment proof','<p>Choose a PNG, JPG or WebP image up to 2 MB.</p>')
   return
  }
  if(!confirm('Submit this image as payment proof for administrator review?'))return
  try{
   const image=await new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onload=()=>typeof reader.result==='string'?resolve(reader.result):reject(Error('Could not read the payment proof.'))
    reader.onerror=()=>reject(Error('Could not read the payment proof.'))
    reader.readAsDataURL(file)
   })
   await act('confirm_premium',{request:id,image})
  }catch(e){pop('Could not submit proof','<p>'+escape(e.message||'Try again after checking your connection.')+'</p>')}
 }
 async function cancelPremium(id){
  if(!id||busy||!confirm('Cancel this pending Premium request?'))return
  await act('cancel_premium',{request:id})
 }
 async function savePushSubscription(action,subscription){
  if(!data)throw Error('Sign in to manage browser notifications.')
  const saved=subscription?.toJSON()
  return api('',{
   action,
   endpoint:saved?.endpoint||subscription?.endpoint,
   ...(action==='subscribe'?{keys:saved?.keys}:{}),
  })
 }
 function topupHistory(){
  const rows=data.requests.filter(request=>request.kind==='deposit').map(request=>
   '<article class="sync-slip"><strong>'+money(request.amount/100)+' · '+escape(request.channel)+'</strong><b>'+escape(request.status)+'</b>'+
   '<small>'+date(request.created)+' · Ref '+escape(request.id)+'</small>'+
   (request.note?'<p>'+escape(request.note)+'</p>':'')+
   (request.qr_required?'<small>'+(request.qr_uploaded?'QR uploaded · '+(request.status==='pending'?'Awaiting admin approval':escape(request.status)):'Waiting for admin QR')+'</small>':'')+
   (request.qr_required&&request.status==='pending'?btn('Open top-up review',"synced.openTopup('"+request.id+"')",'link'):'')+
   (request.attached?'<small>Receipt attached</small>':'')+'</article>').join('')
  panel('credit synced-credit topup-history',creditHeader('Top-up history','synced.topupForm()')+
   '<p class="topup-history-note">ZEC credits · Manila time</p>'+
   (rows||'<p class="topup-history-empty">No top-up requests yet.</p>'))
 }
 function openTopup(id){topupWaiting(id)}
 async function receiptData(file){
  if(file?.size>2097152)throw Error('Use an image up to 2 MB.')
  if(!file?.size)return ''
  return await new Promise((resolve,reject)=>{
   const reader=new FileReader()
   reader.onload=()=>resolve(reader.result)
   reader.onerror=()=>reject(Error('Could not load the receipt image.'))
   reader.readAsDataURL(file)
  })
 }
 function requests(){
  pop('Wallet requests','<p>'+money(s.held)+' held · ZEC Credits</p>'+data.requests.map(r=>
    '<article class="sync-slip"><strong>'+escape(r.kind)+' · '+money(r.amount/100)+'</strong><b>'+escape(r.status)+'</b><small>'+date(r.created)+' · '+escape(r.channel)+'</small>'+
    '<small>Ref '+escape(r.id)+'</small>'+(r.note?'<p>'+escape(r.note)+'</p>':'')+(r.reason?'<p>Review · '+escape(r.reason)+'</p>':'')+'</article>').join('')+
    (data.requests.length?'':'<p>No requests yet.</p>')+btn('Back to wallet','wallet()','link'))
  modal.className='sync-history'
 }
 function form(title,intro,fields,label,fn){
  pop(title,(intro?'<p>'+intro+'</p>':'')+'<form class="sync-form">'+fields+'<div role="alert"></div><button type="submit" class="primary">'+label+'</button></form>')
  const f=modal.querySelector('form')
  f.onsubmit=async event=>{
   event.preventDefault()
   const submit=f.querySelector('[type=submit]')
   if(submit.disabled)return
   submit.disabled=true
   try{await fn(new FormData(f))}catch(e){f.querySelector('[role=alert]').textContent=e.message}finally{submit.disabled=false}
  }
 }
 function setupWithdrawalSheet(){
  if(withdrawalSheetState)return
  const nav=document.querySelector('nav')
  withdrawalSheetState={
   previousOverflow:document.body.style.overflow,
   navHidden:!!nav?.classList.contains('nav-scroll-hidden'),
   closing:false
  }
  document.body.style.overflow='hidden'
  nav?.classList.add('nav-scroll-hidden')
  modal.classList.add('is-opening')
  requestAnimationFrame(()=>requestAnimationFrame(()=>modal.classList.add('is-open')))
  modal.oncancel=event=>{event.preventDefault();dismissWithdrawal()}
  modal.onpointerdown=event=>{if(event.target===modal)dismissWithdrawal()}
  const closeButton=modal.querySelector('.withdrawal-close')
  if(closeButton)closeButton.onclick=dismissWithdrawal
  const handle=modal.querySelector('.withdrawal-drag-handle')
  let startY=0,dragY=0,dragging=false
  if(handle){
   handle.addEventListener('pointerdown',event=>{
    startY=event.clientY
    dragging=true
    handle.setPointerCapture?.(event.pointerId)
   })
   handle.addEventListener('pointermove',event=>{
    if(!dragging)return
    dragY=Math.max(0,event.clientY-startY)
    modal.querySelector('.withdrawal-screen').style.transform=`translateY(${dragY}px)`
   })
   const finishDrag=()=>{
    if(!dragging)return
    dragging=false
    modal.querySelector('.withdrawal-screen').style.transform=''
    if(dragY>70)dismissWithdrawal()
    dragY=0
   }
   handle.addEventListener('pointerup',finishDrag)
   handle.addEventListener('pointercancel',finishDrag)
  }
 }
 function dismissWithdrawal(){
  if(!withdrawalSheetState||withdrawalSheetState.closing)return
  withdrawalSheetState.closing=true
  modal.classList.remove('is-open')
  setTimeout(()=>{
   modal.close()
   modal.oncancel=null
   modal.onpointerdown=null
   modal.className=''
   cleanupSheetState()
  },320)
 }
 function showWithdrawalSheet(html){
  const build=()=>{
   panel('withdrawal-view',html)
   setupWithdrawalSheet()
  }
  if(modal.open&&modal.classList.contains('wallet-view')){
   modal.classList.add('is-dismissing')
   setTimeout(build,160)
  }else build()
 }
 function setupTopupSheet(){
  if(!topupSheetState){
   const nav=document.querySelector('nav')
   topupSheetState={
    previousOverflow:document.body.style.overflow,
    navHidden:!!nav?.classList.contains('nav-scroll-hidden'),
    closing:false
   }
   document.body.style.overflow='hidden'
   nav?.classList.add('nav-scroll-hidden')
   modal.oncancel=event=>{event.preventDefault();dismissTopupSheet()}
   modal.onpointerdown=event=>{if(event.target===modal)dismissTopupSheet()}
  }
  modal.classList.add('is-opening')
  requestAnimationFrame(()=>requestAnimationFrame(()=>modal.classList.add('is-open')))
  const handle=modal.querySelector('.topup-drag-handle')
  let startY=0,dragY=0,dragging=false
  if(handle){
   handle.addEventListener('pointerdown',event=>{
    startY=event.clientY
    dragging=true
    handle.setPointerCapture?.(event.pointerId)
   })
   handle.addEventListener('pointermove',event=>{
    if(!dragging)return
    dragY=Math.max(0,event.clientY-startY)
    modal.querySelector('.topup-sheet').style.transform=`translateY(${dragY}px)`
   })
   const finishDrag=()=>{
    if(!dragging)return
    dragging=false
    modal.querySelector('.topup-sheet').style.transform=''
    if(dragY>70)dismissTopupSheet()
    dragY=0
   }
   handle.addEventListener('pointerup',finishDrag)
   handle.addEventListener('pointercancel',finishDrag)
  }
 }
 function dismissTopupSheet(){
  if(!topupSheetState||topupSheetState.closing)return
  topupSheetState.closing=true
  modal.classList.remove('is-open')
  setTimeout(()=>{
   modal.close()
   modal.oncancel=null
   modal.onpointerdown=null
   modal.className=''
   cleanupSheetState()
  },320)
 }
 function showTopupSheet(html){
  const build=()=>{
   panel('topup-view synced-credit',html)
   setupTopupSheet()
  }
  if(modal.open&&modal.classList.contains('wallet-view')){
   modal.classList.add('is-dismissing')
   setTimeout(build,160)
  }else build()
 }
 function qr(){
  panel('qr-scanner-view','<div class="qr-scanner-screen">'+
   '<header class="qr-scanner-header"><button type="button" class="qr-scanner-back" aria-label="Back" onclick="modal.close()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/><path d="M20 12H9"/></svg></button>'+
   '<div class="qr-brand"><img src="/logo.png?v=logo-2" alt=""><b>Zcash</b></div><button type="button" class="qr-scanner-flash" aria-label="Toggle flashlight" onclick="synced.toggleQrFlash()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 10-13h-7l1-7Z"/></svg></button></header>'+
   '<main class="qr-scanner-main">'+
   '<h2>Scan a QR code</h2><p>Scan a wallet QR code to get its address.</p>'+
   '<div class="qr-network"><img src="/logo.png?v=logo-2" alt=""><b>Zcash</b><small>ZEC Network</small></div>'+
   '<div class="qr-camera-frame"><video id="qrCamera" autoplay muted playsinline></video>'+
   '<canvas id="qrSnapshot" hidden></canvas><span class="qr-corner tl"></span><span class="qr-corner tr"></span><span class="qr-corner bl"></span><span class="qr-corner br"></span><span class="qr-scan-line" aria-hidden="true"></span>'+
   '<button type="button" class="qr-enable-camera" onclick="synced.enableQrCamera()"><span class="qr-camera-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h-4L8 6H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-3l-2-2Z"/><circle cx="12" cy="12" r="3.5"/></svg></span><b>Enable camera</b><small>Tap to start scanning</small></button>'+
   '<p class="qr-camera-status" role="status" aria-live="polite"></p></div>'+
   '<p class="qr-frame-guide">Position the QR code inside the frame.</p>'+
   '</main><footer class="qr-scanner-actions"><label class="qr-upload-action"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16V4m0 0L7 9m5-5 5 5"/><path d="M20 16.5v2A1.5 1.5 0 0 1 18.5 20h-13A1.5 1.5 0 0 1 4 18.5v-2"/></svg><b>Upload QR</b><input type="file" accept="image/png,image/webp,image/jpeg,image/*" onchange="synced.uploadQrFile(this.files[0])"></label>'+
   '<button type="button" class="qr-show-action" onclick="synced.generateQr()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zm7 0v3m-7 4h3m4-4v4h-4"/></svg><b>Show my QR</b></button></footer>'+
   '</div>')
  modal.addEventListener('close',stopQrCamera,{once:true})
  modal.scrollTop=0
 }
 function generateQr(){
  if(!data)return
  stopQrCamera()
  const referralUrl=new URL('/register',location.origin)
  referralUrl.searchParams.set('invite',data.pilot.referralCode||'')
  const qrUrl=new URL(referralUrl)
  qrUrl.searchParams.set('recipient',String(data.id))
  const payload=qrUrl.toString()
  if(typeof qrcode!=='function'){
   pop('QR unavailable','<p>The QR generator could not load. Refresh the app and try again.</p>')
   modal.className='qr-view'
   return
  }
  let code
  try{
   code=qrcode(0,'M')
   code.addData(payload)
   code.make()
  }catch(error){
   pop('QR unavailable','<p>Could not generate this QR. Refresh and try again.</p>')
   modal.className='qr-view'
   return
  }
  panel('qr-view','<div class="row credit-header"><button class="backCredit" aria-label="Back" onclick="synced.qr()"><span>‹</span></button><h2>My QR</h2><button class="link" aria-label="Close" onclick="modal.close()">✕</button></div>'+
   '<section class="center"><div class="preview-qr">'+code.createSvgTag({scalable:true,title:'Zcash receive and referral QR'})+'</div>'+
   '<p>Opens your referral link on the web, or a send form when scanned in this app.</p><small>Referral code · '+escape(data.pilot.referralCode||'Unavailable')+'</small>'+
   '<button type="button" class="primary qr-copy" onclick="synced.copyQrReferral(this)">Copy referral link</button>'+
   '<input class="qr-referral-link" type="hidden" value="'+escape(referralUrl.toString())+'"></section>')
 }
 async function copyQrReferral(button){
  const url=modal.querySelector('.qr-referral-link')?.value
  if(!url)return
  try{await navigator.clipboard.writeText(url);button.textContent='Copied!'}
  catch{button.textContent=url}
 }
 let qrStream=null,qrScanTimer=0
 function stopQrCamera(){
  clearInterval(qrScanTimer)
  qrScanTimer=0
  qrStream?.getTracks().forEach(track=>track.stop())
  qrStream=null
 }
 async function enableQrCamera(){
  const video=modal.querySelector('#qrCamera')
  const status=modal.querySelector('.qr-camera-status')
  const enableButton=modal.querySelector('.qr-enable-camera')
  if(!video||!status||enableButton?.disabled)return
  if(enableButton)enableButton.disabled=true
  status.textContent='Requesting camera access…'
  modal.querySelector('.qr-camera-frame')?.classList.add('is-requesting')
  try{
   if(!navigator.mediaDevices?.getUserMedia)throw Error('Camera access is unavailable in this browser.')
   qrStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false})
   if(!modal.open){stopQrCamera();return}
   video.srcObject=qrStream
   await video.play()
   const frame=modal.querySelector('.qr-camera-frame')
   frame?.classList.remove('is-requesting')
   frame?.classList.add('is-scanning')
   modal.querySelector('.qr-enable-camera')?.remove()
   status.textContent='Camera ready · scanning'
   if('BarcodeDetector' in window){
    const detector=new BarcodeDetector({formats:['qr_code']})
    qrScanTimer=setInterval(async()=>{
     if(video.readyState<2)return
     try{
      const results=await detector.detect(video)
      if(results?.[0]?.rawValue)handleQrValue(results[0].rawValue)
     }catch{}
    },600)
   }else{
    status.textContent='Camera active · upload a QR if this browser cannot scan.'
   }
  }catch(error){
   modal.querySelector('.qr-camera-frame')?.classList.remove('is-requesting')
   stopQrCamera()
   video.srcObject=null
   if(enableButton)enableButton.disabled=false
   status.textContent=error.message||'Could not enable the camera.'
  }
 }
 async function toggleQrFlash(){
  if(!qrStream){showQrStatus('Enable the camera to use the flashlight.');return}
  const track=qrStream.getVideoTracks()[0]
  const capabilities=track?.getCapabilities?.()
  if(!capabilities?.torch)showQrStatus('Flash is not available on this camera.')
  else{
   const button=modal.querySelector('.qr-scanner-flash')
   const enabled=button?.classList.toggle('is-on')
   try{await track.applyConstraints({advanced:[{torch:enabled}]})}catch{showQrStatus('Could not control the camera flash.')}
  }
 }
 function showQrStatus(message){
  const status=modal.querySelector('.qr-camera-status')
  if(status&&status.textContent!==message)status.textContent=message
 }
 function qrRecipientFromUrl(value){
  try{
   const url=new URL(value)
   if(url.origin!==location.origin||url.pathname.replace(/\/+$/,'')!=='/register'||!url.searchParams.has('invite'))return null
   const recipient=url.searchParams.get('recipient')
   return recipient&&/^[a-f\d-]{36}$/i.test(recipient)?recipient:null
  }catch{return null}
 }
 function handleQrValue(value){
  let payload=null
  try{payload=JSON.parse(value)}catch{}
  const recipientFromUrl=qrRecipientFromUrl(value)
  if(payload?.type==='zcash_receive'&&payload.member){
   stopQrCamera()
   const frame=modal.querySelector('.qr-camera-frame')
   frame?.classList.add('qr-detected')
   setTimeout(()=>transferForm(payload.member),240)
  }else if(recipientFromUrl){
   stopQrCamera()
   const frame=modal.querySelector('.qr-camera-frame')
   frame?.classList.add('qr-detected')
   setTimeout(()=>transferForm(recipientFromUrl),240)
  }else if(payload?.referralCode){
   const frame=modal.querySelector('.qr-camera-frame')
   frame?.classList.add('qr-detected')
   stopQrCamera()
   setTimeout(()=>location.assign(location.origin+'/register?invite='+encodeURIComponent(payload.referralCode)),240)
  }else if(/^https?:\/\//i.test(value)){
   const frame=modal.querySelector('.qr-camera-frame')
   frame?.classList.add('qr-detected')
   stopQrCamera()
   setTimeout(()=>location.assign(value),240)
  }else{
   showQrStatus('This QR is not a Zcash referral or receive QR.')
   return false
  }
  return true
 }
 async function uploadQrFile(file){
  if(!file)return
  showQrStatus('Reading QR…')
  if(file.size>2097152){showQrStatus('Use a QR image up to 2 MB.');return}
  try{
   if(!('BarcodeDetector' in window))throw Error('QR scanning is not supported here. Use a recent Chrome or Edge browser.')
   const bitmap=await createImageBitmap(file)
   const detector=new BarcodeDetector({formats:['qr_code']})
   const results=await detector.detect(bitmap)
   bitmap.close?.()
   const value=results?.[0]?.rawValue
   if(!value)throw Error('No QR code found in this image.')
   handleQrValue(value)
  }catch(error){showQrStatus(error.message||'Could not read this QR code.')}
 }
 function uploadQr(){
  pop('Upload QR','<p>Choose a Zcash or referral QR image.</p>'+
   '<label class="qr-upload-label">QR image<input id="qrUpload" type="file" accept="image/png,image/webp,image/jpeg,image/*"></label>'+
   '<p class="qr-upload-status" role="status"></p>')
  modal.className='qr-view'
  modal.querySelector('#qrUpload').onchange=async event=>{
   const file=event.target.files?.[0]
   if(!file)return
   const status=modal.querySelector('.qr-upload-status')
   if(file.size>2097152){status.textContent='Use a QR image up to 2 MB.';return}
   status.textContent='Reading QR…'
   try{
    if(!('BarcodeDetector' in window))throw Error('QR scanning is not supported here. Use a recent Chrome or Edge browser.')
    const bitmap=await createImageBitmap(file)
    const detector=new BarcodeDetector({formats:['qr_code']})
    const results=await detector.detect(bitmap)
    bitmap.close?.()
    const value=results?.[0]?.rawValue
    if(!value)throw Error('No QR code found in this image.')
    let payload
    try{payload=JSON.parse(value)}catch{payload=null}
    if(payload?.type==='zcash_receive'&&payload.member){
     transferForm(payload.member)
    }else if(payload?.referralCode){
     location.assign(location.origin+'/register?invite='+encodeURIComponent(payload.referralCode))
    }else if(/^https?:\/\//i.test(value)){
     const recipient=qrRecipientFromUrl(value)
     if(recipient)transferForm(recipient)
     else location.assign(value)
    }else{
     throw Error('This QR is not a Zcash referral or receive QR.')
    }
   }catch(error){status.textContent=error.message||'Could not read this QR code.'}
  }
 }
 function transferForm(recipient){
  pop('Send ZEC credits','<p>Available balance · '+money(s.balance)+'</p>'+
   '<form class="sync-form"><label>Amount<input name="amount" type="number" inputmode="decimal" min="0.01" max="'+(s.balance/100).toFixed(2)+'" step="0.01" required placeholder="0.00"></label>'+
   '<input type="hidden" name="recipient" value="'+escape(recipient)+'"><div role="alert"></div><button type="submit" class="primary">Send balance</button></form>')
  modal.className='qr-view'
  modal.querySelector('form').onsubmit=async event=>{
   event.preventDefault()
   const fields=new FormData(event.currentTarget)
   const submit=modal.querySelector('button[type=submit]')
   submit.disabled=true
   try{await act('transfer',{recipient:String(fields.get('recipient')),amount:String(fields.get('amount'))})}
   catch(error){modal.querySelector('[role=alert]').textContent=error.message}
   finally{submit.disabled=false}
  }
 }
 function requestForm(kind,i){
  const deposit=kind==='deposit'
  if(!deposit){
   const maxPhp=Math.min(100000,s.balance)
   const source=String(s.licence||data.id||'')
   let hash=2166136261
   for(let index=0;index<source.length;index++)hash=Math.imul(hash^source.charCodeAt(index),16777619)
   const accountId=(Math.abs(hash)%100000000).toString().padStart(8,'0')
   let pendingWithdrawal=null
   showWithdrawalSheet(`<div class="withdrawal-screen">
    <div class="withdrawal-drag-handle" aria-hidden="true"></div>
    <div class="withdrawal-head"><h2>Withdraw</h2><button type="button" class="withdrawal-close" aria-label="Close">✕</button></div>
    <div class="withdrawal-form-view">
     <section class="withdrawal-card" aria-label="Available withdrawal balance">
      <img class="withdrawal-card-art" src="card%20wallet.png?v=wallet-2" alt="" aria-hidden="true">
      <strong class="withdrawal-balance" data-zec-php="${s.balance}">${window.fleetZecRate.format(s.balance)}</strong>
      <div class="withdrawal-card-details"><div><span>ZEC</span><b data-zec-php="${s.balance}">${window.fleetZecRate.format(s.balance)}</b></div><div><span>Account ID</span><b>${accountId}</b></div></div>
     </section>
     <form class="withdrawal-form">
      <label class="withdrawal-amount"><span>Withdrawal amount in PHP</span><input id="withdrawalAmount" name="amount" type="number" inputmode="decimal" min="1" max="${maxPhp.toFixed(2)}" step=".01" value="0.00" required></label>
      <div class="withdrawal-options"><button type="button" class="withdrawal-all">All funds</button><span>Max: ${money(maxPhp)}</span></div>
      <label class="withdrawal-method"><span>Payment method</span><select name="channel">${['GCash','Maya'].map(c=>'<option '+(s.payout===c?'selected':'')+'>'+c+'</option>').join('')}</select></label>
      <label class="withdrawal-account"><span>Account number</span><input name="account_number" type="tel" inputmode="tel" autocomplete="tel" maxlength="15" required value="${escape(s.payout==='Maya'?s.mayaNumber||'':s.gcashNumber||'')}" placeholder="Enter account number"></label>
      <p class="withdrawal-error" role="alert">${maxPhp<1?'No available balance to withdraw.':''}</p>
      <button type="submit" class="withdrawal-send"${maxPhp<1?' disabled':''}>Review withdrawal</button>
     </form>
    </div>
    <section class="withdrawal-review-view" hidden>
     <div class="withdrawal-review-card">
      <small>Confirm withdrawal</small>
      <h3 id="withdrawalReviewAmount"></h3>
      <p id="withdrawalReviewZec"></p>
      <div class="withdrawal-review-row"><span>Destination</span><strong id="withdrawalReviewMethod"></strong></div>
      <div class="withdrawal-review-row"><span>Account number</span><strong id="withdrawalReviewAccount"></strong></div>
      <div class="withdrawal-review-row withdrawal-review-remaining"><span>Available after request</span><strong><span id="withdrawalReviewBalance"></span><small id="withdrawalReviewBalanceZec"></small></strong></div>
      <div class="withdrawal-review-row"><span>Request status</span><strong>Admin review</strong></div>
     </div>
     <p class="withdrawal-review-note">The requested amount will be held from your available balance while an admin reviews it. Declined requests release the held amount.</p>
     <p class="withdrawal-review-error" role="alert"></p>
     <button type="button" class="withdrawal-send" id="withdrawalSubmitRequest">Submit withdrawal request</button>
     <button type="button" class="withdrawal-back">Back to edit</button>
    </section>
   </div>`)
   window.fleetZecRate.refresh()
   modal.querySelector('.withdrawal-all').onclick=()=>{
    modal.querySelector('#withdrawalAmount').value=maxPhp.toFixed(2)
   }
   modal.querySelector('.withdrawal-method select').onchange=event=>{
    const account=modal.querySelector('.withdrawal-account input')
    if(account)account.value=event.target.value==='Maya'?s.mayaNumber||'':s.gcashNumber||''
   }
   modal.querySelector('.withdrawal-form').onsubmit=async event=>{
    event.preventDefault()
    const form=event.currentTarget
    const amount=Number(form.elements.amount.value)
    const channel=form.elements.channel.value
    const accountNumber=String(form.elements.account_number.value).replace(/\D/g,'')
    const error=modal.querySelector('.withdrawal-error')
    error.textContent=''
    if(!Number.isFinite(amount)||amount<1||amount>maxPhp){
     error.textContent='Enter an amount from ₱1.00 up to '+money(maxPhp)+'.'
     return
    }
    if(accountNumber.length<10||accountNumber.length>15){
     error.textContent='Account number must contain 10 to 15 digits.'
     return
    }
    pendingWithdrawal={amount:amount.toFixed(2),channel,accountNumber}
    const available=Math.max(0,s.balance-amount)
    modal.querySelector('#withdrawalReviewAmount').textContent=money(amount)
    modal.querySelector('#withdrawalReviewZec').textContent=window.fleetZecRate.format(amount)+' equivalent'
    modal.querySelector('#withdrawalReviewMethod').textContent=channel
    modal.querySelector('#withdrawalReviewAccount').textContent=accountNumber
    modal.querySelector('#withdrawalReviewBalance').textContent=money(available)
    modal.querySelector('#withdrawalReviewBalanceZec').textContent=window.fleetZecRate.format(available)
    modal.querySelector('.withdrawal-form-view').hidden=true
    modal.querySelector('.withdrawal-review-view').hidden=false
    modal.querySelector('.withdrawal-head h2').textContent='Review withdrawal'
   }
   modal.querySelector('.withdrawal-back').onclick=()=>{
    modal.querySelector('.withdrawal-review-view').hidden=true
    modal.querySelector('.withdrawal-form-view').hidden=false
    modal.querySelector('.withdrawal-head h2').textContent='Withdraw'
   }
   modal.querySelector('#withdrawalSubmitRequest').onclick=async event=>{
    const submit=event.currentTarget
    if(!pendingWithdrawal||submit.disabled)return
    submit.disabled=true
    modal.querySelector('.withdrawal-review-error').textContent=''
    try{
     await act('request',{kind:'withdrawal',amount:pendingWithdrawal.amount,channel:pendingWithdrawal.channel,account_number:pendingWithdrawal.accountNumber,note:'',image:''})
    }finally{
     if(submit.isConnected)submit.disabled=false
    }
   }
   return
  }
  const optionalFields=deposit
   ?'<label>Note (optional)<input name="note" maxlength="180" placeholder="For the reviewer"></label>'+
    '<label>Receipt (optional)<input type="file" name="file" accept="image/png,image/webp,image/jpeg"></label><small>PNG, JPG or WebP up to 2 MB.</small>'
   :''
  const accountField=deposit?'':'<label>Account number<input name="account_number" type="tel" inputmode="tel" autocomplete="off" maxlength="64" placeholder="Enter account number" required></label>'
  form(deposit?'Request a deposit':'Request a withdrawal',
   deposit?'The admin reviews your top-up.':'',
   '<label>Amount<input name="amount" required type="number" inputmode="decimal" min="'+(deposit?300:1)+'" max="'+(deposit?50000:Math.min(100000,s.balance))+'" step=".01" placeholder="'+(deposit?'300 – 50,000':'Available '+money(s.balance))+'" value="'+(deposit?simulator.suggestedTopUp(i,s.balance):'')+'"></label>'+
   (deposit?'':'<label>Payment Method<select name="channel">'+['GCash','Maya'].map(c=>'<option '+(s.payout===c?'selected':'')+'>'+c+'</option>').join('')+'</select></label>')+
   accountField+optionalFields,
   'Submit for review',async fields=>{
    const image=deposit?await receiptData(fields.get('file')):''
    await act('request',{kind,amount:fields.get('amount'),channel:deposit?'InstaPay':fields.get('channel'),account_number:deposit?'':fields.get('account_number'),note:deposit?fields.get('note'):'',image})
   })
 }
 return {connect,leave,save,act,wallet,leaveWallet,requests,topupForm,topupHistory,openTopup,setTopupAmount,topupDigit,reviewTopup,confirmTopupRequest,cancelTopup,cpuPreview,cpuClick,setCapacity,openPremium,updatePremiumPlan,buyBotSubscription,submitPremiumProof,cancelPremium,closeWithdrawal:dismissWithdrawal,closeTopup:dismissTopupSheet,preview,transactions,refresh,savePushSubscription,closeCleanup:cleanupSheetState,qr,generateQr,uploadQr,uploadQrFile,enableQrCamera,toggleQrFlash,copyQrReferral,transferForm,offerLegacyImport,showLegacyImportChoices,reviewLegacyImport,importLegacyProfile,dismissLegacyImport,get pushKey(){return data?.pushKey||null},get active(){return !!data}}
})()
