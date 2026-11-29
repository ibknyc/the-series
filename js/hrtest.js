/* The heart rate test page (hr.html). Connects a strap, shows it big, and measures what live heart rate in
   the run view would depend on: readings a second, gaps, drops, and whether readings keep coming while the
   page is hidden (screen locked, another app open). "Share the results" sends a summary and every reading.
   Its own page, not part of the app's screens: nothing here is saved. */
import { $ } from "./util/dom.js";
import { fmtSecs } from "./util/format.js";
import { hrSupported, connectHR, rememberedHR } from "./util/heartRate.js";
import { hrBand, HR_BANDS } from "./data/cardio.js";

const T = {beats:[], away:[], hiddenAt:0, link:null, name:"", liveAt:0, lostAt:0, drops:[], rr:false, contact:null, extras:{}, err:""};
const WINDOW = 300, LO = 50, HI = 190;   /* the trace: the last 5 minutes, 50-190 bpm */

/* ---------- the strap ---------- */
function onBeat(h, at){
  T.beats.push({at, bpm:h.bpm, rr:h.rr, contact:h.contact});
  if (h.rr.length) T.rr=true;
  if (h.contact!==null) T.contact=h.contact;
  paint();
}
const STATE = {connecting:n=>`Connecting to ${n||"the strap"}…`, live:n=>`Live: ${n||"strap"}`,
  lost:()=>"Lost the strap. Trying again…", gone:()=>"Lost the strap. Tap Connect to try again."};
function onState(s, name){
  T.name=name||T.name; $("hrState").textContent=STATE[s](name);
  if (s==="live"){ if (!T.liveAt) T.liveAt=Date.now(); if (T.lostAt){ T.drops.push({at:T.lostAt, back:Date.now()-T.lostAt}); T.lostAt=0; } }
  if (s==="lost") T.lostAt=Date.now();
  if (s==="gone"){ T.drops.push({at:T.lostAt, back:null}); T.lostAt=0; T.link=null; }
  buttons(); stats();
}
async function connect(device){
  T.err="";
  try{ T.link = await connectHR({device, onBeat, onState}); }
  catch(e){
    T.link=null;
    /* closing the picker isn't a failure; anything else is worth reading */
    $("hrState").textContent = e.name==="NotFoundError" ? "No strap picked. Is Heart Rate Broadcast on?" : `Couldn't connect: ${e.name}. ${e.message}`;
    if (e.name!=="NotFoundError") T.err=`${e.name}: ${e.message}`;
  }
  buttons(); stats();
}
async function buttons(){
  const on=!!T.link;
  $("hrGo").hidden=on; $("hrStop").hidden=!on;
  const known=on ? [] : await rememberedHR();
  T.extras.getDevices = !!navigator.bluetooth.getDevices;
  $("hrAgain").hidden=!known.length;
  if (known.length){ $("hrAgain").textContent=`Reconnect to ${known[0].name||"the last strap"}`; $("hrAgain").onclick=()=>connect(known[0]); }
}

/* ---------- away: the screen locked, or another app in front ---------- */
document.addEventListener("visibilitychange", ()=>{
  if (document.hidden){ T.hiddenAt=Date.now(); return; }
  if (T.hiddenAt){ T.away.push({from:T.hiddenAt, to:Date.now()}); T.hiddenAt=0; }
  if ($("hrAwake").checked) keepAwake(true);
  paint();
});
const during = (a, b) => T.beats.filter(x=>x.at>a && x.at<=b).length;

/* ---------- keeping the screen on: the standard wake lock, and Bluefy's own switch if it has one ---------- */
async function keepAwake(on){
  try{ if (on && navigator.wakeLock){ T.lock = await navigator.wakeLock.request("screen"); T.extras.wakeLock="held"; }
       else if (!on && T.lock){ await T.lock.release(); T.lock=null; } }
  catch(e){ T.extras.wakeLock=`refused (${e.name})`; }
  if (!navigator.wakeLock) T.extras.wakeLock="not in this browser";
  const dim=navigator.bluetooth.setScreenDimEnabled;
  T.extras.dim = dim ? "found" : "not found";
  if (dim){ try{ dim.call(navigator.bluetooth, !on); }catch(e){ T.extras.dim=`found, refused (${e.name})`; } }
  stats();
}

/* ---------- the numbers ---------- */
function measure(){
  const b=T.beats, now=Date.now(), n=b.length;
  const away = [...T.away, ...(T.hiddenAt ? [{from:T.hiddenAt, to:now}] : [])];
  const inAway = (a, z) => away.some(w=>a<w.to && z>w.from);
  /* the gaps between readings on screen: the usual one is how often the strap sends */
  const gaps=[]; for (let k=1;k<n;k++) if (!inAway(b[k-1].at, b[k].at)) gaps.push(b[k].at-b[k-1].at);
  const sorted=[...gaps].sort((p,q)=>p-q), usual = sorted.length ? sorted[sorted.length>>1]/1000 : 0;
  const bpm=b.map(x=>x.bpm);
  return {n, usual, gap: gaps.length ? Math.max(...gaps)/1000 : 0, away, lo:Math.min(...bpm), hi:Math.max(...bpm),
    on: T.liveAt ? (now-T.liveAt)/1000 : 0};
}
function rows(){
  const m=measure(), R=[];
  R.push(["Strap", T.name || "Not connected yet"]);
  if (T.err) R.push(["Last error", T.err]);
  if (!m.n) return R;
  R.push(["Connected", fmtSecs(m.on)]);
  R.push(["Readings", m.usual ? `${m.n}, usually one every ${m.usual.toFixed(1)} s` : String(m.n)]);
  R.push(["Longest gap on screen", `${m.gap.toFixed(1)} s${m.gap<=3 ? " (fine)" : " (too long for live cues)"}`]);
  R.push(["Drops", T.drops.length ? T.drops.map(d=>d.back==null ? "gave up" : `back after ${fmtSecs(d.back/1000)}`).join(", ") : "none"]);
  m.away.forEach((w,k)=>{ const s=(w.to-w.from)/1000, got=during(w.from, w.to);
    R.push([`Away ${k+1}`, `${fmtSecs(s)}: ${got} readings of about ${Math.round(s/(m.usual||1))}`]); });
  R.push(["Range", `${m.lo}–${m.hi} bpm`]);
  R.push(["Time between beats (RR)", T.rr ? "sent" : "not sent"]);
  R.push(["Skin contact", T.contact===null ? "not reported" : T.contact ? "yes" : "no"]);
  R.push(["Reconnect without the picker", T.extras.getDevices ? "possible" : "not in this browser"]);
  if (T.extras.wakeLock) R.push(["Screen wake lock", T.extras.wakeLock]);
  if (T.extras.dim) R.push(["Bluefy screen-dim switch", T.extras.dim]);
  return R;
}
function stats(){
  $("hrStats").innerHTML="";
  rows().forEach(([k,v])=>{ const dt=document.createElement("dt"), dd=document.createElement("dd"); dt.textContent=k; dd.textContent=v; $("hrStats").append(dt, dd); });
}
function trace(){
  const now=Date.now(), from=now-WINDOW*1000, x=at=>((at-from)/(WINDOW*1000)*300).toFixed(1), y=v=>(90-(Math.min(HI,Math.max(LO,v))-LO)/(HI-LO)*90).toFixed(1);
  const lines=HR_BANDS.slice(0,-1).map(b=>`<line class="hr-grid" x1="0" x2="300" y1="${y(b.to)}" y2="${y(b.to)}"/>`).join("");
  /* a gap over 5 seconds breaks the line, so a dropout shows */
  const runs=[]; let run=[], prev=0;
  T.beats.filter(b=>b.at>=from).forEach(b=>{ if (prev && b.at-prev>5000){ runs.push(run); run=[]; } run.push(`${x(b.at)},${y(b.bpm)}`); prev=b.at; });
  runs.push(run);
  $("hrTrace").innerHTML = lines + runs.filter(r=>r.length).map(r=>`<polyline points="${r.join(" ")}"/>`).join("");
}
function paint(){
  const last=T.beats[T.beats.length-1], fresh = last && Date.now()-last.at<5000;
  const band = fresh ? hrBand(last.bpm) : null;
  $("hrBpm").textContent = fresh ? last.bpm : "--";
  $("hrBand").textContent = band ? band.label : last ? "No reading for 5 seconds" : " ";
  $("hrLive").className = "hr-live " + (band ? band.pace : "");
  trace(); stats();
}

/* ---------- sharing the results: a summary, then every reading ---------- */
const hms = at => { const d=new Date(at); return d.toTimeString().slice(0,8)+"."+String(d.getMilliseconds()).padStart(3,"0"); };
function report(){
  const head=`The Series: heart rate test, ${new Date().toLocaleString()}\n${navigator.userAgent}\n\n`;
  const sum=rows().map(([k,v])=>`${k}: ${v}`).join("\n");
  const away=measure().away.map((w,k)=>`away ${k+1}: ${hms(w.from)} to ${hms(w.to)}`).join("\n");
  const csv="time,bpm,rr_ms,contact\n"+T.beats.map(b=>`${hms(b.at)},${b.bpm},${b.rr.join(" ")},${b.contact??""}`).join("\n");
  return `${head}${sum}\n\n${away}${away?"\n\n":""}${csv}\n`;
}
async function share(){
  const text=report(), note=t=>{ $("hrShareNote").textContent=t; };
  const file = new File([text], `heart-rate-test-${new Date().toISOString().slice(0,16).replace(":","")}.txt`, {type:"text/plain"});
  try{
    if (navigator.canShare && navigator.canShare({files:[file]})) await navigator.share({files:[file], title:"Heart rate test"});
    else if (navigator.share) await navigator.share({title:"Heart rate test", text});
    else { await navigator.clipboard.writeText(text); note("Copied. Paste it into a message."); }
  }catch(e){
    if (e.name==="AbortError") return;
    try{ await navigator.clipboard.writeText(text); note("Copied. Paste it into a message."); }
    catch(e2){ const ta=document.createElement("textarea"); ta.readOnly=true; ta.value=text; ta.className="hr-dump"; $("hrShare").after(ta); ta.select(); note("Select all and copy it from the box."); }
  }
}

/* ---------- start ---------- */
if (!hrSupported()){
  $("hrNoBt").hidden=false; $("hrLive").hidden=true; $("hrRes").hidden=true; $("hrUrl").textContent=location.href;
  $("hrCopyUrl").onclick=async()=>{ try{ await navigator.clipboard.writeText(location.href); $("hrCopyUrl").textContent="Copied"; }catch(e){ $("hrCopyUrl").textContent="Press and hold the link to copy it"; } };
} else {
  $("hrGo").onclick=()=>connect();
  $("hrStop").onclick=()=>{ if (T.link) T.link.stop(); T.link=null; $("hrState").textContent="Disconnected"; buttons(); };
  $("hrAwake").onchange=e=>keepAwake(e.target.checked);
  buttons();
  setInterval(paint, 1000);
}
$("hrShare").onclick=share;
paint();
