/* build(options) -> the session, as a flat list of steps. Pure: same options, same session. */
import { makeContext } from "./context.js";
import { exerciseKit } from "./exercises.js";
import { strengthBlocks } from "./strength.js";
import { mixSession, yogaSession, strengthSession, cardioSession, fullSession, quickSession } from "./sessions.js";
import { addBalance } from "./balance.js";
import { standingSwaps } from "./plan-edit.js";

const SESSIONS = {mix: mixSession, yoga: yogaSession, strength: strengthSession, cardio: cardioSession, full: fullSession, quick: quickSession};

/* o.quick: {kind, mins}, for a quick session.
   o.swaps: exercises you always want in place of others (plan-edit.js).
   o.finisher: {kind:"own"|"ivl"|"none", mins}, in place of the home finisher's bursts.
   o.balance: movement patterns to add a short block for, if today's session doesn't cover them */
export function build(o){
  const c = makeContext(o), kit = exerciseKit(c), d = {...c, ...kit, ...strengthBlocks(c, kit)};
  const steps = (SESSIONS[o.type] || fullSession)(d);
  const all = o.balance && o.balance.length && !c.R && o.type!=="quick" ? addBalance(steps, d, o.balance) : steps;
  return o.swaps ? standingSwaps(all, o.swaps) : all;
}
