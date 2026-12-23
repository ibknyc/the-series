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
const LIMB = {upper:[4.6,3.4,.6,.5], fore:[3.6,2.3,.4,.3], thigh:[7,4.3,1,.8], shin:[4.4,2.5,.3,1.6], neck:[3.4,3,.2,.2]};
export function limb(kind, A, B, f){
  const [a,b,fb,bb]=LIMB[kind], x=axis(A,B,f), {d}=x;
  return `M${pt(at(A,x,0,a))}C${pt(at(A,x,d*.34,a*.86+fb))} ${pt(at(A,x,d*.72,b*1.02+fb*.3))} ${pt(at(B,x,0,b))}`
    + `C${pt(at(B,x,b*.75,b))} ${pt(at(B,x,b*.75,-b))} ${pt(at(B,x,0,-b))}`
    + `C${pt(at(A,x,d*.68,-(b*1.02+bb*.4)))} ${pt(at(A,x,d*.32,-(a*.86+bb)))} ${pt(at(A,x,0,-a))}`
    + `C${pt(at(A,x,-a*.75,-a))} ${pt(at(A,x,-a*.75,a))} ${pt(at(A,x,0,a))}Z`;
}
export function torso(A, B, f){
  const x=axis(A,B,f), {d}=x;
  return `M${pt(at(A,x,0,9.4))}C${pt(at(A,x,d*.28,10))} ${pt(at(A,x,d*.68,6))} ${pt(at(B,x,0,7))}`
    + `C${pt(at(B,x,6.2,7))} ${pt(at(B,x,6.2,-7.8))} ${pt(at(B,x,0,-7.8))}`
    + `C${pt(at(A,x,d*.72,-6.6))} ${pt(at(A,x,d*.28,-9.4))} ${pt(at(A,x,0,-9))}`
    + `C${pt(at(A,x,-6.4,-9))} ${pt(at(A,x,-6.4,9.4))} ${pt(at(A,x,0,9.4))}Z`;
}
export function head(H, S, f){
  /* measured up from the neck, so the front is the other way round */
  const x=axis(S,H,-f), k=1.12, q=(a,b)=>pt(at(H,x,a*k,b*k));
  return `M${q(9.2,0)}Q${q(9.2,7.2)} ${q(2.3,7.3)}Q${q(-2.3,7.8)} ${q(-6.6,6.2)}Q${q(-8.2,0)} ${q(-6.7,-4.8)}Q${q(-2.8,-7.1)} ${q(1,-7.1)}Q${q(9.2,-7.2)} ${q(9.2,0)}Z`;
}
export function hand(E, W, f){
  const x=axis(E,W,f), q=(a,b)=>pt(at(W,x,a,b));
  return `M${q(-1,2.4)}Q${q(4,3)} ${q(7,0)}Q${q(4,-2.5)} ${q(-1,-2.3)}Z`;
}
/* flat on the floor when it's near it, else in line with the shin */
export function foot(K, A, f, floor){
  const x = A[1]>=floor ? {u:[0,1], n:[f,0]} : axis(K,A,f), q=(a,b)=>pt(at(A,x,a,b));
  return `M${q(-1.8,-2.8)}L${q(-1.8,2.5)}Q${q(-.3,7)} ${q(2.4,11)}Q${q(3.6,4.8)} ${q(2.8,-3)}Z`;
}

/* where each muscle sits: the part, from and to along it, the side (1 front, -1 back, 0 middle), its width */
export const MUSCLES = {
  chest:["torso",.06,.4,1,7.4], upperback:["torso",.02,.36,-1,7], lats:["torso",.28,.7,-1,7], lowback:["torso",.68,.98,-1,6], abs:["torso",.42,.94,1,6.4], obliques:["torso",.46,.88,0,6.4],
  shoulders:["upper",-.12,.36,0,7.6], biceps:["upper",.3,.9,1,4.4], triceps:["upper",.26,.94,-1,4.4], forearms:["fore",.04,.8,0,4.8],
  hipflexors:["thigh",-.02,.28,1,6], quads:["thigh",.16,.92,1,7], hams:["thigh",.2,.94,-1,6.4], adductors:["thigh",.12,.66,0,5.4], calves:["shin",.05,.62,-1,5.4], glutes:["hip"]
};
const HALF = {torso:8.2, upper:4.2, fore:3, thigh:6.2, shin:3.8};
const belly = (u, v, x, w) => { const m=[(u[0]+v[0])/2,(u[1]+v[1])/2]; return `M${pt(u)}Q${pt(at(m,x,0,w))} ${pt(v)}Q${pt(at(m,x,0,-w))} ${pt(u)}Z`; };
/* a muscle on the bone A to B (for the glutes: shoulder to hip) */
export function muscle(id, A, B, f){
  const [part,a,b,side,w]=MUSCLES[id], x=axis(A,B,f);
  if (part==="hip") return belly(at(B,x,-7.5,-4.6), at(B,x,7.5,-5.2), x, 8.4);
  const off=side*Math.max(0, HALF[part]-w*.42);
  return belly(at(A,x,x.d*a,off), at(A,x,x.d*b,off), x, w);
}
