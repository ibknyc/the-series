/* Today's session: the note above it when something's worth saying, the session block by block (always in
   view: the lifts and their weights before you start), every step under a fold, and the Start button. */
import { $ } from "../util/dom.js";
import { st, commit, changed, live } from "../store.js";
import { fmtSecs } from "../util/format.js";
import { BLOCKS, TYPE_NAME } from "../data/catalog.js";
import { GUIDE } from "../data/guide.js";
import { planned } from "../engine/steps.js";
import { whoopFor } from "../engine/whoop.js";
import { sessionFor, abNext, legsOffDay, legsOff, setLegsOff } from "../progress/today.js";
import { liftedRecently } from "../progress/recovery.js";
import { currentOption } from "../progress/suggest.js";
import { estW, homeInv, curW } from "../progress/weights.js";
import { holdBest } from "../progress/holds.js";
import { setSwap } from "../progress/swaps.js";
import { stageOf } from "../progress/stages.js";
import { unlockAudio } from "../player/audio.js";
import { start, resume } from "../player/session.js";

function renderNote(){
  const pn=$("planNote"), lifting = (st.type==="strength" || (st.type==="full" && st.phase>=2)) && st.rec!=="red";
  if (st.rec==="red" && st.type==="strength"){ pn.hidden=false; pn.textContent = st.loc==="gym" && (st.eq.rower||st.eq.climber) ? "Red day. Lifting is off. Easy cardio and mobility instead." : "Red day. Lifting is off. This is a mobility session."; }
  else if (liftedRecently() && lifting && !legsOff()){
    const L=liftedRecently(), legs=/legs|hamstrings/.test(L.what) && legsOffDay();
    pn.hidden=false; pn.style.borderLeftColor="var(--yellow)";
    pn.innerHTML = `You lifted ${L.when} (${L.what}). The same muscles want about 48 hours. <b>Cardio or yoga is the better call today.</b> If you lift anyway, the gym gives you the other session (${abNext()?"B":"A"}), and expect to stay at last time's weights. <button type="button" class="ghost" id="toCardio" style="margin-top:8px">Make today cardio</button>${legs ? ` <button type="button" class="ghost" id="toLegsOff" style="margin-top:8px">Lift, legs off</button>` : ""}`;
    $("toCardio").onclick=()=>{ st.type="cardio"; commit(); };
    if (legs) $("toLegsOff").onclick=()=>{ setLegsOff(true); commit(); };
  }
  else if (st.loc==="home" && !st.dbOn && lifting){
    pn.hidden=false; pn.style.borderLeftColor="var(--yellow)";
    pn.innerHTML = `<b>Dumbbells are off</b>, so every move is the bodyweight version. <button type="button" class="ghost" id="dbFix" style="margin-top:8px">Use my dumbbells (${homeInv().join(", ")} lb)</button>`;
    $("dbFix").onclick=()=>{ st.dbOn=true; commit(); };
  }
  else pn.hidden=true;
  if (pn.hidden || st.rec==="red") pn.style.borderLeftColor="";
}
/* the session in blocks: name, minutes, and what's in it. Lifts get a line each with today's weight and the
   rounds; everything else, its moves on one line. The finisher is named as such (it can be skipped or swapped). */
/* a lift with a Swap button: the other exercises its slot offers, picked here for good */
let swapping=null;   /* the slot whose choices are open */
function liftLine(s){
  const li=document.createElement("li"), w=s.track ? curW(s) : 0;
  const t=document.createElement("span"); t.innerHTML=`${s.name.replace(/^Finisher: /,"")}${w?` <b>${w} lb</b>`:""}`; li.appendChild(t);
  if (!s.slot || !s.vnames || s.vnames.length<2) return li;
  const open=swapping===s.slot, b=document.createElement("button"); b.type="button"; b.className="linkbtn lswap"; b.textContent=open?"Done":"Swap";
  b.setAttribute("aria-expanded", String(open)); b.setAttribute("aria-label", `${open?"Done swapping":"Swap"} ${s.name}`);
  b.onclick=()=>{ swapping = open ? null : s.slot; changed(); }; li.appendChild(b);
  if (open){
    const row=document.createElement("div"); row.className="chiprow";
    s.vnames.forEach(n=>{ const c=document.createElement("button"); c.type="button"; c.textContent=n; c.setAttribute("aria-pressed", String(n===s.name));
      c.onclick=()=>{ setSwap(s, n); commit(); }; row.appendChild(c); });
    const p=document.createElement("small"); p.textContent = s.standsFor ? `In place of ${s.standsFor.toLowerCase()} from now on.` : "Your pick stays from now on, until you change it.";
    li.append(row, p);
  }
  return li;
}
const NOT_A_MOVE = /^(Breathe|Rest)$/;
function renderBlocks(steps){
  const groups=[];
  steps.forEach(s=>{
    const key = s.part==="finisher" ? "finisher" : s.block, g=groups.at(-1);
    if (g && g.key===key) g.steps.push(s); else groups.push({key, steps:[s]});
  });
  const ul=$("planBlocks"); ul.innerHTML="";
  groups.forEach(g=>{
    const B=BLOCKS[g.steps[0].block]||{name:g.key, color:"var(--ink-2)"}, mins=Math.max(1, Math.round(planned(g.steps)/60));
    const moves=[]; g.steps.forEach(s=>{ if (!s.isRest && !NOT_A_MOVE.test(s.name) && !moves.some(m=>m.name===s.name)) moves.push(s); });
    if (!moves.length) return;
    const li=document.createElement("li");
    const lift = g.key==="strength";
    const rounds = lift ? Math.max(...moves.map(s=>s.sets||1)) : 0;
    const what = lift
      ? ""
      : `<small>${moves.slice(0,6).map(s=>s.name.replace(/^Finisher: /,"")).join(" · ")}${moves.length>6?` · and ${moves.length-6} more`:""}</small>`;
    const name = g.key==="finisher" ? "Finisher" : B.name;
    li.innerHTML=`<i style="background:${B.color}"></i><div><b>${name}</b>${rounds>1?` · ${rounds} rounds`:""}${what}</div><span class="d">${mins} min</span>`;
    if (lift){ const l=document.createElement("ul"); l.className="lifts"; moves.forEach(m=>l.appendChild(liftLine(m))); li.children[1].appendChild(l); }
    ul.appendChild(li);
  });
}
function renderList(steps){
  const ol=$("planList"); ol.innerHTML="";
  let lastB=null;
  steps.forEach(s=>{
    if (s.block!==lastB){ lastB=s.block; const h=document.createElement("li"); h.className="bh"; h.innerHTML=`<i style="background:${BLOCKS[s.block].color}"></i>${BLOCKS[s.block].name}`; ol.appendChild(h); }
    const li=document.createElement("li"); li.className="it";
    const extra=[...s.chips.filter(c=>!/^\d+(s| min|:\d+)$/.test(c)), s.track && (st.lifts[s.track] || estW(s.track)) ? "" : s.weight].filter(Boolean).join(", ");
    const ew = !st.lifts[s.track] && estW(s.track);
    const hb = s.iso ? holdBest(s.name) : 0;
    const last = hb ? `<small class="last">Best so far: ${fmtSecs(hb)}${GUIDE[s.name]?` · stage ${stageOf(s.name)}`:""}</small>` : s.track && st.lifts[s.track] ? `<small class="last">Last time: ${st.lifts[s.track]} lb</small>` : ew ? `<small class="last">First time: start around ${ew} lb, from your other lifts</small>` : "";
    li.innerHTML=`<span>${s.name}${extra?`<small>${extra}</small>`:""}${last}</span><span class="d">${fmtSecs(s.dur)}</span>`;
    ol.appendChild(li);
  });
}
export function renderPlan(){
  renderNote();
  const steps=sessionFor(st.rec);
  renderBlocks(steps); renderList(steps);
  $("planSum").textContent=`Every step (${steps.filter(s=>!s.isRest).length})`;
  const opt=currentOption(), r=live.read();
  /* a session the phone closed is still open: the big button picks it up. Starting fresh from here lost the
     Dec 9 ride; to start over, log the open one first ("Log it as partial" above). */
  $("startBtn").textContent = r ? `Resume ${r.name} · ${Math.round((Date.now()-r.startedAt)/60000)} min in`
    : `Start ${opt ? opt.name : TYPE_NAME[st.type]} · ${Math.round(planned(steps)/60)} min`;
  $("whoopHint").innerHTML = `Start WHOOP as <b>${whoopFor(st.type, st.loc, steps)}</b> when you tap Start. One activity for the whole session.`;
}
export function initPlan(){
  $("startBtn").onclick=()=>{ unlockAudio(); const r=live.read(); if (r) resume(r); else start(); };
}
