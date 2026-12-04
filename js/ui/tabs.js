/* The three parts of the home screen: Today, Progress, Settings. One shows at a time; Start belongs to Today. */
import { $, icon } from "../util/dom.js";
import { on } from "../util/bus.js";
import { ICONS } from "../data/options.js";
import { closeOptions, renderToday } from "./today.js";

const TABS=[{id:"tabToday", name:"Today", icon:"today"}, {id:"tabProgress", name:"Progress", icon:"chart"}, {id:"tabSettings", name:"Settings", icon:"sliders"}];
let cur="tabToday";

function draw(){
  TABS.forEach(t=>{ $(t.id).hidden = t.id!==cur; });
  $("startBar").hidden = cur!=="tabToday";
  [...$("tabs").children].forEach((b,i)=>{ if (TABS[i].id===cur) b.setAttribute("aria-current","page"); else b.removeAttribute("aria-current"); });
}
function show(id){ if (cur==="tabToday" && id!==cur){ closeOptions(); renderToday(); } cur=id; draw(); scrollTo(0,0); }
export function initTabs(){
  TABS.forEach(t=>{ const b=document.createElement("button"); b.type="button"; b.innerHTML=`${icon(ICONS[t.icon], 22)}<span>${t.name}</span>`;
    b.onclick=()=>show(t.id); $("tabs").appendChild(b); });
  on("tab:show", show);
  draw();
}
