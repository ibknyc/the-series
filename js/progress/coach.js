/* After a 4×4, how to ride the next one, from WHOOP's numbers for the last one: its peak heart rate and its
   minutes in zones 4–5, against what the hard rounds should give (data/cardio.js: z45 per round). WHOOP's
   API has a workout's totals, not heart rate over time, so this is per session, not per round. Numbers you
   typed on the done screen count the same as WHOOP's. */
import { st, realLog } from "../store.js";
import { HILL, X4, PCLASS, HR_BANDS } from "../data/cardio.js";

/* the bottom of the hard band (156): a peak under it never got to the work */
const HARD_HR = (()=>{ const i=HR_BANDS.findIndex(b=>/4×4 target/.test(b.label)); return i>0 ? HR_BANDS[i-1].to : 156; })();
const RIDE = PCLASS.x4;

/* the two 4×4s: which sessions were one, and how many hard rounds each got through */
const KIND = {
  stairs: {
    rounds: id => st.cardio.filter(r=>r.session_id===id && r.round && r.segment===HILL.route.name).length,
    z45: HILL.z45, aim: 158,
    push: "push the back stairs harder: 158 or more by the top",
    hold: "keep running the circuit hard all the way to 4:00, not just the stairs"
  },
  peloton: {
    rounds: id => { const r=st.cardio.find(x=>x.session_id===id && x.segment===RIDE.name); if (!r) return 0;
      const p=RIDE.plan; return Math.max(0, Math.min(p.rounds, Math.floor(((+r.seconds||0) - p.warm + p.easy)/(p.work+p.easy)))); },
    z45: RIDE.plan.z45, aim: 160,
    push: "push the hard rounds harder: past 160 by minute 2, cadence 80–90",
    hold: "hold the watts for all 4 minutes of each hard round"
  }
};
const num = v => v!==undefined && v!=="" && !isNaN(+v);
const day = d => new Date(d+"T12:00").toLocaleDateString("en-US", {month:"short", day:"numeric"});

/* kind = "stairs" | "peloton". {line, tip} for the last 4×4 of that kind with zone minutes, or null.
   line: for Today. tip: short enough to hear at the start of the next one. */
export function x4Coach(kind){
  const K=KIND[kind]; if (!K) return null;
  const last = [...realLog()].reverse().find(l => num(l.z45) && K.rounds(l.id) > 0);
  if (!last) return null;
  const n=K.rounds(last.id), z=Math.round(+last.z45*10)/10, peak = num(last.hrMax) ? +last.hrMax : null;
  const lo=Math.floor(K.z45[0]*n), hi=Math.ceil(K.z45[1]*n);
  const said = `${peak ? `peak ${peak}, ` : ""}${z} min in zones 4–5, target ${lo}–${hi} for ${n} round${n>1?"s":""}`;
  let advice, short;
  if (z < lo){
    const neverHard = peak!==null && peak < HARD_HR;
    advice = neverHard ? `Your heart rate never reached ${HARD_HR}: ${K.push}.` : `You got there but didn't stay: ${K.hold}.`;
    short = neverHard ? `Push harder, past ${K.aim}.` : "Hold it all 4 minutes.";
  }
  else if (z <= hi){ advice = "On target. Same again."; short = "Same again."; }
  else { advice = "Over target. Same effort again, no harder."; short = "Same effort again."; }
  return {
    line: `Last 4×4 (${day(last.d)}): ${said}. ${advice}`,
    tip: `Last 4×4: ${z} minutes in zones 4 to 5, target ${lo} to ${hi}. ${short}`
  };
}
/* which 4×4 today's options build, if any: the stair one, or the Peloton free ride */
export const x4Today = (cMode, pel) => cMode===X4 ? "stairs" : (cMode==="peloton" && pel && pel.kind==="x4") ? "peloton" : null;
