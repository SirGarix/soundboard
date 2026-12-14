// Stage visuals: spinning disc + "scales" mixer (vanilla port of the music-player widget).
// Purely visual: reads engine state, never touches audio (no AnalyserNode, so background/lock-screen playback stays safe).
const NS='http://www.w3.org/2000/svg',$=s=>document.querySelector(s);
const COLS=10,ROWS=10,SPIN_MAX=.4375,BURST=620;
const sineOut=x=>Math.sin(x*Math.PI/2),sineIn=x=>1-Math.cos(x*Math.PI/2),sineInOut=x=>-(Math.cos(Math.PI*x)-1)/2,lerp=(a,b,t)=>a+(b-a)*t;
const A_DUR=1.5,A_TO=11,A_STEP=3/(COLS-1),B_DUR=1,S_FROM=.133,S_TO=.8;
const mod=(x,p)=>((x%p)+p)%p;
function colY(t,c){const l=t-c*A_STEP,p=A_DUR*2,y=mod(l,p);return A_TO*sineInOut(y<A_DUR?y/A_DUR:1-(y-A_DUR)/A_DUR)}
function circ(t,c,r){const f=r/ROWS,yF=lerp(77,-77,f),yT=lerp(c,-c,f),p=B_DUR*2,y=mod(t-c/COLS,p),e=y<B_DUR?sineOut(y/B_DUR):sineIn(1-(y-B_DUR)/B_DUR);return[lerp(yF,yT,e),lerp(S_FROM,S_TO,e)]}

export function initStageFx(eng){
 const spin=$('#spin'),svg=$('#scales'),card=$('#card'),hole=$('#holeTxt');
 if(!spin||!svg||!card)return;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 // build the 10x10 circle grid
 const mask=document.createElementNS(NS,'mask');mask.id='sx-mask';
 const mr=document.createElementNS(NS,'rect');mr.setAttribute('width',10);mr.setAttribute('height',10);mr.setAttribute('fill','#fff');mask.append(mr);svg.append(mask);
 const cols=[],cs=[],all=document.createElementNS(NS,'g');all.id='sx-all';svg.append(all); // right-hand copy mirrors this group
 for(let c=0;c<COLS;c++){const g=document.createElementNS(NS,'g');cols.push(g);cs.push([]);
  for(let r=0;r<ROWS;r++){const rg=document.createElementNS(NS,'g');rg.setAttribute('mask','url(#sx-mask)');rg.setAttribute('transform',`translate(0 ${r*10})`);
   const ci=document.createElementNS(NS,'circle');ci.setAttribute('cx',5);ci.setAttribute('cy',5);ci.setAttribute('r',5);ci.style.transformBox='fill-box';ci.style.transformOrigin='center';
   rg.append(ci);g.append(rg);cs[c].push(ci)}
  all.append(g)}
 let t=50,rot=0,vel=0,last=0,raf=0,prev=eng.cur;const burst={on:false,from:0,start:0,pend:false};
 function drawScales(){for(let c=0;c<COLS;c++){cols[c].style.transform=`translate(${c*10}px,${colY(t,c)}px)`;for(let r=0;r<ROWS;r++){const[y,s]=circ(t,c,r);cs[c][r].style.transform=`translateY(${y}px) scale(${s})`}}}
 function frame(now){raf=0;const dt=last?Math.min(now-last,64):16.7;last=now;const k=dt/16.7,playing=eng.status==='PLAYING';
  if(playing){t+=dt/1000;vel+=(SPIN_MAX-vel)*Math.min(1,.2*k)}else{vel*=Math.pow(.96,k);if(vel<.001)vel=0}
  rot+=vel*k;
  if(burst.pend){burst.start=now;burst.pend=false;burst.on=true}
  let b=0;if(burst.on){const x=(now-burst.start)/BURST;if(x>=1)burst.on=false;else b=burst.from*Math.pow(1-x,3)}
  if(card.offsetParent){spin.style.transform=`rotate(${rot+b}deg)`;drawScales()}
  if(playing||vel>0||burst.on)raf=requestAnimationFrame(frame);else last=0}
 const kick=()=>{if(!reduce&&!raf){last=0;raf=requestAnimationFrame(frame)}};
 function onState(){
  const dance=eng.nMain>0&&eng.cur>=eng.nMain;
  card.classList.toggle('is-playing',eng.status==='PLAYING');card.classList.toggle('is-dance',dance);
  hole.textContent=eng.cur<0?'\u2014':dance?'\u2605':String(eng.cur+1);
  if(prev!==eng.cur){const dir=eng.cur>prev?'next':'prev',first=prev<0;prev=eng.cur;
   if(!first&&!reduce){burst.from=dir==='prev'?360:-360;burst.pend=true;
    for(const el of[$('#title'),$('#up')]){el.style.setProperty('--dx',(dir==='next'?14:-14)+'px');el.classList.remove('ti-enter');void el.offsetWidth;el.classList.add('ti-enter')}}}
  kick()}
 eng.addEventListener('state',onState);
 document.querySelectorAll('nav button').forEach(b=>b.addEventListener('click',()=>setTimeout(()=>{drawScales();kick()},0)));
 drawScales();onState();
}
