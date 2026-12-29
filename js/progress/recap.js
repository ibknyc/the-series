/* The done screen's recap: each exercise from today's main block with its best set (the heaviest, then the
   most reps; a hold by its longest), and whether that beats the last session that had the same exercise. */
import { st } from "../store.js";
import { fmtSecs } from "../util/format.js";

const secs = r => r.measure==="seconds";
/* one number per set to pick the best by: weight first, then reps; a hold by its seconds */
const score = r => (+r.load||0)*1000 + (+r.reps_or_seconds||0);
const best = rows => rows.reduce((b,r)=>!b || score(r)>score(b) ? r : b, null);
const label = r => secs(r) ? fmtSecs(+r.reps_or_seconds) : (+r.load>0 ? `${+r.load} lb × ` : "")+`${+r.reps_or_seconds} reps`;

export function recap(id){
  const mine = st.sets.filter(r=>r.session_id===id && r.block==="main" && +r.reps_or_seconds>0);
  if (!mine.length) return [];
  /* sessions before this one, newest first (st.log is kept in date order) */
  const at = st.log.findIndex(l=>l.id===id), before = st.log.slice(0, at<0 ? st.log.length : at).reverse().map(l=>l.id);
  const names = [...new Set(mine.map(r=>r.exercise))];
  return names.map(name=>{
    const top = best(mine.filter(r=>r.exercise===name));
    let up = false;
    for (const sid of before){
      const prev = st.sets.filter(r=>r.session_id===sid && r.block==="main" && r.exercise===name && r.measure===top.measure && +r.reps_or_seconds>0);
      if (prev.length){ up = score(top) > score(best(prev)); break; }
    }
    return {name, top: label(top), up};
  });
}
