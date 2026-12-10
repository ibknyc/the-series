/* The Prospect Park stairs: the stair loop and the stair 4×4. The places themselves (which stairs, how far
   apart, the hill circuit) are in data/cardio.js. Every step is tagged with its part: "warmup" (getting
   there), "loop" (the work, which the progress bar counts on its own) or "cooldown" (getting home). */
import { reps, sided, step, tag } from "./steps.js";
import { lapStep, cardioSeq } from "./cardio.js";
import { ginga, cocorinha, esquiva, negativa } from "./capoeira.js";
import { STAIRS, AGAIN, RECOVER_CUE, HILL } from "../data/cardio.js";
import { fmtSecs } from "../util/format.js";



/* A choice made when its leg comes up (player/stairSheet.js asks): ride or jog. The steps built are the
   default, last time's pick; pick(v) builds the other. */
function choice(key, ask, opts, make, v){
  const out = make(v);
  Object.assign(out[0], {choose:{key, ask, opts}, pick: w => choice(key, ask, opts, make, w)});
  return out;
}
const RIDE_JOG = [{v:true, label:"Citi Bike"}, {v:false, label:"Jog"}];
function there(L, bike){
  return choice("bikeTo", "Citi Bike or jog to the park?", RIDE_JOG, v => tag(v
    ? [L("Citi Bike to the park","citibike",420,"Easy spin. Dock as close to the front stairs as you can.","Docked",{zone:"Z1"}),
       L("Easy jog to the front stairs","run",300,"Five easy minutes so the legs are warm before the first climb.","At the front stairs",{zone:"Z2"})]
    : [L("Jog to the park","run",690,"Easy enough to talk, under about 140. Last time your heart rate hit 150 on the way in, so save it for the stairs.","At the front stairs",{zone:"Z2"})],
    {part:"warmup", group:"there"}), bike);
}
function home(L, bike, cue){
  return choice("bikeHome", "Citi Bike or jog home?", RIDE_JOG, v => tag(v
    ? [L("Citi Bike home","citibike",840,cue || "Easy spin. Legs are cooked, so this is the cool-down.","Home",{zone:"Z1"})]
    : [L("Jog home","run",900,cue || "Easy. Walking the last stretch is fine.","Home",{zone:"Z1"})],
    {part:"cooldown", group:"home"}), bike);
}

export function stairPark(o){
  const ph=o.phase, T=o.lapT||{}, loop=[], b=Math.min(3,o.stairN||0)*2, X=o.G?2:0, mv=o.stations!==false;
  const L=(n,m,t,c,d,x={})=>lapStep(n,m,t,c,d,{...x,lapT:T});
  /* climbs are 25-85 seconds: the heart rate peaks at the top, so Z3-4 is the honest target */
  const climb=(n,t,chip,cue)=>L(n,"stairs",t,cue,"At the top",{climb:true, zone:"Z3-4", tempo:.5, label:"Climb", chips:[chip]});
  /* which big stairs, in order; the small stairs go between each pair. One loop = front, back, hidden.
     The back stairs are the only climb long enough to reach zone 4: from Phase 3, the top of each one
     offers another climb while the loop is on track (player/stairSheet.js).
     Phase 1: front, back, front. Then 1, 2 and 3 loops; a long day adds one. */
  const loops = ph===1 ? 1 : ph-1 + (o.longDay ? 1 : 0);
  const order = ph===1 && !o.longDay ? ["front","back","front"] : Array.from({length:loops}, ()=>["front","back","hidden"]).flat();
  /* on 3+ loops the moves happen on the first loop only, so the rest stays a run */
  const lastMoveClimb = loops>=3 ? 2 : order.length-1;
  const moveAt = {
    front: c => ph<=2
      ? [reps("Incline push-ups","plank","chaturanga",8+2*(ph-1)+b+X,2.6,"strength","Hands on the stone wall at the top, body in one line, chest to the wall.",{chips:[c],setup:3})]
      : [reps("Push-ups","plank","chaturanga",10+2*(ph-3)+b+X,2.8,"strength","Full push-ups on the landing. Knees down once the form breaks.",{chips:[c],setup:3})],
    back: c => ph<=2
      ? [reps("Air squats","mountain","squat",12+2*(ph-1)+b+X,2.4,"strength","Legs are hot, so stay smooth. Heels down, chest up.",{chips:[c],setup:3})]
      : ph===3 ? sided((f,sd)=>reps("Split squats","splittop","splitsquat",8+b/2+X/2,2.8,"strength","Long stance on the flat. Back knee straight down.",{flip:f,chips:[c,sd],setup:3}))
      : [reps("Squat jumps","mountain","squat",8+b/2+X,2,"strength","Land soft and quiet, sink straight into the next one.",{chips:[c],setup:3})],
    hidden: c => [reps("Walking lunges","splittop","splitsquat",[12,16,20,20][ph-1]+b+X,2.4,"strength","On the flat at the top. Long steps, back knee kisses the ground, keep walking.",{chips:[c],setup:3,unitWord:"steps"})],
    small: c => ph===1 ? [ginga(30)] : ph===2 ? [ginga(24), cocorinha()] : ph===3 ? [ginga(24), esquiva()] : [ginga(24), esquiva(), ...negativa()]
  };
  /* "Again?" at the top of the back stairs: walk down the stairs, climb again. n = extra climbs so far. */
  const again = (S, n) => () => tag([
    L("Walk down the back stairs","walk",AGAIN.walk,"Walk, never jog. Hand near the rail, eyes on your feet. At the bottom, go once you can say a full sentence. Over 2 minutes and this is the last one.","At the bottom",{zone:"Z1-2"}),
    Object.assign(climb(S.name, S.t, `Repeat ${n+1}`, "Straight back up. Match your first split."), n+1<AGAIN.max ? {again: again(S, n+1)} : {})
  ], {part:"loop"});
  const nSmall = order.length-1, capoAt = Math.floor((nSmall-1)/2);
  order.forEach((k,i)=>{
    const S=STAIRS[k], lp=Math.floor(i/3)+1, c = loops>1 ? `Loop ${lp} of ${loops} · climb ${i+1} of ${order.length}` : `Climb ${i+1} of ${order.length}`;
    const up=climb(S.name, S.t, c, S.cue);
    if (k==="back" && ph>=3) up.again=again(S, 0);
    loop.push(up);
    if (mv && i<=lastMoveClimb && (k!=="front" || i===0 || i===order.length-1)) loop.push(...moveAt[k](S.name.replace(" stairs","")));
    if (i===order.length-1) return;
    /* down the path to the hub, up the small stairs, over to the next one */
    const nx=STAIRS[order[i+1]];
    loop.push(L(`Down from the ${k} stairs to the small stairs`,"run",S.down,`${RECOVER_CUE} Down the path, not the stairs.`,"At the small stairs",{zone:"Z2"}));
    loop.push(climb("Small stairs",30,`Small ${i+1} of ${nSmall}`,"Short and sharp. Run them."));
    if (mv && i===Math.min(capoAt,1)) loop.push(...moveAt.small("Small"));
    loop.push(L(`Over to the ${order[i+1]} stairs`,"run",nx.over,`Jog over to the bottom of the ${order[i+1]} stairs. Easy, keep it moving.`,"At the bottom",{zone:"Z2"}));
  });
  if (o.G){
    const lk=order[order.length-1];
    loop.push(L(`Down from the ${lk} stairs to the small stairs`,"run",STAIRS[lk].down,"Green day bonus. Down the path to the hub.","At the small stairs",{zone:"Z2"}));
    loop.push(climb("Small stairs",30,"Bonus","One more, all out."));
  }
  return [...there(L, o.bikeTo), ...tag(loop, {part:"loop"}), ...home(L, o.bikeHome)];
}

/* The stair 4×4 (data/cardio.js HILL): a warm-up tour, then rounds on the clock. One tap at the bottom of
   the back stairs starts each round; one optional tap at the top logs the climb. Green 4 rounds, yellow 3. */
export function stair4x4(o){
  const T=o.lapT||{}, L=(n,m,t,c,d,x={})=>lapStep(n,m,t,c,d,{...x,lapT:T}), N=HILL.rounds[o.G?"green":"yellow"], loop=[];
  /* route = the directions as short lines for the run screen. early = a tap before this many seconds would cut
     the leg short, so the button says so and asks again (today's tour ended after 38 s, a round after 7). */
  const tour=tag([L("Warm-up tour","run",HILL.tour.t,HILL.tour.cue,"Start round 1",{zone:"Z1-2", label:"Easy"})], {part:"warmup"});
  Object.assign(tour[0], {route:HILL.lines.tour, early:{before:Math.round(tour[0].target*.5), label:"Skip tour"}});
  /* how the last 4×4 went, said as the warm-up starts (o.x4Tip, from progress/coach.js) */
  if (o.x4Tip) tour[0].tips=[{at:3, text:o.x4Tip, for:12}];
  for (let r=1;r<=N;r++){
    const lab=`Round ${r} of ${N}`;
    const hard=step(HILL.route.name,"cardio",HILL.route.cue,cardioSeq("stairs",HILL.hard,.5,`${lab}: hard`),{chips:[lab, fmtSecs(HILL.hard)]});
    Object.assign(hard, {mod:"stairs", zone:"Z4-5", round:r, noGap:true, beepFrom:10, endLabel:"End this round",
      split:"Top of the back stairs", splitOf:"Back stairs", say: r===N ? "Last round. Go." : `Round ${r}. Go.`, tips:HILL.tips.map(x=>({...x})),
      route:HILL.lines.round, routeAlt:HILL.lines.roundAlt, early:{before:HILL.hard-10, label:"End early"}});
    loop.push(hard);
    if (r===N) break;
    /* walking back to the bottom: counts down, then waits for the tap that starts the next round */
    const rec=lapStep("Recovery","walk",HILL.rec,HILL.recCue,`Go: round ${r+1}`,{zone:"Z1", label:`${lab}: recover`});
    Object.assign(rec, {round:r, countdown:true, atTarget:HILL.atRest, noLearn:true, stopCheck:true, say:"Walk.",
      route:HILL.lines.rec, early:{before:HILL.rec, label:"Go early"}});
    loop.push(rec);
  }
  return [...there(L, o.bikeTo), ...tour, ...tag(loop, {part:"loop"}),
    ...home(L, o.bikeHome, "Walk until your breathing settles, then easy out of the park and home.")];
}
