/* The sheet that slides up over the player when it needs you: after a set, after a machine block,
   to swap, to end early. This file is the frame; each use fills it in. They all work the same way: a title,
   only what there is to set, one green button, always last. The × (closer) is there when you can just go back;
   there's no "never mind" button. Changing the plan is the swap sheet's job, nobody else's. */
import { $ } from "../util/dom.js";
import { on } from "../util/bus.js";
import { P } from "./state.js";
import { hush } from "./audio.js";
import { closePops } from "./pop.js";
import { setRun, retotal, go } from "./session.js";

/* something over the player that needs you (the sheet, or getting in frame to film): the clock stops, and starts again after */
export function hold(on){ closePops(); P.sheet=on; if (on){ P.run=false; P.lastCue=null; hush(); } else setRun(true); }
export function sheetShow(isOpen){ $("sheet").hidden=!isOpen; hold(isOpen); }
/* close without restarting the clock (the session is ending) */
export function sheetDismiss(){ $("sheet").hidden=true; P.sheet=false; }
/* which parts of the sheet show */
export function sheetParts({rate=false, cardio=false, best=false, extra=false}={}){
  $("shRate").hidden=!rate; $("shCardio").hidden=!cardio; $("shBest").hidden=!best; $("shExtra").hidden=!extra;
  $("shNext").innerHTML=""; closer(null);
}
/* the title, a few words over it, and a line above the buttons; either can be empty */
export function sheetHead(kick, title, line=""){ $("shKick").textContent=kick; $("shTitle").textContent=title; $("shNextH").textContent=line; }
/* the × in the corner: what going back does. null = no way back, the sheet needs an answer */
export function closer(fn=()=>sheetShow(false)){ $("shX").hidden=!fn; $("shX").onclick=fn; }
export function nextBtn(label, sub, primary, fn){
  const b=document.createElement("button"); if (primary) b.className="primary";
  const l=document.createElement("span"); l.textContent=label; b.appendChild(l);
  if (sub){ const s=document.createElement("small"); s.textContent=sub; b.appendChild(s); }
  b.onclick=fn; $("shNext").appendChild(b); return b;
}
/* buttons that throw away the rest of the lifting need a second tap: a fat finger shouldn't end the session */
export function confirmBtn(label, fn){
  nextBtn(label, "", false, function(){ const b=this; if (b.dataset.armed){ fn(); return; }
    b.dataset.armed="1"; b.innerHTML="<span>Tap again to end the lifting</span>";
    setTimeout(()=>{ if (b.isConnected){ delete b.dataset.armed; b.innerHTML=`<span>${label}</span>`; } }, 4000); });
}
export function continueTo(i){ sheetShow(false); retotal(); go(i); }

export function initSheet(){
  on("player:stopped", ()=>{ $("sheet").hidden=true; });
}
