/* The ring: the clock the player's views share. It fills as the step's time runs; a thinner ring inside it
   shows the breath in a flow: it fills as you breathe in and empties as you breathe out. The colors are css/ring.css's. */
const NS="http://www.w3.org/2000/svg", R1=48.7, R2=46.4;

/* put the circles into a .ring element; what's inside the ring is the element's own */
export function mountRing(host){
  const svg=document.createElementNS(NS,"svg"); svg.setAttribute("viewBox","0 0 100 100"); svg.setAttribute("aria-hidden","true");
  svg.innerHTML=`<circle class="trk" cx="50" cy="50" r="${R1}"/><circle class="fil" cx="50" cy="50" r="${R1}" pathLength="100"/>`
    + `<circle class="fil in" cx="50" cy="50" r="${R2}" pathLength="100"/>`;
  host.prepend(svg);
}
/* A circle glides to where it should be instead of being set there: ordinary running looks the same, and a new
   step or a new pose drains or fills in a fifth of a second instead of snapping. */
const GLIDE=.07, BREATH=.2;   /* seconds; the breath line is gentler */
function show(c, v, now, glide){
  const to=Math.max(0, Math.min(1, v||0)), dt=Math.min(.1, (now-(c._at||now))/1000); c._at=now;
  const k = c._k===undefined ? to : c._k+(to-c._k)*(1-Math.exp(-dt/glide));
  if (c._k!==undefined && Math.abs(k-c._k)<1e-5) return;
  c._k=k; c.style.strokeDasharray=`${(k*100).toFixed(3)} 200`; c.style.opacity=Math.min(1, k*150).toFixed(2);
}
/* frac 0 to 1; inner the same, or null for none. Call it every frame. */
export function setRing(host, frac, inner=null){ const [a,b]=host.querySelectorAll(".fil"), now=performance.now(); show(a, frac, now, GLIDE); show(b, inner, now, BREATH); }
