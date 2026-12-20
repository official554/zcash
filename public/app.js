function art(name,size=38){return '<img class="assetIcon" src="icons/'+name+'.webp" width="'+size+'" height="'+size+'" alt="">'}
const $=q=>document.querySelector(q),modal=$('dialog'),money=n=>'₱'+n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}),day=simulator.day
const {bots,botModels,cost,rate,activityName}=simulator
const artwork = [
 {tone:'#d4f6b8', src:'bots/pixel-new.webp', alt:'Silver humanoid robot with green lights', face:'50% 0% / 100%', role:'Micro Mining Agent'},
 {tone:'#bae6ff', src:'bots/echo-new.webp', alt:'Silver humanoid robot with blue lights', face:'50% 0% / 100%'},
 {tone:'#ffebad', src:'bots/spark-new.webp', alt:'Dark metallic humanoid robot with gold lights', face:'50% 0% / 100%'},
 {tone:'#ffc7ca', src:'bots/bolt-new.webp', alt:'Black humanoid robot with red lights', face:'50% 0% / 100%'},
 {tone:'#ddd1ff', src:'bots/nova-new.webp', alt:'White humanoid robot with orange lights', face:'50% 0% / 100%'},
 {tone:'#adedef', src:'bots/nexus-new.webp', alt:'Dark humanoid robot with purple lights', face:'50% 0% / 100%'},
 {tone:'#ffdfbd', src:'bots/titan-new.webp', alt:'Armored dark robot with gold lights', face:'50% 0% / 100%'},
 {tone:'#ffe3a5', src:'bots/omega-new.webp', alt:'Silver and black humanoid robot', face:'50% 0% / 100%'}
]
function botImage(i){
 const {src}=artwork[i]
 const alt=bots[i]+' — '+artwork[i].alt
 return `<img class="botArt newBotArt" data-bot-level="${i+1}" src="${src}" alt="${alt}">`
}

// Paths follow the joints on the original artwork. Both views use the same
// coordinates, with a small overlap at each moving joint.
const botParts={
 Scout:{
  body:'M0 650H534L582 639Q680 638 781 626L887 650H1254V1254H0Z',
  head:'M0 0H1254V614L887 614Q739 642 562 641L420 636H0Z'
 },
 Courier:{
  body:'M0 0H1254V268H900L827 357L809 442Q772 536 842 626L890 667H1254V1254H0Z',
  rightArm:'M907 264H1140V685H897L833 627Q766 537 801 445L828 362Z'
 },
 Builder:{
  body:'M0 0H1254V174H979L934 222L924 322L876 401Q866 508 917 588H1254V1254H0V704H352Q444 594 371 471L326 424L319 290H0Z',
  leftArm:'M97 295H316L323 429L377 471Q449 594 356 703H97Z',
  rightArm:'M978 179H1188V602H916Q859 511 870 401L929 324L938 227Z'
 },
 Mechanic:{
  body:'M0 397H347Q386 419 365 504L334 566Q360 687 266 863V1254H983V852Q980 741 932 552C904 490 867 410 911 397H1254V0H0Z',
  leftArm:'M0 395H349Q390 417 370 504L339 566Q365 687 270 869L252 946H0Z',
  rightArm:'M1254 395H907C863 410 900 490 928 552Q976 741 978 855L997 946H1254Z',
  dial:'M775 507a51 51 0 1 0 0 102a51 51 0 1 0 0 -102'
 },
 Navigator:{
  body:'M0 302H561L568 290L623 294L631 310L696 333L715 442L735 475L677 515L820 553H1254V1254H0Z',
  head:'M0 0H788V298H665L561 292H0Z',
  forearm:'M759 292H1000V531H696Q677 484 714 443Z'
 },
 Guardian:{
  body:'M0 401L483 391Q615 391 717 381L844 416L811 480L812 550L841 612L853 654L880 716H1254V1254H0Z',
  head:'M0 0H1254V322H849L760 378Q631 400 477 381L0 370Z',
  fist:'M847 334H1116V704H908L848 630L831 592Q803 580 818 547Q798 524 820 492Q802 469 831 445Z'
 },
 Captain:{
  leftArm:'M222 374H466Q498 376 511 417L490 438L474 488L470 568L442 615L438 810L405 901H216Z',
  rightArm:'M1032 374H789Q758 376 744 417L766 438L782 488L786 568L814 615L816 810L850 901H1038Z',
  leftJet:'M440 1113Q514 1104 581 1113V1254H440Z',
  rightJet:'M673 1113Q743 1104 812 1113V1254H673Z',
  body:'M495 438L511 414L548 392L630 385L708 392L747 414L764 438Q795 483 788 560L759 611L819 663V821L867 858V1115L797 1125H680L627 1104L577 1125H449L391 1115V858L437 818V663L501 611L468 560Q460 482 495 438Z',
  dial:'M633 470a46 46 0 1 0 0 92a46 46 0 1 0 0 -92',
  head:'M337 0H916V359H809Q778 385 690 390Q629 394 562 390Q487 384 445 359H337Z'
 }
}
function movingBot(name,{src,alt,sprite}){
 const id=name.toLowerCase()
 const frame=sprite?'0 0 144 166':'0 0 1254 1254'
 const ready=name==='Captain'?` onload="this.ownerSVGElement.classList.add('artReady')"`:''
 const image=sprite
  ? `<image id="${id}-art" href="2.webp" x="${72-sprite[0]}" y="${83-sprite[1]}" width="523" height="934"/>`
  : `<image id="${id}-art" href="${src}" width="1254" height="1254"${ready}/>`
 const parts=Object.entries(botParts[name])
 const cuts=parts.map(([part,d])=>`<clipPath id="${id}-${part}"><path d="${d}"/></clipPath>`).join('')
 const layers=(motion={})=>parts.map(([part])=>`<g class="${part}">${motion[part]||''}<use href="#${id}-art" clip-path="url(#${id}-${part})"/></g>`).join('')
 if(name==='Captain')return captainFlight(alt,image,cuts,layers)
 const shadow=sprite?'<ellipse class="floor" cx="72" cy="150" rx="24" ry="3"/>':''
 // Guardian's raised hand normally covers the shoulder socket.
 const joint=name==='Guardian'?'<ellipse cx="829" cy="525" rx="58" ry="83" fill="#402530"/>':''
 return `<svg class="botArt ${id}" role="img" aria-label="${alt}" viewBox="${frame}">
  <defs>${image}${cuts}</defs>${shadow}<g class="pose">${joint}${layers()}</g>
 </svg>`
}
// The floor stays still as the suit rises. The dark joint inserts keep
// the shoulder and neck pivots covered when the armour moves apart.
function captainFlight(alt,image,cuts,layers){
 // Apply the motion in SVG coordinates before downsampling the artwork.
 const cycle=2.8
 const move=(type,values,times,duration=cycle,begin=0)=>{
  const ease=times.slice(1).map(()=>'.42 0 .58 1').join(';')
  return `<animateTransform attributeName="transform" type="${type}" values="${values.join(';')}" keyTimes="${times.join(';')}" calcMode="spline" keySplines="${ease}" begin="${begin}s" dur="${duration}s" repeatCount="indefinite"/>`
 }
 const pivot=(center,angles,times,duration,begin)=>move('rotate',angles.map(a=>a+' '+center),times,duration,begin)
 const flight=[0,.48,1],lift=[0,.38,.62,1]
 const joints={
  head:pivot('628 389',[0,-7,-7,2,6,6,0,0],[0,.15,.27,.45,.64,.73,.95,1],cycle*2),
  leftArm:pivot('449 477',[0,17,12,0],lift),
  rightArm:pivot('805 477',[0,-20,-14,0],lift,cycle,-.13)
 }
 return `<svg class="botArt captain" role="img" aria-label="${alt}" style="--flight:${cycle}s" viewBox="0 0 1254 1460">
  <defs>${image}${cuts}
   <radialGradient id="captain-shadow"><stop stop-color="#603813" stop-opacity=".48"/><stop offset="1" stop-color="#603813" stop-opacity="0"/></radialGradient>
   <radialGradient id="captain-light"><stop stop-color="white"/><stop offset=".34" stop-color="#ffed85" stop-opacity=".8"/><stop offset="1" stop-color="#ff9c00" stop-opacity="0"/></radialGradient>
  </defs>
  <ellipse class="ground" cx="627" cy="1415" rx="375" ry="43" fill="url(#captain-shadow)"/>
  <g class="pose">
   ${move('translate',['-9 146','14 22','-9 146'],flight)}
   <g class="bank">
    ${pivot('627 585',[-1.4,1.6,-1.4],flight)}
    <g class="joints" fill="#18151c"><ellipse cx="628" cy="391" rx="70" ry="24"/>
     <ellipse cx="477" cy="492" rx="38" ry="58"/><ellipse cx="779" cy="492" rx="38" ry="58"/>
    </g>
    ${layers(joints)}
    <g class="power" fill="url(#captain-light)">
     <circle cx="633" cy="516" r="88"/>
     <ellipse cx="512" cy="1151" rx="102" ry="94"/><ellipse cx="742" cy="1151" rx="102" ry="94"/>
    </g>
   </g>
  </g>
 </svg>`
}
function botAvatar(i){
 const {src,face,tone}=artwork[i]
 const crop=`url(${src}) ${face}`
 return `<span class="bubble" aria-hidden="true" style="background:${tone} ${crop} no-repeat"></span>`
}

const paths=['M4 11L12 4L20 11V21H15V14H9V21H4Z','M12 3V7M10 3H14M4 7H20V20H4ZM1 12V16M23 12V16M9 12V14M15 12V14','M12 3a3 3 0 1 0 .01 0M5 15a3 3 0 1 0 .01 0M19 15a3 3 0 1 0 .01 0M12 9V12L5 15M12 12L19 15','M12 3a4 4 0 1 0 .01 0M4 21Q4 14 12 14T20 21Z','M3 5H19V8H3V5V20H21V8H18M21 12H15V16H21','M4 17H20L18 14V9A6 6 0 0 0 6 9V14ZM10 20Q12 23 14 20']
const icon=i=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[i]+'"/></svg>',btn=(t,a,c='')=>'<button class="'+c+'" onclick="'+a+'">'+t+'</button>',row=(a,b)=>'<div class="row">'+a+b+'</div>',item=(e,t,d,a,b='')=>btn('<span class="symbol">'+e+'</span><span>'+t+'<small>'+d+'</small></span>'+(b?'<span class="tag">'+b+'</span>':''),a,'item'),stat=(l,v)=>'<div class="stat"><label>'+l+'</label><b>'+v+'</b></div>'
let s,page=0,period=0
function newPilot(){
 return {name:'Pilot',balance:50,fleet:[],members:0,
  log:[['Welcome credit',50,day()]]}
}
const save=()=>account.save(s)
function log(label,n,d=day()){
 simulator.add(s,label,n,d)
 save()
}
const sum=(from,type='')=>simulator.earnings(s,from,type)
let renderedDay=-1
let syncedCreditRefresh=0
function settle(){
 if(synced.active){renderedDay=day();return}
 const now=Date.now()
 if(simulator.settle(s,now))save()
 renderedDay=day(now)
}
function countdown(nextAt){
 const seconds=Math.max(0,Math.ceil((nextAt-Date.now())/1000))
 return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60]
  .map(n=>String(n).padStart(2,'0')).join(':')
}
function dailyPanel(homeView=false){
 const {active,next,posted,nextAt}=simulator.daily(s)
 const timer=active?`<span class="credit-clock" role="timer" aria-label="Time to next credit">${countdown(nextAt)}</span>`:''
 const notice=active?'Each bot credits every 24 hours from its last credit':'Activate a bot to start a 60-cycle schedule.'
 return `<div class="daily-panel${homeView?' wide daily-home':''}">
  <div class="daily-head"><h2>Daily interest</h2><span class="demo-label">Credits</span></div>
  <div class="daily-values">
   <div><small>Credited today</small><strong>${money(posted)}</strong></div>
   <div><small>Next credit</small><strong>${money(next)}</strong></div>
  </div>
  <div class="daily-note"><span>${notice}</span>${timer}</div>
  ${homeView?`<div class="daily-actions">${btn(icon(1)+'My fleet','fleet()')}${btn('Top up','wallet(1)','active')+btn('Withdraw','wallet(-1)')}</div>`:''}
 </div>`
}
// Reconcile due credits, Manila-day missions, background tabs, and other tabs.
// Never discard an in-progress amount or profile form.
function refreshCredits(){
 if(!account.active)return
 if(synced.active)return synced.refresh()
 const updated=account.sync()
 const now=Date.now()
 if(updated||renderedDay!==day(now)||simulator.due(s,now)){
  render()
  if(modal.open){
   if(modal.classList.contains('fleet-view'))fleet()
   else if(modal.classList.contains('wallet-view'))wallet()
   else if(modal.classList.contains('activity-view'))activity(modal.dataset.filter)
   else if(modal.classList.contains('botSheet'))sheet(Number(modal.dataset.bot))
   else if(modal.classList.contains('review'))reviewCredit()
   else if(modal.querySelector('#credits'))creditForm()
   else if(modal.classList.contains('topup-history'))creditHistory()
   else if(modal.querySelector('[data-balance]'))modal.querySelector('[data-balance]').textContent=money(s.balance)
  }
 }
}
function clockTick(){
 if(!account.active||document.hidden)return
 const now=Date.now()
 if(renderedDay!==day(now)||simulator.due(s,now)){
  if(!synced.active||now-syncedCreditRefresh>=30000){
   syncedCreditRefresh=now
   refreshCredits()
  }
 }
 const nextAt=simulator.daily(s,now).nextAt
 for(const timer of document.querySelectorAll('.credit-clock'))timer.textContent=countdown(nextAt)
}
setInterval(clockTick,1000)
addEventListener('pageshow',refreshCredits)
addEventListener('focus',refreshCredits)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshCredits()})
function go(i){
 if(i===3||page===3)history.replaceState(null,'',location.pathname+(i===3?'#me':i===1?'#bots':''))
 page=i
 modal.close()
 render()
 scrollTo(0,0)
}
function pop(title,body){modal.className='';modal.innerHTML=row('<h2>'+title+'</h2>',btn('✕','modal.close()','link'))+body;if(!modal.open)modal.showModal()}
function historyList(filter='',limit=9999){
 const list=s.log.filter(([label])=>filter==='Interest'?simulator.isOutput(label):!filter||activityName(label).startsWith(filter))
 return list.slice(0,limit).map(([t,n,d])=>{
  const name=activityName(t)
  const label=simulator.isOutput(t)?name.replace(/ output$/,' · Daily interest')
   :name.replace(/^Top-up · (InstaPay|GCash|Maya)(?: simulation)?$/,'Top-up · $1')
        .replace(/^Withdrawal · (GCash|Maya)(?: simulation)?$/,'Withdrawal · $1')
        .replace(/\s+simulation$/,'')
  const date=new Date(d*86400000).toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric',year:'numeric'})
  return `<div class="item ledger-row"><span class="symbol">${n>0?'🪙':'🤖'}</span>
   <span>${label}<small>${date}</small></span>
   <b class="${n>0?'green':''}">${n>0?'+':n<0?'−':''}${money(Math.abs(n))}</b></div>`
 }).join('')||'<p>No transactions yet.</p>'
}
function activity(f=''){
 const title=f==='Interest'?'Daily interest':f?f+' history':'Activity'
 pop(title,`<p>Virtual credits · Manila time</p><div class="stack">${historyList(f)}</div>`)
 modal.className='activity-view'
 modal.dataset.filter=f
}
const miner='<span class="miner-art dash-miner"><img src="icons/cash-miner.webp" width="2048" height="2048" alt=""></span>'
const wordmark='<div class="brand fleet-brand"><b><span>Z</span>cash</b><small>Simulator</small></div>'
const sources=['Bots','Team','Perks']
const palette=['#ffc149','#66d8dd','#bd9dff']
const breakdown=d=>simulator.breakdown(s,d)
function sourceList(parts){
 return parts.map((v,i)=>`<div class="source-row"><span style="--dot:${palette[i]}">${sources[i]}</span><b>${money(v)}</b></div>`).join('')
}
function showDay(d){
 const {total,parts}=breakdown(d)
 const label=new Date(d*86400000).toLocaleDateString('en-PH',{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'})
 pop(label,`<p>Virtual credits earned</p><h1>${money(total)}</h1><div class="earn-list">${sourceList(parts)}</div>`+btn('View activity','activity()','primary'))
}
function weekPanel(){
 const end=day(),days=Array.from({length:7},(_,i)=>breakdown(end-6+i))
 const peak=Math.max(...days.map(v=>v.total),1)
 const week=sum(end-6)
 const bars=days.map(({total,parts},i)=>{
  const date=end-6+i,label=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][(date+4)%7]
  const segments=parts.map((v,k)=>v>0?`<i style="flex:${v};background:${palette[k]}"></i>`:'').join('')
  return `<button onclick="showDay(${date})" title="${label} · ${money(total)}" aria-label="${label}, ${money(total)} earned" class="${i===6?'present':''}"><span class="column"><span style="height:${total?Math.max(5,total/peak*100):0}%">${segments}</span></span>${label}</button>`
 }).join('')
 return `<section class="weekly"><div class="row"><h2>This week</h2><small>Last 7 days</small></div>
 <div class="week-totals"><strong>${money(week)}</strong><small>Daily average ${money(week/7)}</small></div>
 <div class="week-bars">${bars}</div><div class="week-key">${sources.map((t,i)=>`<span style="--dot:${palette[i]}">${t}</span>`).join('')}</div></section>`
}
function home(){
 const {total,parts}=breakdown(day()),claimed=s.claim===day()
 const count=s.fleet.length,joined=s.log.filter(x=>x[2]===day()&&x[0]==='Referral commission').length
 const pilot=s.name.replace(/[^a-zA-Z0-9 _-]/g,'').trim()||'Pilot'
 const hour=new Date(Date.now()+8*3600000).getUTCHours()
 const greeting=hour<12?'morning':hour<18?'afternoon':'evening'
 const one=total?parts[0]*100/total:0,two=total?(parts[0]+parts[1])*100/total:0
 const mix=total?`conic-gradient(${palette[0]} ${one}%,${palette[1]} ${one}% ${two}%,${palette[2]} ${two}%)`:'var(--edge)'
 return `<section class="welcome-wallet">
 <div class="miner-stage">${miner}</div>
 <div class="welcome-data"><h1>Good ${greeting}, <span>${pilot}</span></h1>
 ${btn(icon(1)+count+(count===1?' bot':' bots')+' in fleet','fleet()','fleet-count')}
 <div class="earn-number"><p>Virtual credits earned today</p><strong style="--digits:${money(total).length}">${money(total)}</strong></div>
 </div>
 ${btn((count?'View my fleet':'Activate your first bot'),count?'fleet()':'go(1)','primary')}
 </section>
 ${weekPanel()}
 ${dailyPanel(true)}
 <div class="stack snapshots">
 <section><h2>Today’s mix</h2><div class="split-today">
 <div class="donut" style="--digits:${money(total).length};background:${mix}"><b>${money(total)}</b></div>
 <div class="earn-list">${sourceList(parts)}</div></div></section>
 <section class="reward-panel"><div class="row"><h2>Next rewards</h2>${btn('Team','go(2)','link')}</div>
 <div class="join-stats"><span>Team today <b>+${joined}</b></span><span>${s.members} ${s.members===1?'member':'members'}</span></div>
 ${item(art('trophy'),'Team milestone',Math.min(s.members,5)+' of 5 members <progress max="5" value="'+Math.min(s.members,5)+'"></progress>','go(2)',s.members>=5?'Earned':'₱250.00')}</section>
 </div>
 <section class="missions"><div class="row"><h2>Today’s missions</h2><small>${claimed?'Checked in':'Reward ready'}</small></div>
 ${item(art('checkin'),'Daily check-in','₱2.00 – ₱10.00','claim()',claimed?'Done':'Claim')}
 ${item(art('lottery'),'Lucky capsules','One spin per check-in','spin()',s.spin===day()?'Done':'Play')}
 ${item(art('gift-code'),'Gift code','Exchange a code for a reward','gift()','Enter')}
 ${item(art('sparkles'),'Invite','Build your team','go(2)','Open')}</section>
 <section class="wide recent"><div class="row"><h2>Recent activity</h2>${btn('View all','activity()','link')}</div>${historyList('',3)}</section>`
}
function dashboardHeader(){
 const title=page?'<h1>'+['','Bot showroom','My team','Me'][page]+'</h1>':wordmark
 const primary=page===3?'<button class="me-helper" type="button" aria-label="Open Zcash help" onclick="profile.support()"><img src="pilot.svg" alt=""></button>':page===1?btn(icon(1)+'My fleet · '+s.fleet.length,'fleet()','show-fleet'):btn(icon(4)+(s.hideBalance?'••••••':money(s.balance)),'wallet()','wallet')
 const bell=btn(icon(5)+(s.read?'':'<span class="badge">2</span>'),'messages()','round').replace('<button','<button aria-label="Messages"')
 $('header').innerHTML=title+'<div class="header-tools">'+primary+bell+'</div>'
 $('nav').innerHTML=['Home','Bots','Team','Me'].map((t,i)=>`<button onclick="go(${i})" ${i===page?'class="active" aria-current="page"':''}>${icon(i)}${t}</button>`).join('')
}

function claim(){if(synced.active)return synced.act('claim');if(s.claim==day())return pop('Already claimed','<p>Come back tomorrow for another reward.</p>');s.claim=day();reward('Check-in reward',2+Math.floor(Math.random()*9))}
function reward(t,n){log(t,n);render();pop(art('giftbox',36)+t,'<p>'+money(n)+' added to your virtual wallet.</p>')}
function spin(){if(synced.active)return synced.act('spin');if(s.claim!==day()||s.spin==day())return pop('Lucky capsules','<p>'+(s.claim!==day()?'Check in to unlock a spin.':'Your next spin unlocks with tomorrow’s check-in.')+'</p>'+(s.claim!==day()?btn('Check in','claim()','primary'):''));s.spin=day();reward('Capsule reward',Math.ceil(Math.random()*20))}
function gift(){pop('Gift code','<input aria-label="Gift code" placeholder="Enter code"><small>Try ZCASH for a one-time bonus.</small>'+btn('Redeem','redeem()','primary'))}
function redeem(){if(synced.active)return synced.act('gift',{code:$('dialog input').value});if(s.gift||!['ZCASH','GRIDBOT'].includes($('dialog input').value.trim().toUpperCase()))return $('dialog small').textContent=s.gift?'Already redeemed.':'Invalid code.';s.gift=true;reward('Gift code',300)}
function highlightTier(index){
 document.querySelectorAll('.bot-grid .tabs button').forEach((b,i)=>{
  b.classList.toggle('on',i===index)
  b.setAttribute('aria-pressed',String(i===index))
 })
}
function jumpTier(index){
 highlightTier(index)
 document.getElementById(index).scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
}
function catalog(){
 const tiers=['Starter','Advanced','Premium']
 const tabs=tiers.map((t,i)=>`<button class="${i===0?'on':''}" aria-pressed="${i===0}" onclick="jumpTier(${i})">${t}</button>`).join('')
 const groups=[[0],[1,2,3,4],[5,6,7]].map((group,k)=>{
  const cards=group.map(i=>{
   const picture=`<div class="robot" style="--tone:${artwork[i].tone}"><label>L${i+1}</label>${botImage(i)}</div>`
   const title=row('<h2>'+bots[i]+'</h2>','<b>'+money(cost[i])+'</b>')
   const stats=stat('Daily output',money(rate[i]))+stat('Works','60 days')
   return `<article onclick="if(!event.target.closest(&quot;button&quot;))openBot(${i})">${picture}<div class="info">${title}<div class="two">${stats}</div>${btn('View details','openBot('+i+')','primary')}</div></article>`
  }).join('')
  return `<div class="wide" style="scroll-margin-top:150px" id="${k}"><h3>${tiers[k]} bots</h3><div class="catalog">${cards}</div></div>`
 }).join('')
 return '<div class="wide tabs">'+tabs+'</div>'+groups
}
function activate(i,yes=false){
 if(!yes)return sheet(i)
 if(!modal.open||!modal.classList.contains('botSheet')||Number(modal.dataset.bot)!==i)return
 if(account.sync()||renderedDay!==day()||simulator.due(s,Date.now())){render();return sheet(i)}
 if(synced.active)return synced.act('activate',{bot:i})
 if(!simulator.activate(s,i))return sheet(i)
 s.fleet.at(-1).unit=crypto.randomUUID()
 save()
 render()
 fleet()
}
function browseBots(){
 if(selected>=0)return backBots()
 go(1)
}
function fleet(){
 const listing=s.fleet.map(({i,start,last},slot)=>{
  const left=Math.max(0,simulator.term-last+start)
  return `<button class="fleet-item op-link" onclick="openCenter(${slot})">
   ${botAvatar(i)}
   <div><b>${bots[i]} · L${i+1}</b><span class="active op-action">View Bot Operations</span></div>
   <span>${left?left+'d left':'Finished'}</span>
  </button>`
 }).join('')
 pop('My fleet',dailyPanel()+
  `<div class="stack fleet-list">${listing||'<p>Your fleet is empty.</p>'}</div>
  <p>Virtual credits only. Each bot runs for 60 days. Unused wallet credits earn no interest.</p>
  <div class="daily-actions">${btn('Interest history',"activity('Interest')",'link')}${btn('Browse bots','browseBots()','active')}</div>`)
 modal.className='fleet-view'
}
function wallet(mode=0,i=-1){
 if(synced.active)return synced.wallet(mode,i)
 if(mode===1)return startCredit(i)
 if(mode===0){
  pop('Virtual wallet',`<h1>${money(s.balance)}</h1><p>Credits have no cash value.</p>`+
   dailyPanel()+`<div class="two">${btn('Top up','wallet(1)','active')}${btn('Withdraw','wallet(-1)','stat')}</div>`+
   row(btn('Top-up history',"activity('Top-up')",'link'),btn('Interest history',"activity('Interest')",'link')))
  modal.className='wallet-view'
  return
 }
 const destination=s.payout==='Maya'?'Maya':'GCash'
 pop('Virtual wallet',`<h1>${money(s.balance)}</h1><p>Simulated withdrawal to ${destination}. No money will be transferred.</p><input type="number" aria-label="Amount" min="1" value="10"><small></small>`+btn('Simulate withdrawal','withdraw()','primary'))
}
function withdrawDemo(){
 const n=Number($('dialog input').value)
 if(account.sync())render()
 if(!Number.isInteger(n)||n<1||n>100000||n>s.balance)return $('dialog small').textContent='Use a whole amount from 1 to 100,000 within your available funds.'
 log('Withdrawal · '+(s.payout==='Maya'?'Maya':'GCash'),-n)
 render()
 wallet()
}
function team(){return '<section class="team">'+row('<div><label>Total members</label><div class="big">'+s.members+'</div></div>',miner)+'<div class="pair">'+stat('Direct',s.members)+stat('Active',s.members)+stat('Activations','₱'+s.members*300)+'</div><label>Commission per level</label>'+['Friends you invite','Their invitees','One level further'].map((t,i)=>'<div class="row" data-tier="'+i+'">L'+(i+1)+' · '+t+'<b>'+[30,2,1][i]+'%</b></div>').join('')+'<div class="two referral-actions">'+btn('Preview link','previewReferral()','stat')+btn('Copy invite link','copyLink(this)','primary')+'</div>'+'<p class="center">Invite code · ZCASH</p></section><div class="stack"><section><h2>Team commissions</h2><h1 class="green">'+money(sum([day(),day()-6,0][period],'Referral'))+'</h1><div class="tabs">'+['Today','This week','Total'].map((t,i)=>btn(t,'period='+i+';render()',period===i?'on':'')).join('')+'</div>'+btn('Commission history',"activity('Referral')",'link')+'</section><section><h2>How referrals work</h2><p>Earn a 30% virtual commission based on each referred team’s activated bot.</p><br>'+btn('Simulate a new member','member()','primary')+'</section></div>'}
function member(){if(synced.active)return synced.act('team');s.members++;if(s.members==5)log('Team milestone',250);reward('Referral commission',90)}
async function copyLink(el){let url=location.origin+'/?invite=ZCASH';try{await navigator.clipboard.writeText(url);el.textContent='Copied!'}catch{pop('Invite link','<input readonly value="'+url+'">');$('dialog input').select()}}
function previewReferral(){
 const url=location.origin+'/?invite=ZCASH',safeUrl=url.replaceAll('&','&amp;').replaceAll('"','&quot;')
 pop('Referral link preview','<article class="referral-preview"><img src="/preview.jpeg" alt="Zcash referral preview"><div class="referral-preview-copy"><small>'+location.host.replace(/^www\./,'')+'</small><h3>ZEC crypto mining</h3><p>Unlock the power of AI-Bots to mine ZEC more efficiently, securely, and reliably.</p></div></article><input class="referral-preview-url" aria-label="Referral link" readonly value="'+safeUrl+'"><div class="two referral-preview-actions">'+btn('Copy link','copyPreviewLink(this)','primary')+'<a class="referral-open" href="'+safeUrl+'" target="_blank" rel="noopener noreferrer">Open link</a></div>')
 modal.className='referral-preview-modal'
}
async function copyPreviewLink(el){const input=$('dialog .referral-preview-url');if(!input)return;try{await navigator.clipboard.writeText(input.value);el.textContent='Copied!'}catch{input.select();document.execCommand('copy')}}
function edit(){pop('Edit profile','<input aria-label="Display name" maxlength="18" value="'+s.name+'">'+btn('Save','renamePilot()','primary'))}
function renamePilot(){if(synced.active)return synced.act('rename',{name:$('dialog input').value});s.name=$('dialog input').value.replace(/[^a-zA-Z0-9 _-]/g,'').trim()||'Pilot';save();modal.close();render()}
function messages(){s.read=true;save();render();pop('Messages','<h3>Welcome to Zcash</h3><p>Use gift code ZCASH for ₱300 in virtual credits.</p><h3>Fleet guide</h3><p>Each bot posts virtual output every 24 hours after activation for up to 60 cycles. Your profile saves your fleet and virtual credits.</p>')}

var lastView, pageMotion
function render(){
 const view=page+':'+selected
 if(view!==lastView && !matchMedia('(prefers-reduced-motion: reduce)').matches && $('main').animate){
  pageMotion?.cancel()
  pageMotion=$('main').animate([{opacity:.35,translate:'0 9px'},{opacity:1,translate:'0 0'}],{duration:245,easing:'cubic-bezier(.2,.8,.25,1)'})
 }
 lastView=view
 settle()
 const me=page===3&&selected<0
 document.body.classList.toggle('profile-view',me)
 document.title=me?'Me · ZEC worker':'ZEC worker'
 if(selected>=0)return details(selected)
 dashboardHeader()
 $('main').innerHTML=me?profile.view():'<div class="grid '+['home-grid','bot-grid','team-grid'][page]+'">'+[home,catalog,team][page]()+'</div>'
}
let selected=-1,previousScroll=0,days=7
const botHash=name=>'#bots/'+name.toLowerCase()
function openBot(i){
 previousScroll=scrollY
 history.pushState({fromBots:true},'',botHash(bots[i]))
 routeBot()
}
function backBots(){
 if(history.state?.fromBots)return history.back()
 history.replaceState(null,'',location.pathname+'#bots')
 routeBot()
}
function routeBot(){
 if(!account.active)return account.start()
 modal.close()
 const back=selected>=0
 selected=bots.findIndex(b=>location.hash===botHash(b))
 if(selected<0){
  selected=botModels.findIndex(model=>location.hash===botHash(model))
  if(selected>=0)history.replaceState(history.state,'',botHash(bots[selected]))
 }
 document.body.classList.toggle('detail',selected>=0)
 if(location.hash==='#me')page=3
 else if(selected>=0||back||location.hash==='#bots')page=1
 days=7
 render()
 scrollTo(0,back&&selected<0?previousScroll:0)
 updateTitle()
}
function updateTitle(){
 document.body.classList.toggle('condensed',selected>=0&&scrollY>235)
 if(page!==1||selected>=0||!$('.bot-grid'))return
 const bottom=scrollY+innerHeight>=document.documentElement.scrollHeight-2
 const tier=bottom||document.getElementById('2').getBoundingClientRect().top<=155?2:
  document.getElementById('1').getBoundingClientRect().top<=155?1:0
 const active=$('.bot-grid .tabs button.on')
 if(!active||active!==active.parentElement.children[tier])highlightTier(tier)
}
addEventListener('scroll',updateTitle,{passive:true})
addEventListener('popstate',routeBot)
history.scrollRestoration='manual'
function simulate(value){
 days=Number(value)
 const range=$('#duration')
 range.value=days
 range.style.setProperty('--fill',(days-1)/59*100+'%')
 $('#elapsed').textContent='Collected by day '+days
 $('#result').textContent=money(rate[selected]*days)
 $('#day').textContent='Day '+days
 document.querySelectorAll('.preset button').forEach(b=>b.setAttribute('aria-pressed',b.textContent===days+' days'))
}
function details(i){
 const {tone,role}=artwork[i],name=bots[i]+' · L'+(i+1),total=rate[i]*60
 const subtitle=role?'<p class="bot-role">'+role+'</p>':''
 const step=(n,e,t,d,v)=>'<div class="step"><span>'+e+'</span><label>0'+n+'</label><h2>'+t+'</h2><p>'+d+'</p><strong>'+money(v)+(n===2?' <small>per day</small>':'')+'</strong></div>'
 $('header').innerHTML='<button aria-label="Back to showroom" onclick="backBots()"><svg viewBox="0 0 24 24"><path d="M15 5L8 12L15 19" fill="none" stroke="currentColor" stroke-width="2.5"/></svg></button><b>'+name+'</b>'
 $('nav').innerHTML='<div><small>Virtual balance</small><br><b>'+money(s.balance)+'</b></div>'+btn('Activate this bot','activate('+i+')','primary')
 $('main').innerHTML='<div class="portrait" style="--tone:'+tone+'">'+botImage(i)+'</div><div class="spec"><h1>'+name+'</h1>'+subtitle+'<p>'+money(cost[i])+' · 60 days · Virtual credits</p></div><div class="columns"><div class="steps"><label>How it works</label>'+
 step(1,'👛','Activate once','Use '+money(cost[i])+' from your virtual wallet to activate '+bots[i]+'.',cost[i])+
 step(2,'🤖','Daily virtual output','Every 24 hours after activation, this bot adds '+simulator.percent(i)+' of its price in virtual credits for up to 60 cycles.',rate[i])+
 step(3,'🪙','Your total output','Across 60 cycles, generated output equals '+(total/cost[i]*100).toLocaleString('en-US',{maximumFractionDigits:2})+'% of the activation cost.',total)+
 '</div><div class="stack"><section class="sim"><span style="float:right;font-size:32px">🪙</span><h2>Output simulator</h2><p>Drag to see how many credits you collect by each day.</p><div class="center"><label for="duration" id="elapsed"></label><output id="result" for="duration"></output></div><input id="duration" type="range" min="1" max="60" oninput="simulate(this.value)"><div class="row"><small>Day 1</small><b id="day"></b><small>Day 60</small></div><div class="preset">'+[7,15,60].map(n=>btn(n+' days','simulate('+n+')')).join('')+'</div><p>These simulated credits have no cash value.</p></section><section><h2>What’s included</h2>'+['Daily output','Level '+(i+1),'Automatic wallet credits'].map(t=>'<div class="included">'+t+'</div>').join('')+'</section><section><h2>About this bot</h2><p>'+bots[i]+' is a level '+(i+1)+' '+(i===0?'starter':i<5?'advanced':'premium')+' bot. After activation, track its remaining days in My fleet and see each credit in Activity. The cycle ends after 60 days.</p></section></div></div>'
 simulate(days)
}
let creditBot=-1,amount='',channel='InstaPay',pendingCredit=null
function panel(style,html){
 modal.className=style
 modal.innerHTML=html
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
function sheet(i){
 const low=s.balance<cost[i]
 panel('botSheet',botAvatar(i)+`<h2>${bots[i]} · L${i+1}</h2>
  <b class="green">+${money(rate[i])} in virtual credits every 24 hours</b>
  <div class="priceBox">
   ${row('<small>Bot price</small>','<b>'+money(cost[i])+'</b>')}
   ${row('<small>Available balance</small>','<b class="'+(low?'shortfall':'green')+'">'+money(s.balance)+'</b>')}
   ${row('<small>Daily virtual output</small>','<b>'+simulator.percent(i)+'</b>')}
  </div>
  <p>${low?'You need '+money(cost[i]-s.balance)+' more in virtual credits to activate this bot.':'Your first virtual credit arrives 24 hours after activation. Output repeats every 24 hours for up to 60 cycles.'}</p>`+
  btn(low?icon(4)+' Top up first':'Confirm activation',low?'startCredit('+i+')':'activate('+i+',true)','primary')+
  btn('Cancel','modal.close()','link'))
 modal.dataset.bot=String(i)
}
function startCredit(i=-1){
 if(synced.active)return synced.wallet(1,i)
 creditBot=i
 amount=simulator.suggestedTopUp(i,s.balance)
 channel='InstaPay'
 creditForm()
}
function creditHeader(title,action){
 return `<div class="row credit-header"><button class="backCredit" aria-label="Back" onclick="${action}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 5l-7 7 7 7"/></svg></button><h2>${title}</h2><button class="link" aria-label="Close" onclick="modal.close()">✕</button></div>`
}
function creditForm(){
 pendingCredit=null
 const back=creditBot>=0?'sheet(creditBot)':page===3?'modal.close()':'wallet()'
 const quick=[300,800,1500,3000,5000,8000]
 panel('credit',creditHeader('Top up',back)+
  `<div class="row credit-tools"><small>Balance ${money(s.balance)}</small>${btn('Top-up history','creditHistory()','link')}</div>
   <section class="center amount-card">
    <label for="credits">Virtual credits</label>
    <div class="entry">₱<input id="credits" aria-label="Virtual credit amount" inputmode="none" placeholder="0" autocomplete="off" aria-describedby="limits"></div>
    <small id="limits" aria-live="polite"></small>
    <div class="quick">${quick.map(n=>btn('₱'+n.toLocaleString('en-US'),'setAmount('+n+')')).join('')}</div>
   </section>
   <div class="row method-title"><b>Top-up method</b></div>
   <div class="methods" role="group" aria-label="Simulated methods">
    ${simulator.methods.map((method,j)=>btn(j===0?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 3h6v6H3zM15 3h6v6h-6zM3 15h6v6H3zM14 14h3v3h4M14 20h3M21 13v2M21 20v2"/></svg>InstaPay':method,'chooseChannel('+j+')')).join('')}
   </div>
   <small class="credit-note">ZEC credits only.</small>
   <div class="keys">${[1,2,3,4,5,6,7,8,9,'.',0,'⌫'].map((t,j)=>btn(t,'digit('+j+')')).join('')}</div>
   ${btn('Review top-up','reviewCredit()','primary')}`)
 const field=$('#credits')
 field.oninput=()=>setAmount(field.value,true)
 field.onkeydown=e=>{if(e.key==='Enter')reviewCredit()}
 $('.keys button:last-child').setAttribute('aria-label','Delete digit')
 setAmount(amount)
 chooseChannel(simulator.methods.indexOf(channel))
}
function creditHistory(){
 panel('credit topup-history',creditHeader('Top-up history','creditForm()')+'<p>Virtual credits · Manila time</p>'+historyList('Top-up'))
}
function chooseChannel(j){
 channel=simulator.methods[j]
 modal.querySelectorAll('.methods button').forEach((b,k)=>b.setAttribute('aria-pressed',j===k))
}
function setAmount(v,typed=false){
 let value=String(v).replace(/^0+(?=\d)/,'').replace(/^\./,'0.')
 const valid=value===''||/^\d{1,5}(\.\d{0,2})?$/.test(value)
 amount=valid?value:''
 const field=$('#credits')
 if(!typed||valid)field.value=valid?amount:''
 field.style.width=(Math.min(8,Math.max(1.2,field.value.length+.12)))+'ch'
 const ok=simulator.validAmount(amount)
 field.setAttribute('aria-invalid',String(!ok&&field.value!==''))
 $('.credit .primary').disabled=!ok
 const hint=$('#limits')
 hint.textContent=!valid?'Use up to five digits and two decimal places.':Number(amount)>50000?'Maximum ₱50,000':Number(amount)>0&&Number(amount)<300?'Minimum ₱300':'₱300 to ₱50,000'
 hint.classList.toggle('shortfall',!ok&&field.value!=='')
}
function digit(j){
 const current=$('#credits').value
 if(j===11)return setAmount(current.slice(0,-1))
 if(!/^\d{0,5}(\.\d{0,2})?$/.test(current+'123456789.0'[j]))return
 setAmount(current+'123456789.0'[j])
}
function demoQR(value){
 const message=simulator.qrText(value)
 if(typeof qrcode!=='function')return '<p>QR preview unavailable.</p>'
 const code=qrcode(0,'M')
 code.addData(message)
 code.make()
 return `<div class="preview-qr">${code.createSvgTag({scalable:true,title:'QR showing the credit amount as text'})}</div>
  <p class="qr-guide">The QR shows a text preview only. No scan or bank transfer is needed.</p>`
}
function reviewCredit(){
 if(!simulator.validAmount(amount))return
 pendingCredit={value:amount,channel,bot:creditBot}
 const qr=channel==='InstaPay'
 panel('credit review',creditHeader('Review top-up','creditForm()')+
  `<section class="center">
   <span class="demo-label">${channel}${qr?' QR preview':''}</span>
   <h1>${money(Number(amount))}</h1><small>Credits</small>
   ${qr?demoQR(amount):'<p>This adds credits on this device.</p>'}
   <div class="priceBox">
    ${row('<small>Current balance</small>','<b>'+money(s.balance)+'</b>')}
    ${row('<small>New balance</small>','<b>'+money(s.balance+Number(amount))+'</b>')}
   </div>
  </section>
  ${btn('Confirm virtual top-up','finishCredit()','primary')}
  ${btn('Edit amount','creditForm()','link revise-credit')}`)
}
function finishCredit(){
 if(!pendingCredit||!modal.open||!modal.classList.contains('review'))return
 if(account.sync()||renderedDay!==day()||simulator.due(s,Date.now())){render();return reviewCredit()}
 const request=pendingCredit
 pendingCredit=null
 const before=s.balance
 if(!simulator.topUp(s,request.value,request.channel))return creditForm()
 try{save()}catch{
  s.balance=before
  s.log.shift()
  creditForm()
  $('#limits').textContent='Could not save credits. Check browser storage and retry.'
  return
 }
 amount=''
 render()
 const i=request.bot
 panel('credit credit-success',`<section class="center">
  <div class="success-mark"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5"><path d="M5 12l5 5L20 7"/></svg></div>
  <h2>Virtual credits added</h2>
  <h1 class="green">+${money(Number(request.value))}</h1>
  <p>${request.channel} · No money transferred</p>
  <div class="priceBox">${row('<small>New balance</small>','<b data-balance>'+money(s.balance)+'</b>')}</div>
  </section>${btn(i>=0?'Continue to '+bots[i]:'Done',i>=0?'sheet('+i+')':'modal.close()','primary')}
  ${btn('Top-up history',"activity('Top-up')",'link revise-credit')}`)
}
modal.addEventListener('close',()=>{if(!modal.open)pendingCredit=null})
account.start()

function addL8View(host){
 const stage=host.querySelector('.op-stage')
 const liveSwitch=host.querySelector('.op-switch')
 if(!stage||!liveSwitch)return
 const controls=document.createElement('div')
 controls.className='op-view-switch'
 controls.setAttribute('role','group')
 controls.setAttribute('aria-label','Mining center view')
 controls.innerHTML='<button type="button" data-view="workstation" aria-pressed="true">3D Workstation</button><button type="button" data-view="l8" aria-pressed="false">L8 Animation</button>'
 const image=document.createElement('img')
 image.className='op-l8-view'
 image.alt='Animated L8 mining view'
 image.loading='lazy'
 image.dataset.src='ops/l8-mining.webp'
 image.addEventListener('error',()=>{
  image.classList.add('is-error')
  const message=document.createElement('p')
  message.className='op-l8-error'
  message.setAttribute('role','alert')
  message.textContent='L8 animation could not be loaded.'
  stage.querySelector('.op-l8-error')?.remove()
  stage.append(message)
 })
 stage.append(image)
 controls.addEventListener('click',event=>{
  const button=event.target.closest('button[data-view]')
  if(!button)return
  const showL8=button.dataset.view==='l8'
  if(showL8&&!image.hasAttribute('src'))image.src=image.dataset.src
  stage.classList.toggle('is-l8-view',showL8)
  controls.querySelectorAll('button[data-view]').forEach(option=>option.setAttribute('aria-pressed',String(option===button)))
 })
 liveSwitch.insertAdjacentElement('afterend',controls)
}

async function openCenter(slot){
 const bot=s.fleet[slot]
 if(!bot)return
 modal.className='center-modal'
 modal.innerHTML='<div id="operations">Loading workstation…</div>'
 const host=$('#operations')
 try{
 const module=await import('./ops/center.js?v=fleet-24h-cycle-6')
 if(host.isConnected&&modal.open){
  module.open(host,bot,slot,bots[bot.i],cost[bot.i],simulator,fleet)
  if(bot.i===7)addL8View(host)
 }
 }catch(e){console.error(e);host.innerHTML='Could not load 3D tools. <button onclick="fleet()">Back to fleet</button>'}
}
