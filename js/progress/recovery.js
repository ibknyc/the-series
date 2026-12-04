/* What the last day or two did to you: read from the log, and from WHOOP's recovery score. */
import { st, realLog } from "../store.js";
import { dkey, today } from "../util/time.js";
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

/* did a session yesterday (or earlier today) load the same muscles? */
export function liftedRecently(){
  const y=dkey(new Date(Date.now()-864e5)), PAT={squat:"legs",hinge:"hamstrings and glutes",push:"chest and shoulders",pull:"back"};
  const ses=realLog().filter(l=>(l.d===y || l.d===today()) && l.t!=="yoga" && l.t!=="cardio");
  for (let i=ses.length-1;i>=0;i--){
    const l=ses[i], ex=[...new Set(st.sets.filter(r=>r.session_id===l.id && r.block==="main" && r.load_type!=="bodyweight").map(r=>r.exercise))];
    if (!ex.length) continue;
    const pats=[...new Set(ex.map(e=>{ const k=Object.keys(RATIO).find(g=>RATIO[g][e]); return k?PAT[k]:null; }).filter(Boolean))];
    return {when: l.d===y ? "yesterday" : "earlier today", what: pats.length ? pats.join(", ") : ex.slice(0,3).join(", ")};
  }
  return null;
}
export const legsLoaded = () => { const L=liftedRecently(); return L && /legs|hamstrings/.test(L.what); };
