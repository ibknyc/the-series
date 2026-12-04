/* Settings: your phase, which days you train at home, and what equipment each place has. */
import { $, seg } from "../util/dom.js";
import { st, commit } from "../store.js";
import { PHASES, GATES, LOCATIONS, EQ_GYM, EQ_HOME } from "../data/catalog.js";
import { homeDays, toggleHomeDay } from "../progress/schedule.js";

const DAYS=[[1,"Mo"],[2,"Tu"],[3,"We"],[4,"Th"],[5,"Fr"],[6,"Sa"],[0,"Su"]];
let eqLoc=null;   /* whose equipment is showing; starts as where you are today */

function renderPhases(){
  const ph=$("phases"); ph.innerHTML="";
  PHASES.forEach(p=>{
    const b=document.createElement("button"); b.className="phase"; b.type="button";
    if ((st.gates[p.n]||[]).filter(Boolean).length===GATES[p.n].length) b.classList.add("cleared");
    b.setAttribute("aria-pressed", String(st.phase===p.n));
    b.innerHTML=`<span class="num">${p.n}</span><span class="phlab">${p.name}</span>`;
    b.onclick=()=>{ st.phase=p.n; commit(); };
    ph.appendChild(b);
  });
}
function renderHomeDays(){
  const row=$("homeDays"), on=homeDays(); row.innerHTML="";
  DAYS.forEach(([n,name])=>{ const b=document.createElement("button"); b.type="button"; b.textContent=name;
    b.setAttribute("aria-pressed", String(on.includes(n))); b.onclick=()=>{ toggleHomeDay(n); commit(); }; row.appendChild(b); });
}
function renderEquipment(){
  const loc=eqLoc||st.loc;
  seg($("eqSeg"), LOCATIONS, loc, id=>{ eqLoc=id; renderEquipment(); });
  const pills=$("eqPills"); pills.innerHTML="";
  (loc==="gym" ? EQ_GYM : EQ_HOME).forEach(e=>{
    const l=document.createElement("label");
    l.innerHTML=`<input type="checkbox" ${st.eq[e.id]?"checked":""}><span class="tick"></span>${e.name}`;
    l.querySelector("input").onchange=ev=>{ st.eq[e.id]=ev.target.checked; commit(); };
    pills.appendChild(l);
  });
  $("eqNote").textContent = loc==="gym" ? "Tick what you can actually get to. Anything busy, hit Swap mid-session and it reshuffles."
    : "Mat, your dumbbells, a wall, and whatever you've ticked. Unticked things show dimmed on Today, marked off.";
}
export function renderSetup(){ renderPhases(); renderHomeDays(); renderEquipment(); }
