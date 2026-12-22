/* Progress: hard minutes by week, the body check-in, your lifts, stair and hold times, each as a small
   chart (progress/trends.js). Everything by default; 8 weeks or 6 months to look closer. */
import { $, seg } from "../util/dom.js";
import { today, daysAgo } from "../util/time.js";
import { fmtSecs } from "../util/format.js";
import { st, commit } from "../store.js";
import { GATES } from "../data/catalog.js";
import { HARD_GOAL } from "../progress/effort.js";
import { hardByWeek, liftsRanked, liftSeries, holdSeries, stairSeries, bodySeries, recoverySeries, checkIn, lastCheckIn } from "../progress/trends.js";

const RANGES=[{id:"8", name:"8 wk"}, {id:"26", name:"6 mo"}, {id:"all", name:"All"}];
let range="all";   /* Dec 17: from the start, so progress shows */
const from = () => range==="8" ? daysAgo(55) : range==="26" ? daysAgo(181) : "0000";

/* a line through the points, the last one dotted; a single point is just the dot */
function spark(pts){
  const v=pts.map(p=>p.v), lo=Math.min(...v), hi=Math.max(...v), n=pts.length;
  const xy=pts.map((p,i)=>[n>1 ? 4+i*112/(n-1) : 116, hi>lo ? 30-(p.v-lo)/(hi-lo)*26 : 17]);
  const line = n>1 ? `<polyline points="${xy.map(p=>p.map(x=>x.toFixed(1)).join(",")).join(" ")}" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>` : "";
  return `<svg aria-hidden="true" width="120" height="34" viewBox="0 0 120 34" fill="none">${line}<circle cx="${xy[n-1][0].toFixed(1)}" cy="${xy[n-1][1].toFixed(1)}" r="3.5" fill="currentColor"/></svg>`;
}
/* one row: name, chart, the latest value and how far it has moved. better: "up" or "down" is the good way. */
function row(name, pts, fmt, better){
  if (!pts.length) return `<div class="prow none"><span>${name}</span><span class="pnone">Nothing logged yet</span></div>`;
  const a=pts[0].v, b=pts.at(-1).v, d=Math.round((b-a)*10)/10, good = d!==0 && (d>0)===(better==="up");
  const delta = pts.length<2 || d===0 ? (pts.length<2 ? "first entry" : "no change") : `${d>0?"+":"−"}${fmt(Math.abs(d), true)}`;
  return `<div class="prow"><span>${name}</span>${spark(pts)}<span class="pval">${fmt(b)}<small class="${good?"good":""}">${delta}</small></span></div>`;
}
/* a lift: the best set lately, and how much stronger since the first point, from estimated strength */
function liftRow(name, pts){
  if (!pts.length) return `<div class="prow none"><span>${name}</span><span class="pnone">Nothing in this range</span></div>`;
  const a=pts[0].v, z=pts.at(-1), pct=Math.round((z.v-a)/a*100);
  const delta = pts.length<2 ? "first" : pct===0 ? "same" : `${pct>0?"+":"−"}${Math.abs(pct)}%`;
  return `<div class="prow"><span>${name}</span>${spark(pts)}<span class="pval">${z.w} lb<small>${z.r ? `× ${z.r} · ` : ""}<em class="${pct>0 && pts.length>1?"good":""}">${delta}</em></small></span></div>`;
}
const lb = (v) => `${v} lb`, inch = (v, d) => d ? `${v}` : `${v} in`, secs = (v, d) => d ? `${v} s` : fmtSecs(v);

function renderHard(){
  const w=hardByWeek(8), top=Math.max(HARD_GOAL*1.2, ...w);
  $("prHard").innerHTML=`<div class="pbars" role="img" aria-label="Minutes in zone 4 to 5, last 8 weeks: ${w.join(", ")}. Goal ${HARD_GOAL}.">
    <i class="goal" style="bottom:${(HARD_GOAL/top*100).toFixed(1)}%"></i>${w.map((v,i)=>`<span class="${v>=HARD_GOAL?"met":i===7?"now":""}" style="height:${Math.max(3, v/top*100).toFixed(1)}%"><b>${v||""}</b></span>`).join("")}</div>
    <p class="paxis"><span>8 weeks ago</span><span>this week</span></p>`;
}
/* under the hard minutes, on the same weeks: how the body is taking them */
function renderRecovery(){
  const h=recoverySeries("hrv", from()), r=recoverySeries("rhr", from());
  $("prRec").innerHTML = h.length || r.length
    ? row("HRV", h, (v, d)=>d ? `${v}` : `${v} ms`, "up")+row("Resting heart rate", r, (v, d)=>d ? `${v}` : `${v} bpm`, "down")
    : `<p class="pnone">Needs 3 mornings of WHOOP recovery in a week. Connect WHOOP in Settings to fill this in.</p>`;
}
function renderBody(){
  $("prBody").innerHTML=row("Waist", bodySeries("waist", from()), inch, "down")+row("Weight", bodySeries("weight", from()), lb, "down");
  /* whole days between the check-in's date and today's, by the calendar */
  const last=lastCheckIn(), ago = last ? Math.round((new Date(today())-new Date(last.d))/864e5) : 0;
  $("ciNote").textContent = !last ? "Once a week, same time of day: waist at the belly button, and weight."
    : ago>=7 ? `Last check-in ${ago} days ago. Time for another.` : `Last check-in ${ago===0 ? "today" : ago===1 ? "yesterday" : ago+" days ago"}.`;
}
/* which lifts to chart: the ones you pinned, else the four you've done most, ever (not just in the range) */
function shownLifts(ranked){ const pins=(st.chartLifts||[]).filter(n=>ranked.includes(n)); return pins.length ? pins : ranked.slice(0,4); }
function renderLifts(){
  const ranked=liftsRanked(), shown=shownLifts(ranked);
  $("prLifts").innerHTML = shown.length ? shown.map(n=>liftRow(n, liftSeries(n, from()))).join("") : `<p class="pnone">Log a weight on a lift and it shows up here.</p>`;
  const pick=$("prLiftPick"); pick.innerHTML="";
  ranked.slice(0,10).forEach(n=>{ const b=document.createElement("button"); b.type="button"; b.textContent=n; b.setAttribute("aria-pressed", String(shown.includes(n)));
    b.onclick=()=>{ const next = shown.includes(n) ? shown.filter(x=>x!==n) : [...shown, n]; st.chartLifts=next; commit(); }; pick.appendChild(b); });
}
function renderOther(){
  $("prOther").innerHTML=row("Back stairs", stairSeries("Back stairs", from()), secs, "down")+row("Dead hang", holdSeries("Dead hang", from()), secs, "up")+row("Crow", holdSeries("Crow", from()), secs, "up");
}
function renderGateBar(){
  const g=GATES[st.phase], gs=st.gates[st.phase]||[], n=g.filter((_,i)=>gs[i]).length;
  $("gateBar").innerHTML=g.map((_,i)=>`<i class="${i<n?"on":""}"></i>`).join("");
  $("gateBar").style.gridTemplateColumns=`repeat(${g.length},minmax(0,1fr))`;
  $("gateBar").setAttribute("aria-label", `${n} of ${g.length} gates passed`);
}
export function renderProgress(){
  seg($("prRange"), RANGES, range, id=>{ range=id; renderProgress(); });
  renderHard(); renderRecovery(); renderBody(); renderLifts(); renderOther(); renderGateBar();
}
export function initProgress(){
  $("ciDate").value=today(); $("ciDate").max=today();
  $("ciSave").onclick=()=>{
    if (!checkIn({waist:parseFloat($("ciWaist").value), weight:parseFloat($("ciWeight").value), d:$("ciDate").value})){ $("ciWaist").focus(); return; }
    $("ciWaist").value=""; $("ciWeight").value=""; $("ciDate").value=today(); commit();
  };
}
