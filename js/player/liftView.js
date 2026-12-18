/* The lift view: how the player looks on a lifted set and on the rests between rounds and between exercises. Dark and big like
   the run view (it shares that view's colors and buttons, run.css), with the figure kept, smaller, at the top.
   A set: the reps and the weight in big type, the form cue for this set (data/guide.js CUES: set 1 shows
   cue 1, set 2 cue 2; tap for all of them), and what comes after. A rest between rounds: the countdown,
   what's up next with its cue, and the round's lifts with their weights, to set up while the clock runs.
   A rest between two exercises of a round: the countdown, and the next lift with its weight and cue.
   A hold to failure (the dead hang) counts up from 0 against its goal, and goes green past it.
   Repaints only what changed; the figure still animates every frame. */
import { $ } from "../util/dom.js";
import { st } from "../store.js";
import { BLOCKS } from "../data/catalog.js";
import { cuesFor } from "../data/guide.js";
import { curW, isEst } from "../progress/weights.js";
import { P } from "./state.js";

/* a set, or a rest with sets on both sides of it */
export const isLiftStep = (s, i=P.i) => !!s && (!!s.unit || (!!s.isRest && !!(P.steps[i+1]||{}).unit && !!(P.steps[i-1]||{}).unit));

const mss = s => Math.floor(s/60)+":"+String(s%60).padStart(2,"0");
const setOf = s => s.chips.find(c=>/^Set \d+ of \d+/.test(c)) || "";
const sideOf = s => s.chips.find(c=>/side/i.test(c)) || "";
const amountOf = s => s.reps ? {n:s.reps, u:"reps"} : s.secs ? {n:s.secs, u:"sec"} : null;
/* the weight as the set will use it: what you aim for, a first guess, or last time's */
function weightOf(s){
  const w=curW(s); if (!w) return "";
  return (s.track && st.aim[s.track] ? "Aim " : isEst(s) ? "About " : "") + w + (s.db==="AB" ? " lb each" : " lb");
}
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
  last={}; $("lvCues").hidden=true; $("lvTrack").hidden=true;
  const rest=!!s.isRest, n = rest ? P.steps[P.i+1] : s;   /* the lift this screen is about */
  lead = !rest && s.seq[0] && /Get set|Switch sides/.test(s.seq[0].label) ? s.seq[0].t : 0;
  $("lvNow").classList.toggle("rest", rest); $("player").classList.toggle("lvrest", rest);
  $("lvTagI").style.background = rest ? "var(--rest)" : "var(--steady)";
  $("lvTagT").textContent = rest ? ["Up next", setOf(n).replace(/^Set/,"Round")].filter(Boolean).join(" · ") : BLOCKS[s.block].name;
  $("lvName").textContent=n.name;

  $("lvSub").hidden=!rest; if (rest) $("lvSub").textContent=`of ${mss(Math.round(s.dur))}`;
  /* the weight: this set's, or on a rest between exercises the next lift's (the field to change it is that set's) */
  const w = !rest ? weightOf(s) : s.between ? weightOf(n) : "";
  $("lvW").hidden=!w; $("lvWt").textContent=w; $("lvWc").hidden=rest || !s.track;
  if (s.track) $("lvTrackIn").value = $("pTrackIn").value;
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
  $("lvSwap").hidden=!s.unit;
}
const put = (id, v, prop="textContent") => { if (last[id]!==v){ last[id]=v; $(id)[prop]=v; } };
/* every frame: the word over the number, the countdown on a rest, how far through the card is. Getting set,
   the big number is the countdown itself, 3 2 1 as big as the screen allows (Dec 17: the word line was too
   small to read), and the reps wait on the right. */
export function paintLift(s, t, {racing, countdown}){
  let word, right="", frac, met=false;
  if (s.isRest){
    const left=Math.max(0, Math.ceil(s.dur-t));
    word = /^Active rest: /.test(s.name) ? s.name.replace(/^Active rest: /,"Active rest · ") : "Rest";
    put("lvAmt", mss(left)); put("lvUnit", ""); frac=Math.min(1, t/Math.max(1,s.dur));
  } else if (s.up && !racing){
    /* a hold to failure: seconds held so far, the goal on the right */
    const held=Math.max(0, Math.floor(t-lead)), goal=Math.round(s.dur-lead);
    word = held>=goal ? "Past the goal" : [setOf(s), "Hold"].filter(Boolean).join(" · "); right=`Goal ${mss(goal)}`;
    put("lvAmt", held<60 ? String(held) : mss(held)); put("lvUnit", held<60 ? "sec" : "");
    frac=Math.min(1, held/Math.max(1, goal));
    met = held>=goal;
  } else {
    const a=amountOf(s);
    word = racing ? s.seq[0].label : [setOf(s), sideOf(s)].filter(Boolean).join(" · ");
    right = racing ? (a ? `then ${a.n} ${a.u}` : "") : mss(Math.max(0, Math.ceil(s.dur-t)));
    put("lvAmt", String(racing ? countdown : a ? a.n : "")); put("lvUnit", racing || !a ? "" : a.u);
    frac = racing ? 0 : Math.min(1, (t-lead)/Math.max(1, s.dur-lead));
  }
  put("lvWord", word); put("lvLeft", right);
  const cls = "lv-now"+(s.isRest ? " rest" : racing ? " go" : met ? " met" : "");
  if (last.cls!==cls){ last.cls=cls; $("lvNow").className=cls; }
  $("lvFill").style.width=(100*frac).toFixed(1)+"%";
}

export function initLiftView(){
  /* the cue: tap for all of them, with the detail */
  $("lvCue").onclick=()=>{ const o=$("lvCues"); o.hidden=!o.hidden; $("lvCue").setAttribute("aria-expanded", String(!o.hidden)); };
  /* the weight: "Change" opens the field. It writes to the set's weight field, which the set sheet reads. */
  $("lvW").onclick=()=>{ if (!(P.steps[P.i]||{}).track) return; $("lvTrack").hidden=!$("lvTrack").hidden; };
  $("lvTrackIn").oninput=e=>{ const f=$("pTrackIn"); f.value=e.target.value; f.dispatchEvent(new Event("input"));
    const s=P.steps[P.i]; $("lvWt").textContent = s ? weightOf(s) : ""; };
}
