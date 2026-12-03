self.addEventListener('install',event=>{event.waitUntil(caches.open('suvarn-offline-v1').then(cache=>cache.add('/offline.html')))})
self.addEventListener('fetch',event=>{if(event.request.method==='GET' && event.request.mode==='navigate'){event.respondWith(fetch(event.request).catch(()=>caches.match('/offline.html')))}})
