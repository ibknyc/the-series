/* One slim reminder at the top of Today: a backup that's overdue, or the weekly check-in (progress/upkeep.js). */
import { $ } from "../util/dom.js";
import { emit } from "../util/bus.js";
import { commit } from "../store.js";
import { backupDue, checkInDue, notNow } from "../progress/upkeep.js";
import { exportBackup } from "../export/index.js";

function current(){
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
