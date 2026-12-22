// Blizzhowl's rig: the eight-tailed snow fox. The model is a sculpt (sculpt/blizzhowl.mjs) with its own skin weights; this file has the skeleton (its pivots) and the
// clips. It stands on Shiveruff's four-legged clips (`beast`), longer in the stride and slyer; what is its own is the wheel of tails, each on two joints, that
// sways out of step, folds when it streams, and opens when it is proud of itself. The mouth is sculpted laughing: the clips shut it.
import { EYES, J, JAW, LEG, PIVOT, TAILS } from '../sculpt/blizzhowl.mjs';
import { K, merge, osc, rigDef, win } from './lib/anim.mjs';
import { beast, eyeJoints, faceOf, legJoints } from './shiveruff.mjs';

const SIDES = ['L', 'R'];
/** The joints of a fox with a wheel of tails; the wheel's own frame is upright, so ry turns a tail within it and rx tips it back. */
export const foxJoints = ({ J: P, LEG: L, EYES: E, TAILS: T }, glad = true) => [
  { name: 'root', at: [0, 0, 0] }, ...legJoints(L), { name: 'body', parent: 'root', at: P.body }, { name: 'chest', parent: 'body', at: P.chest }, { name: 'head', parent: 'chest', at: P.head }, { name: 'jaw', parent: 'head', at: P.jaw }, ...eyeJoints(E, 'head', glad),
  ...SIDES.map((s) => ({ name: `ear${s}`, parent: 'head', at: P.ear[s] })), { name: 'ruffC', parent: 'chest', at: P.ruffC }, ...SIDES.map((s) => ({ name: `ruff${s}`, parent: 'chest', at: P.ruffS[s] })),
  ...T.flatMap((t, i) => [{ name: `tail${i + 1}a`, parent: 'body', at: P.tail[i][0] }, { name: `tail${i + 1}b`, parent: `tail${i + 1}a`, at: P.tail[i][1] }]),
];
export const foxEars = (up, turn = 0) => ({ earL: { r: [-6 * up, -6 * up, turn] }, earR: { r: [-6 * up, 6 * up, turn] } });
/**
 * wheel(u, o): every tail sways a little after the one above it, mirrored; `open` spreads them from the middle (< 0 folds them up), `tip` tips the wheel back (> 0) or forward,
 * `curl` bends the outer halves back; `drop` lets the lower ones sink no further than the ground.
 */
export const wheel = (T) => (u, { amp = 1, cycles = 1, open = 0, tip = 0, curl = 0 } = {}) => Object.fromEntries(T.flatMap((t, i) => {
  const o = Math.sign(t.deg) || 1; const a = Math.abs(t.deg); const lag = a / 260 + (o < 0 ? 0.06 : 0); const k = 0.55 + a / 150; const low = Math.max(0, a - 75) / 40;   // the lowest keep off the ground
  const s = osc(u, cycles, -lag); const q = osc(u, cycles, -lag - 0.18);
  return [[`tail${i + 1}a`, { r: [2.2 * amp * osc(u, cycles, -lag + 0.2) - tip * (1 - 0.7 * low), o * (2.4 * amp * k * s + open * (a / 60) * (open > 0 ? 1 - Math.min(1, low) : 1)), 0] }], [`tail${i + 1}b`, { r: [3 * amp * q - curl, o * 3.4 * amp * k * q, 0] }]];
}));
export const foxAir = (spin, g0 = 1) => (u, { g = 1, back = 0, up = 0, down = 0, cycles = 1 } = {}) => merge(spin(u, { amp: g, cycles, open: 5 * up - 9 * Math.max(0, back) - 4 * down, tip: 12 * Math.max(0, back) - 6 * Math.max(0, -back) - 5 * up + 3 * down, curl: 8 * Math.max(0, back) - 4 * up }), {
  ruffC: { r: [1.8 * g0 * g * osc(u, cycles * 2, 0.1) + 5 * back - 6 * up - 7 * down, 0, 1.2 * g * osc(u, cycles, 0.2)], s: 1 + 0.03 * up }, ruffL: { r: [0, 1.6 * g * osc(u, cycles * 2, 0.3) - 4 * up, 3 * back], s: 1 + 0.03 * up }, ruffR: { r: [0, -1.6 * g * osc(u, cycles * 2, 0.4) + 4 * up, -3 * back], s: 1 + 0.03 * up },
});

const face = faceOf(JAW.open, 0.75); const air = foxAir(wheel(TAILS));
const { clips, stand } = beast({ LEG, PIVOT, face, ears: foxEars, air, A: 4.0, lift: 2.6, pace: 0.6, sink: 4.6, rest: 0.75, bounce: 0.55, look: 16, rear: 0, toe: 5 });

Object.assign(clips, {
  // fidget: it sits back a little, points its nose at the sky and howls, the wheel spread wide
  idle_howl: { seconds: 2.8, pose: (t, u) => {
    const g = win(u, 0.02, 0.24, 0.1); const k = K(u, [[0.14, 0], [0.3, 1], [0.72, 1], [0.9, 0]]); const q = osc(u, 18) * k;
    return merge(stand([0, 1.0 * k - 0.4 * g, -1.0 * g - 0.8 * k], [2 * g - 9 * k, 0, 0]), air(u, { up: 1.3 * k, g: 1 + 0.6 * k, cycles: 2 }), { chest: { r: [3 * g - 7 * k, 0, 0], s: [1 + 0.03 * k, 1, 1 + 0.03 * k] }, head: { r: [9 * g - 20 * k, 0, 0.8 * q] } }, face(k > 0.4 ? 'shut' : 'open', 0.3 * g, 0.75 * (1 - g) * (1 - k) + (0.95 + 0.1 * osc(u, 9)) * k), foxEars(-1.6 * k - 0.4 * g));
  } },
  // fidget: a sly one: it lowers its head, narrows its eyes and lets the tails ripple round one after the other
  idle_sly: { seconds: 2.6, pose: (t, u) => {
    const k = K(u, [[0, 0], [0.16, 1], [0.8, 1], [0.96, 0]]);
    return merge(stand([0.8 * k, -0.6 * k, -1.2 * k + 0.12 * osc(u, 3)], [3 * k, 0, 3 * k]), air(u, { g: 1 + 1.8 * k, cycles: 2, up: 0.4 * k }), { chest: { r: [2 * k, 0, 5 * k] }, head: { r: [-3 * k, 9 * k, 10 * k + 3 * osc(u, 2) * k] } }, face('open', 0.42 * k, 0.75 - 0.4 * k), foxEars(-0.5 * k + 0.9 * win(u, 0.4, 0.5, 0.03)));
  } },
});

export default rigDef({ joints: foxJoints({ J, LEG, EYES, TAILS }), clips });
