/* Today's cardio, right under the suggestion tiles on Today, so a pick that has a kind (which Peloton class,
   hard or easy at the gym) is made where the session is picked, not in All options (Dec 9). At home: the
   Peloton class picker and the stair 4×4 note. At the gym: the hard intervals the rotation chose, an easy
   day on a machine you pick, or a class on the gym's Peloton. Both 4×4s open with how the last one went.
   The FTP it uses is a setting, so its field is in Settings; it's kept here with the classes it sets. */
import { $ } from "../util/dom.js";
import { today, daysSince } from "../util/time.js";
import { st, save, commit } from "../store.js";
import { PCLASS, PCLASS_MINS, MNAME, HILL, X4 } from "../data/cardio.js";
import { legsLoaded } from "../progress/recovery.js";
import { sessionFor, cardioAvailable } from "../progress/today.js";
import { hardShort, hardMinutes, HARD_GOAL } from "../progress/effort.js";
import { pelSuggest, pickClass } from "../progress/peloton.js";
import { x4Coach } from "../progress/coach.js";
import { gymMode, setGymMode, gymCardioDay } from "../progress/cardioChoice.js";

const chip = (row, label, pressed, onPick) => { const b=document.createElement("button"); b.type="button"; b.textContent=label;
  b.setAttribute("aria-pressed",String(pressed)); b.onclick=onPick; row.appendChild(b); return b; };

const note = text => { $("cNote").hidden=!text; $("cNote").textContent=text||""; };

/* which class: the suggestion, then kind and length. A pick holds for the day; tomorrow starts fresh. */
function renderClassPicker(){
  const sg=pelSuggest(); if (!st.pel || st.pelDay!==today()){ pickClass({kind:sg.kind, mins:sg.mins}); save(); }
  const ride = st.pel.kind==="x4" && x4Coach("peloton");
  $("pelSug").innerHTML=`<b>Suggested: ${PCLASS[sg.kind].name} ${sg.mins}.</b> ${sg.why}`
    + (PCLASS[st.pel.kind] && PCLASS[st.pel.kind].legDay && legsLoaded() ? ` Climbing on loaded legs: expect about 15% less output.` : "")
    + (ride ? `<br>${ride.line.replace(/^([^:]+:)/, "<b>$1</b>")}` : "")
    + (PCLASS[st.pel.kind].plan && !st.ftp ? `<br>No FTP set, so no watt targets: add it in Settings.` : "");
  $("pelNow").textContent=`${PCLASS[st.pel.kind].name}, ${st.pel.mins} min`;
  const kr=$("pelKind"); kr.innerHTML="";
  Object.entries(PCLASS).forEach(([k,c])=>{
    /* keep the length you had if this class comes in it; otherwise 45, or the class's own */
    const ms=c.mins||PCLASS_MINS, mins = ms.includes(st.pel.mins) ? st.pel.mins : ms.includes(45) ? 45 : ms[0];
    const b=chip(kr, c.name, st.pel.kind===k, ()=>{ pickClass({kind:k, mins}); commit(); });
    if (k===sg.kind) b.classList.add("sug"); });
  const mr=$("pelMins"); mr.innerHTML="";
  (PCLASS[st.pel.kind].mins||PCLASS_MINS).forEach(m=>
    chip(mr, `${m} min`, st.pel.mins===m, ()=>{ st.pel.mins=m; st.pelDay=today(); commit(); }));
}
/* in Settings, whenever there's a Peloton to ride */
function renderFtp(){
  $("ftpBox").hidden = !(st.eq.peloton || st.eq.gympel);
  $("ftpNow").textContent = st.ftp ? `${st.ftp} W` : "not set"; $("ftpIn").value=st.ftp||""; $("ftpDate").textContent = st.ftpDate ? `${st.ftpDate} (${daysSince(st.ftpDate)} days ago)` : "Never";
}
/* the stair 4×4, in a line: what a round is and how many today */
export const x4Note = () => st.rec==="red" ? "Red day: an easy run on the flat instead, no stairs."
  : `Warm-up tour, then ${HILL.rounds[st.rec==="green"?"green":"yellow"]} rounds: ${HILL.hard/60} minutes hard from the bottom of the back stairs (up the stairs, then the ${HILL.route.name.toLowerCase()}), ${HILL.rec/60} minutes walking back down. Tap at the bottom to start each round, and at the top of the back stairs to log the climb.`;
const zoneNote = lead => hardShort() ? ` ${lead}${hardMinutes()} of ${HARD_GOAL} minutes in zone 4–5 this week.` : "";

/* gym days that end in cardio: hard on the machine whose turn it is, easy on one you pick, or a Peloton class */
function renderGymPick(){
  $("cardLab").hidden=false;
  const box=$("cardBox"), mode=gymMode(), av=cardioAvailable(), pelo=!!st.eq.gympel;
  const hard = gymCardioDay() && !mode ? sessionFor(st.rec).find(s=>s.ivl && s.mach) : null;
  box.hidden = !(gymCardioDay() && (pelo || (av.length && (mode || hard)))); if (box.hidden) return;
  const pick = m => () => { setGymMode(m); commit(); };
  const row=$("cModeRow"); row.innerHTML="";
  if (av.length){
    chip(row, hard ? `Hard: ${MNAME(hard.mach)}` : "Hard intervals", !mode, pick(null));
    chip(row, "Take it easy", mode==="easy", pick("easy"));
  }
  if (pelo) chip(row, "Peloton class", mode==="peloton", pick("peloton"));
  const er=$("cEasyRow"); er.hidden = mode!=="easy"; er.innerHTML="";
  $("pelBox").hidden = mode!=="peloton";
  if (mode==="peloton"){ renderClassPicker(); note(st.type==="cardio" ? "" : "The class takes the place of the intervals, after your lifting."); }
  else if (mode==="easy"){
    const mine = av.includes(st.easyM) ? st.easyM : (av.find(k=>k!=="rower") || av[0]);
    av.forEach(k=>chip(er, MNAME(k), k===mine, ()=>{ st.easyM=k; commit(); }));
    note("Steady and conversational on the machine you pick, no intervals. Just for today." + zoneNote("Make another day the hard one: you're at "));
  }
  else note(hard ? `Intervals on the ${MNAME(hard.mach).toLowerCase()}: the gym machines that get you to zone 4.` + zoneNote("So far: ") : "No intervals in this session." );
}
export function renderCardioPick(){
  renderFtp();
  /* a cardio day: right under the pick. A lifting day: with the rest of what you can change today */
  const spot=$(st.type==="cardio" ? "kindSpot" : "adjBody"), box0=$("cardBox"); if (box0.parentNode!==spot) spot.prepend(box0);
  if (st.loc==="gym"){ renderGymPick(); return; }
  /* at home the tiles choose the kind of cardio; this box holds the Peloton class and the 4×4 note */
  const box=$("cardBox"), show = st.type==="cardio" && (st.cMode==="peloton" || st.cMode===X4);
  $("cEasyRow").hidden=true; note(""); $("cModeRow").innerHTML="";
  box.hidden=!show; if (!show) return;
  $("pelBox").hidden = st.cMode!=="peloton";
  if (st.cMode==="peloton") renderClassPicker();
  if (st.cMode===X4){ const c=x4Coach("stairs"); note(x4Note() + (c && st.rec!=="red" ? ` ${c.line}` : "")); }
  /* at home the class picker has its own label */
  $("cardLab").hidden = st.cMode==="peloton";
}
export function initCardioPick(){
  $("ftpIn").onchange=e=>{ const v=parseInt(e.target.value); if (v>50){ st.ftp=v; st.ftpDate=today(); } else { delete st.ftp; } commit(); };
}
