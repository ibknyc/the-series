/* Decision points: where the running session stops to ask you something.
   A decision is due either when a step ends (a set's reps, a machine's numbers, a best hold,
   "again?" at the top of the back stairs, the stair 4×4 stop rule) or before a step starts
   (the cool-down offer, ride or jog). Each sheet registers its own kind; session.js asks the
   registry at those two moments and nothing else needs to know the kinds.

     when     "start" | "end"
     order    checked lowest first, when more than one could apply
     applies  (step, i) => is it due here?
     ask      (i) => open the sheet. The sheet carries on with continueTo() when you answer.
     away     what happens while you're away (the phone froze the app and it's catching up):
              "ask"      stop there and ask anyway (a finished set needs you)
              a function handle it without you; return true if it changed the step list
              absent     carry on as if you'd said nothing */
const AT = {start:[], end:[]};

export function decision(kind, d){
  AT[d.when] = AT[d.when].filter(x=>x.kind!==kind).concat([{kind, ...d}]).sort((a,b)=>(a.order||0)-(b.order||0));
}
export const due = (when, steps, i) => (steps[i] && AT[when].find(d=>d.applies(steps[i], i))) || null;
