// Vespera's rig: the Mind of the legendary trio, a slender violet fox-cat on digitigrade legs with four detached
// gauntleted forearms floating in gold halos. It never touches what it moves: the body stands still and calm while the
// hands drift, orbit, flex and fling. Biped template for the body (legs off the root, body, head, ears, a six-link
// hooked tail, eyeKit lids); the floating arms are not a limb chain: each halo is its own joint off the body (world
// aligned, so an offset moves it in scad axes and rz swings the arm round its ring), its gauntlet + hand a child turning
// about the forearm axis inside the ring, and its fingers a child that curls (claw). The brow sigil and the chest core
// have their own joints to flare. Numbers are scad/vespera.scad's.
import { K, TAU, merge, mirror, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { bipedClips } from './lib/biped.mjs';
import { blinks, eyeKit, mirrorEye } from './lib/face.mjs';
import { blobD, capD, chainHit, closest, ellD, fold, isAny, near, rot, side, subFrame } from './lib/geo.mjs';

const SKIN = [0.38, 0.35, 0.68];
const ARMOUR = [0.3, 0.23, 0.41];
const GOLD = [0.94, 0.78, 0.38];
const HALO = [0.92, 0.7, 0.24];
const CREAM = [0.99, 0.92, 0.72];
const GOLD_DK = [0.72, 0.52, 0.2];
const SIGIL_HI = [0.99, 0.91, 0.52];
const PINK = [0.9, 0.52, 0.93];
const CORE = [0.94, 0.56, 0.97];
const EAR_IN = [0.8, 0.44, 0.9];
const EYE = [[0.98, 0.84, 0.98], [0.86, 0.38, 0.87], [0.36, 0.1, 0.42], [1, 1, 1]];

// ---- the scad's primitives ----
const HEAD = [[[3.3, 3.1, 3.3], [0, 0.2, 34.0]], [[2.9, 2.4, 2.3], [0, -0.6, 31.9]], [[1.5, 1.5, 1.1], [0, -2.5, 30.9]], [[1.0, 1.0, 0.8], [0, -1.7, 29.9]]];
const NECK = [[0, 0.5, 26.5], [0, 0.1, 30.5]];
const EAR_B = [1.9, 0.5, 35.9];
const EAR_T = EAR_B.map((v, i) => v + rot([0, 26, 12], [0, 0.1, 5.0])[i]);
const TUFT_B = [2.3, 0.1, 31.0];
const TUFT_T = TUFT_B.map((v, i) => v + rot([0, 118, 22], [0, 0, 3.6])[i]);
const TORSO = [[2.5, 17.6], [2.15, 19.3], [2.3, 20.8], [2.9, 22.4], [3.4, 24.0], [3.6, 25.8], [3.0, 27.3], [1.7, 28.3]];
const PELVIS = [[[4.0, 3.0, 2.8], [0, 0.6, 16.8]], [[2.4, 2.3, 1.7], [0, 0.4, 13.2]]];
const KNEE = [3.35, -1.3, 10.4];
const HOCK = [3.4, 1.2, 5.8];
const BALL = [3.4, -0.5, 1.0];
const THIGH = [[[2.9, 3.0, 3.3], [3.3, 0.3, 14.9]], [[1.6, 1.6, 1.4], KNEE]];
const TAIL = [[0.5, 2.4, 15.4], [1.5, 4.7, 13.4], [3.0, 6.6, 12.8], [4.3, 7.6, 14.1], [4.6, 7.6, 16.3], [4.0, 6.8, 18.1], [3.1, 5.9, 19.1]];
const TAIL_R = [1.55, 1.45, 1.3, 1.1, 0.82, 0.5, 0.12];
const tails = TAIL.slice(0, -1).map((_, i) => `tail${i + 1}`);

// the floating arms (left side; mirrored): halo centre, forearm elevation, wrist bend
const ARMS = { U: { c: [12.8, 0.2, 28.8], elev: 20, bend: -22 }, L: { c: [12.8, 0.2, 17.3], elev: -30, bend: 12 } };
// floatArm(): translate(c) rotate([0, 90 - elev, 0]) {...}; the hand inside: translate([0, 0, 3.8]) rotate([0, bend, 0]) scale(1.22) translate([0, 0, -3.8])
const armF = (a) => subFrame(a.c, [0, 90 - a.elev, 0]);
const handF = (a) => subFrame([0, 0, 3.8], [0, a.bend, 0], 1.22);
const handLocal = (a, c) => { const q = handF(a).local(armF(a).local(c)); return [q[0], q[1], q[2] + 3.8]; };
const handWorld = (a, p) => armF(a).world(handF(a).world([p[0], p[1], p[2] - 3.8]));

const lathe = (c, prof, cy, ky) => {
  const z = c[2];
  if (z < prof[0][1] - 0.5 || z > prof[prof.length - 1][1] + 0.5) return Infinity;
  let r = prof[0][0];
  for (let i = 1; i < prof.length; i++) {
    const [r0, z0] = prof[i - 1]; const [r1, z1] = prof[i];
    if (z >= z0 && z <= z1) r = r0 + ((r1 - r0) * (z - z0)) / (z1 - z0);
    else if (z > z1) r = r1;
  }
  return Math.hypot(c[0], (c[1] - cy) / ky) / r;
};

const face = eyeKit({ eyes: [{ side: 'L', at: [1.55, -2.5, 31.9], size: 1.12, yaw: 16 }, mirrorEye({ side: 'L', at: [1.55, -2.5, 31.9], size: 1.12, yaw: 16 })], skin: SKIN });

const armJoints = [];
for (const [w, a] of Object.entries(ARMS)) {
  for (const S of ['L', 'R']) {
    const k = S === 'L' ? 1 : -1;
    const m = (p) => [p[0] * k, p[1], p[2]];
    const knuckle = handWorld(a, [0, 0, 6.0]);
    armJoints.push(
      { name: `halo${w}${S}`, parent: 'body', at: m(a.c) },
      { name: `hand${w}${S}`, parent: `halo${w}${S}`, at: m(a.c), rot: [0, k * (90 - a.elev), 0] },
      { name: `claw${w}${S}`, parent: `hand${w}${S}`, at: m(knuckle), rot: [0, k * (90 - a.elev + a.bend), 0] },
    );
  }
}

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'legL', parent: 'root', at: [3.3, 0.3, 15.4] },
  { name: 'legR', parent: 'root', at: [-3.3, 0.3, 15.4] },
  { name: 'body', parent: 'root', at: [0, 0.5, 16.6] },
  { name: 'core', parent: 'body', at: [0, -3.05, 24.1] },
  { name: 'head', parent: 'body', at: [0, 0.23, 29.2] },
  { name: 'sigil', parent: 'head', at: [0, -2.95, 33.55] },
  { name: 'earL', parent: 'head', at: EAR_B },
  { name: 'earR', parent: 'head', at: [-EAR_B[0], EAR_B[1], EAR_B[2]] },
  ...tails.map((name, i) => ({ name, parent: i === 0 ? 'body' : tails[i - 1], at: TAIL[i] })),
  ...armJoints,
  ...face.joints,
];

function armPart(c, rgb) {
  const f = fold(c);
  const S = side(c);
  const w = f[2] > 23 ? 'U' : 'L';
  if (isAny(rgb, [HALO, CREAM], 0.03)) return `halo${w}${S}`;
  const q = handLocal(ARMS[w], f);
  const finger = q[2] > 4.45 && ellD(q, [1.6, 0.85, 1.45], [0, 0, 5.1]) > 1.06 && capD(q, [0, 0, 3.4], [0, 0, 4.4], 1.05, 1.0) > 1.06;
  return finger ? `claw${w}${S}` : `hand${w}${S}`;
}

function assign(c, rgb) {
  const f = fold(c);
  const S = side(c);
  if (f[0] > 9.3) return armPart(c, rgb);
  if (isAny(rgb, EYE, 0.02)) return 'head';
  if (near(rgb, CORE, 0.02)) return 'core';
  if (isAny(rgb, [SIGIL_HI, GOLD_DK], 0.02)) return 'sigil';
  if (near(rgb, EAR_IN, 0.02)) return c[2] > 34.3 ? `ear${S}` : 'head';
  if (near(rgb, GOLD, 0.02)) return c[2] < 9 ? `leg${S}` : 'body';
  if (near(rgb, PINK, 0.02)) return c[2] < 19 ? `leg${S}` : 'body';
  if (near(rgb, ARMOUR, 0.02)) return c[2] < 13 && f[0] > 2 ? `leg${S}` : 'body';
  if (c[2] < 9) return `leg${S}`;
  const neck = capD(c, NECK[0], NECK[1], 1.35, 1.25);
  const t = chainHit(c, TAIL, TAIL_R);
  return closest([
    ['head', Math.min(blobD(c, HEAD), capD(f, TUFT_B, TUFT_T, 1.0, 0.12), c[2] >= 28.9 ? neck : Infinity)],
    [`ear${S}`, c[2] > 34.5 ? capD(f, EAR_B, EAR_T, 1.4, 0.15) : Infinity],
    ['body', Math.min(lathe(c, TORSO.map(([r, z]) => [r, z]), 0.4, 0.78), blobD(c, PELVIS), c[2] < 28.9 ? neck : Infinity)],
    [`leg${S}`, Math.min(blobD(f, THIGH), capD(f, KNEE, HOCK, 1.45, 1.08), capD(f, HOCK, BALL, 1.08, 0.98))],
    [tails[Math.min(tails.length - 1, t.i)], t.d],
  ]);
}

// ---- the floating arms in a clip ----
const CURL = 8;   // the fingers' resting curl (deg)
/** fn(w, phase, S) => { halo: { p, r, s }, hand: { r }, claw: { r } } written for the left arm; the right is mirrored. */
function arms(fn) {
  const out = {};
  for (const [w, ph] of [['U', 0], ['L', 0.25]]) {
    for (const S of ['L', 'R']) {
      const q = fn(w, ph + (S === 'R' ? 0.5 : 0), S);
      const m = S === 'R' ? mirror : (x) => x;
      if (q.halo) out[`halo${w}${S}`] = m(q.halo);
      if (q.hand) out[`hand${w}${S}`] = m(q.hand);
      out[`claw${w}${S}`] = m(q.claw ?? { r: [CURL, 0, 0] });
    }
  }
  return out;
}
const glow = (sig, core = sig * 0.4) => ({ sigil: { s: 1 + sig }, core: { s: 1 + core } });

const add = {
  // each hand on its own phase: a slow loop forwards and back, a bob, its ring tilting, the hand turning in it, the
  // fingers flexing; the sigil and core breathe
  idle: (t, u) => merge(arms((w, ph) => ({
    halo: { p: [0.25 * osc(u, 1, ph + 0.1), 0.6 * Math.cos(TAU * (u + ph)), 0.7 * Math.sin(TAU * (u + ph)) + 0.25 * osc(u, 2, ph)], r: [3 * osc(u, 1, ph + 0.3), 4 * osc(u, 1, ph), 3 * osc(u, 2, ph)] },
    hand: { r: [0, 0, 14 * osc(u, 1, ph + 0.15)] },
    claw: { r: [CURL + 12 * osc(u, 2, ph + 0.4), 0, 0] },
  })), glow(0.04 * (0.5 + 0.5 * osc(u, 2)))),
  // the hands trail a little behind and bob on the stride, out of step with each other
  walk: (t, u) => arms((w, ph) => ({
    halo: { p: [0, 1.4 + 0.4 * osc(u, 1, ph), 0.6 * osc(u, 2, ph)], r: [0, 0, 8 + 3 * osc(u, 1, ph)] },
    hand: { r: [0, 0, 6 * osc(u, 1, ph)] },
    claw: { r: [CURL + 6 * osc(u, 2, ph), 0, 0] },
  })),
  idle_look: (t, u) => arms((w, ph) => ({ halo: { p: [0, 0.4 * osc(u, 1, ph), 0.5 * osc(u, 2, ph)] }, hand: { r: [0, 0, 10 * osc(u, 1, ph)] } })),
  // hit: the halos are knocked out and back, rattling, the fingers splay
  hurt: (t, u) => {
    const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.45]]);
    const sh = shake(u, 5);
    return arms((w, ph) => ({
      halo: { p: [1.5 * k, 2 * k, (ph > 0.5 ? 0.8 : -0.8) * sh], r: [6 * sh, 0, 18 * k] },
      hand: { r: [0, 0, 25 * sh] },
      claw: { r: [CURL - 16 * k, 0, 0] },
    }));
  },
  recoil: (t, u) => {
    const k = K(u, [[0, 0], [0.4, 1], [1, 0]]);
    return arms(() => ({ halo: { p: [0.8 * k, 1.2 * k, 0], r: [0, 0, 10 * k] }, claw: { r: [CURL + 12 * k, 0, 0] } }));
  },
  // knocked out: a jolt, then the halos sink and droop, the hands go limp
  faint: (t, u) => {
    const d = smooth((u - 0.18) / 0.55);
    const j = win(u, 0, 0.22, 0.05);
    return merge(arms((w) => ({
      halo: { p: [1.5 * j - d, 0.5 * d, -(w === 'U' ? 4.5 : 3) * d], r: [0, 25 * d, -6 * d] },
      hand: { r: [0, 0, 20 * d] },
      claw: { r: [CURL + 30 * d, 0, 0] },
    })));
  },
  // the four hands rise and spin a full turn in their rings, fingers open
  celebrate: (t, u) => {
    const up = win(u, 0, 1, 0.15);
    return merge(arms((w, ph) => ({
      halo: { p: [0, 0, 2.5 * up], r: [0, -20 * up, 10 * osc(u, 2, ph)] },
      hand: { r: [0, 0, 360 * smooth(u)] },
      claw: { r: [CURL - 14 * up, 0, 0] },
    })), glow(0.2 * up));
  },
  // sent out: the halos flare into being, small and wide, and settle in with an overshoot
  enter: (t, u) => {
    const on = smooth((u - 0.15) / 0.45);
    const over = win(u, 0.5, 0.95, 0.12);
    return merge(arms((w, ph) => ({
      halo: { p: [4 * (1 - on), 0, (w === 'U' ? 2 : -2) * (1 - on)], r: [0, 0, 40 * (1 - on)], s: 0.25 + 0.75 * smooth(u / 0.6) + 0.06 * over },
      hand: { r: [0, 0, -90 * (1 - on)] },
      claw: { r: [CURL - 12 * over, 0, 0] },
    })), glow(0.25 * over));
  },
  // recalled: the hands draw in and the upper left one gives a little wave
  exit: (t, u) => {
    const up = win(u, 0, 0.85, 0.2);
    const wv = Math.sin(TAU * 2 * u) * up;
    return arms((w, ph, S) => ({
      halo: { p: [-2 * up, -1 * up, 1 * up], r: [0, w === 'U' && S === 'L' ? -20 * up : 0, 0] },
      hand: { r: [0, 0, w === 'U' && S === 'L' ? 35 * wv : 0] },
      claw: { r: [CURL - 10 * up, 0, 0] },
    }));
  },
};

const base = bipedClips({ face, tail: tails, hipH: 15.4, stride: 16, hopScale: 0.45, droop: 0.8, add });
const F = (kind, blink = 0) => face.pose(kind, blink);
const tailHold = (r) => Object.fromEntries(tails.map((n, i) => [n, { r: r.map((v) => v * (1 + 0.3 * i)) }]));
const earsBack = (a) => ({ earL: { r: [a, 0, 0] }, earR: { r: [a, 0, 0] } });

// windup: all four hands drawn back and raised, the fingers clenching; the body only settles back a hair
const windArms = (w) => (wk) => ({
  halo: { p: [1 * w, 3 * w, (wk === 'U' ? 2.4 : 3.4) * w], r: [0, -15 * w, 28 * w] },
  hand: { r: [0, 0, -30 * w] },
  claw: { r: [CURL + 22 * w, 0, 0] },
});
// the fling: the hands shot forwards at the foe, flat and converging, fingers splayed
const flingArms = (h) => (wk) => ({
  halo: { p: [-5 * h, (wk === 'U' ? -9.5 : -7.5) * h, (wk === 'U' ? -1 : 1.5) * h], r: [0, (wk === 'U' ? 14 : -22) * h, -80 * h] },
  hand: { r: [0, 0, 40 * h] },
  claw: { r: [CURL - 20 * h, 0, 0] },
});
const blend = (a, b, ka, kb) => ({
  halo: { p: a.halo.p.map((v, i) => v * ka + b.halo.p[i] * kb), r: a.halo.r.map((v, i) => v * ka + b.halo.r[i] * kb) },
  hand: { r: a.hand.r.map((v, i) => v * ka + b.hand.r[i] * kb) },
  claw: { r: a.claw.r.map((v, i) => (i === 0 ? CURL + (v - CURL) * ka + (b.claw.r[i] - CURL) * kb : 0)) },
});

const clips = {
  ...base,

  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.8);
      return merge({
        body: { r: [-3 * w, 0, 0] },
        head: { r: [5 * w, 0, 0] },
        ...F('open', 0.45 * w),
        ...earsBack(-15 * w),
        ...tailHold([-8 * w, 0, 0]),
      }, arms((wk) => windArms(w)(wk)), glow(0.25 * w));
    },
  },

  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const back = K(u, [[0, 1], [0.1, 1], [0.32, 0]]);
      const hit = K(u, [[0.08, 0], [0.4, 1], [0.64, 1], [1, 0]]);
      return merge({
        body: { r: [3 * hit - 3 * back, 0, 0] },
        head: { r: [4 * hit + 5 * back, 0, 0] },
        ...F('open', 0.35),
        ...earsBack(-15),
        ...tailHold([10 * hit - 8 * back, 0, 0]),
      }, arms((wk) => blend(windArms(1)(wk), flingArms(1)(wk), back, hit)), glow(0.25 * back + 0.35 * hit));
    },
  },

  // fidget: the four hands make a slow ring round it, the upper pair one way and the lower pair the other, while it
  // lifts its chin, half closes its eyes and the sigil glows
  idle_ring: {
    seconds: 3.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.12, 1], [0.88, 1], [1, 0]]);
      const th = 360 * smooth((u - 0.06) / 0.88);
      const out = {};
      for (const [w, dir] of [['U', 1], ['L', -1]]) {
        const a = ARMS[w];
        for (const S of ['L', 'R']) {
          const c = [S === 'L' ? a.c[0] : -a.c[0], a.c[1]];
          const ang = (dir * th * Math.PI) / 180;
          const x = c[0] * Math.cos(ang) - c[1] * Math.sin(ang);
          const y = c[0] * Math.sin(ang) + c[1] * Math.cos(ang);
          const ph = (w === 'U' ? 0 : 0.25) + (S === 'R' ? 0.5 : 0);
          out[`halo${w}${S}`] = { p: [x - c[0], y - c[1], 0.6 * osc(u, 2, ph) * on], r: [0, 0, dir * th] };
          out[`hand${w}${S}`] = { r: [0, 0, (S === 'L' ? 1 : -1) * 30 * osc(u, 1, ph) * on] };
          out[`claw${w}${S}`] = { r: [CURL + 8 * osc(u, 3, ph) * on, 0, 0] };
        }
      }
      return merge({
        body: { r: [-2 * on, 0, 0] },
        head: { r: [-7 * on, 0, 3 * osc(u, 1) * on] },
        ...F('open', 0.4 * on),
        ...earsBack(4 * on),
        ...tailHold([0, 0, 6 * osc(u, 1) * on]),
      }, out, glow(0.15 * on + 0.1 * on * osc(u, 4)));
    },
  },

  // fidget: the upper hands steeple in front of its chest, the lower ones turn palm up; it closes its eyes and the
  // brow sigil flares
  idle_steeple: {
    seconds: 3.0,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.24, 1], [0.76, 1], [1, 0]]);
      const flare = win(u, 0.32, 0.7, 0.1) * (0.75 + 0.25 * Math.sin(TAU * 3 * u));
      return merge({
        body: { r: [-2 * on, 0, 0] },
        head: { r: [-4 * on + 6 * flare, 0, 0] },
        ...F(on > 0.7 ? 'shut' : 'open', on * 1.4),
        ...earsBack(6 * on),
        ...tailHold([0, 0, 5 * on]),
      }, arms((w, ph) => (w === 'U'
        ? { halo: { p: [-7.5 * on, -7.7 * on, -3.8 * on], r: [0, 20 * on, -120 * on] }, hand: { r: [0, 0, 0] }, claw: { r: [CURL + 10 * on, 0, 0] } }
        : { halo: { p: [1 * on, -1 * on, 1 * on + 0.4 * osc(u, 2, ph) * on], r: [0, -15 * on, 0] }, hand: { r: [0, 0, 70 * on] }, claw: { r: [CURL + 14 * on, 0, 0] } })),
      glow(0.4 * flare, 0.15 * flare));
    },
  },
};

export default rigDef({ joints, assign, extras: face.extras, rigid: ['sigil', 'core'], clips });
