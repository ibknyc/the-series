/* The shape of the body: from a pose's 11 joints (data/poses.js) to the outlines of the head, torso, limbs,
   hands and feet, and of each muscle on them. Only geometry: figure.js draws it. The look is Neon's
   muscle map (Dec 22). f = which way the body faces: 1 right, -1 left. */
const pt = p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
/* along a bone: how long it is, its direction, and the direction the body's front is on */
function axis(A, B, f){
  const dx=B[0]-A[0], dy=B[1]-A[1], d=Math.hypot(dx,dy)||1;
  return {d, u:[dx/d,dy/d], n:[dy/d*f,-dx/d*f]};
}
/* a point: from P, a along the bone and b toward the front */
const at = (P, x, a, b) => [P[0]+x.u[0]*a+x.n[0]*b, P[1]+x.u[1]*a+x.n[1]*b];

/* [radius at the top, at the bottom, how full the front is, and the back] */
const LIMB = {upper:[3.4,2.4,.7,.5], fore:[2.5,1.5,.6,.3], thigh:[5.2,2.9,1.1,.9], shin:[2.9,1.6,.3,1.6], neck:[2.4,2.3,.1,.1]};
export function limb(kind, A, B, f){
  const [a,b,fb,bb]=LIMB[kind], x=axis(A,B,f), {d}=x;
  return `M${pt(at(A,x,0,a))}C${pt(at(A,x,d*.34,a*.86+fb))} ${pt(at(A,x,d*.72,b*1.02+fb*.3))} ${pt(at(B,x,0,b))}`
    + `C${pt(at(B,x,b*1.33,b))} ${pt(at(B,x,b*1.33,-b))} ${pt(at(B,x,0,-b))}`
    + `C${pt(at(A,x,d*.68,-(b*1.02+bb*.4)))} ${pt(at(A,x,d*.32,-(a*.86+bb)))} ${pt(at(A,x,0,-a))}`
    + `C${pt(at(A,x,-a*1.33,-a))} ${pt(at(A,x,-a*1.33,a))} ${pt(at(A,x,0,a))}Z`;
}
export function torso(A, B, f){
  const x=axis(A,B,f), {d}=x;
  return `M${pt(at(A,x,0,6.4))}C${pt(at(A,x,d*.3,7.6))} ${pt(at(A,x,d*.66,3.7))} ${pt(at(B,x,0,4.9))}`
    + `C${pt(at(B,x,6.4,4.7))} ${pt(at(B,x,6.4,-5.6))} ${pt(at(B,x,0,-5.7))}`
    + `C${pt(at(A,x,d*.7,-3.5))} ${pt(at(A,x,d*.3,-6.9))} ${pt(at(A,x,0,-5.9))}`
    + `C${pt(at(A,x,-6.2,-4.4))} ${pt(at(A,x,-6.2,4.8))} ${pt(at(A,x,0,6.4))}Z`;
}
export function head(H, S, f){
  /* measured up from the neck, so the front is the other way round */
  const x=axis(S,H,-f), k=.92, q=(a,b)=>pt(at(H,x,a*k,b*k));
  return `M${q(9.2,0)}Q${q(9.2,7.2)} ${q(2.3,7.3)}Q${q(-2.3,7.8)} ${q(-6.6,6.2)}Q${q(-8.2,0)} ${q(-6.7,-4.8)}Q${q(-2.8,-7.1)} ${q(1,-7.1)}Q${q(9.2,-7.2)} ${q(9.2,0)}Z`;
}
export function hand(E, W, f){
  const x=axis(E,W,f), q=(a,b)=>pt(at(W,x,a,b));
  return `M${q(-1,1.5)}Q${q(3,2.4)} ${q(6.2,.3)}Q${q(3.4,-1.9)} ${q(-1,-1.5)}Z`;
}
/* flat on the floor when it's near it, else in line with the shin */
export function foot(K, A, f, floor){
  const x = A[1]>=floor ? {u:[0,1], n:[f,0]} : axis(K,A,f), q=(a,b)=>pt(at(A,x,a,b));
  return `M${q(-1.6,-1.7)}L${q(-1.6,1.6)}Q${q(-.4,5.4)} ${q(1.6,9)}Q${q(3.6,8.6)} ${q(2.8,3.6)}Q${q(2.9,0)} ${q(2.6,-2.3)}Q${q(.6,-2.9)} ${q(-1.6,-1.7)}Z`;
}

/* where each muscle sits: the part, from and to along it, the side (1 front, -1 back, 0 middle), its width */
export const MUSCLES = {
  chest:["torso",.06,.4,1,5.6], upperback:["torso",.02,.36,-1,5.2], lats:["torso",.26,.68,-1,5], lowback:["torso",.66,.98,-1,4.4], abs:["torso",.42,.94,1,4.6], obliques:["torso",.46,.88,0,4.6],
  shoulders:["upper",-.12,.36,0,5.8], biceps:["upper",.3,.9,1,3.3], triceps:["upper",.26,.94,-1,3.3], forearms:["fore",.04,.8,0,3.4],
  hipflexors:["thigh",-.02,.28,1,4.6], quads:["thigh",.14,.92,1,5.2], hams:["thigh",.18,.94,-1,4.8], adductors:["thigh",.12,.66,0,4.2], calves:["shin",.05,.62,-1,4.2], glutes:["hip"]
};
const HALF = {torso:5.8, upper:3.1, fore:2.1, thigh:4.5, shin:2.6};
const belly = (u, v, x, w) => { const m=[(u[0]+v[0])/2,(u[1]+v[1])/2]; return `M${pt(u)}Q${pt(at(m,x,0,w))} ${pt(v)}Q${pt(at(m,x,0,-w))} ${pt(u)}Z`; };
/* a muscle on the bone A to B (for the glutes: shoulder to hip) */
export function muscle(id, A, B, f){
  const [part,a,b,side,w]=MUSCLES[id], x=axis(A,B,f);
  if (part==="hip") return belly(at(B,x,-6,-3), at(B,x,6.6,-3.6), x, 6.6);
  const off=side*Math.max(0, HALF[part]-w*.42);
  return belly(at(A,x,x.d*a,off), at(A,x,x.d*b,off), x, w);
}
