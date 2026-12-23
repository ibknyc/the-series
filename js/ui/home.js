/* The home screen: each section draws itself from saved state. Any change redraws all of it. */
import { on } from "../util/bus.js";
import { show } from "../util/screens.js";
import { renderResume } from "./resume.js";
import { renderNudge } from "./nudge.js";
import { renderSetup } from "./setup.js";
import { renderProgress } from "./progress.js";
import { renderWhoop } from "./whoop.js";
import { renderToday } from "./today.js";
import { renderCardioPick } from "./cardioPick.js";
import { renderStairs } from "./stairsBox.js";
import { renderLiftPick } from "./liftPick.js";
import { renderBalance } from "./balance.js";
import { renderWeights } from "./weightsBox.js";
import { renderQuick } from "./quick.js";
import { renderPlan } from "./plan.js";
import { renderGates } from "./gates.js";
import { renderWeek } from "./week.js";
import { renderWhoopImport } from "./whoopImport.js";

export function renderHome(){
  renderToday();   /* first: it settles today's place and session, which the rest draw from */
  renderResume();
  renderNudge();
  renderSetup();
  renderWhoop();
  try{ renderCardioPick(); }catch(e){ console.error(e); }
  renderStairs();
  renderLiftPick();
  renderWeights();
  renderQuick();
  renderPlan();
  renderBalance();
  renderGates();
  renderProgress();
  renderWeek();
  renderWhoopImport();
}
export function initHome(){
  on("state:changed", renderHome);
  on("session:left", ()=>{ show("home"); renderHome(); });
}
