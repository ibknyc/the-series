/* The stair loop's options. Shows only when today's session goes round the park stairs.
   Ride or jog, and another climb of the back stairs, are asked on the way (player/stairSheet.js). */
import { $ } from "../util/dom.js";
import { st, commit } from "../store.js";
import { fmtSecs } from "../util/format.js";
import { STAIR_LOOP } from "../data/cardio.js";
import { sessionFor } from "../progress/today.js";
import { renderPark } from "./park.js";

export function renderStairs(){
  const stairsToday = sessionFor(st.rec).some(x=>x.climb);
  try{ renderPark(); }catch(e){}
  $("stairBox").hidden = !stairsToday;
  if (!stairsToday) return;
  $("stOn").checked=st.stations!==false; $("ldOn").checked=!!st.longDay;
  const best=st.stairs&&st.stairs["Back stairs"];
  $("stairNote").textContent = "Citi Bike or jog is asked as you leave, and again when you head home. "
    + "Up the stairs, down the paths: each big stair, then down to the small stairs, then over to the next. Tap at every top and every arrival; your times become next session's targets. "
    + (st.phase>=3 ? `The back stairs go once a loop; at the top you're offered another climb while the loop is on track for ${STAIR_LOOP.min/60}–${STAIR_LOOP.max/60} minutes. ` : "")
    + "Moves at the top add 2 reps every stair day this phase, up to +6." + (best ? ` Back stairs best: ${fmtSecs(best.best)}.` : "");
}
export function initStairs(){
  const sw = (id, key) => { $(id).onchange=e=>{ st[key]=e.target.checked; commit(); }; };
  sw("ldOn","longDay"); sw("stOn","stations");
}
