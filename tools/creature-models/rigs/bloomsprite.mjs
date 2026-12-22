// Bloomsprite's rig: a flower fairy no bigger than a rose. The model is a sculpt (sculpt/bloomsprite.mjs) with its own skin weights; this file has the skeleton
// (its pivots) and the clips. Feet planted by IK, arms through named poses, the staff in her right fist; four fans of petals that shiver, beat and fold; a
// rosebud of a hat a beat behind her head, a skirt of leaves in four parts, golden motes adrift. The face swaps parts: eyes, shut and happy lines, brows, the smile
// and the open mouth. Her fidgets are the old ones: twirling her staff, and a quick hover off her toes.
import { EYES, J, LEG } from '../sculpt/bloomsprite.mjs';
import { eyeJoints, eyes } from './glowtent.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser, planted } from './lib/kit.mjs';
import { euler, matR, mm, tr } from './lib/limbs.mjs';

const SIDES = ['L', 'R'];
const both2 = (fn) => Object.assign({}, ...SIDES.map((s, i) => fn(s, i ? -1 : 1)));
const joints = [
  { name: 'root', at: [0, 0, 0] }, { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'hat', parent: 'head', at: J.hat },
  ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: LEG[s].hip }, { name: `shin${s}`, parent: `leg${s}`, at: LEG[s].knee }, { name: `foot${s}`, parent: `shin${s}`, at: LEG[s].ankle }, { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }, { name: `wing${s}`, parent: 'chest', at: J.wing[s] }, { name: `wing2${s}`, parent: 'chest', at: J.wing2[s] }, { name: `brow${s}`, parent: 'head', at: EYES[s].at }]),
  ...eyeJoints(EYES), { name: 'smile', parent: 'head', at: J.mouth }, { name: 'mouth', parent: 'head', at: J.mouth, scale: HIDE }, ...['F', 'B', 'L', 'R'].map((k) => ({ name: `skirt${k}`, parent: 'body', at: J.skirt[k] })), { name: 'motes', parent: 'root', at: J.motes },
];
const stance = planted(LEG);
/** [upper arm, forearm] directions for the left arm; the right one mirrors x. Her head is big and her arms short: hands stay below the chin or wide of it. */
const { arm, arms } = armPoser(J, {
  raise: [[0.95, -0.25, 0.3], [0.75, -0.3, 0.8]], hip: [[0.9, 0.25, -0.65], [-0.55, -0.45, -0.75]], wide: [[1, -0.05, 0.05], [0.85, -0.3, 0.35]], up: [[0.85, -0.1, 0.6], [0.55, -0.15, 0.95]], low: [[0.7, 0.1, -0.8], [0.45, -0.1, -0.9]], back: [[0.65, 0.65, -0.55], [0.5, 0.35, -0.75]],
  cocked: [[0.95, 0.3, 0.1], [0.5, 0.1, 0.9]], thrust: [[0.45, -0.95, -0.05], [0.1, -1, 0.0]], guardUp: [[0.7, -0.75, -0.15], [-0.35, -0.75, 0.5]], curtsy: [[0.9, -0.1, -0.5], [0.75, -0.35, -0.35]], limp: [[0.5, -0.2, -0.9], [0.3, -0.45, -0.85]],
});
/** The staff held the way she holds it at rest whatever the arm does (`k` 1 all the way), turned over her fist by `spin` degrees. */
const staff = (q, spin = 0, k = 1) => { const back = euler(tr(mm(matR(q.armR.r), matR(q.foreR.r)))).map((v) => v * k); return { ...q, handR: { r: euler(mm(matR(back), matR([0, spin, 0]))) } }; };
const face = (kind = 'open', blink = 0, o = 0, brow = 0) => ({ ...eyes(kind, blink), smile: { s: o > 0.12 ? HIDE : 1 }, mouth: { s: o > 0.12 ? [0.65 + 0.35 * o, 1, 0.35 + 0.7 * o] : HIDE }, browL: { p: [0, 0, 0.24 * Math.max(0, brow)], r: [0, 11 * Math.min(0, brow) * -1, 0] }, browR: { p: [0, 0, 0.24 * Math.max(0, brow)], r: [0, -11 * Math.min(0, brow) * -1, 0] } });
/** The wings: `open` raises them (degrees), `back` folds them to the rear, `fl` the depth of the flutter, `n` flutters a clip. */
const wings = (u, { open = 0, back = 0, fl = 3, n = 2 } = {}) => both2((s, o) => ({ [`wing${s}`]: { r: [0, -o * (open * 0.6 + 0.5 * fl * osc(u, n)), o * (back + fl * osc(u, n, 0.05))] }, [`wing2${s}`]: { r: [0, o * (open * 0.45 + 0.5 * fl * osc(u, n, -0.12)), o * (back * 0.8 + 0.8 * fl * osc(u, n, -0.1))] } }));
/** What hangs: the hat (`nod` tips it, `tilt` to a side), the skirt (`puff` stands it off, `b` streams it back, `sw` sideways), the motes. */
const loose = (u, { n = 2, g = 1, nod = 0, tilt = 0, puff = 0, b = 0, sw = 0 } = {}) => ({
  hat: { r: [nod + 1.6 * g * osc(u, n, 0.25), tilt + 1.6 * g * osc(u, 1, 0.3), 0] },
  skirtF: { r: [-puff + 0.4 * b + 1.6 * g * osc(u, n, 0.1), 0.5 * sw, 0] }, skirtB: { r: [puff + b + 1.6 * g * osc(u, n, 0.4), 0.5 * sw, 0] }, skirtL: { r: [0.7 * b, -puff + sw + 1.6 * g * osc(u, n, 0.2), 0] }, skirtR: { r: [0.7 * b, puff + sw + 1.6 * g * osc(u, n, 0.7), 0] },
  motes: { p: [0.5 * osc(u, 1, 0.1), 0, 0.9 * osc(u, 1)], r: [0, 0, 7 * osc(u, 1, 0.2)] },
});

const clips = {
  // at her ease, one hand on her hip now and then, the wings opening and closing like a butterfly's
  idle: {
    seconds: 4.4,
    pose: (t, u) => {
      const b = osc(u, 2); const q = K(u, [[0, 0], [0.14, 0], [0.25, 17], [0.46, 17], [0.57, -13], [0.8, -13], [0.93, 0]]);
      return { ...stance([0.35 * osc(u, 1), 0, -0.14 - 0.08 * b], [0, 1.0 * osc(u, 1), 0]), body: { r: [0, 0, 1.4 * osc(u, 1, 0.1)] }, chest: { r: [-0.8 * b, 0, 0.14 * q], s: [1 + 0.01 * b, 1 + 0.016 * b, 1] }, head: { r: [1.4 * osc(u, 2, 0.3), 0.3 * q, 0.86 * q] }, ...face('open', blinks(u, [[0.18, 0.21], [0.51, 0.54], [0.86, 0.89], [0.9, 0.93]]), 0, 0.4 * win(u, 0.26, 0.45, 0.05)), ...arm('L', u, [[0, 'guard']], [0, 0, 0.07 * osc(u, 2, 0.1)]), ...arm('R', u, [[0, 'guard']], [0, 0, 0.05 * osc(u, 2, 0.4)]), ...wings(u, { fl: 7, n: 3 }), ...loose(u) };
    },
  },
  // a light, springy step, half of it done by the wings
  walk: {
    seconds: 0.66,
    pose: (t, u) => {
      const foot = (v0) => { const v = ((v0 % 1) + 1) % 1; const A = 2.5; if (v < 0.52) { const q = v / 0.52; return { p: [0, A * (2 * q - 1), 0.5 * smooth((q - 0.72) / 0.28)], r: [16 * smooth((q - 0.7) / 0.3) - 9 * smooth(1 - q / 0.2), 0, 0] }; } const q = (v - 0.52) / 0.48; return { p: [0, A * (1 - 2 * smooth(q)), 0.5 * (1 - q) + 1.7 * Math.sin(Math.PI * q)], r: [K(q, [[0, 16], [0.4, 24], [1, -9]]), 0, 0] }; };
      const s = osc(u, 1, 0.05); const w = osc(u, 1, 0.3);
      return { ...stance([0.3 * s, 0, -0.3 + 0.38 * osc(u, 2, 0.1)], [4, 2 * s, 0], { L: foot(u), R: foot(u + 0.5) }), body: { r: [2, 0, 5 * w] }, chest: { r: [2, -1.6 * s, -8 * w] }, head: { r: [-6 + 1.6 * osc(u, 2, 0.3), 0, 3 * w] }, ...face(), ...arm('L', 0.5 + 0.5 * w, [[0, 'back'], [1, 'guard']], [0, -0.15, 0]), ...arm('R', u, [[0, 'guard']], [0, 0.18 * w, 0.06 * osc(u, 2)]), ...wings(u, { fl: 12, n: 3, back: 12, open: 4 }), ...loose(u, { b: 11, g: 1.6, nod: 3, sw: 3 * s }) };
    },
  },
  // fidget: hand on hip, head on one side: well?
  idle_look: {
    seconds: 2.8,
    pose: (t, u) => { const on = K(u, [[0, 0], [0.16, 1], [0.78, 1], [0.95, 0]]); const tap = Math.max(0, osc(u, 6)) * win(u, 0.28, 0.72, 0.04); return { ...stance([0.7 * on, 0, -0.14 - 0.15 * on], [0, 3 * on, 0], { R: { p: [0, 0, 0.35 * tap], r: [-16 * tap, 0, 0] } }), body: { r: [0, 0, 4 * on] }, chest: { r: [0, 2 * on, 5 * on] }, head: { r: [2 * on, 12 * on, 14 * on] }, ...face('open', blinks(u, [[0.4, 0.44], [0.86, 0.9]]), 0, on), ...arm('L', on, [[0, 'guard'], [1, 'hip']]), ...arm('R', u, [[0, 'guard']]), ...wings(u, { fl: 5, n: 2, back: 6 * on }), ...loose(u, { tilt: 4 * on, sw: 3 * on }) }; },
  },
  // fidget: she sends the staff round in a full circle over her fist, wings shivering, very pleased with it
  idle_twirl: {
    seconds: 2.6,
    pose: (t, u) => { const on = K(u, [[0, 0], [0.16, 1], [0.8, 1], [0.96, 0]]); const spin = K(u, [[0.14, 0], [0.78, 720]]); return { ...stance([-0.4 * on, 0, -0.2 - 0.1 * osc(u, 4) * on], [0, -2 * on, 0]), body: { r: [0, 0, -3 * on] }, chest: { r: [-2 * on, -2 * on, -5 * on] }, head: { r: [-3 * on, -5 * on, -13 * on] }, ...face(on > 0.5 ? 'happy' : 'open', 0, on > 0.5 ? 0.7 : 0, on), ...staff(arm('R', on, [[0, 'guard'], [1, 'wide']]), spin), ...arm('L', on, [[0, 'guard'], [1, 'hip']]), ...wings(u, { fl: 3 + 4 * on, n: 10, open: 4 * on }), ...loose(u, { n: 4, g: 1.3, puff: 3 * on }) }; },
  },
  // fidget: the wings beat hard and up she goes, off her toes, legs dangling, and down again
  idle_hover: {
    seconds: 2.4,
    pose: (t, u) => { const up = K(u, [[0, 0], [0.16, -0.18], [0.36, 1], [0.7, 1], [0.92, 0]]); const h = Math.max(0, up); const c = Math.max(0, -up) * 5; const bob = 0.3 * osc(u, 6) * h; const dn = (k) => ({ p: [0.4 * k * h, 0.9 * h, 4.4 * h + bob], r: [34 * h, 0, 0] }); return { ...stance([0, 0, -0.14 - 1.2 * c + 4.8 * h + bob], [4 * h, 3 * osc(u, 2) * h, 0], { L: dn(-1), R: { ...dn(1), p: [0.4 * h, 1.6 * h, 4.0 * h + bob] } }), body: { r: [3 * c, 0, 0] }, chest: { r: [3 * c - 3 * h, 0, 0] }, head: { r: [4 * c - 5 * h, 0, 5 * h] }, ...face(h > 0.6 ? 'happy' : 'open', 0, h > 0.6 ? 0.55 : 0, h), ...arm('L', h, [[0, 'guard'], [1, 'wide']], [0, 0, 0.1 * osc(u, 6) * h]), ...arm('R', h, [[0, 'guard'], [1, 'curtsy']]), ...wings(u, { fl: 4 + 20 * h, n: 12, open: 6 * h }), ...loose(u, { n: 6, puff: 9 * h - 4 * c, g: 1 + h }) }; },
  },
  // battle: the staff drawn back over her shoulder, the wings flaring
  windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85); return { ...stance([-0.4 * w, 0.9 * w, -0.14 - 0.9 * w], [0, 0, 0]), body: { r: [2 * w, 0, -9 * w] }, chest: { r: [-3 * w, 0, -16 * w] }, head: { r: [3 * w, 0, 22 * w] }, ...face('open', 0.25 * w, 0, -w), ...arm('R', u, [[0, 'guard'], [0.85, 'cocked']]), handR: { r: [8 * w, -14 * w, 0] }, ...arm('L', u, [[0, 'guard'], [0.85, 'guardUp']]), ...wings(u, { open: 12 * w, back: -10 * w, fl: 3, n: 1 }), ...loose(u, { n: 1, puff: 5 * w, nod: -3 * w }) }; } },
  // battle: a lunge behind the rose of her staff; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => { const pre = K(u, [[0, 1], [0.26, 0]]); const hit = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const step = K(u, [[0.02, 0], [0.34, 1], [0.66, 1], [1, 0]]); const air = win(u, 0.02, 0.34, 0.14) + win(u, 0.68, 0.98, 0.14); const tw = 30 * hit - 25 * pre; return { ...stance([-0.4 * pre, 0.9 * pre - 2.2 * hit, -0.14 - 0.9 * pre - 0.6 * hit], [6 * hit, 0, 0], { R: { p: [0, -2.8 * step, 1.1 * air], r: [-10 * air, 0, 0] } }), body: { r: [4 * hit + 2 * pre, 0, 0.35 * tw] }, chest: { r: [4 * hit - 3 * pre, 0, 0.65 * tw] }, head: { r: [-8 * hit + 3 * pre, 0, -0.9 * tw] }, ...face('open', 0.25, 0.8 * hit, -1), ...arm('R', u, [[0, 'cocked'], [0.08, 'cocked'], [0.38, 'thrust'], [0.62, 'thrust'], [1, 'guard']]), handR: { r: [8 * pre + 62 * hit, -14 * pre, 0] }, ...arm('L', u, [[0, 'guardUp'], [0.36, 'back'], [0.62, 'back'], [1, 'guard']]), ...wings(u, { open: 12 * pre - 4 * hit, back: -10 * pre + 34 * hit, fl: 3, n: 2 }), ...loose(u, { n: 1, b: 16 * hit, puff: 5 * pre, nod: -3 * pre + 6 * hit }) }; },
  },
  // battle: hit: eyes screwed shut, arms and wings flung out
  hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const q = shake(u, 5); return { ...stance([0.4 * q, 1.0 * k, -0.14 - 0.7 * k], [-4 * k, 0, 2 * q]), body: { r: [-7 * k, 3 * q, 0] }, chest: { r: [-6 * k, 0, 4 * q] }, head: { r: [-12 * k, 7 * q, 6 * q + 5 * k] }, ...face(u > 0.06 ? 'shut' : 'open', 0, 0.9 * k, k), ...arms(k, [[0, 'guard'], [1, 'wide']]), handR: { r: [0, -16 * k, 0] }, ...wings(u, { open: 10 * k, back: -14 * k, fl: 6 * k, n: 3 }), ...loose(u, { nod: -9 * k, tilt: 6 * q, puff: 10 * k }) }; } },
  // battle: a smaller blow, taken behind her forearm and her wings
  recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return { ...stance([0, 0.8 * k, -0.14 - 0.8 * k]), body: { r: [2 * k, 0, 4 * k] }, chest: { r: [3 * k, 0, 6 * k] }, head: { r: [5 * k, 0, 4 * k] }, ...face(k > 0.4 ? 'shut' : 'open'), ...arm('L', k, [[0, 'guard'], [1, 'guardUp']]), ...arm('R', k, [[0, 'guard'], [1, 'curtsy']]), ...wings(u, { back: -22 * k, fl: 2, n: 1 }), ...loose(u, { n: 1, nod: 4 * k, puff: 3 * k }) }; } },
  // battle: out: she sways, sinks onto her heels and droops like a cut flower, wings folded down
  faint: {
    seconds: 0.9,
    pose: (t, u) => { const j = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const w = Math.sin(TAU * 1.5 * u) * (1 - d); return { ...stance([0.7 * w, 0.8 * j + 0.9 * d, -0.14 - 4.0 * d], [2 * d, 3 * w - 3 * d, 0], { L: { p: [0.6 * d, -0.7 * d, 0], r: [0, 0, 8 * d] }, R: { p: [-0.6 * d, -0.5 * d, 0], r: [0, 0, -8 * d] } }), body: { r: [-6 * j + 7 * d, 0, 0] }, chest: { r: [-5 * j + 9 * d, -3 * d, 4 * w] }, head: { r: [-9 * j + 13 * d, 12 * d, 6 * w + 4 * d] }, ...face(u > 0.05 ? 'shut' : 'open', 0, 0.8 * j), ...arm('L', u, [[0, 'guard'], [0.14, 'wide'], [0.72, 'limp']]), ...arm('R', u, [[0, 'guard'], [0.14, 'wide'], [0.72, 'curtsy']]), handR: { r: [0, -24 * d, 0] }, ...wings(u, { open: 8 * j - 26 * d, back: 30 * d, fl: 3 * (1 - d), n: 3 }), ...loose(u, { g: 1 - d, nod: 5 * d, tilt: 7 * d, puff: 15 * d }) }; },
  },
  // battle / evolution: a hop on her wings, staff to the sky
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => { const g = win(u, 0, 0.22, 0.1) + win(u, 0.84, 1, 0.08); const h = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.16) / 0.7)))); const k = K(u, [[0.1, 0], [0.3, 1], [0.86, 1], [1, 0]]); const f = (o, b) => ({ p: [0.4 * o * h, b * h, 4.0 * h], r: [30 * h, 0, 0] }); return { ...stance([0, 0, -0.14 - 0.8 * g + 4.6 * h], [0, 4 * osc(u, 1), 0], { L: f(1, 0.4), R: f(-1, 1.8) }), body: { r: [4 * g - 3 * k, 0, 0] }, chest: { r: [4 * g - 5 * k, 0, 6 * osc(u, 1) * k] }, head: { r: [5 * g - 6 * k, 6 * osc(u, 2) * k, 0] }, ...face(k > 0.3 ? 'happy' : 'open', 0, k, k), ...arm('L', u, [[0, 'guard'], [0.14, 'low'], [0.36, 'up'], [0.82, 'up'], [1, 'guard']]), ...staff(arm('R', u, [[0, 'guard'], [0.14, 'low'], [0.36, 'raise'], [0.82, 'raise'], [1, 'guard']])), ...wings(u, { open: 10 * k, fl: 16 * k, n: 5 }), ...loose(u, { puff: 11 * h - 4 * g, g: 1.5 }) }; },
  },
  // sent out: folded up like a bud, she opens
  enter: {
    seconds: 0.45,
    pose: (t, u) => { const c = 1 - smooth((u - 0.2) / 0.4); const over = win(u, 0.48, 0.98, 0.16); return { ...stance([0, -0.2 * c, -0.14 - 2.8 * c + 0.35 * over]), body: { r: [7 * c - 2 * over, 0, 0] }, chest: { r: [8 * c - 4 * over, 0, 0] }, head: { r: [8 * c - 6 * over, 0, 0] }, ...face(u < 0.3 ? 'shut' : over > 0.5 ? 'happy' : 'open', 0, 0.7 * over, over), ...arm('L', u, [[0, 'limp'], [0.3, 'limp'], [0.62, 'wide'], [1, 'guard']]), ...staff(arm('R', u, [[0, 'curtsy'], [0.3, 'curtsy'], [0.62, 'wide'], [1, 'guard']])), ...wings(u, { open: -20 * c + 12 * over, back: 34 * c - 8 * over, fl: 5, n: 3 }), ...loose(u, { nod: 4 * c - 4 * over, puff: 9 * c + 5 * over }) }; },
  },
  // recalled: a curtsy
  exit: { seconds: 0.35, pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return { ...stance([0, 0.2 * k, -0.14 - 1.3 * k], [0, 0, 0], { L: { p: [-0.5 * k, 1.9 * k, 0.5 * k], r: [24 * k, 0, 0] } }), body: { r: [6 * k, 0, 0] }, chest: { r: [6 * k, 0, 0] }, head: { r: [6 * k, 5 * k, 0] }, ...face(k > 0.4 ? 'happy' : 'open'), ...arms(k, [[0, 'guard'], [1, 'curtsy']]), ...wings(u, { open: 6 * k, back: 8 * k, fl: 4, n: 2 }), ...loose(u, { puff: 9 * k, nod: 3 * k }) }; } },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });
