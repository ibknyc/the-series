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
/* ---- The sounds. The first set's notes, short and clean (they came back on Dec 24, after two days of wood
   blocks and chimes), with less of the buzz that made them sound like a game. Each cue is notes:
   [frequency, seconds, volume, start, voice, glides to]. A "blip" hits hard, a "bell" is soft, and a "breath" is
   the old breath note drawn out to the length of the breath, rising or falling, with some air in it.
   Every cue is rendered once, here, and both ways of playing it use that. ---- */
const IN=[330,494], OUT=[494,330];
const breathNote = ([f,to], secs) => [[f, secs, .062, 0, "breath", to]];
const CUE_SPEC = {
  tick:  [[760,.085,.20,0,"blip"]],                                 /* 3 .. 2 .. 1 */
  go:    [[1180,.50,.24,0,"blip"],[1770,.50,.08,.004,"bell"]],      /* beeeeep */
  setEnd:[[784,.16,.13,0,"bell"],[523,.34,.11,.11,"bell"]],         /* soft two notes, down */
  step:  [[880,.10,.10,0,"bell"]],                                  /* quiet move-on */
  hold:  [[560,.07,.09,0,"bell"]],                                  /* the last seconds of a hold */
  hard:  [[990,.14,.18,0,"blip"]],
  easy:  [[600,.14,.14,0,"bell"]],
  move:  [[700,.06,.05,0,"bell"]],
  finish:[[659,.18,.16,0,"bell"],[988,.45,.16,.17,"bell"]],
  /* a breath that's one movement (5 s), and half of a counted one (4 s) */
  inhale:breathNote(IN,4.7), exhale:breathNote(OUT,4.7), inhale4:breathNote(IN,3.8), exhale4:breathNote(OUT,3.8)
};
const SR=22050, TAU=2*Math.PI;
function note(buf, [f,d,v,when,voice,to]){
  const s0=Math.floor(when*SR), n=Math.floor(d*SR), att=voice==="blip"?.004:.02; let ph=0, seed=7, lo=0, bp=0;
  for (let i=0;i<n && s0+i<buf.length;i++){
    const t=i/SR, p=t/d; ph += TAU*(to ? f*Math.pow(to/f, p) : f)/SR;
    let x, env;
    if (voice==="breath"){
      /* two notes a hair apart, so it moves, an octave over them for a phone's speaker, and air */
      seed=(seed*16807)%2147483647; const w=seed/1073741823-1, k=2*Math.sin(Math.PI*(700+(to>f ? p : 1-p)*900)/SR);
      lo+=k*bp; bp+=k*(w-lo-.6*bp);
      x=.5*Math.sin(ph)+.4*Math.sin(ph*1.004)+.28*Math.sin(2*ph)+.3*bp;
      env=Math.pow(Math.sin(Math.PI*Math.pow(p, to>f ? 1.15 : .8)), 1.2);
    } else {
      x=voice==="blip" ? Math.sin(ph)+.16*Math.sin(2*ph)+.12*Math.sin(3*ph) : Math.sin(ph);
      env=t<att ? t/att : Math.exp(-4.6*(t-att)/Math.max(.01,d-att));
    }
    buf[s0+i]+=x*env*v*3.4*Math.min(1,(n-i)/(.004*SR));
  }
}
function render(notes){
  const buf=new Float32Array(Math.ceil(SR*(Math.max(...notes.map(x=>x[3]+x[1]))+.04)));
  notes.forEach(x=>note(buf, x)); return buf;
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
/* half a breath (breath.js): the sound that lasts as long as it does */
export const breathCue = b => CUE[(b.dir>0 ? "inhale" : "exhale")+(b.secs<4.5 ? "4" : "")]();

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
