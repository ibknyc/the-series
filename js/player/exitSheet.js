/* End: under three minutes in, just leave. Otherwise ask whether it counts. */
import { P } from "./state.js";
import { finish, leaveWithoutLogging, minutesIn } from "./session.js";
import { sheetShow, sheetDismiss, sheetParts, sheetHead, closer, nextBtn } from "./sheet.js";

export function openExit(){
  if (P.workDone){ finish(); return; }   /* only the optional cool-down was left: the session is already logged */
  const mins=minutesIn();
  if (mins<3){ leaveWithoutLogging(); return; }
  P.run=false;
  sheetParts(); sheetHead("", `End at ${mins} minutes?`); closer();
  nextBtn("Leave without logging","", false, ()=>{ sheetDismiss(); leaveWithoutLogging(); });
  nextBtn("Log it and finish", "", true, ()=>{ sheetDismiss(); finish(true); });
  sheetShow(true);
}
