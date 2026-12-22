// Resilithorn's rig: a walking thicket on four legs with two long arms. The model is a sculpt (sculpt/resilithorn.mjs) with its own skin weights; this file has the
// skeleton (its pivots) and the clips. Four feet planted by IK, a heavy diagonal walk (gait() of rigs/resilian.mjs); an upright chest that turns on the trunk,
// arms through named poses, the tail in three links; antlers follow the head a hair late, their berries swing after them and hang plumb. Fidgets, both as
// before: it combs an antler with its claws (idle_groom) and shakes its crown till the berries rattle (idle_rattle).
import { EYES, HANDS, J, LEG } from '../sculpt/resilithorn.mjs';
import { SIDES, eyeJoints, eyes, pair, rotOf, upright } from './darkone.mjs';
import { K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser, fourPaws } from './lib/kit.mjs';
import { gait } from './resilian.mjs';

const FEET = Object.keys(LEG); const FRONT = ['FL', 'FR'];
const joints = [
  { name: 'root', at: [0, 0, 0] }, ...FEET.flatMap((n) => [{ name: `leg${n}`, parent: 'root', at: LEG[n].hip }, { name: `shin${n}`, parent: `leg${n}`, at: LEG[n].knee }, { name: `foot${n}`, parent: `shin${n}`, at: LEG[n].ankle }]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'bib', parent: 'chest', at: J.bib }, { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw }, ...eyeJoints(EYES),
  ...SIDES.flatMap((s) => [{ name: `antler${s}`, parent: 'head', at: J.antler[s] }, { name: `berries${s}`, parent: `antler${s}`, at: J.berries[s] }, { name: `ant1${s}`, parent: 'head', at: J.ant1[s] }, { name: `ant2${s}`, parent: `ant1${s}`, at: J.ant2[s] }, { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s], rot: rotOf(HANDS[s]) }]),
  ...J.tail.map((at, i) => ({ name: `tail${i + 1}`, parent: i ? `tail${i}` : 'body', at })),
];
const stand = fourPaws(LEG, J.body);
const walk = gait(FEET, (n) => (n === 'FL' || n === 'BR' ? 0 : 0.5), { step: 2.7, lift: 2.2, down: 0.62 });
const { arm } = armPoser(J, {
  up: [[0.9, -0.35, 0.5], [0.45, -0.6, 0.9]], wide: [[1, -0.05, 0.1], [0.85, -0.5, 0.3]], back: [[0.85, 0.45, 0.35], [0.5, -0.2, 1]], swipe: [[0.45, -0.95, 0], [-0.4, -1, -0.15]], ward: [[0.55, -0.85, 0.1], [-0.55, -0.6, 0.75]], limp: [[0.75, -0.2, -0.75], [0.35, -0.55, -0.7]], trail: [[0.8, 0.3, -0.6], [0.55, -0.35, -0.85]],
  comb: [[0.6, -0.55, 0.75], [-0.12, -0.1, 1]], low: [[0.6, -0.7, -0.5], [0.2, -0.85, -0.45]],
});
const feet = (list, f) => Object.fromEntries(list.map((n) => [n, f(n, n.at(-1) === 'L' ? 1 : -1)]));

/** One frame: root p / r over the planted feet, chest c, head h, eye, jaw, arm keys L / R over k, the claws `grip`, tail [lift, side, amp], berries' swing `bz` degrees, feelers back `fb`. */
function say(u, { p = [0, 0, 0], r = [0, 0, 0], c = [0, 0, 0], h = [0, 0, 0], step = {}, eye = ['open', 0, 0], jaw = 0, k = u, L = [[0, 'guard']], R = L, sL = [0, 0, 0], sR = sL, grip = [0, 0], t = [0, 0, 3], n = 1, bz = 4, fb = 0 }) {
  const q = merge(stand(p, r, step), { chest: { r: c }, bib: { r: [-0.8 * (r[0] + c[0]) + 1.5 * osc(u, n, 0.2), 0, 0] }, head: { r: [h[0] - 2, h[1], h[2]] }, jaw: { r: [24 * jaw, 0, 0] } }, eyes(...eye), arm('L', k, L, sL), arm('R', k, R, sR), {
    handL: { r: [-grip[0], 0, 0] }, handR: { r: [-grip[1], 0, 0] }, ...Object.fromEntries([1, 2, 3].map((i) => [`tail${i}`, { r: [t[0] * (i === 1 ? 0.6 : 0.4) + 0.3 * t[2] * osc(u, n, 0.1 * i), 0, t[1] * 0.4 + t[2] * osc(u, n, -0.13 * i)] }])),
    antlerL: { r: [-0.05 * h[0], 0.8 * osc(u, n * 2, 0.1), 0] }, antlerR: { r: [-0.05 * h[0], 0.8 * osc(u, n * 2, 0.3), 0] }, ...pair('ant1', [-fb + 4 * osc(u, n * 2, 0.1), 0, 0]), ...pair('ant2', [-fb + 6 * osc(u, n * 2, -0.05), 0, 0]),
  });
  // berries hang plumb, and swing
  return SIDES.reduce((a, s, i) => merge(upright(a, `berries${s}`, ['root', 'body', 'chest', 'head', `antler${s}`], 0.85), { [`berries${s}`]: { r: [bz * osc(u, n * 2, 0.15 + 0.3 * i), bz * osc(u, n, 0.4 * i), 0] } }), q);
}

const clips = {
  // standing: the trunk breathes, the crowned head turns slowly, the claws open and close
  idle: { seconds: 4, pose: (t, u) => { const look = K(u, [[0, 0], [0.14, 0], [0.26, 15], [0.45, 15], [0.6, -13], [0.8, -13], [0.94, 0]]); return say(u, { p: [0.25 * osc(u, 1), 0, -0.3 + 0.16 * osc(u, 2)], r: [0.3 * osc(u, 2, 0.2), 0.7 * osc(u, 1), 0], c: [1.4 * osc(u, 2, 0.1), 0.6 * osc(u, 1, 0.2), look * 0.25], h: [1.4 * osc(u, 2, 0.35), look * 0.2, look * 0.8], eye: ['open', blinks(u, [[0.36, 0.395], [0.7, 0.735]])], jaw: 0.05 + 0.05 * osc(u, 2), sL: [0, 0, 0.05 * osc(u, 2, 0.1)], sR: [0, 0, 0.05 * osc(u, 2, 0.4)], grip: [5 * osc(u, 2, 0.2), 5 * osc(u, 2, 0.6)], bz: 3 }); } },
  // a heavy walk, shoulders rolling, arms swinging against the legs
  walk: { seconds: 1.0, pose: (t, u) => { const s = osc(u, 1, 0.2); return say(u, { p: [0.45 * s, 0, -0.55 + 0.3 * osc(u, 2, 0.05)], r: [0.9 * osc(u, 2, 0.3), 1.9 * s, 1.6 * s], c: [2 + 1.4 * osc(u, 2, 0.15), -1.6 * s, -4 * s], h: [-1 + 2 * osc(u, 2, 0.4), 0, 2.6 * s], step: walk(u), eye: ['open', 0.05], jaw: 0.06, L: [[0, 'low']], R: [[0, 'low']], sL: [0, 0.35 * s, 0.12 * s], sR: [0, -0.35 * s, -0.12 * s], grip: [8, 8], t: [4, 0, 6], bz: 7, fb: 6 }); } },
  // fidget: the head tips over, one antler low, and it peers at you
  idle_look: { seconds: 2.8, pose: (t, u) => { const o = K(u, [[0, 0], [0.18, 1], [0.74, 1], [0.93, 0]]); return say(u, { p: [0.5 * o, -0.7 * o, -0.7 * o], r: [2 * o, 2 * o, 2 * o], c: [6 * o, 0, 6 * o], h: [-6 * o, 17 * o, 14 * o], eye: ['open', blinks(u, [[0.48, 0.53]]), o], jaw: 0.1 * o, k: o, L: [[0, 'guard'], [1, 'low']], R: [[0, 'guard'], [1, 'ward']], sR: [0, 0, -0.5 * o], grip: [6 * o, 12 * o], t: [4 * o, -10 * o, 3], bz: 6 * o + 2 }); } },
  // fidget: it combs its left antler with its claws, eyes half shut
  idle_groom: { seconds: 3, pose: (t, u) => { const o = K(u, [[0, 0], [0.16, 1], [0.8, 1], [0.95, 0]]); const rub = osc(u, 5) * win(u, 0.18, 0.8, 0.06); return say(u, { p: [-0.5 * o, 0, -0.5 * o], r: [0, -1.5 * o, 0], c: [2 * o, 3 * o, 3 * o], h: [4 * o + 1.6 * rub, 13 * o + 2 * rub, -5 * o], eye: ['open', 0.62 * o], L: [[0, 'guard'], [0.17, 'comb'], [0.8, 'comb'], [0.97, 'guard']], sL: [0.1 * rub, 0, 0.16 * rub], R: [[0, 'guard'], [0.2, 'low'], [0.8, 'low'], [1, 'guard']], grip: [10 * o + 14 * rub, 6 * o], t: [3 * o, 8 * o, 4], bz: 6 + 6 * Math.abs(rub) }); } },
  // fidget: it shakes its whole crown till the berries rattle
  idle_rattle: { seconds: 2, pose: (t, u) => { const o = win(u, 0.06, 0.94, 0.12); const a = osc(u, 7) * win(u, 0.16, 0.86, 0.1); const q = say(u, { p: [0.2 * a, 0, -0.9 * o], r: [2 * o, 1.2 * a, 0], c: [5 * o, 2 * a, 3 * a], h: [2 * o, 9 * a, 8 * a], eye: [o > 0.5 ? 'shut' : 'open', 0], jaw: 0.25 * o, k: o, L: [[0, 'guard'], [1, 'low']], grip: [12 * o, 12 * o], t: [6 * o, 0, 7], n: 2, bz: 16 * o + 2, fb: 8 * o }); return merge(q, { antlerL: { r: [0, 3.5 * osc(u, 7, -0.1) * o, 0] }, antlerR: { r: [0, 3.5 * osc(u, 7, -0.1) * o, 0] } }); } },
  // battle: it heaves its front off the ground, one arm drawn back over the shoulder
  windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85); return say(u, { p: [0, 1.4 * w, 0.3 * w], r: [-9 * w, 0, -4 * w], c: [-8 * w, 0, -16 * w], h: [10 * w, 0, 18 * w], step: feet(FRONT, (n, o) => ({ p: [0.4 * o * w, -0.6 * w, n === 'FR' ? 3.2 * w : 0.6 * w] })), eye: ['open', 0.25 * w], jaw: 0.4 * w, R: [[0, 'guard'], [0.85, 'back']], L: [[0, 'guard'], [0.85, 'wide']], grip: [0, -14 * w], t: [8 * w, 0, 0], bz: 2, fb: 14 * w }); } },
  // battle: the claw comes down with all its weight behind it, at u = 0.4
  lunge: { seconds: 0.3, pose: (t, u) => { const pre = K(u, [[0, 1], [0.24, 0]]); const hit = K(u, [[0.08, 0], [0.38, 1], [0.62, 1], [1, 0]]); return say(u, { p: [0, 1.4 * pre - 3.4 * hit, 0.3 * pre - 0.9 * hit], r: [-9 * pre + 5 * hit, 0, -4 * pre + 3 * hit], c: [-8 * pre + 9 * hit, 0, -16 * pre + 20 * hit], h: [10 * pre - 12 * hit, 0, 18 * pre - 20 * hit], step: { FL: { p: [0, -1.4 * hit, 0.6 * pre] }, FR: { p: [-0.4 * pre, -0.6 * pre - 3.4 * hit, 3.2 * pre] } }, eye: ['open', 0.2], jaw: 0.4 * pre + 0.9 * hit, R: [[0, 'back'], [0.1, 'back'], [0.38, 'swipe'], [0.62, 'swipe'], [1, 'guard']], L: [[0, 'wide'], [0.38, 'trail'], [0.62, 'trail'], [1, 'guard']], grip: [0, -14 * pre + 26 * hit], t: [8 * pre + 5 * hit, 0, 0], bz: 6, fb: 14 }); } },
  hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5); return say(u, { p: [0.4 * sh, 1.5 * k, -0.7 * k], r: [-4 * k, 2 * sh, 3 * sh], c: [-9 * k, 3 * sh, 5 * sh], h: [-6 * k, 7 * sh, 7 * sh], eye: [u > 0.05 ? 'shut' : 'open', 0], jaw: 0.8 * k, k, L: [[0, 'guard'], [1, 'wide']], grip: [-16 * k, -16 * k], t: [7 * k, 0, 4], n: 2, bz: 12 * k, fb: 18 * k }); } },
  recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return say(u, { p: [0, 0.8 * k, -0.7 * k], r: [-1 * k, 0, 3 * k], c: [4 * k, 0, 6 * k], h: [0, 0, 4 * k], eye: ['open', 0.7 * k], k, L: [[0, 'guard'], [1, 'ward']], R: [[0, 'guard'], [1, 'low']], grip: [16 * k, 10 * k], t: [2 * k, 0, 0], bz: 5 * k, fb: 10 * k }); } },
  // battle: knocked out: the front legs go, then the back, and the great head comes down to rest on its chest
  faint: { seconds: 0.9, pose: (t, u) => { const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.5); const late = smooth((u - 0.34) / 0.46); const sway = Math.sin(TAU * 1.5 * u) * (1 - d); return say(u, { p: [0.4 * sway, 0.8 * jolt, 0.2 * jolt - 3.4 * d], r: [-3 * jolt + 4 * d, 2 * sway + 3 * late, 0], c: [-6 * jolt + 9 * d, 3 * sway, 0], h: [-6 * jolt + 4 * d, 12 * late, -7 * late], step: feet(FEET, (n, o) => ({ p: [o * 0.9 * d, n[0] === 'F' ? -0.8 * d : 0.6 * d, 0] })), eye: [u > 0.06 ? 'shut' : 'open', 0], jaw: 0.7 * jolt + 0.3 * d, L: [[0, 'guard'], [0.14, 'wide'], [0.62, 'limp']], sL: [0.12 * d, 0, 0.34 * d], sR: [-0.12 * d, 0, 0.34 * d], grip: [6 * d, 6 * d], t: [6 * jolt + 10 * d, 8 * late, 1], bz: 8 * (1 - d), fb: -10 * late }); } },
  // battle / evolution: it rears and roars, arms thrown up
  celebrate: { seconds: 0.6, pose: (t, u) => { const g = win(u, 0, 0.22, 0.1); const k = K(u, [[0.12, 0], [0.38, 1], [0.74, 1], [1, 0]]); return say(u, { p: [0, 1.4 * k, -0.8 * g + 1.4 * k], r: [2 * g - 13 * k, 0, 0], c: [6 * g - 4 * k, 0, 5 * osc(u, 2) * k], h: [2 * g + 6 * k, 5 * osc(u, 2) * k, 0], step: feet(FRONT, (n, o) => ({ p: [0.5 * o * k, -0.8 * k, 4.6 * k + 0.8 * osc(u, 3, o > 0 ? 0 : 0.5) * k], r: [16 * k, 0, 0] })), eye: ['open', 0, 1.2 * k], jaw: 0.95 * k, L: [[0, 'guard'], [0.16, 'low'], [0.38, 'up'], [0.76, 'up'], [1, 'guard']], sL: [0, 0, 0.12 * osc(u, 4) * k], sR: [0, 0, -0.12 * osc(u, 4) * k], grip: [14 * g - 14 * k, 14 * g - 14 * k], t: [12 * k, 0, 5], n: 2, bz: 12 * k, fb: 8 * k }); } },
  // sent out: a mossy heap that unfolds, arms and antlers last
  enter: { seconds: 0.45, pose: (t, u) => { const c = 1 - smooth((u - 0.16) / 0.42); const over = win(u, 0.52, 0.96, 0.18); return say(u, { p: [0, 0, -3.2 * c + 0.3 * over], r: [3 * c - 2 * over, 0, 0], c: [9 * c - 6 * over, 0, 0], h: [3 * c - 4 * over, 0, 0], eye: [u < 0.18 ? 'shut' : 'open', 0, over], jaw: 0.7 * over, L: [[0, 'ward'], [0.2, 'ward'], [0.6, 'wide'], [0.78, 'wide'], [1, 'guard']], sL: [0, 0, -0.1 * c], grip: [16 * c - 12 * over, 16 * c - 12 * over], t: [8 * c + 5 * over, 0, 2], bz: 6 + 6 * over, fb: 14 * c }); } },
  // recalled: a slow nod of the crown, one claw laid on its chest
  exit: { seconds: 0.35, pose: (t, u) => { const k = smooth(u / 0.65); return say(u, { p: [0, 0.3 * k, -0.9 * k], r: [2 * k, 0, 0], c: [7 * k, 0, 0], h: [3 * k, 4 * k, 0], eye: ['open', 0.6 * k], L: [[0, 'guard'], [0.65, 'low']], R: [[0, 'guard'], [0.65, 'ward']], sR: [0, 0, -0.45 * k], grip: [6 * k, 14 * k], t: [3 * k, 0, 2], bz: 6 }); } },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });
