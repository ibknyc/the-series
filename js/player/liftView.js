/* The lift view: how the player looks on a lifted set and on the rests between rounds and between exercises.
   A set: a ring that fills as its time runs, with the move and the reps inside it and the other numbers
   (which set, time left, weight, side) at its corners; the form cue for this set under it (data/guide.js
   CUES: set 1 shows cue 1, set 2 cue 2; tap for all of them), and what comes after. A rest: the same ring
   in blue with the countdown, the next lift and, between rounds, the round's lifts with their weights.
   A hold to failure (the dead hang) counts up from 0 against its goal, and goes green past it.
   Repaints only what changed; the figure still animates every frame. */
import { $ } from "../util/dom.js";
import { st } from "../store.js";
import { BLOCKS } from "../data/catalog.js";
import { cuesFor } from "../data/guide.js";
import { curW, isEst } from "../progress/weights.js";
import { P } from "./state.js";
import { mountRing, setRing } from "./ring.js";
import { openPop } from "./pop.js";

/* a set, or a rest with sets on both sides of it */
export const isLiftStep = (s, i=P.i) => !!s && (!!s.unit || (!!s.isRest && !!(P.steps[i+1]||{}).unit && !!(P.steps[i-1]||{}).unit));

const mss = s => Math.floor(s/60)+":"+String(s%60).padStart(2,"0");
const setOf = s => s.chips.find(c=>/^Set \d+ of \d+/.test(c)) || "";
const sideOf = s => s.chips.find(c=>/side/i.test(c)) || "";
const amountOf = s => s.reps ? {n:s.reps, u:"reps"} : s.secs ? {n:s.secs, u:"sec"} : null;
/* a number at a corner of the ring, with a word under it; empty = nothing there */
function corner(id, big, small){ const e=$(id); e.hidden=!big; e.querySelector("b").textContent=big; e.querySelector("span").textContent=small; }
/* short, for a row: "10 a side × 35 lb", "35 s" */
function lenOf(s, sided){
  const a=amountOf(s), w=curW(s);
  return [a ? (a.u==="reps" ? `${a.n}${sided?" a side":""}` : `${a.n} s`) : "", w ? `${w} lb` : ""].filter(Boolean).join(" × ");
}
const row = (name, len) => { const li=document.createElement("li"), b=document.createElement("b"), sp=document.createElement("span");
  b.textContent=name; sp.textContent=len; li.append(b, sp); return li; };

/* the figure is one drawing: it moves here on a lift and back to the stage after */
export function placeFigure(lift){
  const f=$("fig"), home = lift ? $("lvFig") : document.querySelector("#player .stage");
  if (f && home && f.parentNode!==home) home.appendChild(f);
}

let last={}, lead=0;
/* a new step: everything that doesn't change while it runs */
export function showLift(s){
  last={}; $("lvCues").hidden=true;
  const rest=!!s.isRest, n = rest ? P.steps[P.i+1] : s;   /* the lift this screen is about */
  lead = !rest && s.seq[0] && /Get set|Switch sides/.test(s.seq[0].label) ? s.seq[0].t : 0;
  $("player").classList.toggle("lvrest", rest);
  $("lvTagT").textContent = rest ? "Up next" : BLOCKS[s.block].name;
  $("lvName").textContent=n.name;
  /* the corners: which set, the time (painted), the weight, the side. On a rest they're the next lift's. */
  const m=/^Set (\d+) of (\d+)/.exec(setOf(n)), side=sideOf(n).replace(/ side$/i,"");
  corner("lvSet", m ? `${m[1]}/${m[2]}` : "", "set"); corner("lvSide", side, "side");
  corner("lvLeft", rest ? mss(Math.round(s.dur)) : "", rest ? "rest" : "left");
  const w = rest && !s.between ? "" : curW(n);
  corner("lvW", w ? (isEst(n) && !st.aim[n.track] ? "~" : "")+w : (!rest && s.track ? "Add" : ""), w ? (n.db==="AB" ? "lb each" : "lb") : "weight");
  $("lvW").disabled = rest || !s.track; $("lvTrackU").textContent = s.db==="AB" ? "lb each" : "lb";
  if (s.track) $("lvTrackIn").value = $("pTrackIn").value;
  $("lvSwap").hidden=!s.unit; $("lvAdd").hidden=!!s.unit;
  /* the cue for this set, or for the set the rest leads to */
  const cs=cuesFor(n), k = cs ? ((n.set||1)-1) % cs.length : 0;
  $("lvCue").hidden=!cs;
  if (cs){
    $("lvCueN").textContent=`${k+1}/${cs.length}`; $("lvCueT").textContent=cs[k].c;
    const ol=$("lvCues"); ol.innerHTML="";
    cs.forEach((x,j)=>{ const li=row(`${j+1}. ${x.c}`, x.d); if (j===k) li.className="on"; ol.appendChild(li); });
  }
  /* after a set: the next step in one line. On a rest between rounds: the round coming up, a line per lift.
     Between two exercises, the next lift is the screen, so neither. */
  const round = rest && !s.between;
  const ul=$("lvRound"); ul.innerHTML=""; ul.hidden=!round; $("lvThen").hidden=rest;
  if (round){
    for (let k=P.i+1; k<P.steps.length && !P.steps[k].isRest; k++){
      const x=P.steps[k]; if (!x.unit) break;
      const y=P.steps[k+1], sided = !!(y && y.unit===x.unit);
      if (k>P.i+1 && P.steps[k-1].unit===x.unit) continue;   /* a move's second side is the same line */
      ul.appendChild(row(x.name, lenOf(x, sided)));
    }
  } else if (!rest){
    const x=P.steps[P.i+1], r=$("lvThen");
    const [name, len] = !x ? ["Finish", ""] : x.isRest ? [x.name, mss(Math.round(x.dur))]
      : x.unit ? [[x.name, sideOf(x).replace(/ side$/i,"").toLowerCase()].filter(Boolean).join(" · "), lenOf(x, false)] : [x.name, ""];
    r.querySelector(".n").textContent=name; r.querySelector(".l").textContent=len;
  }
}
const put = (id, v, prop="textContent") => { if (last[id]!==v){ last[id]=v; $(id)[prop]=v; } };
/* every frame: the number in the ring, the word under it, the time at the corner, and how full the ring is.
   Getting set, the number is the countdown, and for the last 3 2 1 it takes the whole ring. */
export function paintLift(s, t, {racing, countdown}){
  let word="", right="", rlab="left", frac, met=false;
  if (s.isRest){
    word = /^Active rest: /.test(s.name) ? s.name.replace(/^Active rest: /,"") : "Rest";
    put("lvAmt", mss(Math.max(0, Math.ceil(s.dur-t)))); put("lvUnit", ""); frac=t/Math.max(1,s.dur); right=null;
  } else if (racing){
    const a=amountOf(s);
    word=s.seq[0].label; put("lvAmt", String(countdown)); put("lvUnit", ""); frac=t/Math.max(.1,lead);
    right = a ? String(a.n) : ""; rlab = a ? a.u : "";
  } else if (s.up){
    /* a hold to failure: seconds held so far, the goal at the corner */
    const held=Math.max(0, Math.floor(t-lead)), goal=Math.round(s.dur-lead);
    word = held>=goal ? "Past the goal" : "Hold"; right=mss(goal); rlab="goal";
    put("lvAmt", held<60 ? String(held) : mss(held)); put("lvUnit", held<60 ? "sec" : "");
    frac=held/Math.max(1, goal); met = held>=goal;
  } else {
    const a=amountOf(s);
    right=mss(Math.max(0, Math.ceil(s.dur-t)));
    put("lvAmt", String(a ? a.n : "")); put("lvUnit", a ? a.u : ""); frac=(t-lead)/Math.max(1, s.dur-lead);
  }
  put("lvWord", word);
  if (right!==null && (last.right!==right || last.rlab!==rlab)){ last.right=right; last.rlab=rlab; corner("lvLeft", right, rlab); }
  const cls = "lv-now"+(s.isRest ? " rest" : racing ? " go"+(countdown<=3 ? " near" : "") : met ? " met" : "");
  if (last.cls!==cls){ last.cls=cls; $("lvNow").className=cls; }
  setRing($("lvRing"), frac);
}

export function initLiftView(){
  mountRing($("lvRing")); mountRing($("pRing"));
  /* the cue: tap for all of them, with the detail */
  $("lvCue").onclick=()=>{ const o=$("lvCues"); o.hidden=!o.hidden; $("lvCue").setAttribute("aria-expanded", String(!o.hidden)); };
  /* the weight at the corner opens a pop-up. It writes to the set's weight field, which the set sheet reads. */
  $("lvW").onclick=()=>openPop("popW");
  $("lvTrackIn").oninput=e=>{ const f=$("pTrackIn"); f.value=e.target.value; f.dispatchEvent(new Event("input"));
    const w=curW(P.steps[P.i]||{}); $("lvW").querySelector("b").textContent = w || "Add"; };
}
