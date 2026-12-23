/* The figure: a body that eases from pose to pose with the muscles the move works lit up, carries dumbbells
   or a plate, and mirrors for the left side. body.js gives the shapes, data/muscles.js the muscles; the colors
   are css/figure.css. The shapes are made once and only their outlines change, so it stays smooth on a phone. */
import { $, reduced } from "../util/dom.js";
import { POSE, WALL, PROP_OF, PROPS, FACES_LEFT, ONE_LEG } from "../data/poses.js";
import { musclesOf } from "../data/muscles.js";
import { limb, torso, head, hand, foot, muscle, MUSCLES } from "./body.js";

const svg=$("fig"), NS="http://www.w3.org/2000/svg";
const dbG = `<rect x="-9" y="-2" width="18" height="4" rx="1"/><rect x="-12" y="-6" width="5" height="12" rx="1.5"/><rect x="7" y="-6" width="5" height="12" rx="1.5"/>`;
/* the bones, by joint (data/poses.js): torso, then the far and near limbs */
const BONE = {torso:[[1,2]], upper:[[1,3],[1,5]], fore:[[3,4],[5,6]], thigh:[[2,7],[2,9]], shin:[[7,8],[9,10]], hip:[[1,2]]};
svg.innerHTML = `<defs><linearGradient id="figNear" gradientUnits="userSpaceOnUse" x1="40" y1="20" x2="160" y2="180"><stop offset="0"/><stop offset="1"/></linearGradient><linearGradient id="figFar" gradientUnits="userSpaceOnUse" x1="40" y1="20" x2="160" y2="180"><stop offset="0"/><stop offset="1"/></linearGradient></defs>
  <g id="fw"><line class="ground" x1="-40" y1="181" x2="240" y2="181"/><line class="wall" id="wall" x1="0" y1="0" x2="0" y2="180"/>
  <g class="prop" id="prop"></g><g class="plate" id="plate"><circle r="15"/><circle class="hub" r="3.5"/></g>
  <g id="farSide"></g><g class="db" id="dbA" opacity=".75">${dbG}</g><g id="nearSide"></g><g class="db" id="dbB">${dbG}</g></g>`;
const F={}; ["fw","wall","prop","plate","farSide","nearSide","dbA","dbB"].forEach(k=>F[k]=svg.querySelector("#"+k));

/* every outline, back to front: {el, d(pose, face)}. An arm, a leg or the trunk is one smooth shape: its parts'
   dark edges go down first, then their fills over them, so no line shows at a joint. Then its muscles. */
const SHAPES=[], LIT=[];
const add = (group, cls, d) => { const el=document.createElementNS(NS,"path"); el.setAttribute("class",cls); group.appendChild(el); const s={el, d, on:true}; SHAPES.push(s); return s; };
const lit = (group, part, side) => Object.keys(MUSCLES).filter(m=>MUSCLES[m][0]===part).forEach(m=>{ const [a,b]=BONE[part][side];
  LIT.push(Object.assign(add(group, "mus", (p,f)=>muscle(m, p[a], p[b], f)), {m, side, part})); });
const whole = (group, cls, parts) => ["edge","bod"+cls].forEach(c=>parts.forEach(d=>add(group, c, d)));
const bone = (kind, part, side) => { const [a,b]=BONE[part][side]; return (p,f)=>limb(kind, p[a], p[b], f); };
function arm(group, side, cls){
  const [e,w]=BONE.fore[side];
  whole(group, cls, [(p,f)=>hand(p[e], p[w], f), bone("fore","fore",side), bone("upper","upper",side)]);
  lit(group, "fore", side); lit(group, "upper", side);
}
function leg(group, side, cls){
  const [k,a]=BONE.shin[side];
  whole(group, cls, [(p,f)=>foot(p[k], p[a], f, 166), bone("shin","shin",side), bone("thigh","thigh",side)]);
  lit(group, "shin", side); lit(group, "thigh", side);
}
arm(F.farSide, 0, " far"); leg(F.farSide, 0, " far");
/* the trunk's fill goes over the near leg's edge at the hip too, so the leg grows out of it */
const trunk=[(p,f)=>limb("neck", p[1], p[0], f), (p,f)=>head(p[0], p[1], f), (p,f)=>torso(p[1], p[2], f)];
whole(F.nearSide, "", trunk); lit(F.nearSide, "torso", 0);
leg(F.nearSide, 1, ""); lit(F.nearSide, "hip", 0); arm(F.nearSide, 1, "");
/* a stretch for the back leg: its muscles again, over the front one that hides them */
const over = LIT.length; lit(F.nearSide, "thigh", 0); const OVER=LIT.slice(over);

/* the part of the drawing in view: it eases to a new step's as the body does, so nothing is cut off on the way */
let view=[0,0,200,186], viewFrom=view, viewTo=view, viewAt=0;
let roam=false;
/* a new step: which muscles to light, and the view closed in on the move (every pose of it, and its equipment) */
export function dressFigure(step){
  const M=musclesOf(step.name), one = M && ONE_LEG[M.name];
  LIT.forEach(s=>{
    const main = !!M && M.main.includes(s.m), help = !!M && M.help.includes(s.m), isLeg = s.part==="thigh" || s.part==="shin", top=OVER.includes(s);
    s.on = (main || help) && (one===undefined || !isLeg || s.side===one) && (!top || one===0);
    s.el.style.display = s.on ? "" : "none";
    s.el.setAttribute("class", `mus ${main ? (M.stretch ? "str" : "main") : "help"}${s.side===0 && isLeg && one===undefined || s.side===0 && ["upper","fore"].includes(s.part) ? " far" : ""}`);
  });
  /* a flow goes from standing to the floor, so it's framed pose by pose; a lift is framed once, so it holds still */
  roam = !step.unit && new Set(step.seq.map(q=>q.pose)).size>3; frameOn(roam ? step.seq.slice(0,1) : step.seq);
}
/* a prop's own extent, from its markup; none for one that runs off to an anchor (a strap, a cable) */
function propPoints(key){
  const k=PROP_OF[key]; if (!k || /^trx|cable|lat/.test(k)) return [];
  const out=[], num=(s,a)=>+((new RegExp(`\\b${a}="(-?[\\d.]+)"`).exec(s)||[])[1]||0);
  for (const t of PROPS[k].match(/<\w+[^>]*>/g)){
    if (/^<line/.test(t)) out.push([num(t,"x1"),num(t,"y1")],[num(t,"x2"),num(t,"y2")]);
    else if (/^<rect/.test(t)) out.push([num(t,"x"),num(t,"y")],[num(t,"x")+num(t,"width"),num(t,"y")+num(t,"height")]);
    else if (/^<circle/.test(t)) out.push([num(t,"cx")-num(t,"r"),num(t,"cy")-num(t,"r")],[num(t,"cx")+num(t,"r"),num(t,"cy")+num(t,"r")]);
    else out.push([0,10],[200,180]);
  }
  return out;
}
function frameOn(seq){
  let x0=1e9, x1=-1e9, y0=1e9, y1=-1e9;
  seq.forEach(q=>[...(POSE[q.pose]||POSE.mountain), ...propPoints(q.pose)].forEach(([x,y])=>{ const X=q.flip ? 200-x : x; x0=Math.min(x0,X); x1=Math.max(x1,X); y0=Math.min(y0,y); y1=Math.max(y1,y); }));
  if (y1>150) y1=176;   /* on the floor: keep the floor in view */
  const pad=13, grow=(a,b,min)=>{ const more=Math.max(0, min-(b-a))/2; return [a-more, b+more]; };
  [x0,x1]=grow(x0-pad, x1+pad, 110); y0=Math.min(y0-pad, y1+8-80); y1+=8;
  if (viewTo.join()===[x0,y0,x1-x0,y1-y0].join()) return;
  viewFrom=view.slice(); viewTo=[x0,y0,x1-x0,y1-y0]; viewAt=performance.now();
}

let cur=POSE.mountain.map(p=>p.slice()), from=cur, to=cur, tw0=0, curKey="mountain", curProp="", drawn="";
const putProp = key => { const pr=PROP_OF[key]||""; if (pr!==curProp){ curProp=pr; F.prop.innerHTML = pr?PROPS[pr]:""; } };
export function setPose(key, flip){
  if (roam) frameOn([{pose:key, flip}]);
  if (key===curKey) return;
  curKey=key; from=cur.map(p=>p.slice()); to=POSE[key]||POSE.mountain; tw0=performance.now(); putProp(key);
}
export function snapPose(key){ curKey=key; cur=(POSE[key]||POSE.mountain).map(p=>p.slice()); from=cur; to=cur; putProp(key); }
/* slow = the calmer blocks, where the figure takes twice as long to move */
export function drawFigure(now, flip, db, plate, slow){
  const d=reduced?0:(slow?900:450), k=d?Math.min(1,(now-tw0)/d):1, e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;
  cur=from.map((p,i)=>[p[0]+(to[i][0]-p[0])*e, p[1]+(to[i][1]-p[1])*e]);
  if (view!==viewTo){ const v=d?Math.min(1,(now-viewAt)/d):1, w = viewTo[3]>viewFrom[3] ? 1-(1-v)**4 : v*v;   /* opens up ahead of the body, closes in behind it */
    view = v>=1 ? viewTo : viewFrom.map((a,i)=>a+(viewTo[i]-a)*w);
    svg.setAttribute("viewBox", view.map(n=>n.toFixed(1)).join(" ")); }
  /* a pose that isn't moving isn't redrawn */
  const sig=cur.join()+curKey, f = FACES_LEFT.includes(curKey) ? -1 : 1, moved=sig!==drawn; drawn=sig;
  SHAPES.forEach(s=>{ if (s.on && (moved || !s.fresh)) s.el.setAttribute("d", s.d(cur, f)); s.fresh=s.on; });
  F.dbA.setAttribute("transform",`translate(${cur[4][0]},${cur[4][1]})`); F.dbA.style.display=db.includes("A")?"":"none";
  F.dbB.setAttribute("transform",`translate(${cur[6][0]},${cur[6][1]})`); F.dbB.style.display=db.includes("B")?"":"none";
  if (plate){ const j=plate==="neck"?1:6; F.plate.style.display=""; F.plate.setAttribute("transform",`translate(${cur[j][0]},${cur[j][1]})`); } else F.plate.style.display="none";
  F.fw.setAttribute("transform", flip?"translate(200,0) scale(-1,1)":"");
  const wx=WALL[curKey];
  if (wx!=null && k>.6){ F.wall.style.display=""; F.wall.setAttribute("x1",wx); F.wall.setAttribute("x2",wx); } else F.wall.style.display="none";
}
