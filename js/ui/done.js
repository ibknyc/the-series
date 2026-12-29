/* The screen after a session: the time and hard minutes, a recap of each exercise's best set, what changes
   next time, WHOOP's numbers (they come in by themselves once WHOOP scores the session; nothing to type),
   how hard it was, and the reps in reserve only as a line unless one is missing. */
import { $ } from "../util/dom.js";
import { on } from "../util/bus.js";
import { show, showing } from "../util/screens.js";
import { st, save, changed } from "../store.js";
import { TYPE_NAME } from "../data/catalog.js";
import { entryById } from "../log/entries.js";
import { reviewSession, nextWeights } from "../progress/review.js";
import { lastComparable, effortLine } from "../progress/effort.js";
import { recap } from "../progress/recap.js";
import { exportZip } from "../export/index.js";
import { openExtra } from "../player/extraSheet.js";
import { whoopOn, whoopState, syncWhoop } from "../sync/whoop.js";

let doneId = null, waitTimer = 0, tries = 0;
const WAIT = 60e3, TRIES = 30;   /* look in WHOOP once a minute for half an hour while this screen is up */

/* every lifted set from this session, with its RIR editable after the fact. Folded behind one line that
   says how many have none; open by itself only when it's opened. */
function renderDoneSets(id){
  const box=$("doneSets"), list=$("doneSetList"); list.innerHTML="";
  const rows=st.sets.filter(r=>r.session_id===id && r.block==="main" && r.measure==="reps" && r.load_type!=="bodyweight");
  const groups=[]; rows.forEach(r=>{ const k=r.exercise+"|"+r.set_no; let g=groups.find(x=>x.k===k); if (!g){ g={k, rows:[]}; groups.push(g); } g.rows.push(r); });
  const blanks = () => groups.filter(g=>g.rows[0].RIR===""||g.rows[0].RIR===undefined).length;
  const line = () => { const n=blanks(), b=$("doneRir"); b.hidden=!groups.length; b.classList.toggle("warn", n>0);
    b.innerHTML = n ? `<span><b>${n} set${n>1?"s":""}</b> with no reps in reserve</span><em>Fill in</em>` : `<span>Reps in reserve: ${groups.length===1?"1 set":`all ${groups.length} sets`}</span><em>Check</em>`; };
  box.hidden=true; $("doneRir").setAttribute("aria-expanded","false"); line();
  $("doneRir").onclick=()=>{ box.hidden=!box.hidden; $("doneRir").setAttribute("aria-expanded", String(!box.hidden)); };
  groups.forEach(g=>{
    const r=g.rows[0], d=document.createElement("div");
    const paint=()=>{ const blank = g.rows[0].RIR===""||g.rows[0].RIR===undefined; d.classList.toggle("blank", blank);
      d.querySelector("small").textContent = `Set ${r.set_no} · ${r.reps_or_seconds} reps${r.load?` @ ${r.load} lb`:""}${blank?" · no RIR":""}`; };
    d.className="dsrow"; d.innerHTML=`<span><b></b><small></small></span><div class="feel rir"></div>`; d.querySelector("b").textContent=r.exercise;
    const fe=d.querySelector(".feel");
    [0,1,2,3,4].forEach(n=>{ const b=document.createElement("button"); b.type="button"; b.textContent=n===4?"4+":String(n);
      b.setAttribute("aria-pressed", String(r.RIR!=="" && r.RIR!==undefined && +r.RIR===n));
      b.onclick=()=>{ fe.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x===b))); g.rows.forEach(x=>x.RIR=n); save(); paint(); line(); };
      fe.appendChild(b); });
    paint(); list.appendChild(d);
  });
}
function renderRpe(entry){
  const rg=$("rpeGrid"); rg.innerHTML="";
  for (let n=1;n<=10;n++){ const b=document.createElement("button"); b.type="button"; b.textContent=n; b.setAttribute("aria-pressed", String(!!entry && +entry.rpe===n));
    b.onclick=()=>{ rg.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x===b))); const e=entryById(doneId); if (e){ e.rpe=n; save(); } };
    rg.appendChild(b); }
}
/* how the last session of this kind compared, so today's numbers mean something */
const num = (v, d=0) => v===undefined || v==="" || v===null || isNaN(+v) ? "—" : (+v).toFixed(d);
function renderNums(entry){
  const e=entry||{}; $("dnStrain").textContent=num(e.strain,1); $("dnZ45").textContent=num(e.z45,1); $("dnMax").textContent=num(e.hrMax);
  /* the hard minutes, big beside the total, once they're known */
  $("doneHardP").hidden = num(e.z45)==="—"; $("doneHard").textContent=num(e.z45);
}
/* WHOOP's numbers once they're in, with how the last session of this kind compared; nothing until then */
function renderEffort(entry){
  renderNums(entry);
  const has = !!entry && (!!entry.wId || ["strain","z45","hrMax"].some(k=>num(entry[k])!=="—"));
  $("doneNums").hidden=!has;
  const prev = has && lastComparable(entry), box=$("doneCompare");
  box.hidden=!prev;
  if (prev) box.textContent = `Last ${TYPE_NAME[prev.t]} ${prev.l==="gym"?"at the gym":"at home"} (${prev.d.slice(5)}): ${effortLine(prev)}.`;
}
/* each exercise's best set today, and whether it beat last time */
function renderRecap(id){
  const ul=$("doneRecap"), rows=id ? recap(id) : []; ul.innerHTML="";
  rows.forEach(r=>{ const li=document.createElement("li"); li.innerHTML="<span></span><b></b>";
    li.querySelector("span").textContent=r.name; li.querySelector("b").textContent=r.top;
    if (r.up){ const i=document.createElement("i"); i.textContent="up"; li.appendChild(i); }
    ul.appendChild(li); });
  ul.hidden=!rows.length;
}
/* "21 sets · 38 min of cardio", and whether it was cut short */
function stats({entry, partial}){
  const id=entry && entry.id, sets=new Set(st.sets.filter(r=>r.session_id===id && r.block==="main").map(r=>r.exercise+"|"+r.set_no+"|"+r.side)).size;
  const cmin=Math.round(st.cardio.filter(r=>r.session_id===id && r.part!=="warmup" && r.part!=="cooldown").reduce((a,r)=>a+(+r.seconds||0),0)/60);
  return [sets ? `${sets} ${sets===1?"set":"sets"}` : "", cmin ? `${cmin} min of cardio` : "", partial ? "logged as partial" : ""].filter(Boolean).join(" · ");
}
const cap = t => t ? t[0].toUpperCase()+t.slice(1) : "";
const kick = (entry, type) => [new Date().toLocaleDateString("en-US",{weekday:"long"}), [cap(TYPE_NAME[type]), entry ? (entry.l==="gym" ? "gym" : "home") : ""].filter(Boolean).join(", ")].join(" · ");
/* what changes next time: weights the advice moved, and what the session earned (progress/review.js) */
function renderNext(id, tracks){
  const ul=$("doneNextList"); ul.innerHTML="";
  const items=[...nextWeights(id, tracks||{}).map(w=>`${w.name}: ${w.up ? "up" : "down"} to ${w.to} lb (${w.from} today).`), ...reviewSession(id)];
  items.forEach(t=>{ const li=document.createElement("li"); li.textContent=t; ul.appendChild(li); });
  $("doneNext").hidden=!items.length;
}
/* WHOOP's numbers for this session, when WHOOP is connected. Right after a session WHOOP often hasn't
   scored it yet, so this looks again by itself: once a minute while the screen is up, and when you come back
   to the app. One quiet line until they're in; past this screen, the next time the app opens fills it in. */
const linked = () => whoopOn() && whoopState().connected;
const stopWaiting = () => { clearTimeout(waitTimer); waitTimer=0; };
async function lookUpWhoop(id){
  stopWaiting();
  const msg=$("doneWhoopMsg"), e0=entryById(id);
  if (!id || !linked() || (e0 && e0.wId)){ msg.hidden=true; return; }
  msg.textContent="Waiting on WHOOP"; msg.hidden=false;
  const r=await syncWhoop({ids:[id], force:true}), e=entryById(id);
  if (id!==doneId || !showing("done")) return;
  if (r.reconnect){ msg.textContent="WHOOP needs you to connect again, under WHOOP on the home screen."; return; }
  if (e && e.wId){ msg.hidden=true; renderEffort(e); return; }
  if (++tries<TRIES) waitTimer=setTimeout(()=>{ if (id===doneId && showing("done")) lookUpWhoop(id); }, WAIT);
}
function renderDone(ses){
  const {entry, partial, type, tracks} = ses, quick = type==="quick";
  $("done").classList.toggle("brief", quick);   /* a quick one: what you did, and out (css/done.css) */
  doneId = entry && entry.id;
  $("doneKick").textContent=kick(entry, type);
  $("doneMin").textContent=ses.mins; $("doneStats").textContent=stats(ses);
  renderRpe(entry);
  $("doneNotes").value = entry && entry.notes || "";
  $("doneWh").hidden=!linked();   /* no WHOOP, no section: there's nothing to type in */
  renderEffort(entry);
  renderRecap(doneId);
  renderDoneSets(doneId);
  renderNext(doneId, tracks);
  show("done");
  document.querySelector("#done h1").textContent = partial ? "Logged" : "Practice done";
  tries=0; if (!quick) lookUpWhoop(doneId);
}
export function initDone(){
  on("session:finished", renderDone);
  $("doneNotes").oninput=e=>{ const en=entryById(doneId); if (en){ en.notes=e.target.value; save(); } };
  /* back in the app with this screen up: look in WHOOP straight away */
  document.addEventListener("visibilitychange", ()=>{ if (document.visibilityState==="visible" && doneId && showing("done") && linked()){ tries=0; lookUpWhoop(doneId); } });
  $("doneExp").onclick=()=>{ if (doneId) exportZip(doneId); };
  $("doneAdd").onclick=()=>openExtra(doneId, false, ()=>renderDoneSets(doneId));
  $("doneBtn").onclick=()=>{ stopWaiting(); show("home"); changed(); window.scrollTo(0,0); };
}
