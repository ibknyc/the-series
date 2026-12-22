/* Exercises you always want in place of others: st.swaps = {name: name}, absent = none. Picked under today's
   session on the home screen; they stay until you change them. A swap made during a session is for that day. */
import { st } from "../store.js";

/* s = the step as built; it may already stand for another exercise */
export function setSwap(s, name){
  const from=s.standsFor||s.name, m={...(st.swaps||{})};
  if (name===from) delete m[from]; else m[from]=name;
  if (Object.keys(m).length) st.swaps=m; else delete st.swaps;
}
