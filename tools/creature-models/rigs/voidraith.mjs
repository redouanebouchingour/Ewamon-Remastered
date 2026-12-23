// Voidraith's rig: a reaper that never hurries. The model is a sculpt (sculpt/voidraith.mjs) with its own skin weights; this file has the skeleton (its pivots) and
// the clips, which are the hovering ghost's (spirit() in rigs/darkone.mjs) made slow and heavy: the chest leads, the hood stays level, the hands work all the time.
// The skull's jaw drops on a joint of its own and the glints in its sockets go out when it shuts its eyes. The robe swings in four parts, the strips at the hem a beat
// behind; the cuffs and the violet wisps hang and burn upright whatever the arms do. Fidgets, as before: it gathers void between its hands (idle_gather) and points
// at you (idle_point).
import { HANDS, J } from '../sculpt/voidraith.mjs';
import { K, osc, rigDef, win } from './lib/anim.mjs';
import { SIDES, lick, skirtOf, spirit, upright } from './darkone.mjs';

const parts = [
  { name: 'tip', parent: 'head', at: J.tip }, ...['F', 'B', 'L', 'R'].map((k) => ({ name: `robe${k}`, parent: 'chest', at: J[`robe${k}`] })), { name: 'hem', parent: 'robeB', at: J.hem },
  ...SIDES.flatMap((s) => [{ name: `eye${s}`, parent: 'head', at: J.eye[s] }, { name: `cuff${s}`, parent: `fore${s}`, at: J.cuff[s] }]),
  { name: 'wispS', parent: 'chest', at: J.wispS }, { name: 'wispH', parent: 'foreR', at: J.wispH }, { name: 'wispB', parent: 'hem', at: J.wispB },
];
function layer(u, fx, clip) {
  const { back, up, g, n, fl, sink } = fx; const q = clip === 'idle' ? 10 : clip.startsWith('idle') ? 7 : 4; const b = Math.max(-5, Math.min(9, back));
  const dip = 0.32 * Math.max(0, -back) + (clip === 'faint' ? 0.46 * Math.max(0, up) : 0) + (clip === 'enter' ? 0.3 * sink : clip === 'idle_look' ? 0.4 * Math.abs(fx.sw) : 0);   // the strips lie far behind: whenever it leans back it rises by what they would dip
  return {
    root: { p: [0, 0, dip] }, tip: { r: [-back * 0.4 + 2 * g * osc(u, n, 0.2), 3 * g * osc(u, n, 0.45), 0] }, ...skirtOf('robe', u, { ...fx, back: b, out: fx.out * 0.5 }, 1.1),
    hem: { r: [0, 1.2 * g * osc(u, n, 0.25), 2.4 * g * osc(u, n, 0.7)], s: [1 + 0.08 * sink, 1 + 0.08 * sink, 1 - 0.18 * sink] },
    wispS: { s: lick(u, q, 0.1, fl, 0.12) }, wispH: { s: lick(u, q, 0.6, fl, 0.12) }, wispB: { s: lick(u, q, 0.35, fl, 0.12) },
  };
}
const after = (pose, u, clip) => {
  let q = pose; for (const s of SIDES) q = upright(q, `cuff${s}`, ['body', 'chest', `arm${s}`, `fore${s}`], clip === 'walk' ? 0.55 : 0.8);
  return upright(upright(q, 'wispS', ['body', 'chest'], 0.9), 'wispH', ['body', 'chest', 'armR', 'foreR'], 0.95);
};

const { joints, clips } = spirit({
  J, hands: HANDS, parts, layer, after, bob: 0.6, pep: 0.75, lean: 8, dip: 0.2, open: 17, joy: 'open', nod: 0.3, bow: 0.6, chin: -2, bend: 2.0,
  poses: {
    up: [[0.85, -0.2, 0.55], [0.35, -0.45, 0.95]], back: [[0.85, 0.5, 0.35], [0.5, -0.2, 0.95]], swipe: [[0.4, -1, -0.2], [-0.4, -0.95, -0.15]], reach: [[0.55, -1, 0.0], [0.1, -1, 0.15]], ward: [[0.8, -0.75, -0.1], [-0.3, -0.85, 0.35]],
    limp: [[0.75, -0.35, -0.7], [0.4, -0.65, -0.5]], trail: [[0.8, 0.15, -0.6], [0.75, -0.35, -0.45]], wide: [[1, 0.05, 0.05], [0.9, -0.35, 0.3]], bowl: [[0.7, -0.7, -0.45], [-0.25, -1, 0.25]],
  },
  fidgets: ({ say, hover }) => ({
    // fidget: it gathers void between its hands: they close round it, fingers curling, the fires stand up and gutter
    idle_gather: {
      seconds: 2.8,
      pose: (t, u) => { const o = K(u, [[0, 0], [0.2, 1], [0.74, 1], [0.94, 0]]); const f = osc(u, 4) * win(u, 0.18, 0.78, 0.08); return say(u, 'idle_gather', { p: [0, 0, hover(u, 1) + 0.8 * o], c: [2 * o, 0, 0], h: [5 * o + 1.2 * f, 0, 0], jaw: 0.25 * o + 0.1 * f, k: o, L: [[0, 'guard'], [1, 'bowl']], sL: [0, 0, 0.06 * f], sR: [0, 0, -0.06 * f], grip: [6 * o + 14 * f, 6 * o - 14 * f], fx: { out: 2 * o, up: 3 * o, fl: 1 + 0.4 * o + 0.15 * f } }); },
    },
    // fidget: the hood turns, an arm comes up slowly, and it points
    idle_point: {
      seconds: 2.6,
      pose: (t, u) => { const o = K(u, [[0, 0], [0.24, 1], [0.7, 1], [0.92, 0]]); return say(u, 'idle_point', { p: [0, 0, hover(u, 1)], r: [0, 0, 4 * o], c: [2 * o, 0, 7 * o], h: [1 * o, 5 * o, 8 * o + 1.5 * osc(u, 4) * o], jaw: 0.3 * win(u, 0.4, 0.62, 0.06), k: o, L: [[0, 'guard'], [1, 'reach']], R: [[0, 'guard'], [1, 'limp']], grip: [-14 * o, 10 * o], wrist: [16 * o, 0], fx: { sw: 1.5 * o } }); },
    },
  }),
});

export default rigDef({ joints, clips });
