/* Settings' buttons: update, test sound, export and backup; and the breath sounds switch. */
import { $ } from "../util/dom.js";
import { st, save, restore, changed, commit } from "../store.js";
import { APP_VER } from "../version.js";
import { BEAT, COUNT_IN } from "../engine/steps.js";
import { CUE, unlockAudio } from "../player/audio.js";
import { lastStall } from "../player/session.js";
import { exportZip, exportBackup } from "../export/index.js";

/* what a button just did, under the buttons */
const say = text => { $("ioNote").textContent=text; $("ioNote").hidden=false; };
/* every sound a session leans on, in the order you'd hear them */
async function testSound(){
  const f=lastStall();
  say("3 ticks, GO, halfway, end of set, then a breath in and out. Nothing? Turn the media volume up."+(f ? ` Last freeze: ${f.secs} s, ${f.at} s into ${f.step}, ${f.d}.` : ""));
  await unlockAudio();
  [[0,"tick"],[BEAT,"tick"],[2*BEAT,"tick"],[COUNT_IN,"go"],[3.5,"half"],[5,"setEnd"],[7.5,"inhale"],[11.5,"exhale"]].forEach(([t,k])=>setTimeout(()=>CUE[k](), t*1000));
}
function restoreFrom(e){
  const f=e.target.files[0]; if (!f) return;
  const r=new FileReader();
  r.onload=()=>{
    try{
      const d=JSON.parse(r.result);
      if (!d || typeof d!=="object" || !("phase" in d)) throw new Error("not a Series export");
      if (!confirm("Replace everything on this device with the imported file?")) return;
      restore(d); say("Imported.");
    }catch(err){ say("That file didn't look like a Series export. Nothing changed."); }
    e.target.value="";
  };
  r.readAsText(f);
}
/* Ask for the new version first: it installs as a whole, then the page reloads onto it.
   If there isn't one, or that doesn't take, throw away the cached copy and load fresh. */
async function forceUpdate(){
  $("fuBtn").textContent="Updating…";
  try{
    const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
    if (reg){ await reg.update(); if (reg.installing || reg.waiting) await new Promise(r=>setTimeout(r, 10000)); }
  }catch(e){}
  try{ if (window.caches) for (const k of await caches.keys()) await caches.delete(k); }catch(e){}
  try{ if (navigator.serviceWorker) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); }catch(e){}
  location.reload();
}
export function initSettings(){
  $("brOn").checked = st.breath!==false;
  const now=()=>{ $("brNow").textContent = st.breath===false ? "off" : "on"; }; now();
  $("brOn").onchange=e=>{ st.breath=e.target.checked; save(); now(); };
  $("testSnd").onclick=testSound;
  $("csvBtn").onclick=()=>{ const T=exportZip();
    say(`Exported ${T.sessions.length} sessions, ${T.sets.length} sets, ${T.cardio.length} cardio blocks, ${T.gates.length} gate tests, ${T.body.length} check-ins.`); };
  $("lastBtn").onclick=()=>{ const l=[...st.log].reverse().find(x=>x.done!=="skipped"); if (l){ exportZip(l.id); say(`Exported ${l.d}${l.start?" "+l.start:""}.`); } else say("Nothing to export yet."); };
  $("expBtn").onclick=()=>{ exportBackup(); commit(); say("Exported. Keep the file somewhere that isn't this phone."); };
  $("impBtn").onclick=()=>$("impFile").click();
  $("impFile").onchange=restoreFrom;
  $("fuBtn").onclick=forceUpdate;
  $("verNote").textContent = APP_VER;
}
