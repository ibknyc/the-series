/* Swap: the station's taken, or you're not feeling it. Another variant, another machine,
   another order, skip it, or stop lifting; the one place the plan changes from. On a rest it's about the
   lift coming up. On the finisher: skip the lot, or ride instead: your own, or a class. */
import { st } from "../store.js";
import { MNAME, SWAP_POOL } from "../data/cardio.js";
import { remainingUnitsInSet } from "../engine/plan-edit.js";
import { P } from "./state.js";
import { showStep } from "./view.js";
import { finish, edit } from "./session.js";
import { openExtra } from "./extraSheet.js";
import { sheetShow, sheetParts, sheetHead, closer, nextBtn, confirmBtn, continueTo } from "./sheet.js";

function toMachine(from, to){
  edit({op:"machine", at:P.i, from, to});
  const t=P.t; showStep(); P.t=t; sheetShow(false);
}
/* the finisher's bursts, all of them from here: gone, or a 20-minute Peloton class in their place.
   Made with edit(), so it survives the phone killing the app. */
function afterEdit(){ if (P.i>=P.steps.length){ sheetShow(false); finish(); return; } continueTo(P.i); }
function finisherSheet(){
  const ride = P.loc==="gym" ? st.eq.gympel : st.eq.peloton;
  sheetHead("Instead of", "The finisher"); closer();
  if (ride) nextBtn("My own ride", "", false, ()=>{ edit({op:"partToRide", at:P.i, part:"finisher", ride:{kind:"own", mins:10}, ftp:null}); afterEdit(); });
  if (ride) nextBtn("Peloton class", "20 min", false, ()=>{ edit({op:"partToRide", at:P.i, part:"finisher", ride:{kind:"ivl", mins:20}, ftp:st.ftp||null}); afterEdit(); });
  nextBtn("Skip it", "", false, ()=>{ edit({op:"dropPart", at:P.i, part:"finisher"}); afterEdit(); }).classList.toggle("gap", !!ride);
  sheetShow(true);
}
/* the lift Swap is about: the one you're on, or on a rest the one coming up */
const target = () => P.steps[P.i].isRest && P.steps[P.i+1] && P.steps[P.i+1].unit ? P.i+1 : P.i;
export function openSwap(){
  const at=target(), cur=P.steps[at], start=P.steps.findIndex(s=>s.unit && s.unit===cur.unit), rest=at!==P.i;
  sheetParts();
  if (cur.part==="finisher" && !cur.mach){ finisherSheet(); return; }
  closer();
  if (cur.mach){
    const pool=SWAP_POOL[P.loc==="gym" ? "gym" : "home"].filter(k=>k!==cur.mach);
    const ticked=pool.filter(k=>st.eq[k]), list=ticked.length?ticked:pool;
    sheetHead("Instead of", MNAME(cur.mach));
    list.forEach(k=>nextBtn(MNAME(k), "", false, ()=>toMachine(cur.mach,k)));
    sheetShow(true); return;
  }
  /* a change to the plan, made with edit() so it survives the phone killing the app. On a set, the exercise
     starts again from its first step (both sides of a single-arm move); a rest just carries on. */
  const change = e => { edit(e);
    if (rest && P.steps[P.i+1] && P.steps[P.i+1].unit){ const t=P.t; showStep(); P.t=t; sheetShow(false); return; }
    const to = rest ? P.i+1 : start;
    if (to>=P.steps.length){ sheetShow(false); finish(); return; } P.i=Math.min(P.i, to); continueTo(to); };
  sheetHead("Instead of", cur.name);
  (cur.vnames||[]).forEach((n,vi)=>{ if (vi!==cur.vi) nextBtn(n, "", false, ()=>change({op:"swap", at, slot:cur.slot, vi})); });
  /* another lift first: a second page, so this one stays short */
  const others=remainingUnitsInSet(P.steps, at).filter(u=>u!==cur.unit);
  if (others.length) nextBtn("Do another lift first", "", false, ()=>{
    sheetParts(); closer(openSwap); sheetHead(`Before ${cur.name}`, "Do this first");
    others.forEach(u=>nextBtn(P.steps.find((s,k)=>k>at && s.unit===u).name, "", false, ()=>change({op:"unitFirst", at, unit:u}))); }).classList.add("gap");
  nextBtn("Skip it today", "", false, ()=>change({op:"dropSlot", at})).classList.toggle("gap", !others.length);
  nextBtn("Log something extra", "", false, ()=>openExtra(P.sid, true));
  confirmBtn("Done lifting for today", ()=>change({op:"stopLifting", at:start-1}));
  sheetShow(true);
}
