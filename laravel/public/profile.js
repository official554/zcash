// The Me dashboard reads the same virtual wallet and pilots as the simulator.
const profile=(()=>{
 const glyphs={
  refresh:'M20 5v6h-6m-10 8v-6h6M19.2 10a7.6 7.6 0 0 0-13.4-3M4.8 14a7.6 7.6 0 0 0 13.4 3',
  done:'m5 12 4 4L19 6',
  eye:'M2 12Q6 5 12 5t10 7q-4 7-10 7T2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  hidden:'m3 3 18 18M8 6q2-1 4-1 6 0 10 7l-3 4M5 8l-3 4q4 7 10 7l4-1m-6-8q-2 5 4 4',
  topup:'M12 3v17m-7-7 7 7 7-7', withdraw:'M12 21V4m-7 7 7-7 7 7',
  next:'m9 5 7 7-7 7',prev:'m15 5-7 7 7 7',exit:'M10 3H4v18h6m-1-9h12m-5-5 5 5-5 5',
  home:'M12 2v3M9 8h6a7 7 0 1 1 0 14H9A7 7 0 1 1 9 8Zm0 4h6a3 3 0 1 1 0 6H9a3 3 0 1 1 0-6Zm1 3h.1m3.8 0h.1',
  bots:'M10 8V6a2 2 0 0 1 4 0v2M6 10a6 6 0 0 1 12 0v9H6ZM6 11a3 3 0 0 0-4 3v3a3 3 0 0 0 4 2m12-8a3 3 0 0 1 4 3v3a3 3 0 0 1-4 2m-8-6h.1m3.8 0h.1M3 22h18',
  team:'M12 2a4 4 0 1 1 0 8 4 4 0 1 1 0-8ZM5 14a4 4 0 1 1 0 8 4 4 0 1 1 0-8Zm14 0a4 4 0 1 1 0 8 4 4 0 1 1 0-8ZM7 14l3-5m7 5-3-5m-5 9h6',
  receipt:'M5 3h14v18l-3-2-4 2-4-2-3 2V3Zm3 5h8m-8 4h8m-8 4h5',
  payout:'M3 6h18v13H3zM3 10h18m-14 5h5',
  mail:'M3 5h18v14H3zM3 7l9 6 9-6',
  support:'M4 13v-2a8 8 0 0 1 16 0v2M4 13H3v5h4v-5H4Zm16 0h1v5h-4v-5h3Zm-8 5h3',
  privacy:'M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Zm-3-11 2 2 4-4',
  about:'M12 8h.1M11 12h1v4h1m-1 6a10 10 0 1 0 0-20 10 10 0 1 0 0 20Z',
  settings:'M12 8a4 4 0 1 0 0 8 4 4 0 1 0 0-8Zm0-6v3m0 14v3m10-10h-3M5 12H2m17.1-7.1-2.1 2.1M7 17l-2.1 2.1M19.1 19.1 17 17M7 7 4.9 4.9',
  bell:'M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12h4',
  subscription:'M12 3v18m-6-6 6 6 6-6M5 4h14',
  upgrade:'M4 19V5m0 14h16M7 15l4-5 3 2 5-7m-4 0h4v4',
  announcement:'M4 12V8l14-4v16L4 16v-4m0 0h4l2 8h4l-2-8m8-3h2v6h-2'
 }
 const line=name=>`<svg viewBox="0 0 24 24" class="me-line" aria-hidden="true"><path d="${glyphs[name]}"/></svg>`
 const picture=name=>`<svg viewBox="0 0 24 24" class="me-menu-icon" aria-hidden="true"><path d="${glyphs[name]}"/></svg>`
 const menu=[
  ['Transactions',[['receipt','Top-up History',"activity('Top-up')"],['withdraw','Withdrawal History',"activity('Withdrawal')"]]],
  ['Account Management',[['payout','Payout Wallet','fleetProfile.payout()'],['mail','Messages','messages()'],['team','My Team','go(2)']]],
  ['Support & Information',[['support','Customer Support','fleetProfile.support()'],['privacy','Security & Privacy','fleetProfile.securityPrivacy()'],['about','About Us','fleetProfile.about()']]],
  ['Settings',[['settings','Account Settings','edit()'],['bell','Notifications','fleetProfile.notifications()'],['exit','Sign Out','account.leave()']]]
 ]
 let promotionIndex=0
 function navigation(){
  const card='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="1" y="3" width="22" height="18" rx="4" fill="currentColor"/><circle cx="8" cy="10" r="3" fill="var(--blue)"/><path d="M14 9h5m-5 3h4M6 16h12" stroke="var(--blue)" stroke-width="1.8" stroke-linecap="round"/></svg>'
  return ['Home','Bots','Team','Me'].map((title,i)=>`<button type="button" onclick="go(${i})" ${i===3?'class="active" aria-current="page"':''}>${i===3?card:line(title.toLowerCase())}${title}</button>`).join('')
 }
 function licence(){
  if(!s.licence){
   const date=s.log.find(([name])=>name==='Welcome credit')?.[2]??day()
   const stamp=new Date(date*86400000).toISOString().slice(0,10).replaceAll('-','')
   const serial=crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase().padStart(5,'0')
   s.licence='U'+stamp+serial.slice(-5)
   save()
  }
  return s.licence
 }
 function accountId(){
  const source=licence()
  let hash=2166136261
  for(let i=0;i<source.length;i++){
   hash^=source.charCodeAt(i)
   hash=Math.imul(hash,16777619)
  }
  const digits=(Math.abs(hash)%100000000).toString().padStart(8,'0')
  return digits.slice(0,4)+' '+digits.slice(4)
 }
 function escapeHtml(value){
  return String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
 }
 function promotionKind(kind){
  if(kind==='subscription')return {title:'SUBSCRIPTION OFFER',icon:'subscription',action:'Explore subscription'}
  if(kind==='worker_upgrade')return {title:'WORKER UPGRADE',icon:'upgrade',action:'Browse workers'}
  return {title:'ANNOUNCEMENT',icon:'announcement',action:'Read announcement'}
 }
 function promotionAction(index){
  const promotion=s?.promotions?.[index]
  if(!promotion)return
  if(modal.open)modal.close()
  if(promotion.kind==='subscription')return synced.openPremium()
  if(promotion.kind==='worker_upgrade')return go(1)
  pop(escapeHtml(promotion.title),'<p>'+escapeHtml(promotion.message)+'</p>')
 }
 function viewOffers(){
  const promotions=Array.isArray(s?.promotions)?s.promotions:[]
  if(!promotions.length)return
  const items=promotions.map((promotion,index)=>{
   const kind=promotionKind(promotion.kind)
   return '<article class="me-offer-detail"><small>'+kind.title+'</small><h3>'+escapeHtml(promotion.title)+'</h3><p>'+escapeHtml(promotion.message)+'</p>'+
    btn(kind.action,'fleetProfile.promotionAction('+index+')','primary')+'</article>'
  }).join('')
  pop('Available offers','<div class="me-offer-details">'+items+'</div>')
 }
 function stepPromotions(step){
  const promotions=Array.isArray(s?.promotions)?s.promotions:[]
  if(promotions.length<2)return
  promotionIndex=(promotionIndex+step+promotions.length)%promotions.length
  $('main').innerHTML=view()
 }
 function zecBalance(){return window.fleetZecRate.format(s.balance)}
 function refresh(){
  if(synced.active)return synced.refresh(true)
  settle()
  $('main').innerHTML=view()
  const button=$('.licence-refresh')
  button.innerHTML=line('done')
  button.setAttribute('aria-label','Crew updated')
  button.focus({preventScroll:true})
  setTimeout(()=>{
   button.innerHTML=line('refresh')
   button.setAttribute('aria-label','Refresh crew')
  },1500)
 }
 function view(){
  const name=s.name.replace(/[^a-zA-Z0-9 _-]/g,'').trim()||'Pilot'
  const promotions=Array.isArray(s.promotions)?s.promotions:[]
  promotionIndex=promotions.length?promotionIndex%promotions.length:0
  const groups=menu.map(([title,items])=>`<div class="me-group">
    <h2 class="me-kicker">${title}</h2>
    <div class="me-list">${items.map(([image,label,action])=>btn(picture(image)+'<span>'+label+'</span>'+line('next'),action,'me-row')).join('')}</div>
   </div>`).join('')
  const promotionSection=promotions.length?(()=>{
   const slides=promotions.map((promotion,index)=>{
    const kind=promotionKind(promotion.kind)
    return `<article class="me-promo-slide" aria-hidden="${index!==promotionIndex}" ${index!==promotionIndex?'inert':''}>
     <div class="me-promo-icon">${line(kind.icon)}</div>
     <div class="me-promo-copy"><small>${kind.title}</small><h2>${escapeHtml(promotion.title)}</h2><p>${escapeHtml(promotion.message)}</p>
      ${btn(kind.action,'fleetProfile.promotionAction('+index+')','me-promo-action')}
     </div>
    </article>`
   }).join('')
   const carousel=promotions.length>1?`<div class="me-promo-controls">
    <div class="me-promo-dots">${promotions.map((_,index)=>`<button type="button" aria-label="Show promotion ${index+1}" aria-current="${index===promotionIndex?'true':'false'}" onclick="fleetProfile.stepPromotions(${index-promotionIndex})"></button>`).join('')}</div>
    <div><button type="button" aria-label="Previous promotion" onclick="fleetProfile.stepPromotions(-1)">${line('prev')}</button><button type="button" aria-label="Next promotion" onclick="fleetProfile.stepPromotions(1)">${line('next')}</button></div>
   </div>`:''
   return `<section class="me-promotions" aria-label="Promotions and offers">
    <div class="me-promo-heading"><div><small>CURATED FOR YOU</small><h2>Promotions &amp; Offers</h2></div><button type="button" class="me-view-offers" onclick="fleetProfile.viewOffers()">View Offers</button></div>
    <div class="me-promo-viewport"><div class="me-promo-track" style="transform:translateX(-${promotionIndex*100}%)">${slides}</div></div>
    ${carousel}
   </section>`
  })():''
  window.fleetZecRate.refresh()
  return `<div class="me-dashboard">
   <section class="licence-card" aria-label="Simulation wallet">
     <img class="card-art" src="card%20wallet.png" alt="" aria-hidden="true">
     <div class="pilot-card-balance">
      <span>ZEC VALUE</span>
      <strong data-zec-php="${s.balance}" data-zec-balance>${zecBalance()}</strong>
      <small class="zec-rate-note" data-zec-rate>${window.fleetZecRate.rateLabel()}</small>
     </div>
     <div class="pilot-card-details">
      <div><span>PHP VALUE</span><strong>₱${s.balance.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})}</strong></div>
      <div><span>ACCOUNT ID</span><strong>${accountId()}</strong></div>
     </div>
    </section>
   ${promotionSection}
   <div class="me-groups">
    ${groups}
   </div>
  </div>`
 }
 function payout(){
   pop('Payout Wallet',`<p>Save both mobile wallet numbers and choose the preferred withdrawal method.</p>
   <form class="payout-form">
     <div class="payout-wallet-field"><label for="gcashNumber">GCash mobile number</label><input id="gcashNumber" name="gcashNumber" type="tel" inputmode="tel" autocomplete="tel" maxlength="15" value="${escapeHtml(s.gcashNumber||'')}" placeholder="09XXXXXXXXX"></div>
     <div class="payout-wallet-field"><label for="mayaNumber">Maya mobile number</label><input id="mayaNumber" name="mayaNumber" type="tel" inputmode="tel" autocomplete="tel" maxlength="15" value="${escapeHtml(s.mayaNumber||'')}" placeholder="09XXXXXXXXX"></div>
     <div class="payout-wallet-choice"><small>Preferred withdrawal method</small>${['GCash','Maya'].map(channel=>`<label><b aria-hidden="true">${channel[0]}</b><span>${channel}</span><input type="radio" name="wallet" value="${channel}" ${(s.payout||'GCash')===channel?'checked':''}></label>`).join('')}</div>
     <p class="payout-form-error" role="alert"></p>
     <button class="primary" type="submit">Save payout wallets</button>
   </form>`)
  $('.payout-form').onsubmit=e=>{
   e.preventDefault()
    const fields=new FormData(e.currentTarget)
    const normalize=number=>String(number||'').replace(/\D/g,'')
    const gcash=normalize(fields.get('gcashNumber'))
    const maya=normalize(fields.get('mayaNumber'))
    const error=modal.querySelector('.payout-form-error')
    for(const [label,number] of [['GCash',gcash],['Maya',maya]]) {
     if(number&&!(/^[0-9]{10,15}$/.test(number))) {
      if(error)error.textContent=label+' number must contain 10 to 15 digits.'
      return
     }
    }
    const channel=fields.get('wallet')
    if(channel==='GCash'&&!gcash){if(error)error.textContent='Enter your GCash number before choosing GCash.';return}
    if(channel==='Maya'&&!maya){if(error)error.textContent='Enter your Maya number before choosing Maya.';return}
    if(error)error.textContent=''
    if(synced.active)return synced.act('payout',{channel,gcashNumber:gcash,mayaNumber:maya})
    s.payout=channel
    s.gcashNumber=gcash
    s.mayaNumber=maya
   save()
   pop('Payout wallet',`<p>${s.payout} is selected for withdrawals.</p>`+btn('Done','modal.close()','primary'))
  }
 }
 async function notifications(){
   if(!synced.active)return pop('Browser notifications','<p>Sign in to your account to enable interest notifications.</p>')
   if(!synced.pushKey)return pop('Browser notifications','<p>Push notifications are not configured on this server yet.</p>')
   if(!('serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window))
    return pop('Browser notifications','<p>This browser does not support push notifications.</p>')
   try{
    const registration=await navigator.serviceWorker.getRegistration('/')
    const subscription=await registration?.pushManager.getSubscription()
    pop('Browser notifications','<p>'+(subscription?'Interest credit notifications are on for this browser.':'Get notified when bot interest is credited.')+'</p>'+
     (subscription?btn('Turn off notifications','fleetProfile.disableNotifications()','primary'):btn('Enable notifications','fleetProfile.enableNotifications()','primary')))
   }catch(error){pop('Browser notifications','<p>'+(error.message||'Could not check notification settings.')+'</p>')}
  }
  async function promptInstalledNotifications(){
   if(!synced.active||!isInstalledApp()||!synced.pushKey)return
   if(!('serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window))return
   try{
    const registration=await navigator.serviceWorker.getRegistration('/')
    if(await registration?.pushManager.getSubscription())return
    const message=Notification.permission==='denied'
     ?'Notifications are blocked for this app. Allow them in your browser settings, then enable them here.'
     :'Get notified when bot interest is credited. Tap Enable to allow notifications for this app.'
    pop('Enable browser notifications','<p>'+message+'</p>'+btn('Enable notifications','fleetProfile.enableNotifications()','primary'))
   }catch(error){
    console.error('Could not check installed-app notification settings.',error)
    pop('Browser notifications','<p>'+(error.message||'Could not check notification settings.')+'</p>')
   }
  }
  async function promptAfterLogin(){
   if(!synced.active)return
   if(isInstalledApp())return promptInstalledNotifications()
   if(!isMobileBrowser())return
   pop('Get the app','<p>Add Zcash to your home screen for quicker access.</p>'+btn('Get the app','fleetProfile.install()','primary'))
  }
  async function enableNotifications(){
   try{
    if(await Notification.requestPermission()!=='granted')throw Error('Allow notifications for this site in your browser settings.')
    await navigator.serviceWorker.register('/member-alerts.js',{scope:'/'})
    const registration=await navigator.serviceWorker.ready
    let subscription=await registration.pushManager.getSubscription()
    if(!subscription){
     const raw=atob(synced.pushKey.replaceAll('-','+').replaceAll('_','/'))
     subscription=await registration.pushManager.subscribe({
      userVisibleOnly:true,
      applicationServerKey:Uint8Array.from(raw,character=>character.charCodeAt(0)),
     })
    }
    try{await synced.savePushSubscription('subscribe',subscription)}
    catch(error){await subscription.unsubscribe();throw error}
    pop('Browser notifications','<p>You will be notified when bot interest is credited.</p>'+btn('Done','modal.close()','primary'))
   }catch(error){pop('Browser notifications','<p>'+(error.message||'Could not enable notifications.')+'</p>')}
  }
  async function disableNotifications(){
   try{
    const registration=await navigator.serviceWorker.getRegistration('/')
    const subscription=await registration?.pushManager.getSubscription()
    if(subscription){
     await synced.savePushSubscription('unsubscribe',subscription)
     await subscription.unsubscribe()
    }
    pop('Browser notifications','<p>Interest credit notifications are off for this browser.</p>'+btn('Done','modal.close()','primary'))
   }catch(error){pop('Browser notifications','<p>'+(error.message||'Could not disable notifications.')+'</p>')}
  }
 function support(){
  pop('Support',`<div class="me-help">
   <details open><summary>Where are my bots?</summary><p>Open My Crew to see active bots and their remaining days. Each bot runs for 60 days.</p></details>
   <details><summary>When do credits appear?</summary><p>Each active bot adds a daily interest credit at midnight in Manila for 60 days. If you close Zcash, it adds missed credits when you return. Open My Crew to see the next credit.</p></details>
   <details><summary>How do top-ups work?</summary><p>Submit a top-up request from your account. The admin uploads the QR code and reviews the request. You can optionally review and import one old browser profile; only its reported balance and bot schedules are included, and those values are unverified.</p></details>
   <details><summary>How do withdrawals work?</summary><p>Choose a wallet under Payout wallet, then select Withdraw.</p></details>
   <details><summary>How do I reset my password?</summary><p>Password recovery is not configured yet. Contact the site administrator for help.</p></details>
   </div>`+btn('View my crew','fleet()','primary'))
 }
 function about(){
  pop('About Us',`<div class="me-about">
   <aside><img src="pilot.svg" alt=""><p><strong>Gridbot · Crypto bots worker</strong>
    Credits have real-time ZEC value. Bot activity and ZEC rewards are generated live data.</p></aside>
   <p><strong>Gridbot</strong> brings intelligent-bot concepts and Zcash (ZEC) together in one interactive experience.</p>
   <p>Explore a crew of specialized bots, each with distinct power capabilities and performance levels. Their activity and ZEC rewards can be monitored on a personalized dashboard. This is Live data.</p>
   <p>Our mission is to make cryptocurrency automation simple, accessible, and transparent, allowing everyone to explore the digital economy through innovative technology.</p>
   <p class="me-tagline"><strong>Gridbot — <span>Intelligent Automation.</span> <span>Digital Possibilities.</span></strong></p>
  </div>`+btn('Browse bots','go(1)','primary'))
  modal.scrollTop=0
 }
 function accountSettings(){edit()}
 function securityPrivacy(){
  pop('Security & Privacy','<p>Keep your password and PIN private. Sign out on shared devices. Wallet values shown here are simulated values, not payment-card funds.</p>'+
   btn('Manage notifications','fleetProfile.notifications()','primary'))
 }
 let installRequest
 function isInstalledApp(){return matchMedia('(display-mode: standalone)').matches||navigator.standalone===true}
 function isMobileBrowser(){
  return navigator.userAgentData?.mobile===true||/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||
   (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
 }
 addEventListener('beforeinstallprompt',event=>{event.preventDefault();installRequest=event})
 addEventListener('appinstalled',()=>{installRequest=null})
 async function install(){
  if(isInstalledApp()){
   pop('Get the app','<p>You’re already using the Zcash app.</p>')
   return
  }
  if(installRequest){
   const request=installRequest
   installRequest=null
   try{await request.prompt();return}catch{ /* Show the browser steps below. */ }
  }
  pop('Get the app',`<div class="me-help">
   <p>Save Zcash to your home screen for quick access.</p>
   <details open><summary>iPhone or iPad</summary><p>Open Zcash in Safari. Tap Share, then Add to Home Screen and Add.</p></details>
   <details><summary>Android</summary><p>Open Zcash in Chrome. Tap the menu and choose Add to Home screen or Install app.</p></details>
   <details><summary>Desktop</summary><p>In Chrome or Edge, open the browser menu and look for Install Zcash or Create shortcut.</p></details>
   </div>`+btn('Copy app link','fleetProfile.copyApp(this)','primary'))
 }
 async function copyApp(button){
  const url=location.origin+location.pathname
  try{await navigator.clipboard.writeText(url);button.textContent='Link copied'}
  catch{pop('Zcash link','<input aria-label="App link" readonly>');$('dialog input').value=url;$('dialog input').select()}
 }
 return {view,navigation,refresh,payout,notifications,promptAfterLogin,promptInstalledNotifications,enableNotifications,disableNotifications,support,about,accountSettings,securityPrivacy,viewOffers,promotionAction,stepPromotions,install,copyApp}
})()
window.fleetProfile=profile
