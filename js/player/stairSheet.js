/* The park stairs ask as you go, not before you leave: ride or jog when that leg comes up, "Again?" at
   the top of the back stairs, and, in the stair 4×4, whether to end once the back stairs slow down.
   Whether to offer is progress/stairs.js; what changes is engine/plan-edit.js. */
import { st, save } from "../store.js";
import { clock, fmtSecs } from "../util/format.js";
import { total } from "../engine/steps.js";
import { againOffer, stopOffer } from "../progress/stairs.js";
import { STAIR_LOOP } from "../data/cardio.js";
import { P } from "./state.js";
import { decision } from "./decisions.js";
import { say } from "./audio.js";
import { edit } from "./session.js";
import { sheetShow, sheetParts, sheetHead, nextBtn, continueTo } from "./sheet.js";

const howLong = steps => `${Math.max(1, Math.round(total(steps)/60))} min`;

/* ride or jog: last time's pick is the green one. Picking saves it as the default for next time. */
function openChoose(i){
  const s=P.steps[i], c=s.choose, cur=c.opts.find(o=>!!o.v===!!st[c.key]) || c.opts[0];
  sheetParts(); sheetHead("", c.ask);
  const pick = o => { st[c.key]=o.v; save();
    if (o===cur) s.asked=true; else edit({op:"choose", at:i, v:o.v});
    continueTo(i); };
  [...c.opts.filter(o=>o!==cur), cur].forEach(o=>{ const steps = o===cur ? P.steps.filter(x=>x.group===s.group) : s.pick(o.v);
    nextBtn(o.label, howLong(steps), o===cur, ()=>pick(o)); });
  sheetShow(true); say(c.ask);
}

/* the loop so far and still to go, for "Again?" */
function againAt(i){
  const s=P.steps[i], prev=P.steps[i-1], lastWalk = prev && prev.mod==="walk" ? prev.actual : undefined;
  return againOffer({
    soFar: P.loopAt ? (Date.now()-P.loopAt)/1000 : 0,
    left: total(P.steps.slice(i+1).filter(x=>x.part==="loop")),
    cost: total(s.again()), lastWalk });
}
function openAgain(i){
  const s=P.steps[i], off=againAt(i); sheetParts();
  sheetHead(`${s.name}: ${fmtSecs(P.t)}`, "Again?", `One more makes the loop ${Math.round(off.end/60)} min. Aim for ${STAIR_LOOP.min/60}–${STAIR_LOOP.max/60}.`);
  const again = () => { edit({op:"again", at:i}); continueTo(i+1); };
  const on = () => continueTo(i+1);
  const A = ["Again", again], M = ["Move on", on];
  (off.push ? [M, A] : [A, M]).forEach(([l, fn], k)=>nextBtn(l, "", k===1, fn));
  sheetShow(true); say("Again, or move on?");
}

/* the stair 4×4: the back stairs took over 85 s last round */
function openStop(i){
  const split=P.steps[i-1].splitAt;
  sheetParts(); sheetHead("", "End here?", `Back stairs took ${clock(Math.round(split))} last round. Over 1:25 means you're done.`);
  nextBtn("One more round", "", false, ()=>continueTo(i+1));
  nextBtn("End here", "", true, ()=>{ edit({op:"endLoop", at:i}); continueTo(i+1); });
  sheetShow(true); say("The back stairs slowed down. End here?");
}

export function initStairSheet(){
  /* when the leg comes up. Away, it goes with last time's pick. */
  decision("choose", {when:"start", order:1, applies:s=>!!s.choose && !s.asked, ask:openChoose});
  decision("again", {when:"end", order:3, applies:(s,i)=>!!s.again && !!againAt(i), ask:openAgain});
  decision("stop", {when:"end", order:4, applies:(s,i)=>!!s.stopCheck && P.steps[i-1] && stopOffer(P.steps[i-1].splitAt), ask:openStop});
}
