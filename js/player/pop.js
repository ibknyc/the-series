/* A small pop-up over the player: a couple of numbers and Done. The clock underneath carries on. */
import { $ } from "../util/dom.js";
import { on } from "../util/bus.js";

const ALL=["popSet","popW"];
export const openPop = id => { $(id).hidden=false; };
export const closePops = () => ALL.forEach(id=>{ $(id).hidden=true; });
export function initPop(){
  ALL.forEach(id=>{ const p=$(id); p.onclick=e=>{ if (e.target===p) closePops(); }; p.querySelector(".popok").onclick=closePops; });
  on("player:stopped", closePops);
}
