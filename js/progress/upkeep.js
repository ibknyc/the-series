/* Two reminders for Today, one at a time: back up (the history lives only on this phone), and the weekly
   waist and weight. st.backedUp = the day of the last Back up, absent = none since v72. st.nudgeOff =
   {backup|body: the day until which "Not now" hides it}, absent = nothing hidden. */
import { st, realLog } from "../store.js";
import { today, daysAgo, daysSince } from "../util/time.js";
import { lastCheckIn } from "./trends.js";

export const BACKUP_DAYS = 30;
const hidden = id => !!(st.nudgeOff && st.nudgeOff[id]>today());
export function backupDue(){
  if (!realLog().length || hidden("backup")) return null;
  if (!st.backedUp) return {days:null};
  const days=daysSince(st.backedUp); return days>BACKUP_DAYS ? {days} : null;
}
/* Sunday, and Monday if Sunday was missed; not if you measured in the last 3 days */
export function checkInDue(){
  const wd=new Date().getDay(), last=lastCheckIn();
  return (wd===0 || wd===1) && !hidden("body") && !(last && daysSince(last.d)<=3);
}
export const noteBackup = () => { st.backedUp=today(); };
/* "Not now": a backup asks again in 3 days, the check-in next Sunday */
export function notNow(id){ st.nudgeOff={...(st.nudgeOff||{}), [id]: daysAgo(id==="backup" ? -3 : -2)}; }
