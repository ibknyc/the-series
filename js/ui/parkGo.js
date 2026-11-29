/* One tap to the park: the stair loop or the stair 4×4 (last time's is lit), then today's recovery color,
   and it starts. Nothing else to set: ride or jog is asked as you leave (player/stairSheet.js). */
import { $ } from "../util/dom.js";
import { st, commit } from "../store.js";
import { RECS } from "../data/catalog.js";
import { PARK, X4 } from "../data/cardio.js";
import { total } from "../engine/steps.js";
import { sessionFor } from "../progress/today.js";
import { unlockAudio } from "../player/audio.js";
import { start } from "../player/session.js";

const parkMode = () => PARK.includes(st.parkMode) ? st.parkMode : "stairs";
const MODES = [["stairs","Stair loop"], [X4,"Stair 4×4"]];

export function renderParkGo(){
  const box=$("parkGo"); box.hidden=!st.eq.stairs; if (box.hidden) return;
  const mode=parkMode(), mr=$("pgMode"); mr.innerHTML="";
  MODES.forEach(([k,n])=>{ const b=document.createElement("button"); b.type="button"; b.textContent=n;
    b.setAttribute("aria-pressed", String(k===mode)); b.onclick=()=>{ st.parkMode=k; commit(); }; mr.appendChild(b); });
  $("pgNote").textContent = `Tap today's recovery to start. Last time: ${st.bikeTo?"Citi Bike":"jog"} there, ${st.bikeHome?"Citi Bike":"jog"} home; you'll be asked as each leg comes up.`;
  const rr=$("pgRec"); rr.innerHTML="";
  RECS.forEach(r=>{
    const mins=Math.round(total(sessionFor(r.id, {type:"cardio", loc:"home", cMode:mode}))/60);
    const b=document.createElement("button"); b.type="button"; b.style.setProperty("--c", `var(--${r.id})`);
    b.innerHTML=`${r.name}<small>${r.id==="red" ? "Easy run, no stairs" : `${mins} min`}</small>`;
    b.setAttribute("aria-label", `Start the ${MODES.find(m=>m[0]===mode)[1].toLowerCase()} on a ${r.name.toLowerCase()} day`);
    b.onclick=()=>{ Object.assign(st, {rec:r.id, type:"cardio", loc:"home", cMode:mode, parkMode:mode}); commit(); unlockAudio(); start(); };
    rr.appendChild(b);
  });
}
