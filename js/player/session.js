/* The session as it runs: start, the clock, moving from step to step, logging what was done,
   surviving the phone freezing the app, and finishing. */
import { $ } from "../util/dom.js";
import { emit } from "../util/bus.js";
import { show, showing } from "../util/screens.js";
import { today, hhmm } from "../util/time.js";
import { st, save, live, settleLive, KEY } from "../store.js";
import { total, progressOf, isLead, countAt, halfAt, COUNT_IN } from "../engine/steps.js";
import { whoopFor } from "../engine/whoop.js";
import { applyEdit } from "../engine/plan-edit.js";
import { finisherPick } from "../progress/swaps.js";
import { sessionFor, abDay, abNext } from "../progress/today.js";
import { learnLap } from "../progress/laps.js";
import { newEntry, closeEntry, entryById, sortLog, touch, discard } from "../log/entries.js";
import { setRow, cardioRow } from "../log/rows.js";
import { P } from "./state.js";
import { CUE, breathCue, priming, say, hush, stopCount } from "./audio.js";
import { setPose, snapPose, drawFigure } from "./figure.js";
import { showStep, paintPose, clearRings, announce, renderSound } from "./view.js";
import { breathIn, byBreath } from "./breath.js";
import { due } from "./decisions.js";
import { isRunStep, paintRun, REPAINT_MS, earlyTap, armed } from "./runView.js";
import { isLiftStep, paintLift } from "./liftView.js";

function subAt(step,t){ let c=0; for(let j=0;j<step.seq.length;j++){ c+=step.seq[j].t; if (t<c) return j; } return step.seq.length-1; }
/* a bit more rest */
export function moreRest(secs){ if (!upToDate() || !P.steps[P.i].isRest) return; edit({op:"longer", at:P.i, secs, from:Math.round(P.t*10)/10}); }
export const retotal = () => { P.total = total(P.steps); P.lastSec=-1; };
/* a change to the session as it runs (ride or jog, another climb, end the loop): made, and kept with the
   live record so it's made again if the phone kills the app (resume) */
export function edit(e){ P.steps=applyEdit(P.steps, e); P.edits.push(e); retotal(); P.savedAt=0; }

/* ---------- logging ---------- */
/* steps that aren't lifted sets get logged when you move past them */
const cardio = s => !!(s.mach || s.mod || s.lap);
/* a lead-in ("Get set", "Switch sides") isn't the exercise */
const leadOf = s => isLead(s.seq[0]) && !(s.lap || s.mach) ? s.seq[0].t : 0;
/* how much of the step was done: a leg, a ride or an open hold counts on, anything else stops at its planned length */
const actualOf = s => (s.lap || s.mach) ? P.t : s.open ? P.t-leadOf(s) : Math.min(P.t, s.dur)-leadOf(s);
export function logLeaving(target){
  const s=P.steps[P.i];
  if (!P.sid || !s || s.logged || s.isRest || s.unit || s.ask || target<=P.i) return;
  /* a hold or a move the clock ran past while the phone was away wasn't seen through: nothing to log.
     It saved the plan as done (the Dec 6 finisher). Legs and rides keep counting with the phone in a pocket. */
  if (P.catching && !cardio(s)) return;
  const lead=leadOf(s), actual=actualOf(s); if (actual<3) return;
  s.logged=true; s.actual=actual;
  if (s.mach || s.mod){
    P.lastCardio = cardioRow(P, s, actual);
    st.cardio.push(P.lastCardio);
    learnLap(s, actual);
  } else {
    const work=s.dur-lead, full = actual >= work*0.8;
    st.sets.push(setRow(P, s, s.reps ? {amount: full ? s.reps : Math.round(s.reps*actual/work), measure:"reps"} : {amount: Math.round(actual), measure:"seconds"}));
  }
  touch(P.sid); save();
}

/* ---------- moving through the steps ---------- */
/* a 3-2-1 before each exercise. Lifts already have it built into "Get set";
   rests don't need one, and back-to-back rounds of the same flow keep moving. */
const GAP = COUNT_IN;
function needsGap(i){
  const s=P.steps[i], prev=P.steps[i-1];
  if (!s || s.isRest || s.noGap || isLead(s.seq[0])) return false;
  if (prev && prev.name===s.name && s.block==="flow") return false;
  return true;
}
/* Announces step:started once the step is under way (not when it stops to ask first). */
export function go(i){ logLeaving(i); if (i>=P.steps.length){ finish(); return; } P.i=Math.max(0,i); P.t=0; P.walk=0; P.lastCue=null; P.tip=null; P.armed=null;
  /* the optional part (the cool-down) starts here: the work is done. Log the session as complete now,
     so closing the app from here on can't lose it. */
  if (P.steps[P.i].optional && !P.workDone) closeWork();
  showStep();
  /* a decision before this step starts (the cool-down offer, ride or jog) */
  const d=due("start", P.steps, P.i);
  if (d){
    if (!P.catching || d.away==="ask"){ d.ask(P.i); return; }
    if (typeof d.away==="function" && d.away(P.i)===true) return go(P.i);   /* the step list changed: start again here */
  }
  P.gap = needsGap(P.i) ? GAP : 0;
  fresh(P.steps[P.i]);
  /* when a loop (the park stairs) started: "Again?" goes by how long it has run */
  if (P.steps[P.i].part==="loop" && !P.loopAt) P.loopAt = P.steps[P.i].startedAt;
  if (P.catching) return;
  $("pAway").hidden=true;
  /* a step that opens on a breath has that for its sound */
  if (!P.gap && !(P.steps[P.i].block==="strength"&&!P.steps[P.i].isRest) && !breathIn(P.steps[P.i], 0, 0)) CUE.step(); announce(); emit("step:started"); }
/* this set again from its start, with a longer count in: time to walk from the phone (filming.js). The extra seconds
   run before the step's own 0. */
export function startIn(secs){
  go(P.i); const lead=leadOf(P.steps[P.i]);
  if (lead){ P.walk=Math.max(0, secs-lead); P.t=-P.walk; } else P.gap=secs;
  P.lastSec=-1;
}
/* A step not yet logged starts over each time you enter it (Back, then on again): its start time, the split
   and the tips go with the new start. Keeping the first visit's start time stamped round 3's recovery
   7 seconds into round 3 (Dec 4). A step already logged keeps what it logged. */
function fresh(s){
  if (s.logged && s.startedAt) return;
  s.startedAt=Date.now(); s.splitAt=null; s.chimed=false; s.targetSaid=false; s.halfSaid=false;
  if (s.tips) s.tips.forEach(t=>{ t.done=false; });
}
/* the step's time is up, or you tapped Done / Next. A decision due as it ends (player/decisions.js) comes first. */
export function advance(){
  const d=due("end", P.steps, P.i);
  if (d && !P.catching) d.ask(P.i); else go(P.i+1);
}
/* the work is done and the rest is optional: close the log entry as complete and stop keeping the live copy */
function closeWork(){
  const e=entryById(P.sid); if (!e) return;
  if (P.whoop) e.whoop=P.whoop;
  closeEntry(P.sid, P.steps, P.startedAt, false);
  P.workDone=true; live.clear();
}
/* The big button. On a step with a split (stair 4×4: the top of the back stairs) the first tap records
   the time and the clock keeps going; any other tap moves on. */
/* The run view repaints four times a second, not every frame, so a tap can land before the clock has
   counted time away. Bring it up to now first. False if that left nothing to tap: a sheet opened, or
   the session ended. */
export function upToDate(){
  if (!P.lastWall || !P.run || P.sheet || Date.now()-P.lastWall<=1500) return true;
  cancelFrame(); frame(performance.now());
  return showing("player") && !P.sheet;
}
export function tap(){
  if (!upToDate()) return;
  const s=P.steps[P.i];
  if (s.split && s.splitAt==null && !P.gap && P.run && (s.lap || P.t<s.dur)){ s.splitAt=Math.round(P.t*10)/10; CUE.step(); showStep(); P.lastSec=-1; return; }
  if (earlyTap(s) && !armed()){ P.armed={i:P.i, until:Date.now()+3000}; return; }
  P.armed=null; advance();
}
export function back(){ if (!upToDate()) return; if (P.t>3) go(P.i); else go(P.i-1); }

/* ---------- time away ---------- */
/* Time passed while the phone had the app frozen (another app, or the lock screen).
   Move the session forward by exactly that much, as if it had kept running.
   Tapped legs just keep counting. A finished set stops at its sheet, since that needs you. */
function catchUp(sec){
  const from=P.steps[P.i].name, away=sec; let moved=0, unseen=0;
  P.catching=true;
  while (sec>0.01){
    const cs=P.steps[P.i];
    if (P.gap>0){ const u=Math.min(P.gap,sec); P.gap-=u; sec-=u; continue; }
    if (cs.lap){ P.t+=sec; sec=0; break; }
    /* a machine block or a class: away time counts up to its planned end. You might have kept going,
       but the app can't know, and a class doesn't run long. */
    if ((cs.mach || cs.open) && P.t+sec>=cs.dur){ P.t=Math.max(P.t, cs.dur); sec=0; break; }
    const left=cs.dur-P.t;
    if (sec<left){ P.t+=sec; sec=0; break; }
    sec-=left; P.t=cs.dur;
    const d=due("end", P.steps, P.i);
    if (d && d.away==="ask"){ P.catching=false; d.ask(P.i); break; }
    if (d && typeof d.away==="function") d.away(P.i);
    if (P.i+1>=P.steps.length){ P.catching=false; finish(); return; }
    if (!cardio(cs) && !cs.isRest && !cs.unit) unseen++;
    go(P.i+1); moved++;
  }
  P.catching=false; P.sub=-1; P.lastSec=-1;
  const m=Math.floor(away/60), sx=Math.round(away%60), to=P.steps[P.i].name;
  $("pAway").textContent = `Away ${m}:${String(sx).padStart(2,"0")}. ` + (moved ? `Moved on from ${from} to ${to}.` + (unseen ? ` What it moved past isn't logged.` : "") : `Clock kept running.`);
  $("pAway").hidden=false;
  persist();
}
/* survive iOS killing the app: keep where we are, so it can pick back up */
function persist(){
  if (!P.sid || P.workDone || !showing("player")) return;
  P.savedAt=Date.now();
  const cs=P.steps[P.i], now=Date.now();
  live.write({sid:P.sid, i:P.i, t:P.t, gap:P.gap||0, name:cs.name, run:P.run && !P.sheet,
    at:now, type:P.type, quick:P.quick||null, loc:P.loc, rec:P.rec||st.rec, startedAt:P.startedAt, edits:P.edits, loopAt:P.loopAt||0, swaps:P.swaps||null, finisher:P.finisher||null,
    /* where the step in progress would end: how long the session ran, if it's never reopened */
    ends: now + Math.max(0, cs.dur-P.t)*1000,
    /* a leg or a ride in progress logs nothing until you leave it. If this session is never picked back up,
       its row is still kept (store.js settleLive): a 43-minute ride is one step (Dec 9). */
    row: cardio(cs) && !cs.logged && actualOf(cs)>=3 ? cardioRow(P, cs, actualOf(cs)) : null});
}

/* ---------- the clock ---------- */
function frame(now){
  const wall=Date.now(), dt=P.lastWall ? (wall-P.lastWall)/1000 : 0; P.last=now; P.lastWall=wall;
  /* a gap in the clock. Out of sight (the lock screen, another app), or on a ride: it kept going, so catch up. In plain
     view, the phone stalled: carry on from where it stopped, rather than jump to where you'd have been. */
  const stalled = dt>1.5 && dt<STALL_MAX && !P.hid && P.steps[P.i] && !cardio(P.steps[P.i]); P.hid=false;
  if (stalled && P.run && !P.sheet) noteStall(dt);
  else if (dt>1.5 && P.run && !P.sheet){ catchUp(dt); if (!showing("player")) return; }
  else if (wall-(P.savedAt||0)>3000) persist();
  if (P.run && !P.sheet){
    if (dt>1.5 || priming()){ /* a gap, above; or the sounds aren't ready, which takes a moment at Start: the count waits for them */ }
    else if (P.gap>0){ P.gap-=dt; if (P.gap<=0){ P.gap=0; P.lastCue=null; CUE.go(); } }
    else { const c0=P.steps[P.i]; P.t+=dt;
      if (c0.mach && !c0.lap){ if (P.t>=c0.dur && !c0.chimed){ c0.chimed=true; CUE.finish(); say("Time. Keep going, or tap Next."); $("pSkip").textContent="Next"; } }
      /* a tapped leg with something to say when its target comes round (stair 4×4: recovery's over) */
      else if (c0.lap && c0.atTarget && !c0.targetSaid && P.t>=c0.target){ c0.targetSaid=true; CUE.finish(); say(c0.atTarget); }
      /* a hold to failure that reaches its goal keeps counting: one chime, and it waits for your tap */
      else if (c0.open && P.t>=c0.dur && !c0.chimed){ c0.chimed=true; CUE.finish(); say("That's the goal. Hold on if you can."); }
      /* halfway through a set or a hold. Long past it (time away), it stays quiet. */
      const half=halfAt(c0);
      if (half!==null && !c0.halfSaid && P.t>=half){ c0.halfSaid=true; if (P.t-half<1) CUE.half(); }
      /* a tip that pops up at its time in the step (the stair 4×4); one that's long past stays quiet */
      if (c0.tips) c0.tips.forEach(tp=>{ if (!tp.done && P.t>=tp.at){ tp.done=true; if (P.t-tp.at<3){ CUE.step(); say(tp.text); P.tip={text:tp.text, until:P.t+(tp.for||6)}; } } });
      /* time's up: on to the next step. (From v48 to v63 this hung off the tips line above, so a stair 4×4
         round, the one step with tips, sat at 0 until tapped instead of moving on at 4:00.) */
      if (!c0.lap && !c0.mach && !c0.open && P.t>=c0.dur){ advance(); if (!showing("player")) return; } }
  }
  const cs=P.steps[P.i], over=cs.mach && P.t>=cs.dur, j=subAt(cs, (cs.lap||over) ? P.t % cs.dur : P.t);
  const slow = byBreath(cs);
  if (j!==P.sub){
    const prev=P.sub; P.sub=j; const q=cs.seq[j]; setPose(q.pose, q.flip);
    $("pSub").textContent = (cs.seq.length>1 || q.label!=="Hold") && q.label!==cs.name ? q.label : "";
    if (q.b && prev!==-1 && P.run){ q.label.includes("hard") ? CUE.hard() : CUE.easy(); }
    /* every pose change in the flow gets a cue you can follow with your eyes shut. Capoeira moves are quiet
       (Dec 22): only the countdown into one and out of it. */
    if (P.run && prev!==-1 && st.breath!==false && slow && cs.seq.length>1 && !isLead(cs.seq[prev]) && !breathIn(cs, j, 0)) CUE.move();   /* the breaths themselves: below */
    /* GO: the moment the lead-in ends and rep 1 starts */
    if (P.run && prev===0 && j===1 && isLead(cs.seq[0])){
      CUE.go(); P.lastCue=null;
    }
  }
  const q=cs.seq[P.sub], runMode=isRunStep(cs), into=cs.seq.slice(0,P.sub).reduce((n,x)=>n+x.t,0);
  /* the breath: a sound as each half starts, as long as that half */
  const br = breathIn(cs, P.sub, P.t-into), half = br && !br.still && !P.gap && !priming() ? `${P.i}.${P.sub}.${br.n}` : "";
  if (br) br.id=`${P.i}.${P.sub}.${br.n}`;
  if (half!==P.breath){ P.breath=half; if (half && P.run && !P.sheet && st.breath!==false) breathCue(br); }
  if (!runMode) drawFigure(now, q.flip, cs.db, cs.plate, slow);
  /* --- race start: count down the last 3s of the lead-in, GO on the first rep --- */
  /* any lead-in counts down: a set's "Get set", and "Switch sides" before a move's second side */
  const racing = P.gap>0 || (!cs.isRest && P.sub===0 && isLead(cs.seq[0]));
  const cdRem = P.gap>0 ? P.gap : racing ? cs.seq[0].t - P.t : 0;
  const rem = racing ? countAt(cdRem) : cs.lap ? Math.floor(P.t) : cs.up ? Math.max(0, Math.floor(P.t-leadOf(cs))) : over ? Math.floor(P.t-cs.dur) : Math.max(0,Math.ceil(cs.dur-P.t));
  if (racing && P.run){
    const n = countAt(cdRem);
    if (n!==P.lastCue){
      /* the 3-2-1 is one sound, started on 3, so a late frame or a busy player can't drop a beep (two of three, Dec 30).
         A count that starts part way (picked up after a sheet or a pause) beeps one number at a time. */
      const was=P.lastCue; P.lastCue=n;
      if (n===3 && (was===null || was>3)){ CUE.count(); P.countAt=P.i; }
      else if (n<=3 && !(was!==null && P.countAt===P.i)) CUE.tick(); }
  }

  if (rem!==P.lastSec || racing!==P.lastRacing){
    P.lastSec=rem; P.lastRacing=racing;
    $("pTime").classList.toggle("cd", racing);
    $("pTime").textContent = rem>=60 ? Math.floor(rem/60)+":"+String(rem%60).padStart(2,"0") : String(rem);
    if (P.run && rem<=(cs.beepFrom||3) && rem>0 && !racing && !cs.lap && !cs.isRest && cs.block!=="strength" && !br) CUE.hold();
    if (cs.lap && !racing) $("pTime").classList.toggle("over", P.t>cs.target);
    $("pTime").classList.toggle("ot", !!over);
    if (over) $("pTime").textContent = "+" + (rem>=60 ? Math.floor(rem/60)+":"+String(rem%60).padStart(2,"0") : String(rem));
    /* the bar at the top: the whole session, or the stair loop on its own */
    const pr=progressOf(P.steps, P.i, P.t);
    $("pBar").style.width=(100*Math.min(pr.done,pr.all)/pr.all).toFixed(2)+"%";
    $("pLeft").textContent = pr.loop && pr.where==="after" ? "Loop done" : Math.max(0,Math.round((pr.all-pr.done)/60))+" min"+(pr.loop?" loop":"");
  }
  /* the ring's lap: a new one each time the step or what it's doing changes */
  const phase = racing ? "count" : cs.isRest ? "rest" : "work", lap={id:`${P.i}.${phase}.${cs.from||0}`, phase};
  if (runMode){ const pr=progressOf(P.steps, P.i, P.t); paintRun(cs, P.t, {racing, countdown:countAt(cdRem), left:pr.all-pr.done}); }
  else if (isLiftStep(cs)) paintLift(cs, P.t, {racing, countdown:countAt(cdRem), lap});
  else {
    /* a pose: a lap for the count into it, then one for the step. The thin one is the breath. */
    const ld=leadOf(cs);
    paintPose(P.gap>0 ? 1-P.gap/GAP : racing ? P.t/Math.max(.1,ld) : cs.lap ? P.t/Math.max(1,cs.target) : (P.t-ld)/Math.max(.1,cs.dur-ld),
      lap, racing ? null : br);
  }
  nextFrame(runMode);
}
/* the figure animates every frame; the run view only needs a few repaints a second. Hidden, it waits
   on the next animation frame like the figure does, so time away is still caught up in one go. */
function nextFrame(slow){ slow = slow && !document.hidden; P.raf = slow ? setTimeout(()=>frame(performance.now()), REPAINT_MS) : requestAnimationFrame(frame); P.slowFrame=slow; }
/* If the phone stops asking for frames while the app is on screen, the clock asks for its own. */
function watch(){ if (P.run && showing("player") && !document.hidden && P.lastWall && Date.now()-P.lastWall>600){ cancelFrame(); frame(performance.now()); } }
/* the last stall, for Test sound in Settings to report */
const STALL_MAX=60, STALL=KEY+"-stall";
function noteStall(secs){ try{ localStorage.setItem(STALL, JSON.stringify({d:today(), secs:Math.round(secs), step:P.steps[P.i].name, at:Math.round(P.t)})); }catch(e){ /* nothing to keep it in */ } }
export const lastStall = () => { try{ return JSON.parse(localStorage.getItem(STALL)||"null"); }catch(e){ return null; } };
function cancelFrame(){ if (P.slowFrame) clearTimeout(P.raf); else cancelAnimationFrame(P.raf); }

/* ---------- start, stop, finish ---------- */
export function setRun(r){ P.run=r; $("pPlay").textContent=r?"Pause":"Resume"; if (!r){ hush(); stopCount(); P.countAt=-1; P.lastCue=null; } }
export async function wake(on){ try{ if (on && "wakeLock" in navigator) P.lock=await navigator.wakeLock.request("screen"); else if (!on && P.lock){ await P.lock.release(); P.lock=null; } }catch(e){} }
function run(){ cancelFrame(); clearRings(); nextFrame(false); }

/* quick = {kind, mins}: a quick session, whatever today's is set to */
export function start(quick=null){
  /* a session still open from before (the phone killed the app) is kept as it stood, not left hanging */
  settleLive();
  P.quick=quick; P.type=quick ? "quick" : st.type;
  P.steps=sessionFor(st.rec, quick ? {type:"quick", quick} : null); P.whoop=whoopFor(P.type, st.loc, P.steps); P.total=total(P.steps); P.last=0; P.lastWall=0; P.hid=false; P.loc=st.loc; P.rec=st.rec; P.startedAt=Date.now(); P.cooled=false; P.workDone=false; P.edits=[]; P.swaps=st.swaps||null; P.finisher=finisherPick(); P.tip=null; P.loopAt=0; $("pAway").hidden=true;
  P.sid = newEntry({d:today(), start:hhmm(new Date()), end:"", m:0, done:"partial", live:true, t:P.type, quick, ab: !quick && abDay() ? abNext() : undefined}).id;
  show("player");
  renderSound(); snapPose(P.steps[0].seq[0].pose);
  setRun(true); go(0); wake(true);
  run();
}
/* pick a session back up after the phone killed the app. r = its saved live state. */
export function resume(r){
  /* rebuild the same session: it has to be built as it was at the start, before this entry existed */
  const e=entryById(r.sid); st.log=st.log.filter(l=>l!==e);
  const keep={type:st.type, loc:st.loc}; st.type=r.type; st.loc=r.loc;
  /* with the standing swaps and finisher it started with, even if you changed them since */
  P.swaps = "swaps" in r ? r.swaps : st.swaps||null;
  P.finisher = "finisher" in r ? r.finisher : finisherPick();
  P.steps=sessionFor(r.rec, {swaps:P.swaps, finisher:P.finisher, quick:r.quick||null});
  st.type=keep.type; st.loc=keep.loc; st.log.push(e); sortLog();
  /* the changes made while it ran, made again */
  P.edits=(r.edits||[]).slice(); P.edits.forEach(x=>{ P.steps=applyEdit(P.steps, x); }); P.tip=null; P.loopAt=r.loopAt||0;
  P.whoop=whoopFor(r.type, r.loc, P.steps);
  let i = P.steps[r.i] && P.steps[r.i].name===r.name ? r.i : P.steps.findIndex((x,k)=>k>=Math.max(0,r.i-6) && x.name===r.name);
  if (i<0) i=Math.min(r.i, P.steps.length-1);
  /* steps already done were logged when you left them; don't log them twice */
  P.steps.slice(0,i).forEach(x=>x.logged=true);
  P.total=total(P.steps); P.type=r.type; P.quick=r.quick||null; P.loc=r.loc; P.rec=r.rec; P.startedAt=r.startedAt; P.sid=r.sid; P.last=0; P.lastWall=0; P.cooled=false; P.workDone=false;
  show("player");
  renderSound(); snapPose(P.steps[i].seq[0].pose);
  P.catching=true; go(i); P.catching=false; P.t=r.t; P.gap=r.gap;
  /* the step started before the phone killed the app, not now: its logged start and the session's end depend on it */
  P.steps[i].startedAt = r.at - r.t*1000;
  setRun(true); wake(true);
  const away=(Date.now()-r.at)/1000;
  if (r.run && away>1.5) catchUp(away); else { $("pAway").textContent="Picked up where you left off."; $("pAway").hidden=false; }
  if (!r.run) setRun(false);
  run();
}
function stop(){ live.clear(); cancelFrame(); P.run=false; P.sheet=false; P.lastCue=null; P.countAt=-1; stopCount(); wake(false); hush(); emit("player:stopped"); }
export function finish(partial){
  if (P.workDone) partial=false;   /* only the optional cool-down was left */
  logLeaving(Infinity); stop();
  const e=entryById(P.sid); if (e && P.whoop) e.whoop=P.whoop;
  const entry=closeEntry(P.sid, P.steps, P.startedAt, partial), mins=entry ? entry.m : Math.max(1, Math.round((Date.now()-P.startedAt)/60000));
  P.sid=null;
  /* each lift's weight key, so the done screen can say what next time's weights are */
  const tracks={}; P.steps.forEach(s=>{ if (s.track) tracks[s.name]=s.track; });
  emit("session:finished", {entry, partial, mins, type:P.type, whoop:P.whoop, tracks});
  CUE.finish(); say("Practice done.");
}
/* "Log what was done" for a session the phone killed: rebuild it, move it on by the time away,
   and finish there. Sets that ended while you were away aren't logged, since nobody confirmed them. */
export function endInterrupted(r){
  P.ending=true; resume(r); P.ending=false;
  if (!P.sid) return;   /* the time away ran it to the end: resume already finished it */
  const cs=P.steps[P.i], workLeft = P.steps.slice(P.i+1).some(s=>!s.optional) || (!cs.optional && P.t < cs.dur);
  finish(workLeft);
}
export function leaveWithoutLogging(){
  stop();
  if (P.sid){ discard(P.sid); P.sid=null; }
  emit("session:left");
}
export const minutesIn = () => Math.max(0, Math.round((Date.now()-P.startedAt)/60000));

export function initSession(){
  document.addEventListener("visibilitychange",()=>{ if (document.hidden){ P.hid=true; persist(); } });
  setInterval(watch, 500);
  window.addEventListener("pagehide", persist);
  document.addEventListener("visibilitychange",()=>{ if (!document.hidden && showing("player") && P.run){ wake(true); upToDate(); } });
}
