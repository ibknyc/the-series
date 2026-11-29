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
import { sheetShow, sheetParts, sheetHead, clearNext, nextBtn, continueTo } from "./sheet.js";

/* "About 12 min, with the easy jog to the front stairs" */
const howLong = steps => `About ${Math.max(1, Math.round(total(steps)/60))} min${steps[1] ? `, with the ${steps[1].name.toLowerCase()}` : ""}`;

/* ride or jog: last time's pick first. Picking saves it as the default for next time. */
function openChoose(i){
  const s=P.steps[i], c=s.choose, cur=c.opts.find(o=>!!o.v===!!st[c.key]) || c.opts[0];
  sheetParts(); clearNext();
  sheetHead(s.part==="cooldown" ? "Done at the park" : "Off to the park", c.ask, "");
  const pick = o => { st[c.key]=o.v; save();
    if (o===cur) s.asked=true; else edit({op:"choose", at:i, v:o.v});
    continueTo(i); };
  [cur, ...c.opts.filter(o=>o!==cur)].forEach((o,k)=>{ const steps = o===cur ? P.steps.filter(x=>x.group===s.group) : s.pick(o.v);
    nextBtn(o.label, howLong(steps), k===0, ()=>pick(o)); });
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
  const s=P.steps[i], off=againAt(i), nx=P.steps.slice(i+1).find(x=>x.climb && x.name!=="Small stairs");
  sheetParts(); clearNext();
  sheetHead(`${s.name}: ${fmtSecs(P.t)}`, "Again?", `With one more, the loop ends around ${Math.round(off.end/60)} min (aim ${STAIR_LOOP.min/60}–${STAIR_LOOP.max/60}).`);
  const again = () => { edit({op:"again", at:i}); continueTo(i+1); };
  const on = () => continueTo(i+1);
  const A = ["Again", "Walk down the stairs, climb once more", again], M = ["Move on", nx ? `On to the ${nx.name.toLowerCase()}` : "On with the loop", on];
  (off.push ? [A, M] : [M, A]).forEach(([l, sub, fn], k)=>nextBtn(l, sub, k===0, fn));
  sheetShow(true); say("Again, or move on?");
}

/* the stair 4×4: the back stairs took over 85 s last round */
function openStop(i){
  const split=P.steps[i-1].splitAt, s=P.steps[i];
  sheetParts(); clearNext();
  sheetHead(`Back stairs ${clock(Math.round(split))} last round`, "End here?", "Over 85 seconds: the rounds have stopped doing their job.");
  nextBtn("End here", "Walk it off, then home", true, ()=>{ edit({op:"endLoop", at:i}); continueTo(i+1); });
  nextBtn(`One more round`, `Round ${s.round+1}`, false, ()=>continueTo(i+1));
  sheetShow(true); say("The back stairs slowed down. End here?");
}

export function initStairSheet(){
  /* when the leg comes up. Away, it goes with last time's pick. */
  decision("choose", {when:"start", order:1, applies:s=>!!s.choose && !s.asked, ask:openChoose});
  decision("again", {when:"end", order:3, applies:(s,i)=>!!s.again && !!againAt(i), ask:openAgain});
  decision("stop", {when:"end", order:4, applies:(s,i)=>!!s.stopCheck && P.steps[i-1] && stopOffer(P.steps[i-1].splitAt), ask:openStop});
}
