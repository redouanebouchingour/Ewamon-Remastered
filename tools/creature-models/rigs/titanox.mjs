// Titanox's rig: a hunched titan with knuckles like wrecking balls. The model is a sculpt (sculpt/titanox.mjs) that brings
// its own skin weights, so this file only has the skeleton and the clips.
//
// It is heavy: feet planted by IK, a slow stomp, a two-fisted hammer blow from overhead. The pauldrons ride the shoulder
// half way with the arm (pad), each with an eye that blinks on its own time (padEye), the diamond in the chest beats
// (core), and the torn chains hang plumb whatever the limb above them does, trailing behind its swing (hang()).
import { HEAD, J, PAD_EYE_TILT } from '../sculpt/titanox.mjs';
import { K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { euler, matR, mm, mv, sub, tr, turn, unit } from './lib/limbs.mjs';
import { armPoser, eyeSlits as eyes, planted } from './lib/pose.mjs';

const SIDES = ['L', 'R'];
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [
    { name: `leg${s}`, parent: 'root', at: J.hip[s] },
    { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] },
    { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] },
    { name: `achain${s}`, parent: `foot${s}`, at: J.achain[s] },
  ]),
  { name: 'body', parent: 'root', at: J.body },
  { name: 'chest', parent: 'body', at: J.chest },
  { name: 'core', parent: 'chest', at: J.core },
  { name: 'head', parent: 'chest', at: J.head },
  { name: 'jaw', parent: 'head', at: J.jaw },
  ...SIDES.map((s) => ({ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: [HEAD.pitch, s === 'L' ? -20 : 20, 0] })),
  ...SIDES.flatMap((s) => [
    { name: `pad${s}`, parent: 'chest', at: J.pad[s] },
    { name: `padEye${s}`, parent: `pad${s}`, at: J.padEye[s], rot: [0, s === 'L' ? PAD_EYE_TILT : -PAD_EYE_TILT, 0] },
    { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] },
    { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] },
    { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] },
    { name: `wchain${s}`, parent: `fore${s}`, at: J.chain[s] },
  ]),
];
const byName = new Map(joints.map((j) => [j.name, j]));

// ---- pieces ---------------------------------------------------------------------------------------------------------

const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));

/** Arm poses as [upper arm, forearm] directions, written for the left arm; the right one mirrors x. */
const ARMS = {
  front: [[0.75, -0.95, -0.1], [-0.25, -0.75, 0.6]],
  over: [[0.34, -0.42, 0.95], [-0.85, -0.12, 0.6]],         // both fists joined over the head
  smash: [[0.12, -1, -0.42], [-0.42, -0.75, -0.6]],       // and down in front of it
  roar: [[0.95, 0.25, -0.62], [0.62, -0.75, -0.35]],      // thrown back and wide
  flex: [[1, -0.18, 0.12], [-0.12, -0.3, 1]],
  block: [[0.35, -0.95, 0.1], [-0.55, -0.35, 0.85]],
  flung: [[0.95, -0.1, -0.3], [0.7, -0.6, 0.4]],
  low: [[0.35, -0.5, -0.85], [0.02, -0.55, -0.85]],       // knuckles on the ground
  land: [[0.42, -0.62, -0.72], [0.06, -0.72, -0.62]],     // the same, held high enough for the wrist chains to clear the floor
  bound: [[0.12, -0.72, -0.72], [-0.62, -0.78, 0.08]],    // wrists together, as if still shackled
  rip: [[0.8, -0.55, -0.4], [0.75, -0.7, 0.25]],
  thump: [[0.55, -0.6, -0.6], [-0.95, -0.42, 0.28]],
  held: [[0.92, 0.32, 0.12], [0.94, 0.12, 0.3]],          // the film: hung out wide between the chains
  haul: [[0.92, -0.32, -0.1], [0.5, -0.72, 0.42]],        // pulling them in
  strain: [[0.8, -0.62, -0.16], [-0.1, -0.86, 0.46]],     // almost before the chest
  free: [[0.94, 0.3, 0.16], [0.66, -0.12, 0.8]],          // and thrown open
  far: [[0.66, 0.72, 0.05], [0.42, -0.5, 0.34]],          // the fist drawn all the way back
  punch: [[0.3, -0.98, 0.02], [-0.22, -1, 0.02]],         // straight through
};
const { arm } = armPoser(J, ARMS);
/** One arm, its pauldron lifting with it by `share` of the upper arm's turn. */
function limb(s, u, keys, sway, share = 0.6) {
  const q = arm(s, u, keys, sway);
  const rest = unit(sub(J.elbow[s], J.shoulder[s]));
  const M = matR(q[`arm${s}`].r);
  return { ...q, [`pad${s}`]: { r: euler(turn(rest, mv(M, rest), share)) } };
}
const arms = (u, keys, sway) => ({ ...limb('L', u, keys, sway), ...limb('R', u, keys, sway && [-sway[0], sway[1], sway[2]]) });
const guard = (u, amp = 0.03, c = 2) => ({ ...limb('L', u, [[0, 'guard']], [amp * osc(u, c, 0.1), 0, amp * osc(u, c, 0.35)]), ...limb('R', u, [[0, 'guard']], [-amp * osc(u, c, 0.2), 0, amp * osc(u, c, 0.5)]) });

/** The pauldron eyes' lids and the diamond's beat. */
const pads = (l = 0, r = l) => ({ padEyeL: { s: [1, 1, 1 - 0.93 * Math.min(1, l)] }, padEyeR: { s: [1, 1, 1 - 0.93 * Math.min(1, r)] } });
const beat = (s) => ({ core: { s } });
const thud = (u, n) => 1 + 0.07 * Math.max(0, osc(u, n)) ** 2;

// ---- the chains -----------------------------------------------------------------------------------------------------

/** Where a joint is and how it is turned in a pose. */
function fk(pose, name) {
  const j = byName.get(name); const q = pose[name] ?? {};
  const up = j.parent ? fk(pose, j.parent) : null;
  const off = sub(j.at, up ? up.at : [0, 0, 0]).map((v, i) => v + (q.p?.[i] ?? 0));
  const R = matR(q.r ?? [0, 0, 0]);
  return up ? { at: j.at, p: mv(up.R, off).map((v, i) => v + up.p[i]), R: mm(up.R, R) } : { at: j.at, p: off, R };
}
const lim = (x, a) => Math.max(-a, Math.min(a, x));
/** Hangs every chain plumb and lets it trail behind the limb's speed (from the pose a frame back). */
function hang(clip, loop) {
  const dt = 1 / 30; const pose = clip.pose;
  return {
    ...clip,
    pose: (t, u) => {
      const now = pose(t, u); const u0 = loop ? (u - dt / clip.seconds + 1) % 1 : Math.max(0, u - dt / clip.seconds);
      const was = pose(u0 * clip.seconds, u0);
      const out = {};
      for (const s of SIDES) {
        const a = fk(now, `fore${s}`); const b = fk(was, `fore${s}`);
        const tip = (f) => f.p.map((v, i) => v + mv(f.R, sub(J.chain[s], J.elbow[s]))[i]);
        const v = sub(tip(a), tip(b)).map((x) => x / dt);
        out[`wchain${s}`] = { r: euler(mm(tr(a.R), matR([lim(-0.42 * v[1], 55), lim(0.42 * v[0], 45), 0]))) };
        // the ankle's chain lies on the ground: it keeps level, and droops off a lifted foot
        const f = fk(now, `foot${s}`); const h = Math.max(0, f.p[2] - J.ankle[s][2]);
        out[`achain${s}`] = { r: euler(mm(tr(f.R), matR([0, (s === 'L' ? 1 : -1) * Math.min(50, h * 7), 0]))) };
      }
      return { ...now, ...out };
    },
  };
}

// ---- clips ----------------------------------------------------------------------------------------------------------

const clips = {
  // it stands and breathes like a bellows; the shoulders rise, the fists roll, a low growl
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.14, 0], [0.26, 14], [0.44, 14], [0.58, -12], [0.78, -12], [0.92, 0]]);
      return {
        ...stance([0.5 * osc(u, 1), 0.2 * osc(u, 1, 0.25), -0.45 - 0.3 * osc(u, 2, 0.25)], [0, 0.7 * osc(u, 1), 0]),
        body: { r: [1 + 0.8 * br, -0.9 * osc(u, 1), 1 * osc(u, 1, 0.1)] },
        chest: { r: [-1.8 * osc(u, 2, 0.1), 0, 1.6 * osc(u, 1, 0.1) + look * 0.12], s: [1 + 0.012 * br, 1 + 0.02 * br, 1 + 0.006 * br] },
        head: { r: [1.6 * osc(u, 2, 0.4), look * 0.15, look] },
        jaw: { r: [1.5 + 1.5 * osc(u, 2, 0.5) + 6 * win(u, 0.6, 0.76, 0.06), 0, 0] },
        ...eyes(blinks(u, [[0.36, 0.39], [0.86, 0.89]])), ...pads(blinks(u, [[0.12, 0.17], [0.66, 0.71]]), blinks(u, [[0.5, 0.55], [0.92, 0.96]])),
        ...guard(u), ...beat(thud(u, 4)),
      };
    },
  },

  // a stomp: the weight falls onto each foot, the shoulders roll over it, the arms swing like an ape's
  walk: {
    seconds: 1,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1;
        const down = 0.58; const A = 4.6; const x = (s === 'L' ? -1 : 1) * 1.3;
        if (v < down) { const q = v / down; return { p: [x, A * (2 * q - 1), 0.7 * smooth((q - 0.8) / 0.2)], r: [-10 * smooth(1 - q / 0.14) + 16 * smooth((q - 0.74) / 0.26), 0, 0] }; }
        const q = (v - down) / (1 - down);
        return { p: [x * (1 - 0.3 * Math.sin(Math.PI * q)), A * (1 - 2 * smooth(q)), 0.7 * (1 - q) + 2.9 * Math.sin(Math.PI * q)], r: [K(q, [[0, 16], [0.35, 24], [0.8, -8], [1, -10]]), 0, 0] };
      };
      const s = osc(u, 1, 0.22);
      return {
        ...stance([1.0 * osc(u, 1, 0.02), -0.5, -1.0 + 0.42 * osc(u, 2, -0.05)], [3, 2 * osc(u, 1, 0.02), 3 * s], { L: foot('L'), R: foot('R') }),
        body: { r: [4, -2.4 * osc(u, 1, 0.02), -3 * s] }, chest: { r: [3, 0, -6 * s] }, head: { r: [-6 + 1.4 * osc(u, 2, 0.1), 0, 6 * s] },
        jaw: { r: [2, 0, 0] }, ...eyes(0), ...pads(), ...beat(thud(u, 2)),
        ...limb('L', u, [[0, 'guard']], [0.06, 0.42 * s, 0.03 * osc(u, 2)]), ...limb('R', u, [[0, 'guard']], [-0.06, -0.42 * s, 0.03 * osc(u, 2)]),
      };
    },
  },

  // fidget: something over there; the head swings round, the near pauldron's eye narrows
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.18, 1], [0.76, 1], [0.94, 0]]);
      return {
        ...stance([0.7 * on, -0.2 * on, -0.45 - 0.4 * on + 0.2 * osc(u, 2)]),
        body: { r: [2 * on, 0, 5 * on] }, chest: { r: [2 * on, 0, 9 * on] }, head: { r: [2 * on, 5 * on, 24 * on] },
        jaw: { r: [2 + 7 * win(u, 0.36, 0.62, 0.08), 0, 0] }, ...eyes(0.4 * on * win(u, 0.2, 0.75, 0.08) + blinks(u, [[0.86, 0.9]])), ...pads(0.55 * on, 0),
        ...guard(u), ...beat(thud(u, 3)),
      };
    },
  },

  // fidget: it throws its head back and roars at the sky, the diamond blazing
  idle_roar: {
    seconds: 2.6,
    pose: (t, u) => {
      const g = win(u, 0.02, 0.22, 0.1); const on = K(u, [[0.14, 0], [0.26, 1], [0.7, 1], [0.9, 0]]);
      const q = Math.sin(TAU * 18 * u) * win(u, 0.24, 0.7, 0.05);
      return {
        ...stance([0.08 * q, 0.4 * on, -0.45 - 1.6 * g - 0.8 * on]),
        body: { r: [6 * g - 5 * on, 0, 0.4 * q] }, chest: { r: [8 * g - 12 * on, 0, 0.6 * q], s: [1 + 0.05 * on, 1 + 0.06 * on, 1] }, head: { r: [9 * g - 16 * on + 0.8 * q, 0, 0.8 * q] },
        jaw: { r: [2 + 26 * on + 1.5 * q, 0, 0] }, ...eyes(0.5 * on), ...pads(0), ...beat(1 + 0.3 * on + 0.04 * q),
        ...arms(u, [[0, 'guard'], [0.28, 'roar'], [0.7, 'roar'], [0.94, 'guard']], [0.012 * q, 0, 0.012 * q]),
      };
    },
  },

  // fidget: it holds its wrists together as if still bound, strains, and wrenches them apart; the chains jump
  idle_strain: {
    seconds: 3.2,
    pose: (t, u) => {
      const meet = K(u, [[0, 0], [0.2, 1], [0.5, 1], [0.57, 0]]); const rip = K(u, [[0.5, 0], [0.57, 1], [0.78, 1], [0.95, 0]]);
      const q = Math.sin(TAU * 20 * u) * win(u, 0.24, 0.52, 0.05);
      return {
        ...stance([0, 0.3 * rip, -0.45 - 1.4 * meet - 0.5 * rip]),
        body: { r: [6 * meet - 3 * rip, 0, 0.4 * q] }, chest: { r: [9 * meet - 8 * rip, 0, 0.5 * q] }, head: { r: [9 * meet + 4 * rip, 0, 10 * win(u, 0.64, 0.86, 0.08)] },
        jaw: { r: [2 + 20 * win(u, 0.5, 0.72, 0.05), 0, 0] }, ...eyes(0.55 * meet + blinks(u, [[0.8, 0.84]])), ...pads(0.6 * meet), ...beat(1 + 0.05 * Math.abs(q) + 0.2 * rip),
        ...arms(u, [[0, 'guard'], [0.2, 'bound'], [0.5, 'bound'], [0.58, 'rip'], [0.76, 'rip'], [0.96, 'guard']], [0.015 * q, 0, 0.01 * q]),
      };
    },
  },

  // battle: both fists go up overhead, the back arches, the diamond flares
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return {
        ...stance([0, 1.4 * w, -0.45 - 1.0 * w], [-2 * w, 0, 0]),
        body: { r: [-5 * w, 0, 0] }, chest: { r: [-11 * w, 0, 0] }, head: { r: [6 * w, 0, 0] }, jaw: { r: [2 + 14 * w, 0, 0] },
        ...eyes(0.25 * w), ...pads(0), ...beat(1 + 0.3 * w), ...arms(u, [[0, 'guard'], [0.4, 'front'], [0.85, 'over']]),
      };
    },
  },

  // battle: the hammer blow; it lands at u = 0.4 and the whole weight goes in behind it
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const hit = K(u, [[0.08, 0], [0.4, 1], [0.64, 1], [1, 0]]); const pre = K(u, [[0, 1], [0.32, 0]]);
      const jolt = win(u, 0.38, 0.56, 0.04); const step = K(u, [[0.02, 0], [0.34, 1], [0.66, 1], [1, 0]]); const air = win(u, 0.02, 0.34, 0.14) + win(u, 0.68, 0.98, 0.14);
      return {
        ...stance([0, 1.4 * pre - 3.2 * hit, -0.45 - 1.0 * pre - 2.6 * hit - 0.4 * jolt], [-2 * pre + 5 * hit, 0, 0], { L: { p: [0, -3.6 * step, 1.4 * air], r: [-9 * air, 0, 0] } }),
        body: { r: [-5 * pre + 9 * hit, 0, 0] }, chest: { r: [-11 * pre + 15 * hit, 0, 0] }, head: { r: [6 * pre - 15 * hit, 0, 0] }, jaw: { r: [16 * pre + 22 * hit, 0, 0] },
        ...eyes(0.25), ...pads(0), ...beat(1 + 0.3 * Math.max(pre, hit)),
        ...arms(u, [[0, 'over'], [0.1, 'over'], [0.26, 'front'], [0.4, 'smash'], [0.64, 'smash'], [1, 'guard']]),
        handL: { s: 1 + 0.1 * hit }, handR: { s: 1 + 0.1 * hit },
      };
    },
  },

  // battle: hit. The head snaps back, the arms fly, it skids over its heels
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return {
        ...stance([0.5 * sh, 1.9 * k, -0.45 - 1.2 * k], [-3 * k, 0, 2 * sh]),
        body: { r: [-7 * k, 2 * sh, 0] }, chest: { r: [-9 * k, 0, 4 * sh - 6 * k] }, head: { r: [-14 * k, 4 * sh, 5 * sh + 6 * k] }, jaw: { r: [2 + 17 * k, 0, 0] },
        ...eyes(u > 0.06 ? 1 : 0), ...pads(u > 0.06 ? 1 : 0), ...beat(1 - 0.12 * k), ...arms(k, [[0, 'guard'], [1, 'flung']]),
      };
    },
  },

  // battle: a smaller blow, taken on both forearms
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return {
        ...stance([0, 1.3 * k, -0.45 - 1.4 * k]), body: { r: [3 * k, 0, 0] }, chest: { r: [6 * k, 0, 0] }, head: { r: [7 * k, 0, 0] }, jaw: { r: [2, 0, 0] },
        ...eyes(0.6 * k), ...pads(0.8 * k), ...beat(1 - 0.06 * k), ...arms(k, [[0, 'guard'], [1, 'block']]),
      };
    },
  },

  // battle: knocked out. A jolt, the knees go, and it comes down on its knuckles with its head hanging
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      return {
        ...stance([0.8 * sway, 1.4 * jolt + 0.8 * d, -0.45 - 5.4 * d], [3 * d, 2 * sway - 2 * d, 0], { R: { p: [-0.5 * d, 2.0 * d, 0], r: [0, 0, -8 * d] }, L: { p: [0.6 * d, -0.6 * d, 0], r: [0, 0, 8 * d] } }),
        body: { r: [-6 * jolt + 14 * d, 0, 0] }, chest: { r: [-6 * jolt + 14 * d, -3 * d, 3 * sway] }, head: { r: [-12 * jolt + 17 * d, 7 * d, 5 * sway] }, jaw: { r: [2 + 12 * jolt + 8 * d, 0, 0] },
        ...eyes(Math.max(d * 1.6, jolt)), ...pads(Math.max(d * 1.4, jolt)), ...beat(1 - 0.35 * d), ...arms(u, [[0, 'guard'], [0.14, 'flung'], [0.74, 'low']], [0, 0, 0.75 * d]),
      };
    },
  },

  // battle / evolution: it gathers, then a double-biceps flex and a roar
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.16, 0], [0.34, 1], [0.86, 1], [1, 0]]); const q = Math.sin(TAU * 6 * u) * k;
      return {
        ...stance([0.1 * q, 0, -0.45 - 1.7 * g - 0.7 * k]), body: { r: [6 * g - 4 * k, 0, 0.5 * q] }, chest: { r: [8 * g - 10 * k, 0, 0.7 * q], s: [1 + 0.05 * k, 1 + 0.05 * k, 1] },
        head: { r: [9 * g - 9 * k, 0, 1.0 * q] }, jaw: { r: [2 + 26 * k + 2 * q, 0, 0] }, ...eyes(0.6 * g), ...pads(0.7 * g), ...beat(1 + 0.3 * k + 0.04 * q),
        ...arms(u, [[0, 'guard'], [0.18, 'bound'], [0.36, 'flex'], [0.84, 'flex'], [1, 'guard']], [0, 0, 0.03 * q]),
      };
    },
  },

  // sent out: it lands on its knuckles, the ground takes it, and it heaves itself up
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.22) / 0.5); const over = win(u, 0.55, 0.98, 0.16);
      return {
        ...stance([0, -0.4 * c, -0.45 - 5.0 * c + 0.5 * over]), body: { r: [15 * c - 2 * over, 0, 0] }, chest: { r: [12 * c - 5 * over, 0, 0] }, head: { r: [4 * c - 5 * over, 0, 0] },
        jaw: { r: [2 + 14 * over, 0, 0] }, ...eyes(u < 0.24 ? 1 : 0), ...pads(u < 0.4 ? 1 : 0), ...beat(1 + 0.3 * over), ...arms(u, [[0, 'land'], [0.3, 'land'], [0.82, 'guard']]),
      };
    },
  },

  // recalled: a fist to the diamond, and a nod
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = win(u, 0, 1.2, 0.38); const hit = win(u, 0.4, 0.66, 0.08);
      return {
        ...stance([0, 0.3 * k, -0.45 - 0.4 * k]), body: { r: [4 * k, 0, 0] }, chest: { r: [5 * k + 3 * hit, 0, 5 * k] }, head: { r: [9 * k, 0, 0] }, jaw: { r: [2, 0, 0] },
        ...eyes(k), ...pads(0.5 * k), ...beat(1 + 0.25 * hit), ...limb('R', u, [[0, 'guard'], [0.45, 'thump']]), ...limb('L', u, [[0, 'guard']]),
      };
    },
  },
};

// ---- the film's clip ------------------------------------------------------------------------------------------------

/** Rises to 1 over [a, b] and falls over [c, d] (seconds). */
const swell = (t, a, b, c, d) => smooth((t - a) / (b - a)) * (1 - smooth((t - c) / (d - c)));
/** Its first and last moment are the idle's own, joint by joint, so the film goes in and out without a jump. */
function atRest(clip, idle) {
  const T = clip.seconds; let home = null; const v3 = (s) => (Array.isArray(s) ? s : [s, s, s]);
  const mix = (a, b, k, d) => v3(a ?? d).map((v, i) => v + (v3(b ?? d)[i] - v) * k);
  return { ...clip, pose: (t, u) => {
    home ??= idle.pose(0, 0); const k = Math.max(1 - smooth(t / 0.14), smooth((t - T + 0.3) / 0.28)); const p = clip.pose(t, u);
    if (k <= 0) return p;
    return Object.fromEntries(Object.keys({ ...home, ...p }).map((j) => { const a = p[j] ?? {}; const b = home[j] ?? {}; return [j, { r: mix(a.r, b.r, k, 0), ...(a.p || b.p ? { p: mix(a.p, b.p, k, 0) } : {}), ...(a.s !== undefined || b.s !== undefined ? { s: mix(a.s, b.s, k, 1) } : {}) }]; }));
  } };
}

const signature = {
  seconds: 3.6, at: [1.61, 1.625, 1.64, 1.655, 2.045, 2.06, 2.075, 2.09, 2.11, 2.125],
  pose: (t) => {
    const T = 3.6; const u = t / T; const k = (list) => list.map(([a, n]) => [a / T, n]);
    // it hangs; it hauls once and is torn back; it hauls again and does not let go; nothing moves; it is free; the fist
    const hung = swell(t, 0.02, 0.14, 0.34, 0.5); const one = swell(t, 0.38, 0.6, 0.7, 0.8); const back = win(t, 0.72, 0.98, 0.07); const two = swell(t, 0.9, 1.3, 1.585, 1.62);
    const free = swell(t, 1.59, 1.65, 1.76, 1.92); const wind = swell(t, 1.78, 1.94, 1.98, 2.08); const leap = swell(t, 1.8, 1.92, 2.02, 2.1); const hit = swell(t, 2.03, 2.098, 2.5, 2.8); const rise = swell(t, 2.56, 2.84, 3.1, 3.42);
    const still = swell(t, 1.42, 1.45, 1.58, 1.59); const grow = one * 0.6 + smooth((t - 0.95) / 0.4) * (t < 1.6 ? 1 : 0) * (1 - 0.94 * still);
    const q = grow * (0.6 * Math.sin(t * TAU * 15) + 0.4 * Math.sin(t * TAU * 23.3 + 1.3)); const settle = hit * Math.exp(-Math.max(0, t - 2.1) * 8) * Math.sin(Math.max(0, t - 2.1) * 30); const roar = free * (0.7 * Math.sin(t * TAU * 19));
    const step = swell(t, 1.98, 2.08, 2.56, 2.95); const air = win(t, 1.86, 2.08, 0.06) + 0.7 * win(t, 2.56, 2.9, 0.14); const wide = swell(t, 0.05, 0.4, 2.6, 3.0);
    const beatAt = [0.06, 0.32, 0.56, 0.78, 0.98, 1.14, 1.28, 1.4]; const thump = beatAt.reduce((a, b) => a + Math.max(0, 1 - Math.abs(t - b - 0.04) / 0.07), 0);
    const L = k([[0, 'guard'], [0.12, 'held'], [0.38, 'held'], [0.62, 'haul'], [0.7, 'haul'], [0.79, 'held'], [0.92, 'held'], [1.3, 'strain'], [1.59, 'strain'], [1.65, 'free'], [1.76, 'free'], [1.94, 'front'], [2.03, 'front'], [2.1, 'roar'], [2.5, 'roar'], [2.86, 'free'], [3.1, 'free'], [3.45, 'guard']]);
    const R = k([[0, 'guard'], [0.12, 'held'], [0.38, 'held'], [0.62, 'haul'], [0.7, 'haul'], [0.79, 'held'], [0.92, 'held'], [1.3, 'strain'], [1.59, 'strain'], [1.65, 'free'], [1.76, 'free'], [1.94, 'far'], [2.035, 'far'], [2.1, 'punch'], [2.5, 'punch'], [2.86, 'free'], [3.1, 'free'], [3.45, 'guard']]);
    return {
      ...stance(
        [0.12 * q, 1.0 * hung - 1.6 * one + 1.6 * back - 2.4 * two + 1.0 * free + 1.4 * wind - 4.4 * hit, -0.45 - 3.4 * hung - 1.6 * one - 0.6 * back - 3.4 * two - 0.3 * free - 2.2 * wind - 3.2 * hit - 0.4 * settle - 0.4 * rise],
        [5 * hung + 5 * one - 4 * back + 9 * two - 6 * free + 4 * wind + 8 * hit, 0, -5 * wind + 5 * hit],
        { L: { p: [1.4 * wide, -0.8 * wide, 0], r: [0, 0, 7 * wide] }, R: { p: [-1.4 * wide, 1.4 * wide * (1 - step) - 5.4 * step, 1.9 * air], r: [-10 * air, 0, -8 * wide * (1 - step)] } },
      ),
      body: { r: [9 * hung + 4 * one - 5 * back + 7 * two - 8 * free + 2 * wind + 8 * hit - 7 * rise, 0, 0.4 * q - 11 * wind + 13 * hit] },
      chest: { r: [12 * hung + 5 * one - 8 * back + 9 * two - 14 * free + 3 * wind + 9 * hit - settle - 13 * rise, 0, 0.7 * q - 20 * wind + 25 * hit], s: [1 + 0.05 * (free + rise), 1 + 0.07 * (free + rise) + 0.015 * thump, 1] },
      head: { r: [20 * hung + 2 * one - 12 * back - 4 * two - 15 * free + roar - 13 * hit - 17 * rise, 6 * back, 0.9 * q + 27 * wind - 32 * hit] },
      jaw: { r: [2 + 4 * hung + 12 * one + 20 * back + 9 * two * (1 - 0.5 * still) + q + 32 * free + 2 * roar + 24 * hit + rise * (28 + 2 * Math.sin(t * TAU * 18)), 0, 0] },
      ...eyes(0.75 * hung + 0.35 * one + 0.6 * back + 0.3 * two - 0.1 * free), ...pads(0.9 * hung + 0.3 * two, 0.6 * hung + 0.5 * two), ...beat(1 + 0.24 * thump + 0.12 * two + 0.4 * free + 0.3 * hit),
      ...limb('L', u, L, [0.02 * q, 0.02 * q, 0.03 * q]), ...limb('R', u, R, [-0.02 * q, 0.02 * q, 0.03 * q]),
      handL: { s: 1 + 0.06 * free }, handR: { s: 1 + 0.06 * free + 0.2 * hit },
    };
  },
};

const LOOPS = new Set(['idle', 'walk']);
const hung = Object.fromEntries(Object.entries({ ...clips, signature }).map(([n, c]) => [n, hang({ ...c, pose: (t, u) => merge(c.pose(t, u)) }, LOOPS.has(n))]));
export default rigDef({ joints, clips: { ...hung, signature: atRest(hung.signature, hung.idle) } });
