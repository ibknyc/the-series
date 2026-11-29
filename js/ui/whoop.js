/* WHOOP on the home screen: connect this device once, and after that your sessions get WHOOP's strain,
   heart rate and zone minutes on their own (sync/whoop.js). Hidden until the sync server is set up. */
import { $ } from "../util/dom.js";
import { showing } from "../util/screens.js";
import { whoopOn, whoopState, connectUrl, checkWhoop, syncWhoop } from "../sync/whoop.js";

const ago = t => { const m=Math.round((Date.now()-t)/60000); return m<1 ? "just now" : m<60 ? `${m} min ago` : m<1440 ? `${Math.round(m/60)} h ago` : `${Math.round(m/1440)} days ago`; };
export function renderWhoop(){
  const box=$("whoopBox"); box.hidden=!whoopOn(); if (box.hidden) return;
  const d=whoopState();
  $("whoopGo").textContent = d.connected ? "Check now" : waiting ? "Waiting for WHOOP…" : "Connect WHOOP";
  $("whoopNote").textContent = d.msg || (d.connected
    ? `Connected. Each session gets WHOOP's strain, heart rate and zone minutes on its own${d.at ? `; last looked ${ago(d.at)}` : ""}.`
    : "Connect once and each session fills in WHOOP's strain, heart rate and zone minutes on its own. It opens WHOOP's sign-in; come back here when it says connected.");
}
let busy=false;
/* ask the server whether this device is connected (when it wasn't), then fill in recent sessions */
async function refresh(force){
  if (busy || !whoopOn() || showing("player")) return;
  busy=true;
  try{
    let d=whoopState();
    if (!d.connected || force) d=await checkWhoop();
    if (d.connected) await syncWhoop({force});
  } finally { busy=false; renderWhoop(); }
}
/* WHOOP's sign-in opens over the app (on an iPhone, a browser sheet the app may not hear close), so ask the
   server every few seconds, for up to 5 minutes, until it says connected */
let waiting=null;
function waitForConnect(){
  clearInterval(waiting); let n=0;
  $("whoopGo").textContent="Waiting for WHOOP…";
  waiting=setInterval(async()=>{
    const d=await checkWhoop();
    if (d.connected || ++n>=100){ clearInterval(waiting); waiting=null; if (d.connected) await syncWhoop({force:true}); renderWhoop(); }
  }, 3000);
}
export function initWhoop(){
  if (!whoopOn()) return;
  $("whoopGo").onclick=()=>{
    if (whoopState().connected) refresh(true);
    else { window.open(connectUrl(), "_blank"); waitForConnect(); }
  };
  /* back from WHOOP's sign-in, or from another app */
  document.addEventListener("visibilitychange", ()=>{ if (!document.hidden) refresh(false); });
  refresh(false);
}
