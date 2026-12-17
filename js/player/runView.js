/* The run view: how the player looks on cardio steps (park stairs, the stair 4×4, runs, rides,
   Peloton classes, machines, intervals). Dark and big, to read at a glance while moving: what you're
   doing now and how long is left in it, a card that fills with the section's color as it runs out, a bar
   for the whole block, and what comes next and after. No stick figure, and it repaints a few times a
   second instead of every frame.
   The bar is the step's own sections (an interval block's rounds). Inside a loop (the park stairs, the
   stair 4×4's rounds) it's the loop instead, one block per leg, with the time to go under it. */
import { $ } from "../util/dom.js";
import { clock } from "../util/format.js";
import { sectionsOf } from "../engine/steps.js";
import { cuesFor } from "../data/guide.js";
import { P } from "./state.js";

export const isRunStep = s => !!s && s.block==="cardio" && !!(s.mach || s.mod);
/* A tap that would cut a timed leg short (the stair 4×4's tour, rounds and recoveries, s.early = {before, label})
   takes a second tap within 3 seconds, and the button says so. Once the time's in it's the usual button. */
export const earlyTap = s => !!(s && s.early) && P.t < s.early.before && (!s.split || s.splitAt!=null);
export const armed = () => !!P.armed && P.armed.i===P.i && Date.now() < P.armed.until;
export const REPAINT_MS = 250;

/* SEC = the sections of the step on screen; BAR = the blocks of the bar, and which of them is this step's first */
let SEC=[], BAR=[], at=0, loop=false, cur=-1, wasRacing=false;

const paceOfStep = x => isRunStep(x) ? sectionsOf(x)[0].pace : "move";
const planned = x => x.lap ? x.target : x.dur;
/* "Round 3 of 6: hard (210–220 W)" -> {round:"Round 3 of 6", word:"hard", extra:"(210–220 W)"} */
function parse(label){
  const m=/^Round (\d+)(?: of (\d+))?: (\S+)\s*(.*)$/.exec(label||"");
  return m ? {round:`Round ${m[1]}${m[2]?` of ${m[2]}`:""}`, word:m[3], extra:m[4]} : {round:"", word:label||"", extra:""};
}
/* how long a coming step is: time for cardio, the amount for anything else (reps, a hold) */
function lenOf(x){
  if (isRunStep(x)) return x.lap ? `about ${clock(Math.round(x.target))}` : clock(Math.round(x.dur));
  return x.chips.find(c=>/reps|^\d+s$|^\d+:\d\d$|min/.test(c)) || "";
}
/* what comes after section j of the step you're on: the rest of its sections, then the next steps.
   Both sides of a move are one row; the optional cool-down is one row and the end of the list. */
function upcoming(j, n){
  const s=P.steps[P.i], out=[];
  if (!s.lap) SEC.slice(j+1).forEach(x=>out.push({name:x.label, len:clock(Math.round(x.t)), pace:x.pace}));
  for (let k=P.i+1; k<P.steps.length && out.length<n; k++){
    const x=P.steps[k]; if (x.isRest && x.dur<20) continue;
    if (x.optional){ out.push({name:"Cool-down stretches", len:"optional", pace:"move"}); break; }
    const last=out[out.length-1];
    if (last && last.step && last.step.name===x.name){ if (x.chips.some(c=>/side/i.test(c))) last.len=[lenOf(x), "each side"].filter(Boolean).join(" · "); continue; }
    /* a round's name is its route: say which round */
    const name = x.round && !x.lap ? `${x.name}, round ${x.round}` : x.name;
    out.push({name, len:lenOf(x), pace:paceOfStep(x), step:x});
  }
  return out.slice(0,n);
}
const WORD={hard:"Hard", steady:"Steady", easy:"Easy", rest:"Recover"};
function sectionAt(t){ let c=0; for (let j=0;j<SEC.length;j++){ c+=SEC[j].t; if (t<c) return j; } return SEC.length-1; }

/* a new step: lay out its sections and the bar. record = your last and best on this climb, if any. */
export function showRun(s, record){
  SEC=sectionsOf(s); cur=-1; $("rvFill").style.height="0%";
  loop = s.part==="loop";
  if (loop){ const idx=[]; P.steps.forEach((x,k)=>{ if (x.part==="loop") idx.push(k); });
    BAR=idx.map(k=>({t:planned(P.steps[k]), pace:paceOfStep(P.steps[k])})); at=idx.indexOf(P.i); }
  else { BAR=SEC; at=0; }
  $("rvStep").textContent=s.name;
  $("rvChips").textContent=[...s.chips.filter(c=>!/^About /.test(c)), record].filter(Boolean).join(" · ");
  $("rvBar").innerHTML=BAR.map((x,j)=>`<i class="rs ${x.pace}" style="flex:${Math.max(x.t,1)}"><b id="rvF${j}"></b></i>`).join("");
  $("rvBar").classList.toggle("thin", BAR.length>16);
  $("rvCue").textContent=s.cue;
  /* directions as short lines, big, in place of the cue (it's too long to read mid-climb) */
  const R=s.route; $("player").classList.toggle("routed", !!R); $("rvRoute").hidden=!R; $("rvCue").hidden=!!R;
  $("rvRoute").classList.toggle("split", !!(R && s.split));
  $("rvRoute").innerHTML = R ? R.map(x=>`<li>${x}</li>`).join("") : "";
  $("rvAlt").hidden=!s.routeAlt; $("rvAlt").textContent=s.routeAlt||"";
  $("rvSwap").hidden=!s.mach; $("rvPlus").hidden=!(s.ivl && s.work);
}
/* every repaint: the time, the fills, the note under the bar, and the strip once the section changes.
   left = planned seconds still to go in the loop, when there is one */
export function paintRun(s, t, {racing, countdown, left}){
  const over = s.mach && !s.lap && t>=s.dur, j = s.lap ? 0 : over ? SEC.length-1 : sectionAt(t);
  const sec=SEC[j], start=SEC.slice(0,j).reduce((a,x)=>a+x.t,0), inSec=t-start;
  const p=parse(sec.label), pace = racing ? "go" : sec.pace, lapOver = !!(s.lap && !s.countdown && t>s.target);
  let big, sub;
  if (racing){ big=String(countdown); sub="Get ready"; }
  else if (s.split && s.splitAt!=null && !s.lap){ big=clock(Math.max(0,Math.ceil(s.dur-t))); sub=`${s.splitOf} ${clock(Math.round(s.splitAt))}. Keep going.`; }
  else if (s.lap && s.countdown){ const l=Math.ceil(s.target-t); big = l>0 ? clock(l) : "GO"; sub = l>0 ? "left to recover" : `${s.atTarget||"Tap when you're ready"} +${clock(Math.floor(-l))}`; }
  else if (s.lap){ big=clock(Math.floor(t)); sub = t>s.target ? `over the ${clock(Math.round(s.target))} target` : `target ${clock(Math.round(s.target))}`; }
  else if (over){ big="+"+clock(Math.floor(t-s.dur)); sub="Time. Keep going, or tap Next."; }
  else { big=clock(Math.max(0,Math.ceil(sec.t-inSec))); sub = SEC.length>1 && /hard|easy|recover/i.test(p.word) ? `left in this ${p.word.toLowerCase()}` : "left"; }
  if (s.split && s.splitAt==null && !racing && !s.lap) sub="Tap at the top of the back stairs";
  $("rvTime").textContent=big; $("rvSub").textContent=sub;
  $("rvNow").className="rv-now "+pace+(over||lapOver?" over":"");
  /* a tip of the step's own, or the machine's form cues (data/guide.js): a new one each minute, up for 12 s */
  const cs = !racing && s.mach && cuesFor(s), m = Math.floor(t/60);
  const tip = P.tip && t<P.tip.until ? P.tip.text : cs && t-m*60<12 ? cs[m % cs.length].c : "";
  if ($("rvTip").textContent!==tip){ $("rvTip").textContent=tip; $("rvTip").hidden=!tip; }
  if (j!==cur || racing!==wasRacing){
    cur=j; wasRacing=racing;
    /* a leg whose label is just its name says how hard it is instead */
    $("rvWord").textContent = racing ? "Get ready" : p.word===s.name ? WORD[sec.pace] : p.word;
    $("rvRound").textContent = [p.round, p.extra].filter(Boolean).join(" · ");
    const on = at + (loop ? 0 : j);
    BAR.forEach((x,k)=>{ const f=$("rvF"+k); if (!f) return; if (k!==on) f.style.width = k<on ? "100%" : "0%"; f.parentNode.classList.toggle("on", k===on); });
    const up=upcoming(j, 2);
    ["rvNext","rvThen"].forEach((id,k)=>{ const row=$(id), x=up[k]; row.hidden=!x; if (x){ row.className="rv-row "+x.pace; row.querySelector(".n").textContent=x.name; row.querySelector(".l").textContent=x.len; } });
  }
  /* how far through: the section on the card, this step's block on the bar */
  const frac = racing ? 0 : s.lap ? Math.min(1, t/Math.max(1,s.target)) : over ? 1 : Math.min(1, inSec/Math.max(.1,sec.t));
  const barFrac = loop && !s.lap ? Math.min(1, t/Math.max(1,s.dur)) : frac;
  $("rvFill").style.height=(100*frac).toFixed(1)+"%";
  const f=$("rvF"+(at + (loop ? 0 : j))); if (f) f.style.width=(100*barFrac).toFixed(1)+"%";
  $("rvBar").classList.toggle("over", lapOver);
  /* under the bar: what's left of the loop, or of a block with sections */
  $("rvBarNote").textContent = loop ? `About ${Math.max(1, Math.round(left/60))} min left in the loop`
    : SEC.length>1 && !over ? `${clock(Math.max(0,Math.ceil(s.dur-t)))} left in the block` : "";
  /* a round's lines: the back stairs until the tap at the top, then the rest of the circuit */
  if (s.route && s.split){ const up=s.splitAt!=null;
    [...$("rvRoute").children].forEach((li,k)=>{ li.className = k===0 ? (up ? "done" : "now") : (up ? "now" : ""); }); }
  /* the big button, while a tap would cut the leg short */
  if (s.early){
    const e=earlyTap(s), a=e && armed(), lab = a ? "Tap again to confirm" : e ? s.early.label : P.skipLab;
    if (lab!==P.skipShown){ P.skipShown=lab; const b=$("pSkip"); b.textContent=lab; b.classList.toggle("early", e && !a); b.classList.toggle("armed", a); }
  }
}
