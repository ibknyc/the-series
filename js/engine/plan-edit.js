/* Changing a session while it runs: reorder, swap, drop. Each takes the step list and where
   you are in it (i), and returns the new list. Nothing here touches the timer or the screen. */
import { tagUnit, restStep } from "./steps.js";
import { finisherRide, cooldownRide } from "./cardio.js";
import { CARDIO } from "../data/cardio.js";

/* is step i the last step of its set? */
export const unitEnds = (steps, i) => { const s=steps[i]; return !!(s && s.unit && (!steps[i+1] || steps[i+1].unit!==s.unit)); };

/* rounds still to come in the circuit you're in: one rest sits between each round */
export function roundsLeft(steps, i){
  let n=0;
  for (let k=i+1;k<steps.length && steps[k].block==="strength";k++) if (steps[k].isRest) n++;
  return n;
}
/* the other exercises still to do in this round */
export function remainingUnitsInSet(steps, i){
  const cur=steps[i], units=[];
  for (let k=i+1;k<steps.length;k++){
    const s=steps[k];
    if (s.isRest || s.block!=="strength" || !s.unit) break;
    if (s.set===cur.set && !units.includes(s.unit)) units.push(s.unit);
  }
  return units;
}
export function moveUnitNext(steps, i, unit){
  const moving=steps.filter((s,k)=>k>i && s.unit===unit);
  const out=steps.filter((s,k)=>!(k>i && s.unit===unit));
  out.splice(i+1,0,...moving);
  return out;
}
/* stop lifting: drop every strength step from here to the next block */
export function withoutLifting(steps, i){
  const out=steps.slice(); let k=i+1;
  while (k<out.length && out[k].block==="strength") out.splice(k,1);
  return out;
}
/* drop an exercise's later sets, and any rests left back to back */
export function dropLater(steps, i, slot){
  return steps.filter((s,k)=>!(k>i && s.slot===slot))
    .filter((s,k,a)=>!(s.isRest && (a[k+1]?.isRest || a[k-1]?.isRest && k>i)));
}
/* skip an exercise entirely, including the set you're on. start = where to carry on from */
export function dropSlot(steps, cur){
  const start=steps.findIndex(s=>s.unit===cur.unit);
  const out=steps.filter((s,k)=>!(k>=start && s.slot===cur.slot))
    .filter((s,k,a)=>!(s.isRest && k>=start && (!a[k+1] || a[k+1].isRest || a[k+1].block!=="strength" || (a[k-1] && a[k-1].isRest))));
  return {steps:out, start};
}
/* do another exercise first, then come back to this one */
export function unitFirst(steps, cur, unit){
  const start=steps.findIndex(s=>s.unit===cur.unit);
  const mine=steps.filter(s=>s.unit===cur.unit), theirs=steps.filter(s=>s.unit===unit);
  const rest=steps.filter(s=>s.unit!==cur.unit && s.unit!==unit);
  rest.splice(start,0,...theirs,...mine);
  return {steps:rest, start};
}
/* swap a slot to another of its variants, for this set and every one after */
export function swapVariant(steps, i, slot, vi){
  const start=steps.findIndex(s=>s.unit===steps[i].unit), out=steps.slice(0,start), seen=new Set();
  for (let k=start;k<steps.length;k++){
    const s=steps[k];
    if (s.slot===slot){ if (!seen.has(s.unit)){ seen.add(s.unit); const from=s.swappedFrom||s.name;
      const nu=tagUnit(s.variants[vi](s.sl), {slot, v:s.variants, names:s.vnames}, vi, s.set, s.sets, s.sl);
      nu.forEach(x=>{ if (s.restIn) x.restIn=s.restIn; if (x.name!==from) x.swappedFrom=from; }); out.push(...nu); } }
    else out.push(s);
  }
  return {steps:out, start};
}
/* the exercises you always want in place of others: swaps = {name: name}. Each only applies where the slot offers
   the other one. The step keeps what it stands for (s.standsFor), so the home screen can put it back. */
export function standingSwaps(steps, swaps){
  const done=new Set();
  steps.slice().forEach(s=>{
    if (!s.slot || done.has(s.slot)) return; done.add(s.slot);
    const vi=(s.vnames||[]).indexOf(swaps[s.name]); if (vi<0 || vi===s.vi) return;
    steps=swapVariant(steps, steps.findIndex(x=>x.slot===s.slot), s.slot, vi).steps;
    steps.forEach(x=>{ if (x.slot===s.slot){ x.standsFor=s.name; delete x.swappedFrom; } });
  });
  return steps;
}
/* move every remaining block on one machine to another. A and B are the machines' entries in CARDIO. */
export function swapMachine(steps, i, from, to, A, B){
  for (let k=i;k<steps.length;k++){ const s=steps[k]; if (s.mach!==from) continue;
    s.seq=s.seq.map(q=>({...q, pose: q.pose===A.a?B.a : q.pose===A.b?B.b : q.pose}));
    s.chips=s.chips.map(c=>c===A.name?B.name:c);
    s.cue=s.cue.split(A.name).join(B.name).split(A.name.toLowerCase()).join(B.name.toLowerCase());
    if (!s.machFrom) s.machFrom=from; if (s.machFrom===to) delete s.machFrom; s.mach=to; }
}

/* ---------- the park stairs: decided as you go (player/stairSheet.js) ---------- */
/* ride or jog: swap the group of steps at i (the steps with its group) for the ones picked */
export function replaceGroup(steps, i, nu){
  let k=i; while (k<steps.length && steps[k].group===steps[i].group) k++;
  return [...steps.slice(0,i), ...nu, ...steps.slice(k)];
}
/* "Again?": the walk down and the next climb go in right after the climb at i */
export const insertAfter = (steps, i, nu) => [...steps.slice(0,i+1), ...nu, ...steps.slice(i+1)];
/* the finisher, from i on: gone, or a Peloton class in its place (ride = {kind, mins}) */
export const dropPart = (steps, i, part) => steps.filter((s,k)=>!(k>=i && s.part===part));
export function partToRide(steps, i, part, ride, ftp){
  const out=dropPart(steps, i, part), s=finisherRide(ride, ftp); s.part=part; s.swappedFrom="Finisher";
  out.splice(i, 0, s); return out;
}
/* end the loop at i: the rest of it goes, getting home stays */
export const endLoop = (steps, i) => steps.filter((s,k)=>!(k>i && s.part==="loop"));
/* a rest put in after the set at i, before the next lift: between = between two exercises of a round */
export function restAfter(steps, i, secs){ const r=restStep(secs); r.between=true; return insertAfter(steps, i, [r]); }
/* One change made while the session runs, as a record that can be replayed onto the same session rebuilt
   (after the phone killed the app). e = {op:"choose", at, v} | {op:"again", at} | {op:"endLoop", at}
   | {op:"coolRide", at, m} | {op:"dropPart", at, part} | {op:"partToRide", at, part, ride, ftp}
   and the lifting (Dec 17; until v70 these were lost on resume): {op:"unitNext", at, unit} | {op:"rest", at, secs}
   | {op:"noRest", at} | {op:"stopLifting", at} | {op:"dropLater", at, slot} | {op:"dropSlot", at}
   (nothing makes unitNext, noRest or dropLater since v86; they stay so a session begun before it can resume)
   | {op:"unitFirst", at, unit} | {op:"swap", at, slot, vi} | {op:"machine", at, from, to} */
export function applyEdit(steps, e){
  const s=steps[e.at];
  if (e.op==="unitNext") return moveUnitNext(steps, e.at, e.unit);
  if (e.op==="rest") return restAfter(steps, e.at, e.secs);
  /* a rest, longer. The ring starts a new lap for what's left (from = where you were), so it never runs backward */
  if (e.op==="longer" && s){ s.seq.at(-1).t+=e.secs; s.dur+=e.secs; s.from=e.from; return steps.slice(); }
  if (e.op==="noRest") return steps.filter((x,k)=>!(k===e.at+1 && x.isRest));
  if (e.op==="stopLifting") return withoutLifting(steps, e.at);
  if (e.op==="dropLater") return dropLater(steps, e.at, e.slot);
  if (e.op==="dropSlot" && s) return dropSlot(steps, s).steps;
  if (e.op==="unitFirst" && s) return unitFirst(steps, s, e.unit).steps;
  if (e.op==="swap") return swapVariant(steps, e.at, e.slot, e.vi).steps;
  if (e.op==="machine" && CARDIO[e.from] && CARDIO[e.to]){ swapMachine(steps, e.at, e.from, e.to, CARDIO[e.from], CARDIO[e.to]); return steps.slice(); }
  if (e.op==="choose" && s && s.pick){ const nu=s.pick(e.v); nu[0].asked=true; return replaceGroup(steps, e.at, nu); }
  if (e.op==="again" && s && s.again) return insertAfter(steps, e.at, s.again());
  if (e.op==="endLoop") return endLoop(steps, e.at);
  if (e.op==="coolRide") return [...steps.slice(0,e.at), cooldownRide(e.m), ...steps.slice(e.at)];
  if (e.op==="dropPart") return dropPart(steps, e.at, e.part);
  if (e.op==="partToRide") return partToRide(steps, e.at, e.part, e.ride, e.ftp);
  return steps;
}
