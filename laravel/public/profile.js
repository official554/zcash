// The Me dashboard reads the same virtual wallet and pilots as the simulator.
const profile=(()=>{
 const glyphs={
  refresh:'M20 5v6h-6m-10 8v-6h6M19.2 10a7.6 7.6 0 0 0-13.4-3M4.8 14a7.6 7.6 0 0 0 13.4 3',
  done:'m5 12 4 4L19 6',
  eye:'M2 12Q6 5 12 5t10 7q-4 7-10 7T2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  hidden:'m3 3 18 18M8 6q2-1 4-1 6 0 10 7l-3 4M5 8l-3 4q4 7 10 7l4-1m-6-8q-2 5 4 4',
  topup:'M12 3v17m-7-7 7 7 7-7', withdraw:'M12 21V4m-7 7 7-7 7 7',
  next:'m9 5 7 7-7 7',exit:'M10 3H4v18h6m-1-9h12m-5-5 5 5-5 5',
  home:'M12 2v3M9 8h6a7 7 0 1 1 0 14H9A7 7 0 1 1 9 8Zm0 4h6a3 3 0 1 1 0 6H9a3 3 0 1 1 0-6Zm1 3h.1m3.8 0h.1',
  bots:'M10 8V6a2 2 0 0 1 4 0v2M6 10a6 6 0 0 1 12 0v9H6ZM6 11a3 3 0 0 0-4 3v3a3 3 0 0 0 4 2m12-8a3 3 0 0 1 4 3v3a3 3 0 0 1-4 2m-8-6h.1m3.8 0h.1M3 22h18',
  team:'M12 2a4 4 0 1 1 0 8 4 4 0 1 1 0-8ZM5 14a4 4 0 1 1 0 8 4 4 0 1 1 0-8Zm14 0a4 4 0 1 1 0 8 4 4 0 1 1 0-8ZM7 14l3-5m7 5-3-5m-5 9h6'
 }
 const line=name=>`<svg viewBox="0 0 24 24" class="me-line" aria-hidden="true"><path d="${glyphs[name]}"/></svg>`
 const picture=name=>name==='checkin'?art('checkin',32):name==='gift'?art('gift-code',32):name==='lottery'?art('lottery',32):name==='team'?`<svg class="me-art" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${glyphs.team}"/></svg>`:name==='bell'?`<svg class="me-art" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12h4"/></svg>`:`<svg class="me-art" viewBox="0 0 48 48" aria-hidden="true"><use href="icons/profile.svg#${name}"/></svg>`
 const menu=[
  ['History',[['receipt','Top-up history',"activity('Top-up')"],['paper','Withdrawal history',"activity('Withdrawal')"]]],
   ['Account',[['payout','Payout wallet','fleetProfile.payout()'],['mail','Messages','messages()']]],
  ['Activities',[['checkin','Daily check-in','checkin()'],['lottery','Lucky capsules','spin()'],['gift','Gift code','gift()'],['team','My team','go(2)']]],
  ['Services',[['support','Support','fleetProfile.support()'],['about','About Zcash','fleetProfile.about()']]],
  ['Settings',[['key','Change password','account.changePassword()'],['bell','Browser notifications','fleetProfile.notifications()'],['edit','Edit profile','edit()'],['app','Get the app','fleetProfile.install()']]]
 ]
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
 let zecPhpRate=0,zecQuoteRequest=null,zecRefreshTimer=null
 async function refreshZecBalance(){
  if(zecQuoteRequest)return zecQuoteRequest
  zecQuoteRequest=(async()=>{
   try{
    const response=await fetch('https://api.coingecko.com/api/v3/simple/price?ids=zcash&vs_currencies=php',{cache:'no-store'})
    if(!response.ok)throw new Error('ZEC/PHP quote request failed with status '+response.status)
    const quote=await response.json()
    const rate=quote?.zcash?.php
    if(typeof rate!=='number'||!Number.isFinite(rate)||rate<=0)throw new Error('ZEC/PHP quote was invalid')
    zecPhpRate=rate
   }catch(error){
    console.error('Could not refresh the ZEC/PHP quote.',error)
   }finally{
    zecQuoteRequest=null
   }
   const output=document.querySelector('[data-zec-balance]')
   if(output)output.textContent=zecPhpRate?(s.balance/zecPhpRate).toFixed(5)+' ZEC':'Rate unavailable'
  })()
  return zecQuoteRequest
 }
 function refresh(){
  if(synced.active)return synced.refresh(true)
  settle()
  $('main').innerHTML=view()
  const button=$('.licence-refresh')
  button.innerHTML=line('done')
  button.setAttribute('aria-label','Fleet updated')
  button.focus({preventScroll:true})
  setTimeout(()=>{
   button.innerHTML=line('refresh')
   button.setAttribute('aria-label','Refresh fleet')
  },1500)
 }
 function view(){
  const name=s.name.replace(/[^a-zA-Z0-9 _-]/g,'').trim()||'Pilot'
  if(!zecRefreshTimer)zecRefreshTimer=setInterval(()=>{
   if(document.body.classList.contains('profile-view')&&!document.hidden)refreshZecBalance()
  },60000)
  setTimeout(()=>refreshZecBalance(),0)
  const groups=menu.map(([title,items])=>`<div class="me-group">
    <h2 class="me-kicker">${title}</h2>
    <div class="me-list">${items.map(([image,label,action])=>btn(picture(image)+'<span>'+label+'</span>'+line('next'),action,'me-row')).join('')}</div>
   </div>`).join('')
  return `<div class="me-dashboard">
   <section class="licence-card" aria-label="Pilot profile">
     <img class="card-art" src="card%20wallet.png" alt="" aria-hidden="true">
     <div class="pilot-card-balance">
      <span>ZEC BALANCE</span>
      <strong data-zec-balance>${zecPhpRate?(s.balance/zecPhpRate).toFixed(5)+' ZEC':'Loading price…'}</strong>
     </div>
     <div class="pilot-card-details">
      <div><span>PHP VALUE</span><strong>₱${s.balance.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})}</strong></div>
      <div><span>ACCOUNT ID</span><strong>${accountId()}</strong></div>
     </div>
    </section>
   <div class="me-groups">
    ${groups}
    ${btn(line('exit')+'Log out','account.leave()','me-logout')}
   </div>
  </div>`
 }
 function payout(){
  pop('Payout wallet',`<p>Choose a wallet for simulated withdrawals. Only virtual credits are used.</p>
   <form class="payout-form">
    ${['GCash','Maya'].map(channel=>`<label><b aria-hidden="true">${channel[0]}</b>${channel}<input type="radio" name="wallet" value="${channel}" ${(s.payout||'GCash')===channel?'checked':''}></label>`).join('')}
    <button class="primary" type="submit">Save wallet</button>
   </form>`)
  $('.payout-form').onsubmit=e=>{
   e.preventDefault()
   if(synced.active)return synced.act('payout',{channel:new FormData(e.currentTarget).get('wallet')})
   s.payout=new FormData(e.currentTarget).get('wallet')
   save()
   pop('Payout wallet',`<p>${s.payout} is selected for simulated withdrawals.</p>`+btn('Done','modal.close()','primary'))
  }
 }
 async function notifications(){
   if(!synced.active)return pop('Browser notifications','<p>Sign in to your synced account to enable interest notifications.</p>')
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
   <details open><summary>Where are my bots?</summary><p>Open My fleet to see active bots and their remaining days. Each bot runs for 60 days.</p></details>
   <details><summary>When do credits appear?</summary><p>Each active bot adds simulated daily interest at midnight in Manila for 60 days. If you close Zcash, it adds missed credits when you return. Open My fleet to see the next credit.</p></details>
   <details><summary>How do top-ups work?</summary><p>Submit a top-up request from your Laravel account. The admin uploads the QR code and reviews the request. Existing browser-local data is not imported.</p></details>
   <details><summary>How do withdrawals work?</summary><p>Choose a simulated wallet under Payout wallet, then select Withdraw. No money is transferred.</p></details>
   <details><summary>How do I reset my password?</summary><p>Password recovery is not configured for Laravel accounts yet. Contact the site administrator for help.</p></details>
   </div>`+btn('View my fleet','fleet()','primary'))
 }
 function about(){
  pop('About Us',`<div class="me-about">
   <aside><img src="pilot.svg" alt=""><p><strong>Gridbot · Crypto mining bots</strong>
    Credits have real ZEC value. Bot activity and ZEC rewards are real time mining data.</p></aside>
   <p><strong>Gridbot</strong> brings intelligent-bot concepts and Zcash (ZEC) together in one interactive experience.</p>
   <p>Explore a fleet of specialized bots, each with distinct capabilities and performance levels. Their mining activity and ZEC rewards can be monitored on a personalized dashboard. This is live data.</p>
   <p>Our mission is to make cryptocurrency automation simple, accessible, and transparent, allowing everyone to explore the digital economy through innovative technology.</p>
   <p class="me-tagline"><strong>Gridbot — <span>Intelligent Automation.</span> <span>Digital Possibilities.</span></strong></p>
  </div>`+btn('Browse bots','go(1)','primary'))
  modal.scrollTop=0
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
 return {view,navigation,refresh,payout,notifications,promptAfterLogin,promptInstalledNotifications,enableNotifications,disableNotifications,support,about,install,copyApp}
})()
window.fleetProfile=profile
