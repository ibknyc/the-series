/* How things are moving, read from the log: hard minutes by week, your top set on a lift, hold and stair
   times, and the weekly body check-in. Every series is [{d, v}], oldest first, one point a day. */
import { st } from "../store.js";
import { today, daysAgo, daysSince } from "../util/time.js";

const dayOf = () => { const m=new Map(); st.log.forEach(l=>m.set(l.id, l.d)); return m; };
/* one point a day from rows: pick(a, b) keeps the better of two values on the same day */
function series(rows, from, pick){
  const by=new Map();
  rows.forEach(({d, v})=>{ if (!d || d<from || !(v>0)) return; by.set(d, by.has(d) ? pick(by.get(d), v) : v); });
  return [...by].map(([d, v])=>({d, v})).sort((a,b)=>a.d<b.d ? -1 : 1);
}
/* minutes in zone 4-5 for each of the last n weeks (7 days ending today is the last), oldest first */
export function hardByWeek(n=8){
  return Array.from({length:n}, (_,k)=>{ const w=n-1-k, a=daysAgo(w*7+6), b=daysAgo(w*7);
    return Math.round(st.log.filter(l=>l.d>=a && l.d<=b && l.z45>0).reduce((s,l)=>s+l.z45, 0)*10)/10; });
}
const loaded = r => r.block==="main" && r.measure!=="seconds" && +r.load>0 && r.load_type!=="assistance";
/* the lifts you've logged with a weight since `from` (all of them by default), most sessions first */
export function liftsRanked(from="0000"){
  const D=dayOf(), n=new Map();
  st.sets.filter(loaded).forEach(r=>{ const d=D.get(r.session_id); if (d && d>=from){ if (!n.has(r.exercise)) n.set(r.exercise, new Set()); n.get(r.exercise).add(d); } });
  return [...n].sort((a,b)=>b[1].size-a[1].size).map(([name])=>name);
}
/* the best set of a lift each day, as estimated strength (Epley: weight × (1 + reps/30)), so more reps at
   the same dumbbell shows as progress, not a flat line (Dec 17). Each point keeps that set's w and r. */
export const e1rm = (w, r) => Math.round(w*(1+(r>0 ? r : 1)/30)*10)/10;
export function liftSeries(name, from){
  const D=dayOf(), by=new Map();
  st.sets.filter(r=>r.exercise===name && loaded(r)).forEach(r=>{
    const d=D.get(r.session_id); if (!d || d<from) return;
    const w=+r.load, n=+r.reps_or_seconds||0, v=e1rm(w, n);
    if (!by.has(d) || v>by.get(d).v) by.set(d, {d, v, w, r:n});
  });
  return [...by.values()].sort((a,b)=>a.d<b.d ? -1 : 1);
}
/* the longest hold each day, in seconds */
export function holdSeries(name, from){
  const D=dayOf();
  return series(st.sets.filter(r=>r.exercise===name && r.measure==="seconds").map(r=>({d:D.get(r.session_id), v:+r.reps_or_seconds})), from, Math.max);
}
/* the fastest climb of a stair each day, in seconds: tapped laps of the loop, and the split inside a 4×4 round.
   Anything under 20 s is a mis-tap. */
export function stairSeries(name, from){
  const D=dayOf();
  return series(st.cardio.flatMap(r=>[r.segment===name ? +r.seconds : 0, name==="Back stairs" ? +r.split_s||0 : 0].filter(v=>v>=20).map(v=>({d:D.get(r.session_id), v}))), from, Math.min);
}
/* the body check-in: waist (in) and weight (lb), about once a week */
export const bodySeries = (key, from) => series((st.body||[]).map(b=>({d:b.d, v:+b[key]})), from, (a,b)=>b);
/* d = the day it was measured, today unless you're entering an earlier one. A second entry for a day adds to the first. */
export function checkIn({waist, weight, d}){
  const day = d && d<=today() ? d : today();
  const e={d:day, ...(waist>0 ? {waist} : {}), ...(weight>0 ? {weight} : {})};
  if (!("waist" in e) && !("weight" in e)) return false;
  st.body=(st.body||[]).filter(b=>b.d!==day).concat([{...(st.body||[]).find(b=>b.d===day), ...e}]).sort((a,b)=>a.d<b.d ? -1 : 1);
  return true;
}
export const lastCheckIn = () => (st.body||[]).at(-1) || null;
/* WHOOP's morning numbers (key = hrv | rhr) as weekly averages: one night swings too much to read. Weeks are
   7 days ending today, like the hard minutes; a week with under 3 mornings is left out. */
export function recoverySeries(key, from){
  const wk=new Map();
  (st.recovery||[]).forEach(r=>{ const v=+r[key], ago=daysSince(r.d); if (!(v>0) || r.d<from || ago<0) return;
    const w=Math.floor(ago/7); if (!wk.has(w)) wk.set(w, []); wk.get(w).push(v); });
  return [...wk].filter(([,v])=>v.length>=3).sort((a,b)=>b[0]-a[0])
    .map(([w,v])=>({d:daysAgo(w*7), v:Math.round(v.reduce((a,x)=>a+x,0)/v.length)}));
}
