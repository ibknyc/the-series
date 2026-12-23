/* When the work is done: offer the cool-down, or finish without it. The session is logged as complete
   before this shows (player/session.js), so closing the app here loses nothing. */
import { total } from "../engine/steps.js";
import { P } from "./state.js";
import { decision } from "./decisions.js";
import { say } from "./audio.js";
import { finish } from "./session.js";
import { sheetShow, sheetDismiss, sheetParts, sheetHead, nextBtn, continueTo } from "./sheet.js";

function offerCooldown(){
  const rest=P.steps.slice(P.i).filter(s=>s.optional), mins=Math.max(1, Math.round(total(rest)/60)), areas=P.steps[P.i].coolFor||[];
  sheetParts(); sheetHead("Work done and logged", `${mins}-minute cool-down?`, areas.length ? `For your ${areas.join(", ")}` : "");
  nextBtn("Finish here", "", false, ()=>{ sheetDismiss(); finish(); });
  nextBtn("Stretch", "", true, ()=>continueTo(P.i));
  sheetShow(true);
  say("The work is done. The cool-down is optional.");
}
export function initCooldownSheet(){
  /* the first optional step: offer the cool-down. Away, it just runs. */
  decision("cooldown", {when:"start", order:0, applies:s=>!!s.optional && !P.cooled, ask:()=>{ P.cooled=true; offerCooldown(); }, away:()=>{ P.cooled=true; }});
}
