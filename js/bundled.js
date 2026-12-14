// Songs shipped with the site: audio/1.mp3 ... audio/30.mp3, audio/dance.mp3, audio/dance2.mp3 ...
const EXT=['mp3','m4a','wav','aac'];
const SLOTS=[...Array.from({length:30},(_,i)=>({base:String(i+1),kind:'main',name:'ฉาก '+(i+1)})),
 ...['dance','dance2','dance3','dance4','dance5'].map(base=>({base,kind:'dance',name:base}))];

async function find(slot){
 for(const ext of EXT){const url=`audio/${slot.base}.${ext}`,r=await fetch(url,{method:'HEAD',cache:'no-store'});
  if(r.status>=500)throw new Error('server');
  if(r.ok&&!(r.headers.get('content-type')||'').includes('text/html'))
   return {...slot,url,sig:url+':'+(r.headers.get('etag')||r.headers.get('last-modified')||r.headers.get('content-length')||'')}}
 return null}

// Throws when offline, so a saved playlist is never replaced by a partial one.
export const scan=async()=>(await Promise.all(SLOTS.map(find))).filter(Boolean);

export async function fetchTrack(t){
 const r=await fetch(t.url,{cache:'no-store'});if(!r.ok)throw new Error('โหลดไม่ได้: '+t.url);
 const ext=t.url.split('.').pop(),type={m4a:'audio/mp4',wav:'audio/wav',aac:'audio/aac'}[ext]||'audio/mpeg';
 return new Blob([await r.arrayBuffer()],{type})}
