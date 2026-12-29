/* Film a set, to watch your form back: get in frame (the clock waits), the camera takes the figure's place in the ring
   while you lift, and the clip comes up on your rest, to save to Photos or throw away.
     Film (the cue card) -> aim() -> begin() -> roll() at GO -> cut() as the set ends -> review()
   A clip lives only here, until you save it or throw it away: nothing is kept in the app's data. */
import { $, seg, icon, fitLine } from "../util/dom.js";
import { on } from "../util/bus.js";
import { today } from "../util/time.js";
import { showing } from "../util/screens.js";
import { ICONS } from "../data/options.js";
import { cuesFor, ANGLE } from "../data/guide.js";
import { isLead } from "../engine/steps.js";
import { P } from "./state.js";
import { canFilm, openCamera, closeCamera, record, clipFile, saveClip } from "./camera.js";
import { hold } from "./sheet.js";
import { setRun, startIn } from "./session.js";

const WALK=10;      /* seconds from Start to the first rep: you're at the phone */
const EARLY=1;      /* the recording starts this long before GO */
const READY=5;       /* the review makes way this long before the rest ends */
const ANGLES=[{id:"side", name:"Side"}, {id:"front", name:"Front"}];

/* mode: null | "aim" | "count" (walking back) | "rec". clips: the ones you haven't saved or thrown away, oldest first.
   picked: the angle you chose for a lift, which it keeps until the app reloads; until then, its best one (ANGLE) */
const F={mode:null, angle:"side", picked:{}, stream:null, rec:null, take:null, timer:0, clips:[], open:null, held:false, asked:0};
const step = () => P.steps[P.i];
const mss = s => Math.floor(s/60)+":"+String(s%60).padStart(2,"0");

/* ---------- the button on the cue card: Film on a set, Watch on a rest with a clip waiting ---------- */
function paintBtn(){
  const s=step(); if (!s) return;
  const what = F.mode ? null : s.unit && canFilm() ? "film" : s.isRest && F.clips.length ? "play" : null, b=$("lvFilm");
  b.hidden=!what; $("lvCueN").hidden=!!what; if (!what) return;
  b.innerHTML=icon(ICONS[what], 26); b.setAttribute("aria-label", what==="film" ? "Film this set" : "Watch your set");
  b.onclick = what==="film" ? aim : ()=>review(false);
}

/* ---------- the full-screen part: getting in frame, and watching it back ---------- */
function screen(mode, s, cues){
  $("filmView").dataset.mode=mode; $("filmView").hidden=false;
  $("fvName").textContent=s; fitLine($("fvName")); $("fvNote").textContent="";
  const ol=$("fvCues"); ol.innerHTML="";
  cues.forEach(c=>{ const li=document.createElement("li"); li.textContent=c; ol.appendChild(li); });
}
const hideScreen = () => { $("filmView").hidden=true; };

/* ---------- 1. in frame ---------- */
async function aim(){
  const s=step();
  F.mode="aim"; hold(true); screen("aim", s.name, (cuesFor(s)||[]).map(c=>c.c));
  F.angle=F.picked[s.name] || ANGLE[s.name] || F.angle;
  const angles=()=>seg($("fvAngle"), ANGLES, F.angle, id=>{ F.angle=F.picked[s.name]=id; angles(); }); angles();
  $("fvX").hidden=false; $("fvX").onclick=()=>{ off(); hideScreen(); hold(false); paintBtn(); };
  await camera();
}
/* open it, unless you've gone back by the time it does */
async function camera(){
  const n=++F.asked; $("fvGo").disabled=true; $("fvTag").textContent="Camera";
  try{
    const stream=await openCamera($("fvLive"), "user");
    if (n!==F.asked || F.mode!=="aim"){ closeCamera(stream); return; }
    F.stream=stream; $("fvGo").disabled=false;
  }catch(e){
    if (n!==F.asked) return;
    $("fvNote").textContent = e.name==="NotAllowedError" ? "The camera is off for this app. Allow it in Settings, Apps, Safari, Camera." : `The camera didn't open (${e.name}).`;
  }
}
/* the camera off, whatever it was doing */
function off(){
  F.asked++; clearInterval(F.timer); closeCamera(F.stream); F.stream=null; F.mode=null;
  $("fvLive").srcObject=null; $("lvCamV").srcObject=null; $("lvCam").hidden=true; $("player").classList.remove("filming");
}

/* ---------- 2. the set ---------- */
function begin(){
  const s=step(), v=$("fvLive"), box=$("lvCam"), pic=$("lvCamV");
  box.style.aspectRatio=`${v.videoWidth||3}/${v.videoHeight||4}`; box.classList.remove("on"); $("lvCamT").textContent="Camera";
  pic.muted=true; pic.srcObject=F.stream; pic.play().catch(()=>{});
  F.mode="count"; F.take={unit:s.unit, name:s.name, cues:(cuesFor(s)||[]).map(c=>c.c), label:[F.angle, s.set ? `set ${s.set}` : ""].filter(Boolean).join(", ")};
  F.stream.getVideoTracks().forEach(t=>{ t.onended=cut; });
  hideScreen(); box.hidden=false; $("player").classList.add("filming");
  hold(false); startIn(WALK);
  const lead = isLead(s.seq[0]) ? s.seq[0].t : 0;
  F.timer=setInterval(()=>{ if (F.mode==="count" && P.t>=lead-EARLY && P.gap<=EARLY) roll(); }, 100);
}
function roll(){
  clearInterval(F.timer);
  try{ F.rec=record($("lvCamV")); F.take.at=Date.now(); F.mode="rec"; $("lvCam").classList.add("on"); $("lvCamT").textContent="Filming"; }
  catch(e){ off(); paintBtn(); }
}
/* the set is over, or you left it: stop, and keep what there is */
async function cut(){
  if (F.mode==="count"){ off(); paintBtn(); return; }
  if (F.mode!=="rec") return;
  const rec=F.rec, take=F.take; F.rec=null; F.mode="saving";
  const secs=(Date.now()-take.at)/1000;
  let clip=null; try{ clip=await rec.stop(); }catch(e){ /* nothing usable */ }
  off();
  if (clip && clip.blob.size) F.clips.push({...take, secs, url:URL.createObjectURL(clip.blob), file:clipFile(clip, take.name, take.label, today()), shown:false});
  paintBtn(); offer();
}

/* ---------- 3. watching it back ---------- */
/* a new clip comes up by itself once: on a rest, which goes on under it; or, with no rest after the set, before
   whatever follows the lifting, and then the clock waits; or once the session is over */
function offer(){
  if (F.mode || F.open || !F.clips.length) return;
  if (!showing("player")){ review(false); return; }
  const s=step(); if (!s || s.unit || P.sheet || F.clips.every(c=>c.shown)) return;
  if (!s.isRest || s.dur-P.t>READY+3) review(!s.isRest);
}
function review(held){
  const c=F.clips.at(-1), v=$("fvPlay"), bar=$("fvBar"); if (!c) return;
  c.shown=true; F.open=c; F.held=held; if (held) hold(true);
  const over=!showing("player");   /* the session is over: the last chance to keep it */
  screen("play", c.name, c.cues); $("fvTag").textContent=c.label.replace(/^./, x=>x.toUpperCase());
  $("fvX").hidden=over; $("fvX").onclick=closeReview;
  const len = () => isFinite(v.duration) && v.duration>0 ? v.duration : c.secs;
  v.src=c.url; v.play().catch(()=>{});
  v.onclick=()=>{ if (v.paused) v.play().catch(()=>{}); else v.pause(); };
  v.ontimeupdate=()=>{ if (!F.drag) bar.value=String(1000*v.currentTime/len()); };
  bar.value="0"; bar.oninput=()=>{ F.drag=true; v.pause(); v.currentTime=len()*bar.value/1000; }; bar.onchange=()=>{ F.drag=false; };
  $("fvDrop").onclick=()=>done(c); $("fvSave").onclick=()=>keep(c);
  clearInterval(F.timer); restLeft(); F.timer=setInterval(restLeft, 250);
}
/* the rest goes on under it: how long is left, and out of the way in time for the next set */
function restLeft(){
  const s=step(), rest = showing("player") && !F.held && s && s.isRest, left = rest ? Math.ceil(s.dur-P.t) : 0;
  $("fvRest").hidden=!rest; $("fvRest").textContent = rest ? `Rest ${mss(Math.max(0,left))}` : "";
  if (rest && left<=READY && P.run) closeReview();
}
function closeReview(){
  if (!F.open) return;
  F.open=null; F.drag=false; clearInterval(F.timer); $("fvPlay").pause(); $("fvPlay").removeAttribute("src"); $("fvPlay").load(); hideScreen();
  if (F.held){ F.held=false; hold(false); }
  paintBtn();
}
function done(c){
  F.clips=F.clips.filter(x=>x!==c); closeReview(); URL.revokeObjectURL(c.url);
  offer();
}
/* the phone's own menu covers the app, so the rest waits for it */
async function keep(c){
  const ran=P.run && showing("player"); if (ran) setRun(false);
  try{
    const r=await saveClip(c.file);
    if (r==="none"){ const a=document.createElement("a"); a.href=c.url; a.download=c.file.name; a.click(); }
    if (r!=="closed") setTimeout(()=>done(c), r==="none" ? 500 : 0);
  }catch(e){ $("fvNote").textContent=`That didn't save (${e.name}). Try again.`; }
  if (ran && showing("player")) setRun(true);
}

export function initFilming(){
  $("fvGo").onclick=begin;
  on("step:started", ()=>{
    const s=step();
    if ((F.mode==="rec" || F.mode==="count") && s.unit!==F.take.unit) cut();
    if (F.open && s.unit) closeReview();
    paintBtn(); offer();
  });
  on("set:ended", cut);
  on("player:stopped", ()=>{ if (F.mode==="aim"){ off(); hideScreen(); } F.held=false; if (F.open) closeReview(); if (F.mode) cut(); else setTimeout(offer, 0); });
  /* out of sight, the phone takes the camera back */
  document.addEventListener("visibilitychange", ()=>{
    if (document.hidden){ if (F.mode==="aim"){ closeCamera(F.stream); F.stream=null; } else cut(); }
    else if (F.mode==="aim") camera();
  });
}
