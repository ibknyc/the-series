/* Swap: the station's taken, or you're not feeling it. Another variant, another machine,
   another order, or skip it. On the finisher: skip the lot, or ride instead: your own, or a class. */
import { st } from "../store.js";
import { MNAME, SWAP_POOL } from "../data/cardio.js";
import { remainingUnitsInSet } from "../engine/plan-edit.js";
import { P } from "./state.js";
import { showStep } from "./view.js";
import { finish, edit } from "./session.js";
import { openExtra } from "./extraSheet.js";
import { sheetShow, sheetParts, sheetHead, clearNext, nextBtn, continueTo } from "./sheet.js";

/* carry on from a change to the plan, made with edit() so it survives the phone killing the app; the
   exercise starts again from its set's first step (both sides of a single-arm move) */
function replan(e){ const start=P.steps.findIndex(s=>s.unit===P.steps[P.i].unit); edit(e); P.i=start; continueTo(start); }

function toMachine(from, to){
  edit({op:"machine", at:P.i, from, to});
  const t=P.t; showStep(); P.t=t; sheetShow(false);
}
function skipExercise(cur){
  const start=P.steps.findIndex(s=>s.unit===cur.unit);
  edit({op:"dropSlot", at:P.i});
  if (start>=P.steps.length){ sheetShow(false); finish(); return; } continueTo(start);
}
/* the finisher's bursts, all of them from here: gone, or a 20-minute Peloton class in their place.
   Made with edit(), so it survives the phone killing the app. */
function afterEdit(){ if (P.i>=P.steps.length){ sheetShow(false); finish(); return; } continueTo(P.i); }
function finisherSheet(){
  const ride = P.loc==="gym" ? st.eq.gympel : st.eq.peloton;
  sheetHead("The finisher: short bursts to end on", "Skip it, or ride instead", "Your call");
  nextBtn("Skip the finisher", "Straight on to what's next, nothing logged", false, ()=>{ edit({op:"dropPart", at:P.i, part:"finisher"}); afterEdit(); });
  if (ride) nextBtn("My own ride", "Nothing prescribed. It counts until you tap Next", false,
    ()=>{ edit({op:"partToRide", at:P.i, part:"finisher", ride:{kind:"own", mins:10}, ftp:null}); afterEdit(); });
  if (ride) nextBtn("Peloton instead · 20 min", "A 20-minute HIIT or Tabata class, timed by the app", false,
    ()=>{ edit({op:"partToRide", at:P.i, part:"finisher", ride:{kind:"ivl", mins:20}, ftp:st.ftp||null}); afterEdit(); });
  nextBtn("Never mind", "", true, ()=>sheetShow(false));
  sheetShow(true);
}
export function openSwap(){
  const cur=P.steps[P.i];
  sheetParts(); clearNext();
  if (cur.part==="finisher" && !cur.mach){ finisherSheet(); return; }
  if (cur.mach){
    const pool=SWAP_POOL[P.loc==="gym" ? "gym" : "home"].filter(k=>k!==cur.mach);
    const ticked=pool.filter(k=>st.eq[k]), list=ticked.length?ticked:pool;
    sheetHead("Not feeling it, or it's taken?", `Instead of the ${MNAME(cur.mach).toLowerCase()}`, "Switch to");
    list.forEach(k=>nextBtn(MNAME(k), `Every ${MNAME(cur.mach).toLowerCase()} block left today`, false, ()=>toMachine(cur.mach,k)));
    nextBtn("Never mind", "", true, ()=>sheetShow(false));
    sheetShow(true); return;
  }
  sheetHead("Station taken, or not feeling it?", `Instead of ${cur.name.toLowerCase()}`, "Skip it, or swap it");
  nextBtn(`Skip ${cur.name.toLowerCase()} today`, "Drops every set of it, nothing logged", false, ()=>skipExercise(cur));
  (cur.vnames||[]).forEach((n,vi)=>{ if (vi===cur.vi) return; nextBtn(`Swap to ${n.toLowerCase()}`, "The remaining sets too, just for today", false, ()=>replan({op:"swap", at:P.i, slot:cur.slot, vi})); });
  remainingUnitsInSet(P.steps, P.i).filter(u=>u!==cur.unit).forEach(u=>{
    const first=P.steps.find((s,k)=>k>P.i && s.unit===u);
    nextBtn(`Do ${first.name.toLowerCase()} first`, "Come back to this one", false, ()=>replan({op:"unitFirst", at:P.i, unit:u}));
  });
  nextBtn("Log something extra", "An exercise that isn't in the plan", false, ()=>openExtra(P.sid, true));
  nextBtn("Never mind", "", true, ()=>sheetShow(false));
  sheetShow(true);
}
