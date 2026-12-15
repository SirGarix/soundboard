import * as DB from './storage.js';
import {Engine} from './audio-engine.js';
import {initStageFx} from './stage-fx.js';
import {scan,fetchTrack} from './bundled.js';
const $=s=>document.querySelector(s),eng=new Engine();
let tracks=[],nMain=0,danceSel=0,seeking=false;const urls={},ready={};
const fmt=s=>{if(!s||!isFinite(s))return'--:--';s=Math.floor(s);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const strip=({url,blob,...r})=>r;
// "1 (เก็บมะม่วง).m4a" -> order 1, name "เก็บมะม่วง"; "dance2 (ชื่อ)" -> dance. Keep in sync with tools/build-playlist.mjs
const parseName=file=>{const b=file.replace(/\.[^.]+$/,'').normalize('NFC').trim(),m=b.match(/^(dance)?\s*(\d*)\s*(?:[(（](.+)[)）])?\s*$/i),lead=b.match(/^\d+/);
 if(!m)return{num:lead?+lead[0]:Infinity,name:b};
 const num=m[2]?+m[2]:(m[1]?1:Infinity);
 return{num,name:(m[3]||'').trim()||(m[1]?(num>1?'เพลงเต้น '+num:'เพลงเต้น'):m[2]?'ฉาก '+m[2]:b)}};
function toast(m,bad){const t=$('#toast');t.textContent=m+(bad?'  (แตะเพื่อปิด)':'');t.className=bad?'bad show':'show';clearTimeout(toast.t);toast.t=setTimeout(()=>t.className='',bad?5000:2200)}
$('#toast').onclick=()=>$('#toast').className='';
const probeEl=url=>new Promise(res=>{const a=new Audio(),t=setTimeout(()=>d(null),4000),d=v=>{clearTimeout(t);a.onloadedmetadata=a.onerror=null;res(v)};a.preload='metadata';a.onloadedmetadata=()=>d(isFinite(a.duration)&&a.duration>0?a.duration:null);a.onerror=()=>d(null);a.src=url;a.load()});
const probeDec=async b=>{try{const C=window.OfflineAudioContext||window.webkitOfflineAudioContext;return (await new C(1,1,44100).decodeAudioData(await b.arrayBuffer())).duration}catch{return null}};
const probe=async(url,b)=>(await probeEl(url))||probeDec(b);
async function reload(){
 const rows=(await DB.getAll()).map(r=>({...r,kind:r.kind||'main',url:urls[r.id]||(urls[r.id]=URL.createObjectURL(r.blob))})).sort((a,b)=>a.order-b.order);
 const m=rows.filter(r=>r.kind!=='dance'),d=rows.filter(r=>r.kind==='dance');nMain=m.length;tracks=m.concat(d);danceSel=Math.min(danceSel,Math.max(0,d.length-1));
 eng.setTracks(tracks,nMain);render();
 for(const t of tracks)if(ready[t.id]===undefined){ready[t.id]=null;probe(t.url,t.blob).then(d=>{ready[t.id]=!!d;if(d&&!t.duration){t.duration=d;DB.patch([strip(t)])}render()})}
}
// ---------- transport ----------
let lock=0;const G=fn=>()=>{const n=Date.now();if(n-lock<350)return;lock=n;fn()};
const need=()=>tracks.length?true:(toast('ยังไม่มีเพลงใน Playlist',1),false);
const playMain=()=>eng.play(eng.cur>=0&&eng.cur<nMain?eng.cur:Math.max(eng.mainCur,0));
$('#bStart').onclick=G(()=>{if(!need())return;if(eng.status==='PLAYING')return eng.pause();if(eng.status==='PAUSED')return eng.resume();playMain()});
// ▶ on a playlist row: same track -> pause / resume; another track -> switch (ask first only if something is audible)
function toggle(i){const t=tracks[i];if(!t)return;
 if(i===eng.cur){if(eng.status==='PLAYING')return eng.pause();if(eng.status==='PAUSED')return eng.resume()}
 if(eng.status==='PLAYING'&&!confirm(`กำลังเล่นอยู่ — เปลี่ยนไปเล่น "${t.name}" เลยไหม?`))return;
 eng.play(i)}
$('#bNext').onclick=G(()=>{if(need())eng.next()});
$('#bPrev').onclick=G(()=>{if(!need())return;const b=eng.cur>=0&&eng.cur<nMain?eng.cur:eng.mainCur;if(b<=0)return toast('นี่คือเพลงแรก');eng.select(b-1)});
let pend=null;
const ask=(tag,title,name,note,yes,fn)=>{$('#dTag').textContent=tag;$('#dTitle').textContent=title;$('#dname').textContent=name;$('#dNote').textContent=note;$('#dYes').textContent=yes;pend=fn;$('#dlg').hidden=false};
$('#dYes').onclick=()=>{$('#dlg').hidden=true;const f=pend;pend=null;if(f)f()};
$('#dNo').onclick=()=>{$('#dlg').hidden=true;pend=null};
$('#bDance').onclick=G(()=>{
 if(eng.cur>=nMain&&nMain>0){const i=Math.min(eng.mainCur+1,nMain-1),go=()=>eng.select(i);if(i===eng.mainCur)toast('นี่คือฉากสุดท้ายแล้ว');
  eng.status==='PLAYING'?ask('SCENE','กลับไปโหมดฉาก?',tracks[i].name,'เพลงเต้นจะหยุดทันที ฉากนี้จะถูกเลือกไว้ แล้วกด START หรือ NEXT เพื่อเล่น','ยืนยัน กลับไปฉาก',go):go();return}
 if(tracks.length<=nMain)return toast('ยังไม่มีเพลงเต้นใน Playlist',1);
 ask('DANCE','เปิดเพลงเต้น?',tracks[nMain+danceSel].name,'เพลงที่เล่นอยู่จะหยุดทันที ถ้าไม่ยืนยันจะเล่นต่อตามเดิม','ยืนยัน เปิดเพลงเต้น',()=>{if(tracks[nMain+danceSel])eng.play(nMain+danceSel)})});
eng.addEventListener('error',e=>toast(e.detail.msg,!e.detail.info));
eng.addEventListener('ended',e=>toast(e.detail.dance?'เพลงเต้นจบ — กด SCENE กลับโหมดฉาก หรือ NEXT ไปฉากถัดไป':e.detail.last?'เพลงสุดท้ายจบแล้ว — ระบบหยุดทำงาน':'เพลงจบ กด NEXT เพื่อไปต่อ'));
eng.addEventListener('state',()=>{ui();media();wake()});
// ---------- UI ----------
function ui(){const k=eng.cur+eng.status+tracks.length+nMain;if(k!==ui.k&&!document.querySelector('.drag')){ui.k=k;render();return}
 const sm=eng.cur>=nMain&&nMain>0;if(ui.m!==sm){ui.m=sm;$('#bDance').innerHTML=sm?ic('prev')+'SCENE':ic('star')+'DANCE';$('#bDance').classList.toggle('sc',sm)}
 const t=tracks[eng.cur],s=eng.status,n=tracks.filter(x=>ready[x.id]).length,dn=eng.cur>=nMain;
 $('#pill').textContent=s;$('#pill').className='pill '+s;
 $('#num').textContent=t?(dn?'DANCE':`TRACK ${eng.cur+1} / ${nMain}`):`${nMain} TRACKS`;
 $('#rdy').textContent=tracks.length?`${n}/${tracks.length} READY`:'';
 $('#title').textContent=t?t.name:'— ยังไม่ได้เลือกเพลง —';
 const p=eng.pos(),d=eng.dur()||t?.duration||0;if(!seeking){$('#pos').textContent=fmt(p);$('#dur').textContent=d?'-'+fmt(Math.max(0,d-p)):'--:--';const pc=d?Math.min(100,p/d*100):0;$('#bar i').style.width=pc+'%';$('#bar').setAttribute('aria-valuenow',Math.round(pc))}
 const pl=s==='PLAYING';if(ui.pl!==pl){ui.pl=pl;$('#bStart').innerHTML=ic(pl?'pause':'play')+'<span>'+(pl?'PAUSE':'PLAY')+'</span>';$('#bStart').setAttribute('aria-label',pl?'Pause':'Play')}
 const ni=eng.nextMain(),nx=ni<nMain?tracks[ni]:null;$('#up').textContent=nx?'NEXT UP: '+nx.name:(t?'LAST TRACK':'');}
setInterval(ui,250);
const ic=n=>`<svg class="i"><use href="#i-${n}"/></svg>`;
const stat=(t,i)=>i===eng.cur&&eng.status==="PLAYING"?['pl','PLAYING']:i===eng.cur&&eng.status==="PAUSED"?['ps','PAUSED']:ready[t.id]?['ok','READY']:ready[t.id]===false?['bd','ERROR']:['','…'];
function render(){ui();
 const row=(t,i,k,cur)=>{const[c,l]=stat(t,i);return`<li data-id="${t.id}" class="${cur?'cur':''}"><span class="h">${ic('grip')}</span><span class="n">${k+1}</span><span class="nm" data-a="sel">${esc(t.name)}</span><span class="d">${fmt(t.duration)}</span><span class="bg ${c}">${l}</span><button data-a="play" class="${c==='pl'?'on':''}" aria-label="${c==='pl'?'pause':'play'}">${ic(c==='pl'?'pause':'play')}</button><button data-a="ren" aria-label="rename">${ic('edit')}</button><button data-a="del" aria-label="delete">${ic('trash')}</button></li>`};
 $('#list').innerHTML=tracks.slice(0,nMain).map((t,i)=>row(t,i,i,i===eng.cur)).join('')||'<p class="note">ยังไม่มีเพลง กด “เพิ่ม”</p>';
 $('#dlist').innerHTML=tracks.slice(nMain).map((t,k)=>row(t,nMain+k,k,k===danceSel)).join('')||'<p class="note">ยังไม่มีเพลงเต้น กด “เพิ่ม”</p>';
 renderCheck()}
function renderCheck(){const n=tracks.filter(x=>ready[x.id]).length,all=tracks.length&&n===tracks.length;
 $('#sum').className='sum'+(all?' ok':'');$('#sum').innerHTML=`${n} / ${tracks.length} TRACKS READY${all?'<br>READY TO PERFORM':''}`;
 $('#chk').innerHTML=tracks.map((t,i)=>{const[c,l]=stat(t,i);return`<li data-id="${t.id}"><span class="n">${i<nMain?i+1:'D'}</span><span class="nm">${esc(t.name)}</span><span class="d">${fmt(t.duration)}</span><span class="bg ${c}">${l}</span><button data-a="play" class="${c==='pl'?'on':''}" aria-label="${c==='pl'?'pause':'play'}">${ic(c==='pl'?'pause':'play')}</button></li>`}).join('')}
$('#bCheck').onclick=async()=>{$('#bCheck').disabled=true;for(const t of tracks){ready[t.id]=null;renderCheck()}
 for(const t of tracks){const d=await probe(t.url,t.blob);ready[t.id]=!!d&&t.blob.size>0;if(d)t.duration=d;renderCheck()}
 await DB.patch(tracks.map(strip));render();$('#bCheck').disabled=false;
 const bad=tracks.filter(t=>!ready[t.id]);bad.length?toast('ไฟล์มีปัญหา: '+bad.map(t=>t.name).join(', '),1):toast('ทุกเพลงพร้อมแล้ว')};
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{document.querySelectorAll('nav button,.view').forEach(x=>x.classList.remove('on'));b.classList.add('on');$('#v-'+b.dataset.v).classList.add('on')});
// ---------- seek bar (drag or tap; applied on release) ----------
(()=>{const bar=$('#bar'),fill=bar.querySelector('i'),dur=()=>eng.dur()||tracks[eng.cur]?.duration||0;let pv=0;
 const pct=e=>{const r=bar.getBoundingClientRect();return Math.max(0,Math.min(1,(e.clientX-r.left)/r.width))};
 const show=p=>{const d=dur();fill.style.width=p*100+'%';$('#pos').textContent=fmt(p*d);$('#dur').textContent='-'+fmt(d-p*d)};
 bar.addEventListener('pointerdown',e=>{if(!dur()||eng.cur<0)return;seeking=true;bar.setPointerCapture(e.pointerId);pv=pct(e);show(pv)});
 bar.addEventListener('pointermove',e=>{if(seeking){pv=pct(e);show(pv)}});
 const end=apply=>{if(!seeking)return;seeking=false;if(apply){try{eng.el.currentTime=pv*dur()}catch{}}ui()};
 bar.addEventListener('pointerup',()=>end(true));bar.addEventListener('pointercancel',()=>end(false));
 bar.addEventListener('keydown',e=>{const k=e.key==='ArrowRight'?5:e.key==='ArrowLeft'?-5:0;if(!k||!dur())return;e.preventDefault();try{eng.el.currentTime=Math.max(0,Math.min(dur(),eng.el.currentTime+k))}catch{}ui()});
})();
// ---------- playlist ops ----------
const act=async e=>{const b=e.target.closest('[data-a]');if(!b)return;const li=b.closest('li'),i=tracks.findIndex(t=>t.id===li.dataset.id),t=tracks[i],a=b.dataset.a;
 if(a==='play')toggle(i);
 else if(a==='sel'){if(i>=nMain){danceSel=i-nMain;render()}else if(eng.status==='STOPPED')eng.select(i);else toast('กด ▶ ที่เพลงนั้นเพื่อเล่นเลย')}
 else if(a==='ren'){const n=prompt('ชื่อเพลง',t.name);if(n&&n.trim()){t.name=n.trim();await DB.patch([strip(t)]);render()}}
 else if(a==='del'&&confirm(`ลบ "${t.name}" ?`)){if(i===eng.cur)eng.stopAll();await DB.del(t.id);URL.revokeObjectURL(urls[t.id]);delete urls[t.id];await reload()}};
$('#list').onclick=act;$('#dlist').onclick=act;$('#chk').onclick=act;
$('#bClear').onclick=async()=>{if(tracks.length&&confirm(`ลบเพลงทั้งหมด ${tracks.length} เพลง? กู้คืนไม่ได้`)){eng.stopAll();await DB.clear();Object.values(urls).forEach(URL.revokeObjectURL);for(const k in urls)delete urls[k];eng.cur=-1;await reload()}};
const addFiles=kind=>async e=>{const fs=[...e.target.files];e.target.value='';if(!fs.length)return;toast('กำลังเพิ่ม '+fs.length+' ไฟล์...');let o=tracks.filter(t=>t.kind===kind).length,add=[];fs.forEach(f=>f.p=parseName(f.name));fs.sort((a,b)=>a.p.num-b.p.num);
 try{for(const f of fs){if(f.type&&!/^audio\//.test(f.type)&&!/\.(mp3|wav|m4a|aac)$/i.test(f.name)){toast('ข้ามไฟล์ที่ไม่ใช่เสียง: '+f.name,1);continue}
  const id=(crypto.randomUUID?.()||Date.now()+Math.random().toString(16).slice(2));
  add.push({id,name:f.p.name,order:o++,kind,type:f.type,size:f.size,duration:0,blob:f})}
 await DB.add(add);DB.persist();await reload();toast(`เพิ่ม ${add.length} เพลงแล้ว`)}catch(err){toast('เพิ่มไฟล์ไม่สำเร็จ: '+((err&&err.name)||'')+' '+((err&&err.message)||''),1)}};
$('#file').onchange=addFiles('main');$('#dfile').onchange=addFiles('dance');
// ---------- songs bundled with the site ----------
// Downloads once per device; again only when the files on the site change or the playlist is empty.
const saved=()=>{try{return localStorage.getItem('bundleSig')||''}catch{return''}};
let syncing=false;
async function sync(){
 if(syncing||eng.status!=='STOPPED')return;
 syncing=true;
 try{
  let found;try{found=await scan()}catch{return}
  if(!found.length){if(!tracks.length)toast('ยังไม่มีไฟล์เพลงในโฟลเดอร์ audio ของเว็บ',1);return}
  const sig=found.map(t=>t.sig).join('|');
  if(tracks.length&&sig===saved())return;
  const add=[],n={main:0,dance:0};
  for(const [i,t] of found.entries()){
   toast(`กำลังโหลดเพลง ${i+1}/${found.length} — อย่าเพิ่งปิดหน้านี้`);
   const blob=await fetchTrack(t);
   add.push({id:`b-${Date.now().toString(36)}-${i}`,name:t.name,kind:t.kind,order:n[t.kind]++,type:blob.type,size:blob.size,duration:0,blob});
  }
  if(eng.status!=='STOPPED')return;
  await DB.replaceAll(add);
  eng.cur=-1;eng.mainCur=-1;eng.pending=false;eng.els.forEach(el=>{el.removeAttribute('src');delete el.dataset.tid;el.load()});
  Object.values(urls).forEach(URL.revokeObjectURL);for(const k in urls)delete urls[k];
  eng.tracks=[];tracks=[];danceSel=0;ui.k=null;await reload();
  try{localStorage.setItem('bundleSig',sig)}catch{}
  toast('โหลดครบแล้ว ใช้แบบไม่มีเน็ตได้');
 }catch(e){toast('โหลดเพลงไม่สำเร็จ: '+(e.name==='QuotaExceededError'?'พื้นที่ในเครื่องไม่พอ':e.message),1)}
 finally{syncing=false}
}
async function saveOrder(L){const dn=L.id==='dlist',ids=[...L.children].map(l=>l.dataset.id),grp=tracks.filter(t=>(t.kind==='dance')===dn);
 const re=ids.map((id,i)=>Object.assign(grp.find(t=>t.id===id),{order:i}));tracks=(dn?tracks.slice(0,nMain):re).concat(dn?re:tracks.slice(nMain));
 await DB.patch(re.map(strip));eng.setTracks(tracks,nMain);render()}
// Long-press (or grab the grip) on a row, then drag up/down to reorder. Scrolls the list near the edges.
$('#v-list').addEventListener('pointerdown',e=>{
 const li=e.target.closest('li');if(!li||e.target.closest('button')||e.button>0)return;
 const L=li.parentElement,view=$('#v-list'),sx=e.clientX,sy=e.clientY,pid=e.pointerId;let on=false,tm=0,raf=0,y=sy;
 const block=t=>{if(on)t.preventDefault()};
 const place=()=>{const o=document.elementFromPoint(L.getBoundingClientRect().left+24,y)?.closest('li');
  if(o&&o!==li&&o.parentElement===L){const r=o.getBoundingClientRect();L.insertBefore(li,y<r.top+r.height/2?o:o.nextSibling)}};
 const auto=()=>{if(!on)return;const r=view.getBoundingClientRect();
  if(y<r.top+56)view.scrollTop-=Math.min(14,(r.top+56-y)/3);else if(y>r.bottom-56)view.scrollTop+=Math.min(14,(y-(r.bottom-56))/3);
  place();raf=requestAnimationFrame(auto)};
 const start=()=>{on=true;li.classList.add('drag');try{li.setPointerCapture(pid)}catch{}navigator.vibrate?.(12);raf=requestAnimationFrame(auto)};
 const off=()=>{clearTimeout(tm);cancelAnimationFrame(raf);removeEventListener('pointermove',mv);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);document.removeEventListener('touchmove',block)};
 const mv=ev=>{if(ev.pointerId!==pid)return;y=ev.clientY;if(on){place();return}
  if(Math.hypot(ev.clientX-sx,ev.clientY-sy)>8)off()};
 const up=ev=>{if(ev.pointerId!==pid)return;const was=on;off();if(!was)return;on=false;li.classList.remove('drag');
  const eat=c=>c.stopPropagation();li.addEventListener('click',eat,true);setTimeout(()=>li.removeEventListener('click',eat,true),350);saveOrder(L)};
 addEventListener('pointermove',mv);addEventListener('pointerup',up);addEventListener('pointercancel',up);
 document.addEventListener('touchmove',block,{passive:false});
 if(e.target.closest('.h'))start();else tm=setTimeout(start,350);
});
$('#v-list').addEventListener('contextmenu',e=>{if(e.target.closest('li'))e.preventDefault()});
// ---------- system ----------
let wl;async function wake(){try{if(eng.status==='PLAYING'&&!wl)wl=await navigator.wakeLock?.request('screen'),wl?.addEventListener('release',()=>wl=null);else if(eng.status==='STOPPED'&&wl){wl.release();wl=null}}catch{}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)wake()});
function media(){if(!('mediaSession' in navigator))return;const t=tracks[eng.cur];if(t)navigator.mediaSession.metadata=new MediaMetadata({title:t.name,artist:'Christmas Show'});
 for(const[a,f]of[['play',()=>eng.status==='PAUSED'?eng.resume():tracks.length&&playMain()],['pause',()=>eng.pause()],['nexttrack',()=>eng.next()]])try{navigator.mediaSession.setActionHandler(a,f)}catch{}}
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
try{initStageFx(eng)}catch(e){console.warn('stage fx off',e)}
DB.persist();reload().then(sync).catch(e=>toast('เปิดฐานข้อมูลไม่ได้: '+e.message,1));
