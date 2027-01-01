const C='hanin-memos-v15';const F=["./", "index.html", "data.js", "manifest.json", "icon.png", "version.json", "audio/arabic-1.mp3", "audio/arabic-2.mp3", "audio/arabic-3.mp3", "audio/arabic-4.mp3", "audio/english-1.mp3", "audio/english-2.mp3", "audio/english-3.mp3", "audio/english-4.mp3", "audio/history-1.mp3", "audio/history-2.mp3", "audio/history-3.mp3", "audio/history-4.mp3", "audio/math-1.mp3", "audio/math-2.mp3", "audio/math-3.mp3", "audio/math-4.mp3", "audio/philosophy-1.mp3", "audio/philosophy-2.mp3", "audio/philosophy-3.mp3", "audio/philosophy-4.mp3", "audio/science-1.mp3", "audio/science-2.mp3", "audio/science-3.mp3", "audio/science-4.mp3"];
self.addEventListener('install',e=>{e.waitUntil((async()=>{const c=await caches.open(C);let done=0;
for(const f of F){try{const r=await fetch(f,{cache:'reload'});if(r.ok)await c.put(f,r);}catch(err){}
done++;const cs=await self.clients.matchAll({includeUncontrolled:true});cs.forEach(cl=>cl.postMessage({type:'hanin-memos-progress',done:done,total:F.length}));}
await self.skipWaiting();})());});
self.addEventListener('activate',e=>{e.waitUntil((async()=>{const ks=await caches.keys();
await Promise.all(ks.filter(k=>k.startsWith('hanin-memos-')&&k!==C).map(k=>caches.delete(k)));await self.clients.claim();})());});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;try{if(new URL(e.request.url).origin!==self.location.origin)return;}catch(err){return}e.respondWith((async()=>{
if(e.request.url.includes('version.json')){try{return await fetch(e.request,{cache:'no-store'});}catch(err){return new Response('{"version":2}',{headers:{'Content-Type':'application/json'}});}}
const cached=await caches.match(e.request,{ignoreSearch:true});
const range=e.request.headers.get('range');
if(cached&&range){const m=/bytes=(\d*)-(\d*)/.exec(range);
if(m){const buf=await cached.clone().arrayBuffer();const total=buf.byteLength;
let start=m[1]?parseInt(m[1],10):0;let end=m[2]?parseInt(m[2],10):total-1;
if(start>=total)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+total}});
end=Math.min(end,total-1);const slice=buf.slice(start,end+1);
return new Response(slice,{status:206,headers:{'Content-Type':cached.headers.get('Content-Type')||'audio/mpeg','Content-Range':'bytes '+start+'-'+end+'/'+total,'Content-Length':String(slice.byteLength),'Accept-Ranges':'bytes'}});}}
if(cached)return cached;
try{const r=await fetch(e.request);const c=await caches.open(C);c.put(e.request,r.clone());return r;}
catch(err){return new Response('غير متاح بدون إنترنت بعد — افتحي الرابط مرة واحدة بالإنترنت وانتظري اكتمل الحفظ',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});}
})());});
