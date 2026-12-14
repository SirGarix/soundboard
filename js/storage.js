// Audio is stored as ArrayBuffer (more reliable than File/Blob refs in iOS Safari IndexedDB).
const S='tracks';let dbp;
const db=()=>dbp||(dbp=new Promise((ok,no)=>{const r=indexedDB.open('xmas-soundboard',1);r.onupgradeneeded=()=>r.result.createObjectStore(S,{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error||new Error('เปิดฐานข้อมูลไม่ได้'))}));
const tx=async(mode,fn)=>{const d=await db();return new Promise((ok,no)=>{const t=d.transaction(S,mode);const q=fn(t.objectStore(S));t.oncomplete=()=>ok(q&&q.result);t.onerror=e=>no(e.target.error||new Error('IndexedDB error'));t.onabort=()=>no(t.error||new Error('IndexedDB abort'))})};
export const getAll=async()=>(await tx('readonly',s=>s.getAll())).map(({data,...r})=>({...r,blob:new Blob([data],{type:r.type||'audio/mpeg'})}));
export const add=async l=>{const rows=[];for(const {blob,...m} of l)rows.push({...m,data:await blob.arrayBuffer()});return tx('readwrite',s=>{rows.forEach(r=>s.put(r))})};
export const patch=l=>tx('readwrite',s=>{l.forEach(m=>{const r=s.get(m.id);r.onsuccess=()=>{if(r.result)s.put({...r.result,...m})}})});
export const del=id=>tx('readwrite',s=>s.delete(id));
// Swap the whole playlist in one transaction: if saving fails, the old one stays.
export const replaceAll=async l=>{const rows=[];for(const {blob,...m} of l)rows.push({...m,data:await blob.arrayBuffer()});return tx('readwrite',s=>{s.clear();rows.forEach(r=>s.put(r))})};
export const clear=()=>tx('readwrite',s=>s.clear());
export const persist=async()=>{try{return await navigator.storage.persist()}catch{return false}};
