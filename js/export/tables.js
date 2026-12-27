/* The export model: sessions, sets, cardio, gates. Column names are stable; analysis depends on them. */
import { st } from "../store.js";
import { TZ } from "../util/time.js";
import { fmtSecs } from "../util/format.js";
import { TEMPLATE } from "../data/catalog.js";
import { LEVEL_LAB } from "../data/cardio.js";
import { ftpOf } from "../progress/ftp.js";

export const COLS = {
  sessions:["session_id","date","start_time","end_time","tz","location","phase","template","whoop_activity","session_rpe","completed","notes","duration_min","recovery_color","entry","whoop_strain","avg_hr","max_hr","zone45_min","whoop_sport","zone0_min","zone1_min","zone2_min","zone3_min","zone4_min","zone5_min","whoop_recovery","resting_hr","hrv_ms"],
  sets:["session_id","start_time","block","exercise","set_no","side","reps_or_seconds","measure","load","load_type","RIR","planned_load","planned_reps","swapped_from","stage","added"],
  cardio:["session_id","start_time","modality","segment","seconds","duration_min","metric","metric_unit","level","effort","intervals","target_zone","target_seconds","swapped_from","part","round","split_s"],
  gates:["date","gate","result","pass"],
  body:["date","waist_in","weight_lb"]
};
export function tables(){
  const rec=new Map((st.recovery||[]).map(r=>[r.d, r]));
  const sessions = [...st.log].sort((a,b)=>{ const x=a.d+(a.start||""), y=b.d+(b.start||""); return x<y?-1:x>y?1:0; }).map(l=>({
    session_id:l.id, date:l.d, start_time:l.start||"", end_time:l.end||"", tz:l.tz||(l.start?TZ:""), location:l.l, phase:l.p, template:TEMPLATE[l.t]||l.t,
    session_rpe:l.rpe||"", completed:l.done, notes:l.notes||"", duration_min:l.m, recovery_color:l.r,
    whoop_activity: l.whoop||"", whoop_strain: l.strain||"", avg_hr: l.hrAvg||"", max_hr: l.hrMax||"", zone45_min: l.z45 ?? "",
    whoop_sport: l.wSport||"", ...Object.fromEntries([0,1,2,3,4,5].map(k=>[`zone${k}_min`, l.zones ? l.zones[k] : ""])),
    whoop_recovery: rec.has(l.d) ? rec.get(l.d).score : "", resting_hr: rec.has(l.d) ? rec.get(l.d).rhr ?? "" : "", hrv_ms: rec.has(l.d) ? rec.get(l.d).hrv ?? "" : "",
    entry: l.manual ? "manual" : l.id.includes("legacy") ? "legacy" : l.done==="skipped" ? "skipped" : "timer" }));
  const sets = st.sets.map(({_u,...r})=>r);
  return {sessions, sets, cardio:st.cardio, gates:st.gateLog,
    body:(st.body||[]).map(b=>({date:b.d, waist_in:b.waist??"", weight_lb:b.weight??""}))};
}
/* one session's rows only */
export const only = (T, sid) => ({sessions:T.sessions.filter(x=>x.session_id===sid), sets:T.sets.filter(x=>x.session_id===sid), cardio:T.cardio.filter(x=>x.session_id===sid), gates:T.gates.filter(g=>T.sessions.some(x=>x.session_id===sid && x.date===g.date)), body:T.body.filter(b=>T.sessions.some(x=>x.session_id===sid && x.date===b.date))});
/* one = the zip holds a single session */
export const readme = one => `The Series export. One CSV per table. Column names are stable.
${one ? "This zip holds ONE session. For the full history: Settings > Full export and restore > Export everything."
  : "This zip holds the full history."}

sessions.csv  one row per session. whoop_activity = the one WHOOP activity to log it as (Weightlifting, Elliptical, Stadium Steps...).
               start_time/end_time are local 24h HH:MM in tz. completed = full | partial | skipped.
              entry = timer | manual | legacy | skipped. Legacy rows predate timestamps, so their times are blank.
              whoop_strain, avg_hr, max_hr, zone45_min (minutes in heart rate zones 4-5) = what WHOOP showed for the activity: typed in after the session,
              or filled in from WHOOP's API when WHOOP is connected (blank if skipped). Typed numbers are never overwritten.
              whoop_sport, zone0_min..zone5_min = WHOOP's activity type and minutes in each heart rate zone, from WHOOP's API (blank before it was connected).
              whoop_recovery (%), resting_hr, hrv_ms = WHOOP's recovery that morning, from its API (blank before v55, or before WHOOP had scored it).
              recovery_color = the color the session ran at: WHOOP's band (green 67+, yellow 34-66, red under 34) unless you tapped another.
              session_rpe 1-10. recovery_color is the green/yellow/red picked in the app. duration_min is time on the timer.
sets.csv      one row per set, per side for single-arm or single-leg moves (side = R | L | blank).
              reps_or_seconds is read with measure = reps | seconds. load is in lb.
              load_type: per_hand = the weight of ONE dumbbell, two in use | single_db = one dumbbell | machine_stack | barbell | bodyweight |
              assistance = the help an assisted pull-up or dip machine gave you (less is harder).
              RIR = reps in reserve, 4 means 4 or more, blank = not rated. planned_* is what the app prescribed.
              stage is the version you did, 1 easier, 2 as planned, 3 harder (blank for moves without stages).
              added = y for an exercise logged by hand, outside the plan.
              swapped_from is the exercise it replaced. Warm-up, flow and cooldown moves are logged with seconds done.
cardio.csv    one row per cardio block or leg, with start_time (HH:MM:SS) so it can be cut out of the WHOOP heart rate.
              metric + metric_unit = what the machine's screen said (meters, miles, kJ...); level = resistance/incline/damper; effort 1-10.
              An FTP test's metric is the average watts for the 20 minutes; FTP is 95% of it. The ride before it is its own row, "FTP warm-up".
              Machine blocks run past their planned time until you tap Next, so seconds is real; target_seconds is the plan.
              segment names it ("Back stairs", "Jog to the park").
              seconds is the actual time. On tapped legs (the stair route) it's exactly when you tapped;
              target_seconds is the usual time. target_zone Z1 easy, Z2 steady, Z4 climbs, Z4-5 intervals.
              part = warmup | loop | cooldown on the park stairs (the ride or jog there, the stairs, the way home), blank elsewhere.
              round = the stair 4×4 round a hard block ("Hill circuit") or its recovery belongs to.
              split_s = seconds from the start of a 4×4 hard block to the tap at the top of the back stairs.
gates.csv     one row per gate test. pass = y | n.
body.csv      one row per check-in: waist at the belly button in inches, weight in lb. Blank = not measured that day.
`;
/* what was typed off the machine's screen: "282 avg W, resistance 55, effort 9 → FTP 268 W" */
function screenOf(c){
  const has = v => v!=="" && v!=null, lab=LEVEL_LAB[c.modality];
  const t=[has(c.metric) && `${c.metric} ${c.metric_unit}`, has(c.level) && `${(lab||"level").toLowerCase()} ${c.level}`, has(c.effort) && `effort ${c.effort}`].filter(Boolean).join(", ");
  const f=ftpOf(c); return (t ? `  ${t}` : "")+(f ? ` → FTP ${f} W` : "");
}
export function sessionSummary(T){
  const L=[];
  T.sessions.forEach(x=>{
    L.push(`${x.date} ${x.start_time||"?"}–${x.end_time||"?"} ${x.tz}  ${x.template}, ${x.location}, phase ${x.phase}, ${x.duration_min} min, ${x.completed}${x.session_rpe?`, RPE ${x.session_rpe}`:""}${x.whoop_strain?`, strain ${x.whoop_strain}`:""}${x.avg_hr?`, avg HR ${x.avg_hr}`:""}${x.max_hr?`, max HR ${x.max_hr}`:""}${x.zone45_min!==""?`, zone 4-5 ${x.zone45_min} min`:""}`);
    if (x.notes) L.push(`Notes: ${x.notes}`);
    const cr=T.cardio.filter(c=>c.session_id===x.session_id);
    if (cr.length){ L.push("","Cardio"); cr.forEach(c=>L.push(`  ${c.segment||c.modality}  ${fmtSecs(c.seconds||c.duration_min*60)}${c.target_seconds?` (usual ${fmtSecs(c.target_seconds)})`:""}  ${c.target_zone}${screenOf(c)}`)); }
    const sr=T.sets.filter(r=>r.session_id===x.session_id && r.block!=="warmup" && r.block!=="cooldown");
    if (sr.length){ L.push("","Sets"); sr.forEach(r=>L.push(`  ${r.exercise}${r.side?" "+r.side:""}  set ${r.set_no}  ${r.reps_or_seconds} ${r.measure}${r.load?` @ ${r.load} lb ${r.load_type}`:""}${r.RIR!==""?`  RIR ${r.RIR}`:""}${r.swapped_from?`  (swapped from ${r.swapped_from})`:""}`)); }
    L.push("");
  });
  return L.join("\n");
}
