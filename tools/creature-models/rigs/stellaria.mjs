// Stellaria's rig: a spirit of the night sky, like a doll that dances on air. The model is a sculpt (sculpt/stellaria.mjs) with its own skin weights; this file has the
// skeleton (its pivots) and the clips, which are the hovering ghost's (spirit() in rigs/darkone.mjs) turned into a dancer's: slow arms, a level head, the toes
// pointed. The overskirt swings in four parts, the hair falls in three with their curling ends behind them, the bow flutters. The gown stays down: it flares and
// never lifts. The face swaps parts: open, shut and happy eyes, a smile, a small open mouth. Fidgets, as before: a pirouette (idle_twirl) and a star traced in the
// air (idle_trace).
import { EYES, HANDS, J } from '../sculpt/stellaria.mjs';
import { HIDE, K, TAU, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { SIDES, pair, skirtOf, spirit } from './darkone.mjs';

const parts = [
  { name: 'smile', parent: 'head', at: J.mouth }, { name: 'mouth', parent: 'head', at: J.mouth, scale: HIDE }, { name: 'bow', parent: 'chest', at: J.bow }, ...['F', 'B', 'L', 'R'].map((k) => ({ name: `skirt${k}`, parent: 'chest', at: J[`skirt${k}`] })),
  ...['L', 'R', 'B'].flatMap((k) => [{ name: `hair${k}`, parent: 'head', at: J[`hair${k}`] }, { name: `end${k}`, parent: `hair${k}`, at: J[`end${k}`] }]), ...SIDES.map((s) => ({ name: `foot${s}`, parent: 'body', at: J.foot[s] })),
];
function layer(u, fx) {
  const { back, out, up, g, n, sink } = fx; const w = (p) => g * osc(u, n, p); const b = Math.max(-5, Math.min(12, back)); const flare = Math.min(7, out * 0.8);
  return {
    ...skirtOf('skirt', u, { ...fx, back: b * 0.7, out: flare }, 1.5), bow: { r: [1.5 * w(0.2), 2 * w(0.4), 0], s: 1 + 0.02 * w(0.1) },
    ...pair('hair', [b * 0.6 + 1.5 * w(0.15) + 2 * sink, -out * 0.8 - up * 0.4 + 1.8 * w(0.35) + 2 * sink, 0]), hairB: { r: [b * 0.9 + 0.3 * up + 1.8 * w(0.05), 1.6 * w(0.5), 0] },
    ...pair('end', [b * 0.8 + 3 * w(0.0), -out * 0.7 - up * 0.6 + 3.4 * w(0.2) + 4 * sink, 0]), endB: { r: [b * 0.9 + 0.5 * up + 3 * w(0.9), 3 * w(0.35), 0] },
    footL: { r: [b * 1.1 + 2 * w(0.3) + 10 * sink, 0, 0], p: [0, 0, 1.0 * sink] }, footR: { r: [b * 1.6 + 2 * w(0.7) + 16 * sink, 0, 0], p: [0, 0, 1.2 * sink] },
  };
}
/** She smiles; the lips part for a spell, a cry, a cheer. */
const after = (pose, u, clip) => { const o = clip === 'lunge' ? win(u, 0.08, 0.8, 0.16) : clip === 'hurt' ? K(u, [[0, 0], [0.2, 1], [1, 0.4]]) : clip === 'celebrate' ? 0.9 * win(u, 0.16, 0.9, 0.1) : clip === 'faint' ? 0.6 * win(u, 0, 0.4, 0.08) : 0; return { ...pose, smile: { s: o < 0.12 ? 1 : HIDE }, mouth: { s: o < 0.12 ? HIDE : [0.6 + 0.4 * o, 1, 0.35 + 0.7 * o] } }; };

const { joints, clips } = spirit({
  J, E: EYES, hands: HANDS, parts, layer, after, bob: 0.8, pep: 0.9, lean: 8, dip: 1.0, nod: 0.2, bow: 0.6, chin: -1, spin: 360, bend: 1.4,
  poses: {
    up: [[0.8, -0.15, 0.6], [0.35, -0.1, 1]], back: [[0.8, 0.5, 0.3], [0.5, 0.1, 0.95]], swipe: [[0.45, -0.95, 0.05], [-0.15, -1, 0.1]], reach: [[0.6, -0.9, 0.1], [0.2, -1, 0.25]], ward: [[0.75, -0.75, 0.0], [-0.3, -0.75, 0.55]], limp: [[0.7, -0.15, -0.7], [0.5, -0.4, -0.75]],
    trail: [[0.75, 0.4, -0.45], [0.8, 0.35, -0.05]], wide: [[1, 0.0, 0.1], [0.95, -0.15, 0.3]], ring: [[0.7, -0.45, 0.65], [-0.25, -0.2, 1]], trace: [[0.85, -0.65, 0.25], [0.35, -0.75, 0.7]], curtsy: [[0.8, -0.2, -0.6], [0.85, -0.3, -0.2]],
  },
  fidgets: ({ say, hover }) => ({
    // fidget: a slow pirouette, arms in a ring over her head, eyes shut, the overskirt standing out
    idle_twirl: { seconds: 3, pose: (t, u) => { const o = win(u, 0.06, 0.88, 0.14); return say(u, 'idle_twirl', { p: [0, 0, hover(u, 1) + 1.0 * o], r: [0, 0, 360 * smooth((u - 0.18) / 0.56)], h: [-2 * o, 4 * o, 0], eye: [o > 0.7 ? 'shut' : 'open', 0, 0], k: o, L: [[0, 'guard'], [1, 'ring']], fx: { out: 8 * o, g: 1.3, n: 2 } }); } },
    // fidget: she draws a star in the air with one finger, five strokes, and looks at it, pleased
    idle_trace: {
      seconds: 3,
      pose: (t, u) => { const o = K(u, [[0, 0], [0.12, 1], [0.74, 1], [0.9, 0]]); const q = Math.min(0.9999, Math.max(0, (u - 0.16) / 0.48)) * 5; const i = Math.floor(q); const f = smooth(q - i); const at = (k) => [Math.sin((k * 2 * TAU) / 5), Math.cos((k * 2 * TAU) / 5)]; const [a, b] = [at(i), at(i + 1)]; const x = (a[0] + (b[0] - a[0]) * f) * o; const z = (a[1] + (b[1] - a[1]) * f) * o; const won = win(u, 0.66, 0.9, 0.06); return say(u, 'idle_trace', { p: [0, 0, hover(u, 1)], c: [0, 0, -5 * o], h: [-2 * o - 1.5 * z, -5 * o, -10 * o + 3 * x], eye: [won > 0.5 ? 'happy' : 'open', 0, o], k: o, L: [[0, 'guard']], R: [[0, 'guard'], [1, 'trace']], sR: [-0.26 * x, 0, 0.26 * z], grip: [0, 12 * o], fx: { n: 2 } }); },
    },
  }),
});

export default rigDef({ joints, clips });
