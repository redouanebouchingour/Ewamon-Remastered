// Vysion's rig: a serene android that never touches the ground. The model is a sculpt (sculpt/vysion.mjs) with its own skin weights; this file has the skeleton (its
// pivots) and the clips, which are the hovering ghost's (spirit() in rigs/darkone.mjs) made calm and upright: no bouncing, small bows, arms that move from the
// shoulder. Hard plates ride one joint each. The cape swings in two links a side, streams in flight and billows; the tail is a chain of five; the diamond pulses. The
// eyes are blades of light that thin to a line. Fidgets, as before: a scan in steps (idle_scan) and the cape thrown wide (idle_billow).
import { EYES, HANDS, J, TAIL_JOINTS } from '../sculpt/vysion.mjs';
import { K, osc, rigDef, win } from './lib/anim.mjs';
import { SIDES, pair, spirit } from './darkone.mjs';

const tail = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);
const parts = [
  { name: 'core', parent: 'chest', at: J.core }, ...tail.map((name, i) => ({ name, parent: i ? tail[i - 1] : 'body', at: J.tail[i] })), { name: 'motes', parent: 'tail3', at: J.motes },
  ...SIDES.flatMap((s) => [{ name: `cape${s}`, parent: 'chest', at: J.cape[s] }, { name: `cape2${s}`, parent: `cape${s}`, at: J.cape2[s] }]),
];
function layer(u, fx, clip) {
  const { back, out, up, g, n, fl, sink } = fx; const w = (p) => g * osc(u, n, p); const b = Math.max(-6, back);
  return {
    core: { s: 1 + 0.05 * osc(u, clip === 'idle' ? 4 : 2) + 0.12 * (fl - 1) },
    ...Object.fromEntries(tail.map((name, i) => [name, { r: [(0.9 - 0.12 * i) * b * 0.5 + 1.2 * w(-0.1 * i), (1.4 + 0.9 * i) * w(0.3 - 0.13 * i) - [20, 14, 6, 0, 0][i] * sink, (1 + 0.8 * i) * w(0.05 - 0.13 * i) + 3 * sink * (i > 1 ? 1 : 0)] }])), motes: { r: [0, 0, 14 * osc(u, 1)], p: [0, 0, 0.5 * w(0.4)] },
    // rx > 0 streams the cape back, ry < 0 lifts the left side out
    ...pair('cape', [b * 1.0 + 1.8 * w(0.2) - 5 * sink, -(out * 1.4 + up * 0.5) + 1.8 * w(0.45) + 7 * sink, 0]), ...pair('cape2', [b * 0.8 + 3 * w(0.05), -(out * 1.1 + up * 0.7) + 3 * w(0.3) + 5 * sink, 2 * w(0.6)]),
  };
}

const { joints, clips } = spirit({
  J, E: EYES, hands: HANDS, parts, layer, bob: 0.7, pep: 0.7, lean: 12, dip: 3.4, joy: 'open', lash: false, nod: 0.6, bow: 0.7, bend: 1.55,
  poses: {
    up: [[0.9, -0.1, 0.35], [0.5, -0.35, 0.9]], back: [[0.85, 0.5, 0.0], [0.6, -0.1, 0.8]], swipe: [[0.35, -1, -0.1], [-0.25, -1, -0.05]], reach: [[0.4, -1, 0.05], [0.05, -1, 0.1]], ward: [[0.75, -0.75, -0.2], [-0.4, -0.7, 0.6]], limp: [[0.7, -0.1, -0.75], [0.45, -0.4, -0.8]],
    trail: [[0.7, 0.35, -0.65], [0.55, 0.3, -0.8]], wide: [[1, 0.0, -0.05], [0.9, -0.35, 0.2]], palm: [[0.85, -0.45, -0.4], [0.55, -0.8, 0.25]],
  },
  fidgets: ({ say, hover }) => ({
    // fidget: it scans the field like the machine it was, the head ticking round, the eyes narrow, the diamond bright
    idle_scan: { seconds: 2.6, pose: (t, u) => { const look = K(u, [[0.02, 0], [0.07, 12], [0.13, 12], [0.18, 25], [0.32, 25], [0.38, 8], [0.44, 8], [0.5, -10], [0.56, -10], [0.62, -23], [0.78, -23], [0.88, 0]]); const on = win(u, 0.04, 0.9, 0.07); return say(u, 'idle_scan', { p: [0, 0, hover(u, 1)], c: [0, 0, 0.2 * look], h: [1 * on, 0.1 * look, look], eye: ['open', 0.42 * on], k: on, L: [[0, 'guard'], [1, 'palm']], R: [[0, 'guard']], grip: [-8 * on, 0], fx: { fl: 1 + 0.7 * on } }); } },
    // fidget: it rises, opens its arms, and the cape spreads like wings
    idle_billow: { seconds: 2.8, pose: (t, u) => { const k = K(u, [[0, 0], [0.32, 1], [0.7, 1], [0.94, 0]]); return say(u, 'idle_billow', { p: [0, 0, hover(u, 1) + 1.8 * k], r: [-3 * k, 0, 0], c: [-4 * k, 0, 0], h: [-3 * k, 0, 0], eye: ['open', 0, k], k, L: [[0, 'guard'], [1, 'wide']], sL: [0, 0, 0.1 * osc(u, 2) * k], sR: [0, 0, 0.1 * osc(u, 2) * k], grip: [-10 * k, -10 * k], fx: { out: 11 * k, up: 4 * k, g: 1 + 0.8 * k, n: 2, fl: 1 + 0.6 * k } }); } },
  }),
});

export default rigDef({ joints, clips });
