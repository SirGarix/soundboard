// 'pause' events are queued, so one from our own pause() can arrive after play() restarted the same element: the e.paused check ignores those stale events.
// Two HTMLAudioElements (A/B): current plays, the other preloads the next track. Created once, reused.
const load=(el,t)=>{if(el.dataset.tid!==t.id){el.src=t.url;el.dataset.tid=t.id;el.load()}};
export class Engine extends EventTarget{
 constructor(){super();this.tracks=[];this.cur=-1;this.nMain=0;this.mainCur=-1;this.pending=false;this.slot=0;this.status='STOPPED';this.tok=0;
  this.els=[0,1].map(()=>{const e=new Audio();e.preload='auto';e.setAttribute('playsinline','');
   e.onended=()=>this._end(e);e.onerror=()=>this._err(e);
   e.onpause=()=>{if(e===this.el&&this.status==='PLAYING'&&!e.ended&&e.paused){this.set('PAUSED');this.emit('error',{msg:'เสียงถูกหยุดโดยระบบ (สายเรียกเข้า/อุปกรณ์เสียง) กด PLAY'})}};return e});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)this.emit('state')})}
 emit(t,d){this.dispatchEvent(new CustomEvent(t,{detail:d}))}
 set(s){this.status=s;this.emit('state')}
 get el(){return this.els[this.slot]}
 pos(){return this.el.currentTime||0}
 dur(){const d=this.el.duration;return isFinite(d)?d:0}
 setTracks(l,n){const id=this.tracks[this.cur]?.id,mid=this.tracks[this.mainCur]?.id;this.tracks=l;this.nMain=n??l.length;this.cur=id?l.findIndex(t=>t.id===id):-1;this.mainCur=mid?l.findIndex(t=>t.id===mid):-1;if(this.status!=='STOPPED')this.preloadNext();this.emit('state')}
 preloadNext(){const i=this.nextMain(),t=i<this.nMain?this.tracks[i]:null;if(!t)return;const o=this.els[1-this.slot];if(o.dataset.tid!==t.id){o.pause();load(o,t)}}
 select(i){if(!this.tracks[i])return;this.stop();this.cur=i;if(i<this.nMain)this.mainCur=i;load(this.el,this.tracks[i]);this.preloadNext();this.pending=true;this.emit('state')}
 // NOTE: must be called synchronously from a tap handler (iOS requires user gesture for play()).
 async play(i){const t=this.tracks[i];if(!t)return false;const my=++this.tok;this.pending=false;this.status='STOPPED';this.els.forEach(e=>e.pause());
  let k=this.els.findIndex(e=>e.dataset.tid===t.id);if(k<0)k=1-this.slot;this.slot=k;this.cur=i;if(i<this.nMain)this.mainCur=i;const el=this.el;load(el,t);try{el.currentTime=0}catch{}
  this.set('PLAYING');
  try{await el.play()}catch(e){if(my!==this.tok)return false;this.set('STOPPED');this.emit('error',{msg:`เล่น "${t.name}" ไม่ได้ (${e.name})`});return false}
  if(my===this.tok)this.preloadNext();return true}
 pause(){if(this.status!=='PLAYING')return;this.status='PAUSED';this.el.pause();this.emit('state')}
 async resume(){if(this.status!=='PAUSED')return;const my=++this.tok;this.set('PLAYING');try{await this.el.play()}catch(e){if(my!==this.tok)return;this.set('PAUSED');this.emit('error',{msg:`เล่นต่อไม่ได้ (${e.name})`})}}
 stop(){this.tok++;this.status='STOPPED';this.els.forEach(e=>e.pause());try{this.el.currentTime=0}catch{}this.emit('state')}
 stopAll(){this.stop();this.els.forEach(e=>{try{e.currentTime=0}catch{}})}
 nextMain(){if(this.pending&&this.status==='STOPPED'&&this.cur>=0&&this.cur<this.nMain)return this.cur;return(this.cur>=0&&this.cur<this.nMain?this.cur:this.mainCur)+1}
 next(){const i=this.nextMain();if(i>=this.nMain){this.emit('error',{msg:'นี่คือเพลงสุดท้ายแล้ว',info:true});return false}return this.play(i)}
 _end(e){if(e!==this.el)return;this.status='STOPPED';this.emit('state');this.emit('ended',{last:this.cur===this.nMain-1,dance:this.cur>=this.nMain})}
 _err(e){const t=this.tracks.find(x=>x.id===e.dataset.tid);if(!t)return;if(e===this.el&&this.status!=='STOPPED')this.set('STOPPED');this.emit('error',{msg:`ไฟล์เสียงมีปัญหา: "${t.name}"`,id:t.id})}
}
