// Coalette's rig: the baby coal kaiju on two stub legs. The model is a sculpt (sculpt/coalette.mjs) with its own skin weights; the pivots come from it, the skeleton and the manner are the
// saurians' (`saurianRig` in rigs/tidespine.mjs). Its flames ride joints of their own: the crown on the skull, the tufts on its back, the plume at the end of the tail; they lick
// all the time, flare when it is pleased and gutter when it is beaten. Its fidgets: a puff that makes the plume shoot up, and hands warmed at its own belly.
//
// `blazing` is how the fire of the whole line moves; Caldermole uses it too.
import { EYES, J, TAIL_JOINTS } from '../sculpt/coalette.mjs';
import { eyesOf } from './gnashfin.mjs';
import { K, merge, osc, rigDef, win } from './lib/anim.mjs';
import { saurianRig } from './tidespine.mjs';

/** The licking of the flames: `c` cycles that close a loop, `hot` 0 calm to 1 ablaze (below 0 they gutter), `back` how they stream behind. Joints: crest, sail (the back), plume; `fan` carries the plume. */
export const blazing = (amp = 1) => (u, { g = 1, c = 1, back = 0, up = 0, hot = 0 } = {}) => {
  const f = (n, p) => amp * (0.05 * osc(u, 3 * c, p) + 0.035 * osc(u, 5 * c, p * 2.3)); const h = 0.05 * Math.max(0, up) * 0.4 + 0.22 * hot; void g;
  const lick = (p, k) => ({ r: [-0.5 * back + 2.2 * amp * osc(u, 2 * c, p), 2.6 * amp * osc(u, 3 * c, p + 0.3), 0], s: [1 + 0.4 * k * h - 0.5 * f(1, p), 1 + 0.4 * k * h - 0.5 * f(1, p), 1 + k * h + f(1, p)] });
  return { crest: lick(0.1, 1), sail: lick(0.45, 0.7), plume: lick(0.7, 1.3), fan: { s: [1 + 0.25 * h, 1 + 0.25 * h, 1 + 0.5 * h] } };
};

const lids = eyesOf();
const face = (kind, blink = 0, mouth = 0) => ({ ...lids(kind, blink), jaw: { r: [Math.max(0, 25 * mouth - 1), 0, 0] } });
const HOT = { windup: 0.4, lunge: 0.8, celebrate: 1, enter: 0.6 };
const fire = blazing(1);
const R = saurianRig({
  J, E: EYES, tailN: TAIL_JOINTS, face, tail: 3.6, neck: 0.3, air: fire, sail: 0, extra: [{ name: 'crest', parent: 'head', at: J.crest }, { name: 'plume', parent: 'fan', at: J.plume }],
  critter: { h: 0.75, soft: 0.035, quick: 0.7, stride: { x: 1.0, A: 2.1, H: 1.7, t: 0.6, toe: 5.4, heel: 2.4 }, attack: 'bite', faintZ: 1.9, nod: 0.6, z0: 0.12, swing: 0.24, chin: -1, extra: (n, u) => (n === 'faint' ? { crest: { s: 1 - 0.45 * win(u, 0.3, 2, 0.5) }, plume: { s: 1 - 0.4 * win(u, 0.3, 2, 0.5) }, sail: { s: 1 - 0.4 * win(u, 0.3, 2, 0.5) } } : HOT[n] ? { crest: { s: 1 + 0.14 * HOT[n] * win(u, 0.05, 0.98, 0.3) }, plume: { s: 1 + 0.16 * HOT[n] * win(u, 0.05, 0.98, 0.3) } } : null) },
});
const { stance, trunk, arms, loose } = R;

const fidgets = {
  // fidget: it holds its breath, cheeks tight, and lets go: every flame on it shoots up
  idle_flare: { seconds: 2.4, pose: (t, u) => {
    const pre = K(u, [[0, 0], [0.32, 1], [0.42, 0]]); const go = win(u, 0.38, 0.86, 0.08); const q = 0.3 * osc(u, 14) * pre;
    return merge(stance([q, 0.5 * pre, -0.9 * pre + 0.3 * go]), trunk([4 * pre - 4 * go, 0, 0], [5 * pre - 6 * go, 0, 0], [6 * pre - 5 * go, 0, 0], 0.05 * pre - 0.03 * go), face(pre > 0.45 ? 'shut' : go > 0.6 ? 'happy' : 'open', 0.4 * pre, 0.8 * go), arms(u, [[0, 'guard'], [0.3, 'low'], [0.46, 'wide'], [0.8, 'wide'], [0.97, 'guard']]), loose(u, { g: 1 + 0.8 * go, c: 2, up: 5 * go, hot: 1.6 * go - 0.7 * pre }));
  } },
  // fidget: it warms its hands at the ember in its own belly and hums
  idle_warm: { seconds: 2.8, pose: (t, u) => {
    const on = win(u, 0.05, 0.94, 0.14); const s = osc(u, 4) * on;
    return merge(stance([0.35 * osc(u, 2) * on, 0.2 * on, -0.35 * on], [0, 1.5 * osc(u, 2) * on, 0]), trunk([1.5 * on, 0, 0], [3 * on, 0, 0], [5 * on, 6 * osc(u, 2) * on, 0]), face(on > 0.75 ? 'happy' : 'open', 0.3 * on, 0.12 * on), arms(on, [[0, 'guard'], [1, 'bow']], [0.05 * s, 0, 0.12 + 0.06 * s]), loose(u, { g: 1.1, c: 2 }));
  } },
};
export default rigDef({ joints: R.joints, clips: R.finish(fidgets) });
