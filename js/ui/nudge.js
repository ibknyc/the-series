/* One slim reminder at the top of Today: a WHOOP workout to add, a backup that's overdue, or the weekly
   check-in (progress/upkeep.js says when). */
import { $ } from "../util/dom.js";
import { on, emit } from "../util/bus.js";
import { commit } from "../store.js";
import { backupDue, checkInDue, notNow, hidden } from "../progress/upkeep.js";
import { exportBackup } from "../export/index.js";
import { waiting, showWaiting } from "./whoopImport.js";

function current(){
  const w = !hidden("whoop") && waiting();
  if (w) return {id:"whoop", go:"Look", text:w, act:showWaiting};
  const b=backupDue();
  if (b) return {id:"backup", go:"Back up", act:()=>{ exportBackup(); commit(); },
    text: b.days===null ? "No backup on record. Your history is only on this phone." : `Last backup was ${b.days} days ago. Your history is only on this phone.`};
  if (checkInDue()) return {id:"body", go:"Check in", text:"Weekly check-in: waist and weight.",
    act:()=>{ emit("tab:show", "tabProgress"); $("ciWaist").scrollIntoView({block:"center"}); $("ciWaist").focus({preventScroll:true}); }};
  return null;
}
export function renderNudge(){
  const n=current(); $("nudge").hidden=!n; if (!n) return;
  $("nudgeText").textContent=n.text; $("nudgeGo").textContent=n.go; $("nudgeGo").onclick=n.act;
  $("nudgeNo").onclick=()=>{ notNow(n.id); commit(); };
}
/* the look into WHOOP finishes after the screen is drawn */
export function initNudge(){ on("whoop:found", renderNudge); }
