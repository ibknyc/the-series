/* Where the breath is in a pose of a flow, read from its label: "Inhale, reach up" is one long in, "Down dog,
   breath 2 of 3" an in and an out, "Warrior I right, 2 breaths" two of each. The ring's thin line and the
   breath sounds both follow this, so they can't disagree. null = the pose doesn't say.
   move: a breath you move on ("Inhale, reach up"), or one you stay in the pose for (a count of breaths). They
   sound different (player/audio.js), so you can tell without looking. */
import { BR, PAUSE } from "../engine/yoga.js";

/* the still second at the end of a half (engine/yoga.js), when the thin line waits: only in a half long enough to have
   one, so not in box breathing or the cool-down's moving stretches, which keep their 4 s */
const stillOf = half => half >= BR+PAUSE-.01 ? PAUSE : 0;
export function breathAt(q, t){
  const L=(q.label||"").toLowerCase(), many=/(\d+) breaths?\b/.exec(L);
  if (!many && !/breath \d+ of/.test(L)){
    const dir = /inhale/.test(L) ? 1 : /exhale|lower down/.test(L) ? -1 : 0;
    return dir ? {...part(dir, t/(q.t-stillOf(q.t)), q.t, 0), move:true} : null;
  }
  const half=q.t/(many ? +many[1] : 1)/2, k=Math.min(Math.floor(t/half), Math.round(q.t/half)-1);
  return {...part(k%2 ? -1 : 1, (t-k*half)/(half-stillOf(half)), half, k), move:false};
}
/* dir: 1 in, -1 out. p: how far through this half, 0 to 1. secs: how long it lasts. n: which half. */
const part = (dir, p, secs, n) => ({dir, secs, n, p: Math.max(0, Math.min(1, p))});
/* The blocks that go by the breath, and where it is in a step of one, t seconds into its pose number sub. A held breath
   (box breathing) is {still:true}: no sound, and the ring's thin line waits. null = nothing to follow. */
export const byBreath = s => ["flow","standing","close","arrive"].includes(s.block);
export function breathIn(s, sub, t){
  if (!byBreath(s) || s.seq.length<2) return null;
  const q=s.seq[sub], b=breathAt(q, t);
  /* box breathing: you sit still, so its breaths sound like the ones you stay in a pose for */
  if (b && s.block==="arrive") b.move=false;
  return b || (q.label==="Hold" && s.seq.some(x=>breathAt(x, 0)) ? {still:true} : null);
}
