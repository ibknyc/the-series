/* The park stairs, decided as you go: whether to offer another climb of the back stairs, and whether to
   offer to end the stair 4×4 early. The player asks; these say whether to. */
import { STAIR_LOOP, AGAIN, HILL } from "../data/cardio.js";
import { legsLoaded } from "./recovery.js";

/* "Again?" at the top of the back stairs. soFar = seconds since the loop started, left = the planned time
   still to go in it, cost = the walk down and the climb, lastWalk = how long the walk down before this
   climb took (none on the first visit).
   Not on loaded legs: walking down stairs on tired quads is how knees get hurt. Not once the walk down
   took over 2 minutes: you're no longer recovering between climbs. Then only while the loop still ends
   inside 45 minutes. push = the loop would still be under 35, so another climb is the better call. */
export function againOffer({soFar, left, cost, lastWalk}){
  if (legsLoaded() || lastWalk > AGAIN.walkMax) return null;
  const end = soFar + left + cost;
  return end <= STAIR_LOOP.max ? {end, push: end < STAIR_LOOP.min} : null;
}
/* the stair 4×4: offer to end at the start of a round once the back stairs took over 85 s */
export const stopOffer = split => split > HILL.stopSplit;
