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
/* ---- The sounds, picked by ear on a test page (Dec 25). Plain notes, each always meaning one thing, and none of
   them slides or hisses: sirens and waves were both tried for the breath. Each cue is notes: [frequency, seconds,
   volume, start, voice]. A "blip" hits hard, a "bell" is soft, a "soft" a little fuller, and "deep" is the long
   low bell for the breath: its overtones carry it, as a phone's speaker can hardly play the note itself.
   Every cue is rendered once, here, and both ways of playing it use that. ---- */
const IN=131, OUT=98;
const breathNote = (f, secs) => [[f, secs, .0914, 0, "deep"]];
const CUE_SPEC = {
  tick:  [[760,.085,.20,0,"blip"]],                                 /* 3 .. 2 .. 1 */
  go:    [[1180,.50,.24,0,"blip"],[1770,.50,.08,.004,"bell"]],      /* beeeeep */
  half:  [[440,.30,.10,0,"soft"],[330,.45,.10,.20,"soft"]],         /* halfway: two, higher then lower */
  setEnd:[[330,.35,.112,0,"soft"],[294,.40,.112,.20,"soft"],[262,1.3,.112,.45,"soft"]],   /* three small steps down, home */
  step:  [[880,.10,.10,0,"bell"]],                                  /* quiet move-on */
  hold:  [[560,.07,.09,0,"bell"]],                                  /* the last seconds of a hold */
  hard:  [[990,.14,.18,0,"blip"]],
  easy:  [[600,.14,.14,0,"bell"]],
  move:  [[700,.06,.05,0,"bell"]],
  finish:[[659,.18,.16,0,"bell"],[988,.45,.16,.17,"bell"]],
  /* a breath that's one movement (5 s), and half of a counted one (4 s) */
  inhale:breathNote(IN,4.6), exhale:breathNote(OUT,4.6), inhale4:breathNote(IN,3.6), exhale4:breathNote(OUT,3.6)
};
/* each voice: its overtones, how long it takes to sound, how fast it dies away, and the fade at its very end */
const VOICE={ blip:{over:[.16,.12], att:.004, die:4.6}, bell:{over:[], att:.02, die:4.6}, soft:{over:[.18], att:.02, die:4.6},
  deep:{over:[.7,.5,.3,.15], att:.06, die:1.7, end:.4} };
const SR=22050, TAU=2*Math.PI;
function note(buf, [f,d,v,when,voice]){
  const {over, att, die, end=.004}=VOICE[voice], s0=Math.floor(when*SR), n=Math.floor(d*SR);
  for (let i=0;i<n && s0+i<buf.length;i++){
    const t=i/SR, ph=TAU*f*t; let x=Math.sin(ph); over.forEach((o,k)=>{ x+=o*Math.sin((k+2)*ph); });
    buf[s0+i]+=x*v*3.4*(t<att ? t/att : Math.exp(-die*(t-att)/Math.max(.01,d-att)))*Math.min(1,(d-t)/end);
  }
}
/* turned down if it would go past full, which distorts */
function render(notes){
  const buf=new Float32Array(Math.ceil(SR*(Math.max(...notes.map(x=>x[3]+x[1]))+.04)));
  notes.forEach(x=>note(buf, x));
  const top=buf.reduce((m,x)=>Math.max(m,Math.abs(x)),0); return top>.95 ? buf.map(x=>x*.95/top) : buf;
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
/* must run inside a tap: plays every element once, muted, so iOS lets it play later on its own. Then each is
   paused, so a cue that comes in the middle of it waits (primed): the first tick used to be cut off. */
/* "transient" = short sounds over other audio: your music dips for a beep and comes back.
   Only called from Start, Resume and Test sound, never from an ordinary tap, so just
   opening the app leaves your music alone. */
let primed=null;
export function unlockAudio(){
  try{ if (navigator.audioSession) navigator.audioSession.type="transient"; }catch(e){}
  if (unlocked) return primed||Promise.resolve();
  unlocked=true;
  const one = async a => { a.muted=true; try{ await a.play(); a.pause(); a.currentTime=0; }catch(e){ unlocked=false; } a.muted=false; };
  const all=Promise.race([Promise.all(Object.values(POOL).flat().map(one)), new Promise(r=>setTimeout(r,1000))]).then(()=>{ if (primed===all) primed=null; });
  return primed=all;
}
function playCue(k){
  if (st.sound===2) return;
  if (primed) primed.then(()=>playNow(k)); else playNow(k);
}
function playNow(k){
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
