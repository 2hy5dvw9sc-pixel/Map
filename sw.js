// Newest version when online, saved copy when there is no signal.
const C='road-watch',VOX=/\/voice\/.*\.bin/,BIG=/elevation-tiles-prod|jsdelivr|huggingface|hf\.co|googleapis\.com\/mediapipe/;
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(['./','routes.js','manifest.json','icon.png','ready.jpg','ready-wide.jpg','c/index.json'])).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||/version\.json|eox\.at|postcodes\.io|open-meteo\.com|environment\.data\.gov\.uk/.test(e.request.url))return;e.respondWith((async()=>{const c=await caches.open(C);
 if(BIG.test(e.request.url)){const h=await c.match(e.request);if(h)return h;const r=await fetch(e.request);if(r.ok)c.put(e.request,r.clone());return r}
 /* a recorded voice never changes under the same address. Older copies of it are cleared */
 if(VOX.test(e.request.url)){const h=await c.match(e.request);if(h)return h;try{const r=await fetch(e.request);if(r.ok){for(const k of await c.keys())if(k.url.split('?')[0]===e.request.url.split('?')[0])await c.delete(k);c.put(e.request,r.clone())}return r}catch(x){return(await c.match(e.request,{ignoreSearch:true}))||Response.error()}}
 try{const s=new AbortController,t=setTimeout(()=>s.abort(),4000),own=new URL(e.request.url).origin===location.origin&&!/\/[ct]\//.test(e.request.url),r=await fetch(e.request,{signal:s.signal,...(own?{cache:'no-cache'}:{})});clearTimeout(t);if(r.ok)c.put(e.request,r.clone());return r}
 catch(x){return(await c.match(e.request,{ignoreSearch:true}))||(e.request.mode==='navigate'&&await c.match('./'))||Response.error()}})())});
