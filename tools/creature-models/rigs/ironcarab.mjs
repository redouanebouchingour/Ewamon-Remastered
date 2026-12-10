// Ironcarab's rig: a steel rhinoceros beetle drawn side-on, built in the game stance (body along Y facing -Y, nothing
// turned); every number here is scad/ironcarab.scad's. The elytra, belly, pronotum and its hooked horn are the body;
// the head carries the long snout horn, the short head horn, the orange eyes (eyeKit lids) and the fang mandibles.
// Six thick jointed legs off the root: the scad's +X legs (L) and their mirrors (R).
import { K, TAU, merge, rigDef, win } from './lib/anim.mjs';
import { any, ell, limb, petal, spike } from './lib/biped.mjs';
import { eyeKit, mirrorEye } from './lib/face.mjs';
import { chainHit, closest } from './lib/geo.mjs';
import { insectClips } from './lib/insect.mjs';

const DEG = Math.PI / 180;
const A = 55 * DEG;
const Fb = (sx, sz, bx) => {
  const by = sx / Math.sin(A);
  return [bx, by, sz - 0.17 * Math.cos(A) * by];
};
const Fz = (sx, z, bx) => [bx, sx / Math.sin(A), z];
const mx = (p) => [-p[0], p[1], p[2]];
const add = (a, b) => a.map((v, i) => v + b[i]);
const sub = (a, b) => a.map((v, i) => v - b[i]);
const mul = (a, k) => a.map((v) => v * k);
const grow = (r, g) => r.map((v) => v + g);

const BRONZE = [0.5, 0.42, 0.32];
const E1 = [[12, 9, 17.6], Fb(7.2, 21, 0)];
const E2 = [[11, 9.6, 13.6], Fb(15.4, 20.5, 0)];
const PRO = [[10, 8.6, 10.2], Fb(-1.4, 26.8, 0)];
const BELLY = [[9, 15, 5.5], Fb(9, 15.5, 0)];
const HEAD = [[6, 6.2, 6], Fb(-7.2, 18.6, 0)];
const JAW = [[4.2, 4.6, 3.6], Fb(-7.8, 14, 0)];
const EYE_N = [0.74, -0.672];
const EYE = add(HEAD[1], [HEAD[0][0] * EYE_N[0] * 0.93, HEAD[0][1] * EYE_N[1] * 0.93, 0.3]);
const EYE_YAW = 46;
const HORN_L = [[0, -11.5, 16.4], [0, -17.2, 18], [0, -22.2, 21.2], [0, -25.8, 25.8], [0, -28, 31], [0, -29, 37]];
const HORN_LR = [2.6, 2.4, 2.15, 1.85, 1.3, 0.2];
const HORN_S = [Fb(-8.6, 22.5, 0), Fb(-10.6, 27.5, 0), Fb(-12, 31.5, 0), Fb(-12.6, 34.8, 0)];
const HORN_SR = [1.6, 1.25, 0.85, 0.15];
const HORN_P = [Fb(-4, 30, 0), Fb(-5.6, 34.6, 0), Fb(-7.6, 37.9, 0), Fb(-10.2, 38.9, 0), Fb(-12, 37.9, 0), Fb(-12.6, 36.8, 0)];
const HORN_PR = [2.6, 2.2, 1.8, 1.3, 0.7, 0.12];
const FANG = [Fb(-6, 14, 2.4), Fb(-6.2, 10.8, 2.8), Fb(-7.4, 8.4, 2.2)];
const FANG_R = [1, 0.75, 0.12];
const FANG2 = [Fb(-9, 13.6, 1.2), Fb(-9.3, 11, 1.4), Fb(-10.2, 9.2, 1)];
const FANG2_R = [0.8, 0.6, 0.1];
// [hip, knee, ankle, foot tip, r], the scad's LEGS (+X side) and their mirrors.
const LEGS_L = [
  [Fb(-3, 14.5, 5), Fb(-5, 16, 10.6), Fz(-6.5, 4.6, 11.4), Fz(-9.5, 1.1, 12.8), 2.6],     // leg1: front, under the head
  [Fb(5, 16, 6.5), Fb(5, 16.8, 11.4), Fz(5, 4.6, 12.2), Fz(5.4, 1.1, 14.8), 2.8],       // leg2: middle
  [Fb(13, 15, 6.5), Fb(15, 16, 10.6), Fz(17, 4.6, 11.4), Fz(20, 1.1, 12.8), 2.6],         // leg3: rear, a little back
];
const LEGS = {};
LEGS_L.forEach((L, i) => {
  LEGS[`leg${i + 1}L`] = L;
  LEGS[`leg${i + 1}R`] = [...L.slice(0, 4).map((p) => [-p[0], p[1], p[2]]), L[4]];
});

const chainT = (pts, rs) => (c) => chainHit(c, pts, rs).d;
// The scad's leg(hip, knee, ankle, tip, r), its two claws included.
const legT = ([hip, knee, ankle, tip, r]) => {
  const d = sub(tip, ankle);
  const n = Math.hypot(d[0], d[1]);
  const sd = [-d[1] / n, d[0] / n, 0];
  const u = mul(d, 1.1 / Math.hypot(...d));
  return any(
    limb(hip, knee, r * 1.05, r), ell(mul([r, r, r], 1.12), knee), limb(knee, ankle, r * 0.95, r * 0.85),
    ell(mul([r, r, r], 0.88), ankle), limb(ankle, tip, r * 0.7, r * 0.5), ell(mul([r, r, r * 0.6], 0.68), tip),
    ...[-1, 1].map((s) => spike(tip, add(add(u, mul(sd, s * 0.9)), [0, 0, -0.9]), r * 0.38)),
  );
};

const proT = (g, off = [0, 0, 0]) => petal(grow(PRO[0], g), add(PRO[1], off), [-12, 0, 0]);
const body = any(
  ell(...BELLY), ell(grow(E1[0], 0.35), E1[1]), ell(grow(E2[0], 0.35), E2[1]),
  proT(0), proT(0.35, [0, 2.2, -0.4]),
);
const eyeR = [2.3, 1.3, 2.1];
const head = any(ell(...HEAD), ell(...JAW), ell(eyeR, EYE), ell(eyeR, mx(EYE)));
const parts = [
  ...Object.entries(LEGS).map(([n, L]) => [n, legT(L)]),
  ['body', body],
  ['body', chainT(HORN_P, HORN_PR)],
  ['head', head],
  ['head', chainT(HORN_L, HORN_LR)],
  ['head', chainT(HORN_S, HORN_SR)],
  ['mandL', any(chainT(FANG, FANG_R), chainT(FANG2, FANG2_R))],
  ['mandR', any(chainT(FANG.map(mx), FANG_R), chainT(FANG2.map(mx), FANG2_R))],
];

const eyeL = { side: 'L', at: EYE, size: 1.35, yaw: EYE_YAW, flat: 0.55 };
const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL)], skin: BRONZE, lid: [1.3, 1.3, 1.2] });

const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...Object.entries(LEGS).map(([n, L]) => ({ name: n, parent: 'root', at: L[0] })),
  { name: 'body', parent: 'root', at: [0, 4, 14] },
  { name: 'head', parent: 'body', at: Fb(-4.5, 17.5, 0) },
  { name: 'mandL', parent: 'head', at: FANG[0] },
  { name: 'mandR', parent: 'head', at: mx(FANG[0]) },
  ...face.joints,
];

const LEG_C = [0.42, 0.32, 0.25];
const legParts = parts.filter(([n]) => n.startsWith('leg'));
function assign(c, rgb) {
  // the femurs' bronze-brown is only on the legs: their hip ends sit in the elytra's ellipsoids, keep them off the body
  const isLeg = rgb.every((v, i) => Math.abs(v - LEG_C[i]) < 0.03);
  return closest((isLeg ? legParts : parts).map(([n, t]) => [n, t(c)]));
}

const base = insectClips({ face, stride: 14, lift: 12 });

const clips = {
  ...base,
  // fidget: lowers its head and shoves with the horns, twice, like clearing a log
  idle_shove: {
    seconds: 2.2,
    pose: (t, u) => {
      const low = K(u, [[0, 0], [0.15, 1], [0.8, 1], [0.95, 0]]);
      const push = Math.max(0, Math.sin(TAU * 2 * ((u - 0.2) / 0.55))) * win(u, 0.2, 0.75, 0.04);
      return merge(base.idle.pose(t, u), {
        body: { r: [6 * low, 0, 0], p: [0, -0.8 * push, 0] },
        head: { r: [10 * low - 12 * push, 0, 0] },
      });
    },
  },
};

export default rigDef({ joints, assign, clips, extras: face.extras });
