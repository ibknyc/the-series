/* Yoga: arriving, sun salutations, standing poses, core, inversions, closing. */
import { T, clean, step, hold, sided, repeat } from "./steps.js";

/* One pace all through: 4.6 seconds in, a still second, 4.6 out, a still second (4 in, 4 out until 1.03; the pauses
   since 1.04). Every flow and
   standing pose starts on an in and ends on an out, so the breath alternates from one to the next (until v92 it
   doubled up, went quiet in planks and warriors, and ran at two speeds). breath.js reads the labels: keep "Inhale",
   "Exhale" or a count of breaths in each. Box breathing keeps its own 4 (BOX). */
export const BR = 4.6; /* one movement: an inhale or an exhale, in seconds. The breath sounds are as long (player/audio.js) */
export const PAUSE = .5; /* then a still, silent moment at the top of the in and the bottom of the out (1 s in 1.04, half that since 1.05) */
const STEP = BR+PAUSE; /* how long a pose of one half lasts */
const BOX = 4;
const FULL = 2*STEP; /* a whole breath in a pose you stay in */
const whole = (pose, name, f) => T(pose, FULL, `${name}, 1 breath`, f);
const ddBreaths = n => { const o=[]; for(let i=1;i<=n;i++) o.push(T("downdog",FULL,`Down dog, breath ${i} of ${n}`)); return o; };
/* the plank to down dog every salutation has: in at plank, lower, in, back */
const vinyasa = () => [T("plank",STEP,"Inhale, plank"),T("chaturanga",STEP,"Exhale, lower down"),T("updog",STEP,"Inhale, upward dog"),T("downdog",STEP,"Exhale, down dog")];
function sunASeq(add, first){
  const s=[...(first ? [whole("mountain","Mountain")] : []),T("upsalute",STEP,"Inhale, reach up"),T("forwardfold",STEP,"Exhale, fold"),T("halflift",STEP,"Inhale, half lift"),T("plank",STEP,"Exhale, step back to plank")];
  if (add) for(let i=1;i<=add.pushups;i++) s.push(T("chaturanga",1.5,`Push-up ${i} of ${add.pushups}`),T("plank",1.5,`Push-up ${i} of ${add.pushups}`));
  s.push(...vinyasa(),...ddBreaths(3),T("halflift",STEP,"Inhale, step forward, half lift"),T("forwardfold",STEP,"Exhale, fold"),T("upsalute",STEP,"Inhale, rise up"),T("mountain",STEP,"Exhale, hands to heart"));
  if (add) for(let i=1;i<=add.squats;i++) s.push(T("squat",1.5,`Squat ${i} of ${add.squats}`),T("mountain",1.5,`Squat ${i} of ${add.squats}`));
  return s;
}
function sunBSeq(first){
  return [...(first ? [whole("mountain","Mountain")] : []),T("chair",STEP,"Inhale, chair"),T("forwardfold",STEP,"Exhale, fold"),T("halflift",STEP,"Inhale, half lift"),T("plank",STEP,"Exhale, step back to plank"),
    ...vinyasa(),T("warrior1",FULL*2,"Warrior I right, 2 breaths"),...vinyasa(),T("warrior1",FULL*2,"Warrior I left, 2 breaths",true),
    ...vinyasa(),...ddBreaths(3),
    T("halflift",STEP,"Inhale, step forward, half lift"),T("forwardfold",STEP,"Exhale, fold"),T("chair",STEP,"Inhale, chair"),T("mountain",STEP,"Exhale, stand tall")];
}
export function sunA(n, add){
  const out=[];
  for(let i=1;i<=n;i++){
    const plus = add && i>1;
    out.push(step("Sun salutation A","flow", plus ? "Push-ups at plank (knees are fine), squats back at the top. One breath per movement." : "One breath per movement. Let it be easy.",
      sunASeq(plus?add:null, i===1), {chips:[`Round ${i} of ${n}`, plus?`+${add.pushups} push-ups`:"", plus?`+${add.squats} squats`:""]}));
  }
  return out;
}
export function sunB(n){
  const out=[];
  for(let i=1;i<=n;i++) out.push(step("Sun salutation B","flow","Chair and Warrior I join the flow. Sink the back heel in Warrior I.",sunBSeq(i===1),{chips:[`Round ${i} of ${n}`]}));
  return out;
}
export function standing(tri){
  return [
    ...sided((f,s)=>step("Warrior sequence","standing","Front knee over ankle. Back leg straight and strong. Soft face.",
      [whole("warrior1","Warrior I",f),whole("warrior2","Warrior II",f),whole("reversewarrior","Reverse warrior",f),...(tri?[whole("triangle","Triangle",f)]:[])],{chips:[s]})),
    ...sided((f,s)=>step("Low lunge and twist","standing","Back knee down, hips sink forward. Then twist from the ribs, not the neck.",
      [whole("lowlunge","Low lunge",f),whole("lungetwist","Twist",f)],{chips:[s]}))
  ];
}
export function core(sp, boat){
  return [...sided((f,s)=>hold("Side plank","sideplank",sp,"core","Stack the hips, lift them an inch higher than feels natural. Can't hold the full time with feet stacked? Stagger them, top foot in front. Still shaking? Drop the bottom knee for the last seconds rather than letting the hips sag.",{flip:f,chips:[s]})),
    hold("Boat","boat",boat,"core","Chest proud, legs up. Bend the knees before you round the back.")];
}
export function closing(legsUp, red, short){
  return clean([
    hold("Seated forward fold","seatedfold",30,"close","Lead with the chest, not the forehead. Knees can bend."),
    ...sided((f,s)=>hold("Supine twist","supinetwist",short?20:30,"close","Knee across, opposite shoulder heavy.",{flip:f,chips:[s]})),
    ...sided((f,s)=>hold("Pigeon","pigeon",(short?45:60)+(red?15:0),"close","Square the hips. Breathe into the tight spot instead of forcing it.",{flip:f,chips:[s]})),
    legsUp ? hold("Legs up the wall","legsupwall",60,"close","Hips close to the wall, arms wide. Let the legs drain.") : null,
    hold("Savasana","savasana",(short?90:120)+(red?30:0),"close","Do nothing on purpose. This counts.")
  ]);
}
/* about s seconds, in whole rounds of 16 */
export const arrive = s => step("Box breathing","arrive","In for 4, hold 4, out for 4, hold 4. Arrive before you move.",
  repeat(Math.max(1,Math.round(s/(4*BOX))),()=>[T("seat",BOX,"Inhale"),T("seat",BOX,"Hold"),T("seat",BOX,"Exhale"),T("seat",BOX,"Hold")]));
export const wrists = () => hold("Wrist prep","table",20,"arrive","Circle both ways, then rock gently over the hands. Your wrists carry this whole practice.");
export const catcow = () => step("Cat and cow","flow","Move with the breath. Five slow rounds.",repeat(5,()=>[T("cow",STEP,"Cow, inhale and lift"),T("cat",STEP,"Cat, exhale and round")]),{chips:["5 rounds"]});
export const downdog = () => step("Down dog","flow","Pedal the heels for the first breath or two, then settle. Bend the knees if the hamstrings round your back.",ddBreaths(4),{chips:["4 breaths"]});
export const child = () => hold("Child's pose","childs",60,"close","Knees wide, forehead down. A red day practice is still practice.");

/* crow is measured by your best hold: the player asks for it, and logs it as "Crow", in seconds */
const crow = h => Object.assign(h, {ask:"best", logAs:"Crow"});
export function inversions(phase){
  if (phase===2) return [hold("Dolphin","dolphin",20,"invert","Forearms down, hips high, walk the feet in. This is headstand strength."),
    crow(hold("Crow attempts","crow",30,"invert","Knees on the backs of your arms, lean until the toes get light. Toes can stay down. Pillow in front of your face. Count your best hold."))];
  if (phase===3) return [crow(hold("Crow","crow",20,"invert","Toes off the floor. Look forward, not down. Count your best hold.")),
    hold("Tucked headstand at the wall","headtuck",30,"invert","Forearms down, fingers laced, crown light. Walk in, lift knees to chest. Never kick up."),
    hold("L-handstand","lhandstand",30,"invert","Hands a leg-length from the wall, walk the feet up to hip height. Push the floor away.")];
  if (phase===4) return [hold("Headstand","headstand",45,"invert","Freestanding. Shoulders pushing up away from the floor the whole time."),
    hold("Wall handstand","handstand",45,"invert","Chest to the wall if you can. Stack wrists, shoulders, hips."),
    crow(hold("Crow","crow",20,"invert","Hold, then try to float the feet back an inch. Count your best hold."))];
  return [];
}
