/* The ring: the clock the player's views share. It fills as the step's time runs; a thinner ring inside it
   shows a second, shorter time (the pose you're in, in a flow). The colors are css/ring.css's. */
const NS="http://www.w3.org/2000/svg", R1=48.7, R2=46.4;

/* put the circles into a .ring element; what's inside the ring is the element's own */
export function mountRing(host){
  const svg=document.createElementNS(NS,"svg"); svg.setAttribute("viewBox","0 0 100 100"); svg.setAttribute("aria-hidden","true");
  svg.innerHTML=`<circle class="trk" cx="50" cy="50" r="${R1}"/><circle class="fil" cx="50" cy="50" r="${R1}" pathLength="100"/>`
    + `<circle class="fil in" cx="50" cy="50" r="${R2}" pathLength="100"/>`;
  host.prepend(svg);
}
const show = (c, v) => { const k=Math.max(0, Math.min(1, v||0))*100; if (Math.abs(k-(c._k??-1))<.15) return; c._k=k;
  c.style.strokeDasharray=`${k.toFixed(1)} 100`; c.style.opacity = k<.3 ? 0 : 1; };
/* frac 0 to 1; inner the same, or null for none */
export function setRing(host, frac, inner=null){ const [a,b]=host.querySelectorAll(".fil"); show(a, frac); show(b, inner); }
