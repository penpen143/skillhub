const CACHE='skillhub-v2';
const ASSETS=['./','./index.html','./manifest.json'];

self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)).then(()=>self.skipWaiting()));
});

self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(
    keys.filter(key=>key.startsWith('skillhub-')&&key!==CACHE).map(key=>caches.delete(key))
  )).then(()=>self.clients.claim()));
});

self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||new URL(request.url).origin!==self.location.origin)return;
  event.respondWith(fetch(request).then(response=>{
    if(!response||!response.ok)return response;
    return caches.open(CACHE).then(cache=>cache.put(request,response.clone())).then(()=>response);
  }).catch(()=>caches.match(request).then(cached=>{
    if(cached)return cached;
    return request.mode==='navigate'?caches.match('./index.html'):Response.error();
  })));
});
