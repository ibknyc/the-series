/* WHOOP on the home screen: connect this device once, and after that your sessions get WHOOP's strain,
   heart rate and zone minutes on their own (sync/whoop.js). Hidden until the sync server is set up. */
import { $ } from "../util/dom.js";
import { showing } from "../util/screens.js";
import { emit } from "../util/bus.js";
import { whoopOn, whoopState, connectUrl, checkWhoop, syncWhoop, syncRecovery } from "../sync/whoop.js";

const ago = t => { const m=Math.round((Date.now()-t)/60000); return m<1 ? "just now" : m<60 ? `${m} min ago` : m<1440 ? `${Math.round(m/60)} h ago` : `${Math.round(m/1440)} days ago`; };
export function renderWhoop(){
  const box=$("whoopBox"); box.hidden=!whoopOn(); if (box.hidden) return;
  const d=whoopState();
  const rescope = d.connected && d.recovery===false;
  $("whoopGo").textContent = waiting ? "Waiting for WHOOP…" : rescope ? "Connect again" : d.connected ? "Check now" : "Connect WHOOP";
  $("whoopNote").textContent = d.msg || (rescope
    ? "Connect again to let the app read your recovery too: WHOOP asks once for the new permission. Your sessions keep filling in meanwhile."
    : d.connected
    ? `Connected. Today's recovery color comes from WHOOP, and each session gets its strain, heart rate and zone minutes${d.at ? `; last looked ${ago(d.at)}` : ""}.`
    : "Connect once: today's recovery color comes from WHOOP, and each session fills in its strain, heart rate and zone minutes. It opens WHOOP's sign-in; come back here when it says connected.");
}
let busy=false;
/* ask the server whether this device is connected (when it wasn't), then fill in recent sessions */
async function refresh(force){
  if (busy || !whoopOn() || showing("player")) return;
  busy=true;
  try{
    let d=whoopState();
    if (!d.connected || force || d.recovery===null || d.recovery===undefined) d=await checkWhoop();
    if (d.connected){ await syncRecovery({force}); await syncWhoop({force}); emit("whoop:synced"); }
  } finally { busy=false; renderWhoop(); }
}
/* WHOOP's sign-in opens over the app (on an iPhone, a browser sheet the app may not hear close), so ask the
   server every few seconds, for up to 5 minutes, until it says connected */
let waiting=null;
function waitForConnect(){
  clearInterval(waiting); let n=0;
  $("whoopGo").textContent="Waiting for WHOOP…";
  waiting=setInterval(async()=>{
    /* connecting again for recovery: wait until the server says the new sign-in allows it */
    const d=await checkWhoop(), done = d.connected && d.recovery!==false;
    if (done || ++n>=100){ clearInterval(waiting); waiting=null; if (done){ await syncRecovery({force:true}); await syncWhoop({force:true}); emit("whoop:synced"); } renderWhoop(); }
  }, 3000);
}
export function initWhoop(){
  if (!whoopOn()) return;
  $("whoopGo").onclick=()=>{
    const d=whoopState();
    if (d.connected && d.recovery!==false) refresh(true);
    else { window.open(connectUrl(), "_blank"); waitForConnect(); }
  };
  /* back from WHOOP's sign-in, or from another app */
  document.addEventListener("visibilitychange", ()=>{ if (!document.hidden) refresh(false); });
  refresh(false);
}
