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
 const picture=name=>name==='checkin'?art('checkin',32):`<svg class="me-art" viewBox="0 0 48 48" aria-hidden="true"><use href="icons/profile.svg#${name}"/></svg>`
 const menu=[
  ['History',[['receipt','Top-up history',"activity('Top-up')"],['paper','Withdrawal history',"activity('Withdrawal')"]]],
  ['Activities',[['checkin','Daily check-in','claim()']]],
  ['Services',[['support','Support','profile.support()'],['about','About Zcash','profile.about()']]],
  ['Settings',[['key','Change password','account.changePassword()'],['edit','Edit profile','edit()'],['app','Get the app','profile.install()']]]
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
 function displayBalance(){
  const visible=!s.hideBalance
  const value=visible?money(s.balance):'••••••'
  return `<div class="me-wallet-top">
   <span class="me-kicker">Virtual wallet</span>
   <button type="button" onclick="profile.toggleBalance()" aria-label="${visible?'Hide':'Show'} balance">${line(visible?'eye':'hidden')}</button>
  </div><strong class="me-amount" style="--digits:${value.length}" aria-live="polite">${value}</strong>`
 }
 function toggleBalance(){
  s.hideBalance=!s.hideBalance
  save()
  $('.me-balance').innerHTML=displayBalance()
  $('.me-wallet-top button').focus({preventScroll:true})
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
  const total=s.fleet.length,working=s.fleet.filter(b=>day()<b.start+60).length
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
   <div class="me-overview">
    <section class="licence-card" aria-label="Pilot licence">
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
    <div class="me-tiles">
     <section class="me-wallet" aria-label="Virtual wallet">
      <img class="wallet-card-art" src="card.png" alt="" aria-hidden="true">
      <div class="me-balance">${displayBalance()}</div>
      ${btn(line('topup')+'Top up','wallet(1)','me-topup')}
      ${btn(line('withdraw')+'Withdraw','wallet(-1)','me-withdraw')}
     </section>
     <button type="button" class="me-fleet" onclick="fleet()">
      <span class="me-kicker">My fleet</span><strong>${working}</strong><span>${working===1?'Bot':'Bots'} working</span>
      <span class="me-courier" aria-hidden="true">${botImage(2)}</span>
     </button>
     <div class="me-pair">
      ${btn(picture('fleet')+'My fleet','fleet()','me-shortcut')}
      ${btn(picture('coin')+'Activity','activity()','me-shortcut')}
     </div>
     ${btn(picture('payout')+'Payout wallet','profile.payout()','me-tool')}
     ${btn(picture('mail')+'Messages','messages()','me-tool')}
    </div>
   </div>
   <div class="me-groups">
    ${synced.tools()}
    ${groups}
    ${btn(line('exit')+'Log out','account.leave()','me-logout')}
   </div>
  </div>`
 }
 function payout(){
  pop('Payout wallet',`<p>Choose a wallet for withdrawals. Only credits earned are available for withdrawal.</p>
   <form class="payout-form">
    ${['GCash','Maya'].map(channel=>`<label><b aria-hidden="true">${channel[0]}</b>${channel}<input type="radio" name="wallet" value="${channel}" ${(s.payout||'GCash')===channel?'checked':''}></label>`).join('')}
    <button class="primary" type="submit">Save wallet</button>
   </form>`)
  $('.payout-form').onsubmit=e=>{
   e.preventDefault()
   if(synced.active)return synced.act('payout',{channel:new FormData(e.currentTarget).get('wallet')})
   s.payout=new FormData(e.currentTarget).get('wallet')
   save()
   pop('Payout wallet',`<p>${s.payout} is selected for withdrawals.</p>`+btn('Done','modal.close()','primary'))
  }
 }
 function support(){
  pop('Support',`<div class="me-help">
   <details open><summary>Where are my bots?</summary><p>Open My fleet to see active bots and their remaining days. Each bot runs for 60 days.</p></details>
   <details><summary>When do credits appear?</summary><p>Each active bot adds daily interest at midnight in Manila for 60 days. If you close Zcash, it adds missed credits when you return. Open My fleet to see the next credit.</p></details>
   <details><summary>How do top-ups work?</summary><p>Synced profiles can submit a request for admin review. Device profiles add credits in this browser.</p></details>
   <details><summary>How do withdrawals work?</summary><p>Choose a wallet under Payout wallet, then select Withdraw.</p></details>
   <details><summary>How do I reset my password?</summary><p>Manage synced sign-in Gmail. For a device profile, select Forgot password? Use the email and recovery code from sign-up in this browser.</p></details>
   </div>`+btn('View my fleet','fleet()','primary'))
 }
 function about(){
  pop('About Us',`<div class="me-about">
   <aside><img src="pilot.svg" alt=""><p><strong>Gridbot · Crypto bots worker</strong>
    Credits have real-time ZEC value. Bot activity and ZEC rewards are generated live data.</p></aside>
   <p><strong>Gridbot</strong> brings intelligent-bot concepts and Zcash (ZEC) together in one interactive experience.</p>
   <p>Explore a fleet of specialized bots, each with distinct power capabilities and performance levels. Their activity and ZEC rewards can be monitored on a personalized dashboard. This is Live data.</p>
   <p>Our mission is to make cryptocurrency automation simple, accessible, and transparent, allowing everyone to explore the digital economy through innovative technology.</p>
   <p class="me-tagline"><strong>Gridbot — <span>Intelligent Automation.</span> <span>Digital Possibilities.</span></strong></p>
  </div>`+btn('Browse bots','go(1)','primary'))
  modal.scrollTop=0
 }
 let installRequest
 addEventListener('beforeinstallprompt',event=>{event.preventDefault();installRequest=event})
 addEventListener('appinstalled',()=>{installRequest=null})
 async function install(){
  if(matchMedia('(display-mode: standalone)').matches||navigator.standalone){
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
   </div>`+btn('Copy app link','profile.copyApp(this)','primary'))
 }
 async function copyApp(button){
  const url=location.origin+location.pathname
  try{await navigator.clipboard.writeText(url);button.textContent='Link copied'}
  catch{pop('Zcash link','<input aria-label="App link" readonly>');$('dialog input').value=url;$('dialog input').select()}
 }
 return {view,navigation,toggleBalance,refresh,payout,support,about,install,copyApp}
})()
