/* The top of Today: the day, your recovery, where you are, and what to do: one suggestion with its reason,
   three others, and the rest under More. Also the day's switches (second session, A or B), under "Change today". */
import { $, seg, icon } from "../util/dom.js";
import { today } from "../util/time.js";
import { st, save, commit } from "../store.js";
import { emit } from "../util/bus.js";
import { RECS, TYPE_NAME } from "../data/catalog.js";
import { CARDIO } from "../data/cardio.js";
import { ICONS } from "../data/options.js";
import { planned } from "../engine/steps.js";
import { sessionFor, loggedToday, isSecond, abNext, cardioAvailable } from "../progress/today.js";
import { syncLoc, setLocToday } from "../progress/schedule.js";
import { syncRec, tapRec, whoopToday, recBand } from "../progress/recovery.js";
import { whoopOn, whoopState } from "../sync/whoop.js";
import { available, switchedOff, currentOption, applyOption, picked, overFor, suggestions, topFour } from "../progress/suggest.js";
import { weather, refreshWeather } from "../sync/weather.js";

const PLACES=[{id:"home",name:"Home"},{id:"gym",name:"Gym"}];
let open=false;      /* are the options past the first four showing */
let recOpen=false;   /* are the recovery colors */

const mins = o => { try{ return Math.round(planned(sessionFor(st.rec, overFor(o)))/60); }catch(e){ return 0; } };
const pick = o => () => { applyOption(o); commit(); };

/* Today's session: yours if you picked one today, else the top suggestion, which follows the day
   (recovery, place, weather) until you pick. A choice made elsewhere on the screen counts as yours. */
function settle(sug){
  const cur=currentOption(), p=st.pick, mine = p && p.d===today() && p.loc===st.loc;
  if (mine && cur && cur.id!==p.id){ st.pick={...p, id:cur.id, auto:false}; save(); return cur; }
  if (picked() && cur) return cur;
  const top=sug[0].opt;
  if (!cur || cur.id!==top.id || !mine){ applyOption(top, true); save(); }
  return top;
}
/* the suggestion is wide, with its reason; the others are tiles. held = why one was pushed down today */
function pickBtn(x, cur, lead){
  const o=x.opt, b=document.createElement("button"), m=mins(o); b.type="button"; b.className="pick"+(lead?" lead":""); b.setAttribute("aria-pressed", String(o.id===cur.id));
  b.innerHTML = `${icon(ICONS[o.icon], lead?44:32)}<span class="nm">${o.name}</span><span class="mn">${m ? m+" min" : ""}</span>`
    + (lead ? `<span class="why">Suggested. ${x.why}</span>` : x.held ? `<span class="held">${x.held}</span>` : "");
  b.onclick=pick(o); return b;
}
function renderPicks(cur, sug){
  const {four, more}=topFour(sug, cur.id), off=switchedOff(), box=$("picks"); box.innerHTML="";
  four.forEach((x,i)=>box.appendChild(pickBtn(x, cur, i===0)));
  if (open) more.forEach(x=>box.appendChild(pickBtn(x, cur)));
  if (open) off.forEach(o=>{
    const b=document.createElement("button"); b.type="button"; b.className="pick off";
    b.innerHTML=`${icon(ICONS[o.icon], 32)}<span class="nm">${o.name}</span><span class="held">Off in Settings</span>`;
    b.onclick=()=>{ emit("tab:show", "tabSettings"); $("eqSeg").scrollIntoView({block:"center"}); };
    box.appendChild(b);
  });
  if (!more.length && !off.length) return;
  const t=document.createElement("button"); t.type="button"; t.className="linkbtn moreopt"; t.textContent = open ? "Fewer" : "More"; t.setAttribute("aria-expanded", String(open));
  t.onclick=()=>{ open=!open; renderPicks(cur, sug); }; box.appendChild(t);
}
function renderHead(){
  $("todayDate").textContent=new Date().toLocaleDateString(undefined,{weekday:"short"});
  seg($("locSeg"), PLACES, st.loc, id=>{ setLocToday(id); commit(); });
  /* WHOOP's score, colored by its band; a dot in today's color when there's none yet */
  const w=whoopToday(), ws=whoopState();
  const color=RECS.find(r=>r.id===st.rec).name, p=$("recPill");
  p.innerHTML=`<i style="background:var(--${w ? recBand(w.score) : st.rec})"></i>${w ? w.score+"%" : color}`;
  p.setAttribute("aria-label", `Recovery: ${color}${w ? `, WHOOP ${w.score}%` : ""}. Tap to change.`); p.setAttribute("aria-expanded", String(recOpen));
  $("rec").hidden=!recOpen;
  seg($("rec"), RECS, st.rec, id=>{ recOpen=false; tapRec(id); commit(); });
  const why = !whoopOn() || !ws.connected ? "" : ws.recovery===false ? "WHOOP needs connecting again, in Settings."
    : !w && ws.recovery!==undefined ? "No WHOOP recovery yet today. Tap the color to set it." : "";
  $("recNote").hidden=!why; $("recNote").textContent=why;
}
function renderSecond(){
  const sec = isSecond(), lt = loggedToday();
  $("secOn").checked = sec;
  $("secNote").textContent = sec
    ? (lt.length ? `You already did ${TYPE_NAME[lt[lt.length-1].t]||"a session"} today, so the warm-up is shorter.` : "Shorter warm-up, gentler yoga.")
    : "Shortens the warm-up.";
}
/* which of the pair is next: Session A or B for lifting, the machine order for cardio */
function renderRotation(){
  const ab=abNext(), abr=$("abRow"), av=cardioAvailable();
  abr.hidden = !((st.loc==="gym" || st.type==="cardio") && st.type!=="yoga");
  if (st.type==="cardio"){
    abr.hidden = av.length<2 || st.loc!=="gym";
    if (!abr.hidden){ const sp=av.slice((ab*2)%av.length).concat(av.slice(0,(ab*2)%av.length));
      $("abText").innerHTML = `Next: <b>${sp.slice(0,3).map(k=>CARDIO[k].name).join(" → ")}</b>`; }
  } else if (!abr.hidden) $("abText").innerHTML = ab ? "Next: <b>Session B</b> — hinge and pull lead" : "Next: <b>Session A</b> — squat and press lead";
}
export function renderToday(){
  const moved=syncLoc(), recolored=syncRec(); if (moved || recolored) save();
  if (st.loc==="home") refreshWeather();
  const w = st.loc==="home" ? weather() : null;
  const sug=suggestions({wet: w ? w.wet : null}), cur=settle(sug);
  renderHead(); renderPicks(cur, sug); renderSecond(); renderRotation();
}
/* leaving the Today tab folds the extra options away */
export function closeOptions(){ open=false; recOpen=false; }
export function initToday(){
  $("secOn").onchange=e=>{ st.secOv={d:today(), v:e.target.checked}; commit(); };
  $("abBtn").onclick=()=>{ st.abOv = abNext() ? 0 : 1; commit(); };
  $("recPill").onclick=()=>{ recOpen=!recOpen; renderHead(); };
  /* a new day while the app sat open: today's place and suggestions */
  document.addEventListener("visibilitychange", ()=>{ if (!document.hidden && (!st.pick || st.pick.d!==today())) commit(); });
}
