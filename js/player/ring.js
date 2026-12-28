/* The ring: the clock the player's views share. It only ever goes clockwise. Each phase (a rest, the count in, the
   work) is a new lap from the top in its own color, drawn over the last one, which stays on, dimmed. The thinner
   ring inside it is the breath in a flow, one lap a breath: the first half is in, the second out.
   The colors are css/ring.css's. */
const NS="http://www.w3.org/2000/svg", R1=48.7, R2=46.4;

/* put the circles into a .ring element; what's inside the ring is the element's own */
export function mountRing(host){
  const svg=document.createElementNS(NS,"svg"), arc=(cls, r)=>`<circle class="${cls}" cx="50" cy="50" r="${r}" pathLength="100"/>`;
  svg.setAttribute("viewBox","0 0 100 100"); svg.setAttribute("aria-hidden","true");
  svg.innerHTML=arc("trk", R1)+arc("was", R1)+arc("halo", R1)+arc("now", R1)
    + `<g class="breath">${arc("trk", R2)+arc("was in", R2)+arc("was out", R2)+arc("now in", R2)+arc("now out", R2)}</g>`;
  host.prepend(svg);
  const c=q=>svg.querySelector(q);
  host._ring={was:c(".was"), now:c(".now"), halo:c(".halo"), breath:c(".breath"), wasIn:c(".was.in"), wasOut:c(".was.out"), nowIn:c(".now.in"), nowOut:c(".now.out")};
  clearRing(host);
}
/* an empty ring: a session starts with no last lap */
export function clearRing(host){
  const r=host._ring; r.lap=null; r.half=null; r.k=r.in=r.out=0;
  [r.was, r.now, r.halo, r.wasIn, r.wasOut, r.nowIn, r.nowOut].forEach(c=>arc(c, 0, 0)); r.breath.style.display="none";
}
const unit = v => Math.max(0, Math.min(1, v||0));
/* one arc, from a to b of the way round */
function arc(c, a, b){
  const n=Math.max(0, b-a)*100;
  c.style.strokeDasharray=`${n.toFixed(3)} 200`; c.style.strokeDashoffset=(-a*100).toFixed(3); c.style.visibility = n<.05 ? "hidden" : "";
}
/* Call it every frame. frac: how much of this lap is done, 0 to 1. lap: {id, phase}, a new id starts a new lap;
   phase is "rest", "count" or "work". breath: breath.js's, or null for none. */
export function setRing(host, frac, lap, breath=null){
  const r=host._ring;
  if (r.lap!==lap.id){
    /* the last lap, as far as it got: one that ran out is whole */
    if (r.lap!==null){ r.was.dataset.phase=r.now.dataset.phase; arc(r.was, 0, r.k>.97 ? 1 : r.k); }
    r.lap=lap.id; r.now.dataset.phase=r.halo.dataset.phase=lap.phase; host.dataset.phase=lap.phase;
  }
  r.k=unit(frac); arc(r.now, 0, r.k); arc(r.halo, 0, r.k);   /* the glow: a wide faint line, since a real blur costs frames */
  setBreath(r, breath);
}
function setBreath(r, b){
  r.breath.style.display = b ? "" : "none";
  if (!b){ r.half=null; r.in=r.out=0; return; }
  if (b.still) return;
  if (r.half!==b.id){
    if (r.half===null){ arc(r.wasIn, 0, 0); arc(r.wasOut, 0, 0); }
    /* breathing in starts a new lap; so does breathing out twice running */
    else if (b.dir>0 || r.out){ arc(r.wasIn, 0, r.in ? .5 : 0); arc(r.wasOut, .5, r.out ? 1 : .5); }
    if (b.dir>0) r.in=0;
    r.out=0; r.half=b.id;
  }
  if (b.dir>0) r.in=unit(b.p); else { r.out=unit(b.p); if (r.in) r.in=1; }
  arc(r.nowIn, 0, r.in/2); arc(r.nowOut, .5, .5+r.out/2);
}
