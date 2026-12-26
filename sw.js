// Newest version when online, saved copy when there is no signal.
const C='road-watch',BIG=/jsdelivr|huggingface|hf\.co|googleapis\.com\/mediapipe/;
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(['./','routes.js','manifest.json','icon.png','c/index.json'])).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||/eox\.at|postcodes\.io|open-meteo\.com/.test(e.request.url))return;e.respondWith((async()=>{const c=await caches.open(C);
 if(BIG.test(e.request.url)){const h=await c.match(e.request);if(h)return h;const r=await fetch(e.request);if(r.ok)c.put(e.request,r.clone());return r}
 try{const s=new AbortController,t=setTimeout(()=>s.abort(),4000),r=await fetch(e.request,{signal:s.signal});clearTimeout(t);if(r.ok)c.put(e.request,r.clone());return r}
 catch(x){return(await c.match(e.request,{ignoreSearch:true}))||(e.request.mode==='navigate'&&await c.match('./'))||Response.error()}})())});
