/* Sound: beeps and the spoken cues. st.sound: 0 voice + beeps, 1 beeps only, 2 silent. */
import { st } from "../store.js";

let AC=null;
function ctx(){
  try{
    if (!AC){
      AC = new (window.AudioContext||window.webkitAudioContext)();
    }
    if (AC.state!=="running") AC.resume();
    return AC;
  }catch(e){ return null; }
}
/* any tap is a chance to revive a context iOS put to sleep */
["pointerdown","touchend","click"].forEach(ev=>document.addEventListener(ev, ()=>{ if (AC && AC.state!=="running") AC.resume(); }, {passive:true, capture:true}));
document.addEventListener("visibilitychange", ()=>{ if (!document.hidden && AC && AC.state!=="running") AC.resume(); });
/* ---- The sounds. Each cue is notes: [voice, frequency, seconds, volume, start]. Voices are struck wood (the
   countdown), a chime, and breath (air, for the inhale and exhale: no note, just a swell that rises or falls).
   Every cue is rendered once, here, and both ways of playing it use that. ---- */
const CUE_SPEC = {
  tick:  [["wood",587,.30,.50,0]],                                  /* 3 .. 2 .. 1 */
  go:    [["chime",880,1.1,.34,0],["chime",1319,1.0,.20,.02],["wood",880,.25,.30,0]],
  setEnd:[["chime",784,.8,.26,0],["chime",587,1.1,.26,.17]],        /* two notes down */
  step:  [["wood",880,.25,.24,0]],                                  /* quiet move-on */
  hold:  [["wood",440,.26,.34,0]],                                  /* the last seconds of a hold */
  hard:  [["wood",784,.25,.42,0],["wood",1047,.30,.42,.13]],
  easy:  [["wood",784,.25,.32,0],["wood",587,.30,.32,.13]],
  inhale:[["breath",1,2.6,.62,0]],
  exhale:[["breath",-1,3.2,.58,0]],
  breath:[["breath",1,2.1,.55,0],["breath",-1,2.6,.52,2.2]],        /* a pose held for one whole breath */
  move:  [["wood",523,.18,.14,0]],
  finish:[["chime",659,1.2,.26,0],["chime",784,1.2,.26,.16],["chime",1047,1.6,.28,.32]]
};
const SR=22050;
/* partials of a struck bar and of a chime: [times the note, loudness, how fast it dies] */
const PARTIALS = {wood:[[1,1,7],[3.93,.28,22],[9.2,.10,45]], chime:[[1,1,4.2],[2,.34,6],[3.01,.14,9],[5.4,.05,16]]};
function strike(buf, voice, f, d, v, when){
  const s0=Math.floor(when*SR), n=Math.floor(d*SR);
  for (let i=0;i<n && s0+i<buf.length;i++){
    const t=i/SR; let x=0;
    for (const [m,a,k] of PARTIALS[voice]) if (f*m<SR/2) x+=a*Math.sin(2*Math.PI*f*m*t)*Math.exp(-k*t);
    buf[s0+i] += x*v*Math.min(1,t/.003)*Math.min(1,(n-i)/(.03*SR));
  }
}
/* air: noise through two resonances that open on the way in and close on the way out */
function breathe(buf, dir, d, v, when){
  const s0=Math.floor(when*SR), n=Math.floor(d*SR); let seed=7, l1=0,b1=0,l2=0,b2=0;
  for (let i=0;i<n && s0+i<buf.length;i++){
    const p=i/n; seed=(seed*16807)%2147483647; const w=seed/1073741823-1;
    const open = dir>0 ? p : 1-p, f1=420+520*open, f2=1100+1300*open;
    const k1=2*Math.sin(Math.PI*f1/SR), k2=2*Math.sin(Math.PI*f2/SR);
    l1+=k1*b1; b1+=k1*(w-l1-.42*b1); l2+=k2*b2; b2+=k2*(w-l2-.5*b2);
    /* in: swells late. out: comes quickly, then trails away */
    const env = dir>0 ? Math.sin(Math.PI*Math.pow(p,1.35)) : Math.sin(Math.PI*Math.pow(p,.55));
    buf[s0+i] += (b1*.62+b2*.30)*env*env*v;
  }
}
function render(notes){
  const buf=new Float32Array(Math.ceil(SR*(Math.max(...notes.map(x=>x[4]+x[2]))+.03)));
  notes.forEach(([voice,f,d,v,when])=> voice==="breath" ? breathe(buf,f,d,v,when) : strike(buf,voice,f,d,v,when));
  return buf;
}
/* ---- Media-element cues. iOS mutes Web Audio with the ring/silent switch
   and suspends it whenever speech plays; <audio> elements don't have either
   problem. Each cue is a WAV played from a small pool. ---- */
function wavOf(buf){
  const n=buf.length, ab=new ArrayBuffer(44+n*2), dv=new DataView(ab), w=(o,str)=>{ for(let i=0;i<str.length;i++) dv.setUint8(o+i,str.charCodeAt(i)); };
  w(0,"RIFF"); dv.setUint32(4,36+n*2,true); w(8,"WAVE"); w(12,"fmt "); dv.setUint32(16,16,true); dv.setUint16(20,1,true); dv.setUint16(22,1,true);
  dv.setUint32(24,SR,true); dv.setUint32(28,SR*2,true); dv.setUint16(32,2,true); dv.setUint16(34,16,true); w(36,"data"); dv.setUint32(40,n*2,true);
  for(let i=0;i<n;i++){ const v=Math.max(-1,Math.min(1,buf[i])); dv.setInt16(44+i*2, v*32767, true); }
  return URL.createObjectURL(new Blob([ab],{type:"audio/wav"}));
}
const SOUND={}; Object.keys(CUE_SPEC).forEach(k=>SOUND[k]=render(CUE_SPEC[k]));
/* the fallback, when a media element won't play: the same sound through Web Audio */
function playBuffer(k){
  if (st.sound===2) return;
  const a=ctx(); if (!a) return;
  const b=a.createBuffer(1, SOUND[k].length, SR); b.getChannelData(0).set(SOUND[k]);
  const s=a.createBufferSource(); s.buffer=b; s.connect(a.destination); s.start();
}
const POOL={}, POOL_N=3; let poolIx={}, unlocked=false;
try{ for (const k in SOUND){ const url=wavOf(SOUND[k]); POOL[k]=[]; poolIx[k]=0;
  for(let i=0;i<POOL_N;i++){ const a=new Audio(url); a.preload="auto"; a.setAttribute("playsinline",""); POOL[k].push(a); } } }catch(e){}
/* must run inside a tap: plays every element once, muted, so iOS lets it play later on its own */
/* "transient" = short sounds over other audio: your music dips for a beep and comes back.
   Only called from Start, Resume and Test sound, never from an ordinary tap, so just
   opening the app leaves your music alone. */
export function unlockAudio(){
  try{ if (navigator.audioSession) navigator.audioSession.type="transient"; }catch(e){}
  if (unlocked) return; unlocked=true;
  for (const k in POOL) POOL[k].forEach(a=>{ a.muted=true; const p=a.play(); if (p&&p.then) p.then(()=>{ a.pause(); a.currentTime=0; a.muted=false; }).catch(()=>{ a.muted=false; unlocked=false; }); else { a.pause(); a.muted=false; } });
}
function playCue(k){
  if (st.sound===2) return;
  const list=POOL[k]; if (!list || !list.length){ playBuffer(k); return; }
  const a=list[poolIx[k]++ % list.length];
  try{ a.muted=false; a.currentTime=0; const p=a.play(); if (p&&p.catch) p.catch(()=>{ playBuffer(k); }); }catch(e){ playBuffer(k); }
}
export const CUE = {}; Object.keys(CUE_SPEC).forEach(k=>CUE[k]=()=>playCue(k));

export function say(text){
  if (st.sound!==0 || !("speechSynthesis" in window)) return;
  try{
    speechSynthesis.cancel();
    const u=new SpeechSynthesisUtterance(text);
    /* iOS hands the audio session to speech and leaves Web Audio suspended */
    u.onend = u.onerror = ()=>{ if (AC && AC.state!=="running") AC.resume(); };
    speechSynthesis.speak(u);
  }catch(e){}
}
/* stop talking */
export const hush = () => { if ("speechSynthesis" in window) speechSynthesis.cancel(); };
