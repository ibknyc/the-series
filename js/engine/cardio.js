/* Cardio steps: easy and steady blocks, intervals, tapped laps, Peloton classes. */
import { T, step, repeat } from "./steps.js";
import { fmtSecs } from "../util/format.js";
import { CARDIO, MNAME, IVL, PCLASS, PZ_PCT } from "../data/cardio.js";

export function cardioSeq(m, secs, tempoMul, label, beepFirst){
  const C=CARDIO[m]||CARDIO.rower, tempo=C.tempo*tempoMul;
  const s=[]; let t=0, i=0;
  while (t < secs-0.01){ const d=Math.min(tempo/2, secs-t); s.push(T(i%2?C.b:C.a, d, label, false, beepFirst && i===0)); t+=d; i++; }
  return s;
}
/* A quick circuit: a minute a move, part work and part breath, by the day's color. Nothing jumps, so it's
   quiet underfoot. mins = how many minutes, so how many moves. */
export function quickCircuit(mins, {R, G}){
  const work = R ? 30 : G ? 45 : 40;
  const go = (name, a, b, tempo, cue, alt) => { const n=Math.round(work/tempo), t=work/n/2;
    return step(name, "cardio", cue, repeat(n, i=>[T(a, t, "Down", alt && i%2===1), T(b, t, "Up", alt && i%2===1)]), {chips:[fmtSecs(work)]}); };
  const moves=[
    () => go("Air squats", "squat", "mountain", 2.2, "Quick but controlled. Heels down."),
    () => go("Push-ups", "chaturanga", "plank", 2.8, "Body in one line. Knees down once form breaks."),
    () => go("Reverse lunge, knee drive", "splitsquat", "kneeUp", 2.8, "Step back, then drive that knee up as you stand. Switch legs each rep.", true),
    () => go("Mountain climbers", "chaturanga", "plank", 1.4, "Plank, knees in one at a time. Light feet, hips level."),
    () => go("Lateral lunge", "latB", "mountain", 2.8, "Feet wide and planted. Sit back to one side, then the other, each rep.", true)
  ];
  const out=[];
  for (let i=0;i<mins;i++){ out.push(moves[i%moves.length]());
    if (i<mins-1) out.push(Object.assign(step("Breathe","cardio","Stand tall. In through the nose.",[T("mountain",60-work,"Breathe")],{chips:[fmtSecs(60-work)]}), {noGap:true})); }
  return out;
}
export function machineEasy(m, secs, name, cue){ const s=step(name,"cardio",cue,cardioSeq(m,secs,1,"Easy pace"),{chips:[MNAME(m), fmtSecs(secs)]}); s.mach=m; s.zone="Z1"; return s; }
export function steady(m, secs, name, cue){ const s=step(name,"cardio",cue,cardioSeq(m,secs,.85,"Steady"),{chips:[MNAME(m), fmtSecs(secs)]}); s.mach=m; s.zone="Z2"; return s; }
export function intervals(m, rounds, work=30, easy=30){
  const seq=[];
  for(let i=1;i<=rounds;i++) seq.push(...cardioSeq(m,work,.5,`Round ${i} of ${rounds}: hard`,true), ...cardioSeq(m,easy,1,`Round ${i} of ${rounds}: easy`,true));
  const long = work>=60;
  const cue = long
    ? `${fmtSecs(work)} hard, ${fmtSecs(easy)} easy. Hard means a few words at a time. The first 30 seconds feel fine; the heart rate catches up in the second half, so hold the pace.`
    : `${work} seconds hard, ${easy} easy. Hard means you can't talk, not that your form falls apart.`;
  const s=step("Intervals","cardio",cue,seq,{chips:[MNAME(m), `${rounds} rounds`]}); s.mach=m; s.zone=long?"Z4":"Z4-5"; s.ivl=`${rounds}x${work}s/${easy}s`; Object.assign(s,{work, easy, rounds}); return s;
}
/* one more round on an interval block that's already running */
export function addRound(s){
  s.rounds++; const r=s.rounds;
  s.seq.push(...cardioSeq(s.mach,s.work,.5,`Round ${r}: hard`,true), ...cardioSeq(s.mach,s.easy,1,`Round ${r}: easy`,true));
  s.dur += s.work+s.easy; s.chimed=false; s.ivl=`${r}x${s.work}s/${s.easy}s`;
  s.chips = s.chips.map(c=>/rounds$/.test(c) ? `${r} rounds` : c);
  return r;
}
export function zoneWatts(ftp, zones){
  if (!ftp || !zones.length) return "";
  return "Your zones: " + zones.map(z=>{ const [a,b]=PZ_PCT[z]; return b>900 ? `Z${z} ${Math.round(ftp*a/100)}+ W` : `Z${z} ${Math.round(ftp*a/100)}–${Math.round(ftp*b/100)} W`; }).join(", ") + ".";
}
/* intervals shaped for the machine; rounds grow by phase, green adds one */
export function ivFor(m, phase, G, extra=0){
  const f=IVL[m]||IVL.gymbike, s=intervals(m, f.r[Math.min(3,Math.max(0,phase-1))]+(G?1:0)+extra, f.work, f.easy);
  if (f.cue) s.cue += " "+f.cue; return s;
}
/* a leg you finish by tapping. target = your last time on that leg, else a starting guess. */
export function lapStep(name, m, target, cue, done, o={}){
  /* a remembered time under 40% of the starting guess was a tap-through, not a lap */
  const lt = o.lapT && o.lapT[name], t = lt && lt >= target*0.4 ? lt : target;
  const s=step(name,"cardio",cue,cardioSeq(m,t,o.tempo||1,o.label||name),{chips:[...(o.chips||[]), `About ${fmtSecs(t)}`]});
  Object.assign(s,{lap:true, target:t, base:target, doneLabel:done, mod:m, zone:o.zone||"", noGap:!o.climb, climb:!!o.climb});
  return s;
}
/* a ride the app structures itself: warm-up, hard/easy rounds, cool-down */
function plannedRide(k, ftp, tip){
  const p=k.plan, seq=[...cardioSeq("peloton",p.warm,.9,"Warm-up")];
  const watts = ftp ? ` (${Math.round(ftp*p.hard[0]/100)}–${Math.round(ftp*p.hard[1]/100)} W)` : "";
  for (let i=1;i<=p.rounds;i++) seq.push(...cardioSeq("peloton",p.work,.5,`Round ${i} of ${p.rounds}: hard${watts}`,true), ...cardioSeq("peloton",p.easy,1,`Round ${i} of ${p.rounds}: easy`,true));
  seq.push(...cardioSeq("peloton",p.cool,1,"Cool-down",true));
  const mins=Math.round((p.warm+p.rounds*(p.work+p.easy)+p.cool)/60);
  const cue=k.cue+(ftp ? ` Hard rounds at ${p.hard[0]}–${p.hard[1]}% of your FTP: ${Math.round(ftp*p.hard[0]/100)}–${Math.round(ftp*p.hard[1]/100)} W.` : " Set your FTP in Settings for watt targets.");
  const s=step(`${k.name}`,"cardio",cue,seq,{chips:["Peloton",`${mins} min`,k.zoneLab]});
  Object.assign(s,{mach:"peloton", zone:"Z4", ivl:`${p.rounds}x${p.work}s/${p.easy}s`});
  /* how the last one went, said as the warm-up starts */
  if (tip) s.tips=[{at:5, text:tip, for:12}];  /* on screen 12 s: a longer read than a tip */
  return s;
}
/* the ride as steps: a class that needs its own warm-up ride (the FTP test) gets it as a separate block first,
   so the test's 20 minutes have their own clock and their own row */
export function pelotonRide(pel, ftp, tip){
  const k=PCLASS[pel.kind], ride=pelotonClass(pel, ftp, tip);
  if (!k || !k.warm) return [ride];
  const w=step("FTP warm-up","cardio","Peloton's FTP warm-up ride, or your own: easy, a few short pushes, then easy again. It keeps counting until you tap Next. The test starts on its own clock.",
    cardioSeq("peloton",k.warm,.9,"Warm-up"),{chips:["Peloton",fmtSecs(k.warm)]});
  w.mach="peloton"; w.zone="PZ 1–3";
  return [w, ride];
}
/* a ride in the finisher's place: your own, nothing prescribed (kind "own"), or a Peloton class. It counts on
   past its minutes until you tap Next. */
export function finisherRide(ride, ftp){
  let s;
  if (ride.kind==="own"){
    s=step("Bike finisher","cardio","Your ride, your call. Pick a class or just pedal. It keeps counting until you tap Next.",
      cardioSeq("peloton",ride.mins*60,.7,"Ride"),{chips:["Bike",fmtSecs(ride.mins*60)]});
    s.mach="peloton"; s.zone="";
  } else s=pelotonClass(ride, ftp);
  s.part="finisher"; return s;
}
/* an easy ride before the stretches, offered once the work is done (player/cooldownSheet.js). It counts on past its
   five minutes until you tap Next, and doesn't ask for numbers after. */
export function cooldownRide(m){
  const s=step("Cool-down ride","cardio","Light resistance, easy legs. Let your heart rate come down.",
    cardioSeq(m,300,1.1,"Easy"),{chips:[MNAME(m),fmtSecs(300)], optional:true});
  return Object.assign(s,{mach:m, zone:"Z1", part:"cooldown", noGap:true, noNumbers:true});
}
/* Peloton: you ride a class; the app times it and logs it. tip: for a ride the app times (the 4×4), how the
   last one went */
export function pelotonClass(pel, ftp, tip){
  const k=PCLASS[pel.kind]||PCLASS.pz, mins=pel.mins||45;
  if (k.plan){ const s=plannedRide(k, ftp, tip); s.pclass=pel.kind; return s; }
  const s=step(`${k.name} ${mins}`,"cardio",k.cue+(ftp?` ${zoneWatts(ftp,k.zones)}`:""),cardioSeq("peloton",mins*60,k.tempo,k.label),{chips:["Peloton",`${mins} min`,k.zoneLab]});
  s.mach="peloton"; s.zone=k.zoneLab; s.pclass=pel.kind;
  return s;
}
