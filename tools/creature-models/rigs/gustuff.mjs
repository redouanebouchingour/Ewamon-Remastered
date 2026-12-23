// Gustuff's rig: the lamb that is half a cloud. The model is a sculpt (sculpt/gustuff.mjs) with its own skin weights; this file has the skeleton (its pivots) and the clips. Four hooves planted by IK on Shiveruff's
// four-legged clips (`beast`), so light on its feet that it hangs in the air a little at every hop. The pair of wings behind its head does what ears do; the pair on its haunches beats when it gets excited; the puffs swell
// and settle a beat late.
//
// `winged` is the line's skeleton; Cirrileap stands on it too.
import { EYES, J, JAW, LEG, PIVOT } from '../sculpt/gustuff.mjs';
import { K, TAU, merge, osc, rigDef, win } from './lib/anim.mjs';
import { beast, eyeJoints, faceOf, legJoints } from './shiveruff.mjs';

export const SIDES = ['L', 'R'];
/** The joints of a beast with wings: `wings` { name: pivots per side } on the chest or the body (`on`), the rest as `beast` wants it. */
export const winged = ({ LEG: L, J: P, EYES: E, wings, extra = [] }) => [
  { name: 'root', at: [0, 0, 0] }, ...legJoints(L), { name: 'body', parent: 'root', at: P.body }, { name: 'chest', parent: 'body', at: P.chest }, { name: 'head', parent: 'chest', at: P.head }, { name: 'jaw', parent: 'head', at: P.jaw }, ...eyeJoints(E),
  ...wings.flatMap(([name, parent, at]) => SIDES.map((s) => ({ name: `${name}${s}`, parent: parent.replace('?', s), at: at[s] }))), ...P.tail.map((at, i) => ({ name: `tail${i + 1}`, parent: i ? `tail${i}` : 'body', at })), ...extra,
];
/** A left pose and its mirror image. */
export const pair = (name, r) => ({ [`${name}L`]: { r }, [`${name}R`]: { r: [r[0], -r[1], -r[2]] } });

const joints = winged({ LEG, J, EYES, wings: [['wing', 'chest', J.wing], ['hind', 'body', J.hind]], extra: [{ name: 'cap', parent: 'head', at: J.cap }] });
const face = faceOf(JAW.open, 0.85);
/** The wings behind the head: `up` spreads them, < 0 folds them in and back. */
const ears = (up, turn = 0) => pair('wing', [-5 * up, 8 * up, 0.4 * turn]);
const air = (u, { g = 1, back = 0, up = 0, down = 0, cycles = 1 } = {}) => merge(pair('hind', [3 * g * osc(u, cycles * 2, 0.1) + 8 * up - 8 * down, 5 * g * osc(u, cycles * 2, 0.15) - 6 * up + 12 * down, -6 * back]), pair('wing', [0, 4 * g * osc(u, cycles * 2, 0.3), 0]), {
  cap: { r: [1.4 * g * osc(u, cycles * 2, 0.2) - 2 * back + 2 * up, 1.4 * g * osc(u, cycles, 0.3), 0], s: 1 + 0.02 * up + 0.012 * g * osc(u, cycles * 2, 0.4) }, tail1: { r: [4 * g * osc(u, cycles * 2, 0.1) + 8 * up - 8 * down, 0, 7 * g * osc(u, cycles * 2, 0.35)], s: 1 + 0.03 * g * osc(u, cycles * 2, 0.2) },
});
const { clips, stand } = beast({ LEG, PIVOT, face, ears, air, A: 2.3, lift: 1.9, pace: 0.52, sink: 2.3, rest: 0, bounce: 1.15, narrow: 0.4, look: 15, toe: 2.0, low: 0.1 });
/** Beats laid over a clip: `k(u)` how strongly, `n` how many. */
const beats = (name, n, k) => { const c = clips[name]; clips[name] = { ...c, pose: (t, u) => { const a = k(u); const s = Math.sin(TAU * n * u); return merge(c.pose(t, u), pair('wing', [0, 13 * a * s, 0]), pair('hind', [4 * a * s, 15 * a * Math.sin(TAU * n * u - 0.8), 0])); } }; };
beats('walk', 2, () => 0.6); beats('celebrate', 4, (u) => win(u, 0.12, 0.9, 0.1)); beats('enter', 2, (u) => win(u, 0.4, 1, 0.12) * 0.8); beats('lunge', 1, (u) => win(u, 0.05, 0.8, 0.12));

Object.assign(clips, {
  // fidget: all four wings go, faster and faster, and up it floats, eyes shut with pleasure, legs dangling, and down again
  idle_flutter: { seconds: 2.4, pose: (t, u) => {
    const on = win(u, 0.06, 0.9, 0.08); const f = Math.sin(TAU * 11 * u) * on; const g = win(u, 0.1, 0.24, 0.07) + win(u, 0.8, 0.92, 0.05); const h = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.22) / 0.58)))); const foot = (r) => ({ p: [0, 0, 4.6 * h], r: [r * h, 0, 0] });
    return merge(stand([0, 0, -0.9 * g + 5.0 * h + 0.25 * f * h], [-4 * h, 1.5 * osc(u, 2) * h, 0], { FL: foot(18), FR: foot(24), BL: foot(28), BR: foot(22) }), air(u, { g: 0.6, up: h, cycles: 2 }), pair('wing', [0, 6 * on + 17 * f, 0]), pair('hind', [0, 6 * on + 19 * f, 0]), { head: { r: [4 * g - 5 * h, 5 * osc(u, 2) * h, 0] } }, face(h > 0.35 ? 'happy' : 'open', 0, 0.7 * h));
  } },
  // fidget: something tickles: it draws breath, swells up like a cloud before rain, and sneezes itself a step back
  idle_sneeze: { seconds: 2.2, pose: (t, u) => {
    const b = K(u, [[0.06, 0], [0.2, 0.35], [0.26, 0.25], [0.44, 1], [0.5, 1], [0.54, 0]]); const z = K(u, [[0.5, 0], [0.55, 1], [0.66, 0.6], [0.84, 0]]);
    return merge(stand([0, 0.5 * b + 0.9 * z, 0.3 * b - 0.8 * z], [-2 * b + 3 * z, 0, 0]), air(u, { g: 0.6, up: 0.7 * b }), { body: { s: 1 + 0.045 * b - 0.02 * z }, chest: { s: 1 + 0.04 * b - 0.02 * z }, cap: { s: 1 + 0.05 * b - 0.05 * z }, head: { r: [-11 * b + 15 * z, 0, 0] } }, face(b > 0.3 || z > 0.2 ? 'shut' : 'open', 0.8 * b, 0.45 * b + 0.5 * z), ears(0.9 * b - 1.3 * z));
  } },
});

export default rigDef({ joints, clips });
