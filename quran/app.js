'use strict';
const $=id=>document.getElementById(id);
const AR='٠١٢٣٤٥٦٧٨٩';
const arNum=n=>String(n).replace(/\d/g,d=>AR[d]);
const esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let SURAHS=[],AY={},TAFSIR={},ASBAB={},TAJ={},PAGE={},JUZSTART=[],RUBSTART=[];
let curPage=parseInt(localStorage.getItem('q_page')||'1',10);
let tajweedMode=localStorage.getItem('q_taj')==='1';
let view='home';
const SAJDA=new Set(['7:206','13:15','16:50','17:109','19:58','22:18','22:77','25:60','27:26','32:15','38:24','41:38','53:62','84:21','96:19']);
const BASMALA='بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';
function splitN(line,n){const p=[];let rest=line;for(let i=0;i<n-1;i++){const k=rest.indexOf('|');if(k<0)break;p.push(rest.slice(0,k));rest=rest.slice(k+1);}p.push(rest);return p;}
async function loadTxt(name){const r=await fetch('data/'+name);if(!r.ok)throw new Error(name);return await r.text();}
async function loadAll(){
  const [su,qu,ta,tf,as,jz,rb]=await Promise.all(['surahs.txt','quran.txt','tajweed.txt','tafsir.txt','asbab.txt','juz.txt','rub.txt'].map(loadTxt));
  SURAHS=su.trim().split('\n').map(l=>{const p=splitN(l,4);return{n:+p[0],name:p[1],count:+p[2]};});
  qu.trim().split('\n').forEach(l=>{const p=splitN(l,3);AY[p[0]+':'+p[1]]=p[2].replace(/\u06DF/g,'');});
  ta.trim().split('\n').forEach(l=>{const p=splitN(l,5);const k=p[0]+':'+p[1];TAJ[k]=p[4];(PAGE[+p[2]]=PAGE[+p[2]]||[]).push({s:+p[0],a:+p[1],juz:+p[3]});});
  tf.trim().split('\n').forEach(l=>{const p=splitN(l,3);TAFSIR[p[0]+':'+p[1]]=p[2];});
  as.trim().split('\n').forEach(l=>{const p=splitN(l,3);const k=p[0]+':'+p[1];
    ASBAB[k]=ASBAB[k]?ASBAB[k]+' ۞ '+p[2]:p[2];});
  JUZSTART=jz.trim().split('\n').map(l=>{const p=l.split('|');return{juz:+p[0],s:+p[1],a:+p[2]};});
  RUBSTART=rb.trim().split('\n').map(l=>{const p=l.split('|');return{rub:+p[0],s:+p[1],a:+p[2]};});
}
function surahName(s){const x=SURAHS[s-1];return x?x.name.replace(/^سُورَةُ\s*/,''):'';}
function ayahText(s,a){
  let t=AY[s+':'+a]||'';
  if(a===1&&s!==1&&s!==9)t=t.replace(/^ب\u0651?\u0650س\u0652م\u0650\s+ٱل\u0644[\u064E\u0651]*ه\u0650\s+ٱلر[\u064E\u0651]*ح\u0652م\u064E\u0670ن\u0650\s+ٱلر[\u064E\u0651]*ح\u0650ي\u0652?م\u0650\s*/,'');
  return t;
}
function isDiac(c){const k=c.charCodeAt(0);return (k>=0x64B&&k<=0x65F)||k===0x670||(k>=0x6D6&&k<=0x6ED);}
function allahRanges(s){
  const pos=[],base=[];
  for(let k=0;k<s.length;k++){const c=s[k];if(isDiac(c)||c==='\u0640')continue;pos.push(k);base.push(c);}
  const out=[];
  for(let k=0;k+2<base.length;k++){
    let st=-1,en=-1;
    if((base[k]==='\u0671'||base[k]==='\u0627')&&base[k+1]==='\u0644'&&base[k+2]==='\u0644'&&base[k+3]==='\u0647'){
      st=pos[k];en=pos[k+3];
      if(base[k+4]==='\u0645')en=pos[k+4];
      else if(base[k+4]==='\u0648'||base[k+4]==='\u0628'){
        let after=en+1;while(after<s.length&&isDiac(s[after]))after++;
        if(pos[k+4]===after)continue;
      }
    }else if(base[k]==='\u0644'&&base[k+1]==='\u0644'&&base[k+2]==='\u0647'
      &&!(base[k-1]==='\u0671'||base[k-1]==='\u0627'||base[k-1]==='\u0644')){
      st=pos[k];en=pos[k+2];
      if(base[k+3]==='\u0648'||base[k+3]==='\u0628'){
        let after=en+1;while(after<s.length&&isDiac(s[after]))after++;
        if(pos[k+3]===after)continue;
      }
    }
    if(st>=0){let e=en+1;while(e<s.length&&isDiac(s[e]))e++;out.push([st,e]);}
  }
  return out;
}
function colorAllahHtml(s){
  const rs=allahRanges(s);if(!rs.length)return esc(s);
  let out='',last=0;
  rs.forEach(r=>{out+=esc(s.slice(last,r[0]))+'<span class="allah">'+esc(s.slice(r[0],r[1]))+'</span>';last=r[1];});
  return out+esc(s.slice(last));
}
const TAJCOL={h:'#9e9e9e',l:'#9e9e9e',s:'#9e9e9e',d:'#a1a1a1',b:'#a1a1a1',n:'#537fff',p:'#4050ff',o:'#2144c1',m:'#000ebc',q:'#dd0008',c:'#d500b7',f:'#9400a8',w:'#58b800',i:'#26bffd',a:'#169777',u:'#0e7c3a',g:'#ff7e1e'};
function diacColor(c){
  const m={'\u064E':'#e65100','\u064B':'#e65100','\u064F':'#7b1fa2','\u064C':'#7b1fa2','\u0650':'#00838f','\u064D':'#00838f','\u0651':'#c2185b','\u0652':'#546e7a','\u0653':'#d32f2f','\u0654':'#6a1b9a','\u0655':'#6a1b9a','\u0670':'#2e7d32','\u06E5':'#2e7d32','\u06E6':'#2e7d32'};
  if(m[c])return m[c];
  const k=c.charCodeAt(0);
  if(k>=0x6D6&&k<=0x6ED&&k!==0x6DF&&k!==0x6E9&&k!==0x6DE)return '#b8860b';
  return null;
}
function tajEquiv(a,b){
  if(a===b)return true;
  const pairs=[['\u0670','\u0672'],['\u064B','\u064E'],['\u064C','\u064F'],['\u064D','\u0650'],['\u0649','\u066E'],[' ','\u200C'],['\u06E0','\u06EC'],['\u0623','\u0654'],['\u0626','\u0655'],['\u0624','\u0655']];
  return pairs.some(p=>(a===p[0]&&b===p[1])||(a===p[1]&&b===p[0]));
}
function tajSkip(c){if(c==='\u0640'||c==='\u200C'||c==='\u06DE'||c==='\u06DF'||c===' ')return 1;return isDiac(c)?2:3;}
// مصحف التجويد: نفس نص المصحف العادي حرفاً بحرف، وألوان الأحكام منقولة عليه بالمطابقة
function tajweedHtml(basic,markup){
  if(!markup)return colorAllahHtml(basic);
  markup=markup.replace(/\\u200c/gi,'\u200C');
  let plain='',plainCol=[],idx=0;
  while(idx<markup.length){
    const c=markup[idx];
    if(c==='['&&idx+2<markup.length){
      const open=markup.indexOf('[',idx+1),close=markup.indexOf(']',idx+1);
      if(open>0&&close>open){
        const col=TAJCOL[markup[idx+1]]||null;
        for(let k=open+1;k<close;k++){const ch=markup[k];if(ch==='\u06DF'||ch==='\u06DE')continue;plain+=ch;plainCol.push(col);}
        idx=close+1;continue;
      }
    }
    if(c!==']'&&c!=='\u06DF'&&c!=='\u06DE'){plain+=c;plainCol.push(null);}
    idx++;
  }
  const n=basic.length,m=plain.length;
  const dp=[],dir=[];
  for(let i=0;i<=n;i++){dp.push(new Int32Array(m+1));dir.push(new Int8Array(m+1));}
  for(let i=1;i<=n;i++){dp[i][0]=dp[i-1][0]+tajSkip(basic[i-1]);dir[i][0]=1;}
  for(let j=1;j<=m;j++){dp[0][j]=dp[0][j-1]+tajSkip(plain[j-1]);dir[0][j]=2;}
  for(let i=1;i<=n;i++)for(let j=1;j<=m;j++){
    const sub=dp[i-1][j-1]+(tajEquiv(basic[i-1],plain[j-1])?0:3);
    const del=dp[i-1][j]+tajSkip(basic[i-1]);
    const ins=dp[i][j-1]+tajSkip(plain[j-1]);
    const best=Math.min(sub,del,ins);dp[i][j]=best;
    dir[i][j]=best===sub?0:(best===del?1:2);
  }
  const colOf=new Array(n).fill(null);
  let i=n,j=m;
  while(i>0||j>0){
    if(i>0&&j>0&&dir[i][j]===0){colOf[i-1]=plainCol[j-1];i--;j--;}
    else if(i>0&&(j===0||dir[i][j]===1))i--;
    else j--;
  }
  const allah=new Set();
  allahRanges(basic).forEach(r=>{for(let k=r[0];k<r[1];k++)allah.add(k);});
  let out='',runCol='__init__',run='';
  const flush=()=>{if(run)out+=runCol?'<span style="color:'+runCol+'">'+esc(run)+'</span>':esc(run);run='';};
  for(let k=0;k<n;k++){
    let col=colOf[k];
    const dc=diacColor(basic[k]);
    if(dc&&!allah.has(k))col=dc;
    if(allah.has(k))col='#0066ff';
    if(col!==runCol){flush();runCol=col;}
    run+=basic[k];
  }
  flush();
  return out;
}
function rubOf(s,a){
  let r=1;
  for(const x of RUBSTART){if(x.s<s||(x.s===s&&x.a<=a))r=x.rub;else break;}
  return r;
}
function isRubEnd(s,a){
  for(let i=1;i<RUBSTART.length;i++){
    const prev=RUBSTART[i-1],cur=RUBSTART[i];
    // آخر آية قبل بداية الربع التالي
    let ps=cur.s,pa=cur.a-1;
    if(pa===0){ps=cur.s-1;pa=SURAHS[ps-1]?SURAHS[ps-1].count:0;}
    if(ps===s&&pa===a)return true;
  }
  return s===114&&a===6;
}
function pageInfo(p){
  const items=PAGE[p]||[];
  if(!items.length)return{surah:1,juz:1,rub:1};
  const f=items[0];
  return{surah:f.s,juz:f.juz,rub:rubOf(f.s,f.a)};
}
function toast(msg){const t=$('toast');t.textContent=msg;t.hidden=false;setTimeout(()=>t.hidden=true,2600);}
function updateTop(){
  const info=pageInfo(curPage);
  $('tbSurah').textContent='📖 '+surahName(info.surah);
  $('tbJuz').textContent='الجزء '+arNum(info.juz);
  $('tbRub').textContent='الربع '+arNum(info.rub);
  $('bbPage').textContent='صفحة '+arNum(curPage)+' / ٦٠٤';
}
function home(){
  view='home';updateTop();
  const mark=localStorage.getItem('q_mark');
  $('main').innerHTML='<div class="card"><h1>📖 مصحف القرآن الكريم</h1>'
    +'<p class="verse">﴿إِنَّ هَٰذَا الْقُرْآنَ يَهْدِي لِلَّتِي هِيَ أَقْوَمُ﴾</p>'
    +'<div class="grid">'
    +'<button class="big green" onclick="openPage('+curPage+')">📖 أكمل القراءة<small>من صفحة '+arNum(curPage)+'</small></button>'
    +'<button class="big gold" onclick="setTaj(false)">📖 المصحف العادي<small>بالرسم العثماني</small></button>'
    +'<button class="big" onclick="setTaj(true)">🎨 مصحف التجويد<small>أحكام ملوّنة</small></button>'
    +'<button class="big purple" onclick="surahList()">📚 السور<small>١١٤ سورة</small></button>'
    +'<button class="big orange" onclick="juzList()">الجزء<small>٣٠ جزءاً</small></button>'
    +'<button class="big brown" onclick="rubList()">الربع<small>٢٤٠ ربعاً</small></button>'
    +'<button class="big grey" onclick="searchView()">🔎 بحث<small>بالكتابة أو الصوت</small></button>'
    +'<button class="big" onclick="favList()">⭐ آياتي المفضلة</button>'
    +(mark?'<button class="big gold" onclick="goMark()">🔖 علامتي<small>العودة لصفحة '+arNum(+mark)+'</small></button>':'')
    +'<button class="big purple" onclick="colorGuide()">🗂️ دليل ألوان التجويد</button>'
    +'</div>'
    +'<button class="big" style="width:100%;margin-top:10px;background:#7a3b8f" onclick="checkUpdate(true)">🔄 تحديث المصحف — اضغطي هنا عند نزول جديد</button>'
    +'<p class="small">المصحف ٦٠٤ صفحات بالرسم العثماني، والتفسير الميسر وأسباب النزول بالضغط على الآية. بعد اكتمال الحفظ يعمل كل شيء بدون إنترنت. النص بالرسم العثماني من مشروع تنزيل (Tanzil) بترخيص CC BY 3.0، وألوان التجويد والتفسير الميسر من AlQuran Cloud.</p>'
    +'</div>';
  window.scrollTo(0,0);
}
function setTaj(v){tajweedMode=v;localStorage.setItem('q_taj',v?'1':'0');openPage(curPage);}
function openPage(p){
  curPage=Math.min(604,Math.max(1,p));
  localStorage.setItem('q_page',String(curPage));
  view='page';updateTop();
  const items=PAGE[curPage]||[];
  let html='<div id="page"><div id="pageInner">';
  let lastSurah=0;
  items.forEach(it=>{
    if(it.a===1&&it.s!==lastSurah){
      html+='<div class="surahHead"><div class="side">🌹</div><div class="name">'+esc(SURAHS[it.s-1].name)+'</div><div class="side">🌹</div></div>';
      if(it.s!==1&&it.s!==9)html+='<div class="basmala">'+colorAllahHtml(BASMALA)+'</div>';
    }
    lastSurah=it.s;
    const t=ayahText(it.s,it.a);
    const body=tajweedMode?tajweedHtml(t,TAJ[it.s+':'+it.a]):colorAllahHtml(t);
    html+='<span class="ayah" data-s="'+it.s+'" data-a="'+it.a+'">'+body
      +' <span class="mark">۝'+arNum(it.a)+'</span>'
      +(SAJDA.has(it.s+':'+it.a)?' <span class="sajda">۩</span>':'')
      +(isRubEnd(it.s,it.a)?' <span class="rubstar">✳</span>':'')
      +' </span>';
  });
  html+='</div></div><div class="pagenav"><button onclick="openPage('+(curPage+1)+')">⬅ الصفحة التالية</button>'
    +'<button onclick="openPage('+(curPage-1)+')">الصفحة السابقة ➡</button></div>'
    +'<p id="pageHint" class="small" style="color:#ffd778;text-align:center">اسحبي بإصبعك يميناً للصفحة التالية ويساراً للسابقة، واضغطي الآية للتفسير وأسباب النزول، وضغطتين لتظليلها ونسخها.</p>';
  $('main').innerHTML=html;
  document.querySelectorAll('.ayah').forEach(el=>{
    let taps=0,timer=null;
    el.addEventListener('click',()=>{
      taps++;
      if(taps===1){timer=setTimeout(()=>{taps=0;ayahModal(+el.dataset.s,+el.dataset.a);},320);}
      else if(taps===2){clearTimeout(timer);taps=0;highlightCopy(el,+el.dataset.s,+el.dataset.a);}
    });
  });
  window.scrollTo(0,0);
  fitPage();
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{if(view==='page')fitPage();});
}

// ملء صفحة التابلت كاملة: تكبير خط الآيات حتى تملأ الصفحة بلا فراغ، وتصغيره في الصفحات المزدحمة حتى لا تفيض
function fitPage(){
  const page=$('page'),inner=$('pageInner');
  if(!page||!inner)return;
  const nav=document.querySelector('.pagenav'),hint=$('pageHint');
  const used=$('topbar').offsetHeight+$('off').offsetHeight+$('botbar').offsetHeight
    +(nav?nav.offsetHeight+6:0)+(hint?hint.offsetHeight+4:0)+16;
  const target=Math.max(320,window.innerHeight-used);
  page.style.height=target+'px';
  const avail=target-28;
  let lo=15,hi=80,best=15;
  for(let i=0;i<26;i++){
    const mid=(lo+hi)/2;
    page.style.setProperty('--qfs',mid+'px');
    page.style.setProperty('--qlh','2.05');
    if(inner.scrollHeight<=avail){best=mid;lo=mid;}else hi=mid;
  }
  page.style.setProperty('--qfs',best+'px');
  page.style.setProperty('--qlh','2.05');
  if(inner.scrollHeight<avail-36){
    let llo=2.05,lhi=3.8,lbest=2.05;
    for(let i=0;i<20;i++){
      const mid=(llo+lhi)/2;
      page.style.setProperty('--qlh',String(mid));
      if(inner.scrollHeight<=avail){lbest=mid;llo=mid;}else lhi=mid;
    }
    page.style.setProperty('--qlh',String(lbest));
  }
  let guard=0;
  while(inner.scrollHeight>avail+2&&best>13&&guard++<60){
    best-=0.5;page.style.setProperty('--qfs',best+'px');
  }
}
let fitTimer=null;
window.addEventListener('resize',()=>{
  if(view!=='page')return;
  clearTimeout(fitTimer);fitTimer=setTimeout(fitPage,120);
});
function highlightCopy(el,s,a){
  document.querySelectorAll('.ayah.sel').forEach(x=>x.classList.remove('sel'));
  el.classList.add('sel');
  const txt='﴿'+ayahText(s,a)+' ۝'+arNum(a)+'﴾ ['+surahName(s)+' '+arNum(a)+']';
  if(navigator.clipboard)navigator.clipboard.writeText(txt).catch(()=>{});
  toast('ظُلّلت الآية ونُسخت ✅');
}
function ayahModal(s,a){
  const favs=JSON.parse(localStorage.getItem('q_favs')||'[]');
  const isFav=favs.includes(s+':'+a);
  $('modalBody').innerHTML='<h2>'+esc(SURAHS[s-1].name)+' — الآية '+arNum(a)+'</h2>'
    +'<p class="ayahText">﴿'+colorAllahHtml(ayahText(s,a))+' ۝'+arNum(a)+'﴾</p>'
    +'<h3>📚 التفسير الميسر</h3><p>'+esc(TAFSIR[s+':'+a]||'لا يوجد تفسير لهذه الآية في النسخة المحفوظة.')+'</p>'
    +'<h3>🌿 أسباب النزول</h3><p>'+esc(ASBAB[s+':'+a]||'لم يرد سبب نزول خاص بهذه الآية.')+'</p>'
    +'<div class="row"><button class="big gold" onclick="copyAyah('+s+','+a+')">📋 نسخ</button>'
    +'<button class="big" onclick="shareAyah('+s+','+a+')">📤 مشاركة</button>'
    +'<button class="big orange" onclick="toggleFav('+s+','+a+')">'+(isFav?'⭐ في المفضلة':'☆ أضيفي للمفضلة')+'</button></div>';
  $('modal').hidden=false;
}
function copyAyah(s,a){
  const txt='﴿'+ayahText(s,a)+' ۝'+arNum(a)+'﴾ ['+surahName(s)+' '+arNum(a)+']';
  if(navigator.clipboard)navigator.clipboard.writeText(txt).then(()=>toast('نُسخت الآية ✅')).catch(()=>toast(txt));
}
function shareAyah(s,a){
  const txt='﴿'+ayahText(s,a)+' ۝'+arNum(a)+'﴾ ['+surahName(s)+' '+arNum(a)+']';
  if(navigator.share)navigator.share({text:txt}).catch(()=>{});
  else copyAyah(s,a);
}
function toggleFav(s,a){
  let favs=JSON.parse(localStorage.getItem('q_favs')||'[]');
  const k=s+':'+a;
  favs=favs.includes(k)?favs.filter(x=>x!==k):favs.concat(k);
  localStorage.setItem('q_favs',JSON.stringify(favs));
  ayahModal(s,a);
}
function pageOf(s,a){
  for(let p=1;p<=604;p++){const it=(PAGE[p]||[]).find(x=>x.s===s&&x.a===a);if(it)return p;}
  return 1;
}
function goAyah(s,a){$('modal').hidden=true;openPage(pageOf(s,a));}
function surahList(){
  view='list';
  $('main').innerHTML='<div class="card"><h2>📚 اختاري السورة</h2><div class="list">'
    +SURAHS.map(x=>'<button onclick="goAyah('+x.n+',1)">'+arNum(x.n)+' — '+esc(x.name)+' <span class="small">('+arNum(x.count)+' آية — صفحة '+arNum(pageOf(x.n,1))+')</span></button>').join('')
    +'</div></div>';window.scrollTo(0,0);
}
function juzList(){
  view='list';
  $('main').innerHTML='<div class="card"><h2>اختاري الجزء</h2><div class="list">'
    +JUZSTART.map(x=>'<button onclick="goAyah('+x.s+','+x.a+')">الجزء '+arNum(x.juz)+' — '+esc(surahName(x.s))+' '+arNum(x.a)+' <span class="small">(صفحة '+arNum(pageOf(x.s,x.a))+')</span></button>').join('')
    +'</div></div>';window.scrollTo(0,0);
}
function rubList(){
  view='list';
  $('main').innerHTML='<div class="card"><h2>اختاري الربع</h2><div class="list">'
    +RUBSTART.map(x=>'<button onclick="goAyah('+x.s+','+x.a+')">الربع '+arNum(x.rub)+' — '+esc(surahName(x.s))+' '+arNum(x.a)+' <span class="small">(صفحة '+arNum(pageOf(x.s,x.a))+')</span></button>').join('')
    +'</div></div>';window.scrollTo(0,0);
}
function favList(){
  view='list';
  const favs=JSON.parse(localStorage.getItem('q_favs')||'[]');
  $('main').innerHTML='<div class="card"><h2>⭐ آياتي المفضلة</h2>'
    +(favs.length?'<div class="list">'+favs.map(k=>{const[s,a]=k.split(':').map(Number);
      return '<button onclick="goAyah('+s+','+a+')">'+esc(surahName(s))+' '+arNum(a)+' — '+esc(ayahText(s,a).slice(0,60))+'…</button>';}).join('')+'</div>'
      :'<p>لا آيات مفضلة بعد. اضغطي الآية أثناء القراءة ثم «أضيفي للمفضلة».</p>')
    +'</div>';window.scrollTo(0,0);
}
function normalize(t){
  return t.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g,'')
    .replace(/[إأآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/ؤ/g,'و').replace(/ئ/g,'ي').trim();
}
function searchView(){
  view='list';
  $('main').innerHTML='<div class="card"><h2>🔎 بحث في المصحف</h2>'
    +'<input type="search" id="q" placeholder="اكتبي كلمة من الآية…">'
    +'<div class="row"><button class="big green" onclick="doSearch()">ابحثي</button>'
    +'<button class="big purple" onclick="voiceSearch()">🎤 بحث بالصوت</button></div>'
    +'<div id="results"></div></div>';
  $('q').addEventListener('keydown',e=>{if(e.key==='Enter')doSearch();});
  window.scrollTo(0,0);
}
function doSearch(){
  const q=normalize($('q').value);
  if(q.length<2){$('results').innerHTML='<p>اكتبي كلمتين على الأقل.</p>';return;}
  const hits=[];
  for(const k in AY){if(normalize(AY[k]).includes(q)){const[s,a]=k.split(':').map(Number);hits.push({s,a});if(hits.length>=60)break;}}
  $('results').innerHTML=hits.length?'<p>وجدت '+arNum(hits.length)+' نتيجة:</p><div class="list">'
    +hits.map(h=>'<button onclick="goAyah('+h.s+','+h.a+')">'+esc(surahName(h.s))+' '+arNum(h.a)+' — '+esc(ayahText(h.s,h.a).slice(0,80))+'…</button>').join('')+'</div>'
    :'<p>لا نتائج. جرّبي كلمة أخرى.</p>';
}
function voiceSearch(){
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){toast('البحث بالصوت غير متاح في هذا المتصفح');return;}
  const r=new SR();r.lang='ar-EG';
  r.onresult=e=>{$('q').value=e.results[0][0].transcript;doSearch();};
  r.onerror=()=>toast('لم أسمعك، حاولي مرة أخرى');
  r.start();toast('🎤 تكلّمي الآن…');
}
function colorGuide(){
  const rows=[['المد الطبيعي (حركتان)','#537fff'],['المد الجائز (2 أو 4 أو 6)','#4050ff'],['المد الواجب المتصل (4 أو 5)','#2144c1'],['المد اللازم (6 حركات)','#000ebc'],['القلقلة','#dd0008'],['الغنة (حركتان)','#ff7e1e'],['الإخفاء','#9400a8'],['الإخفاء الشفوي','#d500b7'],['الإدغام بغنة','#169777'],['الإدغام بلا غنة','#0e7c3a'],['الإدغام الشفوي','#58b800'],['الإقلاب','#26bffd'],['ما لا يُنطق: همزة الوصل واللام الشمسية','#9e9e9e'],['الفتحة وتنوين الفتح','#e65100'],['الضمة وتنوين الضم','#7b1fa2'],['الكسرة وتنوين الكسر','#00838f'],['الشدة','#c2185b'],['السكون','#546e7a'],['المدة','#d32f2f'],['الألف الخنجرية','#2e7d32'],['علامات الوقف','#b8860b'],['لفظ الجلالة','#0066ff'],['نهاية الآية ورقمها','#a9714b'],['نجمة نهاية الربع ✳','#00a651'],['علامة السجدة ۩','#d32f2f']];
  $('main').innerHTML='<div class="card"><h2>🗂️ دليل ألوان التجويد وعلامات الإعراب</h2>'
    +rows.map(r=>'<p><span style="color:'+r[1]+';font-size:24px">■</span> '+r[0]+'</p>').join('')+'</div>';
  window.scrollTo(0,0);
}
function goMark(){const m=localStorage.getItem('q_mark');if(m)openPage(+m);}
$('tbHome').onclick=home;$('bbHome').onclick=home;
$('tbSurah').onclick=surahList;$('tbJuz').onclick=juzList;$('tbRub').onclick=rubList;
$('bbMark').onclick=()=>{localStorage.setItem('q_mark',String(curPage));toast('🔖 حُفظت علامتك عند صفحة '+arNum(curPage));};
$('modalClose').onclick=()=>$('modal').hidden=true;
$('modal').addEventListener('click',e=>{if(e.target.id==='modal')$('modal').hidden=true;});
let touchX=null,touchY=null;
document.addEventListener('touchstart',e=>{touchX=e.touches[0].clientX;touchY=e.touches[0].clientY;},{passive:true});
document.addEventListener('touchend',e=>{
  if(view!=='page'||touchX===null||!$('modal').hidden)return;
  const dx=e.changedTouches[0].clientX-touchX,dy=e.changedTouches[0].clientY-touchY;
  touchX=null;
  if(Math.abs(dx)>70&&Math.abs(dx)>Math.abs(dy)*1.6){
    if(dx>0)openPage(curPage+1);else openPage(curPage-1);
  }
},{passive:true});
// الحفظ بدون إنترنت + التحديث
let swReg=null;
if('serviceWorker' in navigator){
  navigator.serviceWorker.register('sw.js').then(r=>{swReg=r;}).catch(()=>{});
  navigator.serviceWorker.addEventListener('message',e=>{
    if(e.data&&e.data.type==='quran-progress'){
      $('off').textContent=e.data.done>=e.data.total
        ?'✅ اكتمل الحفظ على التابلت — المصحف يعمل الآن بدون إنترنت'
        :'جارٍ حفظ المصحف على التابلت… '+arNum(e.data.done)+' من '+arNum(e.data.total);
    }
  });
  if(navigator.serviceWorker.controller)$('off').textContent='✅ المصحف محفوظ على التابلت ويعمل بدون إنترنت';
}
async function checkUpdate(manual){
  try{
    const r=await fetch('version.json?t='+Date.now(),{cache:'no-store'});
    const v=await r.json();
    const known=parseInt(localStorage.getItem('q_version')||'1',10);
    if(v.version>known){
      localStorage.setItem('q_version',String(v.version));
      toast('🔄 يوجد تحديث جديد، جارٍ تنزيله…');
      if(swReg)await swReg.update();
      const ks=await caches.keys();
      await Promise.all(ks.map(k=>caches.delete(k)));
      setTimeout(()=>location.reload(),600);
    }else if(manual)toast('✅ مصحفك محدّث لآخر نسخة');
  }catch(e){if(manual)toast('لا إنترنت الآن — التحديث يحتاج اتصالاً مرة واحدة');}
}
loadAll().then(()=>{home();checkUpdate(false);})
  .catch(()=>{$('main').innerHTML='<div class="card"><h2>لم يكتمل تحميل المصحف</h2><p>افتحي الرابط مرة واحدة بالإنترنت وانتظري اكتمال الحفظ، ثم يعمل بدون إنترنت.</p></div>';});
