/* What to do today. The options you have where you are, which one is picked, and how the app ranks
   them for you with a reason each: what the week still needs (hard minutes, lifting, an easy day) against
   what yesterday did to you and, at home, the weather. */
import { st, realLog, workouts } from "../store.js";
import { today, daysAgo, daysSince } from "../util/time.js";
import { OPTIONS } from "../data/options.js";
import { gymMode, setGymMode } from "./cardioChoice.js";
import { hardMinutes, HARD_GOAL } from "./effort.js";
import { legsLoaded, liftedRecently, stairsRecently, liftSessions } from "./recovery.js";
import { missingPatterns } from "./balance.js";
import { eqToday } from "./gear.js";

export const available = () => OPTIONS[st.loc==="gym" ? "gym" : "home"].filter(o=>!o.needs || eqToday()[o.needs]);
/* the options this place has that are switched off in Settings' equipment: counted on Today, so they're never just gone */
export const switchedOff = () => OPTIONS[st.loc==="gym" ? "gym" : "home"].filter(o=>o.needs && !eqToday()[o.needs]);
/* the kind of cardio saved state says, in an option's terms */
const kind = () => st.loc==="gym" ? (["easy","peloton"].includes(gymMode()) ? gymMode() : null) : (st.cMode||null);
const kindOf = o => (st.loc==="gym" ? o.gym : o.cMode) || null;
export const currentOption = () => available().find(o=>o.type===st.type && (o.type!=="cardio" || kindOf(o)===kind())) || null;
/* make an option today's session. auto = the app picked it, so it may pick again as the day changes. */
export function applyOption(o, auto=false){
  st.type=o.type;
  if (o.type==="cardio"){ if (st.loc==="gym") setGymMode(o.gym||null); else st.cMode=o.cMode; }
  st.pick={d:today(), id:o.id, loc:st.loc, auto};
}
/* is today's pick one you made (not the app)? */
export const picked = () => !!st.pick && st.pick.d===today() && st.pick.loc===st.loc && !st.pick.auto;
/* what building this option takes, over today's saved choices: for its length on a tile */
export const overFor = o => ({type:o.type,
  cMode: st.loc==="gym" ? (o.gym==="peloton" ? "peloton" : null) : (o.type==="cardio" ? o.cMode : null),
  easy: o.gym==="easy" ? (st.easyM||"elliptical") : null});

/* The options ranked for today, best first, each {opt, why, held}. held = why it's been pushed down today
   (red day, rain, tired legs, stairs yesterday), shown on its tile so nothing just goes missing. wet = it's raining or about to (null if
   unknown). Every why is a few words: it sits on a small card. */
export function suggestions({wet=null}={}){
  const need=Math.max(0, Math.round(HARD_GOAL-hardMinutes())), legs=legsLoaded(), lifted=liftedRecently(), stairs=stairsRecently();
  /* lifting = sessions that logged lifting sets: a red day's strength session ran as easy work */
  const lifts=liftSessions(), sinceLift = lifts.length ? daysSince(lifts.at(-1).d) : null;
  const last=workouts().at(-1), recent = last && last.d>=daysAgo(1) ? last : null;
  /* any session since yesterday, not just the last: yoga after a hard session doesn't make the day easy */
  const hardRecent = realLog().some(l=>l.d>=daysAgo(1) && ((l.z45||0)>=5 || (l.strain||0)>=14));
  const gaps = st.loc==="home" ? missingPatterns().length : 0;
  const rank = o => {
    if (st.rec==="red") return o.easy ? {s:10, why:"Red day: keep it easy"} : {s:0, why:"Red: runs as easy work", held:"Red day"};
    let held=null;
    let s=0, why = o.lift ? "Strength day" : o.easy ? "Easy day" : "Cardio day";
    if (o.lift){
      if (sinceLift===null || sinceLift>=2){ s+=3+Math.min(3, (sinceLift||2)-2); if (sinceLift) why=`No lifting in ${sinceLift} days`; }
      if (lifted) s-=5;
      if (o.id==="full" && gaps){ s+=2; if (!sinceLift || sinceLift<2) why="Covers what the week missed"; }
    }
    if (o.hard && need>0 && !o.lift){ s+=4+(need>=5?2:0)+(st.rec==="green"?1:0); why=`${need} hard min to go`; }
    if (o.hard && o.lift && need>0){ s+=2; if (why==="Strength day") why=`Intervals: ${need} hard min to go`; }
    if (o.outdoor && wet===true){ s-=7; held="Rain"; }
    if (o.outdoor && wet===false && o.hard && need>0){ s+=1; why=`Dry out · ${need} hard min to go`; }
    if (!o.outdoor && wet===true && o.hard && !o.lift && st.loc==="home" && need>0){ s+=1; why=`Wet out · ${need} hard min to go`; }
    if (o.legs && legs){ s-=6; held=held||"Leg day"; }
    /* the park stairs (needs:"stairs") don't come two days running, even when the week wants hard minutes */
    if (o.needs==="stairs" && stairs){ s-=7; held=held||(stairs==="today" ? "Stairs today" : "Stairs yesterday"); }
    if (o.lift && lifted){ held=held||"Just lifted"; }
    if (o.id==="stairs" && legs && !held && o.hard && need>0) why="Steady climbs after leg day";
    if (o.easy){ if (hardRecent){ s+=6; why="Hard day yesterday"; } else if (legs){ s+=2; why="Leg day yesterday"; } else if (stairs==="yesterday"){ s+=2; why="Stairs yesterday"; } }
    if (recent && recent.t===o.type) s-=2;
    return {s, why, held};
  };
  return available().map((o,i)=>({opt:o, i, ...rank(o)})).sort((a,b)=>b.s-a.s || a.i-b.i).map(({opt,why,held})=>({opt, why, held}));
}
/* the others beside today's session: the suggestion if you picked something else, the best of a different kind
   (lifting, cardio, easy) so it's a real choice, then the next best. Four of them; the rest go under More. */
const family = o => o.lift ? "lift" : o.easy ? "easy" : "cardio";
export function others(sug, curId){
  const rest=sug.filter(x=>x.opt.id!==curId), a=rest[0], cur=sug.find(x=>x.opt.id===curId)||sug[0];
  const b=st.rec!=="red" && a && family(a.opt)===family(cur.opt) && rest.find(x=>family(x.opt)!==family(cur.opt));
  const order=[a, b, ...rest.filter(x=>x!==a && x!==b)].filter(Boolean);
  return {four:order.slice(0,4), more:order.slice(4)};
}
