/* Today's session: the note above it when something's worth saying, the session by type of work (each a fold,
   with the lifts, their weights and Swap inside), and the length and Start on today's card. */
import { $, seg } from "../util/dom.js";
import { st, commit, changed, live } from "../store.js";
import { BLOCKS, TYPE_NAME } from "../data/catalog.js";
import { planned } from "../engine/steps.js";
import { whoopFor } from "../engine/whoop.js";
import { sessionFor, legsOffDay, legsOff, setLegsOff, abDay, abNext } from "../progress/today.js";
import { liftedRecently } from "../progress/recovery.js";
import { currentOption } from "../progress/suggest.js";
import { homeInv, curW } from "../progress/weights.js";
import { setSwap, setFinisher, finisherOptions } from "../progress/swaps.js";
import { unlockAudio } from "../player/audio.js";
import { start, resume } from "../player/session.js";

function renderNote(){
  const pn=$("planNote"), lifting = (st.type==="strength" || (st.type==="full" && st.phase>=2)) && st.rec!=="red";
  if (st.rec==="red" && st.type==="strength"){ pn.hidden=false; pn.textContent = st.loc==="gym" && (st.eq.rower||st.eq.climber) ? "Red day: easy cardio and mobility instead of lifting." : "Red day: mobility instead of lifting."; }
  else if (liftedRecently() && lifting && !legsOff()){
    const L=liftedRecently(), legs=/legs|hamstrings/.test(L.what) && legsOffDay();
    pn.hidden=false;
    pn.innerHTML = `You lifted ${L.when} (${L.what}). <b>Cardio or yoga is the better call.</b><br><button type="button" class="swapbtn" id="toCardio">Make today cardio</button>${legs ? ` <button type="button" class="swapbtn" id="toLegsOff">Lift, legs off</button>` : ""}`;
    $("toCardio").onclick=()=>{ st.type="cardio"; commit(); };
    if (legs) $("toLegsOff").onclick=()=>{ setLegsOff(true); commit(); };
  }
  else if (st.loc==="home" && !st.dbOn && lifting){
    pn.hidden=false;
    pn.innerHTML = `<b>Dumbbells are off</b>, so it's all bodyweight.<br><button type="button" class="swapbtn" id="dbFix">Use my dumbbells (${homeInv().join(", ")} lb)</button>`;
    $("dbFix").onclick=()=>{ st.dbOn=true; commit(); };
  }
  else pn.hidden=true;
}
/* a Swap button on a line of the session, and under it the choices when it's open. They stick until changed.
   key = what's being swapped; opts = [{name, on, pick}] */
let swapping=null;   /* the key whose choices are open */
function chooser(line, key, what, opts, note){
  const open=swapping===key, b=document.createElement("button"); b.type="button"; b.className="linkbtn lswap"; b.textContent=open?"Done":"Swap";
  b.setAttribute("aria-expanded", String(open)); b.setAttribute("aria-label", `${open?"Done swapping":"Swap"} ${what}`);
  b.onclick=()=>{ swapping = open ? null : key; changed(); }; line.appendChild(b);
  if (!open) return;
  const row=document.createElement("div"); row.className="chiprow";
  opts.forEach(o=>{ const c=document.createElement("button"); c.type="button"; c.textContent=o.name; c.setAttribute("aria-pressed", String(!!o.on));
    c.onclick=()=>{ o.pick(); commit(); }; row.appendChild(c); });
  const p=document.createElement("small"); p.textContent=note; line.append(row, p);
}
function liftLine(s){
  const li=document.createElement("li"), w=s.track ? curW(s) : 0;
  const t=document.createElement("span"); t.innerHTML=`${s.name}${w?` <b>${w} lb</b>`:""}`; li.appendChild(t);
  if (s.slot && s.vnames && s.vnames.length>1) chooser(li, s.slot, s.name, s.vnames.map(n=>({name:n, on:n===s.name, pick:()=>setSwap(s, n)})),
    s.standsFor ? `In place of ${s.standsFor.toLowerCase()} from now on.` : "Your pick stays from now on, until you change it.");
  return li;
}
function finisherLine(what){
  const li=document.createElement("li"), t=document.createElement("span"); t.textContent=what; li.appendChild(t);
  chooser(li, "finisher", "the finisher", finisherOptions().map(f=>({name:f.name, on:f.on, pick:()=>setFinisher(f.v)})), "Your pick stays from now on, until you change it.");
  return li;
}
/* the session by type of work: a fold with its name and minutes, and inside it a line per move. The finisher is
   named as such (it can be skipped or swapped). */
/* the types of work a session is shown as. A few blocks are the same kind of thing: arriving and an easy machine
   are both the warm-up, sun salutations and standing poses both yoga, and wall sits aren't rounds of lifting */
const TYPES = {warm:["Warm-up","arrive"], flow:["Yoga","flow"], holds:["Holds","strength"], finisher:["Finisher","cardio"]};
const typeOf = s => s.part==="finisher" ? "finisher" : s.block==="arrive" || s.name==="Warm-up" ? "warm" : s.block==="standing" ? "flow"
  : s.iso==="wall" ? "holds" : s.block;
const unfolded=new Set();   /* the folds you opened */
const NOT_A_MOVE = /^(Breathe|Rest)$/;
function renderBlocks(steps){
  const groups=[];
  steps.forEach((s,i)=>{
    /* a rest belongs with what it follows */
    const key = s.isRest && i ? groups.at(-1).key : typeOf(s), g=groups.find(x=>x.key===key);
    if (g) g.steps.push(s); else groups.push({key, steps:[s]});
  });
  /* the home finisher can be swapped, and brought back when it's off (its place is after the lifting) */
  const ownFin = st.type!=="cardio" && sessionFor(st.rec, {finisher:null}).some(s=>s.part==="finisher");
  if (ownFin && !groups.some(g=>g.key==="finisher")) groups.splice(groups.findIndex(g=>g.key==="strength")+1, 0, {key:"finisher", steps:[]});
  const box=$("planBlocks"); box.innerHTML="";
  groups.forEach(g=>{
    const fin = ownFin && g.key==="finisher", lift=g.key==="strength", [tname,tblock]=TYPES[g.key]||[BLOCKS[g.key].name, g.key], mins=Math.max(1, Math.round(planned(g.steps)/60));
    const moves=[]; g.steps.forEach(s=>{ if (!s.isRest && !NOT_A_MOVE.test(s.name) && !moves.some(m=>m.name===s.name)) moves.push(s); });
    if (!moves.length && !fin) return;
    const rounds = lift ? Math.max(...moves.map(s=>s.sets||1)) : 0, short = s => s.name.replace(/^Finisher: /,"").replace(/^./,c=>c.toUpperCase());
    /* a fold stays open while the screen redraws under it (a swap inside it) */
    const d=document.createElement("details"); d.className="fold"; d.open=unfolded.has(g.key);
    d.ontoggle=()=>{ if (d.open) unfolded.add(g.key); else unfolded.delete(g.key); };
    d.innerHTML=`<summary><i style="background:${BLOCKS[tblock].color}"></i><b>${tname}</b><span class="d">${moves.length ? mins+" min" : "off"}</span></summary>`;
    const l=document.createElement("ul"); l.className="foldin lifts";
    if (rounds>1){ const li=document.createElement("li"); li.className="rounds"; li.textContent=`${rounds} rounds of these`; l.appendChild(li); }
    if (fin) l.appendChild(finisherLine(moves.map(short).join(", ") || "None today"));
    else moves.forEach(m=>{ if (lift) l.appendChild(liftLine(m)); else { const li=document.createElement("li"), sp=document.createElement("span"); sp.textContent=short(m); li.appendChild(sp); l.appendChild(li); } });
    d.appendChild(l); box.appendChild(d);
  });
}
export function renderPlan(){
  renderNote();
  const steps=sessionFor(st.rec);
  renderBlocks(steps);
  const opt=currentOption(), r=live.read();
  /* a lifting day's two workouts: the one whose turn it is, or tap the other */
  $("abSeg").hidden=!abDay(); if (abDay()) seg($("abSeg"), [{id:0,name:"A"},{id:1,name:"B"}], abNext(), id=>{ st.abOv=id; commit(); });
  $("pbH").textContent = opt ? opt.name : "Today's session";
  /* a session the phone closed is still open: the big button picks it up. Starting fresh from here lost the
     Dec 9 ride; to start over, log the open one first ("Log it as partial" above). */
  const name=opt ? opt.name : TYPE_NAME[st.type], len=Math.round(planned(steps)/60);
  $("startBtn").textContent = r ? "Resume" : "Start"; $("startBtn").setAttribute("aria-label", r ? `Resume at ${r.name}` : `Start ${name}, ${len} minutes`);
  $("heroMn").textContent = r ? `${r.name}, ${Math.round((Date.now()-r.startedAt)/60000)} min in` : `${len} min`;
  $("whoopHint").innerHTML = `Start WHOOP as <b>${whoopFor(st.type, st.loc, steps)}</b>`;
}
export function initPlan(){
  $("startBtn").onclick=()=>{ unlockAudio(); const r=live.read(); if (r) resume(r); else start(); };
}
