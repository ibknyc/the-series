/* Where the breath is in a pose of a flow, read from its label: "Inhale, reach up" is one long in, "Down dog,
   breath 2 of 3" an in and an out, "Warrior I right, 2 breaths" two of each. The ring's thin line and the
   breath sounds both follow this, so they can't disagree. null = the pose doesn't say. */
export function breathAt(q, t){
  const L=(q.label||"").toLowerCase(), many=/(\d+) breaths?\b/.exec(L);
  if (!many && !/breath \d+ of/.test(L)){
    const dir = /inhale/.test(L) ? 1 : /exhale|lower down/.test(L) ? -1 : 0;
    return dir ? part(dir, t/q.t, q.t, 0) : null;
  }
  const half=q.t/(many ? +many[1] : 1)/2, k=Math.min(Math.floor(t/half), Math.round(q.t/half)-1);
  return part(k%2 ? -1 : 1, t/half-k, half, k);
}
/* full: how full the lungs are, 0 to 1, easing at both ends. secs: how long this half lasts. n: which half. */
function part(dir, p, secs, n){ const e=(1-Math.cos(Math.PI*Math.max(0, Math.min(1, p))))/2; return {dir, secs, n, full: dir>0 ? e : 1-e}; }
