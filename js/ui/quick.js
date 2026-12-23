/* Quick, on Today: five or ten minutes, and what kind. A tap starts it; today's own pick stays as it is. */
import { $, seg, icon } from "../util/dom.js";
import { st, commit, live } from "../store.js";
import { QUICK, QUICK_MINS, ICONS } from "../data/options.js";
import { unlockAudio } from "../player/audio.js";
import { start } from "../player/session.js";

const mins = () => QUICK_MINS.includes(st.quickMins) ? st.quickMins : QUICK_MINS[0];
export function renderQuick(){
  /* with a session still open, that comes first: starting another would close it */
  $("quick").hidden=!!live.read();
  seg($("quickMins"), QUICK_MINS.map(n=>({id:n, name:`${n} min`})), mins(), n=>{ st.quickMins=n; commit(); });
  const box=$("quickPicks"); box.innerHTML="";
  QUICK.forEach(q=>{
    const b=document.createElement("button"); b.type="button"; b.className="pick"; b.innerHTML=`${icon(ICONS[q.icon], 28)}<span class="nm">${q.name}</span>`;
    b.setAttribute("aria-label", `Start ${q.name}, ${mins()} minutes`);
    b.onclick=()=>{ unlockAudio(); start({kind:q.id, mins:mins()}); }; box.appendChild(b);
  });
}
