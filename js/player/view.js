/* What the player shows for the step you're on. Reads the session; never moves it. */
import { $, fitLine } from "../util/dom.js";
import { st } from "../store.js";
import { fmtSecs } from "../util/format.js";
import { BLOCKS } from "../data/catalog.js";
import { GUIDE, cuesFor } from "../data/guide.js";
import { curW, isEst } from "../progress/weights.js";
import { stageOf, setStage } from "../progress/stages.js";
import { P } from "./state.js";
import { say } from "./audio.js";
import { isRunStep, showRun } from "./runView.js";
import { dressFigure } from "./figure.js";
import { setRing, clearRing } from "./ring.js";
import { isLiftStep, showLift, placeFigure } from "./liftView.js";

const SOUND_LABELS=["Voice","Beeps","Silent"];
export function renderSound(){ $("pSound").textContent=SOUND_LABELS[st.sound]; }

/* every frame on a pose: the ring */
export function paintPose(frac, lap, breath){ setRing($("pRing"), frac, lap, breath); }
export const clearRings = () => ["pRing","lvRing"].forEach(id=>clearRing($(id)));
export function announce(){
  const s=P.steps[P.i], extra=s.chips.filter(c=>/side|reps|Round|rounds/.test(c)).join(", ");
  const w=curW(s);
  say(s.say || `${s.name}${extra?". "+extra:""}${w?`. ${w} pounds`:""}`);
}
export function showStep(){
  const s=P.steps[P.i], b=BLOCKS[s.block];
  /* cardio steps get the run view; everything else the figure */
  const r=s.climb && (st.stairs||{})[s.name], record = r ? `Last ${fmtSecs(r.last)} · Best ${fmtSecs(r.best)}` : "";
  const run=isRunStep(s); $("player").classList.toggle("run", run); if (run) showRun(s, record);
  /* sets and the rests between rounds get the lift view, which takes the figure with it */
  const lift=!run && isLiftStep(s); $("player").classList.toggle("lift", lift); placeFigure(lift);
  if (!lift) $("player").classList.remove("lvrest");
  dressFigure(s);
  $("pBlock").innerHTML=`<i style="background:${b.color}"></i>${[b.name, ...s.chips.filter(c=>!/side/i.test(c))].join(" · ")}`;
  $("pName").textContent=s.name; $("pSub").hidden = s.seq.every(q=>q.label==="Hold" || q.label==="Switch sides" || q.label===s.name);
  tellCue(s); renderGuide(s);
  const ch=$("pChips"); ch.innerHTML="";
  $("pSide").textContent=s.chips.find(c=>/side/i.test(c))||"";
  const w=curW(s);
  if (s.plannedW===undefined){ const sib=P.steps.filter(x=>x.unit && x.unit===s.unit); (sib.length?sib:[s]).forEach(x=>{ if (x.plannedW===undefined) x.plannedW = w||""; }); }
  $("pTrackU").textContent = s.db==="AB" ? "lb each" : "lb";
  if (w){ const e=document.createElement("span"); e.className="chip w"; e.textContent = (s.track && st.aim[s.track] ? "Aim " : isEst(s) ? "Start ~" : "") + w + (s.db==="AB" ? " lb each" : " lb"); ch.appendChild(e); }
  $("pSwap").hidden = !(s.unit || s.mach || s.part==="finisher");
  P.skipLab = s.split && s.splitAt==null ? s.split : s.lap ? s.doneLabel : s.endLabel ? s.endLabel : s.tapEnd ? "I'm done" : s.unit ? "Set done" : s.mach ? "Next" : lift ? "Go now" : "Skip";
  $("pSkip").textContent = P.skipShown = P.skipLab; $("pSkip").classList.remove("early","armed");
  /* a rest has more time to give in the sound button's place */
  $("pMore").hidden=!s.isRest; $("pSound").hidden=!!s.isRest;
  $("pPlus").hidden = !s.ivl || !s.work;
  if (record){ const e=document.createElement("span"); e.className="chip w"; e.textContent=record; ch.appendChild(e); }
  const tr=$("pTrack"); tr.hidden=!s.track;
  if (s.track){ $("pTrackIn").value = curW(s) || ""; $("pTrackIn").placeholder="—"; }
  const n=P.steps[P.i+1];
  $("pNextWrap").style.visibility = n?"visible":"hidden";
  if (!run && !lift) fitLine($("pName"));   /* once the buttons beside it are settled */
  if (n){ const sd=n.chips.find(c=>/side/.test(c)); $("pNext").textContent = n.name + (sd?`, ${sd.toLowerCase()}`:""); }
  /* after the weight's known (plannedW above) */
  if (lift) showLift(s);
  P.sub=-1; P.lastSec=-1;
}
/* the form cue on a pose: the short one, big, if the move has them (the second side gets the second), else how to do it */
function tellCue(s){
  const cs=cuesFor(s), prev=P.steps[P.i-1], again = prev && prev.name===s.name ? 1 : 0;
  $("pCue").textContent = cs ? cs[again % cs.length].c : s.cue; $("pCue").classList.toggle("big", !!cs || s.cue.length<=45); $("pCue").classList.toggle("tight", !cs && s.cue.length>70);
}
/* stages: pick 1-3 on the player */
function renderGuide(s){
  const g=GUIDE[s.name]; if (!g) return;
  const box=document.createElement("div"); box.className="pguide";
  if (g.s){
    const cur=stageOf(s.name), row=document.createElement("div"); row.className="stg";
    row.innerHTML="<b>Stage</b>";
    [1,2,3].forEach(n=>{ const b=document.createElement("button"); b.type="button"; b.textContent=n;
      b.setAttribute("aria-pressed",String(n===cur)); b.setAttribute("aria-label",`Stage ${n}: ${g.s[n-1]}`);
      /* what the stage is takes the cue's place once you tap it */
      b.onclick=()=>{ setStage(s.name, n); $("pCue").textContent=g.s[n-1]; renderGuide(s); };
      row.appendChild(b); });
    box.append(row);
  }
  $("pCue").appendChild(box);
}
