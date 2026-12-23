/* Last 7 days, and logging a session done without the timer. */
import { $, icon } from "../util/dom.js";
import { dkey, hhmm } from "../util/time.js";
import { st, realLog, changed } from "../store.js";
import { TYPE_NAME } from "../data/catalog.js";
import { ICONS } from "../data/options.js";
import { newEntry } from "../log/entries.js";
import { hardMinutes, HARD_GOAL } from "../progress/effort.js";

/* what each day held, by the icon its type has on the picks */
const ICON_OF={full:"full", strength:"lift", yoga:"yoga", mix:"ginga", cardio:"pulse", quick:"quick"};
export function renderWeek(){
  const wk=$("week"); wk.innerHTML="";
  const letters=["S","M","T","W","T","F","S"]; let sessions=0, quick=0;
  for(let i=6;i>=0;i--){
    const d=new Date(); d.setDate(d.getDate()-i); const key=dkey(d);
    const es=realLog().filter(l=>l.d===key), last=es.filter(l=>l.t!=="quick").at(-1)||es.at(-1);
    sessions+=es.filter(l=>l.t!=="quick").length; quick+=es.filter(l=>l.t==="quick").length;
    const el=document.createElement("div"); el.className="day"+(i===0?" istoday":"")+(last ? last.t==="quick" ? " lite" : " on" : "");
    el.innerHTML=`<span class="pip">${last ? icon(ICONS[ICON_OF[last.t]||"pulse"], 24) : ""}${es.length>1?`<b>${es.length}</b>`:""}</span><span>${letters[d.getDay()]}</span>`;
    el.setAttribute("role","img"); el.setAttribute("aria-label", `${d.toLocaleDateString(undefined,{weekday:"long"})}: ${es.length ? es.map(e=>`${TYPE_NAME[e.t]||"session"}, ${e.m} min`).join("; ") : "nothing"}`);
    wk.appendChild(el);
  }
  $("wkH").innerHTML=`This week <small>${sessions} ${sessions===1?"workout":"workouts"}${quick ? ` · ${quick} quick` : ""}</small>`;
  fillManDay();
  $("manNote").textContent = `Logs as ${TYPE_NAME[st.type]} at ${st.loc==="gym"?"the gym":"home"}, like Today is set.`;
  /* minutes in zone 4-5 this week, against the goal */
  const hm=hardMinutes();
  $("hardBar").firstElementChild.style.width=`${Math.min(100, 100*hm/HARD_GOAL)}%`;
  $("hardBar").setAttribute("aria-label", `${hm} of ${HARD_GOAL} minutes in zone 4 to 5 this week`);
  $("hardRow").classList.toggle("met", hm>=HARD_GOAL);
  $("hardNum").innerHTML=`${Math.round(hm)}<span>/${HARD_GOAL} hard min</span>`;
}
function fillManDay(){
  const sel=$("manDay"), keep=sel.value; sel.innerHTML="";
  for (let i=0;i<7;i++){
    const d=new Date(); d.setDate(d.getDate()-i);
    const o=document.createElement("option"); o.value=dkey(d);
    o.textContent = i===0 ? "Today" : i===1 ? "Yesterday" : d.toLocaleDateString(undefined,{weekday:"long"});
    sel.appendChild(o);
  }
  if (keep && [...sel.options].some(o=>o.value===keep)) sel.value=keep;
}
export function initWeek(){
  $("manBtn").onclick=()=>{
    const v=parseInt($("manMins").value)||0, day=$("manDay").value, tm=$("manTime").value;
    if (v<1){ $("manMins").focus(); return; }
    const m=Math.min(240,v);
    let end=""; if (tm){ const [h,mi]=tm.split(":").map(Number), e=new Date(2000,0,1,h,mi+m); end=hhmm(e); }
    newEntry({d:day, start:tm||"", end, m, done:"full", manual:true});
    $("manMins").value=""; $("manTime").value=""; changed();
  };
  $("skipBtn").onclick=()=>{ newEntry({d:$("manDay").value, start:"", end:"", m:0, done:"skipped"}); $("manNote").textContent="Skipped day logged. It shows in the export but doesn't count toward the week."; };
}
