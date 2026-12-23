// Trenchtusk's rig: the boar as a war machine. The model is a sculpt (sculpt/trenchtusk.mjs), every plate rigid on one joint; this file has the skeleton (its pivots) and the clips. Four pillars planted by IK on
// Shiveruff's four-legged clips (`beast`), at the gait of a tank: slow, level, each foot set down with a clank that shakes the turret; the head hooks its tusks up when it rams; the turret has a mind of its own.
import { EYES, J, LEG, PIVOT } from '../sculpt/trenchtusk.mjs';
import { K, merge, osc, rigDef, win } from './lib/anim.mjs';
import { beast, eyeJoints, faceOf, legJoints } from './shiveruff.mjs';

const joints = [
  { name: 'root', at: [0, 0, 0] }, ...legJoints(LEG), { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw }, ...eyeJoints(EYES),
  { name: 'turret', parent: 'chest', at: J.turret }, { name: 'tail1', parent: 'body', at: J.tail[0] },
];
const f0 = faceOf(0, 0.7); const face = (kind, blink, o = 0) => ({ ...f0(kind, blink, 0), jaw: { r: [13 * o, 0, 0] } });
const air = (u, { g = 1, back = 0, up = 0, down = 0, cycles = 1 } = {}) => ({ turret: { r: [0.7 * g * osc(u, cycles * 2, 0.2) - 1.5 * back, 0, 10 * g * osc(u, cycles, 0.1) * (cycles > 1 ? 0.25 : 1)], p: [0, 0, 0.12 * g * osc(u, cycles * 2, 0.4) + 0.3 * up - 0.3 * down] }, tail1: { r: [2 * g * osc(u, cycles * 2, 0.3) + 7 * up - 5 * down, 0, 4 * g * osc(u, cycles * 2, 0.1)] } });
const { clips, stand } = beast({ LEG, PIVOT, face, ears: () => ({}), air, A: 3.2, lift: 2.0, pace: 0.96, sink: 2.7, rest: 0, bounce: 0, narrow: 0.3, look: 9, toe: 4.4, low: 0.12, rear: 8, glare: 0.15 });

/** Ramming: in low, then the tusks go up. */
const lunge = clips.lunge.pose;
clips.lunge = { ...clips.lunge, pose: (t, u) => { const lo = win(u, 0.02, 0.4, 0.14); const hi = K(u, [[0.3, 0], [0.48, 1], [0.66, 0.8], [1, 0]]); return merge(lunge(t, u), { head: { r: [9 * lo - 13 * hi, 0, 0] } }); } };

Object.assign(clips, {
  // fidget: the turret sweeps the field, stops with a jolt on something, and sinks a notch to take aim; the head follows it
  idle_scan: { seconds: 3.4, pose: (t, u) => {
    const q = K(u, [[0, 0], [0.16, 58], [0.3, 58], [0.5, -72], [0.72, -72], [0.92, 0]]); const h = K(u, [[0.06, 0], [0.24, 1], [0.32, 1], [0.6, -1], [0.74, -1], [0.96, 0]]); const jolt = Math.exp(-Math.max(0, u - 0.5) * 30) * (u > 0.5 ? 1 : 0) * osc(u, 20) * win(u, 0.5, 0.72, 0.02); const aim = win(u, 0.54, 0.74, 0.04);
    return merge(stand([0, 0, -0.12 * aim], [0, 0, 0]), air(u, { g: 0 }), { turret: { r: [0, 0, q + 4 * jolt], p: [0, 0, -0.5 * aim] }, head: { r: [1, 0, 7 * h] } }, face('open', 0.45 * aim, 0));
  } },
  // fidget: it lets off steam: it sinks on its pistons, everything rattles, the exhaust kicks twice
  idle_vent: { seconds: 2.4, pose: (t, u) => {
    const on = win(u, 0.08, 0.86, 0.12); const r = osc(u, 26) * win(u, 0.2, 0.76, 0.06); const k = Math.max(0, Math.sin(Math.PI * 2 * 2 * (u - 0.24) / 0.5)) * win(u, 0.24, 0.74, 0.02);
    return merge(stand([0.06 * r, 0, -1.3 * on + 0.5 * k], [0, 0.3 * r, 0]), air(u, { g: 0.2 }), { turret: { r: [0, 1.0 * r, 0], p: [0, 0, 0.35 * k] }, tail1: { r: [16 * k + 2 * r, 0, 0] }, head: { r: [3 * on - 5 * k, 0.6 * r, 0] } }, face(u > 0.28 && u < 0.7 ? 'shut' : 'open', 0.4 * on, 0.7 * k));
  } },
});

export default rigDef({ joints, clips });
