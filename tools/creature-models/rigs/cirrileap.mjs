// Cirrileap's rig: the ram of the high clouds. The model is a sculpt (sculpt/cirrileap.mjs) with its own skin weights; this file has the skeleton (its pivots) and the clips. Four slim legs planted by IK on
// Shiveruff's four-legged clips (`beast`), long-striding and springy, the head carried high; two great wings in two links that breathe with it, beat on every leap and fold when it is hit; a thunderhead of a tail that
// rolls behind. Gustuff's skeleton (`winged`) with the bigger wings.
import { EYES, J, JAW, LEG, PIVOT } from '../sculpt/cirrileap.mjs';
import { pair, winged } from './gustuff.mjs';
import { K, TAU, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { beast, faceOf } from './shiveruff.mjs';

const joints = winged({ LEG, J, EYES, wings: [['wing', 'chest', J.wing], ['wing2', 'wing?', J.wing2]] });
const face = faceOf(JAW.open, 0.8);
/** The wings: `up` lifts them (< 0 lowers), `fold` 0..1 swings them back along the flanks, `tip` bends the outer half on its own. */
const wing = (up, fold = 0, tip = 0) => merge(pair('wing', [6 * fold, -up + 10 * fold, 52 * fold]), pair('wing2', [4 * fold, -0.55 * up + 14 * fold - tip, 20 * fold]));
const air = (u, { g = 1, back = 0, up = 0, down = 0, cycles = 1 } = {}) => merge(wing(2.6 * g * osc(u, cycles * 2, 0.1) + 9 * up - 26 * down, 0.12 * back + 0.35 * down, 3.4 * g * osc(u, cycles * 2, -0.08)), {
  tail1: { r: [2.4 * g * osc(u, cycles * 2, 0.15) + 8 * up + 3 * back - 5 * down, 0, 5 * g * osc(u, cycles, 0.3)], s: 1 + 0.015 * g * osc(u, cycles * 2, 0.3) }, tail2: { r: [3.0 * g * osc(u, cycles * 2, 0) + 6 * up, 0, 7 * g * osc(u, cycles, 0.15)], s: 1 + 0.02 * g * osc(u, cycles * 2, 0.1) },
});
const { clips, stand } = beast({ LEG, PIVOT, face, ears: () => ({}), air, A: 3.8, lift: 3.0, pace: 0.6, sink: 3.0, rest: 0, bounce: 0.6, narrow: 0.6, look: 13, toe: 2.4, low: 0.15, glare: 0.1 });
const lay = (name, fn) => { const c = clips[name]; clips[name] = { ...c, pose: (t, u) => merge(c.pose(t, u), fn(u)) }; };
const beat = (u, n, a) => wing(a * Math.sin(TAU * n * u), 0, -0.5 * a * Math.sin(TAU * n * u - 0.9));
lay('walk', (u) => beat(u, 2, 5)); lay('celebrate', (u) => beat(u, 3, 24 * win(u, 0.12, 0.9, 0.12))); lay('windup', (u) => wing(16 * smooth(u / 0.85))); lay('lunge', (u) => { const pre = K(u, [[0, 1], [0.2, 0]]); const k = win(u, 0.1, 0.9, 0.16); return wing(16 * pre - 30 * k, 0.3 * k); });
lay('hurt', (u) => { const k = K(u, [[0, 0], [0.18, 1], [1, 0.4]]); return wing(14 * k, -0.12 * k, 8 * k); }); lay('recoil', (u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return wing(-10 * k, 0.3 * k); }); lay('enter', (u) => { const c = 1 - smooth((u - 0.2) / 0.4); return wing(-22 * c + 20 * win(u, 0.48, 0.98, 0.16), 0.55 * c); }); lay('exit', (u) => wing(18 * win(u, 0, 1.2, 0.38), 0));

Object.assign(clips, {
  // fidget: a leap: it gathers, springs straight up on one beat of its wings, hangs there with its forelegs tucked, and lands like nothing
  idle_leap: { seconds: 2.0, pose: (t, u) => {
    const c = K(u, [[0, 0], [0.2, 1], [0.28, 0], [0.7, 0], [0.76, 0.8], [0.92, 0]]); const h = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.25) / 0.48)))); const flap = K(u, [[0, 0], [0.2, 1], [0.34, -1], [0.5, 0.5], [0.64, -0.4], [0.8, 0]]);
    const fore = { p: [0, -1.2 * h, 7.6 * h], r: [34 * h, 0, 0] }; const hind = { p: [0, 1.8 * h, 6.0 * h], r: [30 * h, 0, 0] };
    return merge(stand([0, 0.6 * c, -2.0 * c + 7.4 * h], [3 * c - 9 * h, 0, 0], { FL: fore, FR: { ...fore, p: [0, -2.0 * h, 6.8 * h] }, BL: hind, BR: hind }), air(u, { g: 0.4, up: 0.5 * h }), wing(30 * flap, 0, -14 * flap), { head: { r: [5 * c - 5 * h, 0, 0] }, tail1: { r: [10 * h - 6 * c, 0, 0] } }, face(h > 0.55 ? 'happy' : 'open', 0.3 * c, 0.3 * h));
  } },
  // fidget: it opens its wings wide, holds them to the wind, and folds them with a shake of its horns
  idle_spread: { seconds: 3.0, pose: (t, u) => {
    const on = K(u, [[0, 0], [0.22, 1], [0.6, 1], [0.76, 0]]); const wind = osc(u, 9) * win(u, 0.22, 0.62, 0.08); const sh = osc(u, 14) * win(u, 0.72, 0.94, 0.05);
    return merge(stand([0, -0.3 * on, 0.35 * on], [-3 * on, 0, 0]), air(u, { g: 0.6, up: 0.3 * on }), wing(-20 * on + 2.5 * wind, -0.2 * on + 0.25 * win(u, 0.7, 0.97, 0.08), 3 * wind), { chest: { s: 1 + 0.02 * on }, head: { r: [-7 * on, 4 * sh, 5 * sh] } }, face(on > 0.8 ? 'shut' : 'open', 0.5 * on, 0));
  } },
});

export default rigDef({ joints, clips });
