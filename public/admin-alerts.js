self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('push',event=>event.waitUntil((async()=>{
 let body='Open the admin inbox to review new fleet activity.'
 try{
  const res=await fetch('/api/fleet?view=signal',{credentials:'same-origin',cache:'no-store'})
  if(res.ok)body=(await res.json()).message||body
 }catch{}
 await self.registration.showNotification('Zcash · Fleet admin',{body,icon:'/icons/blue-tile-192.png',tag:'fleet-admin',renotify:true})
})()))
self.addEventListener('notificationclick',e=>{
 e.notification.close()
 e.waitUntil(self.clients.openWindow('/admin#alerts'))
})
