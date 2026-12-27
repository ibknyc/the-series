/* Saved state: one object in localStorage, mutated in place and saved after each change.
   Its shape is the user's history. Don't change it without a migration here. */
import { emit } from "./util/bus.js";
import { hhmm } from "./util/time.js";

export const KEY = "the-series-v1";
const LIVE = KEY+"-live";
const LIVE_MAX_AGE = 3*3600*1000;

export const st = { phase:1, rec:"yellow", type:"full", loc:"home", eq:{machines:true,aircable:true,bench:true,smith:true,barbell:false,bar:true,rower:true,elliptical:true,gymbike:true,climber:true,tread:true,run:true,stairs:true,peloton:true,outbike:true,rope:true},
  dbOn:false, breath:true, heavy:30, light:20, gymHeavy:40, gymLight:30, gates:{1:[],2:[],3:[],4:[]}, log:[], sound:0, lifts:{}, aim:{}, abOv:null, secOv:null, sets:[], cardio:[], gateLog:[], daily:{} };

/* A save that fails (the phone's storage full, or private browsing) says so: the screens warn you to export a
   backup, rather than sessions quietly not being kept. */
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); return true; } catch(e){ emit("store:failed", e && e.name || "error"); return false; } };
export const changed = () => emit("state:changed");
export const commit = () => { save(); changed(); };
/* sessions that count: everything but logged skips */
export const realLog = () => st.log.filter(l=>l.done!=="skipped");
/* and those that are a day's workout: a quick five or ten minutes is logged, but it doesn't turn the rotations,
   make the next session the day's second, or count as the last one you did */
export const workouts = () => realLog().filter(l=>l.t!=="quick");

export function load(){
  try { const s = JSON.parse(localStorage.getItem(KEY)||"null"); if (s) Object.assign(st, {...s, gates:{...st.gates, ...(s.gates||{})}, eq:{...st.eq, ...(s.eq||{})}, lifts:{...(s.lifts||{})}, aim:{...(s.aim||{})}}); } catch(e){}
  migrate();
}
/* replace everything with a backup file */
export function restore(d){
  const next = {...st, ...d, gates:{1:[],2:[],3:[],4:[], ...(d.gates||{})}, eq:{...st.eq, ...(d.eq||{})}, lifts:{...(d.lifts||{})}, aim:{...(d.aim||{})}, log:d.log||[]};
  Object.keys(st).forEach(k=>delete st[k]); Object.assign(st, next);
  /* a session in progress on this phone belongs to the data being replaced */
  live.clear();
  migrate(); save(); changed();
}
/* "14:05" or "14:05:30" -> seconds since midnight */
const secsOf = t => { const [h,m,s]=String(t).split(":").map(Number); return h*3600+m*60+(s||0); };
const clockOf = secs => { const x=Math.round(secs/60)%1440; return String(Math.floor(x/60)).padStart(2,"0")+":"+String(x%60).padStart(2,"0"); };
/* how long a session ran, judged from what it logged: its start to the end of the last block it recorded.
   Returns seconds since its start's midnight, or null. */
function loggedEnd(l){
  if (!l.start) return null;
  const s0=secsOf(l.start), ends=[
    ...st.sets.filter(r=>r.session_id===l.id && r.start_time).map(r=>secsOf(r.start_time)+60),
    ...st.cardio.filter(r=>r.session_id===l.id && r.start_time).map(r=>secsOf(r.start_time)+(+r.seconds||0))
  ].map(x=>x<s0 ? x+86400 : x);
  if (l.end){ const e=secsOf(l.end); ends.push(e<s0 ? e+86400 : e); }
  return ends.length ? Math.max(...ends) : null;
}
/* A session the phone killed and nobody picked back up: keep it, as partial, ending where the step in
   progress would have, with that step's leg or ride (the live record carries its row). r = the live record. */
function settle(l, r){
  l.live=false; l.done="partial"; l.partial=true;
  if (r && r.sid===l.id){
    if (r.ends){ const endAt=Math.max(r.at, r.ends); l.end=hhmm(new Date(endAt)); l.m=Math.max(1, Math.round((endAt-r.startedAt)/60000)); }
    if (r.row && !st.cardio.some(x=>x.session_id===l.id && x.segment===r.row.segment && x.start_time===r.row.start_time)) st.cardio.push(r.row);
  }
  else if (!l.end && l.lastAt) l.end=l.lastAt;
}
/* before a new session starts: one still open from before is kept as it stood (Start tapped when Resume
   was there to tap lost the Dec 9 ride) */
export function settleLive(){
  let r=null; try{ r=JSON.parse(localStorage.getItem(LIVE)||"null"); }catch(e){}
  const l = r && st.log.find(x=>x.id===r.sid && x.live);
  if (l){ settle(l, r); save(); }
  live.clear();
}
/* bring older saved data up to the current shape. Never drops history. */
function migrate(){
  let dirty=false;
  /* body: the weekly check-in, added in v53. recovery: WHOOP's daily recovery, added in v55 */
  ["sets","cardio","gateLog","body","recovery"].forEach(k=>{ if (!Array.isArray(st[k])) st[k]=[]; });
  if (!st.daily || typeof st.daily!=="object") st.daily={};
  st.log.forEach((l,i)=>{
    if (!l.id) l.id=`s_${l.d.replace(/-/g,"")}_legacy${i+1}`;
    if (!l.done) l.done = l.partial ? "partial" : "full";
    /* a session the phone killed mid-way: keep it, as partial, ending where the step in progress would have */
    if (l.live){
      let r=null; try{ r=JSON.parse(localStorage.getItem(LIVE)||"null"); }catch(e){}
      if (r && r.sid===l.id && Date.now()-r.at < LIVE_MAX_AGE) return;
      settle(l, r);
      /* kept as partial for good: the stale record goes, and the change is saved rather than redone each open */
      if (r && r.sid===l.id) live.clear();
      dirty=true; }
    /* before v47 an unfinished session kept 0 minutes: work its length out from what it logged */
    if (!l.m && l.done!=="skipped" && !l.manual){
      const e=loggedEnd(l); if (e){ l.m=Math.max(1, Math.round((e-secsOf(l.start))/60)); if (!l.end) l.end=clockOf(e); }
    }
  });
  /* v47: the home front-rack squat and the gym goblet squat became one lift, "Front-rack DB squat" */
  ["lifts","aim"].forEach(k=>{ const a="Front-rack squat (home)", b="Front-rack DB squat (home)"; if (st[k] && st[k][a]!==undefined && st[k][b]===undefined) st[k][b]=st[k][a]; });
  if (st.stage && st.stage["Front-rack squat"]!==undefined && st.stage["Front-rack DB squat"]===undefined) st.stage["Front-rack DB squat"]=st.stage["Front-rack squat"];
  /* v44 kept an easy gym day as a bare date; it's now one of several choices for the day */
  if (st.gymEasy){ st.gymCardio={d:st.gymEasy, mode:"easy"}; delete st.gymEasy; }
  /* v76: there is one look now, so the saved choice of layout, colors and type goes */
  ["skin","layout","face"].forEach(k=>{ if (k in st){ delete st[k]; dirty=true; } });
  if (fixDec9()) dirty=true;
  if (fixDec17()) dirty=true;
  if (fixDec25()) dirty=true;
  if (fixDec25Open()) dirty=true;
  if (dirty) save();
}
/* v64, once: the Dec 9 4×4 free ride. The session that rode it was left open (the phone closed the app) and
   Start, tapped at 6:39, opened a new one, which kept only the stretches. Put the ride, from the Peloton's
   screen, into the session that was kept, and drop the empty shell of the first one if it's there. */
function fixDec9(){
  const ID="s_20261209_1839", e=st.log.find(l=>l.id===ID);
  if (!e || st.cardio.some(r=>r.session_id===ID && r.segment==="4×4 free ride")) return false;
  const rows = id => st.sets.some(r=>r.session_id===id) || st.cardio.some(r=>r.session_id===id);
  st.log = st.log.filter(l=>!(l.id!==ID && l.d==="2026-12-09" && l.done==="partial" && l.start>="17:55" && l.start<="18:05" && !rows(l.id) && !l.whoop));
  Object.assign(e, {start:"18:00", end:"18:47", m:47, done:"full", partial:false, live:false, r:"green", rpe: e.rpe==="" || e.rpe==null ? 8 : e.rpe,
    notes: [e.notes, "Ride put in by hand Dec 10 from the Peloton: avg 202 W (best 461), 78 rpm, resistance 52% (best 84%), 20.6 mph, HR 138 avg, 175 best. Hard rounds began 6:10:39, 6:17:39, 6:24:39 and 6:31:39 PM. The 5-minute cool-down ride was skipped."].filter(Boolean).join(" ")});
  st.cardio.push({session_id:ID, start_time:"18:00:39", modality:"peloton", segment:"4×4 free ride", seconds:2331, duration_min:38.9, intervals:"4x240s/180s",
    target_zone:"Z4", target_seconds:2580, metric:202, metric_unit:"avg W", level:52, effort:8, swapped_from:"", part:"", round:"", split_s:""});
  st.log.sort((a,b)=>{ const x=a.d+(a.start||""), y=b.d+(b.start||""); return x<y?-1:x>y?1:0; });
  return true;
}
/* v70, once: the Dec 17 gym session's overhead press. Landmine press was swapped to the barbell Overhead press,
   but the sets were two dumbbells, per hand: 30, 35, 35 lb for 6, 8, 6 reps, 2, 0, 0 in reserve. They were
   logged as a bar at 60, 70, 70. Now they're the Dumbbell overhead press, and the bar's weight that this
   session alone set goes with them. */
function fixDec17(){
  const ID="s_20261217_1259", FIX=[[30,6,2],[35,8,0],[35,6,0]];
  const rows=st.sets.filter(r=>r.session_id===ID && r.exercise==="Overhead press" && r.load_type==="barbell")
    .sort((a,b)=>(a.set_no||0)-(b.set_no||0));
  if (!rows.length) return false;
  rows.forEach((r,k)=>{ const f=FIX[Math.min(k, FIX.length-1)];
    Object.assign(r, {exercise:"Dumbbell overhead press", load:f[0], load_type:"per_hand", reps_or_seconds:f[1], RIR:f[2]}); });
  if (!st.sets.some(r=>r.exercise==="Overhead press")){ delete st.lifts["Overhead press"]; delete st.aim["Overhead press"]; }
  if (!st.lifts["Dumbbell overhead press"]) st.lifts["Dumbbell overhead press"]=35;
  return true;
}

/* v91: the run-throughs on Dec 25, trying out the new sounds. Only sessions started that day before 4:50 PM that ran
   under 10 minutes, and none that WHOOP saw or that you added yourself. */
const mine = l => l.manual || l.wId;
function fixDec25(){
  return setAside(st.log.filter(l=>l.d==="2026-12-25" && l.start && l.start<"16:50" && (l.m||0)<10 && !l.live && !mine(l) && l.done!=="skipped"));
}
/* v93: two more of them, left open, so they were logged as yoga of 118 and 103 minutes */
function fixDec25Open(){
  return setAside(st.log.filter(l=>l.d==="2026-12-25" && ["13:04","15:03"].includes(l.start) && l.m>90 && !l.live && !mine(l)));
}
/* take sessions out of the log, with their sets and cardio. They go to a key of their own, not away for good, and if
   that can't be saved they stay. */
function setAside(gone){
  if (!gone.length) return false;
  const ids=new Set(gone.map(l=>l.id)), theirs=r=>ids.has(r.session_id), AT=KEY+"-removed";
  try{
    const old=JSON.parse(localStorage.getItem(AT)||"null")||{log:[], sets:[], cardio:[]};
    localStorage.setItem(AT, JSON.stringify({log:[...old.log, ...gone], sets:[...old.sets, ...st.sets.filter(theirs)], cardio:[...old.cardio, ...st.cardio.filter(theirs)]}));
  }catch(e){ return false; }
  st.log=st.log.filter(l=>!ids.has(l.id)); st.sets=st.sets.filter(r=>!theirs(r)); st.cardio=st.cardio.filter(r=>!theirs(r));
  return true;
}

/* the session in progress, kept separately so it survives iOS killing the app */
export const live = {
  write(o){ try{ localStorage.setItem(LIVE, JSON.stringify(o)); }catch(e){ emit("store:failed", e && e.name || "error"); } },
  clear(){ try{ localStorage.removeItem(LIVE); }catch(e){} },
  read(){ try{ const r=JSON.parse(localStorage.getItem(LIVE)||"null"); return r && Date.now()-r.at < LIVE_MAX_AGE && st.log.some(l=>l.id===r.sid) ? r : null; }catch(e){ return null; } }
};
