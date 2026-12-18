/* WHOOP numbers for your sessions: strain, heart rate and minutes in each heart rate zone, from WHOOP's API
   through the sync server (data/whoop.js, worker/). The server holds the WHOOP sign-in; this device has a
   key of its own, kept apart from your saved data so it never ends up in a backup or an export.
   Fills what you haven't typed yourself; what you typed stays. */
import { st, save, changed } from "../store.js";
import { daysAgo, dkey, today } from "../util/time.js";
import { WHOOP_SYNC, WHOOP_MATCH, WHOOP_DAYS, IMPORT_MIN, whoopKind } from "../data/whoop.js";
import { setEffort } from "../progress/effort.js";
import { whoopToday } from "../progress/recovery.js";

const DEV = "the-series-whoop";
const THROTTLE = 10*60*1000;

/* this device: its key, and what it last heard from the server */
function device(){
  let d=null; try{ d=JSON.parse(localStorage.getItem(DEV)||"null"); }catch(e){ /* none yet */ }
  if (!d || !d.key){
    const a=new Uint8Array(32); crypto.getRandomValues(a);
    d={key: btoa(String.fromCharCode(...a)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,""), connected:false, at:0};
    keep(d);
  }
  return d;
}
const keep = d => { try{ localStorage.setItem(DEV, JSON.stringify(d)); }catch(e){ /* private mode: nothing to keep */ } };
const note = (patch) => { const d={...device(), ...patch}; keep(d); return d; };

export const whoopOn = () => !!WHOOP_SYNC;
export const whoopState = () => device();
export const connectUrl = () => `${WHOOP_SYNC}/connect?key=${encodeURIComponent(device().key)}`;
/* One request to the server at a time from this device: each WHOOP refresh replaces the refresh token, so two
   at once (say the done screen's sync and the app coming back to the front) could spend the same one. */
let queue=Promise.resolve();
function call(path){
  const go = async () => {
    const r = await fetch(WHOOP_SYNC+path, {headers:{Authorization:`Bearer ${device().key}`}, cache:"no-store"});
    let body={}; try{ body=await r.json(); }catch(e){ /* not JSON */ }
    return {status:r.status, body};
  };
  const p=queue.then(go, go); queue=p.catch(()=>{}); return p;
}
/* is this device connected? */
export async function checkWhoop(){
  if (!whoopOn()) return device();
  try{
    const r=await call("/status"), b=r.body, prev=device();
    /* recovery: true or false by what your WHOOP sign-in allowed. null = not known yet (a sign-in from before
       recovery was asked for), so the first look finds out; a no from that look stands until you connect again.
       A server from before recovery doesn't say at all: then the app doesn't ask it. */
    const recovery = !("recovery" in b) ? undefined : b.recovery!=null ? b.recovery : (prev.recovery===false ? false : null);
    return note({connected: !!(b.device && b.connected), recovery, msg:""});
  }
  catch(e){ return note({msg:"Couldn't reach the WHOOP sync. Are you online?"}); }
}

/* ---------- which WHOOP workout is which session ---------- */
/* a session's start and end, in ms, from its date and local clock times */
const clock = t => t.split(":").length===2 ? `${t}:00` : t;   /* HH:MM or HH:MM:SS */
export function span(e){
  if (!e.start) return null;
  const a=new Date(`${e.d}T${clock(e.start)}`).getTime();
  if (isNaN(a)) return null;
  let b = e.end ? new Date(`${e.d}T${clock(e.end)}`).getTime() : NaN;
  if (isNaN(b)) b=a+(e.m||30)*60000;
  if (b<=a) b+=864e5;   /* past midnight */
  return {a, b};
}
/* the WHOOP workout overlapping this session the most, if it overlaps enough */
export function matchWorkout(e, ws){
  const s=span(e); if (!s) return null;
  let best=null, bestO=0;
  ws.forEach(w=>{
    const wa=Date.parse(w.start), wb=Date.parse(w.end), o=Math.min(s.b,wb)-Math.max(s.a,wa);
    if (o>0 && o>=WHOOP_MATCH.minShare*Math.min(s.b-s.a, wb-wa) && o>bestO){ best=w; bestO=o; }
  });
  return best;
}
const mins = ms => Math.round(ms/6000)/10;
/* WHOOP's numbers onto a session: the ones you left blank, the zones, and which workout it was */
export function applyWorkout(e, w){
  const z=w.zones.map(mins), blank = k => e[k]===undefined || e[k]==="";
  const r1 = x => x!=null ? Math.round(x*10)/10 : null;
  const v={strain: r1(w.strain), hrAvg: w.avg, hrMax: w.max, z45: r1(z[4]+z[5])};
  Object.entries(v).forEach(([k,x])=>{ if (blank(k) && x!=null) setEffort(e, k, x); });
  Object.assign(e, {zones:z, wId:w.id, wSport:w.sport});
}

/* ---------- recovery ---------- */
/* Today's recovery from WHOOP, and the last few days' while we're at it, into st.recovery {d, score, rhr, hrv}.
   WHOOP scores it once you've woken and it has processed the night, so the morning's first look may come
   back empty: it looks again on the next open, at most every 10 minutes, until today's is in.
   Resolves to {got, rescope, error}. */
export async function syncRecovery({force=false}={}){
  if (!whoopOn()) return {};
  const d=device(); if (!d.connected || d.recovery===undefined || d.recovery===false) return {rescope: d.recovery===false};
  /* the first look goes back to your first logged session, so the ones you'd already done get theirs too */
  const back = !d.recBack && st.log.length ? st.log.reduce((m,l)=>l.d<m ? l.d : m, today()) : null;
  if ((whoopToday() && !back) || (!force && Date.now()-(d.recAt||0)<THROTTLE)) return {};
  let r;
  try{ r=await call(back ? `/recovery?start=${new Date(`${back}T00:00:00`).toISOString()}` : "/recovery"); }catch(e){ return {error:true}; }
  note({recAt:Date.now()});
  if (r.status===409){ if (r.body.rescope){ note({recovery:false}); changed(); return {rescope:true}; } note({connected:false, msg:"WHOOP needs you to connect again."}); return {error:true}; }
  if (r.status!==200) return {error:true};
  note({recovery:true, ...(back ? {recBack:true} : {})});
  const by=new Map((st.recovery||[]).map(x=>[x.d, x]));
  (r.body.recoveries||[]).filter(x=>x.state==="SCORED" && x.score!=null).reverse()
    .forEach(x=>by.set(dkey(new Date(x.created)), {d:dkey(new Date(x.created)), score:x.score, rhr:x.rhr, hrv:x.hrv}));
  st.recovery=[...by.values()].sort((a,b)=>a.d<b.d ? -1 : 1).slice(-400);
  save(); changed();
  return {got: !!whoopToday()};
}

/* Look up recent sessions that have no WHOOP numbers yet. ids = just these sessions (the done screen).
   force = don't wait out the 10 minutes since the last look. Resolves to
   {filled, pending, missing, reconnect, error}: sessions filled, ones WHOOP hasn't scored yet, ones with
   no WHOOP workout at all. */
export async function syncWhoop({ids, force=false}={}){
  const out={filled:0, pending:0, missing:0};
  if (!whoopOn()) return out;
  const d=device(); if (!d.connected) return {...out, reconnect:true};
  const from=daysAgo(WHOOP_DAYS);
  const todo=st.log.filter(l=>(ids ? ids.includes(l.id) : l.d>=from) && !l.wId && !l.live && l.done!=="skipped" && span(l));
  if (!todo.length || (!force && Date.now()-d.at<THROTTLE)) return out;
  const spans=todo.map(span), start=new Date(Math.min(...spans.map(s=>s.a))-2*3600e3), end=new Date(Math.min(Date.now(), Math.max(...spans.map(s=>s.b))+2*3600e3));
  let r;
  try{ r=await call(`/workouts?start=${start.toISOString()}&end=${end.toISOString()}`); }
  catch(e){ note({msg:"Couldn't reach the WHOOP sync. Are you online?"}); return {...out, error:true}; }
  if (r.status===409 || r.status===401){ note({connected:false, msg:"WHOOP needs you to connect again."}); return {...out, reconnect:true}; }
  if (r.status!==200){ note({msg:`WHOOP sync failed (${r.body.error||r.status}).`}); return {...out, error:true}; }
  note({at:Date.now(), msg:""});
  const ws=r.body.workouts||[], scored=ws.filter(w=>w.state==="SCORED" && w.zones);
  todo.forEach(l=>{
    const w=matchWorkout(l, scored);
    if (w){ applyWorkout(l, w); out.filled++; }
    else if (matchWorkout(l, ws)) out.pending++;
    else out.missing++;
  });
  if (out.filled){ save(); changed(); }
  return out;
}

/* ---------- WHOOP workouts with no session ----------
   A ride, run or class WHOOP recorded that the app never timed. The last WHOOP_DAYS of scored workouts, at
   least IMPORT_MIN long, that no session already has (by its WHOOP id, or by overlapping it as a session's own
   would) and that you haven't passed on (st.wSkip, ids; absent in older data means none). Resolves to
   {list, reconnect, error}; ui/whoopImport.js adds the one you pick. */
export async function unloggedWorkouts(){
  if (!whoopOn() || !device().connected) return {list:[]};
  let r;
  try{ r=await call(`/workouts?start=${new Date(`${daysAgo(WHOOP_DAYS)}T00:00:00`).toISOString()}`); }
  catch(e){ return {list:[], error:true}; }
  if (r.status===409 || r.status===401){ note({connected:false, msg:"WHOOP needs you to connect again."}); return {list:[], reconnect:true}; }
  if (r.status!==200) return {list:[], error:true};
  const skip=new Set(st.wSkip||[]), have=new Set(st.log.map(l=>l.wId).filter(Boolean));
  const list=(r.body.workouts||[]).filter(w=>w.state==="SCORED" && w.zones && !skip.has(w.id) && !have.has(w.id) && !(whoopKind(w.sport)||{}).skip
    && Date.parse(w.end)-Date.parse(w.start) >= IMPORT_MIN*60000
    && !st.log.some(l=>l.done!=="skipped" && matchWorkout(l, [w])));
  return {list: list.sort((a,b)=>a.start<b.start ? 1 : -1)};
}
