// Gravelwisp's rig: a cloak with nobody in it, dancing on a dust devil. The model is a sculpt (sculpt/gravelwisp.mjs) with its own skin weights; this file has the
// skeleton (its pivots) and the clips. The hovering ghost of rigs/darkone.mjs without arms: what other ghosts say with their hands it says with the hood, whose
// point flops in two links, the scarf's loose end, the skirt in four parts and the twist of sand in three; the heat at its sides wavers all the time. Fidgets:
// `idle_squint` (the eyes narrow, then flare), `idle_twirl` (the dust devil takes it round once, cloak flying, and it has to find its feet).
import { EYES, J } from '../sculpt/gravelwisp.mjs';
import { K, TAU, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { skirtOf, spirit } from './darkone.mjs';

const parts = [
  { name: 'tip1', parent: 'head', at: J.tip1 }, { name: 'tip2', parent: 'tip1', at: J.tip2 }, { name: 'end1', parent: 'chest', at: J.end1 }, { name: 'end2', parent: 'end1', at: J.end2 },
  ...['F', 'B', 'L', 'R'].map((k) => ({ name: `skirt${k}`, parent: 'body', at: J[`skirt${k}`] })), { name: 'sand1', parent: 'body', at: J.sand1 }, { name: 'sand2', parent: 'sand1', at: J.sand2 }, { name: 'sand3', parent: 'sand2', at: J.sand3 },
  ...['L', 'R'].map((s) => ({ name: `heat${s}`, parent: 'root', at: J.heat[s] })),
];
function layer(u, fx) {
  const { back, up, out, g, n, sw, fl, sink } = fx; const h = (s, p) => ({ [`heat${s}`]: { r: [0, (s === 'L' ? 1 : -1) * 5 * osc(u, n, p), 0], p: [0.5 * osc(u, n, p + 0.2), 0, 0.7 * osc(u, n, p + 0.45)], s: [Math.max(0.01, fl * (1 + 0.14 * osc(u, 2 * n, p))), 1, Math.max(0.01, fl * (1 + 0.1 * osc(u, 2 * n, p + 0.3)))] } });
  return {
    tip1: { r: [-back * 0.6, 3.5 * g * osc(u, n, 0.1) - up * 0.5, 3 * g * osc(u, n, 0.35)] }, tip2: { r: [-back * 0.9, 7 * g * osc(u, n, -0.05) - up * 1.0 + 10 * sink, 5 * g * osc(u, n, 0.2)] },
    end1: { r: [back * 0.5 - out + 2 * g * osc(u, n, 0.15) - up * 0.6, sw + 2 * g * osc(u, n, 0.4), 0] }, end2: { r: [back * 0.8 + 5 * g * osc(u, n, 0) - up * 0.8, 3 * g * osc(u, n, 0.3), 0] },
    ...skirtOf('skirt', u, fx, 2.4),
    sand1: { r: [back * 0.7, 3 * g * osc(u, n, 0.1), 0] }, sand2: { r: [back * 0.6 + 4 * g * osc(u, n, 0.3), 7 * g * osc(u, n, -0.04), 0], s: [1 + 0.12 * sink, 1 + 0.12 * sink, 1 - 0.2 * sink] }, sand3: { r: [back * 0.5 + 6 * g * osc(u, n, 0.12), 10 * g * osc(u, n, -0.2), 0], s: [1 + 0.1 * sink, 1 + 0.1 * sink, 1 - 0.2 * sink] },
    ...h('L', 0.1), ...h('R', 0.6),
  };
}
const { joints, clips } = spirit({
  J, E: EYES, parts, layer, bob: 1.2, pep: 1.3, lean: 10, dip: 1.0, nod: 0.5, bow: 0.8, spin: 0,
  fidgets: ({ say, hover }) => ({
    // fidget: the eyes narrow as the hood comes down over them; then they flare, and the point of the hood shoots up
    idle_squint: { seconds: 2.6, pose: (t, u) => { const n = win(u, 0.06, 0.6, 0.12); const f = win(u, 0.6, 0.94, 0.08); return say(u, 'idle_squint', { p: [0, -0.8 * n, hover(u, 1) + 1.0 * f], r: [4 * n - 4 * f, 0, 0], c: [4 * n - 4 * f, 0, 6 * osc(u, 2) * n], h: [4 * n - 4 * f, 0, 8 * osc(u, 2) * n], eye: ['open', 0.72 * n, 2.4 * f], fx: { up: 22 * f - 6 * n, out: 7 * f, g: 1 + f, n: 2, fl: 1 - 0.4 * n + 0.35 * f } }); } },
    // fidget: the dust devil takes it right round, cloak flying, and it wobbles to a stop, seeing stars
    idle_twirl: { seconds: 2.8, pose: (t, u) => { const go = smooth((u - 0.1) / 0.5); const k = win(u, 0.1, 0.62, 0.14); const w = win(u, 0.6, 0.96, 0.08); const q = Math.sin(TAU * 3 * (u - 0.6) / 0.36) * w * (1 - (u - 0.6) / 0.4); return say(u, 'idle_twirl', { p: [0.9 * q, 0, hover(u, 1) + 1.8 * k], r: [-3 * win(u, 0, 0.14, 0.06), 7 * q, 360 * go], c: [0, 5 * q, 0], h: [0, 8 * q, 4 * q], eye: [k > 0.5 ? 'happy' : w > 0.3 ? 'shut' : 'open', blinks(u, [[0.93, 0.96]])], fx: { out: 16 * k, up: 10 * k, g: 1 + k, n: 2, fl: 1 + 0.2 * k } }); } },
  }),
});
/** The twirl ends a full turn on; that is where it began, so nothing jumps. */
export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, n === 'faint' ? { ...c, pose: (t, u) => { const q = c.pose(t, u); const d = K(u, [[0.3, 0], [0.8, 1]]); return { ...q, body: { ...q.body, s: [1 + 0.05 * d, 1 + 0.05 * d, 1 - 0.12 * d] } }; } } : c])) });
