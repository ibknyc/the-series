/* After a lifted set: how many reps were left, what you used, and what's next. One line says what was
   logged (Change opens the fields); the reps in reserve are the big buttons; then one big button for the
   planned next lift, with a rest first or something else that's free as the second row (Dec 17 redo).
   At the gym, going on starts the rest between exercises (the step's restIn), counted from when the set
   ended, so the time on the sheet is rest too; Go now skips it (Dec 17). Every change to the plan made here
   is an edit(), so it survives the phone killing the app. */
import { $ } from "../util/dom.js";
import { st, save } from "../store.js";
import { fmtSecs } from "../util/format.js";
import { BLOCKS } from "../data/catalog.js";
import { isLead } from "../engine/steps.js";
import { remainingUnitsInSet, roundsLeft, unitEnds } from "../engine/plan-edit.js";
import { curW, defW, logW } from "../progress/weights.js";
import { adviceFor, feelFor } from "../progress/advice.js";
import { touch } from "../log/entries.js";
import { setRow } from "../log/rows.js";
import { P } from "./state.js";
import { decision } from "./decisions.js";
import { CUE, say } from "./audio.js";
import { edit } from "./session.js";
import { sheetShow, sheetParts, nextBtn, confirmBtn, continueTo } from "./sheet.js";

/* the set on the sheet: {cur, rows, isReps, skipped, asked} */
let S = null;
const PLANNED_RIR = 2;   /* the plan is 2 to 3 reps in the tank */

/* Leaving the sheet: a lifted set needs its reps in reserve, since next time's weight comes from it.
   Ask once; tapping on again logs the plan. */
const ready = fn => function(){
  if (S && S.isReps && !S.skipped && S.rows.length && S.rows[0].RIR===""){
    if (!S.asked){ S.asked=true; $("shFeel").classList.add("ask");
      $("shAdvice").innerHTML=`How many reps were left? Tap a number, or tap your choice again to log <b>${PLANNED_RIR}</b>, the plan.`; return; }
    S.rows.forEach(r=>r.RIR=PLANNED_RIR); save();
  }
  fn.call(this);
};
/* "I didn't do this set": take its rows out of the log, or put them back */
function setSkipped(v){
  S.skipped=v;
  st.sets = st.sets.filter(r=>!(r.session_id===P.sid && r._u===S.cur.unit));
  if (!v && P.sid) st.sets.push(...S.rows);
  save();
  $("shRate").hidden=v; $("shNotNote").hidden=!v;
  $("shNotDone").textContent = v ? "Undo: I did this set" : "I didn't do this set";
}
const stopLifting = () => { edit({op:"stopLifting", at:P.i}); continueTo(P.i+1); };
/* seconds since the set ended: the rest that has already gone by while the sheet was up */
const sinceSet = () => P.setEndAt ? Math.max(0, (Date.now()-P.setEndAt)/1000) : 0;
/* on to step i; a plain rest there picks up the time already rested (an active rest at home is done whole) */
function restInto(i){
  continueTo(i);
  const s=P.steps[P.i]; if (s && s.isRest && s.seq.length===1){ P.t=Math.min(sinceSet(), Math.max(0, s.dur-1)); P.lastSec=-1; }
}
/* the next lift is unit u; secs = a rest first. If the sheet was up nearly that long, no rest. */
function onward(u, secs){
  const nx=P.steps[P.i+1];
  if (!(nx && nx.unit===u)) edit({op:"unitNext", at:P.i, unit:u});
  if (secs && sinceSet() < secs-3){ edit({op:"rest", at:P.i, secs}); restInto(P.i+1); }
  else continueTo(P.i+1);
}
/* a lift as the button under its name says it: "Right side · 10 reps · 35 lb" */
function howOf(s){
  const side=s.chips.find(c=>/side/i.test(c)), w=curW(s);
  return [side, s.reps ? `${s.reps} reps` : s.secs ? `${s.secs} s` : "", w ? `${w} lb${s.db==="AB"?" each":""}` : ""].filter(Boolean).join(" · ");
}
/* the second row: two buttons side by side; "Something else is free" opens the rest of the choices */
function moreToggle(){
  const b=nextBtn("Something else is free", "", false, ()=>{ const m=$("shMore"); m.hidden=!m.hidden; $("shDrop").hidden = m.hidden || !$("shDrop").dataset.can; }, "shAlt");
  return b;
}
function renderNext(cur){
  $("shNext").innerHTML=""; $("shAlt").innerHTML=""; $("shMore").innerHTML=""; $("shMore").hidden=true;
  $("shNextH").textContent=""; $("shAlt").hidden=false;
  const units=remainingUnitsInSet(P.steps, P.i);
  if (units.length){
    /* the planned one is the big button; the others wait under "Something else is free". At the gym each
       of them rests first; at home the rest is the second button's. */
    const secs=cur.restIn||0, goTo = (u, rest) => ready(()=>onward(u, rest));
    units.forEach((u,idx)=>{
      const first=P.steps.find((s,k)=>k>P.i && s.unit===u);
      if (idx===0) nextBtn(`Next: ${first.name}`, [secs ? `${fmtSecs(secs)} rest first` : "", howOf(first)].filter(Boolean).join(" · "), true, goTo(u, secs));
      else nextBtn(first.name, howOf(first), false, goTo(u, secs), "shMore");
    });
    if (secs) nextBtn("Go now, no rest", "", false, goTo(units[0], 0), "shAlt");
    else nextBtn("Rest 60 s first", "", false, goTo(units[0], 60), "shAlt");
    moreToggle();
    confirmBtn("I'm done lifting for today","Skip to what's after", ready(stopLifting), "shMore");
  } else {
    const nx=P.steps[P.i+1];
    if (nx && nx.isRest){
      const left=roundsLeft(P.steps, P.i);
      nextBtn(/^Active rest: /.test(nx.name) ? `${nx.name.replace("Active rest: ","").replace(/^./,c=>c.toUpperCase())} ${fmtSecs(nx.dur)}, then next round` : `Rest ${fmtSecs(nx.dur)}, then next round`,
        `Round done. ${left} to go.`, true, ready(()=>restInto(P.i+1)));
      nextBtn("Skip the rest, go now","", false, ready(()=>{ edit({op:"noRest", at:P.i}); continueTo(P.i+1); }), "shAlt");
      confirmBtn("That's enough lifting", "Skip the rounds left", ready(stopLifting), "shAlt");
    } else {
      $("shAlt").hidden=true;
      nextBtn(nx ? `On to ${BLOCKS[nx.block].name.toLowerCase()}` : "Finish", nx ? `Lifting done. Next: ${nx.name}` : "Lifting done", true, ready(()=>continueTo(P.i+1)));
    }
  }
  /* dropping this lift for the rest of today is one of the other choices */
  const later=P.steps.some((s,k)=>k>P.i && s.slot===cur.slot);
  const dropBtn=$("shDrop"); dropBtn.dataset.can = later ? "1" : ""; dropBtn.hidden=true;
  dropBtn.textContent=`Drop ${cur.name.toLowerCase()} for the rest of today`;
  dropBtn.onclick=()=>{ edit({op:"dropLater", at:P.i, slot:cur.slot}); renderNext(cur); };
}
/* what was logged, in one line: "10 reps · 40 lb each" */
function renderSum(){
  const c=S.cur, v=$("shRepsIn").value, w=c.track ? $("shTrackIn").value : (S.rows[0]&&S.rows[0].load);
  $("shSumT").textContent = [S.isReps ? `${v||0} ${S.rows.length>1?"reps a side":"reps"}` : `${v||0} s`,
    w ? `${w} lb${c.db==="AB"?" each":""}` : ""].filter(Boolean).join(" · ");
}

function openSetSheet(){
  if (P.ending) return;   /* closing an interrupted session: sets nobody confirmed aren't logged */
  const cur=P.steps[P.i]; P.setEndAt=Date.now();
  sheetParts({rate:true}); $("shFeel").classList.remove("ask");
  $("shKick").textContent = cur.sl ? `${cur.sl} done` : "Set done";
  $("shTitle").textContent = cur.name;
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
  $("shRepsLab").textContent = isReps ? (unitSteps.length>1 ? "Reps per side" : "Reps done") : "Seconds held";
  /* nudge the count: a rep at a time, or 5 seconds for a hold */
  const nudge = isReps ? 1 : 5;
  $("shRepsDn").dataset.step=-nudge; $("shRepsDn").textContent=`−${nudge}`; $("shRepsDn").setAttribute("aria-label", isReps ? "One rep less" : "5 seconds less");
  $("shRepsUp").dataset.step=nudge;  $("shRepsUp").textContent=`+${nudge}`;  $("shRepsUp").setAttribute("aria-label", isReps ? "One rep more" : "5 seconds more");
  $("shNotDone").hidden=false; $("shNotDone").textContent="I didn't do this set"; $("shNotDone").onclick=()=>setSkipped(!S.skipped);
  /* Done tapped before rep 1 (lead, above): probably a skip, so say where the skip is */
  $("shRepsIn").value = isReps ? cur.reps : (held ?? cur.secs ?? "");
  $("shRepsIn").oninput = e=>{ const v=parseInt(e.target.value); rows.forEach(r=>r.reps_or_seconds = v>=0 ? v : ""); save(); renderSum(); };
  if (cur.track) $("shTrackIn").oninput=$("shTrackIn").onchange=e=>{ logW(cur.track, e.target.value); const v=parseFloat(e.target.value); rows.forEach(r=>r.load = v>0 ? v : ""); save(); renderSum(); if (P.feel) $("shAdvice").innerHTML=adviceFor(cur,P.feel); };
  /* the fields stay shut unless something was different from the plan */
  $("shEdit").hidden=true; $("shChg").setAttribute("aria-expanded","false");
  $("shChg").onclick=()=>{ const e=$("shEdit"); e.hidden=!e.hidden; $("shChg").setAttribute("aria-expanded", String(!e.hidden)); };
  $("shPlan").textContent = isReps ? `${PLANNED_RIR} is the plan` : "";
  renderSum();
  const fe=$("shFeel"); fe.innerHTML="";
  [0,1,2,3,4].forEach(n=>{
    const b=document.createElement("button"); b.type="button"; b.textContent = n===4 ? "4+" : String(n); b.setAttribute("aria-pressed","false");
    b.setAttribute("aria-label", `${n===4?"4 or more":n} reps in reserve`);
    b.onclick=()=>{ fe.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x===b))); fe.classList.remove("ask");
      /* a rating 3+ away from last set's at the same weight is probably a mis-tap: ask once */
      const prev=st.sets.filter(r=>r.session_id===P.sid && r.exercise===cur.name && r.set_no===(cur.set||1)-1 && r.RIR!=="").pop();
      const load=rows[0]&&rows[0].load;
      if (prev && Math.abs(prev.RIR-n)>=3 && String(prev.load)===String(load) && P.confirmRir!==n){
        P.confirmRir=n; $("shAdvice").innerHTML=`Last set was RIR ${prev.RIR===4?"4+":prev.RIR} at the same weight. <b>Tap ${n===4?"4+":n} again</b> if that's right.`;
        b.setAttribute("aria-pressed","false"); return; }
      P.confirmRir=null;
      rows.forEach(r=>r.RIR=n); save();
      const feel = feelFor(n, parseInt($("shRepsIn").value)||cur.reps||0, cur.reps); P.feel=feel; $("shAdvice").innerHTML=adviceFor(cur,feel); };
    fe.appendChild(b);
  });
  /* a hold to failure, against its goal */
  if (cur.up && held!==null){ const goal=Math.round(cur.dur-lead), d=held-goal;
    $("shAdvice").innerHTML=`<b>${held} s</b> against a goal of ${goal} s: ${d>0 ? `<b>${d} s past it</b>.` : d===0 ? "right on it." : `${-d} s short.`}`; }
  if (P.t < lead) $("shAdvice").innerHTML="Tapped before the set started. If you skipped it, tap <b>I didn't do this set</b>.";
  renderNext(cur);
  sheetShow(true); CUE.setEnd(); say("Set done. How many reps were left?");
}

export function initSetSheet(){
  /* a set's last step: reps, reps in reserve, what's next. Asked even after time away, since it needs you. */
  decision("set", {when:"end", order:0, applies:(s,i)=>unitEnds(P.steps, i), ask:openSetSheet, away:"ask"});
}
