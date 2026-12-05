/* What the last day or two did to you: read from the log, and from WHOOP's recovery score. */
import { st, realLog } from "../store.js";
import { today, daysAgo } from "../util/time.js";
import { RECS } from "../data/catalog.js";
import { RATIO } from "./weights.js";

/* ---------- today's color ---------- */
/* WHOOP's score for a day, as one of the app's colors: green 67+, yellow 34-66, red under 34 */
export const recBand = score => RECS.find(r=>score>=r.min).id;
/* today's WHOOP recovery {d, score, rhr, hrv}, once WHOOP has scored it (sync/whoop.js keeps it) */
export const whoopToday = () => (st.recovery||[]).find(r=>r.d===today()) || null;
/* a color you tapped today stands; otherwise the color follows WHOOP. True if that changed it. */
const tapped = () => !!st.recOv && st.recOv.d===today();
export function syncRec(){
  const w=whoopToday(); if (!w || tapped()) return false;
  const c=recBand(w.score); if (st.rec===c) return false;
  st.rec=c; return true;
}
export function setRecToday(id){ st.rec=id; st.recOv={d:today()}; }
/* tapping the color WHOOP gives clears the tap, so it follows WHOOP again */
export function tapRec(id){ const w=whoopToday(); if (w && recBand(w.score)===id){ st.rec=id; delete st.recOv; } else setRecToday(id); }

/* did a session yesterday (or earlier today) load the same muscles? what = the muscles it worked; legs = it was
   a leg day: squats and hinges were at least half its sets. The leg press and RDL every full series has don't
   make one, and a suitcase hold is a carry, whatever group its weight is figured with. */
const PAT={squat:"legs", hinge:"hamstrings and glutes", push:"chest and shoulders", pull:"back"}, NOT_LEGS=new Set(["Suitcase hold"]);
/* bodyweight moves aren't in the weight ratios: their group by name */
const BY_NAME=[[/rdl|deadlift|bridge|hip thrust|good morning/i,"hinge"], [/squat|lunge|skater|cossack|step-up|pistol/i,"squat"],
  [/push-up|press|dip/i,"push"], [/row|pull-up|chin-up/i,"pull"]];
const group = e => NOT_LEGS.has(e) ? null
  : Object.keys(RATIO).find(g=>RATIO[g][e]) || (BY_NAME.find(([re])=>re.test(e))||[])[1] || null;
/* Lifting: the main sets of a strength or full session, with a weight or for reps. Bodyweight counts (split
   squats at home tire you too); holds done for seconds (planks, hangs) don't, and a red day's strength
   session logs no main sets (it runs as easy work), so it isn't lifting. */
const LIFT_T=new Set(["strength","full"]);
const liftRow = r => r.block==="main" && (r.load_type!=="bodyweight" || r.measure!=="seconds");
/* the sessions that really lifted, oldest first */
export function liftSessions(){
  const ids=new Set(st.sets.filter(liftRow).map(r=>r.session_id));
  return realLog().filter(l=>LIFT_T.has(l.t) && ids.has(l.id));
}
export function liftedRecently(){
  const y=daysAgo(1);
  const ses=realLog().filter(l=>(l.d===y || l.d===today()) && LIFT_T.has(l.t));
  for (let i=ses.length-1;i>=0;i--){
    const l=ses[i], rows=st.sets.filter(r=>r.session_id===l.id && liftRow(r));
    const ex=[...new Set(rows.map(r=>r.exercise))];
    if (!ex.length) continue;
    const pats=[...new Set(ex.map(e=>PAT[group(e)]).filter(Boolean))];
    /* a set done on both sides is one set */
    const sets=[...new Set(rows.map(r=>r.exercise+"#"+r.set_no))], leg=sets.filter(k=>/squat|hinge/.test(group(k.split("#")[0])||"")).length;
    return {when: l.d===y ? "yesterday" : "earlier today", what: pats.length ? pats.join(", ") : ex.slice(0,3).join(", "), legs: leg*2>=sets.length};
  }
  return null;
}
/* Stairs yesterday (or earlier today): two minutes or more of climbing in a session, the 4×4's or the loop's.
   All that coming back down is hard on the legs whatever your heart rate did, so the stairs wait a day.
   Resolves to "yesterday", "today" or null. */
export function stairsRecently(){
  const y=daysAgo(1), when=new Map(realLog().filter(l=>l.d===y || l.d===today()).map(l=>[l.id, l.d]));
  const secs=new Map();
  (st.cardio||[]).forEach(r=>{ if (when.has(r.session_id) && r.modality==="stairs") secs.set(r.session_id, (secs.get(r.session_id)||0)+(+r.seconds||0)); });
  const hit=[...secs].filter(([,s])=>s>=120).map(([id])=>when.get(id));
  return hit.includes(today()) ? "today" : hit.length ? "yesterday" : null;
}
export const legsLoaded = () => { const L=liftedRecently(); return !!(L && L.legs); };
