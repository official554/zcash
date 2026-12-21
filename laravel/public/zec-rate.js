;(function(root){
 const CACHE_MS=5*60*1000,RETRY_MS=30*1000
 let phpPerZec=null,source='',fetchedAt=0,lastAttemptAt=0,request=null,failed=false

 function amount(phpValue){
  const php=Number(phpValue)
  return Number.isFinite(php)&&php>=0&&phpPerZec>0?php/phpPerZec:null
 }

 function format(phpValue){
  const zec=amount(phpValue)
  return zec===null?(failed?'Unavailable':'Loading…'):zec.toFixed(5)+' ZEC'
 }

 function rateLabel(){
  return phpPerZec>0
   ?`${source} · ₱${phpPerZec.toLocaleString('en-PH',{minimumFractionDigits:2,maximumFractionDigits:2})} / ZEC`
   :failed?'Live ZEC/PHP rate unavailable':'Loading live market rate…'
 }

 function render(){
  root.document.querySelectorAll('[data-zec-php]').forEach(element=>{
   element.textContent=format(element.dataset.zecPhp)
  })
  root.document.querySelectorAll('[data-zec-rate]').forEach(element=>{
   element.textContent=rateLabel()
  })
 }

 async function refresh(force=false){
  if(request)return request
  if(!force&&phpPerZec>0&&Date.now()-fetchedAt<CACHE_MS){
   render()
   return phpPerZec
  }
  if(!force&&Date.now()-lastAttemptAt<RETRY_MS){
   render()
   return null
  }

  lastAttemptAt=Date.now()
  failed=false
  render()
  request=(async()=>{
   try{
    const response=await root.fetch('/api/zec-rate',{
     cache:'no-store',credentials:'same-origin',headers:{Accept:'application/json'}
    })
    const result=await response.json().catch(()=>({}))
    const rate=Number(result.php_per_zec)
    if(!response.ok||!Number.isFinite(rate)||rate<=0){
     throw Error(result.error||'Live ZEC/PHP rate is unavailable.')
    }
    phpPerZec=rate
    source=String(result.source||'market')
    fetchedAt=Date.now()
    failed=false
    return phpPerZec
   }catch(error){
    console.error('Could not load the live ZEC/PHP exchange rate.',error)
    phpPerZec=null
    source=''
    fetchedAt=0
    failed=true
    return null
   }finally{
    request=null
    render()
   }
  })()
  return request
 }

 root.fleetZecRate=Object.freeze({amount,format,rateLabel,refresh,render,get phpPerZec(){return phpPerZec}})
})(window)
