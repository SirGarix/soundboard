const V='soundboard-builtin-v1',LOGO='https://pub-3d4ce6089b0d434591154a2f1344b9fb.r2.dev/icon.webp';
const F=['./','index.html','manifest.json','css/style.css','js/app.js','js/audio-engine.js','js/storage.js','js/stage-fx.js','js/bundled.js','icons/icon-192.png','icons/icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil((async()=>{const c=await caches.open(V);await c.addAll(F);
 await Promise.all(['icons/logo.webp','icons/logo.png'].map(u=>c.add(u).catch(()=>0)));
 const q=new Request(LOGO,{mode:'no-cors'});await fetch(q).then(r=>c.put(q,r)).catch(()=>0);self.skipWaiting()})())});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||e.request.url.includes('/audio/'))return;
 e.respondWith(fetch(e.request).then(r=>{if(r.ok||r.type==='opaque'){const c=r.clone();caches.open(V).then(x=>x.put(e.request,c))}return r})
 .catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('index.html'))))});
