self.addEventListener('install', event => event.waitUntil(self.skipWaiting()))
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))
self.addEventListener('push', event => event.waitUntil((async () => {
    let notification = {
        title: 'Zcash · Interest credited',
        body: 'Your bots credited daily interest.',
        url: '/?sync=1',
        tag: 'interest-credit',
    }

    try {
        if (event.data) notification = { ...notification, ...event.data.json() }
    } catch {}

    await self.registration.showNotification(notification.title, {
        body: notification.body,
        icon: '/icons/zcash-192.png?v=logo-1',
        tag: notification.tag,
        renotify: true,
        data: { url: notification.url },
    })
})()))
self.addEventListener('notificationclick', event => {
    event.notification.close()
    event.waitUntil(self.clients.openWindow(event.notification.data?.url || '/?sync=1'))
})
