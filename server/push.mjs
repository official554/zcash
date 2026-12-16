import { check } from './ledger.mjs'
const encode=bytes=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
const decode=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
const segment=obj=>encode(new TextEncoder().encode(JSON.stringify(obj)))
export function publicKey(key){
 if(!key)return null
 const {x,y}=JSON.parse(key)
 return encode([4,...decode(x),...decode(y)])
}
export function endpoint(url){
 check(typeof url==='string'&&url.length<3000,'Invalid push endpoint.')
 let u
 try{u=new URL(url)}catch{check(false,'Invalid push URL.')}
 const allowed=['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com']
 check(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash&&
   (allowed.includes(u.hostname)||u.hostname.endsWith('.notify.windows.com')||u.hostname.endsWith('.push.apple.com'))&&u.pathname.length>2,
   'This browser’s push service is unsupported. The admin inbox is still available.')
 return u
}
// No member data goes to a push service. The worker fetches a minimal notification
// with the current admin session on receipt. Do not follow endpoint redirects.
export async function signal(env,origin){
 if(!env.FLEET_PUSH_JWK)return
 const devices=(await env.DB.prepare('SELECT endpoint FROM push_devices ORDER BY created DESC LIMIT 20').all()).results
 if(!devices.length)return
 const key=await crypto.subtle.importKey('jwk',JSON.parse(env.FLEET_PUSH_JWK),{name:'ECDSA',namedCurve:'P-256'},false,['sign'])
 const pub=publicKey(env.FLEET_PUSH_JWK)
 const results=await Promise.allSettled(devices.map(async d=>{
  const u=endpoint(d.endpoint)
  const input=segment({typ:'JWT',alg:'ES256'})+'.'+segment({aud:u.origin,exp:Math.floor(Date.now()/1000)+3600,sub:origin+'/admin'})
  const sig=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,new TextEncoder().encode(input))
  const response=await fetch(u.href,{method:'POST',redirect:'error',signal:AbortSignal.timeout(4500),
     headers:{Authorization:'vapid t='+input+'.'+encode(new Uint8Array(sig))+', k='+pub,TTL:'3600',Urgency:'normal'},body:new Uint8Array()})
  if([404,410].includes(response.status))await env.DB.prepare('DELETE FROM push_devices WHERE endpoint=?').bind(d.endpoint).run()
  await response.body?.cancel()
  return response.ok
 }))
 return results.filter(r=>r.status==='fulfilled'&&r.value).length
}
