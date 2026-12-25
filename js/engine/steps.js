/* The building blocks of a session. A session is a flat list of steps; a step is a named
   sequence of timed poses. Nothing here knows about the screen or about saved data. */
import { fmtSecs } from "../util/format.js";

export const T = (pose, t, label, flip=false, b=false) => ({pose, t, label, flip, b});
export const clean = a => a.filter(Boolean);
export function step(name, block, cue, seq, o={}) {
  return { name, block, cue, seq, dur: seq.reduce((a,s)=>a+s.t,0), db:o.db||"", plate:o.plate||"", chips:clean(o.chips||[]), weight:o.weight||"", track:o.track||"", ...(o.assist ? {assist:true} : {}), ...(o.optional ? {optional:true} : {}) };
}
export function hold(name, pose, secs, block, cue, o={}) {
  /* strength holds get the same lead-in as a lifted set: time to get into
     position, counted down, so the hold starts on the GO */
  const lead = block==="strength" ? [T(pose, o.setup||3, "Get set", o.flip)] : [];
  const r = step(name, block, cue, [...lead, T(pose, secs, o.label||"Hold", o.flip)], {...o, chips:[...(o.chips||[]), fmtSecs(secs)]}); r.secs=secs; return r;
}
export function reps(name, a, b, n, tempo, block, cue, o={}) {
  const f = !!o.flip, seq = [T(a, o.setup||3, "Get set", f)];
  for (let i=1;i<=n;i++){ seq.push(T(b, tempo/2, `Rep ${i} of ${n}`, f), T(a, tempo/2, `Rep ${i} of ${n}`, f)); }
  const r = step(name, block, cue, seq, {...o, chips:[`${n} reps`, ...(o.chips||[])]}); r.reps=n; return r;
}
/* both sides of a move. The second opens with time to switch, counted down 3-2-1 like a set's "Get set":
   8 s for a lifted set (move the dumbbell, reset the foot), 6 s for anything else. 3 s, or none between
   two sides of a flow, was too quick (Dec 6). */
export const SWITCH = {lift:8, move:6};
export const isLead = q => !!q && (q.label==="Get set" || q.label==="Switch sides");
export function sided(make){
  const r=make(false,"Right side"), l=make(true,"Left side"), q=l.seq[0], t=l.block==="strength" ? SWITCH.lift : SWITCH.move;
  if (q.label==="Get set"){ q.t=Math.max(q.t, t); q.label="Switch sides"; }
  else l.seq.unshift(T(q.pose, t, "Switch sides", q.flip));
  l.dur=l.seq.reduce((a,s)=>a+s.t,0);
  return [r, l];
}
/* The count into a move: 3-2-1, quick. A longer lead-in counts its seconds first and speeds up for the last
   three. left = seconds until GO; the number to show. */
export const BEAT = .65;
export const COUNT_IN = 3*BEAT;
export const countAt = left => Math.max(1, left<=COUNT_IN+.001 ? Math.ceil(left/BEAT-.001) : Math.max(4, Math.ceil(left-COUNT_IN-.25)+3));
/* Halfway through a set or a timed hold, in seconds into the step: halfway through the time it's given, after the
   lead-in (each side has its own; a hold to failure, half its goal). null = it has none: rests, cardio, and
   yoga and capoeira, which have the breath or stay quiet. */
export function halfAt(s){
  if (s.isRest || s.lap || s.mach || s.mod || !["strength","core","invert"].includes(s.block)) return null;
  const lead=isLead(s.seq[0]) ? s.seq[0].t : 0; return lead+(s.dur-lead)/2;
}
/* mark steps as one part of the session (part:"finisher"): what a mid-session skip or swap acts on */
export const tag = (steps, o) => steps.map(s=>Object.assign(s, o));
export function repeat(n, fn){ const o=[]; for(let i=0;i<n;i++) o.push(...fn(i)); return o; }

export function restStep(secs){ const r=step("Rest","strength","Shake it out. Sip water. Next set is coming.",[T("mountain",secs,"Rest")],{chips:[fmtSecs(secs)]}); r.isRest=true; return r; }
/* a slot = one movement pattern with interchangeable variants (first = default).
   slot.sets, if set, caps how many rounds it appears in (rotation work: 2 sets in a 3-round circuit). */
export function SL(slot, ...fs){
  const v=[], names=[];
  fs.filter(Boolean).forEach(f=>{ const n=[].concat(f(""))[0].name; if (!names.includes(n)){ names.push(n); v.push(f); } });
  return {slot, v, names};
}
export function tagUnit(r, o, vi, set, sets, sl){
  const arr=[].concat(r), unit=`${o.slot}#${set}`;
  arr.forEach(x=>Object.assign(x,{slot:o.slot, variants:o.v, vnames:o.names, vi, set, sets, sl, unit}));
  return arr;
}
export function circuit(sets, restSecs, slots, restFn){
  const out=[];
  slots = slots.map((x,i)=> typeof x==="function" ? {slot:"x"+i, v:[x], names:[[].concat(x(""))[0].name]} : x).filter(o=>o && o.v && o.v.length);
  for(let s=1;s<=sets;s++){
    slots.forEach(o=>{
      const n=Math.min(sets, o.sets||sets); if (s>n) return;
      const sl = n>1 ? `Set ${s} of ${n}` : "", vi=Math.min(o.di||0, o.v.length-1);
      out.push(...tagUnit(o.v[vi](sl), o, vi, s, n, sl)); });
    if (s<sets) out.push(restFn ? restFn(s, restSecs) : restStep(restSecs));
  }
  return out;
}

/* collects steps for a template: add() takes steps, arrays of steps, and ignores blanks */
export function collector(){
  const out=[];
  const add = (...a)=>a.forEach(x=>Array.isArray(x)?out.push(...x.filter(Boolean)):x&&out.push(x));
  return {out, add};
}
export const total = steps => steps.reduce((a,s)=>a+s.dur,0);
/* the rests between exercises that the player puts in as you go (a gym set's restIn), still to come */
const restsAhead = steps => steps.reduce((a,s,k)=>{ const n=steps[k+1]; return a + (s.restIn && n && n.restIn && n.unit!==s.unit ? s.restIn : 0); },0);
/* how long the session takes: its steps and those rests. What the home screen shows. */
export const planned = steps => total(steps)+restsAhead(steps);

/* ---------- reading a step: its sections, and how hard each one is ---------- */
/* how hard a stretch of work is, from its label or the step's target zone: hard | steady | easy | rest */
export function paceOf(label, zone){
  const L=(label||"").toLowerCase();
  if (/hard|all-out|climb|max|sprint/.test(L)) return "hard";
  if (/recover|walk|down from|cool-down|cool down|flush|warm-up|warm up/.test(L)) return "rest";
  if (/easy|zone 1|zone 2/.test(L)) return "easy";
  if (/z4|z3-4|z5/i.test(zone||"")) return "hard";
  if (/z1|z2/i.test(zone||"")) return "easy";
  return "steady";
}
/* A step's sections: its sequence grouped into runs with the same label ("Round 2 of 6: hard"),
   each {label, t, pace}. A tapped leg is one section, as long as its target. */
export function sectionsOf(s){
  if (s.lap) return [{label:s.seq[0].label, t:s.target, pace: s.climb ? "hard" : paceOf(s.name+" "+s.seq[0].label, s.zone)}];
  const out=[];
  for (const q of s.seq){ const last=out[out.length-1]; if (last && last.label===q.label) last.t+=q.t; else out.push({label:q.label, t:q.t}); }
  return out.map(x=>({...x, pace:paceOf(x.label, s.zone)}));
}
/* how far through the session, for the bar at the top. A session with a stair loop counts the loop
   on its own: the ride or jog there and back stays out of it. */
export function progressOf(steps, i, t){
  const loop=steps.some(s=>s.part==="loop");
  if (!loop){ let done=t; for (let k=0;k<i;k++) done+=steps[k].dur; return {done, all:total(steps)+restsAhead(steps.slice(i)), loop:false}; }
  const first=steps.findIndex(s=>s.part==="loop"), last=steps.length-1-[...steps].reverse().findIndex(s=>s.part==="loop");
  let all=0, done=0;
  steps.forEach((s,k)=>{ if (s.part!=="loop") return; all+=s.dur; if (k<i) done+=s.dur; else if (k===i) done+=Math.min(t, s.dur); });
  return {done: i<first ? 0 : i>last ? all : done, all, loop:true, where: i<first ? "before" : i>last ? "after" : "in"};
}
