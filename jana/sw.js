const C='jana-v2';const F=['./', 'index.html', 'manifest.json', 'icon.png', 'audio/u1.mp3', 'audio/u2.mp3', 'audio/u3.mp3', 'audio/u4.mp3', 'pages/p00.jpg', 'pages/p01.jpg', 'pages/p02.jpg', 'pages/p03.jpg', 'pages/p04.jpg', 'pages/p05.jpg', 'pages/p06.jpg', 'pages/p07.jpg', 'pages/p08.jpg', 'pages/p09.jpg', 'pages/p10.jpg', 'pages/p11.jpg', 'pages/p12.jpg', 'pages/p13.jpg', 'pages/p14.jpg', 'pages/p15.jpg', 'pages/p16.jpg', 'pages/p17.jpg', 'pages/p18.jpg', 'pages/p19.jpg', 'pages/p20.jpg', 'pages/p21.jpg', 'pages/p22.jpg', 'pages/p23.jpg', 'pages/p24.jpg', 'pages/p25.jpg', 'pages/p26.jpg', 'pages/p27.jpg', 'pages/p28.jpg', 'pages/p29.jpg', 'pages/p30.jpg', 'pages/p31.jpg', 'pages/p32.jpg', 'pages/p33.jpg', 'pages/p34.jpg', 'pages/p35.jpg', 'pages/p36.jpg', 'pages/p37.jpg', 'pages/p38.jpg', 'pages/p39.jpg', 'pages/p40.jpg', 'pages/p41.jpg', 'pages/p42.jpg', 'pages/p43.jpg', 'pages/p44.jpg', 'pages/p45.jpg', 'pages/p46.jpg', 'pages/p47.jpg', 'pages/p48.jpg', 'pages/p49.jpg', 'pages/p50.jpg', 'pages/p51.jpg', 'pages/p52.jpg', 'pages/p53.jpg', 'pages/p54.jpg', 'pages/p55.jpg', 'pages/p56.jpg', 'pages/p57.jpg', 'pages/p58.jpg', 'pages/p59.jpg', 'pages/p60.jpg', 'pages/p61.jpg', 'pages/p62.jpg', 'pages/p63.jpg', 'pages/p64.jpg', 'pages/p65.jpg'];
self.addEventListener('install',e=>{e.waitUntil((async()=>{const c=await caches.open(C);let done=0;
for(const f of F){try{const r=await fetch(f,{cache:'reload'});if(r.ok)await c.put(f,r);}catch(err){}
done++;const cs=await self.clients.matchAll({includeUncontrolled:true});cs.forEach(cl=>cl.postMessage({type:'jana-progress',done:done,total:F.length}));}
await self.skipWaiting();})());});
self.addEventListener('activate',e=>{e.waitUntil((async()=>{const ks=await caches.keys();
await Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)));await self.clients.claim();})());});
self.addEventListener('fetch',e=>{e.respondWith((async()=>{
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
catch(err){return new Response('غير متاح بدون إنترنت بعد — افتحي الرابط مرة واحدة بالإنترنت وانتظري اكتمال الحفظ',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});}
})());});
