// Wraithtide's rig: the drowned fish with a skull for a face. The model is a sculpt (sculpt/wraithtide.mjs) with its own skin weights; the pivots come from it. It hangs in
// the air on a column of smoke (six links that sway like weed) and swims there: the body yaws, the tail answers late, the fins row, the lights in the sockets
// flicker and their wisps lick up behind. It has no jaw: when it bites, the whole skull shoots out of the fish and snaps back into its hollow. The old rig's
// fidget stays: the skull chatters while the fish shudders.
import { FACE_PITCH, J, SMOKE_JOINTS } from '../sculpt/wraithtide.mjs';
import { HIDE, K, TAU, both, hash, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';

const SIDES = ['L', 'R']; const smokes = Array.from({ length: SMOKE_JOINTS }, (_, i) => `smoke${i + 1}`); const r0 = [FACE_PITCH, 0, 0];
const joints = [
  { name: 'root', at: [0, 0, 0] }, { name: 'body', parent: 'root', at: J.body }, { name: 'head', parent: 'body', at: J.head },
  ...SIDES.flatMap((s) => [{ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: r0 }, ...['shut', 'happy'].map((n) => ({ name: `${n}${s}`, parent: 'head', at: J.eye[s], rot: r0, scale: HIDE })), { name: `flame${s}`, parent: 'head', at: J.flame[s] }, { name: `flick${s}`, parent: `flame${s}`, at: J.flick[s] }]),
  { name: 'dorsal', parent: 'body', at: J.dorsal }, ...J.tail.map((at, i) => ({ name: `tail${i + 1}`, parent: i ? `tail${i}` : 'body', at })), { name: 'fan', parent: 'tail3', at: J.fan }, { name: 'fanU', parent: 'fan', at: J.fanU }, { name: 'fanD', parent: 'fan', at: J.fanD },
  ...SIDES.flatMap((s) => [{ name: `pec${s}`, parent: 'body', at: J.pec[s] }, { name: `pel${s}`, parent: 'body', at: J.pel[s] }]), ...smokes.map((n, i) => ({ name: n, parent: i ? smokes[i - 1] : 'body', at: J.smoke[i] })),
];

/** The lights: 'open' (`dim` 0..1 lets them sink), 'shut' to a line, 'happy' to an arc; `flare` feeds the wisps, below -0.9 they go out. */
const lights = (u, kind = 'open', { dim = 0, flare = 0, c = 3 } = {}) => {
  const line = kind === 'open' && dim > 0.8 ? 'shut' : kind; const out = {};
  for (const [i, s] of SIDES.entries()) { const o = i ? -1 : 1; const k = Math.max(HIDE, 1 + flare); const f = 0.06 * osc(u, c * 2, 0.3 * i) + 0.05 * osc(u, c * 3, 0.1 + 0.4 * i); out[`eye${s}`] = { s: line === 'open' ? [1 + 0.25 * flare + f, 1, (1 + 0.25 * flare + f) * (1 - 0.8 * dim)] : HIDE }; out[`shut${s}`] = { s: line === 'shut' ? 1 : HIDE }; out[`happy${s}`] = { s: line === 'happy' ? 1 : HIDE }; out[`flame${s}`] = { s: [k, k, k * (1 + 1.6 * f)], r: [0, o * 6 * osc(u, c, 0.2 * i), o * 5 * osc(u, c, 0.35)] }; out[`flick${s}`] = { r: [6 * osc(u, c, 0.6), o * 13 * osc(u, c, 0.1 + 0.2 * i), 0], s: 1 + 0.12 * osc(u, 2 * c, 0.2) }; }
  return out;
};
/** It swims: body and tail in one wave from the nose back (`g` how strongly, `c` beats), fins rowing, `fold` lays them back, `spread` opens them. */
const swim = (u, { g = 1, c = 1, fold = 0, spread = 0 } = {}) => merge({
  tail1: { r: [0, 0, 5 * g * osc(u, c, -0.1)] }, tail2: { r: [0, 0, 7 * g * osc(u, c, -0.2)] }, tail3: { r: [0, 0, 8 * g * osc(u, c, -0.3)] }, fan: { r: [0, 2 * g * osc(u, c, 0.1), 10 * g * osc(u, c, -0.42)] }, fanU: { r: [0, 0, 9 * g * osc(u, c, -0.55)] }, fanD: { r: [0, 0, 9 * g * osc(u, c, -0.6)] },
  dorsal: { r: [2 * g * osc(u, 2 * c, 0.1) + 0.5 * fold - 0.3 * spread, 3.5 * g * osc(u, c, -0.15), 0] },
}, both('pec', { r: [0, -0.8 * spread + 6 * g * osc(u, 2 * c, 0.15), -0.9 * fold + 6 * g * osc(u, 2 * c, 0.4)] }), both('pel', { r: [0, -0.6 * spread + 5 * g * osc(u, 2 * c, -0.05), -0.7 * fold + 5 * g * osc(u, 2 * c, 0.2)] }));
/** The smoke: a slow roll down the column; `back` how far it trails (degrees over all of it), `curl` winds it up. */
const smoke = (u, { g = 1, c = 1, back = 0, side = 0, curl = 0, s = 1 } = {}) => merge(wave(smokes, u, { cycles: c, lag: 0.13, amp: [2.2 * g, 2.6 * g, 3 * g], grow: 0.28 }), Object.fromEntries(smokes.map((n, i) => [n, { r: [(back / SMOKE_JOINTS) * (0.6 + 0.16 * i), (side / SMOKE_JOINTS) * (0.6 + 0.16 * i), curl * (0.4 + 0.2 * i)] }])), { smoke1: { s: [1 + 0.35 * (1 - s), 1 + 0.35 * (1 - s), s] } });
const hang = (p = [0, 0, 0], b = [0, 0, 0], h = [0, 0, 0], q = 0) => ({ root: { p }, body: { r: b, s: [1 + 0.5 * q, 1 + 0.5 * q, 1 - q] }, head: { r: h } });

const clips = {
  // it hangs there, rising and sinking, tail waving, and looks slowly from one side to the other
  idle: { seconds: 4.8, pose: (t, u) => {
    const look = K(u, [[0, 0], [0.14, 0], [0.27, 13], [0.46, 13], [0.6, -11], [0.8, -11], [0.94, 0]]); return merge(hang([0.5 * osc(u, 1, 0.1), 0, 0.9 + 0.8 * osc(u, 2)], [1.5 * osc(u, 2, 0.2), 1.2 * osc(u, 1, 0.3), 2.5 * osc(u, 2) + look * 0.35], [1.5 * osc(u, 2, 0.4), look * 0.2, look * 0.6]), swim(u, { c: 2 }), smoke(u, { c: 2 }), lights(u, 'open', { dim: 0.6 * blinks(u, [[0.36, 0.41], [0.86, 0.9]]), c: 6 }));
  } },
  walk: { seconds: 1, pose: (t, u) => merge(hang([0.5 * osc(u, 1), 0, 1.0 + 0.4 * osc(u, 2)], [7 + 1.2 * osc(u, 2), -2.5 * osc(u, 1, 0.1), 6 * osc(u, 1)], [-5, 0, -5 * osc(u, 1, -0.05)]), swim(u, { g: 1.9, fold: 7 }), smoke(u, { g: 1.4, back: 30 }), lights(u, 'open', { dim: 0.1, c: 3 })) },
  // fidget: it cants its head over like a bird and drifts closer to see what you are
  idle_look: { seconds: 3, pose: (t, u) => { const on = K(u, [[0, 0], [0.18, 1], [0.76, 1], [0.95, 0]]); return merge(hang([1.0 * on, -1.2 * on, 0.9 + 0.5 * osc(u, 2) - 0.6 * on], [4 * on, 2 * on, 10 * on + 2 * osc(u, 2)], [2 * on, 17 * on, 13 * on]), swim(u, { g: 0.9, c: 2, spread: 8 * on }), smoke(u, { c: 2, back: 6 * on }), lights(u, 'open', { dim: 0.35 * win(u, 0.36, 0.7, 0.06), flare: 0.15 * on, c: 4 })); } },
  // fidget: the skull chatters in its hollow, the fish shudders from nose to tail, the lights flare up
  idle_chatter: { seconds: 2.4, pose: (t, u) => {
    const on = win(u, 0.1, 0.72, 0.06); const ch = Math.abs(Math.sin(TAU * 12 * u)) * on; const sh = Math.sin(TAU * 11 * u) * on; return merge(hang([0.15 * sh, 0, 0.9 + 0.4 * osc(u, 1) - 0.3 * on], [-3 * on, 0.8 * sh, 1.6 * sh], [-5 * on + 7 * ch, 1.2 * sh, 0]), { head: { p: [0, -0.9 * on, -0.45 * ch] } }, swim(u, { g: 0.8 + 0.5 * on, c: 3, spread: 12 * on }), smoke(u, { g: 1 + 0.8 * on, c: 3 }), lights(u, 'open', { flare: 0.45 * on, c: 5 }));
  } },
  // battle: it draws back into its own smoke, fins spread, the wisps roaring up
  windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85); return merge(hang([0, 2.2 * w, 0.9 - 0.8 * w], [-9 * w, 0, -6 * w], [2 * w, 0, 4 * w], 0.05 * w), { head: { p: [0, -0.7 * w, 0] } }, swim(u, { g: 0.4, spread: 22 * w }), smoke(u, { g: 0.5, back: -14 * w, curl: 3 * w }), lights(u, 'open', { dim: 0.25 * w, flare: 0.35 * w, c: 2 })); } },
  // battle: the fish shoots forward and the skull out of the fish, teeth first; it lands at u = 0.4
  lunge: { seconds: 0.3, pose: (t, u) => {
    const pre = K(u, [[0, 1], [0.22, 0]]); const hit = K(u, [[0.05, 0], [0.36, 1], [0.58, 1], [1, 0]]); const bite = K(u, [[0.12, 0], [0.32, 1], [0.41, 0], [1, 0]]);
    return merge(hang([0, 2.2 * pre - 4.2 * hit, 0.9 - 0.8 * pre - 0.3 * hit], [-9 * pre + 13 * hit, 0, -6 * pre], [2 * pre - 20 * bite - 4 * hit, 0, 4 * pre], 0.05 * pre - 0.06 * hit), { head: { p: [0, -0.7 * pre - 3.6 * hit, 0.5 * bite], s: 1 + 0.1 * hit } }, swim(u, { g: 1.2, c: 1, spread: 22 * pre, fold: 20 * hit }), smoke(u, { g: 0.6, back: 40 * hit - 14 * pre }), lights(u, 'open', { flare: 0.35 * pre + 0.3 * hit, c: 2 }));
  } },
  hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5); return merge(hang([0.6 * sh, 2.2 * k, 0.9 - 0.5 * k], [-11 * k, 4 * sh, 6 * sh], [-5 * k, 8 * sh, 7 * sh], 0.05 * sh), { head: { p: [0.4 * sh, -0.8 * k, 0] } }, swim(u, { g: 1.4, c: 2, spread: 24 * k }), smoke(u, { g: 1.5, c: 2, back: -16 * k }), lights(u, u > 0.05 ? 'shut' : 'open', { flare: -0.92 * k, c: 2 })); } },
  recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return merge(hang([0, 1.4 * k, 0.9 - 0.8 * k], [5 * k, 0, 8 * k], [3 * k, 0, -3 * k], 0.05 * k), { head: { p: [0, -0.9 * k, 0] } }, swim(u, { g: 0.6, fold: 22 * k }), smoke(u, { g: 0.6, curl: 3 * k }), lights(u, k > 0.5 ? 'shut' : 'open', { dim: k, flare: -0.25 * k, c: 1 })); } },
  // battle: knocked out: the lights gutter and go, the smoke runs out from under it, and it settles on its side
  faint: { seconds: 0.9, pose: (t, u) => {
    const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.66); const sway = Math.sin(TAU * 1.5 * u) * (1 - d); const gut = hash(Math.floor(u * 27)) * win(u, 0.05, 0.6, 0.05);
    return merge(hang([0.9 * sway, 1.4 * jolt, 0.9 * (1 - d) - 8.6 * d], [-8 * jolt + 5 * d, 9 * d + 4 * sway, 5 * sway], [-6 * jolt + 6 * d, 7 * d, 6 * sway]), { head: { p: [0, -1.2 * d, -0.4 * d] } }, swim(u, { g: 0.8 * (1 - d), c: 2, spread: 14 * jolt - 10 * d, fold: 8 * d }), smoke(u, { g: 1 - 0.7 * d, c: 1, s: 1 - 0.5 * d, side: -8 * d }), lights(u, u > 0.05 ? 'shut' : 'open', { flare: -0.3 * gut - 0.96 * smooth((u - 0.3) / 0.4), c: 3 }));
  } },
  celebrate: { seconds: 0.6, pose: (t, u) => {
    const g = win(u, 0, 0.22, 0.1); const k = K(u, [[0.12, 0], [0.32, 1], [0.82, 1], [1, 0]]); return merge(hang([0, 0.4 * k, 0.9 - 1.0 * g + 4.0 * k], [5 * g - 12 * k, 4 * osc(u, 2) * k, 7 * osc(u, 1) * k], [3 * g + 2 * k, 6 * osc(u, 2) * k, 0], 0.05 * g - 0.03 * k), { head: { p: [0, -0.8 * k, 0] } }, swim(u, { g: 1.6, c: 2, spread: 26 * k }), smoke(u, { g: 1.6, c: 2, back: -8 * k }), lights(u, k > 0.35 ? 'happy' : 'open', { flare: 0.35 * k, c: 3 }));
  } },
  // sent out: it boils up out of a heap of smoke, the lights last
  enter: { seconds: 0.45, pose: (t, u) => { const c = 1 - smooth((u - 0.1) / 0.5); const over = win(u, 0.5, 0.98, 0.16); return merge(hang([0, 0, 0.9 * (1 - c) - 9.0 * c + 1.4 * over], [8 * c - 6 * over, 0, 24 * c], [4 * c - 3 * over, 0, 6 * c]), { head: { p: [0, -0.8 * c, 0] } }, swim(u, { g: 1.2, fold: 14 * c, spread: 16 * over }), smoke(u, { g: 1.2, s: 1 - 0.55 * c }), lights(u, u < 0.3 ? 'shut' : 'open', { flare: -0.85 * c + 0.5 * over, c: 2 })); } },
  // recalled: a slow bow into its own smoke
  exit: { seconds: 0.35, pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return merge(hang([0, 0, 0.9 - 2.4 * k], [8 * k, 0, 0], [4 * k, 0, 0]), { head: { p: [0, -0.8 * k, 0] } }, swim(u, { g: 0.8, fold: 12 * k }), smoke(u, { g: 0.8, s: 1 - 0.16 * k }), lights(u, k > 0.4 ? 'shut' : 'open', { dim: k, flare: -0.4 * k, c: 2 })); } },
};
export default rigDef({ joints, clips });
