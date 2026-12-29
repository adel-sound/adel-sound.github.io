const C='quran-v1';const F=["./", "index.html", "style.css", "app.js", "manifest.json", "icon.png", "data/quran.txt", "data/tafsir.txt", "data/asbab.txt", "data/surahs.txt", "data/juz.txt", "data/rub.txt", "data/tajweed.txt", "data/uthmanic.ttf"];
self.addEventListener('install',e=>{e.waitUntil((async()=>{const c=await caches.open(C);let done=0;
for(const f of F){try{const r=await fetch(f,{cache:'reload'});if(r.ok)await c.put(f,r);}catch(err){}
done++;const cs=await self.clients.matchAll({includeUncontrolled:true});cs.forEach(cl=>cl.postMessage({type:'quran-progress',done:done,total:F.length}));}
await self.skipWaiting();})());});
self.addEventListener('activate',e=>{e.waitUntil((async()=>{const ks=await caches.keys();
await Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)));await self.clients.claim();})());});
self.addEventListener('fetch',e=>{e.respondWith((async()=>{
if(e.request.url.includes('version.json')){try{return await fetch(e.request,{cache:'no-store'});}catch(err){return new Response('{\"version\":1}',{headers:{'Content-Type':'application/json'}});}}
const cached=await caches.match(e.request,{ignoreSearch:true});
const range=e.request.headers.get('range');
if(cached&&range){const m=/bytes=(\d*)-(\d*)/.exec(range);
if(m){const buf=await cached.clone().arrayBuffer();const total=buf.byteLength;
let start=m[1]?parseInt(m[1],10):0;let end=m[2]?parseInt(m[2],10):total-1;
if(start>=total)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+total}});
end=Math.min(end,total-1);const slice=buf.slice(start,end+1);
return new Response(slice,{status:206,headers:{'Content-Type':cached.headers.get('Content-Type')||'application/octet-stream','Content-Range':'bytes '+start+'-'+end+'/'+total,'Content-Length':String(slice.byteLength),'Accept-Ranges':'bytes'}});}}
if(cached)return cached;
try{const r=await fetch(e.request);const c=await caches.open(C);c.put(e.request,r.clone());return r;}
catch(err){return new Response('غير متاح بدون إنترنت بعد — افتحي الرابط مرة واحدة بالإنترنت وانتظري اكتمال الحفظ',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});}
})());});
