// For device-local profiles no email, password, or recovery
// code is submitted to a server. Only salted password verifiers are saved.
const account=(()=>{
 const guestKey='gridbotDemo', activeKey='gridbot.active', pilotPrefix='gridbot.pilot.'
 let pilotKey='', invite='', address='', returnTo='', stored=''
 const encoder=new TextEncoder()
 const hex=bytes=>Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('')
 const random=()=>hex(crypto.getRandomValues(new Uint8Array(16)))
 const digest=async value=>hex(await crypto.subtle.digest('SHA-256',encoder.encode(value)))
 async function passwordVerifier(value,salt){
  const key=await crypto.subtle.importKey('raw',encoder.encode(value),'PBKDF2',false,['deriveBits'])
  const bytes=await crypto.subtle.deriveBits({
   name:'PBKDF2',hash:'SHA-256',salt:encoder.encode(salt),iterations:600000
  },key,256)
  return hex(bytes)
 }

 function start(){
  if(synced.shouldStart())return synced.connect()
  returnTo=location.hash==='#me'?'#me':''
  const key=sessionStorage.getItem(activeKey)||localStorage.getItem(activeKey)
  invite=new URLSearchParams(location.search).get('invite')||''
  if(key===guestKey||key?.startsWith(pilotPrefix)&&localStorage.getItem(key)){
   enter(key)
   if(['ZCASH','GRIDBOT'].includes(invite)&&selected<0)gift()
  }else if(/^#bots(?:\/|$)/.test(location.hash)||location.hash==='#demo-top-up'){
   // Public showroom links still open the original demo fleet.
   enter(guestKey)
  }else{
   const mode={'#signup':'signup','#reset':'reset','#login':'login'}[location.hash]
   show(mode||(invite?'signup':'welcome'))
  }
 }
 function enter(key){
  pilotKey=key
  stored=localStorage.getItem(key)
  s=JSON.parse(stored||'null')||newPilot(key===guestKey)
  if(!stored)save(s)
  address=''
  page=period=0
  selected=-1
  document.title='Zcash'
  document.body.classList.remove('account-page')
  $('meta[name="theme-color"]').content='#17181b'
  routeBot()
 }
 function signIn(key,keep=false){
  localStorage.removeItem(activeKey)
  sessionStorage.removeItem(activeKey)
  const storage=keep?localStorage:sessionStorage
  storage.setItem(activeKey,key)
  history.replaceState(null,'',location.pathname+returnTo)
  returnTo=''
  enter(key)
  window.minerMotion?.carry($('.welcome-wallet .dash-miner'))
 }
 function leave(){
  if(synced.active)return synced.leave()
  if(localStorage.getItem(activeKey)===pilotKey)localStorage.removeItem(activeKey)
  sessionStorage.removeItem(activeKey)
  pilotKey=''
  stored=''
  invite=''
  s=null
  selected=-1
  modal.close()
  modal.innerHTML=''
  returnTo=''
  history.replaceState(null,'',location.pathname)
  show('welcome')
 }
 addEventListener('storage',event=>{
  if(pilotKey&&event.key===activeKey&&event.oldValue===pilotKey)leave()
  if(pilotKey&&event.key===pilotKey)refreshCredits()
 })
 function save(data){
  if(synced.active)return synced.save(data)
  if(!pilotKey)return
  const raw=JSON.stringify(data)
  localStorage.setItem(pilotKey,raw)
  stored=raw
 }
 function sync(){
  if(!pilotKey)return false
  const raw=localStorage.getItem(pilotKey)
  if(!raw||raw===stored)return false
  s=JSON.parse(raw)
  stored=raw
  return true
 }

 const mail='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="4.5" width="19" height="15" rx="3"/><path d="m4 7 8 6 8-6"/></svg>'
 const eye='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12Q6 5 12 5T22 12Q18 19 12 19T2 12Z"/><circle cx="12" cy="12" r="3.3"/><path class="strike" d="M4 3 20 21"/></svg>'
 const copy={
  welcome:['Welcome'],
  login:['Log in','Use your simulator profile on this device.','Log in'],
  signup:['Create new','Create a simulator profile on this device.','Create new'],
  reset:['Reset password','Enter your email and the recovery code saved at sign-up.','Reset password']
 }

 function field(id,label,placeholder,type,autocomplete,optional=false){
  const toggle=type==='password'?`<button type="button" class="reveal" aria-label="Show ${label.toLowerCase()}" aria-pressed="false" data-for="${id}">${eye}</button>`:''
  return `<div class="entry-field">
   ${type==='email'?'<span class="mail-symbol">'+mail+'</span>':type==='password'?'<span class="mail-symbol"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0110 0v3"/></svg></span>':''}
   <div class="entry-text"><label for="${id}">${label}${optional?'<span>Optional</span>':''}</label>
   <input type="${type}" id="${id}" placeholder="${placeholder}" autocomplete="${autocomplete}" autocapitalize="none" spellcheck="false" ${optional?'':'required'} maxlength="${type==='password'?256:254}"></div>
   ${toggle}
  </div>`
 }

 function morph(previous,origin){
  const current=$('.gate-logo')
  if(!current.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return
  // Let the pick land at welcome size before the logo settles over the form.
  const contact=previous && window.minerMotion?.strike(current)
  const windup=origin && contact ? contact : 0
  const ease='cubic-bezier(.2,.8,.22,1)'
  function move(node,from,delay=0){
   const to=node.getBoundingClientRect()
   const x=from.left+from.width/2-to.left-to.width/2
   const y=from.top+from.height/2-to.top-to.height/2
   const start='translate('+x+'px,'+y+'px) scale('+(from.width/to.width)+','+(from.height/to.height)+')'
   const frames=[{transform:start},{transform:'none'}]
   if(node!==current){
    frames[0].backgroundColor=origin.gold?'#ffbb39':'#34353a'
    frames[0].borderColor=origin.gold?'#ffbb39':'#727279'
    for(const child of node.children)child.animate([{opacity:0},{opacity:1}],{delay:delay+145,duration:200,fill:'backwards'})
   }
   node.animate(frames,{duration:450,delay,easing:ease,fill:'backwards'})
  }
  if(previous)move(current,previous,windup)
  if(origin){
   const targets=document.querySelectorAll('.gate #entry-form > .entry-field,.gate-submit')
   targets.forEach((node,i)=>move(node,origin.box,windup*.74+35*i))
  }
  document.querySelectorAll('.gate-fade').forEach(el=>el.animate(
    [{opacity:0,transform:'translateY(9px)'},{opacity:1,transform:'none'}],
    {duration:300,easing:ease,delay:previous?135+windup:0,fill:'backwards'}))
 }

 function show(mode,origin){
  const login=mode==='login',signup=mode==='signup',reset=mode==='reset',welcome=mode==='welcome'
  const [title,description,submit]=copy[mode]
  const prevEmail=$('#pilot-email')
  if(prevEmail)address=prevEmail.value
  const previous=$('.gate-logo')?.getBoundingClientRect()
  document.title=title+' · Zcash Fleet Simulator'
  document.body.classList.remove('detail','condensed','profile-view')
  document.body.classList.add('account-page')
  $('meta[name="theme-color"]').content='#17181b'
  $('nav').innerHTML=$('header').innerHTML=''
  $('main').innerHTML=`
   <div class="gate gate-${mode}">
    ${welcome?'':'<button type="button" class="gate-back gate-fade" data-mode="'+(reset?'login':'welcome')+'" aria-label="Go back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7"/></svg></button>'}
    <div class="gate-brand">
     <span class="gate-logo miner-art"><img src="icons/cash-miner.webp" width="2048" height="2048" alt="Cash mining robot" fetchpriority="high"></span>
     <h1 class="gate-fade" tabindex="-1">${title}</h1>
     ${welcome?'':'<p class="gate-fade">'+description+'</p>'}
    </div>
    ${welcome?`<div class="gate-start gate-fade">
      <button class="gate-gold" type="button" data-mode="login"><span>Log in</span></button>
      <button class="gate-outline" type="button" data-mode="signup"><span>Create new</span></button>
     </div>
     <div class="gate-signature gate-fade">Zcash fleet simulator</div>`:`
     <form id="entry-form" method="post" novalidate>
      ${field('pilot-email','Email address','you@example.com','email','username')}
      ${reset?field('restore-code','Recovery code','Your recovery code','text','off'):''}
      ${field('pilot-pass',reset?'New password':'Password',login?'Enter your password':'At least 8 characters','password',login?'current-password':'new-password')}
      ${login?`<div class="entry-options gate-fade">
       <label><input id="remember" type="checkbox" checked>Stay logged in</label>
       <button type="button" data-mode="reset">Forgot password?</button>
      </div>`:field('confirm-pass','Confirm password','Repeat the password','password','new-password')}
      ${signup?`<details class="invite-more gate-fade" ${invite?'open':''}>
       <summary>Invitation code (optional)</summary>
       ${field('invite-code','Invitation code','Enter the code','text','off',true)}
      </details>`:''}
      <div id="entry-error" role="alert"></div>
      <button type="submit" class="gate-gold gate-submit"><span>${submit}</span></button>
     </form>
     <div class="gate-other gate-fade">
      <div class="gate-switch">${login?'New here?':signup?'Already have a profile?':'Remember your password?'}
       <button type="button" data-mode="${login?'signup':'login'}">${login?'Create new':'Log in'}</button>
      </div>
      ${reset?'':synced.entry()}
      ${login?'<button type="button" id="as-guest">Continue as guest</button>':''}
     </div>`}
   </div>`
  scrollTo(0,0)
  document.querySelectorAll('.gate [data-mode]').forEach(button=>{
   button.onclick=()=>{
    const next=button.dataset.mode
    const from=welcome?{box:button.getBoundingClientRect(),gold:next==='login'}:null
    const url=location.pathname+(next==='welcome'?'':'#'+next)
    if(welcome)history.pushState({fromGate:true},'',url)
    else if(next==='welcome'&&history.state?.fromGate)return history.back()
    else history.replaceState(history.state,'',url)
    show(next,from)
   }
  })
  morph(previous,origin)
  if(welcome){
   if(previous)$('.gate-start button').focus({preventScroll:true})
   return
  }
  $('#pilot-email').value=address
  if(signup)$('#invite-code').value=invite
  const strike=()=>window.minerMotion?.strike($('.gate-logo'))
  if(login)$('#as-guest').onclick=()=>{strike();signIn(guestKey)}
  const form=$('#entry-form')
  const error=$('#entry-error')
  form.oninput=()=>{
   error.textContent=''
   form.querySelectorAll('[aria-invalid]').forEach(input=>{
    input.removeAttribute('aria-invalid')
    input.removeAttribute('aria-describedby')
   })
  }
  wireEyes(form)
  form.querySelectorAll('.reveal').forEach(button=>button.addEventListener('click',strike))
  form.onsubmit=event=>{
   event.preventDefault()
   strike()
   submitForm(mode,form)
  }
  if(previous)$('.gate h1').focus({preventScroll:true})
 }
 addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!document.querySelector('dialog[open]'))$('.gate-back')?.click()
 })

 function wireEyes(form){
  form.querySelectorAll('.reveal').forEach(button=>{
   button.onclick=()=>{
    const input=document.getElementById(button.dataset.for)
    const visible=input.type==='password'
    input.type=visible?'text':'password'
    button.setAttribute('aria-pressed',String(visible))
    button.setAttribute('aria-label',(visible?'Hide ':'Show ')+input.labels[0].textContent.toLowerCase())
   }
  })
 }

 async function submitForm(mode,form){
  const submit=form.querySelector('[type=submit]')
  if(submit.disabled)return
  const email=$('#pilot-email'),password=$('#pilot-pass'),confirm=$('#confirm-pass')
  const code=$('#restore-code'),invitation=$('#invite-code'),remember=$('#remember')?.checked
  const status=$('#entry-error')
  function fail(input,message){
   status.textContent=message
   input.setAttribute('aria-invalid','true')
   input.setAttribute('aria-describedby',status.id)
   input.focus()
  }
  email.value=email.value.trim()
  if(!email.validity.valid||!/.+@[^@]+\.[^@]+$/.test(email.value))return fail(email,'Enter a valid email address.')
  if(code&&!code.value.trim())return fail(code,'Enter the recovery code you saved when you signed up.')
  if(!password.value)return fail(password,'Enter your password.')
  if(confirm&&password.value.length<8)return fail(password,'Use at least 8 characters for your password.')
  if(confirm&&confirm.value!==password.value)return fail(confirm,'The passwords don’t match. Try again.')
  const referral=invitation?.value.trim().toUpperCase()
  if(referral&&!['ZCASH','GRIDBOT'].includes(referral))return fail(invitation,'Check the invitation code or leave it blank.')
  const pass=password.value
  const identity=email.value.toLowerCase()
  const recovery=code?.value.toLowerCase().replace(/[\s-]/g,'')
  submit.disabled=true
  form.setAttribute('aria-busy','true')
  try{
   const key='gridbot.profile.'+await digest(identity)
   const existing=JSON.parse(localStorage.getItem(key)||'null')
   if(mode==='login'){
    const check=await passwordVerifier(pass,existing?.salt||random())
    if(!form.isConnected)return
    if(!existing||check!==existing.verifier)return fail(password,'Email or password doesn’t match a profile in this browser.')
    signIn(existing.pilot,remember)
    return
   }
   if(mode==='signup'&&existing)return fail(email,'This email is already registered in this browser. Log in instead.')
   if(mode==='reset'&&(!existing||existing.recovery!==await digest(recovery))){
    return fail(code,'Check your email and recovery code, and use the browser where you signed up.')
   }
   const salt=random(),secret=random(),pilot=existing?.pilot||pilotPrefix+random()
   const record={pilot,salt,verifier:await passwordVerifier(pass,salt),recovery:await digest(secret)}
   if(!form.isConnected)return
   if(!existing){
    const data=newPilot(false)
    if(referral)data.invitation=referral
    localStorage.setItem(pilot,JSON.stringify(data))
   }
   localStorage.setItem(key,JSON.stringify(record))
   signIn(pilot)
   showRecovery(secret,mode==='reset')
  }catch{
   fail(email,'This browser couldn’t save your profile. Allow site storage and try again.')
  }finally{
   form.removeAttribute('aria-busy')
   submit.disabled=false
  }
 }

 function showRecovery(secret,reset){
  const code=secret.toUpperCase().match(/.{4}/g).join('-')
  panel('recovery-card',`<h2>${reset?'Password updated':'Welcome to Zcash'}</h2>
   <p>${reset?'Your old recovery code has expired.':'Your wallet now has ₱50.00 in virtual credits.'}
   Save this ${reset?'new ':''}code to reset your password in this browser.</p>
   <label for="profile-code">Recovery code</label>
   <input id="profile-code" readonly value="${code}">
   <button type="button" class="link" id="copy-code">Copy recovery code</button>
   <button type="button" class="primary" id="to-fleet">Continue</button>`)
  $('#copy-code').onclick=async event=>{
   const button=event.currentTarget
   try{await navigator.clipboard.writeText(code);button.textContent='Copied!'}
   catch{$('#profile-code').select();button.textContent='Select and copy the code'}
  }
  $('#to-fleet').onclick=()=>modal.close()
  modal.addEventListener('close',()=>{if(modal.className==='recovery-card')modal.innerHTML=''},{once:true})
 }

 function changePassword(){
  if(synced.active)return pop('Account security','<p>Your synced profile uses your ChatGPT sign-in. Manage your password through your sign-in provider.</p>')
  if(pilotKey===guestKey){
   pop('Change password','<p>You’re using the guest fleet. Log in to change your password or create a profile.</p>'+btn('Log In','account.leave()','primary'))
   return
  }
  pop('Change password',`<form class="password-change" method="post">
    ${field('old-pass','Current password','Your password','password','current-password')}
    ${field('new-pass','New password','At least 8 characters','password','new-password')}
    ${field('confirm-pass','Confirm password','Repeat the password','password','new-password')}
    <div role="alert"></div>
    <button type="submit" class="primary">Save password</button>
   </form>`)
  const form=$('.password-change')
  wireEyes(form)
  const error=form.querySelector('[role=alert]')
  form.oninput=()=>{error.textContent=''}
  modal.addEventListener('close',()=>form.reset(),{once:true})
  form.onsubmit=async event=>{
   event.preventDefault()
   const current=$('#old-pass').value, next=$('#new-pass').value, submit=form.querySelector('[type=submit]')
   if(submit.disabled)return
   if(!current)return error.textContent='Enter your current password.'
   if(next.length<8)return error.textContent='Use at least 8 characters for your new password.'
   if(next!==$('#confirm-pass').value)return error.textContent='The passwords don’t match.'
   if(next===current)return error.textContent='Choose a different password.'
   submit.disabled=true
   try{
    const key=Object.keys(localStorage).find(k=>k.startsWith('gridbot.profile.')&&JSON.parse(localStorage.getItem(k))?.pilot===pilotKey)
    const record=key&&JSON.parse(localStorage.getItem(key))
    if(!record||await passwordVerifier(current,record.salt)!==record.verifier){
     error.textContent='Your current password is incorrect.'
     return
    }
    const salt=random(),verifier=await passwordVerifier(next,salt)
    if(!form.isConnected||!modal.open||record.pilot!==pilotKey)return
    if(JSON.parse(localStorage.getItem(key))?.verifier!==record.verifier)throw Error()
    localStorage.setItem(key,JSON.stringify({...record,salt,verifier}))
    form.reset()
    pop('Password updated','<p>Use your new password the next time you log in here. Your recovery code still works.</p>'+btn('Done','modal.close()','primary'))
   }catch{error.textContent='Couldn’t update your password. Please try again.'}
   finally{submit.disabled=false}
  }
 }

 return {start,leave,changePassword,save,sync,
  get active(){return synced.active||!!pilotKey},get guest(){return pilotKey===guestKey}}
})()
