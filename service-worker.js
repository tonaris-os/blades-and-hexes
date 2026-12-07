const version=/* BUILD_VERSION */ '';
const firstLoad=/* SHELL_FILES */ [];
const prefix='blades-and-hexes-';
const cacheName=prefix+version;
const assetRoot='/assets/'+version+'/';

self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(cacheName);
    await cache.addAll(firstLoad.map(path=>new Request(path,{cache:'reload'})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(key=>key.startsWith(prefix)&&key!==cacheName)
      .map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});

async function navigation(request){
  try{return await fetch(request);}
  catch{
    const cache=await caches.open(cacheName);
    return await cache.match('/')??Response.error();
  }
}

async function cachedAsset(request,event){
  const cache=await caches.open(cacheName);
  const stored=await cache.match(request);
  if(stored)return stored;
  const response=await fetch(request);
  if(response.ok)event.waitUntil(cache.put(request,response.clone()).catch(()=>{}));
  return response;
}

self.addEventListener('fetch',event=>{
  const {request}=event;
  const url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==self.location.origin||request.headers.has('Range'))return;
  if(request.mode==='navigate')event.respondWith(navigation(request));
  else if(url.pathname.startsWith(assetRoot)||firstLoad.includes(url.pathname))
    event.respondWith(cachedAsset(request,event));
});
