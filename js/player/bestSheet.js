/* Steps that ask for a number instead of logging the time spent on them.
   Crow: the step is time to keep trying; what's logged is your best hold, in seconds, as "Crow". */
import { $ } from "../util/dom.js";
import { st, save } from "../store.js";
import { GATES } from "../data/catalog.js";
import { holdBest } from "../progress/holds.js";
import { touch } from "../log/entries.js";
import { setRow } from "../log/rows.js";
import { P } from "./state.js";
import { decision } from "./decisions.js";
import { CUE, say } from "./audio.js";
import { sheetShow, sheetParts, sheetHead, nextBtn, continueTo } from "./sheet.js";

/* this phase's test for the hold, in seconds, if it has one ("Crow held 5 seconds") */
function testFor(name){
  const m=(GATES[st.phase]||[]).map(t=>t.match(new RegExp(`^${name} held (\\d+) seconds`))).find(Boolean);
  return m ? +m[1] : 0;
}
function openBest(){
  const s=P.steps[P.i], name=s.logAs||s.name, best=holdBest(name), test=testFor(name);
  sheetParts({best:true}); sheetHead("", s.name);
  $("shBestIn").value="";
  $("shBestNote").textContent = [best ? `Best: ${best} s.` : "", test ? `Goal: ${test} s.` : ""].filter(Boolean).join(" ");
  const done = () => { s.logged=true; continueTo(P.i+1); };
  const log = secs => { if (P.sid){ st.sets.push(setRow(P, {...s, name}, {amount:secs, measure:"seconds"})); touch(P.sid); save(); } done(); };
  nextBtn("Didn't try today", "", false, done);
  nextBtn("Log it", "", true, ()=>{
    const v=parseFloat($("shBestIn").value);
    if (!(v>=0)){ $("shBestNote").textContent="Set your best hold. 0 if your feet never left the floor."; $("shBestIn").focus(); return; }
    log(Math.round(v*10)/10); });
  sheetShow(true); CUE.setEnd(); say("What was your best hold?");
}
export function initBestSheet(){
  /* a step that asks for a number instead of logging its time: crow, your best hold */
  decision("best", {when:"end", order:2, applies:s=>s.ask==="best" && !s.logged, ask:openBest});
}
