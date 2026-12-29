'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const INTERVALS=[5,10,15,20,30,60,120,180,360,720,1440];
const TYPES=[{id:'hadith',name:'حديث'},{id:'ayah',name:'آية'},{id:'hikma',name:'حكمة'},{id:'qawl',name:'قول مأثور'}];
let LIB={hadith:[],ayah:[],hikma:[],qawl:[]};
let cfg=JSON.parse(localStorage.getItem('r_cfg')||'null')||{
  msgType:'hadith',msgOn:false,msgMode:'interval',msgInterval:30,msgTime:'07:00',msgIdx:0,msgNext:0,
  seqOn:false,seqMode:'interval',seqInterval:60,seqTime:'08:00',seqIdx:0,seqNext:0,
  volume:60,scattered:[]
};
let seqFiles=[]; // {id,name}
function saveCfg(){localStorage.setItem('r_cfg',JSON.stringify(cfg));}
// ---- IndexedDB لملفات الصوت التي تختارها بنفسك ----
function idb(){return new Promise((res,rej)=>{
  const r=indexedDB.open('fadhkuruni',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('files',{keyPath:'id'});
  r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);
});}
async function idbPut(rec){const db=await idb();return new Promise((res,rej)=>{
  const tx=db.transaction('files','readwrite');tx.objectStore('files').put(rec);
  tx.oncomplete=res;tx.onerror=()=>rej(tx.error);});}
async function idbGet(id){const db=await idb();return new Promise((res,rej)=>{
  const rq=db.transaction('files').objectStore('files').get(id);
  rq.onsuccess=()=>res(rq.result);rq.onerror=()=>rej(rq.error);});}
async function idbDel(id){const db=await idb();return new Promise((res,rej)=>{
  const tx=db.transaction('files','readwrite');tx.objectStore('files').delete(id);
  tx.oncomplete=res;tx.onerror=()=>rej(tx.error);});}
async function idbAll(){const db=await idb();return new Promise((res,rej)=>{
  const rq=db.transaction('files').objectStore('files').getAll();
  rq.onsuccess=()=>res(rq.result||[]);rq.onerror=()=>rej(rq.error);});}
// ---- التوقيت ----
function nextFixed(hhmm,from){
  const[h,m]=hhmm.split(':').map(Number);
  const d=new Date(from);d.setHours(h,m,0,0);
  if(d.getTime()<=from)d.setDate(d.getDate()+1);
  return d.getTime();
}
function arm(kind){
  const now=Date.now();
  if(kind==='msg')cfg.msgNext=cfg.msgMode==='fixed'?nextFixed(cfg.msgTime,now):now+cfg.msgInterval*60000;
  if(kind==='seq')cfg.seqNext=cfg.seqMode==='fixed'?nextFixed(cfg.seqTime,now):now+cfg.seqInterval*60000;
  saveCfg();
}
function fmtNext(t){
  if(!t)return'';
  const d=new Date(t),mins=Math.max(0,Math.round((t-Date.now())/60000));
  const hh=d.getHours(),mm=String(d.getMinutes()).padStart(2,'0');
  const h12=hh%12||12,amp=hh<12?'صباحاً':'مساءً';
  return '⏰ التالي: الساعة '+h12+':'+mm+' '+amp+' (بعد '+mins+' دقيقة)';
}
function toast(msg){const t=$('toast');t.textContent=msg;t.hidden=false;setTimeout(()=>t.hidden=true,2800);}
// ---- طابور تشغيل واحد: لا تداخل أبداً ----
const queue=[];let playing=false;
function enqueue(job){queue.push(job);pump();}
async function pump(){
  if(playing||!queue.length)return;
  playing=true;
  const job=queue.shift();
  try{await job();}catch(e){}
  playing=false;pump();
}
function showText(item){
  return new Promise(res=>{
    $('alertText').textContent=item[0];
    $('alertSrc').textContent=item[1]||'';
    $('alert').hidden=false;
    const d=$('ding');d.volume=Math.max(0.05,cfg.volume/100);
    d.currentTime=0;d.play().catch(()=>{});
    if(window.Notification&&Notification.permission==='granted'){
      try{new Notification('فاذكروني',{body:item[0]});}catch(e){}
    }
    setTimeout(()=>{$('alert').hidden=true;res();},3000);
  });
}
function playAudioFile(id){
  return new Promise(async res=>{
    const rec=await idbGet(id).catch(()=>null);
    if(!rec||!rec.blob){res();return;}
    const url=URL.createObjectURL(rec.blob);
    const p=$('player');
    p.src=url;p.volume=Math.pow(cfg.volume/100,2);
    const done=()=>{p.onended=null;p.onerror=null;URL.revokeObjectURL(url);res();};
    p.onended=done;p.onerror=done;
    p.play().catch(done);
  });
}
function fireMsg(){
  const list=LIB[cfg.msgType]||[];
  if(!list.length)return;
  const item=list[cfg.msgIdx%list.length];
  cfg.msgIdx=(cfg.msgIdx+1)%list.length;saveCfg();
  enqueue(()=>showText(item));
}
function fireSeq(){
  if(!seqFiles.length)return;
  const f=seqFiles[cfg.seqIdx%seqFiles.length];
  cfg.seqIdx=(cfg.seqIdx+1)%seqFiles.length;saveCfg();
  enqueue(()=>playAudioFile(f.id));
}
setInterval(()=>{
  const now=Date.now();let changed=false;
  if(cfg.msgOn&&cfg.msgNext&&now>=cfg.msgNext){fireMsg();arm('msg');changed=true;}
  if(cfg.seqOn&&cfg.seqNext&&now>=cfg.seqNext&&seqFiles.length){fireSeq();arm('seq');changed=true;}
  cfg.scattered.forEach(sc=>{
    if(sc.on&&sc.next&&now>=sc.next){
      enqueue(()=>playAudioFile(sc.fileId));
      sc.next=sc.mode==='fixed'?nextFixed(sc.time,now):now+sc.interval*60000;
      changed=true;
    }
  });
  if(changed){saveCfg();renderNext();}
},1000);
function renderNext(){
  const m=$('msgNext'),s=$('seqNext');
  if(m)m.textContent=cfg.msgOn?fmtNext(cfg.msgNext):'';
  if(s)s.textContent=cfg.seqOn?fmtNext(cfg.seqNext):'';
  cfg.scattered.forEach(sc=>{const el=$('next-'+sc.id);if(el)el.textContent=sc.on?fmtNext(sc.next):'';});
}
setInterval(renderNext,30000);
// ---- الواجهة ----
function intervalOptions(sel){
  return INTERVALS.map(v=>'<option value="'+v+'"'+(v===sel?' selected':'')+'>'
    +(v<60?'كل '+v+' دقيقة':v===60?'كل ساعة':v<1440?'كل '+(v/60)+' ساعات':'كل يوم')+'</option>').join('');
}
function timingHtml(kind,mode,interval,time){
  return '<label>التوقيت</label><select onchange="setMode(\''+kind+'\',this.value)">'
    +'<option value="interval"'+(mode==='interval'?' selected':'')+'>متكرر كل مدة</option>'
    +'<option value="fixed"'+(mode==='fixed'?' selected':'')+'>وقت محدد كل يوم</option></select>'
    +(mode==='interval'
      ?'<select onchange="setIntervalCfg(\''+kind+'\',this.value)">'+intervalOptions(interval)+'</select>'
      :'<input type="time" value="'+time+'" onchange="setTimeCfg(\''+kind+'\',this.value)">');
}
function render(){
  const boxes=TYPES.map(t=>{
    const on=cfg.msgType===t.id;
    return '<div class="box '+t.id+(on?' on':'')+'"><h3>'+t.name+(on?' ✓ مختارة':'')+'</h3>'
      +'<button class="'+(on?'green':'grey')+'" onclick="chooseType(\''+t.id+'\')">'+(on?'مفعّلة الآن':'اختاريها')+'</button></div>';
  }).join('');
  const seqList=seqFiles.length?seqFiles.map((f,i)=>
    '<div class="file"><span class="nm">'+(i+1)+'. '+esc(f.name)+'</span>'
    +'<button class="green" onclick="testFile(\''+f.id+'\')">▶ سماع</button>'
    +'<button class="red" onclick="delSeq(\''+f.id+'\')">حذف</button></div>').join('')
    :'<p class="small">لا ملفات بعد. اضغطي «إضافة رسائل صوتية» واختاري ملفاتك بنفسك، بلا حدود.</p>';
  const scat=cfg.scattered.map(sc=>
    '<div class="card" style="box-shadow:none;border:2px solid #e1bee7"><h2 style="color:#6a4c93">🎵 '+esc(sc.name)+'</h2>'
    +timingHtml('sc:'+sc.id,sc.mode,sc.interval,sc.time)
    +'<div class="row"><button class="'+(sc.on?'red':'green')+'" onclick="toggleScat(\''+sc.id+'\')">'+(sc.on?'⏸ إيقاف':'▶ تفعيل')+'</button>'
    +'<button class="gold" onclick="testFile(\''+sc.fileId+'\')">▶ اختبار الآن</button>'
    +'<button class="red" onclick="delScat(\''+sc.id+'\')">حذف</button></div>'
    +'<div class="next" id="next-'+sc.id+'"></div></div>').join('');
  $('main').innerHTML=
    '<div class="card"><h2>💬 تذكير الرسائل — اختاري واحدة فقط</h2><div class="boxes">'+boxes+'</div>'
    +timingHtml('msg',cfg.msgMode,cfg.msgInterval,cfg.msgTime)
    +'<div class="row"><button class="'+(cfg.msgOn?'red':'green')+'" onclick="toggleMsg()">'+(cfg.msgOn?'⏸ إيقاف التذكير':'▶ تفعيل التذكير')+'</button>'
    +'<button class="gold" onclick="fireMsg()">▶ اختبار الرسالة الآن</button></div>'
    +'<div class="next" id="msgNext"></div>'
    +'<p class="small">الرسالة المكتوبة تظهر ٣ ثوانٍ مع رنة ثم تختفي.</p></div>'

    +'<div class="card"><h2>🔊 صوت التذكيرات الصوتية: '+cfg.volume+'٪</h2>'
    +'<input type="range" min="0" max="100" value="'+cfg.volume+'" onchange="setVolume(this.value)">'
    +'<div class="row"><button class="gold" onclick="testVolume()">▶ سماع الصوت بهذا الضبط</button></div></div>'

    +'<div class="card"><h2>🎙️ رسائل صوتية بلا حدود — بالترتيب</h2>'+seqList
    +'<div class="row"><button class="orange" onclick="document.getElementById(\'seqPick\').click()">➕ إضافة رسائل صوتية</button></div>'
    +'<input type="file" id="seqPick" accept="audio/*" multiple hidden onchange="addSeq(this)">'
    +timingHtml('seq',cfg.seqMode,cfg.seqInterval,cfg.seqTime)
    +'<div class="row"><button class="'+(cfg.seqOn?'red':'green')+'" onclick="toggleSeq()">'+(cfg.seqOn?'⏸ إيقاف':'▶ تفعيل')+'</button>'
    +'<button class="gold" onclick="fireSeq()">▶ اختبار الآن</button></div>'
    +'<div class="next" id="seqNext"></div>'
    +'<p class="small">الرسالة الصوتية تخرج وحدها: لا رنة قبلها ولا إشعار معها، وتنتهي بانتهائها.</p></div>'

    +'<div class="card"><h2>🎵 إضافة رسائل صوتية متفرقة — كل واحدة بتوقيتها</h2>'+scat
    +'<div class="row"><button class="purple" onclick="document.getElementById(\'scatPick\').click()">➕ إضافة رسالة صوتية متفرقة</button></div>'
    +'<input type="file" id="scatPick" accept="audio/*" multiple hidden onchange="addScat(this)"></div>'

    +'<div class="card"><h2>ℹ️ ملحوظة مهمة على تابلت الوزارة</h2>'
    +'<p class="small">تابلت الوزارة يمنع تثبيت التطبيقات، لذلك «فاذكروني» هنا تعمل من المتصفح بعد إضافتها للشاشة الرئيسية، وبدون إنترنت بعد اكتمال الحفظ. التذكيرات تعمل في وقتها ما دامت «فاذكروني» مفتوحة على الشاشة؛ فإذا أُغلقت تماماً لا يستطيع المتصفح إيقاظها كالتطبيق الأصلي. اتركيها مفتوحة وقت التذكير.</p>'
    +'<div class="row"><button class="grey" onclick="askNotify()">🔔 السماح بإشعار الرسالة المكتوبة</button></div></div>';
  renderNext();
}
function chooseType(id){cfg.msgType=id;cfg.msgIdx=0;saveCfg();render();}
function setMode(kind,v){
  if(kind==='msg'){cfg.msgMode=v;if(cfg.msgOn)arm('msg');}
  else if(kind==='seq'){cfg.seqMode=v;if(cfg.seqOn)arm('seq');}
  else{const sc=cfg.scattered.find(x=>'sc:'+x.id===kind);if(sc){sc.mode=v;if(sc.on)sc.next=sc.mode==='fixed'?nextFixed(sc.time,Date.now()):Date.now()+sc.interval*60000;}}
  saveCfg();render();
}
function setIntervalCfg(kind,v){
  v=+v;
  if(kind==='msg'){cfg.msgInterval=v;if(cfg.msgOn)arm('msg');}
  else if(kind==='seq'){cfg.seqInterval=v;if(cfg.seqOn)arm('seq');}
  else{const sc=cfg.scattered.find(x=>'sc:'+x.id===kind);if(sc){sc.interval=v;if(sc.on)sc.next=Date.now()+v*60000;}}
  saveCfg();render();
}
function setTimeCfg(kind,v){
  if(kind==='msg'){cfg.msgTime=v;if(cfg.msgOn)arm('msg');}
  else if(kind==='seq'){cfg.seqTime=v;if(cfg.seqOn)arm('seq');}
  else{const sc=cfg.scattered.find(x=>'sc:'+x.id===kind);if(sc){sc.time=v;if(sc.on)sc.next=nextFixed(v,Date.now());}}
  saveCfg();render();
}
function toggleMsg(){cfg.msgOn=!cfg.msgOn;if(cfg.msgOn)arm('msg');saveCfg();render();}
function toggleSeq(){
  if(!cfg.seqOn&&!seqFiles.length){toast('أضيفي ملفاً صوتياً أولاً');return;}
  cfg.seqOn=!cfg.seqOn;if(cfg.seqOn)arm('seq');saveCfg();render();
}
function toggleScat(id){
  const sc=cfg.scattered.find(x=>x.id===id);if(!sc)return;
  sc.on=!sc.on;
  if(sc.on)sc.next=sc.mode==='fixed'?nextFixed(sc.time,Date.now()):Date.now()+sc.interval*60000;
  saveCfg();render();
}
function setVolume(v){cfg.volume=+v;saveCfg();render();testVolume();}
function testVolume(){
  const d=$('ding');d.volume=Math.pow(cfg.volume/100,2);d.currentTime=0;d.play().catch(()=>{});
}
function testFile(id){enqueue(()=>playAudioFile(id));}
async function addSeq(input){
  for(const f of input.files){
    const id='f'+Date.now()+'-'+Math.random().toString(36).slice(2,8);
    await idbPut({id,name:f.name,blob:f,kind:'seq'});
    seqFiles.push({id,name:f.name});
  }
  input.value='';render();toast('أُضيفت ملفاتك ✅');
}
async function delSeq(id){
  await idbDel(id);seqFiles=seqFiles.filter(f=>f.id!==id);render();
}
async function addScat(input){
  for(const f of input.files){
    const fileId='f'+Date.now()+'-'+Math.random().toString(36).slice(2,8);
    await idbPut({id:fileId,name:f.name,blob:f,kind:'scat'});
    cfg.scattered.push({id:'s'+Date.now()+'-'+Math.random().toString(36).slice(2,6),
      fileId,name:f.name,on:false,mode:'interval',interval:60,time:'09:00',next:0});
  }
  input.value='';saveCfg();render();toast('أُضيفت الرسالة المتفرقة ✅');
}
async function delScat(id){
  const sc=cfg.scattered.find(x=>x.id===id);
  if(sc)await idbDel(sc.fileId);
  cfg.scattered=cfg.scattered.filter(x=>x.id!==id);saveCfg();render();
}
function askNotify(){
  if(!window.Notification){toast('الإشعارات غير متاحة في هذا المتصفح');return;}
  Notification.requestPermission().then(p=>toast(p==='granted'?'سُمح بالإشعار ✅':'لم يُسمح بالإشعار'));
}
// الحفظ بدون إنترنت + التحديث
let swReg=null;
if('serviceWorker' in navigator){
  navigator.serviceWorker.register('sw.js').then(r=>{swReg=r;}).catch(()=>{});
  navigator.serviceWorker.addEventListener('message',e=>{
    if(e.data&&e.data.type==='reminder-progress'){
      $('off').textContent=e.data.done>=e.data.total
        ?'✅ اكتمل الحفظ على التابلت — «فاذكروني» تعمل الآن بدون إنترنت'
        :'جارٍ حفظ «فاذكروني» على التابلت… '+e.data.done+' من '+e.data.total;
    }
  });
  if(navigator.serviceWorker.controller)$('off').textContent='✅ «فاذكروني» محفوظة على التابلت وتعمل بدون إنترنت';
}
async function checkUpdate(manual){
  try{
    const r=await fetch('version.json?t='+Date.now(),{cache:'no-store'});
    const v=await r.json();
    const known=parseInt(localStorage.getItem('r_version')||'1',10);
    if(v.version>known){
      localStorage.setItem('r_version',String(v.version));
      toast('🔄 يوجد تحديث جديد، جارٍ تنزيله…');
      if(swReg)await swReg.update();
      const ks=await caches.keys();
      await Promise.all(ks.map(k=>caches.delete(k)));
      setTimeout(()=>location.reload(),600);
    }else if(manual)toast('✅ «فاذكروني» محدّثة لآخر نسخة');
  }catch(e){if(manual)toast('لا إنترنت الآن — التحديث يحتاج اتصالاً مرة واحدة');}
}
(async()=>{
  try{
    const r=await fetch('library.json');LIB=await r.json();
    const all=await idbAll().catch(()=>[]);
    seqFiles=all.filter(x=>x.kind==='seq').map(x=>({id:x.id,name:x.name}));
  }catch(e){}
  // إعادة ضبط المواعيد الفائتة حتى لا تنطلق دفعة واحدة عند الفتح
  const now=Date.now();
  if(cfg.msgOn&&(!cfg.msgNext||cfg.msgNext<now-120000))arm('msg');
  if(cfg.seqOn&&(!cfg.seqNext||cfg.seqNext<now-120000))arm('seq');
  cfg.scattered.forEach(sc=>{if(sc.on&&(!sc.next||sc.next<now-120000))sc.next=sc.mode==='fixed'?nextFixed(sc.time,now):now+sc.interval*60000;});
  saveCfg();render();checkUpdate(false);
})();
