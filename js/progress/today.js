/* Today's session: turns saved state (phase, history, equipment, what you picked) into the
   options the engine builds from. */
import { st, realLog, workouts } from "../store.js";
import { today } from "../util/time.js";
import { build } from "../engine/build.js";
import { ROTATION } from "../data/cardio.js";
import { hangTarget } from "./holds.js";
import { homeInv } from "./weights.js";
import { todaysClass } from "./peloton.js";
import { gymMode, riding } from "./cardioChoice.js";
import { missingPatterns, balanceOn } from "./balance.js";
import { x4Coach, x4Today } from "./coach.js";
import { eqToday } from "./gear.js";
import { finisherPick } from "./swaps.js";

export const loggedToday = () => workouts().filter(l=>l.d===today());
export const isSecond = () => (st.secOv && st.secOv.d===today()) ? st.secOv.v : loggedToday().length>0;
/* A/B alternates per gym lifting day; for cardio it turns the machine rotation */
const gymCount = () => st.type==="cardio" ? realLog().filter(l=>l.t==="cardio").length : workouts().filter(l=>l.l==="gym" && l.t!=="yoga" && l.t!=="mix").length;
const homeCount = () => realLog().filter(l=>l.l==="home" && (l.t==="strength"||l.t==="full")).length;
const lifting = () => ["strength","full"].includes(st.type);
/* a lifting day comes as workout A or B, at the gym and at home (not on a red day, nor at home in phase 1) */
export const abDay = () => lifting() && st.rec!=="red" && (st.loc==="gym" || st.phase>=2);
/* the one you didn't do last time in this place. Sessions from before v96 don't say which they were: then it's by count. */
function abTurn(){
  const last=realLog().filter(l=>l.l===st.loc && l.ab!==undefined).at(-1);
  return last ? 1-last.ab : (st.loc==="gym" ? gymCount() : homeCount()) % 2;
}
export const abNext = () => (st.abOv!==null && st.abOv!==undefined) ? st.abOv : lifting() ? abTurn() : gymCount() % 2;
/* the cardio you've ticked for where you are, in rotation order */
export const cardioAvailable = () => ROTATION[st.loc==="gym" ? "gym" : "home"].filter(k=>eqToday()[k]);
/* legs off: a gym lifting day without leg work, chosen for today only */
export const legsOffDay = () => st.loc==="gym" && ["strength","full"].includes(st.type) && st.rec!=="red";
export const legsOff = () => legsOffDay() && st.legsOff===today();
export function setLegsOff(on){ if (on) st.legsOff=today(); else delete st.legsOff; }

export function optionsFor(rec){
  const inv=homeInv(), cMode = riding() ? "peloton" : (st.type==="cardio" && st.loc==="home" ? st.cMode : null), pel=todaysClass();
  const coach = x4Coach(x4Today(cMode, pel));
  return {
    phase:st.phase, rec, type:st.type, loc:st.loc, eq:eqToday(), dbOn:st.dbOn, second:isSecond(),
    W:{heavy:inv.at(-1), light:inv.length>1?inv.at(-2):inv[0], gymHeavy:st.gymHeavy||0, gymLight:st.gymLight||0},
    /* rotation counters */
    coolN: workouts().length,
    /* at home A or B is homeAb, and ab only turns the machines */
    ab: st.loc==="home" && lifting() ? gymCount() % 2 : abNext(),
    gymN: workouts().filter(l=>l.l==="gym").length,
    homeAb: st.loc==="home" && lifting() ? abNext() : homeCount(),
    mixN: realLog().filter(l=>l.t==="mix").length,
    hangT: hangTarget(),
    legsOff: legsOff(),
    swaps: st.swaps || null, finisher: finisherPick(),
    /* a short block for patterns the week has missed, if you added it today */
    balance: balanceOn() ? missingPatterns() : null,
    /* an easy day at the gym: steady on the machine you last picked for it */
    easy: gymMode()==="easy" ? (st.easyM||"elliptical") : null,
    /* cardio */
    cMode, pel, ftp: st.ftp,
    /* a 4×4: how the last one went, said as it starts (progress/coach.js) */
    x4Tip: coach ? coach.tip : null,
    /* the park stairs. Ride or jog is asked when the leg comes up; these are last time's picks. */
    bikeTo:!!st.bikeTo, bikeHome:!!st.bikeHome, lapT:st.lapLast||{}, stations:st.stations!==false, longDay:!!st.longDay,
    stairN: realLog().filter(l=>l.p===st.phase && (st.cardio||[]).some(c=>c.session_id===l.id && c.modality==="stairs")).length
  };
}
/* over: options to change, to see what another choice would build */
export const sessionFor = (rec, over) => build({...optionsFor(rec), ...(over||{})});
