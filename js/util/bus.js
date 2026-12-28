/* A tiny event bus. Lower layers announce what happened; the screens above them listen.
   That keeps the timer from having to know about the sheets, and the sheets about the home screen.

   state:changed        saved state changed in a way the home screen shows
   step:started         the running session moved to a step, and it's under way
   set:ended            a set's last rep is done (its sheet is up)
   player:stopped       the timer stopped (finished, or left)
   session:finished     {entry, partial, mins, type, whoop, tracks}
   session:left         left without logging
   tab:show             a tab's id: a screen asks to switch tabs (an off tile on Today opens Settings)
   whoop:synced         the app's WHOOP sync just ran (the WHOOP workouts with no session look again)
   store:failed         the error's name: saving to the phone failed (storage full?), so warn
   (Where the running session stops to ask you something isn't an event: see player/decisions.js.) */
const subs = {};
export const on = (ev, fn) => { (subs[ev] = subs[ev] || []).push(fn); };
export const emit = (ev, data) => { (subs[ev] || []).forEach(fn => fn(data)); };
