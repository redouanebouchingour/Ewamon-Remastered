// Burrowyrm's rig: a hatchling that lives in its own hole. The model is a sculpt (sculpt/burrowyrm.mjs) with its own skin weights; this file has the skeleton
// (its pivots) and the clips. The neck bends in an S. The foot of the column stays in the ground and what is above it bends in three links; ducking squeezes the column down between
// its clods, never through the floor. It walks by ploughing: the clods heave up before it and tumble back behind, one after the other. Fidgets: `idle_dig`
// (snout in the sand, then it shakes itself), `idle_peek` (it ducks, and peeps over the rim).
import { CLODS, EYES, J, JAW, clodAt } from '../sculpt/burrowyrm.mjs';
import { K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { eyeJoints, faceOf } from './shiveruff.mjs';

const N = CLODS.length; const RAD = Math.PI / 180;
const joints = [
  { name: 'root', at: [0, 0, 0] }, { name: 'spine1', parent: 'root', at: J.spine1 }, { name: 'spine2', parent: 'spine1', at: J.spine2 }, { name: 'neck', parent: 'spine2', at: J.neck }, { name: 'head', parent: 'neck', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw },
  ...eyeJoints(EYES), ...['L', 'R'].map((s) => ({ name: `horn${s}`, parent: 'head', at: J.horn[s] })), ...CLODS.map((c, i) => ({ name: `clod${i}`, parent: 'root', at: clodAt(c) })),
];
const face = faceOf(JAW.open, 0.75);
/** The column: `down` how far it ducks, `r` shared over the three links, `h` the head. */
const col = ({ p = [0, 0, 0], down = 0, r = [0, 0, 0], h = [0, 0, 0], br = 0 }) => ({
  spine1: { p: [p[0], p[1], p[2] - down], r: r.map((v) => v * 0.25) }, spine2: { r: r.map((v) => v * 0.35), s: [1 + 0.015 * br, 1 + 0.02 * br, 1] }, neck: { r: r.map((v) => v * 0.4) }, head: { r: h },
});
/** The clods: `heave(a, i)` how far each is lifted and pushed out, `a` its angle round the hole (0 ahead). */
const sand = (fn) => Object.fromEntries(CLODS.map(([a], i) => { const { up = 0, out = 0, y = 0, roll = 0 } = fn(a * RAD, i); return [`clod${i}`, { p: [Math.sin(a * RAD) * out, -Math.cos(a * RAD) * out + y, Math.max(-0.4, up)], r: [Math.cos(a * RAD) * roll, Math.sin(a * RAD) * roll, 0] }]; }));
const calm = (u, k = 0.12) => sand((a) => ({ up: k * (1 + Math.sin(TAU * u - a)) }));

const clips = {
  // it sways in its hole, breathing, all curiosity
  idle: { seconds: 4, pose: (t, u) => {
    const q = K(u, [[0, 0], [0.13, 0], [0.22, 17], [0.44, 17], [0.55, -15], [0.8, -15], [0.92, 0]]); const br = osc(u, 2);
    return merge(col({ down: 0.25 + 0.25 * osc(u, 2, 0.25), r: [1.5 * osc(u, 1, 0.1), 2.4 * osc(u, 1), q * 0.35], h: [2 * osc(u, 2, 0.4), q * 0.45, q * 0.7], br }), calm(u), face('open', blinks(u, [[0.33, 0.365], [0.7, 0.73], [0.76, 0.79]]), 0.06 + 0.06 * osc(u, 2, 0.4)));
  } },
  // it ploughs along: the column rocks from side to side, the sand rolls up in front and falls back behind
  walk: { seconds: 0.8, pose: (t, u) => {
    const s = osc(u, 1);
    return merge(col({ p: [0.7 * s, -0.4, 0], down: 0.9 + 0.7 * osc(u, 2, 0.1), r: [7 + 2.5 * osc(u, 2, 0.3), 5 * osc(u, 1, 0.08), 3 * s], h: [-6 - 3 * osc(u, 2, 0.45), -4 * osc(u, 1, 0.05), 0] }),
      sand((a, i) => { const c = Math.cos(a); const w = Math.sin(TAU * (u * 2 - (1 - c) * 0.45) + (i % 2) * 1.2); return { up: (0.75 + 0.35 * c) * (0.8 + 0.8 * w), out: 0.4 * w, y: -0.3 * c - 0.5 * w, roll: 13 * w }; }), face('open', 0, 0.12));
  } },
  // fidget: the head tips right over, one eye on you
  idle_look: { seconds: 2.4, pose: (t, u) => { const k = K(u, [[0, 0], [0.14, 1], [0.44, 1], [0.58, -1], [0.84, -1], [1, 0]]); return merge(col({ down: -0.5 * Math.abs(k) + 0.3, r: [3 * Math.abs(k), 7 * k, 7 * k], h: [2 * Math.abs(k), 15 * k, 9 * k] }), calm(u), face('open', blinks(u, [[0.28, 0.33], [0.49, 0.54]]), 0.15 * Math.abs(k))); } },
  // battle: it draws back like a spring
  windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85); return merge(col({ p: [0, 1.2 * w, 0], down: 2.4 * w, r: [-22 * w, 0, 0], h: [16 * w, 0, 0] }), sand(() => ({ up: 0.7 * w, out: 0.4 * w })), face('open', 0.25 * w, 0.2 * w)); } },
  // battle: and shoots out, jaws open; it snaps shut at u = 0.4
  lunge: { seconds: 0.3, pose: (t, u) => {
    const pre = K(u, [[0, 1], [0.22, 0]]); const hit = K(u, [[0.06, 0], [0.38, 1], [0.6, 1], [1, 0]]);
    return merge(col({ p: [0, 1.2 * pre - 2.2 * hit, 0], down: 2.4 * pre - 1.6 * hit, r: [-22 * pre + 34 * hit, 0, 0], h: [16 * pre - 27 * hit, 0, 0] }), sand((a, i) => ({ up: 0.7 * pre + (1.4 + 0.8 * (i % 2)) * Math.max(0, Math.sin(Math.PI * Math.min(1, u / 0.7))), out: 0.9 * hit, roll: 16 * hit })), face('open', 0.25, 0.2 * pre + 1.35 * K(u, [[0.05, 0], [0.26, 1], [0.42, 0.1], [1, 0]])));
  } },
  hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const q = shake(u, 5); return merge(col({ p: [0.5 * q, 0.8 * k, 0], down: 1.4 * k, r: [-20 * k, 5 * q, 6 * q], h: [-5 * k, 8 * q, 7 * q + 6 * k] }), sand((a, i) => ({ up: (0.6 + 0.5 * (i % 3)) * k, out: 0.5 * k, roll: 8 * q })), face(u > 0.06 ? 'shut' : 'open', 0, 0.8 * k)); } },
  // battle: a smaller blow: it ducks
  recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return merge(col({ down: 3.6 * k, r: [-6 * k, 0, 0], h: [7 * k, 0, 4 * k] }), sand(() => ({ up: 0.5 * k, out: 0.5 * k })), face(k > 0.4 ? 'shut' : 'open')); } },
  // battle: knocked out: it sways, sags, and lays its chin on the sand
  faint: { seconds: 0.9, pose: (t, u) => {
    const j = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const w = Math.sin(TAU * 1.5 * u) * (1 - d);
    return merge(col({ p: [1.0 * w, 0.8 * j - 0.4 * d, 0], down: 5.4 * d, r: [-14 * j + 26 * d, 10 * w + 5 * d, 6 * d], h: [-6 * j - 11 * d, 9 * d, 6 * w] }), sand((a, i) => ({ up: 0.7 * win(u, 0.5, 0.8, 0.12) * (1 + (i % 2)) - 0.4 * d, out: (1.0 + 2.6 * Math.max(0, Math.cos(a)) ** 2) * d })), face(u > 0.05 ? 'shut' : 'open', 0, 0.8 * j + 0.15 * d));
  } },
  // battle / evolution: up as high as it will go, and round and round, sand flying
  celebrate: { seconds: 0.6, pose: (t, u) => {
    const g = win(u, 0, 0.2, 0.08); const k = K(u, [[0.12, 0], [0.32, 1], [0.82, 1], [1, 0]]);
    return merge(col({ down: 2.6 * g - 2.6 * k * (0.7 + 0.3 * osc(u, 3)), r: [6 * g - 7 * k + 5 * osc(u, 2) * k, 9 * osc(u, 2, 0.25) * k, 0], h: [-2 * k, -5 * osc(u, 2, 0.25) * k, 5 * osc(u, 2) * k] }), sand((a, i) => ({ up: k * (1.2 + 1.2 * Math.sin(TAU * (3 * u + i * 0.37))), out: 0.5 * k, roll: 14 * k * Math.sin(TAU * (3 * u + i * 0.37)) })), face(k > 0.3 ? 'happy' : 'open', 0, 1.1 * k));
  } },
  // sent out: it bursts up out of its burrow
  enter: { seconds: 0.45, pose: (t, u) => {
    const c = 1 - smooth((u - 0.16) / 0.36); const over = win(u, 0.42, 0.98, 0.18); const b = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.12) / 0.6))));
    return merge(col({ down: 8.4 * c - 1.8 * over, r: [3 * c - 4 * over, 0, 24 * c], h: [2 * c - 3 * over, 0, 0] }), sand((a, i) => ({ up: (1.6 + 1.2 * (i % 3)) * b, out: 1.3 * b + 2.4 * c * Math.max(0, Math.cos(a - 0.4)) ** 2, roll: 24 * b })), face(u < 0.26 ? 'shut' : 'open', 0, 0.9 * over));
  } },
  // recalled: a bob of the head, and down the hole
  exit: { seconds: 0.35, pose: (t, u) => { const n = win(u, 0, 0.4, 0.14); const d = smooth((u - 0.3) / 0.6); return merge(col({ down: 7.6 * d - 0.6 * n, r: [6 * n, 0, 0], h: [4 * n - 2 * d, 0, 0] }), sand((a, i) => ({ up: (0.5 + 0.5 * (i % 2)) * d, out: -0.3 * d })), face(u > 0.2 ? 'happy' : 'open')); } },
  // fidget: snout into the sand for a sniff, then up, and it shakes the grains off
  idle_dig: { seconds: 2.8, pose: (t, u) => {
    const d = K(u, [[0, 0], [0.18, 1], [0.5, 1], [0.62, 0]]); const nz = osc(u, 9) * win(u, 0.2, 0.5, 0.04); const sh = Math.sin(TAU * 8 * u) * win(u, 0.64, 0.9, 0.05);
    return merge(col({ p: [0, -0.6 * d, 0], down: 3.4 * d, r: [31 * d, 0, 5 * nz + 4 * sh], h: [-9 * d + 2 * nz, 5 * sh, 5 * nz + 11 * sh] }), sand((a, i) => { const f = Math.max(0, Math.cos(a)); return { up: f * d * (0.6 + 0.6 * Math.abs(nz)) + 0.1, out: f * d * (1.2 + 0.4 * nz), roll: 10 * f * nz }; }), face(d > 0.5 ? 'open' : Math.abs(sh) > 0.02 ? 'shut' : 'open', 0.5 * d + blinks(u, [[0.93, 0.97]]), 0));
  } },
  // fidget: it ducks out of sight, peeps over the rim to one side and the other, and pops up again, delighted
  idle_peek: { seconds: 3, pose: (t, u) => {
    const d = K(u, [[0, 0], [0.12, 1], [0.7, 1], [0.78, 0]]); const y = K(u, [[0.2, 0], [0.28, 20], [0.42, 20], [0.5, -20], [0.64, -20], [0.7, 0]]); const pop = win(u, 0.76, 0.97, 0.06);
    return merge(col({ down: 7.2 * d - 1.6 * pop, r: [2 * d - 3 * pop, y * 0.25, y * 0.5], h: [0, y * 0.3, y * 0.7] }), sand((a, i) => ({ up: 0.5 * d * win(u, 0.04, 0.2, 0.05) + pop * (0.6 + 0.6 * (i % 2)), out: 0.6 * pop })), face(pop > 0.4 ? 'happy' : 'open', blinks(u, [[0.44, 0.48], [0.1, 0.16]]), 0.9 * pop));
  } },
};
export default rigDef({ joints, clips });
