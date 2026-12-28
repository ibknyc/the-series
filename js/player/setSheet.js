/* After a lifted set: the reps and the weight, how many reps were left, and one button to carry on (Dec 23
   redo: it used to be four buttons and two links). The fields hold the plan, so usually it's two taps.
   0 reps = you didn't do it, and nothing is logged. Anything about the plan (another lift first, skipping one,
   enough lifting) is Swap's, on the set and on the rest; skipping a rest is the rest's own button.
   At the gym, going on starts the rest between exercises (the step's restIn), counted from when the set
   ended, so the time on the sheet is rest too. It's an edit(), so it survives the phone killing the app. */
import { $ } from "../util/dom.js";
import { emit } from "../util/bus.js";
import { st, save } from "../store.js";
import { fmtSecs } from "../util/format.js";
import { BLOCKS } from "../data/catalog.js";
import { isLead } from "../engine/steps.js";
import { remainingUnitsInSet, unitEnds } from "../engine/plan-edit.js";
import { curW, defW, logW } from "../progress/weights.js";
import { adviceFor, feelFor } from "../progress/advice.js";
import { touch } from "../log/entries.js";
import { setRow } from "../log/rows.js";
import { P } from "./state.js";
import { decision } from "./decisions.js";
import { CUE, say } from "./audio.js";
import { edit } from "./session.js";
import { sheetShow, sheetParts, sheetHead, nextBtn, continueTo } from "./sheet.js";

/* the set on the sheet: {cur, rows, isReps, skipped, asked} */
let S = null;
const PLANNED_RIR = 2;   /* the plan is 2 to 3 reps in the tank */

/* Leaving the sheet: a lifted set needs its reps in reserve, since next time's weight comes from it.
   Ask once; tapping on again logs the plan. */
const ready = fn => function(){
  if (S && S.isReps && !S.skipped && S.rows.length && S.rows[0].RIR===""){
    if (!S.asked){ S.asked=true; $("shFeel").classList.add("ask");
      $("shAdvice").innerHTML=`Tap how many were left, or go on to log <b>${PLANNED_RIR}</b>.`; return; }
    S.rows.forEach(r=>r.RIR=PLANNED_RIR); save();
  }
  fn.call(this);
};
/* no reps: take the set's rows out of the log, or put them back once there are some */
function setSkipped(v){
  if (S.skipped===v) return; S.skipped=v;
  st.sets = st.sets.filter(r=>!(r.session_id===P.sid && r._u===S.cur.unit));
  if (!v && P.sid) st.sets.push(...S.rows);
  save();
  $("shTank").hidden = v || !S.isReps; $("shAdvice").textContent = v ? "Not logged." : "";
}
/* seconds since the set ended: the rest that has already gone by while the sheet was up */
const sinceSet = () => P.setEndAt ? Math.max(0, (Date.now()-P.setEndAt)/1000) : 0;
/* on to step i; a plain rest there picks up the time already rested (an active rest at home is done whole) */
function restInto(i){
  continueTo(i);
  const s=P.steps[P.i]; if (s && s.isRest && s.seq.length===1){ P.t=Math.min(sinceSet(), Math.max(0, s.dur-1)); P.lastSec=-1; }
}
/* what comes next, as the one button: the next lift (a rest first at the gym, unless the sheet was up nearly
   that long), the rest between rounds, or whatever follows the lifting */
function renderNext(cur){
  const nx=P.steps[P.i+1], secs = remainingUnitsInSet(P.steps, P.i).length ? cur.restIn||0 : 0;
  if (!nx) nextBtn("Finish", "", true, ready(()=>continueTo(P.i+1)));
  else if (nx.isRest) nextBtn(`Rest ${fmtSecs(nx.dur)}`, "", true, ready(()=>restInto(P.i+1)));
  else if (nx.unit) nextBtn(`Next: ${nx.name}`, secs ? `after ${fmtSecs(secs)} rest` : "", true, ready(()=>{
    if (secs && sinceSet() < secs-3){ edit({op:"rest", at:P.i, secs}); restInto(P.i+1); } else continueTo(P.i+1); }));
  else nextBtn(`Next: ${BLOCKS[nx.block].name.toLowerCase()}`, "", true, ready(()=>continueTo(P.i+1)));
}

function openSetSheet(){
  if (P.ending) return;   /* closing an interrupted session: sets nobody confirmed aren't logged */
  const cur=P.steps[P.i]; P.setEndAt=Date.now();
  sheetParts({rate:true}); $("shFeel").classList.remove("ask");
  sheetHead(cur.sl || "", cur.name);
  P.feel=null; $("shAdvice").innerHTML="";
  $("shTrack").hidden=!cur.track; $("shTrackU").textContent = cur.db==="AB" ? "lb each" : "lb";
  if (cur.track){
    /* whatever was in the field during the set counts as what you used */
    const used = parseFloat($("pTrackIn").value) || st.lifts[cur.track] || curW(cur);
    if (used>0){ st.lifts[cur.track]=used; save(); }
    $("shTrackIn").value = st.lifts[cur.track] || ""; }
  /* one row per step in this set (both sides of a single-arm move) */
  const unitSteps=P.steps.filter(x=>x.unit===cur.unit);
  st.sets = st.sets.filter(r=>!(r.session_id===P.sid && r._u===cur.unit));
  const isReps = !!cur.reps;
  /* a hold you end by tapping: the time from GO, not from "Get set" */
  const lead = isLead(cur.seq[0]) ? cur.seq[0].t : 0;
  const held = !isReps && cur.tapEnd ? Math.round(Math.max(0, (cur.open ? P.t : Math.min(P.t, cur.dur)) - lead)) : null;
  const rows = unitSteps.map(x=>{ const r=setRow(P, x, {amount: isReps ? x.reps : (held ?? x.secs), measure: isReps?"reps":"seconds",
    load: cur.track ? (st.lifts[cur.track]||"") : (defW(x)||"")}); r._u=cur.unit; return r; });
  if (P.sid){ st.sets.push(...rows); touch(P.sid); save(); }
  S = {cur, rows, isReps, skipped:false, asked:false};
  $("shRepsLab").textContent = isReps ? "Reps" : "Held"; $("shRepsU").textContent = !isReps ? "seconds" : unitSteps.length>1 ? "each side" : "";
  $("shTank").hidden=!isReps;
  /* nudge the count: a rep at a time, or 5 seconds for a hold */
  const nudge = isReps ? 1 : 5;
  $("shRepsDn").dataset.step=-nudge; $("shRepsUp").dataset.step=nudge;
  $("shRepsIn").value = isReps ? cur.reps : (held ?? cur.secs ?? "");
  $("shRepsIn").oninput = e=>{ const v=parseInt(e.target.value); rows.forEach(r=>r.reps_or_seconds = v>=0 ? v : ""); save(); setSkipped(v===0); };
  if (cur.track) $("shTrackIn").oninput=$("shTrackIn").onchange=e=>{ logW(cur.track, e.target.value); const v=parseFloat(e.target.value); rows.forEach(r=>r.load = v>0 ? v : ""); save(); if (P.feel) $("shAdvice").innerHTML=adviceFor(cur,P.feel); };
  const fe=$("shFeel"); fe.innerHTML="";
  [0,1,2,3,4].forEach(n=>{
    const b=document.createElement("button"); b.type="button"; b.textContent = n===4 ? "4+" : String(n); b.setAttribute("aria-pressed","false");
    b.setAttribute("aria-label", `${n===4?"4 or more":n} reps in reserve`);
    b.onclick=()=>{ fe.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x===b))); fe.classList.remove("ask");
      /* a rating 3+ away from last set's at the same weight is probably a mis-tap: ask once */
      const prev=st.sets.filter(r=>r.session_id===P.sid && r.exercise===cur.name && r.set_no===(cur.set||1)-1 && r.RIR!=="").pop();
      const load=rows[0]&&rows[0].load;
      if (prev && Math.abs(prev.RIR-n)>=3 && String(prev.load)===String(load) && P.confirmRir!==n){
        P.confirmRir=n; $("shAdvice").innerHTML=`Last set you had ${prev.RIR===4?"4+":prev.RIR} left. <b>Tap ${n===4?"4+":n} again</b> if that's right.`;
        b.setAttribute("aria-pressed","false"); return; }
      P.confirmRir=null;
      rows.forEach(r=>r.RIR=n); save();
      const feel = feelFor(n, parseInt($("shRepsIn").value)||cur.reps||0, cur.reps); P.feel=feel; $("shAdvice").innerHTML=adviceFor(cur,feel); };
    fe.appendChild(b);
  });
  /* a hold to failure, against its goal */
  if (cur.up && held!==null){ const goal=Math.round(cur.dur-lead), d=held-goal;
    $("shAdvice").innerHTML=`Goal ${goal} s: ${d>0 ? `<b>${d} s past it</b>` : d===0 ? "<b>right on it</b>" : `${-d} s short`}.`; }
  /* tapped on before rep 1: a skip. Not on a second side, since the first was done. */
  if (P.t < lead && unitSteps.length===1){ $("shRepsIn").value=0; rows.forEach(r=>r.reps_or_seconds=0); setSkipped(true); }
  renderNext(cur);
  sheetShow(true); emit("set:ended"); CUE.setEnd(); say("Set done. How many reps were left?");
}

export function initSetSheet(){
  /* a set's last step: reps, reps in reserve, what's next. Asked even after time away, since it needs you. */
  decision("set", {when:"end", order:0, applies:(s,i)=>unitEnds(P.steps, i), ask:openSetSheet, away:"ask"});
}
