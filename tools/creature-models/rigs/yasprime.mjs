// Yasprime's rig: the champion. Body, clips and way of fighting are Yaschamp's (`boxer` in rigs/yaschamp.mjs, on the same pivots); this file adds what he wears: a
// cape in two halves of two joints, that swings out behind him and is held off the ground when he crouches, and the ends of the cloth round his neck.
// Fidget of his own: `idle_champ`, the title pointed at with both gloves, the chin up, the cape thrown back.
import { J } from '../sculpt/yasprime.mjs';
import { SIDES } from './gnashfin.mjs';
import { K, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { boxer } from './yaschamp.mjs';

const parts = [
  ...SIDES.flatMap((s) => [{ name: `cape1${s}`, parent: 'chest', at: J.cape[s] }, { name: `cape2${s}`, parent: `cape1${s}`, at: J.cape2[s] }]),
  { name: 'scarf1', parent: 'chest', at: J.scarf[0] }, { name: 'scarf2', parent: 'scarf1', at: J.scarf[1] },
];
/** Cape and scarf on the wind: `back` blows them out behind, `up` lifts and spreads them. */
const air = (u, { g = 1, c = 1, back = 0, up = 0 } = {}) => {
  const q = { scarf1: { r: [0.4 * back + 2 * g * osc(u, 2 * c, 0.2), -2.5 * g * osc(u, c, 0.1) - 0.6 * up, 4 * g * osc(u, c, 0.02) + 0.5 * back] }, scarf2: { r: [0.3 * back + 3 * g * osc(u, 2 * c, 0.05), -5 * g * osc(u, c, -0.08) - 0.6 * up, 7 * g * osc(u, c, -0.14) + 0.6 * back] } };
  SIDES.forEach((s, i) => { const o = i ? -1 : 1; q[`cape1${s}`] = { r: [0.75 * Math.max(-4, back) + 0.8 * g * osc(u, 2 * c, 0.1 + 0.15 * i), -o * (0.5 * up + 0.8 * g * osc(u, c, 0.1 + 0.4 * i)), 0] }; q[`cape2${s}`] = { r: [0.9 * Math.max(-3, back) + 1.6 * g * osc(u, 2 * c, -0.06 + 0.15 * i), -o * (0.7 * up + 1.4 * g * osc(u, c, -0.04 + 0.4 * i)), o * 1.2 * g * osc(u, c, 0.2)] }; });
  return q;
};
/** What the cape gives back when he goes down: it leans off the ground with him, and does not follow his chest forward. */
const lift = (a, b = a) => ({ cape1L: { r: [a, 0, 0] }, cape1R: { r: [a, 0, 0] }, cape2L: { r: [b, 0, 0] }, cape2R: { r: [b, 0, 0] } });
const DOWN = { faint: (u) => { const d = smooth((u - 0.1) / 0.42); return lift(15 * d, 36 * d); }, enter: (u) => { const c = 1 - smooth((u - 0.2) / 0.45); return lift(8 * c, 20 * c); }, windup: (u) => lift(4 * smooth(u), 8 * smooth(u)), recoil: (u) => lift(5 * win(u, 0, 1, 0.35), 9 * win(u, 0, 1, 0.35)), hurt: (u) => lift(8 * win(u, 0, 1.4, 0.2), 6 * win(u, 0, 1.4, 0.2)), exit: (u) => lift(-3 * win(u, 0, 1.2, 0.38), 6 * win(u, 0, 1.2, 0.38)), celebrate: (u) => lift(3 * win(u, 0, 1, 0.2), 4 * win(u, 0, 1, 0.2)), idle_bounce: (u) => lift(2 * win(u, 0, 1, 0.1), 3 * win(u, 0, 1, 0.1)) };

const fidgets = ({ stance, trunk, face, arms, loose, fists }) => ({
  // fidget: whose belt is that? His belt. Chin up, both gloves on it, twice, and the cape thrown back
  idle_champ: { seconds: 3, pose: (t, u) => {
    const on = K(u, [[0, 0], [0.16, 1], [0.72, 1], [0.92, 0]]); const tap = win(u, 0.22, 0.32, 0.04) + win(u, 0.38, 0.48, 0.04); const show = win(u, 0.52, 0.8, 0.08);
    return merge(stance([0, 0.4 * on, -0.3 * on + 0.35 * show]), trunk([-3 * on, 0, 0], [-4 * on - 3 * show, 0, 4 * osc(u, 1, 0.1) * on], [-6 * on - 6 * show, 3 * on, 10 * osc(u, 1.5, 0.1) * on * (1 - show)], 0.006 * tap), face(show > 0.6 ? 'happy' : 'open', 0.25 * on, 0.75 * show), arms(u, [[0, 'guard'], [0.16, 'belt'], [0.5, 'belt'], [0.62, 'wide'], [0.76, 'wide'], [0.95, 'guard']], [0, 0, 0.1 * tap]), fists(-10 * tap), loose(u, { g: 1.1, c: 1, up: 12 * show, back: 6 * show }));
  } },
});
export default rigDef(boxer({ parts, air, fidgets, extra: (n, u) => DOWN[n]?.(u) }));
