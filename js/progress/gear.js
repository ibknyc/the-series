/* What you can use today: the equipment ticked in Settings, with any changes made on Today for today only
   (Dec 17: picking what's free at the gym shouldn't take a trip to Settings). Tomorrow starts from Settings
   again. st.eqDay = {d, eq:{id: on}} holds only what differs from Settings; absent = no changes. */
import { st } from "../store.js";
import { today } from "../util/time.js";
import { LIFT_GEAR } from "../data/catalog.js";

const day = () => st.eqDay && st.eqDay.d===today() ? st.eqDay.eq : {};
export const eqToday = () => ({...st.eq, ...day()});
/* the bike for a cool-down ride where you are, or null */
export const easyBike = () => { const eq=eqToday(); return st.loc!=="gym" ? (eq.peloton ? "peloton" : null) : eq.gympel ? "peloton" : eq.gymbike ? "gymbike" : null; };
export function setGearToday(id, on){
  const eq={...day()};
  if (!!st.eq[id]===on) delete eq[id]; else eq[id]=on;
  if (Object.keys(eq).length) st.eqDay={d:today(), eq}; else delete st.eqDay;
}
export const resetGearToday = () => { delete st.eqDay; };
/* the gym's lifting gear, for the chips: TRX only from phase 3, when the sessions start using it */
export const liftGear = () => LIFT_GEAR.filter(id=>id!=="trx" || st.phase>=3);
/* what's different from Settings today */
export const gearChanged = () => Object.keys(day());
