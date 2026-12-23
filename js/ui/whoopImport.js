/* WHOOP workouts the app never timed (a Peloton ride, a run): listed on Progress, each with one tap to add it
   to the history as a session, WHOOP's numbers and all, or to pass on it. What it becomes is in data/whoop.js
   (FROM_WHOOP): the session type, and for cardio one row for the whole of it, so it counts toward the week,
   the hard minutes and what Today suggests next. Looked up after the app's WHOOP sync (whoop:synced), at most
   every 10 minutes, or on "Look again". */
import { $, seg, reveal } from "../util/dom.js";
import { on, emit } from "../util/bus.js";
import { dkey, hhmm, hhmmss } from "../util/time.js";
import { st, commit } from "../store.js";
import { whoopKind, WHOOP_DAYS } from "../data/whoop.js";
import { MNAME } from "../data/cardio.js";
import { usualLoc } from "../progress/schedule.js";
import { recBand } from "../progress/recovery.js";
import { newEntry } from "../log/entries.js";
import { wholeRow } from "../log/rows.js";
import { unloggedWorkouts, applyWorkout, whoopOn, whoopState } from "../sync/whoop.js";

const TYPES = [{id:"cardio", name:"Cardio"}, {id:"strength", name:"Strength"}, {id:"yoga", name:"Yoga"}, {id:"mix", name:"Capoeira"}];
const PLACES = [{id:"home", name:"Home"}, {id:"gym", name:"Gym"}];
let list=[], lookedAt=0, state="", pick=null;   /* pick: the one being added {id, t, at} */

const kindOf = w => whoopKind(w.sport);
const modOf = (k, at) => k && k.mod ? (typeof k.mod==="string" ? k.mod : k.mod[at]) : null;
const timesOf = w => { const a=new Date(w.start), b=new Date(w.end); return {d:dkey(a), a, b, mins:Math.round((b-a)/60000)}; };
const dayOf = d => new Date(`${d}T12:00`).toLocaleDateString("en-US", {weekday:"short", month:"short", day:"numeric"});
const tOf = x => x.toLocaleTimeString("en-US", {hour:"numeric", minute:"2-digit"});
const z45Of = w => w.zones ? Math.round((w.zones[4]+w.zones[5])/6000)/10 : null;

export async function lookUp(force){
  if (!whoopOn() || !whoopState().connected){ list=[]; renderWhoopImport(); return; }
  if (!force && Date.now()-lookedAt < 10*60*1000) return;
  lookedAt=Date.now(); state="looking"; renderWhoopImport();
  const r=await unloggedWorkouts();
  list=r.list; state = r.reconnect ? "reconnect" : r.error ? "error" : "";
  renderWhoopImport(); emit("whoop:found");
}
/* for the line on Today: what's waiting, in words, and a way to it */
export function waiting(){
  if (!list.length) return null;
  const w=list[0], t=timesOf(w);
  return list.length===1 ? `WHOOP has a workout that isn't in the app: ${w.sport || "Workout"}, ${dayOf(t.d)}, ${t.mins} min.` : `WHOOP has ${list.length} workouts that aren't in the app.`;
}
export function showWaiting(){
  emit("tab:show", "tabProgress");
  if (list.length===1) openPick(list[0]);
  reveal($("wiList"), "start");
}
function openPick(w){ const k=kindOf(w); pick={id:w.id, t:(k&&k.t)||"cardio", at:(k&&k.at) || usualLoc(new Date(`${timesOf(w).d}T12:00`))}; renderWhoopImport(); }
/* one session, ended and complete, with the WHOOP workout's times and numbers */
function add(w, t, at){
  const {d, a, b, mins}=timesOf(w), rec=(st.recovery||[]).find(x=>x.d===d);
  const e=newEntry({d, start:hhmm(a), end:hhmm(b), m:mins, done:"full", manual:true, t, l:at, r: rec ? recBand(rec.score) : ""});
  applyWorkout(e, w);
  e.notes = `Added from WHOOP (${w.sport || "workout"}).`;
  const mod = t==="cardio" ? modOf(kindOf(w), at) || "other" : null;
  if (mod) st.cardio.push(wholeRow(e.id, hhmmss(a), mod, `${w.sport || "Workout"}, from WHOOP`, (b-a)/1000));
  list=list.filter(x=>x.id!==w.id); pick=null; commit();
}
/* "Not this one": it stops being offered */
function pass(w){ st.wSkip=[...(st.wSkip||[]), w.id].slice(-200); list=list.filter(x=>x.id!==w.id); pick=null; commit(); }

function row(w){
  const {d, a, b, mins}=timesOf(w), z=z45Of(w), li=document.createElement("li"); li.className="wi";
  const top=document.createElement("div"); top.className="wit";
  const nm=document.createElement("b"); nm.textContent=w.sport || "Workout";
  const s1=document.createElement("span"); s1.textContent=`${dayOf(d)} · ${tOf(a)}–${tOf(b)} · ${mins} min`;
  const s2=document.createElement("span"); s2.textContent=[w.strain!=null ? `Strain ${(+w.strain).toFixed(1)}` : "", z!=null ? `${z} min in zones 4–5` : "", w.max ? `peak ${w.max}` : ""].filter(Boolean).join(" · ");
  top.append(nm, s1, s2); li.appendChild(top);
  if (!pick || pick.id!==w.id){
    const go=document.createElement("button"); go.type="button"; go.className="wiadd"; go.textContent="Add";
    go.onclick=()=>openPick(w);
    li.appendChild(go); return li;
  }
  /* adding it: what it was and where, then add or pass */
  const box=document.createElement("div"); box.className="wich";
  const ts=document.createElement("div"); ts.className="seg"; ts.style.setProperty("--n", TYPES.length);
  seg(ts, TYPES, pick.t, id=>{ pick.t=id; renderWhoopImport(); });
  const ps=document.createElement("div"); ps.className="seg"; ps.style.setProperty("--n", PLACES.length);
  seg(ps, PLACES, pick.at, id=>{ pick.at=id; renderWhoopImport(); });
  const mod = pick.t==="cardio" ? modOf(kindOf(w), pick.at) || "other" : null;
  const as=document.createElement("p"); as.className="wias";
  as.textContent = mod ? `Logged as ${mod==="other" ? "cardio" : MNAME(mod).toLowerCase()}, ${mins} min, with WHOOP's numbers.` : `Logged as a ${TYPES.find(x=>x.id===pick.t).name.toLowerCase()} session, ${mins} min, with WHOOP's numbers.`;
  const yes=document.createElement("button"); yes.type="button"; yes.className="wiyes"; yes.textContent="Add to the history";
  yes.onclick=()=>add(w, pick.t, pick.at);
  const no=document.createElement("button"); no.type="button"; no.className="wino"; no.textContent="Not this one";
  no.onclick=()=>pass(w);
  const acts=document.createElement("div"); acts.className="wiacts"; acts.append(yes, no);
  box.append(ts, ps, as, acts); li.appendChild(box);
  return li;
}
export function renderWhoopImport(){
  const box=$("wiBox"); box.hidden = !whoopOn() || !whoopState().connected; if (box.hidden) return;
  const ul=$("wiList"); ul.innerHTML=""; list.forEach(w=>ul.appendChild(row(w)));
  $("wiNow").textContent = list.length ? `${list.length} to add` : "";
  $("wiNote").textContent = state==="looking" ? "Looking in WHOOP…" : state==="error" ? "Couldn't reach WHOOP just now."
    : state==="reconnect" ? "WHOOP needs you to connect again, under WHOOP in Settings."
    : list.length ? "" : lookedAt ? `Nothing missing from the last ${WHOOP_DAYS} days.` : "";
}
export function initWhoopImport(){
  $("wiAgain").onclick=()=>lookUp(true);
  on("whoop:synced", ()=>lookUp(false));
}
