/* Today: where you are, your recovery, two suggested sessions with a reason each, and "All options":
   every session you could do here, as tiles, with the day's switches under them. */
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
import { available, switchedOff, currentOption, applyOption, picked, overFor, suggestions, topTwo } from "../progress/suggest.js";
import { weather, refreshWeather } from "../sync/weather.js";

const PLACES=[{id:"home",name:"Home"},{id:"gym",name:"Gym"}];
let open=false;   /* is All options showing */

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
function card(o, why, on){
  const b=document.createElement("button"); b.type="button"; b.className="sugcard"; b.setAttribute("aria-pressed", String(on));
  const m=mins(o);
  b.innerHTML=`<span class="ic">${icon(ICONS[o.icon])}</span><span class="nm">${o.name}</span><span class="mn">${m ? m+" min" : ""}</span><span class="why">${why}</span>`;
  b.onclick=pick(o); return b;
}
function renderSuggestions(sug, cur){
  const two=topTwo(sug), row=$("sugRow"); row.innerHTML="";
  const show = two.some(x=>x.opt.id===cur.id) ? two : [sug.find(x=>x.opt.id===cur.id), two[0]];
  show.forEach(x=>row.appendChild(card(x.opt, x.why, x.opt.id===cur.id)));
}
function renderOptions(cur, sug){
  const g=$("optGrid"), held=new Map(sug.map(x=>[x.opt.id, x.held])); g.innerHTML="";
  available().forEach(o=>{
    const b=document.createElement("button"); b.type="button"; b.className="opttile"; b.setAttribute("aria-pressed", String(o.id===cur.id));
    const m=mins(o);
    const h=held.get(o.id);
    b.innerHTML=`${icon(ICONS[o.icon], 30)}<span class="nm">${o.name}</span><span class="mn">${m ? m+" min" : ""}</span>${h ? `<span class="held">${h}</span>` : ""}`;
    /* a pick goes back to Today: the session, and its kind if it has one (which class), are there */
    b.onclick=()=>{ open=false; pick(o)(); scrollTo(0,0); }; g.appendChild(b);
  });
  switchedOff().forEach(o=>{
    const b=document.createElement("button"); b.type="button"; b.className="opttile off";
    b.innerHTML=`${icon(ICONS[o.icon], 30)}<span class="nm">${o.name}</span><span class="held">Off in Settings</span>`;
    b.onclick=()=>{ emit("tab:show", "tabSettings"); $("eqSeg").scrollIntoView({block:"center"}); };
    g.appendChild(b);
  });
  const w = st.loc==="home" ? weather() : null, wx=$("wxLine");
  wx.hidden=!w; if (w) wx.textContent=`${w.temp}° at the park, ${w.wet ? `wet (${w.chance}% rain)` : "dry"}`;
}
function renderHead(){
  $("todayDate").textContent=`${new Date().toLocaleDateString(undefined,{weekday:"long"})} · Phase ${st.phase}`;
  const go = id => { setLocToday(id); commit(); };
  seg($("locSeg"), PLACES, st.loc, go); seg($("optLoc"), PLACES, st.loc, go);
  /* WHOOP's score, colored by its band; a dot in today's color when there's none yet */
  const w=whoopToday(), ws=whoopState();
  $("recPct").innerHTML = w ? `<i style="background:var(--${recBand(w.score)})"></i>${w.score}%` : `<i style="background:var(--${st.rec})"></i>`;
  $("recPct").setAttribute("aria-label", w ? `WHOOP recovery ${w.score}%` : "No WHOOP recovery yet today");
  seg($("rec"), RECS, st.rec, id=>{ tapRec(id); commit(); });
  const why = !whoopOn() || !ws.connected ? "" : ws.recovery===false ? "Connect WHOOP again in Settings to fill this in from your recovery."
    : !w && ws.recovery!==undefined ? "WHOOP hasn't scored today's recovery yet. Pick a color, or check back after it has." : "";
  $("recNote").hidden=!why; $("recNote").textContent=why;
}
function renderSecond(){
  const sec = isSecond(), lt = loggedToday();
  $("secOn").checked = sec;
  $("secNote").textContent = sec
    ? (lt.length ? `You already did ${TYPE_NAME[lt[lt.length-1].t]||"a session"} today, so the warm-up is shorter.` : "Shorter warm-up, and yoga leans restorative.")
    : "First thing today. Full warm-up.";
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
  renderHead(); renderSuggestions(sug, cur); renderOptions(cur, sug); renderSecond(); renderRotation();
  $("todayMain").hidden=open; $("optPane").hidden=!open;
}
/* leaving the Today tab closes All options */
export function closeOptions(){ open=false; }
export function initToday(){
  $("secOn").onchange=e=>{ st.secOv={d:today(), v:e.target.checked}; commit(); };
  $("abBtn").onclick=()=>{ st.abOv = abNext() ? 0 : 1; commit(); };
  const show = v => () => { open=v; $("todayMain").hidden=v; $("optPane").hidden=!v; scrollTo(0,0); };
  $("optOpen").onclick=show(true); $("optClose").onclick=show(false);
  /* a new day while the app sat open: today's place and suggestions */
  document.addEventListener("visibilitychange", ()=>{ if (!document.hidden && (!st.pick || st.pick.d!==today())) commit(); });
}
