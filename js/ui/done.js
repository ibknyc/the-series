/* The screen after a session, shorter since Dec 17: what changes next time, WHOOP's numbers (the fields
   for typing them in open behind "Edit manually", or straight away when WHOOP isn't connected), how hard it
   was, and the reps in reserve only as a line unless one is missing. */
import { $ } from "../util/dom.js";
import { on } from "../util/bus.js";
import { show } from "../util/screens.js";
import { st, save, changed } from "../store.js";
import { TYPE_NAME } from "../data/catalog.js";
import { entryById } from "../log/entries.js";
import { reviewSession, nextWeights } from "../progress/review.js";
import { setEffort, lastComparable, effortLine } from "../progress/effort.js";
import { exportZip } from "../export/index.js";
import { openExtra } from "../player/extraSheet.js";
import { whoopOn, whoopState, syncWhoop } from "../sync/whoop.js";

let doneId = null;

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
const EFFORT_FIELDS = {doneStrain:"strain", doneHrAvg:"hrAvg", doneHrMax:"hrMax", doneZ45:"z45"};
/* how the last session of this kind compared, so today's numbers mean something */
const num = (v, d=0) => v===undefined || v==="" || v===null || isNaN(+v) ? "—" : (+v).toFixed(d);
function renderNums(entry){
  const e=entry||{}; $("dnStrain").textContent=num(e.strain,1); $("dnZ45").textContent=num(e.z45,1); $("dnMax").textContent=num(e.hrMax);
  /* the hard minutes, big beside the total, once they're known */
  $("doneHardP").hidden = num(e.z45)==="—"; $("doneHard").textContent=num(e.z45);
}
function renderEffort(entry){
  Object.entries(EFFORT_FIELDS).forEach(([id,k])=>{ $(id).value = entry && entry[k]!==undefined ? entry[k] : ""; });
  renderNums(entry);
  const prev = entry && lastComparable(entry), box=$("doneCompare");
  box.hidden=!prev;
  if (prev) box.textContent = `Last ${TYPE_NAME[prev.t]} ${prev.l==="gym"?"at the gym":"at home"} (${prev.d.slice(5)}): ${effortLine(prev)}.`;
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
/* connected: the numbers, typing behind "Edit manually". Not connected: the fields are the way in. */
function whoopMode(){
  const linked = whoopOn() && whoopState().connected;
  $("doneWhH").textContent = linked ? "From WHOOP" : "WHOOP numbers, optional";
  $("doneEditW").hidden=!linked; $("doneNums").hidden=!linked; $("doneEffort").hidden=linked;
  $("doneEditW").setAttribute("aria-expanded","false");
  return linked;
}
/* WHOOP's numbers for this session, if WHOOP is connected. Right after a session WHOOP often hasn't
   scored it yet; then it fills in the next time the app opens, or on Check again. */
const WHOOP_SAYS = {
  filled: e => `Filled in from WHOOP${e.wSport ? ` (${e.wSport})` : ""}.`,
  pending: () => "WHOOP hasn't scored this one yet. It fills in the next time you open the app, or check again in a few minutes.",
  missing: () => "No WHOOP activity matches this session yet. If one is still running in WHOOP, end it, then check again.",
  error: () => "Couldn't reach WHOOP just now. It'll try again the next time you open the app.",
  reconnect: () => "WHOOP needs you to connect again, under WHOOP on the home screen."
};
async function lookUpWhoop(id){
  const box=$("doneWhoopSync"); box.hidden = !whoopOn() || !whoopState().connected || !id;
  if (box.hidden) return;
  $("doneWhoopMsg").textContent="Looking for this session in WHOOP…"; $("doneWhoopAgain").hidden=true;
  const r=await syncWhoop({ids:[id], force:true}), e=entryById(id);
  if (id!==doneId) return;
  const k = r.filled ? "filled" : r.reconnect ? "reconnect" : r.error ? "error" : r.pending ? "pending" : e && e.wId ? "filled" : "missing";
  $("doneWhoopMsg").textContent=WHOOP_SAYS[k](e||{});
  $("doneWhoopAgain").hidden = k==="filled" || k==="reconnect";
  /* the note on matching the WHOOP activity only matters while WHOOP has nothing for this session */
  $("doneWhoop").hidden = k==="filled";
  if (k==="filled") renderEffort(e);
}
function renderDone(ses){
  const {entry, partial, whoop, type, tracks} = ses, quick = type==="quick";
  $("done").classList.toggle("brief", quick);   /* a quick one: what you did, and out (css/done.css) */
  doneId = entry && entry.id;
  $("doneKick").textContent=kick(entry, type);
  $("doneMin").textContent=ses.mins; $("doneStats").textContent=stats(ses);
  renderRpe(entry);
  $("doneNotes").value = entry && entry.notes || "";
  const linked=whoopMode();
  renderEffort(entry);
  renderDoneSets(doneId);
  renderNext(doneId, tracks);
  /* which WHOOP activity this is, to match it there */
  const hint=$("doneWhoop"); hint.hidden = !entry || linked;
  if (entry) hint.textContent = `In WHOOP: one ${whoop} activity, ${entry.start}–${entry.end}. If WHOOP split it or picked it up on its own, merge or edit it to match.`;
  show("done");
  document.querySelector("#done h1").textContent = partial ? "Logged" : "Practice done";
  if (!quick) lookUpWhoop(doneId);
}
export function initDone(){
  on("session:finished", renderDone);
  $("doneNotes").oninput=e=>{ const en=entryById(doneId); if (en){ en.notes=e.target.value; save(); } };
  Object.entries(EFFORT_FIELDS).forEach(([id,key])=>{ $(id).oninput=e=>{ const en=entryById(doneId); if (en){ setEffort(en, key, e.target.value); save(); renderNums(en); } }; });
  $("doneEditW").onclick=()=>{ const f=$("doneEffort"); f.hidden=!f.hidden; $("doneEditW").setAttribute("aria-expanded", String(!f.hidden)); };
  $("doneExp").onclick=()=>{ if (doneId) exportZip(doneId); };
  $("doneWhoopAgain").onclick=()=>lookUpWhoop(doneId);
  $("doneAdd").onclick=()=>openExtra(doneId, false, ()=>renderDoneSets(doneId));
  $("doneBtn").onclick=()=>{ show("home"); changed(); window.scrollTo(0,0); };
}
