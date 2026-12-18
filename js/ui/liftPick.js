/* Today's lifting, right under the suggestion tiles on a gym lifting day: what's free at the gym, and legs
   off. Both hold for today only, so a busy rack or tired legs never means a trip to Settings (Dec 17).
   Settings keeps what the gym has; tomorrow starts from there again. */
import { $ } from "../util/dom.js";
import { st, commit } from "../store.js";
import { EQ_GYM } from "../data/catalog.js";
import { legsOffDay, legsOff, setLegsOff } from "../progress/today.js";
import { eqToday, setGearToday, resetGearToday, liftGear, gearChanged } from "../progress/gear.js";

const NAME = id => (EQ_GYM.find(e=>e.id===id)||{name:id}).name;

function renderGear(){
  const eq=eqToday(), row=$("gearRow"); row.innerHTML="";
  liftGear().forEach(id=>{
    const b=document.createElement("button"); b.type="button"; b.textContent=NAME(id);
    b.setAttribute("aria-pressed", String(!!eq[id]));
    b.onclick=()=>{ setGearToday(id, !eq[id]); commit(); };
    row.appendChild(b);
  });
  const ch=gearChanged().filter(id=>liftGear().includes(id)), n=$("gearNote");
  if (!ch.length){ n.textContent="Tap off anything taken. Today only."; return; }
  const off=ch.filter(id=>!eq[id]).map(NAME), on=ch.filter(id=>eq[id]).map(NAME);
  n.innerHTML=[off.length ? `${off.join(", ")} off` : "", on.length ? `${on.join(", ")} on` : ""].filter(Boolean).join(", ")
    + ` for today. <button type="button" class="linkbtn" id="gearReset">Back to usual</button>`;
  $("gearReset").onclick=()=>{ resetGearToday(); commit(); };
}
export function renderLiftPick(){
  const show=legsOffDay(); $("liftBox").hidden=!show; if (!show) return;
  renderGear();
  $("legsOn").checked=legsOff();
  $("legsNote").textContent = legsOff()
    ? "No leg press, RDL or single-leg work today: an extra push and pull instead. Back to normal tomorrow."
    : "Tired legs? Drop the leg work for today and get an extra push and pull instead.";
}
export function initLiftPick(){
  $("legsOn").onchange=e=>{ setLegsOff(e.target.checked); commit(); };
}
