// Brookrawl's rig: the gentleman boxer in a coat of river stones. The model is a sculpt (sculpt/brookrawl.mjs) with its own skin weights; the pivots come from it,
// the clips are the batch's `critter` (rigs/gnashfin.mjs): a rolling, unhurried guard, a big straight right. The hat rides a beat behind the head. It keeps the
// old rig's fidgets, the hat that hops up, spins and lands, and a round of shadow boxing.
import { EYES, J } from '../sculpt/brookrawl.mjs';
import { SIDES, critter, eyeJoints, eyesOf, trunkJoints } from './gnashfin.mjs';
import { merge, osc, rigDef, win } from './lib/anim.mjs';

const joints = [...trunkJoints(J), ...eyeJoints(EYES), ...SIDES.map((s) => ({ name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] })), { name: 'hat', parent: 'head', at: J.hat }, { name: 'tail1', parent: 'body', at: J.tail }];
const air = (u, { g = 1, c = 1, back = 0, up = 0 } = {}) => ({ hat: { r: [0.8 * g * osc(u, 2 * c, 0.2) - 0.35 * back, 1.2 * g * osc(u, c, -0.15), 0], p: [0, 0, 0.1 * g * (1 + osc(u, 2 * c, 0.1)) + 0.05 * up] }, tail1: { r: [0.8 * up, 0, 9 * g * osc(u, 2 * c, 0.1)] } });
const lids = eyesOf();
const face = (kind, blink = 0, mouth = 0) => ({ ...lids(kind, blink), jaw: { r: [Math.max(0, 22 * mouth - 1.4), 0, 0] } });
const poses = {
  back: [[0.85, 0.6, -0.35], [0.25, -0.75, 0.75]], strike: [[0.4, -1, 0.02], [-0.25, -1, 0.02]], low: [[0.8, -0.3, -0.55], [0.35, -0.95, 0.05]], block: [[0.7, -0.75, -0.25], [-0.4, -0.7, 0.75]], wide: [[1, -0.1, -0.1], [0.75, -0.55, 0.45]], sky: [[0.95, -0.15, 0.35], [0.25, -0.2, 1]],
  drop: [[0.85, -0.4, -0.4], [0.45, -0.9, 0]], bow: [[0.8, -0.6, -0.3], [-0.85, -0.7, 0.05]], tip: [[0.8, -0.55, 0.2], [-0.45, -0.25, 1]], jab: [[0.5, -0.95, -0.1], [-0.1, -1, 0.0]],
};
const C = critter({ J, poses, face, loose: air, h: 1.0, soft: 0.012, quick: 0.22, stride: { x: 2.2, A: 3.0, H: 2.2, t: 0.74, toe: 6.2, heel: 2.4 }, attack: 'punch', faintZ: 3.2, nod: 0.5, z0: 0.3, swing: 0.16 });
const { stance, trunk, arm, arms } = C;

const fidgets = {
  // fidget: the hat pops off its head, turns once in the air and lands with a little squash; it looks up after it, quite calm
  idle_hat: { seconds: 2.6, pose: (t, u) => {
    const g = win(u, 0.04, 0.22, 0.07); const f = Math.min(1, Math.max(0, (u - 0.2) / 0.46)); const air0 = 4 * f * (1 - f); const land = win(u, 0.65, 0.8, 0.04); const gaze = win(u, 0.2, 0.68, 0.08); const spin = 360 * (f * f * (3 - 2 * f));
    return merge(stance([0, 0, -0.9 * g + 0.4 * gaze - 0.4 * land]), trunk([2 * g, 0, 0], [3 * g - 2 * gaze, 0, 0], [5 * g - 7 * gaze + 5 * land, 0, 0]), face(land > 0.4 ? 'happy' : 'open', 0.25 * g, 0.3 * gaze), arms(g + gaze > 1 ? 1 : g + gaze, [[0, 'guard'], [1, 'low']]), air(u, { g: 0.5, c: 1 }), { hat: { p: [0, 0, 8.5 * air0 - 0.15 * land], r: [0, 0, spin >= 359.9 ? 0 : spin], s: [1 + 0.07 * land, 1 + 0.07 * land, 1 - 0.15 * land] } });
  } },
  // fidget: shadow boxing: two short jabs off the left, a big cross behind them, and back on guard
  idle_shadowbox: { seconds: 2.4, pose: (t, u) => {
    const j1 = win(u, 0.1, 0.24, 0.05); const j2 = win(u, 0.27, 0.41, 0.05); const x = win(u, 0.48, 0.7, 0.07); const on = win(u, 0.03, 0.9, 0.1); const l = j1 + j2; const b = osc(u, 6) * on;
    return merge(stance([0.4 * osc(u, 3) * on, -0.7 * l * 0.5 - 1.2 * x, -0.35 * on + 0.22 * b]), trunk([1 * on, 0, -5 * l + 9 * x], [2 * on + 2 * x, 0, -12 * l + 24 * x], [-3 * x, 0, 16 * l - 30 * x]), face('open', 0.3 * on, 0.35 * x), arm('L', l, [[0, 'guard'], [1, 'jab']]), arm('R', x, [[0, 'guard'], [1, 'strike']]), air(u, { g: 1.2, c: 3, back: 5 * x }));
  } },
};
export default rigDef({ joints, clips: C.finish(fidgets) });
