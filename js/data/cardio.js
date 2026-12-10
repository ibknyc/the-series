/* Cardio machines and modes, the interval shape for each, Peloton classes, and the park stair route. */
export const CARDIO = {
  rower:     {name:"Rower",          a:"rowcatch",b:"rowfinish",tempo:2.4, gym:1},
  elliptical:{name:"Elliptical",     a:"ellipA",  b:"ellipB",   tempo:2.0, gym:1},
  arc:       {name:"Arc Trainer",    a:"ellipA",  b:"ellipB",   tempo:1.7, gym:1},
  gymbike:   {name:"Gym bike",       a:"bikeA",   b:"bikeB",    tempo:1.8, gym:1},
  climber:   {name:"Ladder climber", a:"climbA",  b:"climbB",   tempo:2.4, gym:1},
  tread:     {name:"Treadmill",      a:"runA",    b:"runB",     tempo:1.6, gym:1},
  run:       {name:"Running",        a:"runA",    b:"runB",     tempo:1.6, gym:0},
  stairs:    {name:"Park stairs",    a:"stairA",  b:"stairB",   tempo:1.5, gym:0},
  peloton:   {name:"Peloton",        a:"bikeA",   b:"bikeB",    tempo:1.8, gym:0},
  outbike:   {name:"Bike ride",      a:"bikeA",   b:"bikeB",    tempo:1.8, gym:0},
  rope:      {name:"Jump rope",      a:"ropeA",   b:"ropeB",    tempo:0.9, gym:0},
  citibike:  {name:"Citi Bike",      a:"bikeA",   b:"bikeB",    tempo:1.8, gym:0},
  walk:      {name:"Walking",        a:"runA",    b:"runB",     tempo:2.6, gym:0}
};
export const MNAME = k => (CARDIO[k]||{}).name || k;

/* the order cardio rotates in, per location */
export const ROTATION = {
  gym:  ["rower","arc","elliptical","gymbike","climber","tread"],
  home: ["run","stairs","peloton","outbike","rope"]
};
/* Gym machines that get the heart rate to zone 4-5. The intervals rotate through these only:
   the bike, elliptical and rower never got there (Oct 14 - Nov 9 sessions against WHOOP). */
export const HARD_GYM = ["arc","climber"];
/* the order the "Today's cardio" chips show in at home */
export const PICK_ORDER = ["stairs","peloton","run","outbike","rope"];
/* the park stairs come two ways: the stair loop ("stairs") and the stair 4×4 on the hill */
export const X4 = "stair4x4", PARK = ["stairs", X4];
/* what Swap offers mid-session. The stair route can't be swapped into from the living room. */
export const SWAP_POOL = {
  gym:  ["rower","arc","elliptical","gymbike","climber","tread"],
  home: ["run","peloton","outbike","rope"]
};

/* Peloton classes you actually ride. zones = Power Zones targeted. */
export const PCLASS = {
  pz:    {name:"Power Zone",           zones:[3,4,5], zoneLab:"PZ 3–5", tempo:.6,  label:"Ride the zones", cue:"Hold each zone the instructor calls. Zone 4 should feel hard but steady; don't overshoot the first efforts."},
  pzend: {name:"Power Zone Endurance", zones:[2,3],   zoneLab:"PZ 2–3", tempo:.85, label:"Steady",         cue:"Most of it in Zone 2, a little Zone 3. It should feel too easy. That's the point: this is the aerobic base."},
  pzmax: {name:"Power Zone Max",       zones:[5,6,7], zoneLab:"PZ 5–7", tempo:.5,  label:"Max efforts",    cue:"Short, all-out efforts with real recovery. Only on green days, never the day after legs."},
  ivl:   {name:"Intervals",            zones:[4,5,6], zoneLab:"Hard/easy", tempo:.55, label:"Intervals",   cue:"Hard means hard. Recover fully between efforts so the next one is just as strong."},
  climb: {name:"Climb",                zones:[3,4,5], zoneLab:"Climbs", tempo:.8,  label:"Climb",          legDay:true, cue:"Long climbs at heavy resistance, 60–80 rpm. Stay seated unless the instructor calls a stand, and keep the pedal stroke smooth. Best two or more days after a leg day; the day after legs still works, at about 15% less output."},
  x4:    {name:"4×4 free ride",        zones:[],      zoneLab:"4×4",    tempo:.55, label:"4×4",            mins:[43],
          plan:{warm:600, rounds:4, work:240, easy:180, cool:300, hard:[105,110], z45:[3, 3.5]},
          cue:"Just Ride, timed by the app. 10 minutes easy, then 4 rounds: 4 minutes hard at 80–90 rpm, 3 minutes easy at about 30% resistance. Heart rate should pass 160 by minute 2 of each hard round and fall back to 110–130 in the easy minutes. 5 minutes easy to finish."},
  free:  {name:"Free ride",            zones:[2],     zoneLab:"PZ 2",   tempo:.9,  label:"Steady",         cue:"Your own pace, Zone 2: you could hold a conversation."},
  low:   {name:"Low impact",           zones:[1,2],   zoneLab:"PZ 1–2", tempo:1,   label:"Easy",           cue:"Recovery ride. Light resistance, easy legs. It should leave you fresher than you started."},
  ftp:   {name:"FTP test",             zones:[],      zoneLab:"Test",   tempo:.5,  label:"All-out 20",     mins:[20], cue:"Take the FTP warm-up first. Start the 20 minutes a little under what you think you can hold, build, empty it in the last 3 minutes. Your FTP is 95% of your average output."}
};
/* class lengths to pick from, unless the class sets its own */
export const PCLASS_MINS = [20,30,45,60];
export const PZ_PCT = {1:[0,55],2:[56,75],3:[76,90],4:[91,105],5:[106,120],6:[121,150],7:[151,999]};

/* Interval shape per machine. 30-second bursts never got the heart rate past zone 3 (Oct 14, Oct 20),
   so the work bouts are long enough for it to catch up. Rounds grow by phase; green adds one. */
export const IVL = {
  arc:       {work:120, easy:60, r:[3,4,5,6], cue:"Crank the incline or resistance, not just the speed."},
  elliptical:{work:120, easy:60, r:[3,4,5,6], cue:"Resistance up a few levels for the hard part."},
  climber:   {work:120, easy:60, r:[3,4,5,6], cue:"Steady rungs, full reach. Pick a pace you can hold for the whole two minutes."},
  gymbike:   {work:60,  easy:60, r:[5,6,7,8], cue:"Resistance up, cadence high. Sit tall."},
  tread:     {work:120, easy:60, r:[3,4,5,6], cue:"Hard = fast run or a steep incline walk. Easy = walk."},
  rower:     {work:60,  easy:60, r:[4,5,6,7], cue:"Legs first, then lean, then pull."},
  peloton:   {work:60,  easy:60, r:[5,6,7,8], cue:"Resistance up, cadence high."},
  outbike:   {work:60,  easy:60, r:[5,6,7,8], cue:"Pick a hill or a long straight."},
  run:       {work:120, easy:60, r:[3,4,5,6], cue:"Hard is a tempo push, easy is a jog, not a stop."},
  rope:      {work:30,  easy:30, r:[6,7,8,9], cue:""}
};

/* Prospect Park, around Lookout Hill. Four sets of stairs: front (by Center Dr),
   back (the long one), hidden (by the Maryland Monument), small (north side).
   Up the stairs, down the paths, never down the stairs. The small stairs are the hub:
   every top has a path down to them, and from their top you can jog to any other stair.
   So the loop is big stair, path down, small stairs, path over, next big stair.
   o.stairN = stair sessions already done in this phase: each adds 2 reps, up to +6. */
/* starting guesses = your Oct 17 times. down = top of that stair to the small stairs, over = small stairs to that stair. */
export const STAIRS = {
  front: {name:"Front stairs",  t:55,  cue:"Find a rhythm, don't sprint it.", down:150, over:145},
  back:  {name:"Back stairs",   t:85,  cue:"The long one. Steady rhythm, short steps, eyes a few steps ahead. Drive through the whole foot.", down:160, over:190},
  hidden:{name:"Hidden stairs", t:45,  cue:"Quick feet all the way up.", down:45, over:340}
};
/* The loop, first climb to last, should take 35-45 minutes. The back stairs go once a loop; "Again?" at the
   top is offered only while the loop will still end inside this. (Nov 28 started with three extra back-stair
   climbs and ran too long.) */
export const STAIR_LOOP = {min:35*60, max:45*60};
/* repeats on one visit to the back stairs: at most this many extra climbs, and none once the walk back
   down takes over 2 minutes (you're no longer recovering between them) */
export const AGAIN = {max:2, walk:70, walkMax:120};
/* between climbs, without live heart rate */
export const RECOVER_CUE = "Walk until you can say a full sentence, then jog.";

/* The stair 4×4 on Lookout Hill. Each round starts with a tap at the bottom of the back stairs and runs on
   the clock: 4 minutes hard (back stairs up at a hard, steady effort, then the hill circuit), then 3 minutes
   walking back to the bottom. On Nov 28 the running between stairs let the heart rate fall to 112 early on
   and held it at 150-160 later, with only 8:20 in zones 4-5. Here every minute is work or recovery.
   Lengths from the AllTrails scale bar, about ±15%: back stairs ~105 m, flight to the summit ~30 m,
   link stairs ~50 m, summit loop ~140 m, meadow loop ~205 m. */
export const HILL = {
  hard:240, rec:180, rounds:{green:4, yellow:3},
  /* the back stairs took 65-76 s at this effort on Nov 28; slower than this and the round isn't doing its job */
  stopSplit:85,
  tour:{t:420, cue:"Easy. Jog to the front stairs and go up, jog the meadow loop, walk up the link stairs to the summit, walk down the back stairs. Under 141, or able to talk. Tap at the bottom of the back stairs."},
  route:{name:"Hill circuit", cue:"Back stairs hard and steady, not a sprint: aim for 158–168. Tap at the top. Then the flight to the summit, the link stairs down to the meadow (controlled), the meadow loop, the link stairs up, and the summit loop. Link stairs unsafe on tired legs, wet, or getting dark: summit loops instead until 4:00."},
  tips:[{at:5, text:"Hard and steady up the stairs, not a sprint."}, {at:90, text:"Zone 4 is breathing hard, three or four words at a time."}, {at:120, text:"Halfway."}],
  recCue:"Walk down the flight and the back stairs, then keep walking at the bottom until the time's up.",
  atRest:"Bottom of the stairs, tap to go.",
  /* the same directions as a few short lines, big on the run screen, since the cues above don't fit there
     and can't be read mid-climb. A round's first line lasts until the tap at the top of the back stairs. */
  lines:{
    tour:["Front stairs up","Meadow loop","Link stairs up to the summit","Walk down the back stairs","Tap at the bottom"],
    round:["Back stairs hard, aim 158+","Flight up to the summit","Link stairs down, meadow loop","Link stairs up, summit loop","Keep moving till 4:00"],
    roundAlt:"Wet, dark or legs gone: summit loops instead",
    rec:["Walk down to the bottom","Keep walking there","Go at 0:00"]
  },
  /* what the WHOOP graph should show in zones 4-5, per round: 12-14 minutes over 4 rounds */
  z45:[3, 3.5]
};

/* what the machine's screen reports, and what its level control is called */
export const UNITS = ["m","km","mi","kJ","avg W","kcal","floors"];
export const DEF_UNIT = {rower:"m", gymbike:"mi", peloton:"kJ", outbike:"mi", elliptical:"mi", arc:"kcal", climber:"floors", tread:"mi", run:"mi", rope:"kcal"};
export const LEVEL_LAB = {rower:"Damper", tread:"Incline %", run:"", rope:"", outbike:"", arc:"Level · incline", peloton:"Resistance"};

/* the WHOOP activity each machine maps to */
export const WHOOP_NAME = {rower:"Rowing", elliptical:"Elliptical", arc:"Elliptical", gymbike:"Spin", peloton:"Spin", outbike:"Cycling", tread:"Running", run:"Running", rope:"Jumping Rope", climber:"Stairmaster"};

/* Live heart rate (util/heartRate.js), in the bands the stair cues use (from the Nov 28 WHOOP data):
   under 130 recovered for the next round, under 141 easy enough to talk, 156-170 the hard target, over
   170 ease off. "to" is the top of each band. */
export const HR_BANDS = [
  {to:130, pace:"rest",   label:"Under 130: recovered"},
  {to:141, pace:"easy",   label:"Under 141: easy, able to talk"},
  {to:156, pace:"steady", label:"141–155: steady"},
  {to:171, pace:"hard",   label:"156–170: hard, the 4×4 target"},
  {to:999, pace:"hard",   label:"Over 170: ease off"}
];
export const hrBand = bpm => HR_BANDS.find(b=>bpm<b.to);
