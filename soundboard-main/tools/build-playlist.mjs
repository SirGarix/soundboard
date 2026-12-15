// สร้าง audio/playlist.json จากชื่อไฟล์ในโฟลเดอร์ audio
//   รันเอง:  node tools/build-playlist.mjs
// ตั้งชื่อไฟล์:
//   เพลงประกอบ  ->  "1 (เก็บมะม่วง).m4a", "2 (กริ่ง).m4a"   (เลขคืออันดับ, ในวงเล็บคือชื่อที่แสดง)
//   เพลงเต้น    ->  "dance (ชื่อ).m4a", "dance2 (ชื่อ).m4a"
import {readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {join,dirname} from 'node:path';

const dir=join(dirname(fileURLToPath(import.meta.url)),'..','audio');
const AUDIO=/\.(mp3|m4a|wav|aac)$/i;

// ต้องตรงกับ parseName ใน js/app.js
function parse(file){
 const b=file.replace(/\.[^.]+$/,'').normalize('NFC').trim();
 const m=b.match(/^(dance)?\s*(\d*)\s*(?:[(（](.+)[)）])?\s*$/i);
 const lead=b.match(/^\d+/),dance=/^dance/i.test(b);
 if(!m)return{kind:dance?'dance':'main',num:lead?+lead[0]:Infinity,name:b};
 const num=m[2]?+m[2]:(m[1]?1:Infinity);
 const name=(m[3]||'').trim()||(m[1]?(num>1?'เพลงเต้น '+num:'เพลงเต้น'):m[2]?'ฉาก '+m[2]:b);
 return{kind:m[1]?'dance':'main',num,name}}

const rows=readdirSync(dir).filter(f=>AUDIO.test(f)).map(file=>{
 const buf=readFileSync(join(dir,file)),p=parse(file);
 return{file,kind:p.kind,num:p.num,name:p.name,size:buf.length,hash:createHash('sha1').update(buf).digest('hex').slice(0,10)}});

const by=(a,b)=>a.num-b.num||a.file.localeCompare(b.file,'th');
const out=[...rows.filter(r=>r.kind==='main').sort(by),...rows.filter(r=>r.kind==='dance').sort(by)]
 .map(({num,...r},i,arr)=>({...r,order:arr.slice(0,i).filter(x=>x.kind===r.kind).length}));

const seen={};for(const r of rows){const k=r.kind+r.num;if(r.num!==Infinity&&seen[k])console.warn(`⚠ เลขอันดับซ้ำ: "${seen[k]}" กับ "${r.file}"`);seen[k]=r.file}
for(const r of rows)if(r.num===Infinity&&r.kind==='main')console.warn(`⚠ "${r.file}" ไม่มีเลขอันดับนำหน้า จะไปอยู่ท้ายสุด`);

writeFileSync(join(dir,'playlist.json'),JSON.stringify(out,null,1)+'\n');
console.log(`playlist.json: ${out.length} ไฟล์`);for(const r of out)console.log(` ${r.kind==='dance'?'D':r.order+1}\t${r.name}\t← ${r.file}`);
