# The Series: working rules

## How to build

- Build cleanly and modularly, with proper architecture and separation of concerns.
- Never bolt a feature on just because it was asked for. Fit it into the structure where it belongs.
- If a feature can't be built naturally in the current structure and a refactor would be the right way to do it, **stop before writing code** and say so: what the refactor is, why, and what it costs. Wait for a decision.

## How it's put together

Plain files, no build step: `index.html` loads `js/main.js` as an ES module, and the browser loads the rest.
Each folder is a layer. A file imports from its own folder or from a layer below, never above
(`tools/check.mjs` enforces this). Lower layers tell upper ones what happened through `js/util/bus.js`.

| Layer | What lives there |
|---|---|
| `js/util/` | Dates, formatting, DOM helpers, the event bus, which screen is showing. |
| `js/data/` | Fixed content: poses, phases and gates, cardio machines and the stair route, exercise stages and form cues. |
| `js/engine/` | Builds a session from options. Pure: no saved state, no screen. `build.js` is the entry; `sessions.js` has one function per session type; `exercises.js` is the exercise library; `plan-edit.js` changes a running session (swap, drop, reorder). |
| `js/store.js` | Saved state (`st`), load/save, migrations, the in-progress session. |
| `js/progress/` | Rules that read history to decide what's next: today's options, weights and estimates, set advice, stages, hold targets, recovery, Peloton class, end-of-session review. |
| `js/log/` | Session entries and the set/cardio rows that get exported. |
| `js/export/` | CSV, zip, the export tables, backup. |
| `js/sync/` | Data from outside services: WHOOP's numbers onto your sessions, through the sync server in `worker/`; the weather at the park. |
| `js/player/` | The running session: the clock and step-to-step flow (`session.js`), the figure (`figure.js` draws it, `body.js` is its shapes), where the breath is (`breath.js`, which the ring and the sounds both follow), sound, the camera (`camera.js`) and filming a set with it (`filming.js`), what the step shows (`view.js`, `runView.js` for cardio steps, `liftView.js` for sets and the rests between rounds), the sheets, the buttons. |
| `js/ui/` | The home screen, one file per section, and the done screen. `home.js` redraws all of it on `state:changed`. |
| `css/` | `tokens`, `controls`, then one file per screen (`ring.css` is the clock the player's views share). The colors, the three fonts and what each is for are in `tokens`. `buttons.css` comes last: every button is a mint pill, a glass pill or quiet words, so a new kind of button goes in one of its lists. |

Where things go:
- A new exercise: `engine/exercises.js`, then the slot that uses it in `engine/strength.js`. Stages or form cues for it: `data/guide.js` (`GUIDE`, `CUES`). Its weight ratio: `progress/weights.js`. The muscles it works: `data/muscles.js`, which lights them on the figure (`check.mjs` fails without it).
- A new session type: a function in `engine/sessions.js`, registered in `engine/build.js`, listed in `data/catalog.js`.
- A new rule about what to do next: `js/progress/`. It reads `st`; the engine gets the result as an option.
- The home screen has three tabs (`ui/tabs.js`): Today, Progress, Settings. A new section: markup inside the tab it belongs to in `index.html`, a file in `js/ui/` with `render…` and `init…`, called from `ui/home.js` and `main.js`. Today is picks, the week, then the session in folds: what's only for today goes in its "Change today" fold (`#adjBody`), except workout A or B, beside the session's name, a setting in Settings, history in Progress. Few words, nothing under 15px: it's read from 5 feet away.
- Something you can pick for today (a tile): an entry in `data/options.js`. How it ranks as a suggestion, and its reason: `progress/suggest.js`.
- A quick session (5 or 10 minutes, started from Today's Quick row): an entry in `QUICK` in `data/options.js`, what it holds in `quickSession()`. It's logged as type `quick` and `workouts()` in `store.js` leaves it out, so use that, not `realLog()`, for anything that counts the day's workouts.
- A movement pattern the week should include: `data/patterns.js`; the exercises that cover it in `engine/balance.js`.
- Every sheet works the same way: a title, only what there is to set, one green button, last. An × when you can just go back (`closer()`), no "never mind", no text links, no explaining. Anything that changes the plan is in Swap (`player/swapSheet.js`), not on another sheet.
- A new sheet in the player: markup inside `#sheet` in `index.html`, a part in `sheetParts()` (`player/sheet.js`), and its own file in `js/player/`.
- A place where the running session stops to ask (before a step starts, or as one ends): `decision()` in that sheet's file (`player/decisions.js`). Whether to ask, if it reads history: `js/progress/`.
- A change to a running session that has to survive the phone killing the app: an op in `applyEdit()` (`engine/plan-edit.js`), made with `edit()` (`player/session.js`), which keeps it with the live record and replays it on resume.

`worker/` is not part of the app: it's the WHOOP sync server, a Cloudflare Worker (see its `src/index.js`). The app knows it only by its address in `data/whoop.js`.

Dumbbells: `useDb` in `engine/context.js` is the one answer to "are there any today" (the switch in Settings at home, the "Bench + dumbbells" chip at the gym). A move that can go without one says so in its cue too (`db()` in `exercises.js`); `check.mjs` fails if one gets through.

## Shipping

- Bump `APP_VER` in `js/version.js` and `CACHE` in `sw.js` together on every release. Versions are numbered 1.0x since Dec 29 2026 (v100 became 1.0, v102 became 1.02): the next is 1.03, not v103.
- Every file the app loads must be in `ASSETS` in `sw.js`. The service worker caches each version whole, so a missing file means that file never loads.
- Run `node tools/check.mjs` before pushing. It checks the two rules above, the layer rule, and that the engine still builds the same sessions. If you changed sessions on purpose, run it with `--accept` and commit the new `tools/engine.hash`.
- Test in a phone-sized browser before pushing: a full session of each affected type, no console errors. The tests are in `tools/test/` (see below).
- Commit and push to `main`; the hosted app updates from the repo, and the user taps Force update.
- Never change how saved data (localStorage `the-series-v1`) is shaped without a migration in `js/store.js` that keeps existing history.

## Tests

`tools/test/` runs the app in Chromium at his phone's size with made-up data (the repo is public: no real training data in it). `pip install playwright pillow && playwright install chromium`, then from the repo root:

| Run | What it checks |
|---|---|
| `python3 tools/test/sessions.py [names]` | Whole sessions, start to finish: gym, home, yoga, mix, stair and Peloton 4x4, and the six quick ones. |
| `python3 tools/test/lifting.py` | The set sheet and Swap: what's logged, 0 reps, a swap on a rest, +15s, picking a killed session back up. |
| `python3 tools/test/nodb.py` | Dumbbells off, by the switch at home and the bench chip at the gym: the plan changes at once and the session has none. |
| `python3 tools/test/ab.py` | Workout A or B, at home and at the gym: both to pick from, the session is the one picked, next time it's the other. |
| `python3 tools/test/clock.py` | The ring only goes clockwise, a new lap for each phase; halfway sounds once, on time; the breath; in and out by turns at one pace; the ticks at Start; a stall and time away. |
| `python3 tools/test/layout.py` | The ring stays one size, no text runs over, no figure is cut off. After any change to the player's look. |
| `python3 tools/test/screens.py` | One picture of the main screens, `tools/test/out/screens.png`. Look at it before pushing a visual change. |
| `python3 tools/test/filmset.py` | Filming a set, with a made-up camera: in frame, the count, the clip, watching it back, saving, the last set, a refused camera. |
| `python3 tools/test/film.py` | The camera test page, with a made-up camera. |
| `node tools/test/sounds.mjs` | Each sound's length and loudness, and a .wav of each to listen to. |

They can't say how an iPhone behaves: sound, the camera and the screen's edges need his phone. A change to a sheet's ids or buttons usually needs a change here too.

## Settled: don't reopen without being asked

- One look, no choice of looks (v98, his spec, Dec 28): near-black, frosted glass and hairlines. **Mint** (`--accent-mint`) is only the one thing to press on a screen, the clock while you work, progress that's good, and small status dots. **Ice** (`--accent-ice`) is a number to read, rest, and what's picked. Red only hard, stop or filming. No royal blue, bright green, solid navy cards, gold, orange or magenta.
- Newsreader for a screen's title, the day and a move's name; IBM Plex Sans for the rest; IBM Plex Mono for numbers on Progress and in Settings. Nothing heavier than 500: what matters more is serif, bigger or ice, not bolder.
- Back, Pause, the sound and End are quiet words, no boxes. Today has no Start bar: Start is in the card with today's session. Options off in Settings are one line, not tiles.
- The ring is the clock: big, thin line, one size within a view. It only goes clockwise: each phase is a new lap in its own color (ice rest, white 3-2-1, mint work) over the last one, dimmed. In a flow the thin line is one lap a breath, in then out. Never back and forth. The figure is the sculpted one with its working muscles lit.
- Sounds, picked by ear Dec 25: plain steady notes. 3-2-1 and GO are the first set's; halfway is two soft notes, higher then lower; the end of a set is three small steps down; the breath is a long low bell, higher in, lower out, as long as the breath; a breath you stay in a pose for is the same an octave up and lighter, so moving and staying sound different (1.03). No sirens (sliding notes) and no waves (hiss). 3-2-1 is quick (`BEAT`).
- Breath: one pace, 4.6 s in, a still silent half second, 4.6 s out, a still silent half second (4 and no pauses until 1.03; 1 s pauses in 1.04), with each breath sound fading in over about 0.4 s and out over about 1.3 s (1.05). Box breathing and the cool-down's moving stretches stay 4 s, no pause. Every flow and standing pose starts on an in and ends on an out, so it alternates throughout; box breathing sounds the in and the out, not the holds; long holds (pigeon, savasana) stay quiet. No end-of-step beeps over a breath.
- A gap in the clock with the app in view is the phone stalling: carry on from where it stopped. Out of sight, or on a ride, catch up.
- The 3-2-1 is one sound (`count` in `player/audio.js`), started on 3, so no beep can drop out; only a count picked up part way beeps number by number.
- Halfway sounds on every set and timed hold (`halfAt()` in `engine/steps.js`). No beeps during capoeira moves, only the count in and out.
- The cool-down offer always has an easy ride before the stretches, when there's a bike. It's logged, and asks for no numbers.
- One spacing scale (`--s-4` to `--s-48`) and one set of type sizes (`--t-…`), in `tokens.css`: no loose px for either. Nothing under 15px anywhere he reads, and every control is at least 44px (`--tap`).
- A rest: the countdown has the ring (with the figure when there's something to do), the next lift leads the card under it, and +15s is where the sound button was.
- Few words. No trivia, no explaining, no underlined links, no second button for something Swap or Next already does.
- Today: today's session in a card, four others two by two, the rest under a line, never on another page; the week above the session; exercises in folds by type.
- Filming: the button is in the cue card. The clock waits while you get in frame, then 10 seconds to walk back; it records from just before GO to the set's end, never the microphone. The clip comes up on the rest, and is kept nowhere but Photos.
- Quick sessions don't jump and never count as the day's workout.
- No screen for editing past sessions: a wrong one is fixed with a one-off migration.
- Glute bridges stay out of gym machine circuits, and the Cossack squat stays out. The rower is for warm-ups and cool-downs, not hard intervals.
