self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('push',event=>event.waitUntil((async()=>{
 let notification={title:'Zcash · Fleet admin',body:'Open the admin inbox to review new fleet activity.',url:'/admin#alerts',tag:'fleet-admin'}
 try{if(event.data)notification={...notification,...event.data.json()}}catch{}
 await self.registration.showNotification(notification.title,{body:notification.body,icon:'/icons/zcash-192.png?v=logo-1',tag:notification.tag,renotify:true,data:{url:notification.url}})
})()))
self.addEventListener('notificationclick',e=>{
 e.notification.close()
 e.waitUntil(self.clients.openWindow(e.notification.data?.url||'/admin#alerts'))
})
