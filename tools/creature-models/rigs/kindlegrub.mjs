// Kindlegrub's rig: a fat larva under a burning load. The model is a sculpt (sculpt/kindlegrub.mjs) with its own skin weights; this file has the skeleton (its pivots) and what
// is its own. Six stumps planted by IK and every contract clip come from `bug` (rigs/ironcarab.mjs), kept low: it hardly rears. The hind rings swing after the front ones, so the
// glowing folds open and close; the ball of stones rocks a little late, its flame streams and stands up again. Fidgets: a proud puff that makes the flame shoot up and ends in a
// cough, and a shuffle of the load that has slipped.
import { EYES, J, LEGS, MOUTH } from '../sculpt/kindlegrub.mjs';
import { K, TAU, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { bug } from './ironcarab.mjs';

const SIDES = ['L', 'R'];
/** What follows: hind rings (`wag`), stones, flame (`hot` how high, `back` how it streams), sparks, the two little arms (`up`). */
function follow(u, { n = 1, g = 1, wag = 2.5, back = 0, hot = 0, up = 0, roll = 0, low = 0 } = {}) {
  const f = (p) => 0.06 * osc(u, 3 * n, p) + 0.04 * osc(u, 5 * n, 2 * p); const h = 1 + 0.45 * hot;
  return {
    abdomen: { r: [0.5 * osc(u, n, 0.1), 0, wag * osc(u, n, -0.08)] }, ab2: { r: [1.2 * osc(u, 2 * n, -0.1), 0, 1.4 * wag * osc(u, n, -0.18)] }, ab3: { r: [1.8 * osc(u, 2 * n, -0.2), 0, 1.7 * wag * osc(u, n, -0.28)] },
    rock: { r: [1.2 * g * osc(u, 2 * n, -0.15), 1.8 * g * osc(u, n, -0.12) + roll, 0], p: [0, 0, 0.12 * osc(u, 2 * n)] }, flame1: { r: [-back + 2 * g * osc(u, 2 * n, 0.2), 3 * g * osc(u, 3 * n, 0.1) - roll, 0], s: [1 + 0.2 * hot - 0.4 * f(0.1), 1 + 0.2 * hot - 0.4 * f(0.1), h + f(0.1)] }, flame2: { r: [-1.2 * back + 3 * g * osc(u, 2 * n, 0.05), 6 * g * osc(u, 3 * n, -0.1), 0], s: [1, 1, 1 + f(0.4)] },
    ...Object.fromEntries(J.sparks.map((p, i) => [`spark${i + 1}`, { p: [0.6 * osc(u, n, 0.31 * i), 0.1 * back, 0.8 * osc(u, n, 0.4 * i + 0.2) + 2 * hot], s: Math.max(0.1, 1 + 0.15 * osc(u, 3 * n, 0.3 * i) - 0.7 * low) }])),
    ...Object.fromEntries(SIDES.map((s, i) => [`arm${s}`, { r: [-26 * up + 5 * osc(u, 2 * n, 0.4 * i), 0, 0] }])),
  };
}
const { joints, clips } = bug({
  legs: LEGS, eyes: EYES, mouth: MOUTH, head: J.head, abdomen: J.abdomen, mand: J.mand, pivot: [0, 3, 6], drop: 1.5, rear: 0.32, walk: { A: 1.9, lift: 1.5, seconds: 0.7 },
  extra: [{ name: 'ab2', parent: 'abdomen', at: J.ab2 }, { name: 'ab3', parent: 'ab2', at: J.ab3 }, { name: 'rock', parent: 'root', at: J.rock }, { name: 'flame1', parent: 'rock', at: J.flame }, { name: 'flame2', parent: 'flame1', at: J.flame2 }, ...J.sparks.map((at, i) => ({ name: `spark${i + 1}`, parent: 'rock', at })), ...SIDES.map((s) => ({ name: `arm${s}`, parent: 'root', at: J.arm[s] }))],
  every: (name, t, u) => {
    const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]);
    if (name === 'idle') return follow(u, { n: 1 }); if (name === 'walk') return follow(u, { n: 1, wag: 5, g: 1.4, back: 12, up: 0.3 });
    if (name === 'windup') { const w = smooth(u / 0.85); return merge(follow(u, { g: 0.3, wag: 0.5, back: 8 * w, hot: 0.4 * w, up: 1.1 * w }), { head: { r: [-6 * w, 0, 0] } }); }
    if (name === 'lunge') { const pre = K(u, [[0, 1], [0.22, 0]]); const hit = K(u, [[0.05, 0], [0.38, 1], [0.6, 1], [1, 0]]); return follow(u, { g: 0.3, wag: 0.5, back: 8 * pre + 22 * hit, hot: 0.4 * pre + 0.6 * hit, up: 1.1 * pre }); }
    if (name === 'hurt') return follow(u, { n: 2, wag: 4, back: -16 * k, up: 1.4 * k, hot: -0.4 * k }); if (name === 'recoil') return follow(u, { g: 0.4, back: 6 * win(u, 0, 1, 0.3), up: 1.2 * win(u, 0, 1, 0.35), hot: -0.25 * win(u, 0, 1, 0.35) });
    if (name === 'faint') { const d = smooth((u - 0.2) / 0.55); return merge(follow(u, { g: 1 - d, wag: 3 * (1 - d), hot: -1.15 * d, low: d, up: 1.2 * win(u, 0, 0.3, 0.1) - 0.6 * d, roll: 6 * d }), { ab3: { r: [4 * d, 0, 0] } }); }
    if (name === 'celebrate') { const w = win(u, 0, 1, 0.2); return follow(u, { n: 2, wag: 4, hot: 0.95 * w, up: w * (1.8 + 0.8 * osc(u, 4)) }); } if (name === 'enter') { const c = 1 - smooth((u - 0.16) / 0.42); return follow(u, { g: 0.6, hot: -0.7 * c + 0.7 * win(u, 0.5, 0.98, 0.18), low: c, up: -0.5 * c }); }
    return follow(u, { n: 2, wag: 2.5 });
  },
  clips: {
    exit: { seconds: 0.35, pose: (t, u, { stand, head, mand, face }) => { const k = win(u, 0, 1.2, 0.35); return merge(stand([-0.3 * k, 0.4 * k, 0.1 * k], [-1.5 * k, -1.5 * k, 3 * k]), head(-3 * k, -7 * k, 6 * k), mand(8 * k), { armL: { r: [(-40 - 22 * osc(u, 2)) * k, 0, 10 * k] } }, face(k > 0.3 ? 'happy' : 'open', 0, 0.6 * k)); } },
    // fidget: it holds its breath, swells, and the flame shoots up; then it has to cough
    idle_flare: { seconds: 2.4, pose: (t, u, { stand, head, mand, face, abd }) => {
      const up = win(u, 0.1, 0.62, 0.12); const cough = Math.max(0, Math.sin(TAU * 6 * u)) * win(u, 0.66, 0.86, 0.03);
      return merge(stand([0, 0.2 * up - 0.3 * cough, 0.5 * up - 0.3 * cough], [-2 * up + 2 * cough, 0, 0]), head(-6 * up + 8 * cough), mand(10 * up + 14 * cough), abd(3 * up), { flame1: { s: [1 + 0.25 * up, 1 + 0.25 * up, 1 + 0.55 * up - 0.4 * cough] }, armL: { r: [-26 * up, 0, 0] }, armR: { r: [-26 * up, 0, 0] } }, face(cough > 0.2 ? 'shut' : up > 0.75 ? 'happy' : 'open', 0, 0.9 * cough));
    } },
    // fidget: the load has slipped: it peers up at it, and with two shrugs shoves it back
    idle_shuffle: { seconds: 2.8, pose: (t, u, { stand, head, mand, face }) => {
      const slip = K(u, [[0.04, 0], [0.2, 1], [0.44, 1], [0.5, 0.45], [0.62, 0.45], [0.68, 0]]); const peer = win(u, 0.16, 0.44, 0.08); const shrug = win(u, 0.42, 0.54, 0.04) + win(u, 0.6, 0.72, 0.04); const glad = win(u, 0.78, 0.97, 0.06);
      return merge(stand([-0.4 * shrug, 0, 0.7 * shrug - 0.3 * peer], [0, -5 * shrug + 2 * slip, 0]), head(-7 * peer - 3 * glad, 0, 20 * peer), mand(6 * peer), { rock: { r: [0, 9 * slip, 0], p: [0.7 * slip, 0, 0.6 * shrug] }, flame1: { r: [0, -7 * slip, 0] } }, face(glad > 0.4 ? 'happy' : 'open', 0.3 * shrug, 0.3 * glad));
    } },
  },
});
export default rigDef({ joints, clips });
