/* Where you train on which day. Monday, Friday and the weekend start at home, the rest at the work gym
   (change the days in Settings); the switch on Today overrides it for that day only. */
import { st } from "../store.js";
import { today } from "../util/time.js";
import { HOME_DAYS } from "../data/options.js";

export const homeDays = () => Array.isArray(st.homeDays) ? st.homeDays : HOME_DAYS;
export const usualLoc = (d=new Date()) => homeDays().includes(d.getDay()) ? "home" : "gym";
/* put today's place into st.loc. True if that changed it. */
export function syncLoc(){
  const want = st.locOv && st.locOv.d===today() ? st.locOv.loc : usualLoc();
  if (st.loc===want) return false;
  st.loc=want; return true;
}
export function setLocToday(loc){ if (st.loc!==loc) st.abOv=null; st.locOv={d:today(), loc}; st.loc=loc; }
export function toggleHomeDay(n){
  const d=homeDays(); st.homeDays = d.includes(n) ? d.filter(x=>x!==n) : [...d, n].sort();
}
