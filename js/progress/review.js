/* When a session ends: what it earned. Moves stages and FTP forward, and says so. */
import { st, save } from "../store.js";
import { today } from "../util/time.js";
import { fmtSecs } from "../util/format.js";
import { stageOf } from "./stages.js";
import { GATES } from "../data/catalog.js";
import { HILL } from "../data/cardio.js";

export function reviewSession(id){
  /* wall squats: every hold at the full 2 minutes moves you a stage deeper next time */
  const ws = st.sets.filter(r=>r.session_id===id && r.exercise==="Wall squat");
  let isoNote = "";
  if (ws.length){
    const full = ws.every(r=>+r.reps_or_seconds>=115), sg=stageOf("Wall squat"), tot=ws.reduce((a,r)=>a+(+r.reps_or_seconds||0),0);
    if (full && sg<3){ st.stage=st.stage||{}; st.stage["Wall squat"]=sg+1; save(); isoNote=` Wall squats: ${fmtSecs(tot)} held, every hold full. Next time is stage ${sg+1}.`; }
    else isoNote = ` Wall squats: ${fmtSecs(tot)} held at stage ${sg}.`;
  }
  /* FTP test: 95% of the 20-minute average becomes your FTP */
  const ft=(st.cardio||[]).find(r=>r.session_id===id && /^FTP test/.test(r.segment||"") && r.metric_unit==="avg W" && +r.metric>50);
  if (ft){ const old=st.ftp, nf=Math.round(+ft.metric*.95); st.ftp=nf; st.ftpDate=today(); save(); isoNote += ` New FTP: ${nf} W${old?` (was ${old}, ${nf>=old?"+":""}${nf-old})`:""}. Your Power Zone targets update from here.`; }
  const dh = st.sets.filter(r=>r.session_id===id && r.exercise==="Dead hang");
  if (dh.length){ const b=Math.max(...dh.map(r=>+r.reps_or_seconds||0)); isoNote += ` Dead hang best today: ${fmtSecs(b)}.`; }
  /* crow: a best hold that meets this phase's test */
  const cr = st.sets.filter(r=>r.session_id===id && r.exercise==="Crow");
  if (cr.length){
    const b=Math.max(...cr.map(r=>+r.reps_or_seconds||0)), gi=(GATES[st.phase]||[]).findIndex(t=>/^Crow held (\d+) seconds/.test(t));
    const need = gi>=0 ? +GATES[st.phase][gi].match(/(\d+) seconds/)[1] : 0, ticked = gi>=0 && (st.gates[st.phase]||[])[gi];
    isoNote += ` Crow best today: ${b} s.` + (need && b>=need && !ticked ? ` That passes the Phase ${st.phase} test: tick it under the gate.` : "");
  }
  /* the stair 4×4: rounds done, and the back stairs each round (the tap at the top) */
  const hill = (st.cardio||[]).filter(r=>r.session_id===id && r.round && r.segment===HILL.route.name);
  if (hill.length) isoNote += ` ${HILL.route.name}: ${hill.length} round${hill.length>1?"s":""}. Back stairs ${hill.map(r=>r.split_s!=="" && r.split_s!=null ? fmtSecs(+r.split_s) : "not tapped").join(", ")}.`
    + ` Expect about ${Math.floor(HILL.z45[0]*hill.length)}–${Math.ceil(HILL.z45[1]*hill.length)} minutes in zones 4–5 on the WHOOP graph: type what it shows below.`;
  return isoNote;
}
