import { KNOT, P, TAILS, TOKEN } from '../../sculpt/trainers/drifter.mjs';
import { merge } from '../lib/anim.mjs';
import { people } from './_people.mjs';

// half turned away, the chin up, one fist closed, a thumb in the belt: listening, and not going to say so
const rig = people(P, {
  sinkEyes: true,
  extra: [
    { name: 'tailFL', parent: 'root', at: TAILS.FL, sway: [1.2, 1, 0], wind: [6, -6, 0] }, { name: 'tailFR', parent: 'root', at: TAILS.FR, sway: [1.2, 1, 0], lag: 0.12, wind: [6, 6, 0] },
    { name: 'tailBL', parent: 'root', at: TAILS.BL, sway: [1.6, 1, 0], lag: 0.06, wind: [20, -3, 0] }, { name: 'tailBR', parent: 'root', at: TAILS.BR, sway: [1.6, 1, 0], lag: 0.18, wind: [20, 3, 0] },
    { name: 'hairL', parent: 'head', at: P.h([3.6, -0.6, -2]), sway: [1.2, 1.6, 0], wind: [9, -2, 0] }, { name: 'hairR', parent: 'head', at: P.h([-3.6, -0.6, -2]), sway: [1.2, 1.6, 0], lag: 0.1, wind: [9, 2, 0] },
    { name: 'hairB', parent: 'head', at: P.h([0, 4.2, -2]), sway: [1.4, 1.2, 0], lag: 0.06, wind: [13, 0, 0] }, { name: 'knot', parent: 'head', at: KNOT, sway: [3, 3, 0], lag: 0.15, wind: [12, 0, 0] },
    { name: 'token', parent: 'chest', at: TOKEN, sway: [1, 2.6, 0], lag: 0.1, wind: [-5, 0, 0] },
  ],
  arms: { L: [[0.42, 0.1, -1], [0.02, -0.5, -1]], R: [[0.66, 0.32, -0.8], [-0.6, -0.72, -0.62]] },
  stand: { shift: 0.85, turn: 9, tilt: 2.6, head: [-2.5, 2.5, 5], feet: { L: { p: [0.5, -1.0, 0], r: [0, 0, 12] } } },
  gait: { walk: { reach: 3.3, lift: 1.6, heel: 32, drop: 0.8, bob: 0.2, lean: 3.5, twist: 5 }, run: { reach: 6.6, lift: 4.6, heel: 64, drop: 1.8, bob: 0.6, lean: 13, twist: 8 } },
});

/** The coat gives way to the legs: a thigh that comes forward opens its front tail, one that goes back carries the back tail with it. */
const open = (q) => { const out = {}; for (const s of ['L', 'R']) { const o = s === 'L' ? 1 : -1; const a = q[`leg${s}`]?.r?.[0] ?? 0; const y = q[`leg${s}`]?.r?.[1] ?? 0; const wide = o * Math.min(0, o * y) - o * 3; out[`tailF${s}`] = { r: [Math.min(0, 0.55 * (a + 6)) + Math.max(0, 0.35 * (a - 4)), 0.8 * wide - o * Math.min(8, 0.14 * Math.abs(a)), 0] }; out[`tailB${s}`] = { r: [Math.max(0, 0.72 * (a - 3)), 0.4 * wide, 0] }; } return merge(q, out); };
export default { ...rig, clips: Object.fromEntries(Object.entries(rig.clips).map(([n, c]) => [n, { ...c, pose: (t, u) => open(c.pose(t, u)) }])) };
