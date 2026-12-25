/* The camera test page (film.html): the ring, the sounds and the camera all at once, two recordings (as the camera
   gives it, and redrawn upright), and what came of it in a form you can send. */
import { $, seg } from "./util/dom.js";
import { dkey } from "./util/time.js";
import { mountRing, setRing } from "./player/ring.js";
import { CUE, unlockAudio } from "./player/audio.js";
import { canFilm, openCamera, closeCamera, record, clipFile, saveClip } from "./player/camera.js";

const SECS=10, LEAD=3, ANGLES=[{id:"side", name:"The side"},{id:"front", name:"The front"}];
const T={facing:"user", angle:"side", stream:null, facts:{}, answers:{}, urls:[]};
const note = t => { $("fNote").textContent=t; };
const wait = ms => new Promise(r=>setTimeout(r,ms));
const only = id => ["fSetup","fStage","fDone"].forEach(x=>{ $(x).hidden = x!==id; });

const pickers=()=>{
  seg($("fFacing"), [{id:"user", name:"Screen side"},{id:"environment", name:"Back"}], T.facing, id=>{ T.facing=id; pickers(); });
  seg($("fAngle"), ANGLES, T.angle, id=>{ T.angle=id; pickers(); });
};
async function open(){
  note(""); $("fGo").disabled=true;
  try{
    T.stream=await openCamera($("fVid"), T.facing);
    const v=$("fVid"), s=T.stream.getVideoTracks()[0].getSettings();
    Object.assign(T.facts, {camera:T.facing==="user"?"screen side":"back", angle:T.angle, "picture on screen":`${v.videoWidth} x ${v.videoHeight}`, "camera says":`${s.width} x ${s.height}, ${Math.round(s.frameRate||0)} a second`});
    only("fStage"); $("fStage").classList.add("aim"); $("fBox").classList.toggle("mirror", T.facing==="user");
    $("fTag").textContent=`From the ${T.angle}`; $("fStart").hidden=false;
  }catch(e){
    T.facts["camera error"]=`${e.name}: ${e.message}`;
    note(e.name==="NotAllowedError" ? "The camera was refused. Allow it in Settings, Apps, Safari, Camera, then try again." : `The camera didn't open (${e.name}). Screenshot this.`);
  }
  $("fGo").disabled=false;
}
/* the ring for some seconds, with the longest stall between frames: a slow phone shows up here */
function count(secs, word, phase, each){
  const lap={id:`${word} ${performance.now()}`, phase};
  return new Promise(done=>{
    const t0=performance.now(); let last=t0, stall=0, said=-1;
    const f=now=>{
      stall=Math.max(stall, now-last); last=now; const t=(now-t0)/1000, left=Math.ceil(secs-t);
      setRing($("fRing"), t/secs, lap); $("fNum").textContent=Math.max(0,left); $("fWord").textContent=word;
      if (left!==said && left>0){ said=left; each(left); }
      if (t<secs) requestAnimationFrame(f); else done(Math.round(stall));
    }; requestAnimationFrame(f);
  });
}
async function take(upright, word){
  await count(LEAD, "Get set", "count", ()=>CUE.tick());
  CUE.go(); const rec=record($("fVid"), {upright}); $("fBox").classList.add("on"); $("fTag").textContent="Recording";
  const stall=await count(SECS, word, "work", left=>{ if (left<=3) CUE.tick(); else if (left===9) CUE.inhale4(); else if (left===5) CUE.half(); });
  const clip=await rec.stop(); CUE.setEnd(); $("fBox").classList.remove("on"); $("fTag").textContent=`From the ${T.angle}`;
  return {...clip, stall};
}
/* the clip's own shape: a tall picture saved wide is the sideways bug */
function sizeOf(url){ return new Promise(ok=>{ const v=document.createElement("video"); v.muted=true; v.playsInline=true; v.preload="metadata"; const end=x=>ok(x);
  v.onloadedmetadata=()=>end({w:v.videoWidth, h:v.videoHeight, d:v.duration}); v.onerror=()=>end(null); setTimeout(()=>end(null),6000); v.src=url; }); }
async function run(){
  $("fStart").hidden=true; $("fStage").classList.remove("aim"); T.clips=[]; T.answers={};
  let lock=null; try{ lock=await navigator.wakeLock.request("screen"); }catch(e){ T.facts["screen stay on"]="no"; }
  const tall=$("fVid").videoHeight>=$("fVid").videoWidth;
  for (const [k,up] of [["Clip 1",false],["Clip 2",true]]){
    try{
      const c=await take(up, k); c.name=k; c.url=URL.createObjectURL(c.blob); T.urls.push(c.url);
      const s=await sizeOf(c.url); c.side = s && s.w ? (s.h>=s.w)!==tall : null; T.clips.push(c);
      T.facts[k]=`${c.type}, ${(c.blob.size/1e6).toFixed(1)} MB, ${s ? `${s.w} x ${s.h}, ${isFinite(s.d)?s.d.toFixed(1)+" s":"length unknown"}` : "won't play back"}, longest stall ${c.stall} ms${c.side?", SIDEWAYS":""}`;
    }catch(e){ T.facts[k]=`failed, ${e.name}: ${e.message}`; $("fBox").classList.remove("on"); }
    await wait(500);
  }
  closeCamera(T.stream); $("fVid").srcObject=null; if (lock) lock.release().catch(()=>{});
  results();
}
const ask = (id, key, names) => { const paint=()=>seg($(id), names.map(n=>({id:n,name:n})), T.answers[key], v=>{ T.answers[key]=v; paint(); }); paint(); };
function results(){
  only("fDone"); const box=$("fClips"); box.innerHTML="";
  T.clips.forEach(c=>{
    const d=document.createElement("div"), v=document.createElement("video"), row=document.createElement("div"), ok=document.createElement("button"), sv=document.createElement("button");
    d.className="fclip"; v.src=c.url; v.controls=true; v.muted=true; v.playsInline=true; row.className="fpick";
    ok.type=sv.type="button"; ok.textContent=`${c.name} is right`; ok.setAttribute("aria-pressed","false");
    ok.onclick=()=>{ c.ok=!c.ok; ok.setAttribute("aria-pressed", String(!!c.ok)); };
    const file=clipFile(c, "Camera test", `${T.angle} ${c.name.slice(-1)}`, dkey(new Date()));
    sv.textContent="Save"; sv.onclick=async()=>{ try{ const r=await saveClip(file); T.facts[`${c.name} save`]=r; note(r==="none" ? "No share menu here for videos." : r==="saved" ? "Check Photos for it." : ""); }catch(e){ T.facts[`${c.name} save`]=`${e.name}: ${e.message}`; note(`Saving failed (${e.name}).`); } };
    row.append(ok, sv); d.append(v, row); box.append(d);
  });
  if (!T.clips.length) note("Nothing was recorded. Send the results anyway: they say why.");
  ask("fSound","countdown sounds",["Normal","Quieter","Gone"]); ask("fSaved","saved to Photos",["Yes","No"]);
}
function report(){
  const good=(T.clips||[]).filter(c=>c.ok).map(c=>c.name).join(" and ")||"not said";
  const facts={...T.facts, "right way up":good, ...T.answers, "home-screen app":String(!!navigator.standalone || matchMedia("(display-mode: standalone)").matches), phone:navigator.userAgent};
  return "The Series: camera test\n"+Object.entries(facts).map(([k,v])=>`${k}: ${v}`).join("\n");
}
async function send(){
  const text=report();
  try{ if (navigator.share){ await navigator.share({text}); return; } await navigator.clipboard.writeText(text); note("Copied. Paste it into the chat."); }
  catch(e){ if (e.name!=="AbortError") note(text); }
}
mountRing($("fRing")); pickers();
$("fGo").onclick=()=>{ unlockAudio(); open(); }; $("fStart").onclick=()=>{ unlockAudio(); run(); }; $("fShare").onclick=send;
$("fRetry").onclick=()=>{ T.urls.splice(0).forEach(u=>URL.revokeObjectURL(u)); T.facts={}; note(""); only("fSetup"); };
if (!canFilm()){ $("fGo").disabled=true; note("This browser can't record video. Send me a screenshot of this."); }
