// Songs shipped with the site, listed in audio/playlist.json (built by tools/build-playlist.mjs or the GitHub Action).
// File names: "1 (เก็บมะม่วง).m4a", "2 (กริ่ง).m4a" -> the text in brackets is the name shown in the list.
// Dance songs: "dance (ชื่อ).m4a", "dance2 (ชื่อ).m4a".
// Without playlist.json it falls back to probing audio/1.mp3 ... audio/30.mp3, audio/dance.mp3 ...
const EXT=['mp3','m4a','wav','aac'];
const SLOTS=[...Array.from({length:30},(_,i)=>({base:String(i+1),kind:'main',name:'ฉาก '+(i+1)})),
 ...['dance','dance2','dance3','dance4','dance5'].map(base=>({base,kind:'dance',name:base}))];

async function find(slot){
 for(const ext of EXT){const url=`audio/${slot.base}.${ext}`,r=await fetch(url,{method:'HEAD',cache:'no-store'});
  if(r.status>=500)throw new Error('server');
  if(r.ok&&!(r.headers.get('content-type')||'').includes('text/html'))
   return {...slot,url,sig:url+':'+(r.headers.get('etag')||r.headers.get('last-modified')||r.headers.get('content-length')||'')}}
 return null}

// null = no playlist.json on the site. Throws when offline, so a saved playlist is never replaced by a partial one.
async function manifest(){
 const r=await fetch('audio/playlist.json',{cache:'no-store'});
 if(r.status>=500)throw new Error('server');
 if(!r.ok)return null;
 try{const j=await r.json();return Array.isArray(j)&&j.length?j:null}catch{return null}}

export async function scan(){
 const m=await manifest();
 if(m)return m.map(e=>({kind:e.kind==='dance'?'dance':'main',name:e.name,url:'audio/'+encodeURIComponent(e.file),sig:e.file+':'+(e.hash||e.size||'')}));
 return (await Promise.all(SLOTS.map(find))).filter(Boolean)}

export async function fetchTrack(t){
 const r=await fetch(t.url,{cache:'no-store'});if(!r.ok)throw new Error('โหลดไม่ได้: '+decodeURIComponent(t.url));
 const ext=t.url.split('.').pop().toLowerCase(),type={m4a:'audio/mp4',wav:'audio/wav',aac:'audio/aac'}[ext]||'audio/mpeg';
 return new Blob([await r.arrayBuffer()],{type})}
