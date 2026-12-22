/* Exercises you always want in place of others: st.swaps = {name: name}, absent = none. Picked under today's
   session on the home screen; they stay until you change them. A swap made during a session is for that day. */
import { st } from "../store.js";
import { eqToday } from "./gear.js";

/* s = the step as built; it may already stand for another exercise */
export function setSwap(s, name){
  const from=s.standsFor||s.name, m={...(st.swaps||{})};
  if (name===from) delete m[from]; else m[from]=name;
  if (Object.keys(m).length) st.swaps=m; else delete st.swaps;
}

/* what ends a home lifting session: st.finisher = {kind, mins}, absent = the bursts. Stays until you change it.
   A ride needs the Peloton ticked; without it the bursts come back. */
export const FINISHERS = [
  {name:"Short bursts", v:null}, {name:"My own ride, 10 min", v:{kind:"own", mins:10}}, {name:"My own ride, 20 min", v:{kind:"own", mins:20}},
  {name:"Peloton class, 20 min", v:{kind:"ivl", mins:20}}, {name:"None", v:{kind:"none"}}];
const same = (a, b) => (a&&a.kind)===(b&&b.kind) && (a&&a.mins)===(b&&b.mins);
export const finisherPick = () => st.finisher && (st.finisher.kind==="none" || eqToday().peloton) ? st.finisher : null;
export const finisherOptions = () => FINISHERS.filter(f=>!f.v || f.v.kind==="none" || eqToday().peloton).map(f=>({...f, on:same(f.v, finisherPick())}));
export function setFinisher(v){ if (v) st.finisher=v; else delete st.finisher; }
