/* When saving to the phone fails (its storage full, or private browsing), say so on whatever screen is up:
   back up now, before anything else goes unsaved. store.js announces it; this is the only place it shows. */
import { $ } from "../util/dom.js";
import { on } from "../util/bus.js";

let quietUntil=0;
export function initSaveWarn(){
  on("store:failed", ()=>{ if (Date.now()<quietUntil) return; $("saveWarn").hidden=false; });
  /* OK hides it for a minute; it comes back if saving still fails after that */
  $("saveWarnX").onclick=()=>{ $("saveWarn").hidden=true; quietUntil=Date.now()+60000; };
}
