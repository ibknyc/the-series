/* Start-up: load saved state, wire each part, draw the home screen. */
import { initSteppers } from "./util/dom.js";
import { showing } from "./util/screens.js";
import { load } from "./store.js";
import { initSession } from "./player/session.js";
import { initControls } from "./player/controls.js";
import { initSheet } from "./player/sheet.js";
import { initPop } from "./player/pop.js";
import { initFilming } from "./player/filming.js";
import { initSetSheet } from "./player/setSheet.js";
import { initCardioSheet } from "./player/cardioSheet.js";
import { initCooldownSheet } from "./player/cooldownSheet.js";
import { initBestSheet } from "./player/bestSheet.js";
import { initStairSheet } from "./player/stairSheet.js";
import { initHome, renderHome } from "./ui/home.js";
import { initToday } from "./ui/today.js";
import { initCardioPick } from "./ui/cardioPick.js";
import { initStairs } from "./ui/stairsBox.js";
import { initWeights } from "./ui/weightsBox.js";
import { initPlan } from "./ui/plan.js";
import { initLiftPick } from "./ui/liftPick.js";
import { initBalance } from "./ui/balance.js";
import { initWeek } from "./ui/week.js";
import { initWhoopImport } from "./ui/whoopImport.js";
import { initNudge } from "./ui/nudge.js";
import { initResume } from "./ui/resume.js";
import { initDone } from "./ui/done.js";
import { initWhoop } from "./ui/whoop.js";
import { initSettings } from "./ui/settings.js";
import { initTabs } from "./ui/tabs.js";
import { initProgress } from "./ui/progress.js";
import { initSaveWarn } from "./ui/saveWarn.js";

load();
[initSession, initControls, initSheet, initPop, initSetSheet, initFilming, initCardioSheet, initCooldownSheet, initBestSheet, initStairSheet,
 initHome, initToday, initCardioPick, initStairs, initLiftPick, initWeights, initPlan, initBalance, initWeek, initWhoopImport, initNudge, initResume, initDone, initSettings, initWhoop, initTabs, initProgress, initSaveWarn].forEach(init=>init());
initSteppers();
renderHome();
window.__booted = true;   /* tells the boot guard in index.html that the app started */

/* The service worker holds one complete copy of the app per version. When a new one takes over,
   reload onto it, unless a session is running: then it waits for the next open. */
if ("serviceWorker" in navigator){
  window.addEventListener("load",()=>navigator.serviceWorker.register("sw.js",{updateViaCache:"none"}).catch(()=>{}));
  let reloaded=false;
  navigator.serviceWorker.addEventListener("controllerchange",()=>{ if (reloaded || showing("player")) return; reloaded=true; location.reload(); });
}
