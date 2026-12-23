/* After a set: what to do on the next one, from how many reps you had left.
   Sets the aim for the next set (weight) or moves the stage (bodyweight). */
import { st, save } from "../store.js";
import { GUIDE } from "../data/guide.js";
import { homeInv, INC } from "./weights.js";
import { stageOf } from "./stages.js";

/* reps in reserve -> how the set felt. Beating the plan by 2 reps counts as easy even at RIR 2. */
export const feelFor = (rir, done, planned) => rir===0 ? "hard" : (rir>=3 || (rir>=2 && planned && done>=planned+2)) ? "easy" : "solid";

export function adviceFor(cur, feel){
  const key=cur.track, w = key ? st.lifts[key] : null;
  if (!feel) return "";
  /* one short line: it's read between sets */
  const next = cur.set && cur.set>=cur.sets ? "Next time" : "Next set";
  if (key && w && / \(home\)$/.test(key)){
    const inv=homeInv(), up=inv.find(x=>x>w), down=[...inv].reverse().find(x=>x<w);
    const each = cur.db==="AB" ? " each" : "";
    if (feel==="easy"){
      if (up){ st.aim[key]=up; save(); return `${next}: <b>${up} lb${each}</b>`; }
      st.aim[key]=w; save(); const g3=GUIDE[cur.name]; return `${next}: same weight, ${g3&&g3.s&&stageOf(cur.name)<3 ? "<b>stage 3</b>" : "<b>2 more reps</b>"}`;
    }
    if (feel==="solid"){ st.aim[key]=w; save(); return `${next}: <b>${w} lb${each}</b> again`; }
    if (down){ st.aim[key]=down; save(); return `${next}: <b>${down} lb${each}</b>`; }
    st.aim[key]=w; save(); return `${next}: <b>2 fewer reps</b>`;
  }
  if (key && w && cur.assist){
    const inc=INC(key), less=Math.max(0,w-inc);
    if (feel==="easy"){ st.aim[key]=less; save(); return less ? `${next}: <b>${less} lb of help</b>` : `${next}: <b>no help</b>`; }
    if (feel==="solid"){ st.aim[key]=w; save(); return `${next}: <b>${w} lb of help</b> again`; }
    st.aim[key]=w+inc; save(); return `${next}: <b>${w+inc} lb of help</b>`;
  }
  if (key && w){
    const inc=INC(key);
    if (feel==="easy"){ st.aim[key]=w+inc; save(); return `${next}: <b>${w+inc} lb</b>`; }
    if (feel==="solid"){ st.aim[key]=w; save(); return `${next}: <b>${w} lb</b> again`; }
    st.aim[key]=Math.max(0,w-inc); save(); return `${next}: <b>${Math.max(0,w-inc)} lb</b>`;
  }
  if (key) return "Set the weight above, so the next set has a target.";
  const G_=GUIDE[cur.name], sg=stageOf(cur.name);
  if (G_ && G_.s && !key){
    if (feel==="easy" && sg<3){ st.stage=st.stage||{}; st.stage[cur.name]=sg+1; save(); return `${next}: <b>stage ${sg+1}</b>, ${G_.s[sg].toLowerCase()}`; }
    if (feel==="hard" && sg>1){ st.stage=st.stage||{}; st.stage[cur.name]=sg-1; save(); return `${next}: <b>stage ${sg-1}</b>, ${G_.s[sg-2].toLowerCase()}`; }
    if (feel==="easy") return `${next}: <b>2 more reps</b>`;
  }
  return `${next}: <b>${feel==="easy" ? "2 more reps" : feel==="solid" ? "the same again" : "2 fewer reps"}</b>`;
}
