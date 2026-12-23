// Chrysotox's rig: a hulk of old fibre that would rather not move, until it does. The model is a sculpt (sculpt/chrysotox.mjs) with its own skin weights; the pivots
// come from it, the clips are `critter` (rigs/gnashfin.mjs) at its slowest: planted, short steps, arms that hang and swing late, a blow that comes down
// from above. The jaw works behind the strands; puffs of poison come out of it when it breathes out, strikes, is hit or falls. Fidgets, the old
// ones: `idle_exhale` and `idle_rake`.
import { EYES, J } from '../sculpt/chrysotox.mjs';
import { puffs } from './fibrostis.mjs';
import { SIDES, critter, eyeJoints, eyesOf, trunkJoints } from './gnashfin.mjs';
import { HIDE, K, merge, osc, rigDef, win } from './lib/anim.mjs';

const joints = [...trunkJoints(J), ...eyeJoints(EYES, ['shut']), ...SIDES.map((s) => ({ name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] })), ...['L', 'R', 'T'].map((k) => ({ name: `wisp${k}`, parent: 'root', at: J.wisp[k], scale: HIDE }))];
const air = (u, { g = 1, c = 1, back = 0, up = 0 } = {}) => ({ handL: { r: [2.5 * g * osc(u, c, 0.1) - 0.5 * back, 0, -0.5 * up] }, handR: { r: [2.5 * g * osc(u, c, 0.5) - 0.5 * back, 0, 0.5 * up] } });
const lids = eyesOf(['shut'], 0.6);
/** Two embers: they narrow to slits, and only go out when it does. It never looks pleased: it squints. */
const face = (kind, blink = 0, mouth = 0) => ({ ...lids(kind === 'happy' || kind === 'wince' ? 'open' : kind, kind === 'happy' ? 0.35 : kind === 'wince' ? 0.7 : blink), jaw: { r: [Math.max(0, 26 * mouth), 0, 0] } });
const poses = {
  back: [[0.85, 0.35, 0.55], [0.2, -0.1, 1]], strike: [[0.45, -1, -0.2], [-0.1, -0.95, -0.45]], low: [[0.75, -0.3, -0.85], [0.3, -0.75, -0.6]], block: [[0.7, -0.65, -0.65], [-0.25, -0.9, -0.2]], wide: [[1, -0.1, -0.15], [0.85, -0.45, 0.1]], sky: [[0.95, -0.15, 0.5], [0.35, -0.2, 1]],
  drop: [[0.85, -0.45, -0.5], [0.6, -0.95, 0.05]], bow: [[0.7, -0.6, -0.6], [-0.4, -0.95, 0.0]], rake: [[0.65, -0.7, -0.75], [0.35, -0.7, -0.75]], draw: [[0.85, 0.1, -0.8], [0.45, 0.1, -1]],
};
const C = critter({
  J, poses, face, loose: air, h: 0.95, soft: 0.014, quick: 0.12, stride: { x: 0.9, A: 2.4, H: 1.7, t: 0.95, toe: 5.4, heel: 3.0 }, attack: 'punch', lead: 'low', faintZ: 3.4, nod: 0.35, z0: 0.2, swing: 0.22,
  extra: (n, u) => { const k = { lunge: u > 0.36 ? (u - 0.36) * 2.9 : 0, hurt: u * 1.9, faint: u > 0.52 ? (u - 0.52) * 4 : 0, enter: u > 0.3 ? (u - 0.3) * 2.7 : 0 }[n] ?? 0; return k > 0.04 && k < 1.86 ? puffs(k) : null; },
});
const { stance, trunk, arm, arms } = C;

const fidgets = {
  // fidget: a long breath in, the shoulders rise; and out it comes, thick and green, with a shudder after it
  idle_exhale: { seconds: 3.4, pose: (t, u) => {
    const i = K(u, [[0, 0], [0.3, 1], [0.42, 1], [0.56, -0.5], [0.8, -0.3], [1, 0]]); const o = win(u, 0.42, 0.8, 0.07); const sh = osc(u, 26) * win(u, 0.76, 0.94, 0.05); const p = K(u, [[0.44, 0], [0.88, 1.9]]);
    return merge(stance([0, 0.3 * i, 0.35 * i]), trunk([-4 * i, 0, 0.5 * sh], [-5 * i + 2 * o, 0, 0.8 * sh], [-8 * i + 6 * o, 0, 1.2 * sh], 0.016 * i), face('open', 0.3 * o, 1.0 * o + 0.15 * Math.max(0, i)), arms(0, [[0, 'guard']], [0.12 * i, 0, 0.12 * i]), air(u, { g: 0.6, c: 1, up: 6 * i }), puffs(p));
  } },
  // fidget: one great claw drawn along the ground beside it, slowly, while it watches the furrow
  idle_rake: { seconds: 3, pose: (t, u) => {
    const on = K(u, [[0, 0], [0.18, 1], [0.8, 1], [0.97, 0]]); const r = K(u, [[0.18, 0], [0.62, 1], [0.8, 1]]);
    return merge(stance([1.0 * on, -0.5 * on, -1.5 * on]), trunk([4 * on, 2 * on, 6 * on - 8 * r * on], [4 * on, 3 * on, 9 * on - 13 * r * on], [2 * on, 4 * on, 16 * on - 4 * r * on]), face('open', 0.35 * on, 0.25 * on), arm('L', u, [[0, 'guard'], [0.18, 'rake'], [0.62, 'draw'], [0.8, 'draw'], [0.98, 'guard']]), arm('R', on, [[0, 'guard'], [1, 'low']]), air(u, { g: 0.6, c: 1 }));
  } },
};
export default rigDef({ joints, clips: C.finish(fidgets) });
