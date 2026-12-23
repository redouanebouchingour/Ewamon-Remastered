// Lumistar's rig: a little star wizard afloat on his tail. The model is a sculpt (sculpt/lumistar.mjs) with its own skin weights; this file has the skeleton (its
// pivots) and the clips, which are the hovering ghost's (spirit() in rigs/darkone.mjs), light and eager. The points of his head flop a little, the ring rocks (it runs
// behind the head and may not turn over the face), the cloak swings in four parts, the tail in three links, sparkles twinkle round him. The face swaps parts: open,
// shut and happy eyes, a smile, a small open mouth. Fidgets, as before: he twirls (idle_twirl) and catches a sparkle (idle_catch).
import { EYES, HANDS, J, TAIL_JOINTS } from '../sculpt/lumistar.mjs';
import { HIDE, K, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { skirtOf, spirit } from './darkone.mjs';

const tail = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);
const parts = [
  ...['tipT', 'tipL', 'tipR'].map((name) => ({ name, parent: 'head', at: J[name] })), { name: 'halo', parent: 'head', at: J.halo }, { name: 'smile', parent: 'head', at: J.mouth }, { name: 'mouth', parent: 'head', at: J.mouth, scale: HIDE },
  ...['F', 'B', 'L', 'R'].map((k) => ({ name: `cloak${k}`, parent: 'chest', at: J[`cloak${k}`] })), ...tail.map((name, i) => ({ name, parent: i ? tail[i - 1] : 'body', at: J.tail[i] })), ...J.sparks.map((at, i) => ({ name: `spark${i + 1}`, parent: 'root', at })), { name: 'motes', parent: 'tail2', at: J.motes },
];
function layer(u, fx, clip) {
  const { back, out, up, g, n, sink } = fx; const w = (p) => g * osc(u, n, p); const b = Math.max(-5, back); const q = clip === 'idle' ? 4 : clip.startsWith('idle') ? 3 : 1;
  return {
    tipT: { r: [-b * 0.5 + 1.8 * w(0.15) + 5 * sink, 2.4 * w(0.4) + 6 * sink, 0] }, tipL: { r: [0, 2 * w(0.1) - out * 0.8 + 4 * sink, -b * 0.4] }, tipR: { r: [0, -2 * w(0.1) + out * 0.8 - 4 * sink, b * 0.4] },
    halo: { r: [2.4 * osc(u, 1, 0.1) + 1.2 * w(0.6), 2.6 * osc(u, 1, 0.35), 0], p: [0, 0, 0.3 * w(0.3) - 0.5 * sink] },
    ...skirtOf('cloak', u, { ...fx, back: b }, 1.6),
    ...Object.fromEntries(tail.map((name, i) => [name, { r: [b * (0.7 - 0.15 * i), (2 + 1.8 * i) * w(0.3 - 0.14 * i) - [16, 10, 4][i] * sink, (1.6 + 1.4 * i) * w(0.05 - 0.14 * i)] }])),
    ...Object.fromEntries([0, 1, 2].map((i) => [`spark${i + 1}`, { s: 1 + 0.28 * osc(u, q, i / 3) - 0.4 * sink + 0.02 * up, p: [0, 0, 0.6 * osc(u, 1, i / 3) - 3 * sink], r: [0, 0, 14 * osc(u, 1, i * 0.4)] }])), motes: { r: [0, 0, 10 * osc(u, 1)], s: 1 + 0.12 * osc(u, q, 0.5) },
  };
}
/** The mouth opens for a cheer, a cry, a cast; otherwise he smiles. */
const after = (pose, u, clip) => { const o = clip === 'lunge' ? win(u, 0.08, 0.8, 0.16) : clip === 'hurt' ? K(u, [[0, 0], [0.2, 1], [1, 0.4]]) : clip === 'celebrate' ? win(u, 0.16, 0.9, 0.1) : clip === 'enter' ? win(u, 0.5, 0.98, 0.14) * 0.7 : clip === 'faint' ? 0.6 * win(u, 0, 0.4, 0.08) : 0; return { ...pose, smile: { s: o < 0.12 ? 1 : HIDE }, mouth: { s: o < 0.12 ? HIDE : [0.6 + 0.4 * o, 1, 0.35 + 0.7 * o] } }; };

const { joints, clips } = spirit({
  J, E: EYES, hands: HANDS, parts, layer, after, bob: 0.9, pep: 1.1, lean: 10, dip: 2.0, nod: 0.15, bow: 0.55, chin: -2, bend: 1.8,
  poses: {
    up: [[0.9, -0.15, 0.45], [0.45, -0.2, 1]], back: [[0.85, 0.5, 0.2], [0.6, 0.1, 0.9]], swipe: [[0.6, -0.95, 0.0], [0.05, -1, 0.15]], reach: [[0.75, -0.8, 0.2], [0.25, -0.9, 0.5]], ward: [[0.8, -0.75, -0.1], [-0.2, -0.85, 0.45]], limp: [[0.85, -0.15, -0.5], [0.6, -0.35, -0.7]],
    trail: [[0.85, 0.35, -0.3], [0.75, 0.3, 0.2]], wide: [[1, -0.1, 0.1], [0.9, -0.2, 0.45]], catch: [[0.95, -0.4, 0.45], [0.55, -0.4, 0.95]],
  },
  fidgets: ({ say, hover }) => ({
    // fidget: once round on the tip of his tail, eyes shut, the cloak flying out
    idle_twirl: { seconds: 2.4, pose: (t, u) => { const o = win(u, 0.1, 0.86, 0.12); return say(u, 'idle_twirl', { p: [0, 0, hover(u, 1) + 0.8 * o], r: [0, 3 * o, 360 * smooth((u - 0.16) / 0.6)], h: [0, 5 * o, 0], eye: [o > 0.6 ? 'happy' : 'open', 0, 0], k: o, L: [[0, 'guard'], [1, 'wide']], fx: { out: 9 * o, g: 1.4, n: 2 } }); } },
    // fidget: a sparkle drifts down to him, he follows it with his eyes, catches it, and lets it go
    idle_catch: {
      seconds: 2.8,
      pose: (t, u) => { const r = K(u, [[0.06, 0], [0.28, 1], [0.7, 1], [0.9, 0]]); const h = K(u, [[0.1, 0], [0.34, 1], [0.6, 1], [0.82, 0]]); const q = say(u, 'idle_catch', { p: [0.4 * r, 0, hover(u, 1)], c: [0, 0, 7 * r], h: [-3 * r, 8 * r, 15 * r], eye: [u > 0.38 && u < 0.64 ? 'happy' : 'open', 0, r], k: r, L: [[0, 'guard'], [1, 'catch']], R: [[0, 'guard']], grip: [10 * h, 0], fx: { n: 2 } }); return { ...q, spark1: { p: [0.6 * h, -1.6 * h, 2.2 * h + 1.4 * Math.sin(Math.PI * h)], s: 1 + 0.35 * h, r: [0, 0, 90 * h] } }; },
    },
  }),
});

export default rigDef({ joints, clips });
