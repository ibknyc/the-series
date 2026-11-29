/* Tapped legs (the stair route): your time on each becomes next session's target. Climbs keep a
   last and a best; so does the back stairs climb tapped inside a stair 4×4 round (its split). */
import { st } from "../store.js";

function record(name, secs){
  st.stairs=st.stairs||{}; const r=st.stairs[name]||{}, v=Math.round(secs);
  st.stairs[name]={last:v, best: r.best ? Math.min(r.best,v) : v};
}
export function learnLap(s, actual){
  /* a split under 20 s is a mis-tap, not the back stairs */
  if (s.splitOf && s.splitAt>=20) record(s.splitOf, s.splitAt);
  /* only learn from real laps: a tap-through would set next time's target to 3 seconds */
  if (!s.lap || s.noLearn || actual < (s.base||s.target)*0.4) return;
  st.lapLast=st.lapLast||{}; st.lapLast[s.name]=Math.round(actual);
  if (s.climb) record(s.name, actual);
}
