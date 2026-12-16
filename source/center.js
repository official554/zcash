import {packetValid,simulatedRate} from './metrics.mjs'
import {studio} from './studio.js'
import {schedule} from './cycle.mjs'
import Pusher from 'pusher-js'
const themes=['#98fa54','#58baff','#ffd34b','#ff666b','#c68aff','#36f7eb','#ff9748','#ffcd62']
const roles=['Micro Mining Agent','Digital Mining Agent','Hashrate Specialist','High-Speed Miner','Advanced Mining Processor','Network Mining Specialist','Industrial Mining Agent','Master Mining Commander']
const rigs=['Compact terminal','Multi-terminal array','Processor cluster','High-speed chambers','Spherical core','Linked servers','Industrial processors','Command center']
const time=t=>new Date(t).toLocaleTimeString('en-GB',{timeZone:'Asia/Manila'})
const clock=ms=>[3600,60,1].map((v,i)=>String(Math.floor(ms/1000/v)%(i?60:100000)).padStart(2,'0')).join(':')
export function open(root,bot,slot,name,cost,sim,back){
 const i=bot.i,color=themes[i],id=bot.unit||[bot.i,slot,bot.start].join('-')
 let state='Initializing',scene,cycle,currentDay,live=false,client,closed=false,last=-1,sync=0,notice=0,revision=-1,network='Disconnected',lastPacket=0
 const controller=new AbortController()
 const q=n=>root.querySelector('[data-ui="'+n+'"]')
 const set=(n,t)=>{if(q(n).textContent!==t)q(n).textContent=t}
 root.style.setProperty('--signal',color)
 root.innerHTML=`<div class="op-top"><button data-ui="back" aria-label="Back to my fleet">‹</button><strong>Live Mining Center</strong><button data-ui="close" aria-label="Close operations">×</button></div>
 <div class="op-switch"><button data-ui="sim" aria-label="Live preview" title="Generated virtual data; no actual mining" aria-pressed="true">Live</button><button data-ui="live" aria-label="Live pool telemetry" aria-pressed="false">Live pool</button></div>
 <div class="op-live-note" data-ui="notice">Live preview uses real time data.</div>
 <div class="op-stage" data-ui="stage"><div class="op-hud"><b data-ui="mode">LIVE PREVIEW</b><span data-ui="status">Initializing</span></div>
 <div class="op-note" data-ui="toast" role="status"></div>
 <div class="op-tools"><button data-ui="orbit" aria-label="Automatic camera orbit" aria-pressed="false">Orbit</button><button data-ui="minus" aria-label="Zoom out">−</button><button data-ui="plus" aria-label="Zoom in">+</button><button data-ui="home" aria-label="Reset camera">↺</button><button data-ui="full" aria-label="Toggle fullscreen">⛶</button></div></div>
 <div class="op-info">
 <small>Drag to orbit · Pinch to zoom · Tap equipment</small>
 <div class="op-name"><div><h2>${name} · L${i+1}</h2>${roles[i]}</div><b data-ui="phase"></b></div>
 <div class="op-readings">
 <div class="op-line"><b data-ui="source">Live preview · Last 60 seconds</b><small data-ui="fresh"></small></div>
 <div class="op-values"><div>Hashrate<strong data-ui="hash">—</strong></div><div>Accepted shares<strong data-ui="shares">—</strong></div></div>
 <svg viewBox="0 0 320 53" preserveAspectRatio="none" aria-label="Hashrate history" role="img"><defs><linearGradient id="waveTint" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".38"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>
 <path d="M0 12H320M0 27H320M0 42H320" stroke="#30405a" stroke-dasharray="3 4"/>
 <path data-ui="area" fill="url(#waveTint)"/><path data-ui="line" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle data-ui="point" cx="316" cy="48" r="3" fill="currentColor"/></svg>
 </div>
 <div class="op-box" data-ui="target"><div class="op-line">Live preview target <b data-ui="pct"></b></div><progress max="100" value="0" aria-label="Live preview progress"></progress>
 <div class="op-line"><div>Accumulated output<strong data-ui="sum"></strong></div><div>Remaining target<strong data-ui="left"></strong></div></div>
 <small>25% of ${cost.toLocaleString()} virtual credits · Generated preview only. No wallet impact.</small></div>
 <div class="op-box" data-ui="pool" hidden></div>
 <div class="op-grid">${[['Network','net'],['Processing activity','activity'],['Operational uptime','up'],['Next cycle · Manila','next'],['Last sync · Manila','sync'],['Workstation','rig']].map(([label,key])=>'<div>'+label+'<strong data-ui="'+key+'">—</strong></div>').join('')}</div>
 <div class="op-line"><strong data-ui="title">Live preview activity</strong><small>Manila time</small></div><div data-ui="feed"></div></div>`
 const dlg=root.closest('dialog')
 let poll,tickId=-1
 const seed=Array.from(id).reduce((h,c)=>Math.imul(h,31)+c.charCodeAt(0),0)
 function readings(series,shares){
 const rate=series.at(-1)
 set('hash',rate==null?'—':rate.toLocaleString()+' Sol/s')
 set('shares',shares==null?'—':shares.toLocaleString())
 set('source',live?'Pool · Recent reports':'Live preview · Last 60 seconds')
 set('fresh',live?(rate==null?'No data':'Verified'):'Generated preview data')
 const max=Math.max(1,...series)*1.1
 const points=series.map((v,k)=>[316-312*(series.length-1-k)/Math.max(1,series.length-1),48-44*v/max])
 const path=points.length?'M'+points.map(pt=>pt.join(',')).join(' L'):''
 q('line').setAttribute('d',path)
 q('area').setAttribute('d',points.length>1?path+' L316 53 L4 53 Z':'')
 q('point').setAttribute('cy',points.at(-1)?.[1]??-10)
 }
 function status(v){state=v;set('status',v);set('phase',v==='Target Completed'?'Standby':v)}
 function toast(msg){set('toast',msg);clearTimeout(notice);notice=setTimeout(()=>set('toast',''),2400)}
 function feed(rows){
 const el=q('feed');el.replaceChildren()
 for(const [ts,msg] of rows.slice(0,9)){
 const line=document.createElement('div'),stamp=document.createElement('time')
 stamp.textContent=time(ts); line.append(stamp,document.createTextNode((live?'Pool · ':'Live preview · ')+msg));el.append(line)
 }}
 const activated=bot.activated??(bot.start*86400000-28800000)
 const end=activated+sim.term*86400000
 set('rig',rigs[i])
 function tick(){
 const now=Date.now()
 if(live){
 if(lastPacket&&now-lastPacket>90000)offline('Telemetry stale. Waiting for the pool.')
 return}
 const cycleNumber=Math.max(0,Math.floor((now-activated)/86400000))
 const cycleStart=activated+cycleNumber*86400000
 if(cycleStart!==currentDay){
 currentDay=cycleStart;last=-1
 cycle=schedule(cycleStart,Array.from(id).reduce((a,c)=>Math.imul(a,31)+c.charCodeAt(0),cycleNumber),cost)
 }
 if(now>=end){readings([],null);status('Offline');set('net','Cycle ended');set('activity','Inactive');set('next','—');set('up','60 days');set('sync','—');set('sum','—');set('left','—');set('pct','Finished');root.querySelector('progress').value=0;feed([[end,'Activation expired']]);return}
 const {sum,status:v,count}=cycle.at(now),pct=sum*100/cycle.target
 const fmt=c=>(c/100).toFixed(2)+' cr'
 status(v)
 const second=Math.floor(now/1000)
 if(tickId!==second||last!==count){
 tickId=second
 const stop=cycle.events.at(-1).time+1800
 readings(Array.from({length:60},(_,k)=>{
 const t=second-59+k
 return t*1000<cycle.start+3800||t*1000>=stop?0:simulatedRate(t,i,seed)
 }),count)
 }
 if(count>last&&last>=0&&count)scene?.pulse()
 set('pct',(pct===100?100:Math.floor(pct*100)/100)+'%')
 root.querySelector('progress').value=pct
 set('sum',fmt(sum));set('left',fmt(cycle.target-sum))
 set('net',now-cycle.start<3800?'Connecting':'Live preview · Online')
 set('activity',count.toLocaleString()+' tasks today')
 set('up',clock(now-activated));set('next',clock(cycle.end-now+999))
 const rows=[[cycle.start,'Processing unit initialized'],[cycle.start+1600,'Mining worker connected'],[cycle.start+3800,'Network synchronized']].filter(r=>r[0]<=now)
 for(let j=Math.max(0,count-3);j<count;j++){
 const e=cycle.events[j],diff=e.sum-(cycle.events[j-1]?.sum||0)
 rows.push([e.time-900,'Computational task completed'],[e.time-450,'Mining share accepted'],[e.time,'Reward received · +'+fmt(diff)])
 }
 if(v==='Target Completed')rows.push([cycle.events.at(-1).time+1800,'Live preview target completed'])
 if(last>=0&&last!==count&&count)toast('Live preview · '+rows.at(-1)[1])
 if(last!==count||v==='Target Completed'&&q('feed').firstChild?.textContent.indexOf('completed')<0||count===0){feed(rows.reverse());last=count}
 set('sync',time(rows.reduce((t,r)=>Math.max(t,r[0]),0)))
 }
 function offline(reason){
 readings([],null);lastPacket=0;status('Offline');set('pool',reason);set('net','Disconnected')
 for(const k of ['activity','up','next','sync'])set(k,'—')
 feed([])
 }
 async function connect(){
 offline('No pool telemetry connected. Live pool output unavailable.')
 if(!bot.unit||!document.querySelector('meta[name="gridbot-reverb"]'))return
 const key=document.querySelector('meta[name="gridbot-reverb"]').content
 const csrf=document.querySelector('meta[name="csrf-token"]')?.content
 if(!csrf)return
 const connection=client=new Pusher(key,{wsHost:location.hostname,wssPort:443,forceTLS:true,enabledTransports:['ws'],disableStats:true,cluster:'mt1',channelAuthorization:{endpoint:'/broadcasting/auth',transport:'ajax',headers:{'X-CSRF-TOKEN':csrf}}})
 async function pull(){
 try{
 const r=await fetch('/operations/'+encodeURIComponent(bot.unit),{headers:{Accept:'application/json'},cache:'no-store',signal:controller.signal})
 if(!r.ok)throw Error()
 const data=await r.json()
 if(closed||!live||connection!==client||data.revision<revision)return
 if(!packetValid(data,bot.unit,i+1,Date.now()))throw Error()
 if(revision===data.revision&&lastPacket)return
 readings(data.events.map(e=>e.sol_s).filter(Number.isFinite).reverse(),data.accepted_shares)
 if(revision!==-1&&data.status==='Reward Received')scene?.pulse()
 revision=data.revision;lastPacket=Date.parse(data.synced_at)
 status(data.status);set('net',data.network);set('up',clock(1000*data.uptime));set('next','Pool schedule');set('sync',time(lastPacket));set('activity',data.activity)
 set('pool','Live pool output · '+data.zec+' ZEC')
 feed(data.events.map(e=>[e.at,e.label+' · '+e.reference]))
 if(data.status==='Reward Received')toast('Live pool reward received')
 }catch{if(live&&!closed&&client===connection)offline('Pool telemetry unavailable.')}}
 pull()
 poll=setInterval(pull,30000)
 const channel=client.subscribe('private-operations.'+bot.unit)
 channel.bind('pusher:subscription_succeeded',pull)
 channel.bind('operations.updated',pull)
 connection.connection.bind('state_change',s=>{if(client===connection&&live&&s.current!=='connected')offline('Telemetry disconnected')})
 }
 function toggle(v){
 if(v===live)return
 clearInterval(poll);live=v;last=-1;revision=-1;client?.disconnect();client=null;set('toast','')
 q('sim').setAttribute('aria-pressed',!v);q('live').setAttribute('aria-pressed',v)
 q('target').hidden=v;q('pool').hidden=!v
 set('notice',v?'Live pool mode displays connected pool telemetry only.':'Live preview uses real time data.')
 set('title',v?'Live pool events':'Live preview activity');set('mode',v?'LIVE POOL':'LIVE PREVIEW')
 if(v)connect();else tick()
 }
 q('live').onclick=()=>toggle(true);q('sim').onclick=()=>toggle(false)
 const stage=q('stage')
 q('full').onclick=async()=>{
 if(document.fullscreenElement)return document.exitFullscreen()
 if(dlg.classList.contains('wide-stage'))return dlg.classList.remove('wide-stage')
 try{await stage.requestFullscreen()}catch{dlg.classList.add('wide-stage')}
 }
 q('orbit').onclick=()=>{const on=q('orbit').getAttribute('aria-pressed')!=='true';q('orbit').setAttribute('aria-pressed',on);scene?.orbit(on)}
 q('home').onclick=()=>{q('orbit').setAttribute('aria-pressed',false);scene?.orbit(false);scene?.home()};q('plus').onclick=()=>scene?.zoom(.82);q('minus').onclick=()=>scene?.zoom(1.22)
 tick();const timer=setInterval(tick,500)
 studio(stage,i,color,()=>state,item=>toast(item+' · '+state)).then(r=>{if(closed)r?.dispose();else {scene=r;scene?.orbit(q('orbit').getAttribute('aria-pressed')==='true')}}).catch(e=>{console.error(e);set('toast','3D unavailable. Reopen to retry.')})
 function stop(){
 if(closed)return;closed=true;clearInterval(poll);controller.abort();client?.disconnect();clearInterval(timer);clearTimeout(notice);scene?.dispose();observer.disconnect();dlg.removeEventListener('close',stop)
 }
 const observer=new MutationObserver(()=>{if(!root.isConnected)stop()})
 observer.observe(dlg,{childList:true})
 dlg.addEventListener('close',stop)
 q('back').onclick=()=>{stop();back()};q('close').onclick=()=>dlg.close()
}
