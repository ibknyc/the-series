/* ---------- Exercise guide ----------
   s = three stages: 1 easier, 2 as planned, 3 harder. You pick your stage on the player;
       it's remembered per exercise and logged with every set.
   f = facts, for moves that don't really scale. One shows per session, rotating. */
export const GUIDE = {
  /* legs */
  "Air squats":            {s:["Box squat: sit to a chair, stand straight up","Full depth, heels down, chest up","Pause squat: 2 seconds at the bottom"]},
  "Slow air squat":        {s:["Squat to a chair, 3 seconds down","3 seconds down, 1 up, full depth","Add a 3-second hold at the bottom"]},
  "Squat jumps":           {s:["Squat to a calf raise, no jump","Squat jump, land soft and quiet","Tuck jump: knees to chest"]},
  "Finisher: fast air squats":{s:["Half depth, quick tempo","Full depth, quick tempo","Squat jumps"]},
  "Finisher: squat jumps": {s:["Fast air squats","Squat jumps, soft landings","Tuck jumps"]},
  "Front-rack DB squat":   {s:["Goblet squat, one bell at your chest","Two bells racked on the shoulders","3-second lowering, or a 2-second pause at the bottom"]},
  "Leg press":             {s:["Lighter, 3 seconds down","Full range, 2–3 reps in reserve","Single-leg press, each side"]},
  "Back squat":            {s:["Goblet squat to the same depth","Back squat, safeties set","Pause squat: 2 seconds in the hole"]},
  "Smith squat":           {s:["Smith box squat to a bench","Smith squat, feet slightly forward","2-second pause at the bottom"]},
  "Split squat":           {s:["Hold a wall or rail, shorter range","Back knee straight down to the floor","Front foot raised on a plate or step"]},
  "Split squats":          {s:["Hold the rail, shorter range","Back knee straight down to the ground","Front foot up on the first step"]},
  "Bulgarian split squat": {s:["Split squat, back foot on the floor","Back foot on the couch or bench","3-second lowering, or hold a bell"]},
  "Reverse lunge, knee drive":{s:["Reverse lunge, hand on a wall, no knee drive","Lunge back, drive the knee to hip height","Knee drive into a small hop"]},
  "Walking lunges":        {s:["Static lunges, stay in place","Long steps, back knee kisses the floor","1-second pause at the bottom of every step"]},
  "Skater squat":          {s:["Hold a doorframe, shallow range","Back knee down to a cushion","Back knee to the floor, no hands"]},
  "Lateral lunge":         {s:["Shorter step, hand on a chair","Full step, sit back over the foot","Lunge, then balance on the standing leg"]},
  "Lateral lunge, knee drive":{s:["Fingertips on a wall for the knee drive","No hands, pause at the top","Slow 3-second sit, or a heavier bell"]},
  "TRX pistol squat":      {s:["Both feet: TRX squat","Pistol, straps for balance","Pistol, straps only on the way up"]},
  /* hinge */
  "Single-leg RDL":        {s:["Kickstand: back toes stay on the floor","Free leg floats back, bell close","2-second pause at the bottom, or go heavier"]},
  "B-stance RDL":          {s:["Regular RDL, both feet flat","Kickstand stance, most weight on the front leg","Single-leg RDL"]},
  "Dumbbell RDL":          {s:["Shorter range: bells to the knees","Bells to mid-shin, flat back","3-second lowering"]},
  "Romanian deadlift":     {s:["Shorter range: bells to the knees","Bells to mid-shin, flat back","3-second lowering"]},
  "Barbell RDL":           {s:["Dumbbell RDL","Bar to mid-shin, against your legs","Pause just below the knee"]},
  "Smith RDL":             {s:["Lighter, to the knees","Bar to mid-shin on the rail","3-second lowering"]},
  "Deadlift":              {s:["Block pulls: bar raised a few inches","Deadlift from the floor, reset each rep","Pause 1 inch off the floor"]},
  "Hip hinge":             {s:["Hands on hips, small range","Hips back to a full hamstring stretch","Single-leg hinge"]},
  "Glute bridge":          {s:["Lift and lower, no hold","Squeeze 1 second at the top","Single-leg bridge"]},
  "Cable woodchop":        {s:["Lighter, half the turn","High to low, hips and chest turning together","Pause a beat at the bottom, 3 seconds back up"]},
  "Pallof press":          {s:["Lighter, short press","Press out, hold a beat","Hold 5 seconds out, or half-kneeling"]},
  "Dumbbell woodchop":     {s:["Lighter bell, half the turn","Over the shoulder to the opposite hip","Pause at the bottom, 3 seconds back up"]},
  "Standing woodchop":     {f:["Rotation strength is what turns a ginga into an armada: the kick comes from the trunk.","Turn the hips and chest together, so the lower back doesn't twist on its own.","Slow on the way back: that's where the control is built."]},
  "Landmine press":        {s:["Two hands on the bar end","One arm, staggered stance","Half-kneeling, one arm"]},
  "Leg curl":              {s:["Lighter, 3 seconds back out","Full curl, 2-second return","Curl with both, lower with one leg"]},
  "Cable pull-through":    {s:["Lighter, pause at the hinge","Hips back, drive through","Staggered stance, most weight on the front leg"]},
  "Assisted pull-up":      {s:["More help, 3 seconds down","Dead hang to chin over the bar","Pause 2 seconds at the top"]},
  "Assisted dip":          {s:["More help, half depth","Shoulders to elbow height","3 seconds down"]},
  "Dumbbell hip thrust":   {s:["Glute bridge on the floor","Shoulders on the bench, bell across the hips","3-second hold at the top"]},
  "TRX hamstring curl":    {s:["Heels in the straps, hold the bridge","Hips up, curl the heels in","Single-leg curl"]},
  /* push */
  "Push-ups":              {s:["Hands on a bench or the couch","Full push-ups, body in one line","Feet raised, or 3 seconds down"]},
  "Incline push-ups":      {s:["Higher wall, more upright","Hands on the wall at the top","Full push-ups on the landing"]},
  "Pike push-up":          {s:["Hands close to the feet, small range","Hips high, head toward the floor","Feet up on a bench"]},
  "TRX push-up":           {s:["Push-ups on the floor","Feet in the cradles","Add a knee tuck after each rep"]},
  "Floor press":           {s:["Lighter bells, pause on the floor","Elbows touch, press straight up","Single-arm floor press"]},
  "Dumbbell press":        {s:["Floor press","Full range on the bench","3-second lowering"]},
  "Dumbbell bench press":  {s:["Floor press","Full range on the bench","3-second lowering, or one arm at a time"]},
  "Incline dumbbell press":{s:["Lower incline, about 15°","Bench at 30°","1-second pause at the bottom"]},
  "Bench press":           {s:["Dumbbell bench press","Bar to mid-chest, safeties set","1-second pause on the chest"]},
  "Smith bench press":     {s:["Lighter and slower","Bar to mid-chest","1-second pause on the chest"]},
  "Overhead press":        {s:["Seated dumbbell press","Standing press, glutes tight","3-second lowering"]},
  "Smith overhead press":  {s:["Seated, lighter","Seated or standing under the rail","3-second lowering"]},
  "Single-arm press":      {s:["Seated, back supported","Standing, ribs down","Half-kneeling, same side knee down"]},
  "Dumbbell overhead press":{s:["Seated, back supported","Standing, glutes tight","3-second lowering"]},
  /* pull */
  "Single-arm row":        {s:["Hand and knee on a bench","Hand on your knee, flat back","1-second squeeze at the top"]},
  "Dumbbell row":          {s:["Chest on an incline bench","Knee and hand on the bench","1-second squeeze at the top"]},
  "Backpack row":          {s:["Light pack, two hands","Loaded pack, one side at a time","Heavier pack, pause at the top"]},
  "Renegade row":          {s:["Knees down","Full plank, feet wide","Feet closer together"]},
  "Shoulder taps":         {s:["Knees down","Full plank, feet wide","Feet together, slow taps"]},
  "Lat pulldown":          {s:["Lighter, pause at the collarbone","Pull to the collarbone, elbows down","3-second return"]},
  "Seated cable row":      {s:["Lighter, 1-second pause","Pull to the belly button","Single-arm cable row"]},
  "Smith row":             {s:["Chest-supported dumbbell row","Hinged to 45°, pull to the ribs","Pause at the ribs"]},
  "Barbell row":           {s:["Chest-supported dumbbell row","Hinged to 45°, pull to the ribs","Pause at the ribs"]},
  "Pull-ups":              {s:["Jump up, lower for 3 seconds","Band-assisted or full pull-ups","Pause with your chin over the bar"]},
  "Wall squat":            {s:["Shallow, about 45° at the knee","About 70°: thighs halfway to parallel","90°: thighs parallel to the floor"]},
  "Dead hang":             {s:["Toes on a box, take some weight","Full dead hang","Active hang: shoulders pulled down, ribs in"]},
  "Leg swings":            {f:["Dynamic swings before kicks warm the hip through the exact range the kick uses.","Kick height comes from strong hip flexors as much as loose hamstrings.","Let each swing grow a little. Never force the top of the arc."]},
  "Meia lua de frente":    {s:["Hand on a wall, knee-height arc","Hip-height arc from ginga","Head-height arc, straight back into ginga"]},
  "Queixada":              {s:["Hand on a wall, knee height","Hip height from ginga","Head height, no pause"]},
  "Armada":                {s:["The spin only, no kick","Spin and kick at hip height","Full height, land straight back in ginga"]},
  "Esquiva baixa":         {s:["Hand on a chair, half depth","Chest to thigh, guard up","Straight from ginga, no pause"]},
  "Negativa to rolê":      {s:["Negativa, then walk the hands around","Roll over the hand, stay low","Continuous: negativa, rolê, ginga, other side"]},
  "Free hang":             {s:["Toes touching a box","Full dead hang","Active hang: pull the shoulders down"]},
  "TRX row":               {s:["Stand more upright","Feet walked in until it's hard","Single-arm TRX row"]},
  "TRX Y-fly":             {s:["More upright","Lean back, lift into a Y","Feet further forward, pause at the top"]},
  /* core */
  "TRX knee tuck":         {s:["Plank with feet in the cradles, just hold","Knee tucks","Pike: hips up, legs straight"]},
  "Bird dog":              {s:["Arm only, then leg only","Opposite arm and leg together","Hold each rep for 3 seconds"]},
  "Forearm plank":         {s:["Knees down","Forearm plank","Lift one foot, alternate"]},
  "Side plank":            {s:["Bottom knee down","Feet staggered, top foot in front","Feet stacked"]},
  "Boat":                  {s:["Hands behind the knees, knees bent","Knees bent, arms reaching forward","Legs straight"]},
  "Suitcase hold":         {s:["Lighter bell","Heaviest bell, stand tall","Suitcase march: walk with it"]},
  /* inversions and arm balance */
  "Crow attempts":         {s:["Toes stay down, rock the weight forward","Lift one foot, then the other","Both feet up, hold"]},
  "Crow":                  {s:["Lift one foot at a time","Both feet up, hold","Straighten the arms: crane"]},
  "Dolphin":               {s:["Knees bent, hips high","Legs straight, heels lifting","Walk the feet in closer"]},
  "Tucked headstand at the wall":{s:["Tripod: knees rest on the elbows","Tuck at the wall","Tuck away from the wall"]},
  "Headstand":             {s:["At the wall","Freestanding, tucked","Freestanding, legs straight"]},
  "Wall handstand":        {s:["Feet on the wall in an L","Chest to the wall, walk in","Toe taps off the wall"]},
  "L-handstand":           {s:["Feet on a box, hips over hands","Feet on the wall at hip height","Lift one leg to vertical"]},
  /* capoeira */
  "Ginga":                 {s:["Slow, footwork only","Full ginga, guard up","Lower and faster, add a feint"]},
  "Active rest: ginga":    {s:["Slow, footwork only","Full ginga, guard up","Lower and faster"]},
  "Cocorinha":             {s:["Hold a doorframe, partial depth","Full squat, heels down, guard up","Drop straight from ginga, no pause"]},
  "Esquiva lateral":       {s:["Hand on a chair","Hand to the floor","No hand, sink deeper"]},
  "Negativa":              {s:["Hand down, hips up","Hips low, leg long","Roll into rolê from it"]},
  "Aú prep":               {s:["Small hops, hips low","Hips over the hands","Bigger hops, land softly"]},
  "Aú":                    {s:["Hips low, legs bent","Cartwheel, eyes on the floor","Slow, legs straight"]},
  "Queda de rins":         {s:["Toes stay down","One foot lifted","Both feet up"]},
  /* conditioning */
  "Mountain climbers":     {s:["Hands on a bench or the couch","Hands on the floor, fast knees","Cross-body: knee to the opposite elbow"]},
  "Finisher: mountain climbers":{s:["Hands on a bench or the couch","Hands on the floor, fast knees","Cross-body: knee to the opposite elbow"]},
  "Finisher: burpees":     {s:["Step back, step in, no jump","Chest to the floor, jump at the top","Burpee with a tuck jump"]},
  "Finisher: skater hops": {s:["Side step, tap the foot behind","Hop, stick each landing","Bigger hop, touch the floor"]},
  "Active rest: jump rope":{s:["Easy bounce, both feet","Alternate feet like jogging","Double-unders, or high knees"]},
  "Active rest: high knees":{s:["Marching in place","Easy high knees","Fast high knees"]},
  /* stairs */
  "Front stairs":          {s:["Walk every step","Run, short steps","Two steps at a time"]},
  "Back stairs":           {s:["Walk every step","Run, short steps","Two steps at a time"]},
  "Hidden stairs":         {s:["Walk every step","Run, short steps","Two steps at a time"]},
  "Small stairs":          {s:["Walk them","Run them","Two at a time, or sprint"]},
  /* yoga and recovery: facts */
  "Box breathing":         {f:["Slow breathing, around six breaths a minute, tends to raise heart rate variability: the same HRV WHOOP tracks.","Long exhales stimulate the vagus nerve, which slows the heart. That's why the out-breath matters most.","The holds stretch each breath to 16 seconds. That's what makes it calming rather than just breathing."]},
  "Wrist prep":            {f:["Hand balances load your full bodyweight onto joints built for typing. Warm them before they carry you.","Press through the base of the index finger. It takes load off the wrist crease.","Limited wrist extension is what stops most people's crow and handstand, more than strength."]},
  "Cat and cow":           {f:["It moves the spine through flexion and extension, the two directions it spends all day not going.","Let the breath set the pace: the movement follows it, not the other way round.","A quick check-in: notice which part of your back doesn't want to move today."]},
  "Down dog":              {f:["Bend the knees as much as you need. A long spine matters more than straight legs.","It's a mild inversion: your heart sits above your head.","Pedaling the heels warms each calf and hamstring in turn before you settle."]},
  "Sun salutation A":      {f:["Ashtanga practice traditionally opens with five of these.","One breath per movement is what turns a set of stretches into a flow.","Chaturanga is the bottom of a push-up: elbows back along the ribs, not out."]},
  "Sun salutation B":      {f:["Chair pose and warrior 1 make Sun B much harder on the legs than Sun A.","Sun B is where yoga starts to raise the heart rate. Watch WHOOP during these rounds.","Keep the back heel down in warrior 1: that's where the hip flexor stretch comes from."]},
  "Warrior sequence":      {f:["Warrior 2 is a strength pose. Held for a minute, it loads the front quad hard.","The front knee tracks over the middle toes, not inside the big toe.","Fix your gaze over the front fingers. Steady eyes make for a steady body."]},
  "Low lunge and twist":   {f:["Opens the hip flexors that sitting shortens.","Twist from the ribs, not by cranking the neck.","Squeeze the back glute to deepen the hip stretch without forcing it."]},
  "Child's pose":          {f:["Knees wide opens the hips. Knees together rounds and stretches the back.","Breathe into the back of your ribs and feel them widen.","A real rest position, used between hard sequences in most yoga styles."]},
  "Legs up the wall":      {f:["A favorite after long runs: gravity helps drain the legs.","Fully passive. Let the floor and the wall do all the work.","A classic end-of-day pose to wind the nervous system down."]},
  "Lunge and reach":       {s:["Hands on the front knee, small twist","Sink, twist, reach up","Back knee off the floor"]},
  "Low lunge":             {s:["Hands on the front knee","Hips sinking, arms overhead","Reach back and hold the back foot"]},
  "Standing quad stretch": {s:["Hand on a wall, knee slightly forward","Knees together, hips tucked","Kneeling, back foot up a wall (couch stretch)"]},
  "Half split":            {s:["Hands on blocks, front knee soft","Leg straight, long back","Fold the chest to the shin"]},
  "Calf stretch at the wall": {s:["Short stance, gentle lean","Long stance, heel heavy","Heel hanging off a step"]},
  "Deep squat hold":       {s:["Heels on a rolled mat, holding a doorframe","Heels down, elbows pushing knees out","Shift side to side, one hand reaching up"]},
  "Child's pose, hands to one side": {s:["Knees together, small reach","Knees wide, hands walked far over","Top hand on a block to open the ribs"]},
  "Squat to fold":         {s:["Hold something, half depth","Full squat to straight-leg fold","Pause 2 breaths at each end"]},
  "Down dog, pedal the heels": {f:["The calf has two muscles: a straight knee stretches the upper one, a bent knee the lower.","Pedalling moves blood out of the lower legs after stairs or a ride.","Pressing the floor away takes the weight off your wrists."]},
  "Reach and fold":        {f:["Reaching overhead opens the front of the chest, which closes up over handlebars.","Let the head hang in the fold: the neck works all session too.","Bend the knees as much as you need. The fold is for the back of the legs, not the lower back."]},
  "Pigeon":                {f:["Targets the deep hip rotators, including the piriformis.","Square hips matter more than getting low.","Fold forward over the front shin to go deeper without forcing the knee."]},
  "Savasana":              {f:["The last pose and the hardest to do well: complete stillness.","Your heart rate usually drops several beats in the first minute.","This is where the body switches out of training mode. Don't skip it."]},
  "Seated forward fold":   {f:["Hinge from the hips. Rounding the back just stretches the spine.","Bend the knees and keep the chest on the thighs.","Hamstring flexibility comes from short holds over weeks, not one long hold."]},
  "Supine twist":          {f:["Rotates the upper back, which stiffens from desk work.","Keep both shoulders down and let the knees float.","Each exhale lets you sink a little further."]},
  "Breathe":               {f:["Hands on your head lifts the ribs so more air gets in.","How fast your heart rate drops between bursts is a fitness marker in its own right.","Breathe out longer than you breathe in. It brings the heart rate down faster."]},
  "Warm-up":               {f:["Five easy minutes warms the muscles, so they contract faster and with less strain.","You should still be able to talk in full sentences.","The rower warms legs, back and arms at once. That's why it opens the gym days."]},
  "Zone 2":                {f:["Zone 2 builds mitochondria, the part of your muscle cells that burns fat for fuel.","If you can't speak a full sentence, you're above zone 2.","Endurance athletes spend about 80% of their training time at this intensity."]},
  "Intervals":             {f:["Heart rate lags effort by 30–60 seconds. That's why 30-second bursts never got you past zone 3.","Intervals are what raise VO2 max, one of the strongest predictors of long-term health.","The last round should feel hardest but still controlled. If the form breaks, back off."]},
  "Flush":                 {f:["Easy movement clears out the byproducts of hard work faster than sitting still.","Let your heart rate fall to around 110 before you stop.","Going straight from intervals to stretching is a shock. This is the bridge."]},
  "Easy cardio":           {f:["On a red day, light movement helps recovery more than rest does.","Keep it conversational the whole way.","Zone 1 and 2 work still counts toward your weekly cardio."]}
};

/* ---------- Form cues ----------
   Short fixes from video reviews, shown big while you do the move: on a set, one cue per set in turn
   (set 1 shows cue 1, set 2 cue 2...), the next one on the rest before it, all of them with their detail on a
   tap. On a machine, a new one every minute. c = the cue on screen, d = the detail. Cues belong to the
   exercise, so they show wherever it appears, and a swap shows the new one's. Keyed by the exercise's name
   in the app, or a cardio machine's id (data/cardio.js). Rower, bench, squat and single-leg RDL are from
   the Dec 10 videos, the rest from earlier reviews. */
const CHOP = [
  {c:"Arms long", d:"Keep the arms nearly straight. The turn comes from the hips and torso, not the arms."},
  {c:"Pivot the back foot", d:"Back heel lifts and the hip turns with the chop."},
  {c:"Slow on the return", d:"About 2 seconds back to the start."}];
export const CUES = {
  rower: [
    {c:"Push 1, glide back 2", d:"Quick leg drive, then take twice as long sliding back. Same effort, rate drops from about 24 to about 20."},
    {c:"Chest tall at the catch", d:"Hinge forward from the hips to about 1 o'clock. Don't round the upper back or drop the head."},
    {c:"Hands past knees, then bend", d:"On the way back: arms out, lean forward, then let the knees rise."}],
  "Dumbbell bench press": [
    {c:"Elbows 45°, bells to mid-chest", d:"Tuck the elbows. Lower to the nipple line, not the top of the chest by the collarbone."},
    {c:"Knuckles up, wrists straight", d:"Stack the weight over the forearm. Don't let the wrists bend back at the top."},
    {c:"2 seconds down", d:"Control the lowering, then press up over the shoulders. Shoulder blades stay down and back."}],
  "Front-rack DB squat": [
    {c:"Elbows up, chest proud", d:"Keep the elbows forward and up so the bells stay on the shoulders. At the bottom the elbows drop and the upper back rounds."},
    {c:"3 seconds down", d:"Sit down slowly, then drive up. Now about 1 second down. At 35–40 lb, tempo is what makes it hard."},
    {c:"Brace, then sit", d:"Big breath and brace before each rep, so the low back doesn't round at the very bottom."}],
  "Single-leg RDL": [
    {c:"Eyes on the floor ahead", d:"Neck in line with the back. Look at a spot 3–4 ft ahead, not at your feet."},
    {c:"Bell close to the leg", d:"Slide the dumbbell down along the standing leg instead of letting it hang out in front."},
    {c:"Hips square to the floor", d:"Don't let the back hip open up as the leg goes back. Not yet checked on video."}],
  "Single-arm press": [
    {c:"2 seconds down", d:"Slow lowering every rep."},
    {c:"Elbow forward, down to the jaw", d:"Full range each rep, elbow in front of the body."},
    {c:"Stand tall, no lean", d:"Ribs down. Don't lean away from the weight."}],
  "Dumbbell overhead press": [
    {c:"Ribs down, glutes tight", d:"Don't lean back to finish the rep. If the back arches, the weight is too heavy."},
    {c:"Elbows a little forward", d:"Bells start at the shoulders with the elbows just in front of the body, not flared straight out."},
    {c:"2 seconds down", d:"Lower to the shoulders under control, then press straight up."}],
  "Lateral lunge": [
    {c:"Hips back, not down", d:"Sit back like there's a chair behind you. The knee stays over the foot."},
    {c:"Whole foot on the floor", d:"Heel stays down on the leg you sit into. If it lifts, step a little shorter."},
    {c:"Other leg long", d:"Keep it straight, foot flat, chest up."}],
  "Lateral lunge, knee drive": [
    {c:"Hips back, not down", d:"Sit back like there's a chair behind you. The knee stays over the foot."},
    {c:"Whole foot on the floor", d:"Heel stays down on the leg you sit into. If it lifts, step a little shorter."},
    {c:"Push, then pause", d:"Drive off the bent leg and hold the knee at hip height for a beat before the next rep."}],
  /* the gym's Keiser chop is the cable woodchop here */
  "Dumbbell woodchop": CHOP,
  "Cable woodchop": CHOP
};
/* a step's cues: its exercise's, or on a cardio step its machine's */
export const cuesFor = s => (s && (CUES[s.name] || (s.mach && CUES[s.mach]))) || null;
