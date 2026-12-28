/* The lift view: how the player looks on a lifted set and on the rests between them.
   A set: a ring that goes round once as its time runs, with the move and the reps inside it and the other numbers
   (which set, time left, weight, side) at its corners; the form cue for this set under it (data/guide.js
   CUES: set 1 shows cue 1, set 2 cue 2; tap for all of them), and what comes after. A rest: the same ring
   in ice with the countdown, and the next lift with its weight and cue under it.
   A hold to failure (the dead hang) counts up from 0 against its goal, and goes green past it.
   Repaints only what changed; the figure still animates every frame. */
import { $, fitLine } from "../util/dom.js";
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
  return [a ? (a.u==="reps" ? `${a.n}${sided?" a side":w?"":" reps"}` : `${a.n} s`) : "", w ? `${w} lb` : ""].filter(Boolean).join(" × ");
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
  /* a rest's own name is up here ("Rest", or what to do in it); the next lift is on the card */
  const word = /^Active rest: /.test(s.name) ? s.name.replace(/^Active rest: /,"").replace(/^./,c=>c.toUpperCase()) : "Rest";
  $("player").classList.toggle("still", rest && word==="Rest");
  $("lvTagT").textContent = rest && word!=="Rest" ? "Active rest" : BLOCKS[s.block].name;
  $("lvName").textContent = rest ? word : n.name; fitLine($("lvName"));
  /* the corners: which set, the time (painted), the weight, the side. A rest has the ring to itself. */
  const m=/^Set (\d+) of (\d+)/.exec(setOf(n)), side=sideOf(n).replace(/ side$/i,"");
  corner("lvSet", !rest && m ? `${m[1]}/${m[2]}` : "", "set"); corner("lvSide", rest ? "" : side, "side");
  corner("lvLeft", "", "left");
  const w = curW(n);
  corner("lvW", rest ? "" : w ? (isEst(n) && !st.aim[n.track] ? "~" : "")+w : (s.track ? "Add" : ""), w ? (n.db==="AB" ? "lb each" : "lb") : "weight");
  $("lvW").disabled = rest || !s.track; $("lvTrackU").textContent = s.db==="AB" ? "lb each" : "lb";
  if (s.track) $("lvTrackIn").value = $("pTrackIn").value;
    /* the cue for this set, or for the set the rest leads to */
  const cs=cuesFor(n), k = cs ? ((n.set||1)-1) % cs.length : 0;
  $("lvCueBox").hidden=!cs;
  if (cs){
    $("lvCueN").textContent=`${k+1}/${cs.length}`; $("lvCueT").textContent=cs[k].c;
    const ol=$("lvCues"); ol.innerHTML="";
    cs.forEach((x,j)=>{ const li=row(`${j+1}. ${x.c}`, x.d); if (j===k) li.className="on"; ol.appendChild(li); });
  }
  /* after a set: the next step in one line. On a rest the card leads with the next lift, at the same
     height, so the ring doesn't change size (the round's list used to shrink it, until Dec 24). */
  $("lvThen").hidden=rest; $("lvNext").hidden=!rest;
  if (rest){ $("lvNextN").textContent=n.name; fitLine($("lvNextN")); $("lvNextL").textContent=[m ? `Set ${m[1]} of ${m[2]}` : "", lenOf(n, !!side)].filter(Boolean).join(" · "); }
  if (!rest){
    const x=P.steps[P.i+1], r=$("lvThen");
    const [name, len] = !x ? ["Finish", ""] : x.isRest ? [x.name, mss(Math.round(x.dur))]
      : x.unit ? [[x.name, sideOf(x).replace(/ side$/i,"").toLowerCase()].filter(Boolean).join(" · "), lenOf(x, false)] : [x.name, ""];
    r.querySelector(".n").textContent=name; r.querySelector(".l").textContent=len;
  }
}
const put = (id, v, prop="textContent") => { if (last[id]!==v){ last[id]=v; $(id)[prop]=v; } };
/* every frame: the number in the ring, the word under it, the time at the corner, and how full the ring is.
   Getting set, the number is the countdown, and for the last 3 2 1 it takes the whole ring. */
export function paintLift(s, t, {racing, countdown, lap}){
  let word="", right="", rlab="left", frac, met=false;
  if (s.isRest){
    const from=s.from||0;   /* +15s: a new lap for what's left */
    put("lvAmt", mss(Math.max(0, Math.ceil(s.dur-t)))); put("lvUnit", ""); frac=(t-from)/Math.max(1,s.dur-from); right=null;
  } else if (racing){
    const a=amountOf(s);
    word=s.seq[0].label; put("lvAmt", String(countdown)); put("lvUnit", ""); frac=(t+(P.walk||0))/Math.max(.1,lead+(P.walk||0));
    right = a ? String(a.n) : ""; rlab = a ? a.u : "";
  } else if (s.up){
    /* a hold to failure: seconds held so far, the goal at the corner */
    const held=Math.max(0, Math.floor(t-lead)), goal=Math.round(s.dur-lead);
    word = held>=goal ? "Past the goal" : "Hold"; right=mss(goal); rlab="goal";
    put("lvAmt", held<60 ? String(held) : mss(held)); put("lvUnit", held<60 ? "sec" : "");
    frac=(t-lead)/Math.max(1, goal); met = held>=goal;
  } else {
    const a=amountOf(s);
    right=mss(Math.max(0, Math.ceil(s.dur-t)));
    put("lvAmt", String(a ? a.n : "")); put("lvUnit", a ? a.u : ""); frac=(t-lead)/Math.max(1, s.dur-lead);
  }
  put("lvWord", word);
  if (right!==null && (last.right!==right || last.rlab!==rlab)){ last.right=right; last.rlab=rlab; corner("lvLeft", right, rlab); }
  const cls = "lv-now"+(s.isRest ? " rest" : racing ? " go"+(countdown<=4 ? " near" : "") : met ? " met" : "");
  if (last.cls!==cls){ last.cls=cls; $("lvNow").className=cls; }
  setRing($("lvRing"), frac, lap);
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
