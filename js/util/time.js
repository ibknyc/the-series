/* dates and clock times, always local */
export const dkey = d => d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
export const today = () => dkey(new Date());
/* by the calendar, not 24-hour steps: across a clock change, 24 hours from just after midnight lands on the wrong day */
export const daysAgo = n => { const d=new Date(); d.setDate(d.getDate()-n); return dkey(d); };
/* whole calendar days from a YYYY-MM-DD to today. (new Date("2026-12-04") is UTC midnight, the evening before
   in New York, so the old arithmetic called yesterday 2 days ago for most of the day.) */
const midnight = s => { const [y,m,d]=String(s).slice(0,10).split("-").map(Number); return new Date(y, m-1, d).getTime(); };
export const daysSince = date => Math.round((midnight(today())-midnight(date))/864e5);
export const TZ = (()=>{ try{ return Intl.DateTimeFormat().resolvedOptions().timeZone||""; }catch(e){ return ""; } })();
export const hhmm = d => String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0");
export const hhmmss = d => hhmm(d)+":"+String(d.getSeconds()).padStart(2,"0");
