function art(name,size=38){return '<img class="assetIcon" src="icons/'+name+'.webp" width="'+size+'" height="'+size+'" alt="">'}
const $=q=>document.querySelector(q),modal=$('dialog'),money=n=>'₱'+n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}),day=simulator.day
const {bots,botModels,cost,rate,outputRate,activityName}=simulator
const artwork = [
 {tone:'#d4f6b8', src:'bots/sprout-trial.png', alt:'Lime green robot with a flexible neck', face:'52% 1% / 248%', role:'Micro Mining Agent'},
 {tone:'#bae6ff', src:'bots/scout.webp', alt:'Blue robot cat with glowing whiskers', face:'56% 0% / 138%'},
 {tone:'#ffebad', src:'bots/spark.webp', face:'47% 0% / 202%', alt:'Silver and yellow robot waving'},
 {tone:'#ffc7ca', src:'bots/bolt.webp', face:'49% 0% / 184%', alt:'Red and white robot cheering'},
 {tone:'#ddd1ff', src:'bots/mechanic.webp', alt:'Round purple robot with a glowing chest panel', face:'48% 0% / 166%'},
 {tone:'#adedef', src:'bots/navigator.webp', alt:'Tall teal robot with an outstretched hand', face:'43% 0% / 324%'},
 {tone:'#ffdfbd', src:'bots/guardian.webp', alt:'Orange robot giving a thumbs-up', face:'52% -10% / 175%'},
 {tone:'#ffe3a5', src:'bots/captain.webp?v=gold', alt:'Black and gold robot hovering on two glowing thrusters', face:'50% -4% / 199%'}
]
const gpuHardwareProfiles=[
 {model:'NVIDIA GeForce RTX 5060',tier:'Starter',memory:'8 GB GDDR7',cores:'3,840 CUDA cores',tops:'614 AI TOPS',bandwidth:'448 GB/s memory bandwidth'},
 {model:'NVIDIA GeForce RTX 5070 Ti',tier:'Advanced',memory:'16 GB GDDR7',cores:'8,960 CUDA cores',tops:'1,406 AI TOPS',bandwidth:'896 GB/s memory bandwidth'},
 {model:'NVIDIA GeForce RTX 5090',tier:'Premium',memory:'32 GB GDDR7',cores:'21,760 CUDA cores',tops:'3,352 AI TOPS',bandwidth:'1,792 GB/s memory bandwidth'}
]
function gpuHardwareProfile(workerIndex){
 if(!Number.isInteger(workerIndex)||workerIndex<0||workerIndex>=bots.length)return null
 return gpuHardwareProfiles[workerIndex<3?0:workerIndex<6?1:2]
}
function updateGpuHardwareProfile(workerIndex){
 const profile=gpuHardwareProfile(workerIndex)
 const model=$('[data-gpu-model]')
 const worker=$('[data-gpu-worker]')
 const tier=$('[data-gpu-tier]')
 const specs=$('[data-gpu-specs]')
 if(!model||!worker||!tier||!specs)return
 const setText=(element,value)=>{if(element.textContent!==value)element.textContent=value}
 setText(model,profile?.model||'No worker selected')
 setText(worker,profile?`L${workerIndex+1} ${bots[workerIndex]}`:'')
 setText(tier,profile?.tier||'')
 specs.hidden=!profile
 if(!profile)return
 for(const [key,value] of Object.entries({
  memory:profile.memory,cores:profile.cores,tops:profile.tops,bandwidth:profile.bandwidth
 })){
  const element=$(`[data-gpu-${key}]`)
  if(element)setText(element,value)
 }
}
function botImage(i){
 const {src,sprite}=artwork[i]
 const alt=bots[i]+' — '+artwork[i].alt
 if(i===0){
  return `<span class="botArt sproutArt">
   <span class="sproutArm" aria-hidden="true">
    <img class="sproutLink" src="${src}" alt="">
    <img class="sproutHand" src="${src}" alt="">
   </span>
   <img class="sproutBody" src="${src}" alt="${alt}">
   <img class="sproutHead" src="${src}" alt="">
  </span>`
 }
 return movingBot(botModels[i],{src,sprite,alt})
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
 const {src,face,tone,sprite}=artwork[i]
 const crop=src?`url(${src}) ${face}`:`url(2.webp) ${48-sprite[0]}px ${55-sprite[1]}px`
 return `<span class="bubble" aria-hidden="true" style="background:${tone} ${crop} no-repeat"></span>`
}

const paths=['M4 11L12 4L20 11V21H15V14H9V21H4Z','M12 3V7M10 3H14M4 7H20V20H4ZM1 12V16M23 12V16M9 12V14M15 12V14','M12 3a3 3 0 1 0 .01 0M5 15a3 3 0 1 0 .01 0M19 15a3 3 0 1 0 .01 0M12 9V12L5 15M12 12L19 15','M12 3a4 4 0 1 0 .01 0M4 21Q4 14 12 14T20 21Z','M3 5H19V8H3V5V20H21V8H18M21 12H15V16H21','M4 17H20L18 14V9A6 6 0 0 0 6 9V14ZM10 20Q12 23 14 20','M4 4H10V10H4ZM14 4H20V10H14ZM4 14H10V20H4ZM14 14H20V20H14Z','M12 3A9 9 0 1 0 12.01 3M16.5 7.5L13.5 13.5L7.5 16.5L10.5 10.5Z','M5 12H19M12 5L19 12L12 19']
const icon=i=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[i]+'"/></svg>',btn=(t,a,c='')=>'<button class="'+c+'" onclick="'+a+'">'+t+'</button>',row=(a,b)=>'<div class="row">'+a+b+'</div>',item=(e,t,d,a,b='')=>btn('<span class="symbol">'+e+'</span><span>'+t+'<small>'+d+'</small></span>'+(b?'<span class="tag">'+b+'</span>':''),a,'item'),stat=(l,v)=>'<div class="stat"><label>'+l+'</label><b>'+v+'</b></div>'
let s,page=0,period=0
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
function dailyPanel(homeView=false,fleetView=false){
 const {active,next,posted,nextAt}=simulator.daily(s)
 const timer=active?`<span class="credit-clock" role="timer" aria-label="Time to next credit">${fleetView?'<svg class="fleet-clock-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg><span class="credit-clock-value">':''}${countdown(nextAt)}${fleetView?'</span>':''}</span>`:''
 const notice=active?'Each bot credits every 24 hours from its last credit':'Activate a bot to start a 60-cycle schedule.'
 return `<div class="daily-panel${homeView?' wide daily-home':''}">
  <div class="daily-head"><h2>Daily interest</h2><span class="context-label">Credits</span></div>
  <div class="daily-values">
   <div><small>Credited today</small><strong>${money(posted)}</strong></div>
   <div><small>Next credit</small><strong>${money(next)}</strong></div>
  </div>
  <div class="daily-note"><span>${notice}</span>${timer}</div>
  ${homeView?`<div class="daily-actions">${btn(icon(1)+'My Crew','fleet()')}${btn('Top up','wallet(1)','active')+btn('Withdraw','wallet(-1)')}</div>`:''}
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
   const balance=modal.querySelector('[data-balance]')
   if(balance)balance.textContent=money(s.balance)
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
 for(const timer of document.querySelectorAll('.credit-clock')){
  const value=timer.querySelector('.credit-clock-value')
  if(value)value.textContent=countdown(nextAt)
  else timer.textContent=countdown(nextAt)
 }
}
setInterval(clockTick,1000)
addEventListener('pageshow',refreshCredits)
addEventListener('focus',refreshCredits)
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){
  stopWorkerBoard()
  document.querySelectorAll('.worker-slide.is-visible').forEach(slide=>slide.classList.remove('is-visible'))
  return
 }
 refreshCredits()
 updateWorkerCarousel()
})
function go(i){
 tabScroll.set(page+':'+selected,scrollY)
 const hash=i===0?'':i===1?'#bots':i===2?'#team':i===4?'#activity':'#me'
 if(location.hash!==hash){
  history.pushState({page:i,selected:-1},'',location.pathname+hash)
 }else{
  history.replaceState({page:i,selected:-1},'',location.pathname+hash)
 }
 page=i
 selected=-1
 modal.close()
 render()
 scrollTo(0,tabScroll.get(page+':'+selected)||0)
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
const activityState={
 category:'all',range:'all',from:'',to:'',search:'',rows:[],summary:{credits:0,count:0},
 nextOffset:0,hasMore:false,loading:false,error:'',request:0,loaded:false,searchTimer:0
}
const activityEscape=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
function activityDay(value){
 const date=new Date(value)
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Manila',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date)
 return parts.reduce((result,part)=>part.type==='literal'?result:result.replace('{'+part.type+'}',part.value),'{year}-{month}-{day}')
}
function activityDateLabel(key){
 const [year,month,date]=key.split('-').map(Number)
 return new Date(Date.UTC(year,month-1,date,4)).toLocaleDateString('en-PH',{timeZone:'Asia/Manila',weekday:'long',month:'long',day:'numeric',year:'numeric'})
}
function activityLabel(label){
 const name=simulator.activityName(String(label||''))
 return simulator.isOutput(name)?name.replace(/ output$/,' · Daily interest')
 :name.replace(/^Top-up · (InstaPay|GCash|Maya)(?: simulation)?$/,'Top-up · $1')
  .replace(/^Withdrawal · (GCash|Maya)(?: simulation)?$/,'Withdrawal · $1')
  .replace(/\s+simulation$/,'')
}
function activityType(entry){
 const label=String(entry.label||'')
 if(label.startsWith('Top-up'))return 'topups'
 if(label.startsWith('Withdrawal'))return 'withdrawals'
 if(Number(entry.amount)>0)return 'credits'
 return 'all'
}
function activityBotIndex(label){
 return bots.findIndex(name=>new RegExp('(^|[^a-z])'+name+'([^a-z]|$)','i').test(String(label||'')))
}
function activityDateRange(){
 const today=activityDay(Date.now())
 const shift=(key,days)=>{
 const [year,month,date]=key.split('-').map(Number)
 const moved=new Date(Date.UTC(year,month-1,date+days))
 return [moved.getUTCFullYear(),String(moved.getUTCMonth()+1).padStart(2,'0'),String(moved.getUTCDate()).padStart(2,'0')].join('-')
 }
 if(activityState.range==='today')return {from:today,to:today}
 if(activityState.range==='7days')return {from:shift(today,-6),to:today}
 if(activityState.range==='30days')return {from:shift(today,-29),to:today}
 if(activityState.range==='custom')return {from:activityState.from,to:activityState.to}
 return {from:'',to:''}
}
function activityMatches(entry,range){
 const label=String(entry.label||''),amount=Number(entry.amount)||0,type=activityType(entry)
 if(activityState.category==='credits'&&type!=='credits'
 ||activityState.category==='topups'&&type!=='topups'
 ||activityState.category==='withdrawals'&&type!=='withdrawals')return false
 const at=Number(entry.at)||0,key=activityDay(at)
 if(range.from&&key<range.from||range.to&&key>range.to)return false
 const query=activityState.search.trim().toLowerCase()
 return !query||label.toLowerCase().includes(query)||String(entry.ref||'').toLowerCase().includes(query)
}
function activityPageMarkup(){
 const range=activityDateRange()
 const filters=[['all','All'],['credits','Credits'],['topups','Top ups'],['withdrawals','Withdrawals']]
 const controls=filters.map(([key,label])=>`<button type="button" class="activity-filter${activityState.category===key?' is-active':''}" aria-pressed="${activityState.category===key}" onclick="setActivityCategory('${key}')">${label}</button>`).join('')
 const rows=activityState.rows.map((entry,index)=>{
 const label=activityLabel(entry.label),amount=Number(entry.amount)||0,bot=activityBotIndex(entry.label)
 const detailIndex=index
 const icon=bot>=0?`<span class="activity-avatar" style="--activity-accent:${artwork[bot].tone}">${botAvatar(bot)}</span>`:
  `<span class="activity-icon${amount>0?' is-credit':' is-debit'}"><svg viewBox="0 0 24 24" aria-hidden="true">${amount>0?'<path d="M12 19V5m-6 6 6-6 6 6"/>':'<path d="M12 5v14m6-6-6 6-6-6"/>'}</svg></span>`
 const supporting=bot>=0?'Bot · '+bots[bot]:String(entry.label||'').startsWith('Top-up')?'Wallet top up':String(entry.label||'').startsWith('Withdrawal')?'Wallet withdrawal':activityType(entry)==='credits'?'Wallet credit':'Wallet activity'
 const id=activityEscape(entry.id??('activity-'+index))
 return {key:activityDay(Number(entry.at)||0),html:`<button type="button" class="activity-row" data-activity-id="${id}" onclick="openActivityTransaction(${detailIndex})">
  ${icon}<span class="activity-row-copy"><strong>${activityEscape(label)}</strong><small>${activityEscape(supporting)}</small></span>
  <strong class="activity-amount${amount>0?' is-incoming':' is-outgoing'}">${amount>0?'+':amount<0?'−':''}${money(Math.abs(amount)/100)}</strong>
 </button>`}
 })
 const groups=[]
 for(const row of rows){
 let group=groups[groups.length-1]
 if(!group||group.key!==row.key){group={key:row.key,rows:[]};groups.push(group)}
 group.rows.push(row.html)
 }
 const content=activityState.loading&&!activityState.rows.length
 ?'<div class="activity-skeleton-list" aria-label="Loading transactions">'+Array.from({length:4},()=>'<div class="activity-skeleton"></div>').join('')+'</div>'
 :activityState.error&&!activityState.rows.length?`<div class="activity-empty" role="alert"><p>${activityEscape(activityState.error)}</p><button type="button" class="activity-retry" onclick="loadActivity(true)">Try again</button></div>`
 :groups.length ?groups.map(group=>`<div class="activity-date-group"><h2>${activityEscape(activityDateLabel(group.key))}</h2><div class="activity-card">${group.rows.join('')}</div></div>`).join('')
  :'<div class="activity-empty"><strong>No transactions found</strong><span>Try changing your filters.</span></div>'
 const errorBanner=activityState.error&&activityState.rows.length?`<div class="activity-error" role="alert"><span>${activityEscape(activityState.error)}</span><button type="button" onclick="loadActivity(false)">Retry</button></div>`:''
 const custom=activityState.range==='custom'?`<div class="activity-custom-range"><label>From<input type="date" value="${activityEscape(activityState.from)}" onchange="setActivityDate('from',this.value)"></label><label>To<input type="date" value="${activityEscape(activityState.to)}" onchange="setActivityDate('to',this.value)"></label></div>`:''
 return `<div class="activity-page">
 <div class="activity-summary"><div class="activity-summary-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5h16v13H4z"/><path d="M8 9h8M8 13h4m-4 3h7"/></svg></div><div class="activity-summary-label">Total credits</div><strong>${money((Number(activityState.summary.credits)||0)/100)}</strong><small>${Number(activityState.summary.count)||0} transactions</small></div>
 <div class="activity-tools">
  <div class="activity-filters" role="group" aria-label="Transaction category">${controls}</div>
  <div class="activity-search-tools"><label class="activity-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg><input type="search" value="${activityEscape(activityState.search)}" placeholder="Search transactions" aria-label="Search transaction descriptions and references" oninput="searchActivity(this.value)"></label>
   <select class="activity-range" aria-label="Filter by date" onchange="setActivityRange(this.value)"><option value="all"${activityState.range==='all'?' selected':''}>All dates</option><option value="today"${activityState.range==='today'?' selected':''}>Today</option><option value="7days"${activityState.range==='7days'?' selected':''}>Last 7 days</option><option value="30days"${activityState.range==='30days'?' selected':''}>Last 30 days</option><option value="custom"${activityState.range==='custom'?' selected':''}>Custom range</option></select>
   <button type="button" class="activity-reset" onclick="resetActivityFilters()">Reset</button>
  </div>${custom}
 </div>
 <div class="activity-list" aria-live="polite">${errorBanner}${content}</div>
 ${activityState.hasMore&&!activityState.error?'<button type="button" class="activity-load-more" onclick="loadActivity(false)" '+(activityState.loading?'disabled':'')+'>'+(activityState.loading?'Loading…':'Load more')+'</button>':''}
 </div>`
}
function renderActivityPage(){
 if(page!==4)return
 $('main').className='activity-main'
 $('main').innerHTML=activityPageMarkup()
}
async function loadActivity(reset=true){
 if(page!==4||(!reset&&activityState.loading))return
 const request=++activityState.request,range=activityDateRange()
 if(reset){
 activityState.rows=[];activityState.nextOffset=0;activityState.hasMore=false
 activityState.summary={credits:0,count:0}
 }
 activityState.error=''
 activityState.loading=true
 renderActivityPage()
 try{
 if(synced.active){
  const result=await synced.transactions({offset:reset?0:activityState.nextOffset,category:activityState.category,search:activityState.search,from:range.from,to:range.to})
  if(request!==activityState.request)return
  const seen=new Set(activityState.rows.map(entry=>String(entry.id)))
  const additions=(Array.isArray(result.transactions)?result.transactions:[]).filter(entry=>!seen.has(String(entry.id)))
  activityState.rows=reset?additions:activityState.rows.concat(additions)
  activityState.summary=result.summary||{credits:0,count:0}
  activityState.nextOffset=Number(result.nextOffset)||0
  activityState.hasMore=!!result.hasMore
 }else{
  const local=(Array.isArray(s?.log)?s.log:[]).map(([label,amount,date],index)=>({
   id:'local-'+index,label:activityLabel(label),amount:Math.round(Number(amount)*100),
   at:Number(date)*86400000-28_800_000,dateOnly:true
  })).filter(entry=>activityMatches(entry,range)).sort((a,b)=>b.at-a.at||String(b.id).localeCompare(String(a.id)))
  const offset=reset?0:activityState.nextOffset,additions=local.slice(offset,offset+40)
  activityState.rows=reset?additions:activityState.rows.concat(additions)
  activityState.summary={credits:local.reduce((sum,entry)=>sum+Math.max(0,entry.amount),0),count:local.length}
  activityState.nextOffset=offset+additions.length
  activityState.hasMore=activityState.nextOffset<local.length
 }
 activityState.loaded=true
 }catch(error){
 if(request===activityState.request)activityState.error=error instanceof Error?error.message:'Could not load transactions.'
 }finally{
 if(request===activityState.request){activityState.loading=false;renderActivityPage()}
 }
}
function setActivityCategory(category){
 if(!['all','credits','topups','withdrawals'].includes(category))return
 activityState.category=category
 void loadActivity(true)
}
function setActivityRange(range){
 if(!['all','today','7days','30days','custom'].includes(range))return
 activityState.range=range
 void loadActivity(true)
}
function setActivityDate(which,value){
 if(which==='from')activityState.from=value
 else activityState.to=value
 void loadActivity(true)
}
function searchActivity(value){
 activityState.search=value
 clearTimeout(activityState.searchTimer)
 activityState.searchTimer=setTimeout(()=>void loadActivity(true),250)
}
function resetActivityFilters(){
 clearTimeout(activityState.searchTimer)
 Object.assign(activityState,{category:'all',range:'all',from:'',to:'',search:''})
 void loadActivity(true)
}
function openActivityTransaction(index){
 const entry=activityState.rows[index]
 if(!entry)return
 const label=activityLabel(entry.label),amount=Number(entry.amount)||0,bot=activityBotIndex(entry.label)
 const kind=activityType(entry)==='credits'?'Credit':activityType(entry)==='topups'?'Top up':activityType(entry)==='withdrawals'?'Withdrawal':amount<0?'Debit':'Transaction'
 const when=entry.dateOnly?activityDateLabel(activityDay(entry.at)):new Date(Number(entry.at)||0).toLocaleString('en-PH',{timeZone:'Asia/Manila',dateStyle:'medium',timeStyle:'short'})
 const ref=String(entry.ref||'')
 const botInfo=bot>=0?`<div class="activity-detail-line"><span>Bot</span><strong>${activityEscape(bots[bot])} · L${bot+1}</strong></div>`:''
 const reference=ref?`<div class="activity-detail-reference"><span>Reference</span><div><code>${activityEscape(ref)}</code><button type="button" onclick="copyActivityReference(this)" data-reference="${activityEscape(ref)}">Copy</button></div></div>`:''
 pop('Transaction details',`<div class="activity-detail-content">
 <strong class="activity-detail-amount${amount>0?' is-incoming':' is-outgoing'}">${amount>0?'+':amount<0?'−':''}${money(Math.abs(amount)/100)}</strong>
 <div class="activity-detail-line"><span>Description</span><strong>${activityEscape(label)}</strong></div>
 <div class="activity-detail-line"><span>Type</span><strong>${kind}</strong></div>
 <div class="activity-detail-line"><span>Date</span><strong>${activityEscape(when)}${entry.dateOnly?' · Manila time':''}</strong></div>
 ${botInfo}${reference}
 </div>`)
 modal.className='activity-detail'
 modal.querySelector('.row button')?.setAttribute('aria-label','Close transaction details')
}
async function copyActivityReference(button){
 const value=button?.dataset.reference
 if(!value)return
 try{
 await navigator.clipboard.writeText(value)
 }catch{
 const input=document.createElement('textarea')
 input.value=value;input.style.position='fixed';input.style.opacity='0'
 document.body.append(input);input.select()
 const copied=document.execCommand('copy');input.remove()
 if(!copied){button.textContent='Copy unavailable';return}
 }
 button.textContent='Copied'
}
function activity(f=''){
 if(f==='Interest'){activityState.category='credits';activityState.search='output'}
 else if(f==='Referral'){activityState.category='credits';activityState.search='Referral commission'}
 else if(f==='Top-up')activityState.category='topups'
 else if(f==='Withdrawal')activityState.category='withdrawals'
 activityState.loaded=false
 if(location.hash!=='#activity')history.pushState({page:4,selected:-1},'',location.pathname+'#activity')
 else history.replaceState({page:4,selected:-1},'',location.pathname+'#activity')
 routeBot()
}
const miner='<span class="miner-art dash-miner"><img src="icons/cash-miner.webp" width="2048" height="2048" alt=""></span>'
const wordmark='<div class="brand fleet-brand"><img src="ZECLogo.png?v=logo-1" alt="ZEC" height="44"></div>'
const sources=['Bots','Team','Perks']
const palette=['#ffc149','#66d8dd','#bd9dff']
const breakdown=d=>simulator.breakdown(s,d)
function sourceList(parts){
 return parts.map((v,i)=>`<div class="source-row"><span style="--dot:${palette[i]}">${sources[i]}</span><b>${money(v)}</b></div>`).join('')
}
function showDay(d){
 const {total,parts}=breakdown(d)
 const label=new Date(d*86400000).toLocaleDateString('en-PH',{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'})
 pop(label,`<p>Credits earned</p><h1>${money(total)}</h1><div class="earn-list">${sourceList(parts)}</div>`+btn('View activity','activity()','primary'))
}
function weekPanel(){
 const end=day(),days=Array.from({length:7},(_,i)=>breakdown(end-6+i))
 const peak=Math.max(...days.map(v=>v.total),1)
 const week=sum(end-6)
 const points=days.map(({total},i)=>`${i*50},${96-total/peak*76}`).join(' ')
 const dots=days.map(({total},i)=>`<circle cx="${i*50}" cy="${96-total/peak*76}" r="3.5"/>`).join('')
 const labels=days.map(({total},i)=>{
  const date=end-6+i,label=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][(date+4)%7]
  return `<button onclick="showDay(${date})" title="${label} · ${money(total)}" aria-label="${label}, ${money(total)} earned" class="${i===6?'present':''}">${label}</button>`
 }).join('')
 return `<section class="weekly home-performance"><div class="row"><h2>Earnings trend</h2><small>Last 7 days</small></div>
 <div class="week-totals"><strong>${money(week)}</strong><small>Daily average ${money(week/7)}</small></div>
 <div class="performance-chart"><svg viewBox="0 0 300 108" role="img" aria-label="Mining earnings trend for the last seven days">
  <path class="performance-grid" d="M0 20H300M0 58H300M0 96H300"/>
  <polyline points="${points}"/><g>${dots}</g>
 </svg></div><div class="performance-days">${labels}</div></section>`
}
function activeMiningBots(){
 return s.fleet.filter(bot=>Number.isInteger(bot.i)&&bot.i>=0&&bot.i<bots.length).filter(bot=>{
  const legacyPaid=Number.isInteger(bot.legacyPaid)?bot.legacyPaid:
   Number.isInteger(bot.last)&&Number.isInteger(bot.start)?bot.last-bot.start:0
  return Math.max(legacyPaid,Number.isInteger(bot.paid)?bot.paid:0)<simulator.term
 })
}
function livePreviewHashrate(bot,slot,now=Date.now()){
 return window.fleetLiveStats.forWorker(bot,slot,cost[bot.i],simulator.term,now).hashrate
}
const workerPerformanceStore=window.fleetWorkerPerformance.createStore(window.fleetLiveStats)
const workerLoadAnimations=new WeakMap()
const workerBoardStates=new WeakMap()
const workerBoardWidth=600,workerBoardHeight=300
const workerBoardLanes=(()=>{
 const lanes=[]
 const add=(points,seed,major)=>{
  const lengths=[]
  let total=0
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i],length=Math.hypot(b[0]-a[0],b[1]-a[1])
   lengths.push(length)
   total+=length
  }
  lanes.push({points,lengths,total,seed,major})
 }
 const leftEnds=[20,32,44,56,69,83,99,116]
 for(let i=0;i<8;i++){
  const y=89+i*17.5,outer=45+i*30,mid=125+(i*23%48)
  const points=[[leftEnds[i],outer],[mid,outer],[Math.min(197,Math.max(mid+6,mid+Math.abs(y-outer))),y],[215,y]]
  add(points,i*.159,i%2===0)
  add(points.map(([x,y])=>[workerBoardWidth-x,y]).reverse(),i*.193+.31,i%2===1)
 }
 for(let i=0;i<6;i++){
  const x=239+i*24.5,end=115+i*74
  const top=[[end,12],[end,30],[x,64],[x,69]]
  add(top,i*.23+.15,i%3===0)
  add(top.map(([x,y])=>[x,workerBoardHeight-y]).reverse(),i*.19+.28,i%3===1)
 }
 return lanes
})()
let workerBoardFrame=0,workerBoardCanvas=null
let workerCapacityPreview=null,workerCapacityPreviewUnit=null,workerCarouselTimer=0,workerCarouselCleanup=null,workerCarouselScrollTimer=0,workerCarouselFrame=0
function homePerformance(ownedBots,activeBots){
const initialBot=ownedBots[0]
const initialGpuProfile=gpuHardwareProfile(initialBot?.i)
const cpuCapacity=initialBot?.cpuCapacity??50
const premiumCapacity=initialBot?.cpuCapacityLimit??50
const premiumActive=!!initialBot?.subscriptionActive
 const slides=ownedBots.map(bot=>{
  const slot=s.fleet.indexOf(bot)
  const unit=String(bot.unit||'').replace(/[^a-zA-Z0-9._-]/g,'').slice(0,24)||String(slot+1)
  const legacyPaid=Number.isInteger(bot.legacyPaid)?bot.legacyPaid:Number.isInteger(bot.last)&&Number.isInteger(bot.start)?bot.last-bot.start:0
  const paid=Math.max(legacyPaid,Number.isInteger(bot.paid)?bot.paid:0)
  const status=paid>=simulator.term?'offline':'active'
  return `<div class="worker-slide" role="group" aria-roledescription="slide" aria-label="${bots[bot.i]} worker ${slot+1}" data-worker-slot="${slot}">
   <article class="worker-dashboard-card${bot.i===5?' is-nexus':''}${bot.i===7?' is-omega':''}" style="--worker-accent:${artwork[bot.i].tone}">
    <div class="worker-dashboard-top">
     <div class="worker-identification">
      <span class="worker-avatar">${botAvatar(bot.i)}</span>
      <div class="worker-title"><span>WORKER ${slot+1} · LVL ${bot.i+1}</span><h3>${bots[bot.i]}</h3><small>ID ${unit}</small></div>
     </div>
     <span class="worker-status is-${status}" data-worker-status>${status.toUpperCase()}</span>
    </div>
    <div class="worker-processing-grid">
     <div class="worker-processor" role="img" aria-label="CPU activity visualization">
      <canvas class="worker-board" data-worker-board role="img" aria-label="Animated processor circuitry"></canvas>
      <div class="worker-processor-core"><i aria-hidden="true"></i><strong>CPU</strong><small>CPU LOAD</small><span data-worker-chip-load>0%</span></div>
      <span class="worker-processor-label">PROCESSING CORE</span>
     </div>
     <div class="worker-stat-stack">
      <div class="worker-stat"><span>Hashrate</span><strong><b data-worker-hashrate>0</b><small>Sol/s</small></strong></div>
      <div class="worker-stat"><span>Accepted shares</span><strong data-worker-shares>0</strong></div>
     </div>
    </div>
    <div class="worker-stream-panel">
     <div class="worker-stream-heading"><span>CPU streams used</span><strong><b data-worker-stream-count>0</b> / <span data-worker-stream-max>4</span> available</strong></div>
     <div class="worker-stream-leds" role="img" aria-label="CPU stream indicators">
      ${Array.from({length:window.fleetWorkerPerformance.MAX_STREAMS},()=>'<i class="worker-stream is-locked" aria-hidden="true"></i>').join('')}
     </div>
     <div class="worker-stream-legend" aria-hidden="true">
      <span><i class="is-active"></i>Active</span><span><i class="is-idle"></i>Idle</span><span><i class="is-locked"></i>Locked</span>
     </div>
     <div class="worker-utilization"><span>CPU load</span><strong data-worker-cpu>0%</strong></div>
     <div class="worker-utilization"><span>Selected CPU capacity</span><strong data-worker-capacity>0%</strong></div>
    </div>
    <div class="worker-wave-panel">
     <div class="worker-wave-heading"><span>CPU activity · last 60 seconds</span><strong>LIVE</strong></div>
     <canvas class="worker-wave" data-worker-wave role="img" aria-label="CPU activity over the previous 60 seconds"></canvas>
    </div>
   </article>
  </div>`
 }).join('')
 const slidesMarkup=slides||'<div class="worker-slide worker-slide-empty"><p>Activate a bot to view its individual processing dashboard.</p></div>'
 const pagination=ownedBots.map((bot,index)=>`<button type="button" class="worker-page-dot${index===0?' is-current':''}" data-worker-dot="${index}" aria-label="Show worker ${index+1}: ${bots[bot.i]}" aria-current="${index===0?'true':'false'}" onclick="selectWorkerSlide(${index})"></button>`).join('')
 return `<section class="home-performance-console" aria-label="Mining performance">
  <div class="home-performance-head">
   <div><h2>Mining performance</h2></div>
   <span class="home-performance-state"><i class="home-live-dot${activeBots.length?'':' is-idle'}"></i>${activeBots.length?'ACTIVE':'IDLE'}</span>
  </div>
  <div class="home-capacity">
   <div class="home-capacity-head"><span>Selected bot CPU capacity</span><strong class="${premiumActive?'is-premium':''}">${premiumActive?'SUBSCRIBED · UP TO '+premiumCapacity+'%':'SUBSCRIBE TO UNLOCK MORE · 50% MAX'}</strong></div>
   <div class="home-capacity-value"><span>Selected CPU capacity</span><output id="cpu-capacity-value" for="cpu-capacity">${cpuCapacity}%</output></div>
   <div class="home-capacity-track${premiumActive?' is-premium':''}" style="--cpu-premium-limit:${premiumCapacity}%">
    <span class="home-capacity-energy-range" aria-hidden="true"></span>
    <span class="home-capacity-fill" style="width:${cpuCapacity}%"></span>
    ${premiumActive?'<span class="home-capacity-premium-energy" aria-hidden="true"></span>':'<span class="home-capacity-locked" aria-hidden="true"></span>'}
    <span class="home-capacity-lock" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg></span>
     <input id="cpu-capacity" data-unit="${escape(initialBot?.unit||'')}" type="range" min="0" max="${premiumActive?premiumCapacity:50}" step="1" value="${cpuCapacity}" aria-label="CPU capacity for selected bot" aria-valuemin="0" aria-valuemax="${premiumCapacity}" aria-valuetext="${cpuCapacity}% of ${premiumCapacity}% available" oninput="synced.cpuPreview(this.value,this.dataset.unit);updateWorkerCapacityPreview(this.value,this.dataset.unit)" onchange="synced.setCapacity(this.value,this.dataset.unit)" onclick="synced.cpuClick(event)">
   </div>
   <div class="home-capacity-labels"><span>OFF</span><span>50% STANDARD</span><span>100% MAX</span></div>
   <button type="button" class="home-premium-cta${premiumActive?' is-premium':''}" onclick="synced.openPremium(document.getElementById('cpu-capacity')?.dataset.unit)">${premiumActive?'Manage this bot subscription':'Subscribe to this bot for up to '+Number(s.premiumCapacityLimit||100)+'% CPU'}</button>
  </div>
  <div class="worker-carousel-shell">
   <div class="worker-carousel-controls">
    <button type="button" class="worker-carousel-arrow" data-worker-prev aria-label="Previous worker" ${ownedBots.length<2?'disabled':''} onclick="moveWorkerCarousel(-1)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button>
    <div class="worker-carousel-pagination"><span data-worker-page-count>${ownedBots.length?'1 / '+ownedBots.length:'0 workers'}</span><div>${pagination}</div></div>
    <button type="button" class="worker-carousel-arrow" data-worker-next aria-label="Next worker" ${ownedBots.length<2?'disabled':''} onclick="moveWorkerCarousel(1)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button>
   </div>
   <div class="worker-carousel-track" id="worker-carousel" role="region" aria-roledescription="carousel" aria-label="Individual worker performance dashboards">
    ${slidesMarkup}
   </div>
  </div>
  <div class="home-performance-footer">
   <svg viewBox="0 0 32 32" aria-hidden="true"><rect x="7" y="7" width="18" height="18" rx="3"/><path d="M12 2v5m8-5v5M12 25v5m8-5v5M2 12h5m-5 8h5m18-8h5m-5 8h5M12 12h8v8h-8z"/></svg>
   <div class="home-performance-footer-content">
    <div class="home-gpu-heading">
    <strong>GPU Hardware Profile</strong>
     <span class="home-gpu-model" data-gpu-model>${initialGpuProfile?.model||'No worker selected'}</span>
    <small class="home-gpu-meta"><span data-gpu-worker>${initialBot?`L${initialBot.i+1} ${bots[initialBot.i]}`:''}</span><span data-gpu-tier>${initialGpuProfile?.tier||''}</span></small>
    </div>
    <div class="home-gpu-specs" data-gpu-specs${initialGpuProfile?'':' hidden'}>
     <span data-gpu-memory>${initialGpuProfile?.memory||''}</span>
     <span data-gpu-cores>${initialGpuProfile?.cores||''}</span>
     <span data-gpu-tops>${initialGpuProfile?.tops||''}</span>
     <span data-gpu-bandwidth>${initialGpuProfile?.bandwidth||''}</span>
    </div>
   </div>
  </div>
 </section>`
}
function workerCarouselParts(){
 const track=$('#worker-carousel')
 if(!track)return{track,slides:[],index:0}
 const slides=Array.from(track.querySelectorAll('.worker-slide')).filter(slide=>slide.querySelector('.worker-dashboard-card'))
 return{track,slides,index:slides.length?Math.max(0,Math.min(slides.length-1,Math.round(track.scrollLeft/Math.max(1,track.clientWidth)))):0}
}
function updateWorkerPagination(){
 const {track,slides,index}=workerCarouselParts()
 if(workerBoardCanvas&&workerBoardCanvas!==slides[index]?.querySelector('[data-worker-board]'))stopWorkerBoard()
 const selectedSlot=Number(slides[index]?.dataset.workerSlot)
 updateGpuHardwareProfile(Number.isInteger(selectedSlot)?s.fleet[selectedSlot]?.i:-1)
 slides.forEach((slide,slideIndex)=>{
  const visible=slideIndex===index
  slide.classList.toggle('is-visible',visible)
  slide.setAttribute('aria-hidden',visible?'false':'true')
 })
 const count=$('[data-worker-page-count]')
 if(count)count.textContent=slides.length?`${index+1} / ${slides.length}`:'0 workers'
 for(const button of document.querySelectorAll('[data-worker-prev],[data-worker-next]')){
 button.disabled=slides.length<2||(button.hasAttribute('data-worker-prev')?index===0:index===slides.length-1)
 }
 for(const dot of document.querySelectorAll('[data-worker-dot]')){
 const current=Number(dot.dataset.workerDot)===index
 dot.classList.toggle('is-current',current)
 dot.setAttribute('aria-current',current?'true':'false')
 }
 return{track,slides,index}
}
function selectWorkerSlide(index){
 const {track,slides}=workerCarouselParts()
 const slide=slides[index]
 if(!track||!slide)return
 track.scrollTo({
 left:slide.offsetLeft-track.offsetLeft,
 behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'
 })
}
function moveWorkerCarousel(direction){
 const{index,slides}=workerCarouselParts()
 selectWorkerSlide(index+direction)
}
function drawWorkerWave(canvas,samples,color){
 const rect=canvas.getBoundingClientRect()
 if(rect.width<1||rect.height<1)return
 const width=rect.width,height=rect.height,dpr=Math.min(2,window.devicePixelRatio||1)
 const bitmapWidth=Math.round(width*dpr),bitmapHeight=Math.round(height*dpr)
 if(canvas.width!==bitmapWidth||canvas.height!==bitmapHeight){
 canvas.width=bitmapWidth
 canvas.height=bitmapHeight
 }
 const context=canvas.getContext('2d')
 if(!context)return
 context.setTransform(dpr,0,0,dpr,0,0)
 context.clearRect(0,0,width,height)
 context.strokeStyle='rgba(255,255,255,.07)'
 context.lineWidth=1
 for(const y of [height*.24,height*.5,height*.76]){
 context.beginPath()
 context.moveTo(0,y)
 context.lineTo(width,y)
 context.stroke()
 }
 if(!samples.length)return
 const end=samples[samples.length-1].at,start=end-60000
 const points=samples.map(sample=>({
 x:Math.max(0,Math.min(width,(sample.at-start)/60000*width)),
 y:height-7-Math.max(0,Math.min(1,sample.load))*(height-15)
 }))
 const fill=context.createLinearGradient(0,0,0,height)
 fill.addColorStop(0,color+'48')
 fill.addColorStop(1,color+'00')
 context.beginPath()
 context.moveTo(points[0].x,points[0].y)
 for(let i=1;i<points.length;i++){
 const middle=(points[i-1].x+points[i].x)/2
 context.quadraticCurveTo(points[i-1].x,points[i-1].y,middle,(points[i-1].y+points[i].y)/2)
 }
 context.lineTo(points[points.length-1].x,points[points.length-1].y)
 context.lineTo(points[points.length-1].x,height)
 context.lineTo(points[0].x,height)
 context.closePath()
 context.fillStyle=fill
 context.fill()
 context.beginPath()
 context.moveTo(points[0].x,points[0].y)
 for(let i=1;i<points.length;i++){
 const middle=(points[i-1].x+points[i].x)/2
 context.quadraticCurveTo(points[i-1].x,points[i-1].y,middle,(points[i-1].y+points[i].y)/2)
 }
 context.lineTo(points[points.length-1].x,points[points.length-1].y)
 context.strokeStyle=color
 context.lineWidth=1.8
 context.stroke()
}
function animateWorkerLoad(element,target){
 if(!element)return
 const previous=workerLoadAnimations.get(element)
 if(previous)cancelAnimationFrame(previous)
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){
  element.dataset.loadValue=String(target)
  element.textContent=target+'%'
  workerLoadAnimations.delete(element)
  return
 }
 const from=Number(element.dataset.loadValue)
 if(!Number.isFinite(from)){
  element.dataset.loadValue=String(target)
  element.textContent=target+'%'
  return
 }
 if(from===target)return
 const started=performance.now()
 const animate=now=>{
  const progress=Math.min(1,(now-started)/350)
  const value=from+(target-from)*(1-Math.pow(1-progress,3))
  const rounded=Math.round(value)
  element.dataset.loadValue=String(value)
  if(element.textContent!==rounded+'%')element.textContent=rounded+'%'
  if(progress<1){
   workerLoadAnimations.set(element,requestAnimationFrame(animate))
  }else{
   element.dataset.loadValue=String(target)
   workerLoadAnimations.delete(element)
  }
 }
 workerLoadAnimations.set(element,requestAnimationFrame(animate))
}
function workerBoardRgba(hex,alpha){
 const value=parseInt(hex.slice(1),16)
 return 'rgba('+[(value>>16)&255,(value>>8)&255,value&255].join(',')+','+alpha+')'
}
function workerBoardLine(context,points){
 context.beginPath()
 points.forEach(([x,y],index)=>index?context.lineTo(x,y):context.moveTo(x,y))
}
function workerBoardPoint(lane,progress){
 let distance=Math.max(0,Math.min(1,progress))*lane.total
 for(let index=0;index<lane.lengths.length;index++){
  const length=lane.lengths[index]
  if(distance<=length||index===lane.lengths.length-1){
   const a=lane.points[index],b=lane.points[index+1],position=Math.max(0,Math.min(1,distance/length))
   return [a[0]+(b[0]-a[0])*position,a[1]+(b[1]-a[1])*position]
  }
  distance-=length
 }
 return lane.points[lane.points.length-1]
}
function workerBoardRound(context,x,y,width,height,radius){
 context.beginPath()
 context.roundRect(x,y,width,height,radius)
}
function workerBoardFillRound(context,x,y,width,height,radius,fill,stroke){
 workerBoardRound(context,x,y,width,height,radius)
 context.fillStyle=fill
 context.fill()
 if(stroke){context.strokeStyle=stroke;context.lineWidth=1;context.stroke()}
}
function workerBoardGradient(context,x1,y1,x2,y2,stops){
 const gradient=context.createLinearGradient(x1,y1,x2,y2)
 stops.forEach(([position,color])=>gradient.addColorStop(position,color))
 return gradient
}
function drawWorkerBoard(canvas,state){
 const width=canvas.clientWidth,height=canvas.clientHeight
 if(width<1||height<1)return
 const dpr=Math.min(2,window.devicePixelRatio||1)
 const bitmapWidth=Math.round(width*dpr),bitmapHeight=Math.round(height*dpr)
 if(canvas.width!==bitmapWidth||canvas.height!==bitmapHeight){
  canvas.width=bitmapWidth
  canvas.height=bitmapHeight
 }
 const context=canvas.getContext('2d')
 if(!context)return
 context.setTransform(bitmapWidth/workerBoardWidth,0,0,bitmapHeight/workerBoardHeight,0,0)
 context.clearRect(0,0,workerBoardWidth,workerBoardHeight)
 const accent=state.accent,intensity=Math.max(0,Math.min(1,state.load)),active=state.processing&&intensity>0
 const reducedMotion=active&&matchMedia('(prefers-reduced-motion: reduce)').matches
 const background=context.createRadialGradient(300,150,20,300,150,336)
 background.addColorStop(0,'#202b31')
 background.addColorStop(.4,'#111b22')
 background.addColorStop(1,'#080d12')
 context.fillStyle=background
 context.fillRect(0,0,workerBoardWidth,workerBoardHeight)
 context.strokeStyle='#8196a70c'
 context.lineWidth=.65
 for(let x=0;x<workerBoardWidth;x+=15){workerBoardLine(context,[[x,0],[x,workerBoardHeight]]);context.stroke()}
 for(let y=0;y<workerBoardHeight;y+=15){workerBoardLine(context,[[0,y],[workerBoardWidth,y]]);context.stroke()}
 context.strokeStyle='#5a70823b'
 context.lineWidth=1
 workerBoardRound(context,8,8,584,284,13)
 context.stroke()

 for(const side of [0,1]){
  for(let row=0;row<3;row++)for(let column=0;column<4;column++){
   let x=28+column*25+(row===1?6:0)
   const y=53+row*95
   if(side)x=workerBoardWidth-x-14
   workerBoardFillRound(context,x,y,14,7,1,'#74838a','#a0a6a84a')
   workerBoardFillRound(context,x+3,y-1,8,9,1,'#283139')
  }
  for(let index=0;index<8;index++){
   const x=side?workerBoardWidth-14:14,y=28+index*35
   context.beginPath();context.arc(x,y,3.7,0,Math.PI*2);context.strokeStyle='#677c8a70';context.stroke()
   context.beginPath();context.arc(x,y,1.4,0,Math.PI*2);context.fillStyle='#8c9da3';context.fill()
  }
 }
 context.lineWidth=.85
 context.strokeStyle='#59707d50'
 for(let index=0;index<9;index++){
  const y=17+index*32
  for(const mirror of [false,true]){
   const points=[[25,y],[45+index*7,y],[61+index*7,y+8],[128+index*5,y+8]].map(([x,pointY])=>[mirror?workerBoardWidth-x:x,pointY])
   workerBoardLine(context,points);context.stroke()
   context.beginPath();context.arc(points[3][0],points[3][1],2,0,Math.PI*2);context.stroke()
  }
 }
 for(let laneIndex=0;laneIndex<workerBoardLanes.length;laneIndex++){
  const lane=workerBoardLanes[laneIndex]
  context.lineJoin='round';context.lineCap='round'
  workerBoardLine(context,lane.points);context.lineWidth=lane.major?5.6:4.3;context.strokeStyle='#05090d';context.stroke()
  workerBoardLine(context,lane.points);context.lineWidth=lane.major?2.2:1.5;context.strokeStyle=workerBoardRgba(accent,active ? .22+intensity*.35 : .11);context.stroke()
  workerBoardLine(context,lane.points);context.lineWidth=.65;context.strokeStyle=active?workerBoardRgba(accent,.14+intensity*.22):'#4a57614f';context.stroke()
  for(const point of [lane.points[0],lane.points[lane.points.length-1]]){
   context.beginPath();context.arc(point[0],point[1],3,0,Math.PI*2);context.fillStyle='#10171c';context.fill()
   context.lineWidth=1;context.strokeStyle=workerBoardRgba(accent,active ? .54 : .22);context.stroke()
  }
  if(active){
   const pulseCount=intensity>.72?2:1
   for(let pulse=0;pulse<pulseCount;pulse++){
    const phase=(state.clock*(.75+laneIndex%4*.13)+lane.seed+pulse/pulseCount)%1
    for(let tail=7;tail>=0;tail--){
     const progress=phase-tail*.012
     if(progress<0)continue
     const [x,y]=workerBoardPoint(lane,progress),[nextX,nextY]=workerBoardPoint(lane,Math.min(1,progress+.01))
     context.beginPath();context.moveTo(x,y);context.lineTo(nextX,nextY)
     context.strokeStyle=workerBoardRgba(accent,(1-tail/8)*(.55+intensity*.45))
     context.lineWidth=tail===0?3.5:2.4;context.stroke()
    }
    const [x,y]=workerBoardPoint(lane,phase)
    context.beginPath();context.arc(x,y,2.1+intensity*1.2,0,Math.PI*2)
    context.fillStyle=accent;context.shadowColor=accent;context.shadowBlur=reducedMotion?5:10+intensity*6;context.fill();context.shadowBlur=0
    context.beginPath();context.arc(x,y,1,0,Math.PI*2);context.fillStyle='#f9fff8';context.fill()
   }
  }
 }
 const halo=context.createRadialGradient(300,150,45,300,150,143)
 halo.addColorStop(0,workerBoardRgba(accent,active ? .13+intensity*.22 : .03))
 halo.addColorStop(1,workerBoardRgba(accent,0))
 context.fillStyle=halo;context.fillRect(155,28,290,244)
 workerBoardFillRound(context,212,64,176,172,17,'#071016','#4b5a65')
 for(let index=0;index<8;index++){
  const y=86+index*17.5
  for(const x of [207,379]){
   const gradient=workerBoardGradient(context,x,y,x,y+7,[[0,'#8d9694'],[.3,'#f1dba4'],[.72,'#79704f'],[1,'#2f3437']])
   workerBoardFillRound(context,x,y,14,7,1.5,gradient)
  }
 }
 for(let index=0;index<6;index++){
  const x=236+index*24.5
  for(const y of [60,225]){
   const gradient=workerBoardGradient(context,x,y,x+7,y,[[0,'#777f7c'],[.4,'#ebdbaa'],[1,'#3a4246']])
   workerBoardFillRound(context,x,y,7,15,1.5,gradient)
  }
 }
 context.shadowColor='#000';context.shadowBlur=15;context.shadowOffsetY=5
 workerBoardFillRound(context,222,75,156,150,13,'#0b1015','#a7aeb14a')
 context.shadowBlur=0;context.shadowOffsetY=0
 const metal=workerBoardGradient(context,222,75,378,225,[[0,'#a6b3b8'],[.16,'#3d4851'],[.33,'#747f86'],[.51,'#29343c'],[.82,'#65727a'],[1,'#252d33']])
 workerBoardFillRound(context,222,75,156,150,13,metal)
 workerBoardFillRound(context,227,80,146,140,10,workerBoardGradient(context,227,80,373,220,[[0,'#131d24'],[.45,'#43535c'],[1,'#111b21']]),'#090f15')
 const die=context.createRadialGradient(300,139,5,300,150,82)
 die.addColorStop(0,workerBoardRgba(accent,active ? .16+intensity*.12 : .015));die.addColorStop(1,'#111b21')
 const borderPulse=active ? .28+intensity*(.28+Math.sin(state.clock*5)*.08) : .2
 workerBoardFillRound(context,234,87,132,126,8,die,workerBoardRgba(accent,borderPulse))
 for(const [x,y,dx,dy] of [[243,96,1,1],[357,96,-1,1],[243,204,1,-1],[357,204,-1,-1]]){
  workerBoardLine(context,[[x,y+dy*12],[x,y],[x+dx*12,y]])
  context.strokeStyle=workerBoardRgba(accent,active ? .65 : .22);context.lineWidth=1.6;context.stroke()
 }
 context.strokeStyle='#99a4a912';context.lineWidth=.6
 for(let index=0;index<6;index++){workerBoardLine(context,[[253,101+index*2],[347,101+index*2]]);context.stroke()}
 for(const [x,y] of [[228,81],[372,81],[228,219],[372,219]]){
  context.beginPath();context.arc(x,y,2.5,0,Math.PI*2);context.fillStyle='#0e151a';context.fill();context.strokeStyle='#a4b0b070';context.stroke()
 }
 context.beginPath();context.moveTo(239,94);context.lineTo(249,94);context.lineTo(239,104);context.closePath()
 context.fillStyle=workerBoardRgba(accent,active ? .85 : .25);context.fill()
}
function stopWorkerBoard(){
 if(workerBoardFrame)cancelAnimationFrame(workerBoardFrame)
 workerBoardFrame=0
 if(workerBoardCanvas){
  const state=workerBoardStates.get(workerBoardCanvas)
  if(state)state.lastFrame=0
 }
 workerBoardCanvas=null
}
function updateWorkerBoard(canvas,accent,load,processing){
 if(!canvas)return
 if(workerBoardCanvas&&workerBoardCanvas!==canvas)stopWorkerBoard()
 let state=workerBoardStates.get(canvas)
 if(!state){
  state={accent,load:0,targetLoad:load,processing:false,clock:0,lastFrame:0,drawn:false}
  workerBoardStates.set(canvas,state)
 }
 state.accent=accent
 state.targetLoad=load
 state.processing=processing
 if(document.hidden||modal.open||!processing){
  if(workerBoardCanvas===canvas)stopWorkerBoard()
  if(!processing&&(state.load!==0||!state.drawn)){
   state.load=0
   drawWorkerBoard(canvas,state)
   state.drawn=true
  }
  return
 }
 if(workerBoardCanvas===canvas&&workerBoardFrame)return
 workerBoardCanvas=canvas
 const animate=now=>{
  if(workerBoardCanvas!==canvas||document.hidden||modal.open||!state.processing){
   stopWorkerBoard()
   return
  }
  const elapsed=state.lastFrame?Math.min(50,now-state.lastFrame):16
  state.lastFrame=now
  state.load+=(state.targetLoad-state.load)*Math.min(1,elapsed/180)
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches
  state.clock+=elapsed/1000*(reducedMotion ? .22 : .75+state.load*.65)
  drawWorkerBoard(canvas,state)
  state.drawn=true
  workerBoardFrame=requestAnimationFrame(animate)
 }
 workerBoardFrame=requestAnimationFrame(animate)
}
function updateWorkerCarousel(now=Date.now()){
 const{slides,index}=updateWorkerPagination()
 if(document.hidden||modal.open){stopWorkerBoard();return}
 const slide=slides[index]
 const card=slide?.querySelector('.worker-dashboard-card')
 if(!card)return
 const slot=Number(slide.dataset.workerSlot)
 const bot=s.fleet[slot]
 if(!bot)return
 const premiumActive=!!bot.subscriptionActive
 const maximum=Number.isInteger(bot.cpuCapacityLimit)?bot.cpuCapacityLimit:50
 const unit=String(bot.unit||'')
 if(workerCapacityPreviewUnit!==unit){workerCapacityPreview=null;workerCapacityPreviewUnit=null}
 const storedCapacity=Number.isInteger(bot.cpuCapacity)?bot.cpuCapacity:50
 const selectedCapacity=workerCapacityPreview===null?storedCapacity:workerCapacityPreview
 const capacity=Math.max(0,Math.min(maximum,selectedCapacity))
 updateWorkerCapacityControls(bot,capacity,maximum,premiumActive)
 const stats=workerPerformanceStore.sample(bot,slot,cost[bot.i],simulator.term,capacity,maximum,now)
 const board=card.querySelector('[data-worker-board]')
 updateWorkerBoard(board,artwork[bot.i].tone,stats.load,stats.processing)
 const status=card.querySelector('[data-worker-status]')
 const hashrate=card.querySelector('[data-worker-hashrate]')
 const shares=card.querySelector('[data-worker-shares]')
 const streamCount=card.querySelector('[data-worker-stream-count]')
 const streamMax=card.querySelector('[data-worker-stream-max]')
 const utilization=card.querySelector('[data-worker-cpu]')
 const chipLoad=card.querySelector('[data-worker-chip-load]')
 const selectedCapacityLabel=card.querySelector('[data-worker-capacity]')
 const setText=(element,value,animate=false)=>{
  if(!element||element.textContent===value)return
  element.textContent=value
  if(animate)animateConfirmedValue(element)
 }
 setText(status,stats.status.toUpperCase())
 if(status)status.className='worker-status is-'+stats.status
 setText(hashrate,stats.hashrate===null?'—':stats.hashrate.toLocaleString('en-US'),true)
 setText(shares,stats.acceptedShares===null?'—':stats.acceptedShares.toLocaleString('en-US'),true)
 setText(streamCount,String(stats.activeStreams))
 setText(streamMax,String(stats.maxStreams))
 animateWorkerLoad(utilization,stats.utilization)
 animateWorkerLoad(chipLoad,stats.utilization)
 setText(selectedCapacityLabel,stats.selectedCapacity+'%',true)
 card.classList.toggle('is-processing',stats.processing)
 card.style.setProperty('--worker-flow-duration',(2.4-stats.load*1.7).toFixed(2)+'s')
 card.style.setProperty('--worker-load',String(stats.load))
 card.style.setProperty('--worker-glow',(stats.load*7).toFixed(1)+'px')
 card.style.setProperty('--worker-core-scale',(1+stats.load*.045).toFixed(3))
 card.style.setProperty('--worker-core-brightness',(1+stats.load*.16).toFixed(3))
 card.style.setProperty('--worker-energy-opacity',(stats.load*0.9).toFixed(2))
 card.style.setProperty('--worker-particle-opacity',String(stats.processing?Math.max(.35,stats.load):0))
 card.style.setProperty('--worker-particle-glow',(1+stats.load*5).toFixed(1)+'px')
 const streams=card.querySelectorAll('.worker-stream')
 streams.forEach((stream,index)=>{
 stream.className='worker-stream '+(index<stats.activeStreams?'is-active':index<stats.unlockedStreams?'is-idle':'is-locked')
 })
 const canvas=card.querySelector('[data-worker-wave]')
 if(canvas)drawWorkerWave(canvas,stats.samples,artwork[bot.i].tone)
}
function updateWorkerCapacityControls(bot,capacity,maximum,subscribed){
 const input=$('#cpu-capacity')
 const output=$('#cpu-capacity-value')
 const section=input?.closest('.home-capacity')
 if(!input||!section)return
 input.dataset.unit=String(bot.unit||'')
 input.max=String(maximum)
 input.setAttribute('aria-valuemax',String(maximum))
 input.setAttribute('aria-valuetext',capacity+'% of '+maximum+'% available')
 input.value=String(capacity)
 if(output)output.value=capacity+'%'
 section.querySelector('.home-capacity-head span').textContent='CPU capacity · '+bots[bot.i]
 const badge=section.querySelector('.home-capacity-head strong')
 if(badge){
  badge.classList.toggle('is-premium',subscribed)
  badge.textContent=subscribed?'SUBSCRIBED · UP TO '+maximum+'%':'SUBSCRIBE TO UNLOCK MORE · 50% MAX'
 }
 const track=section.querySelector('.home-capacity-track')
 track?.classList.toggle('is-premium',subscribed)
 track?.style.setProperty('--cpu-premium-limit',maximum+'%')
 track?.querySelector('.home-capacity-fill')?.style.setProperty('width',capacity+'%')
 const energy=track?.querySelector('.home-capacity-premium-energy,.home-capacity-locked')
 if(energy&&energy.classList.contains('home-capacity-premium-energy')!==subscribed)energy.outerHTML=subscribed
  ?'<span class="home-capacity-premium-energy" aria-hidden="true"></span>'
  :'<span class="home-capacity-locked" aria-hidden="true"></span>'
 const cta=section.querySelector('.home-premium-cta')
 if(cta){
  cta.classList.toggle('is-premium',subscribed)
  cta.textContent=subscribed?'Manage this bot subscription':'Subscribe to this bot for up to '+Number(s.premiumCapacityLimit||100)+'% CPU'
 }
}
function updateWorkerCapacityPreview(value,unit){
 const parsed=Number(value)
 if(!Number.isFinite(parsed))return
 const bot=s.fleet.find(item=>String(item.unit||'')===String(unit||''))
 if(!bot)return
 const maximum=Number.isInteger(bot.cpuCapacityLimit)?bot.cpuCapacityLimit:50
 workerCapacityPreview=Math.max(0,Math.min(maximum,Math.round(parsed)))
 workerCapacityPreviewUnit=String(unit||'')
 updateWorkerCarousel()
}
function startWorkerCarousel(){
 const track=$('#worker-carousel')
 if(!track)return
 const onScroll=()=>{
 if(!workerCarouselFrame){
  workerCarouselFrame=requestAnimationFrame(()=>{
   workerCarouselFrame=0
   updateWorkerPagination()
  })
 }
 clearTimeout(workerCarouselScrollTimer)
 workerCarouselScrollTimer=setTimeout(()=>updateWorkerCarousel(),120)
 }
 let dragging=false,startX=0,startScroll=0,pointerId=null
 const onPointerDown=event=>{
 if(event.pointerType!=='mouse'||event.button!==0||event.target.closest('button,input,select,a'))return
 dragging=true
 startX=event.clientX
 startScroll=track.scrollLeft
 pointerId=event.pointerId
 track.classList.add('is-dragging')
 track.setPointerCapture(pointerId)
 }
 const onPointerMove=event=>{
 if(!dragging||event.pointerId!==pointerId)return
 track.scrollLeft=startScroll-(event.clientX-startX)
 }
 const finishDrag=event=>{
 if(!dragging||event.pointerId!==pointerId)return
 dragging=false
 track.classList.remove('is-dragging')
 if(track.hasPointerCapture(pointerId))track.releasePointerCapture(pointerId)
 pointerId=null
 }
 track.addEventListener('scroll',onScroll,{passive:true})
 track.addEventListener('pointerdown',onPointerDown)
 track.addEventListener('pointermove',onPointerMove)
 track.addEventListener('pointerup',finishDrag)
 track.addEventListener('pointercancel',finishDrag)
 workerCarouselCleanup=()=>{
 track.removeEventListener('scroll',onScroll)
 track.removeEventListener('pointerdown',onPointerDown)
 track.removeEventListener('pointermove',onPointerMove)
 track.removeEventListener('pointerup',finishDrag)
 track.removeEventListener('pointercancel',finishDrag)
 }
 clearInterval(workerCarouselTimer)
 workerCarouselTimer=setInterval(()=>updateWorkerCarousel(),1000)
 updateWorkerPagination()
 updateWorkerCarousel()
}
function stopWorkerCarousel(){
 stopWorkerBoard()
 clearInterval(workerCarouselTimer)
 clearTimeout(workerCarouselScrollTimer)
 if(workerCarouselFrame)cancelAnimationFrame(workerCarouselFrame)
 workerCarouselTimer=workerCarouselScrollTimer=workerCarouselFrame=0
 workerCarouselCleanup?.()
 workerCarouselCleanup=null
}
function home(){
 const {total}=breakdown(day()),mining=simulator.daily(s)
 const ownedBots=s.fleet.filter(bot=>Number.isInteger(bot.i)&&bot.i>=0&&bot.i<bots.length)
 const activeBots=activeMiningBots()
 const hashrate=activeBots.length?Math.round(activeBots.reduce((total,bot)=>{
  const capacity=Math.min(
   Number.isFinite(bot.cpuCapacity)?bot.cpuCapacity:50,
   Number.isFinite(bot.cpuCapacityLimit)?bot.cpuCapacityLimit:50,
  )
  return total+livePreviewHashrate(bot,s.fleet.indexOf(bot))*capacity/100
 },0)):null
 const featured=activeBots[0]?.i??ownedBots[0]?.i??0
 const dailyOutput=activeBots.reduce((amount,bot)=>amount+outputRate(bot),0)
 const miningTotal=s.log.reduce((amount,[label,value])=>
  amount+(value>0&&simulator.isOutput(label)?value:0),0)
 const amount=s.hideBalance?'••••••':money(s.balance)
 return `<section class="home-wallet-card">
  <img class="home-wallet-card-art" src="card.png" alt="" aria-hidden="true">
  <div class="home-wallet-card-content">
   <div class="home-wallet-heading"><div><small>Available balance</small><span>My wallet</span></div><img src="wallet.png" alt="" aria-hidden="true"></div>
   <strong class="home-wallet-balance">${amount}</strong>
   <div class="home-wallet-actions">
    ${btn('Top up','wallet(1)','primary')}
    ${btn('Withdraw','wallet(-1)','home-secondary')}
   </div>
  </div>
 </section>
 <section class="home-mining-card">
  <div class="home-mining-main">${botAvatar(featured)}
   <div><small>Mining status</small><h2>${mining.active?'Your bots are working':'No active bots'}</h2>
    <p><i class="home-live-dot"></i>${mining.active} active ${mining.active===1?'bot':'bots'}</p></div>
  </div>
  <div class="home-mining-summary"><span>Current earned</span><strong id="home-current-earned" data-slot="${activeBots.length?s.fleet.indexOf(activeBots[0]):-1}">—</strong></div>
  ${btn(mining.active?'View my crew':'Browse bots',mining.active?'fleet()':'go(1)','home-fleet-link')}
 </section>
 <section class="home-metrics" aria-label="Mining summary">
  <div class="home-metric"><small>Today’s credits</small><strong>${money(total)}</strong></div>
  <div class="home-metric"><small>Total credits</small><strong>${money(miningTotal)}</strong></div>
  <div class="home-metric"><small>Hash rate</small><strong>${hashrate===null?'—':hashrate.toLocaleString('en-US')+' Sol/s'}</strong></div>
  <div class="home-metric"><small>Daily output</small><strong>${dailyOutput?money(dailyOutput):'—'}</strong></div>
 </section>
  ${homePerformance(ownedBots,activeBots)}
 ${weekPanel()}
`
}
function scrollPerks(){
 document.getElementById('home-perks')?.scrollIntoView({
  behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',
  block:'start'
 })
}
function dashboardHeader(){
 const title=page===4?'<div class="activity-page-heading"><div><h1>Activity</h1><small>Manila time</small></div><span class="activity-heading-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5h16v13H4z"/><path d="M8 9h8M8 13h4m-4 3h7"/></svg></span></div>':page?'<h1>'+['','Miner Station','My team','My Account'][page]+'</h1>':wordmark
 const primary=page===3?'<button class="me-helper" type="button" aria-label="Open Zcash help" onclick="fleetProfile.support()"><img src="favicon.png?v=2" alt=""></button>':page===1?btn(icon(1)+'My Crew · '+s.fleet.length,'fleet()','show-fleet'):btn(icon(4)+(s.hideBalance?'••••••':money(s.balance)),'wallet()','wallet')
 const bell=btn('<img class="header-notification-icon" src="notification.png?v=bell-1" alt="">'+(s.read?'':'<span class="badge unread-dot" aria-hidden="true"></span>'),'messages()','round')
  .replace('<button','<button aria-label="'+(s.read?'Messages':'Unread messages')+'"')
 $('header').innerHTML=title+'<div class="header-tools">'+primary+bell+'</div>'
 const links=[
  ['Home','home.png?v=nav-1','go(0)',page===0],
  ['Miners','miners.png?v=nav-1','go(1)',page===1],
  ['QR','QR.png?v=nav-2','qr()',false],
  ['Activity','activity.png?v=nav-1','activity()',page===4],
  ['Me','me.png?v=nav-1','go(3)',page===3],
 ]
 $('nav').innerHTML=links.map(([label,image,action,active])=>
  `<button onclick="${action}" ${active?'class="active" aria-current="page"':''}><img src="${image}" alt="" aria-hidden="true"><span>${label}</span></button>`
 ).join('')
}

function claim(){
 if(synced.active)return synced.act('claim')
 if(s.claim==day())return checkin()
 s.claim=day()
 log('Check-in reward',2+Math.floor(Math.random()*9))
 render()
 checkin()
}
function checkin(){
 const today=day(),history=new Set(s.log.filter(([label])=>label==='Check-in reward').map(([, ,date])=>date))
 if(s.claim==today)history.add(today)
 const monday=today-((new Date(today*86400000).getUTCDay()+6)%7)
 const weekdays=Array.from({length:7},(_,i)=>monday+i)
 const todayClaimed=history.has(today)
 let streak=0,cursor=todayClaimed?today:today-1
 while(history.has(cursor)){streak++;cursor--}
 const calendar=weekdays.map((date,i)=>{
  const dayDate=new Date(date*86400000),claimed=history.has(date),current=date===today
  const weekday=dayDate.toLocaleDateString('en-US',{weekday:'short',timeZone:'UTC'})
  const content=claimed?botAvatar(i%artwork.length):String(dayDate.getUTCDate())
  return `<div class="checkin-day${claimed?' checked':''}${current?' current':''}${date>today?' upcoming':''}">
   <small>${weekday}</small><span>${content}</span>
  </div>`
 }).join('')
 const robot=botAvatar(2).replace('class="bubble"','class="bubble checkin-robot"')
 modal.className='checkin-view'
 modal.innerHTML=`<div class="checkin-screen">
  <div class="checkin-top">
   <button type="button" class="checkin-back" aria-label="Back" onclick="modal.close()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg></button>
   <h2>Daily check-in</h2><span></span>
  </div>
  <section class="checkin-hero">
   <div class="checkin-count"><small>Total days</small><strong>${history.size}</strong><span>days</span>
    <b class="checkin-streak"><span aria-hidden="true">🔥</span>${streak}-day streak</b>
   </div>
   <span class="checkin-mascot" aria-hidden="true">${robot}</span>
   <div class="checkin-reward"><span aria-hidden="true">🎁</span>Daily reward: ${money(2)} – ${money(10)}</div>
  </section>
  <h2 class="checkin-week-title">This week</h2>
  <section class="checkin-week" aria-label="Check-in history for this week">${calendar}</section>
  <button type="button" class="checkin-submit" ${todayClaimed?'disabled':''} onclick="claim()">
   <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3M8 3v4h8V3M8 3h8M8 13l3 3 8-8"/></svg>
   ${todayClaimed?'Checked in today':'Check in for today'}
  </button>
  <details class="checkin-history">
   <summary>Visit history<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></summary>
   <div class="stack">${historyList('Check-in reward')}</div>
  </details>
 </div>`
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
function reward(t,n){log(t,n);render();pop(art('giftbox',36)+t,'<p>'+money(n)+' added to your wallet.</p>')}
function spin(){if(synced.active)return synced.act('spin');if(s.claim!==day()||s.spin==day())return pop('Lucky capsules','<p>'+(s.claim!==day()?'Check in to unlock a spin.':'Your next spin unlocks with tomorrow’s check-in.')+'</p>'+(s.claim!==day()?btn('Check in','checkin()','primary'):''));s.spin=day();reward('Capsule reward',Math.ceil(Math.random()*20))}
function gift(){pop('Gift code','<input aria-label="Gift code" placeholder="Enter code"><small>Try ZCASH for a one-time bonus.</small>'+btn('Redeem','redeem()','primary'))}
function redeem(){if(synced.active)return synced.act('gift',{code:$('dialog input').value});if(s.gift||!['ZCASH','GRIDBOT'].includes($('dialog input').value.trim().toUpperCase()))return $('dialog small').textContent=s.gift?'Already redeemed.':'Invalid code.';s.gift=true;reward('Gift code',300)}
function highlightTier(index){
 document.querySelectorAll('.bot-grid .tabs button').forEach((b,i)=>{
  b.classList.toggle('on',i===index)
  b.setAttribute('aria-pressed',String(i===index))
 })
}
function jumpTier(index){
 if(!Number.isInteger(index)||index<0||index>2)return
 activeTier=index
 highlightTier(index)
 document.querySelectorAll('.bot-grid .tier-group').forEach((group,i)=>{
  const active=i===index
  group.hidden=!active
  group.setAttribute('aria-hidden',String(!active))
  group.classList.remove('tier-enter')
  if(active){
   void group.offsetWidth
   group.classList.add('tier-enter')
  }
 })
 document.getElementById('tier-tabs')?.scrollIntoView({
  block:'start',
  behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'
 })
}
function catalog(){
 const tiers=['Starter','Advanced','Premium']
 const tabs=tiers.map((t,i)=>`<button class="${i===activeTier?'on':''}" aria-pressed="${i===activeTier}" onclick="jumpTier(${i})">${t}</button>`).join('')
 const groups=[[0],[1,2,3,4],[5,6,7]].map((group,k)=>{
  const cards=group.map(i=>{
   const picture=`<div class="robot" style="--tone:${artwork[i].tone}"><label>L${i+1}</label>${botImage(i)}</div>`
   const title=row('<h2>'+bots[i]+'</h2>','<b>'+money(cost[i])+'</b>')
   const stats=stat('Daily output',money(rate[i]))+stat('Works','60 days')
   return `<article style="--bot-accent:${artwork[i].tone}" onclick="if(!event.target.closest(&quot;button&quot;))openBot(${i})">${picture}<div class="info">${title}<div class="two">${stats}</div>${btn('View details','openBot('+i+')','primary')}</div></article>`
  }).join('')
  const active=k===activeTier
  return `<div class="wide tier-group${active?' active-tier':''}" id="tier-${k}" data-tier="${k}" aria-hidden="${!active}"${active?'':' hidden'}><h3>${tiers[k]} bots</h3><div class="catalog">${cards}</div></div>`
 }).join('')
 return '<div class="wide tabs" id="tier-tabs" role="group" aria-label="Bot category">'+tabs+'</div>'+groups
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
 const listing=s.fleet.map((bot,slot)=>{
  const {i,start,last}=bot
  const left=Math.max(0,simulator.term-last+start)
  return `<article class="fleet-item${i===5?' is-nexus':''}${i===7?' is-omega':''}" style="--fleet-accent:${artwork[i].tone}">
   <div class="fleet-item-heading">
    <div class="fleet-item-identity"><span class="fleet-avatar">${botAvatar(i)}</span><b>${bots[i]} · L${i+1}</b></div>
    <span class="fleet-days">${left?left+'d left':'Finished'}</span>
   </div>
   <div class="fleet-item-earnings"><strong>${money(outputRate(bot))}</strong><span>credits/day</span>${bot.subscriptionActive?'<small class="fleet-subscription">2× subscription active</small>':''}</div>
   <button type="button" class="fleet-operation" onclick="openCenter(${slot})">View Bot Operations<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button>
  </article>`
 }).join('')
 modal.className='fleet-view'
 modal.innerHTML=`<div class="fleet-modal">
  <div class="fleet-modal-header"><h2>My Crew</h2><button type="button" class="fleet-close" aria-label="Close My Crew" onclick="modal.close()"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></div>
  <div class="fleet-summary">${dailyPanel(false,true)}</div>
  <div class="fleet-scroll">
   <div class="fleet-list">${listing||'<p class="fleet-empty">Your crew is empty.</p>'}</div>
   <p class="fleet-info">Each bot runs for 60 days. Unused wallet credits earn no interest.</p>
  </div>
  <div class="fleet-footer">
   <button type="button" class="fleet-history" onclick="activity('Interest')">Interest History</button>
   <button type="button" class="fleet-browse" onclick="browseBots()">Browse Bots<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button>
  </div>
 </div>`
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
 modal.querySelector('.fleet-close')?.focus({preventScroll:true})
}
function wallet(mode=0,i=-1){
 if(synced.active)return synced.wallet(mode,i)
 if(mode===1)return startCredit(i)
 if(mode===0){
  pop('Wallet',`<h1>${money(s.balance)}</h1><p>Credits have no cash value.</p>`+
   dailyPanel()+`<div class="two">${btn('Top up','wallet(1)','active')}${btn('Withdraw','wallet(-1)','stat')}</div>`+
   row(btn('Top-up history',"activity('Top-up')",'link'),btn('Interest history',"activity('Interest')",'link')))
  modal.className='wallet-view'
  return
 }
 const destination=s.payout==='Maya'?'Maya':'GCash'
 pop('Wallet',`<h1>${money(s.balance)}</h1><p>Withdrawal to ${destination}. Will be transferred.</p><input type="number" aria-label="Amount" min="1" value="10"><small></small>`+btn('Simulate withdrawal','withdraw()','primary'))
}
function topupLoginRequired(){
 pop('Account required','<p>Sign in or create your account to submit a top-up request.</p>'+
  btn('Continue to account',"location.assign('/login')",'primary'))
}
function withdrawDemo(){
 const n=Number($('dialog input').value)
 if(account.sync())render()
 if(!Number.isInteger(n)||n<1||n>100000||n>s.balance)return $('dialog small').textContent='Use a whole amount from 1 to 100,000 within your available funds.'
 log('Withdrawal · '+(s.payout==='Maya'?'Maya':'GCash'),-n)
 render()
 wallet()
}
function qr(){
 if(synced.active)return synced.qr()
 pop('QR','<p>QR features are available with a Zcash account.</p>'+
  '<div class="two">'+btn('Create account',"location.assign('/register')",'primary')+btn('Sign in',"location.assign('/login')",'stat')+'</div>')
 modal.className='qr-view'
}
function team(){
 if(!synced.active)return '<section class="team"><h2>Referral program</h2><p>Sign in to your account to invite people and track commissions.</p>'+btn('Create account',"location.assign('/register')",'primary')+'</section>'
 if(!s.referralCode)return '<section class="team"><h2>Referral program</h2><p>Your referral link is not available yet. Refresh your account or contact support.</p></section>'
 const count=s.referralCount||0,activations=s.referralActivations||0,commission=s.referralCommission||0
 return '<section class="team">'+row('<div><label>Direct referrals</label><div class="big">'+count+'</div></div>',miner)+
  '<div class="pair">'+stat('Bot activations',activations)+stat('Commissions',money(commission))+'</div>'+
  '<div class="two referral-actions">'+btn('Preview link','previewReferral()','stat')+btn('Copy link','copyLink(this)','primary')+'</div>'+
  '<p class="center">Referral code · '+s.referralCode+'</p></section>'+
  '<div class="stack"><section><h2>Referral commissions</h2><h1 class="green">'+money(sum([day(),day()-6,0][period],'Referral commission ·'))+'</h1><div class="tabs">'+['Today','This week','Total'].map((t,i)=>btn(t,'period='+i+';render()',period===i?'on':'')).join('')+'</div>'+
  btn('Commission history',"activity('Referral')",'link')+'</section><section><h2>How referrals work</h2><p>Earn a 30% Commission on each paid bot activation by someone you directly referred. Sign-ups alone do not earn commissions, and there are no multi-level commissions.</p></section></div>'
}
function previewReferral(){
 if(!s.referralCode)return pop('Referral link unavailable','<p>Refresh your account and try again.</p>')
 const url=location.origin+'/register?invite='+encodeURIComponent(s.referralCode)
 const safeUrl=url.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 const host=location.host.replace(/^www\./,'')
 pop('Referral link preview','<article class="referral-preview">'+
  '<img src="/preview.jpeg" alt="Zcash referral preview">'+
  '<div class="referral-preview-copy"><small>'+host+'</small><h3>ZEC crypto mining</h3>'+
  '<p>Unlock the power of AI-Bots to mine ZEC more efficiently, securely, and reliably.</p></div></article>'+
  '<input class="referral-preview-url" aria-label="Referral link" readonly value="'+safeUrl+'">'+
  '<div class="two referral-preview-actions">'+
  btn('Copy link','copyPreviewLink(this)','primary')+
  '<a class="referral-open" href="'+safeUrl+'" target="_blank" rel="noopener noreferrer">Open link</a>'+
  '</div>')
 modal.className='referral-preview-modal'
}
async function copyPreviewLink(el){
 const input=$('dialog .referral-preview-url')
 if(!input)return
 try{await navigator.clipboard.writeText(input.value);el.textContent='Copied!'}
 catch{input.select();document.execCommand('copy')}
}
async function copyLink(el){
 if(!s.referralCode)return pop('Referral link unavailable','<p>Refresh your account and try again.</p>')
 const url=location.origin+'/register?invite='+encodeURIComponent(s.referralCode)
 try{await navigator.clipboard.writeText(url);el.textContent='Copied!'}
 catch{
  const safeUrl=url.replaceAll('&','&amp;').replaceAll('"','&quot;')
  pop('Referral link','<input readonly value="'+safeUrl+'">')
  $('dialog input').select()
 }
}
function edit(){pop('Edit profile','<input aria-label="Display name" maxlength="18" value="'+s.name+'">'+btn('Save','renamePilot()','primary'))}
function renamePilot(){if(synced.active)return synced.act('rename',{name:$('dialog input').value});s.name=$('dialog input').value.replace(/[^a-zA-Z0-9 _-]/g,'').trim()||'Pilot';save();modal.close();render()}
function messages(){s.read=true;save();render();pop('Messages','<h3>Welcome to Zcash</h3><p>Your wallet figures and bot activity are app-generated values.</p><h3>Crew guide</h3><p>Each active bot can add a daily credit for up to 60 cycles. These credits are not mining output or earnings.</p>')}

var lastView, pageMotion
let navScrollTarget=null,navScrollCleanup=null,navLastTop=0,navDirectionDistance=0
function navScrollTop(){
 if(navScrollTarget===window||!navScrollTarget)return Math.max(0,window.scrollY||document.documentElement.scrollTop||0)
 return navScrollTarget.scrollTop
}
function showBottomNav(){
 $('nav')?.classList.remove('nav-scroll-hidden')
}
function resetBottomNav(){
 navDirectionDistance=0
 navLastTop=navScrollTop()
 showBottomNav()
}
function setupBottomNavScroll(){
 const nav=$('nav')
 if(!nav)return
 const homeMain=document.body.classList.contains('home-dashboard')?$('main'):null
 const mainScrollable=homeMain&&getComputedStyle(homeMain).overflowY==='auto'&&homeMain.scrollHeight>homeMain.clientHeight
 const target=mainScrollable?homeMain:window
 const previousTarget=navScrollTarget
 if(navScrollCleanup&&previousTarget!==target){
  navScrollCleanup()
  navScrollCleanup=null
 }
 navScrollTarget=target
 if(!navScrollCleanup){
  navDirectionDistance=0
  navLastTop=navScrollTop()
  showBottomNav()
  const onScroll=()=>{
   const top=navScrollTop()
   if(top<=1||navScrollTarget===window&&document.documentElement.scrollTop<0){
    navDirectionDistance=0
    navLastTop=top
    showBottomNav()
    return
   }
   const delta=top-navLastTop
   navLastTop=top
   if(Math.abs(delta)<1)return
   if(delta>0)navDirectionDistance=Math.max(0,navDirectionDistance)+delta
   else navDirectionDistance=Math.min(0,navDirectionDistance)+delta
   if(navDirectionDistance>=12){
    nav.classList.add('nav-scroll-hidden')
    navDirectionDistance=0
   }else if(navDirectionDistance<=-12){
    showBottomNav()
    navDirectionDistance=0
   }
  }
  target.addEventListener('scroll',onScroll,{passive:true})
  navScrollCleanup=()=>target.removeEventListener('scroll',onScroll)
 }
}
function render(){
 stopWorkerCarousel()
 workerCapacityPreview=null
 const view=page+':'+selected
 const viewChanged=view!==lastView
 if(view!==lastView && !matchMedia('(prefers-reduced-motion: reduce)').matches && $('main').animate){
  pageMotion?.cancel()
  const previousSelected=Number(String(lastView||'').split(':')[1])
  const detailTransition=selected>=0||previousSelected>=0
  const startX=detailTransition?(selected>=0?'12px':'-12px'):'0px'
  const startY=detailTransition?'0px':'7px'
  pageMotion=$('main').animate(
   [{opacity:0,translate:startX+' '+startY},{opacity:1,translate:'0 0'}],
   {duration:detailTransition?290:235,easing:'cubic-bezier(.2,.8,.2,1)'}
  )
 }
 lastView=view
 settle()
 const me=page===3&&selected<0
 const homeDashboard=page===0&&selected<0
 const minerStation=page===1&&selected<0
 const activityDashboard=page===4&&selected<0
 if(!activityDashboard)activityState.loaded=false
 document.documentElement.classList.toggle('home-dashboard',homeDashboard)
 document.body.classList.toggle('home-dashboard',homeDashboard)
 document.documentElement.classList.toggle('miner-dashboard',minerStation)
 document.body.classList.toggle('miner-dashboard',minerStation)
 $('header').classList.toggle('home-header',homeDashboard)
 document.body.classList.toggle('profile-view',me)
 document.body.classList.toggle('activity-page',activityDashboard)
 document.title=activityDashboard?'Activity · ZEC worker':me?'My Account · ZEC worker':'ZEC worker'
 setupBottomNavScroll()
 if(viewChanged)resetBottomNav()
 if(selected>=0){stopCurrentEarned();return details(selected)}
 dashboardHeader()
 if(viewChanged&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  const activeTab=$('nav button.active')
  if(activeTab)activeTab.animate(
   [{scale:1},{scale:1.05,offset:.55},{scale:1}],
   {duration:190,easing:'cubic-bezier(.2,.8,.2,1)'}
  )
 }
 if(activityDashboard)$('main').className='activity-main'
 $('main').innerHTML=activityDashboard?activityPageMarkup():me?window.fleetProfile.view():'<div class="grid '+['home-grid','bot-grid','team-grid'][page]+'">'+[home,catalog,team][page]()+'</div>'
 if(activityDashboard&&(!activityState.loaded||activityState.error))void loadActivity(true)
 if(homeDashboard)startWorkerCarousel()
 const currentEarned=$('#home-current-earned')
 if(currentEarned)watchCurrentEarned(Number(currentEarned.dataset.slot))
 else stopCurrentEarned()
}
let selected=-1,activeTier=0,previousScroll=0,days=7,currentEarnedTimer=0,currentEarnedSlot=-1,currentEarnedRequest=0,currentEarnedBusy=false,currentEarnedValue=null,currentEarnedChangeTimer=0
const tabScroll=new Map()
const confirmedValueAnimations=new WeakMap()
function animateConfirmedValue(element){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches||!element.animate)return
 confirmedValueAnimations.get(element)?.cancel()
 const animation=element.animate(
  [{opacity:.58,translate:'0 2px'},{opacity:1,translate:'0 0'}],
  {duration:480,easing:'cubic-bezier(.2,.8,.2,1)'}
 )
 confirmedValueAnimations.set(element,animation)
 animation.onfinish=()=>{if(confirmedValueAnimations.get(element)===animation)confirmedValueAnimations.delete(element)}
}
function stopCurrentEarned(){
 clearInterval(currentEarnedTimer)
 clearTimeout(currentEarnedChangeTimer)
 currentEarnedTimer=0
 currentEarnedChangeTimer=0
 currentEarnedSlot=-1
 currentEarnedRequest++
 currentEarnedValue=null
}
function showCurrentEarned(display,cents){
 const changed=cents!==null&&currentEarnedValue!==null&&cents!==currentEarnedValue
 currentEarnedValue=cents
 clearTimeout(currentEarnedChangeTimer)
 display.classList.toggle('earned-increased',changed)
 if(!changed){
  display.textContent=cents===null?'—':money(cents/100)
  return
 }
 const plus=document.createElement('span')
 plus.className='home-earned-plus'
 plus.setAttribute('aria-hidden','true')
 plus.textContent='+'
 display.replaceChildren(plus,document.createTextNode(money(cents/100)))
 animateConfirmedValue(display)
 currentEarnedChangeTimer=setTimeout(()=>{
  display.classList.remove('earned-increased')
  plus.remove()
  currentEarnedChangeTimer=0
 },1100)
}
function watchCurrentEarned(slot){
 if(!synced.active||!Number.isSafeInteger(slot)||slot<0){
  stopCurrentEarned()
  return
 }
 if(currentEarnedSlot===slot&&currentEarnedTimer)return
 stopCurrentEarned()
 currentEarnedSlot=slot
 const update=async()=>{
  if(currentEarnedBusy)return
  currentEarnedBusy=true
  const request=currentEarnedRequest
  try{
   const preview=await synced.preview(slot)
   if(request!==currentEarnedRequest||currentEarnedSlot!==slot)return
   const cents=preview.earned_cents
   if(cents!==null&&(!Number.isSafeInteger(cents)||cents<0))throw Error('Invalid current earnings preview.')
   const display=$('#home-current-earned')
   if(display)showCurrentEarned(display,cents)
  }catch(error){
   if(request===currentEarnedRequest&&currentEarnedSlot===slot){
    console.error('Could not refresh current mining earnings.',error)
    const display=$('#home-current-earned')
    if(display)display.textContent='Unavailable'
   }
  }finally{
   currentEarnedBusy=false
  }
 }
 update()
 currentEarnedTimer=setInterval(update,5000)
}
const botHash=name=>'#bots/'+name.toLowerCase()
function openBot(i){
 previousScroll=scrollY
 tabScroll.set(page+':'+selected,scrollY)
 history.pushState({fromBots:true,page:1,selected:i,scroll:0},'',botHash(bots[i]))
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
 if(location.hash==='#activity')page=4
 else if(location.hash==='#me')page=3
 else if(location.hash==='#team')page=2
 else if(location.hash==='#bots'||selected>=0)page=1
 else if(location.hash==='')page=0
 days=7
 render()
 const routeScroll=history.state?.scroll
 scrollTo(0,Number.isFinite(routeScroll)?routeScroll:(back&&selected<0?previousScroll:(tabScroll.get(page+':'+selected)||0)))
 updateTitle()
}
function updateTitle(){
 document.body.classList.toggle('condensed',selected>=0&&scrollY>235)
 if(page!==1||selected>=0||!$('.bot-grid'))return
 const active=$('.bot-grid .tabs button.on')
 if(!active)highlightTier(activeTier)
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
 $('header').innerHTML='<button aria-label="Back to Miner Station" onclick="backBots()"><svg viewBox="0 0 24 24"><path d="M15 5L8 12L15 19" fill="none" stroke="currentColor" stroke-width="2.5"/></svg></button><b>'+name+'</b>'
 $('nav').innerHTML='<div><small>Balance</small><br><b>'+money(s.balance)+'</b></div>'+btn('Activate this bot','activate('+i+')','primary')
 $('main').innerHTML='<div class="portrait" style="--tone:'+tone+'">'+botImage(i)+'</div><div class="spec"><h1>'+name+'</h1>'+subtitle+'<p>'+money(cost[i])+' · 60 days · Credits</p></div><div class="columns"><div class="steps"><label>How it works</label>'+
 step(1,'👛','Activate once','Use '+money(cost[i])+' from your wallet to activate '+bots[i]+'.',cost[i])+
 step(2,'🤖','Daily output','Every 24 hours after activation, this bot adds '+simulator.percent(i)+' of its price ('+money(rate[i])+') in credits for up to 60 cycles.',rate[i])+
 step(3,'🪙','Your total output','Across 60 cycles, this bot can generate '+money(total)+' in credits.',total)+
 '</div><div class="stack"><section class="sim"><span style="float:right;font-size:32px">🪙</span><h2>Output simulator</h2><p>Drag to see how many credits you collect by each day.</p><div class="center"><label for="duration" id="elapsed"></label><output id="result" for="duration"></output></div><input id="duration" type="range" min="1" max="60" oninput="simulate(this.value)"><div class="row"><small>Day 1</small><b id="day"></b><small>Day 60</small></div><div class="preset">'+[7,15,60].map(n=>btn(n+' days','simulate('+n+')')).join('')+'</div></section><section><h2>What’s included</h2>'+['Daily output','Level '+(i+1),'Automatic wallet credits'].map(t=>'<div class="included">'+t+'</div>').join('')+'</section><section><h2>About this bot</h2><p>'+bots[i]+' is a level '+(i+1)+' '+(i===0?'starter':i<5?'advanced':'premium')+' bot. After activation, track its remaining days in My Crew and see each credit in Activity. The cycle ends after 60 days.</p></section></div></div>'
 simulate(days)
}
function panel(style,html){
 modal.className=style
 modal.innerHTML=html
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
function sheet(i){
 const low=s.balance<cost[i]
 panel('botSheet',botAvatar(i)+`<h2>${bots[i]} · L${i+1}</h2>
  <b class="green">+${money(rate[i])} in credits every 24 hours</b>
  <div class="priceBox">
   ${row('<small>Bot price</small>','<b>'+money(cost[i])+'</b>')}
   ${row('<small>Available balance</small>','<b class="'+(low?'shortfall':'green')+'">'+money(s.balance)+'</b>')}
   ${row('<small>Daily interest</small>','<b>'+simulator.percent(i)+'</b>')}
  </div>
  <p>${low?'You need '+money(cost[i]-s.balance)+' more in credits to activate this bot.':'Your first credit arrives 24 hours after activation. Output repeats every 24 hours for up to 60 cycles.'}</p>`+
  btn(low?icon(4)+' Top up first':'Confirm activation',low?'startCredit('+i+')':'activate('+i+',true)','primary')+
  btn('Cancel','modal.close()','link'))
 modal.dataset.bot=String(i)
}
function startCredit(i=-1){
 if(synced.active)return synced.wallet(1,i)
 topupLoginRequired()
}
function creditForm(){
 if(synced.active)return synced.topupForm()
 topupLoginRequired()
}
function creditHistory(){
 if(synced.active)return synced.topupHistory()
 activity('Top-up')
}
function reviewCredit(){
 if(synced.active)return synced.reviewTopup()
 topupLoginRequired()
}
function finishCredit(){
 if(!synced.active)return topupLoginRequired()
 return synced.reviewTopup()
}
account.start()

let inactivityTimer=0,inactivityLogoutStarted=false
function resetInactivityTimer(){
 if(inactivityLogoutStarted)return
 clearTimeout(inactivityTimer)
 inactivityTimer=setTimeout(()=>{
  if(inactivityLogoutStarted)return
  if(!account.active){
   resetInactivityTimer()
   return
  }
  inactivityLogoutStarted=true
  clearTimeout(inactivityTimer)
  account.leave()
 },120000)
}
for(const eventName of ['pointerdown','pointermove','keydown','touchstart','touchmove','scroll']){
 addEventListener(eventName,resetInactivityTimer,{passive:true,capture:true})
}
addEventListener('focus',resetInactivityTimer)
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden)resetInactivityTimer()
})
resetInactivityTimer()

async function openCenter(slot){
 const bot=s.fleet[slot]
 if(!bot)return
 modal.className='center-modal'
 modal.innerHTML='<div id="operations">Loading workstation…</div>'
 const host=$('#operations')
 try{
 const module=await import('./ops/center.js?v=fleet-24h-cycle-7')
 if(host.isConnected&&modal.open)module.open(host,bot,slot,bots[bot.i],cost[bot.i],simulator,fleet,synced.active?()=>synced.preview(slot):null)
 }catch(e){console.error(e);host.innerHTML='Could not load 3D tools. <button onclick="fleet()">Back to crew</button>'}
}
