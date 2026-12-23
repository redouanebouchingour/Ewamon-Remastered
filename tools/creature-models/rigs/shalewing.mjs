// Shalewing's rig: a chick still wearing its egg. The model is a sculpt (sculpt/shalewing.mjs) with its own skin weights; this file has the skeleton (its pivots) and the
// clips. The clips are the steelBird's (rigs/alloylark.mjs: planted feet, wings held up, a beak); the egg is its body, the shell on its head is what that rig
// calls the crest: it slips and gets tossed back. Fidgets: `idle_wobble` (it rocks in its egg and cheeps), `idle_helmet` (the shell slides over its eyes).
import { EYES, J } from '../sculpt/shalewing.mjs';
import { K, TAU, merge, osc, rigDef, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { steelBird } from './alloylark.mjs';

/** The shell on its head: tipped forward by `x`, sideways by `y`, lifted by `up`. */
const hat = (x, y = 0, up = 0) => ({ crest: { r: [x, y, 0], p: [0, 0, up] } });
const flap = { idle: (t, u) => hat(1.2 * osc(u, 2, 0.6), 0), walk: (t, u) => hat(2.5 * osc(u, 2, 0.35), 2 * osc(u, 1, 0.1), 0.25 + 0.25 * osc(u, 2, 0.3)), hurt: (t, u) => hat(-6 * win(u, 0, 1.3, 0.2), 4 * osc(u, 4) * (1 - u), 0.9 * win(u, 0, 0.8, 0.2)), celebrate: (t, u) => hat(0, 0, 0.7 * Math.abs(Math.sin(TAU * u - 0.6)) * win(u, 0.05, 0.98, 0.1)), faint: (t, u) => ({ body: { p: [0, 0, 0.9 * K(u, [[0.2, 0], [0.75, 1]])] }, ...hat(13 * K(u, [[0.45, 0], [0.62, 1.15], [0.75, 1]]), 4 * K(u, [[0.45, 0], [0.7, 1]])) }), lunge: (t, u) => hat(-5 * win(u, 0.1, 0.9, 0.2), 0, 0.3 * win(u, 0.1, 0.8, 0.2)) };
const rig = steelBird({
  J, eyes: EYES, toe: 5.4, heel: 2.4, jaw: [9, 30], walk: { A: 1.7, lift: 1.5, seconds: 0.44 }, fold: 34, add: flap,
  clips: {
    // fidget: the egg rocks from side to side with the chick in it, wings out for balance; then it cheeps
    idle_wobble: { seconds: 2.6, pose: (t, u, { stance, trunk, face, wings }) => {
      const r = Math.sin(TAU * 2 * u) * win(u, 0.04, 0.6, 0.1); const c = win(u, 0.64, 0.9, 0.05); const q = Math.max(0, osc(u, 12)) * c;
      return { ...stance([1.1 * r, 0, -0.2 + 0.25 * Math.abs(r)], [0, 5 * r, 0], { L: { p: [0, 0, Math.max(0, -1.3 * r)] }, R: { p: [0, 0, Math.max(0, 1.3 * r)] } }), ...trunk([0, 3 * r, 0], [-3 * c, -5 * r, 0], [-3 * c, -3 * r, 0], [-6 * c, -3 * r, 0]), ...face(c > 0.4 ? 'happy' : 'open', blinks(u, [[0.3, 0.35]]), 0.15 * Math.abs(r) + c * (0.35 + 0.6 * q)), ...wings(u, { up: 8 * c + 8 * q, r: { L: -16 * r, R: 16 * r }, beat: 1 }), ...hat(2 * c, -5 * r, 0.3 * q) };
    } },
    // fidget: the shell slides down over its eyes; it stands there in the dark, feels about with its wings, and tosses it back
    idle_helmet: { seconds: 3, pose: (t, u, { stance, trunk, face, wings }) => {
      const d = K(u, [[0, 0], [0.1, 1.12], [0.16, 1], [0.66, 1], [0.72, -0.35], [0.8, 0]]); const on = Math.max(0, d); const g = osc(u, 4) * win(u, 0.22, 0.62, 0.05); const toss = win(u, 0.64, 0.82, 0.05); const up = win(u, 0.66, 0.78, 0.04);
      return { ...stance([0.4 * g, 0, -0.2 - 0.5 * on - 0.4 * toss]), ...trunk([2 * on - 4 * toss, 0, 0], [2 * on - 4 * toss, 0, 3 * g], [2 * on - 5 * toss, 0, 7 * g], [2 * on - 9 * toss, 4 * g, 9 * g]), ...face(on > 0.5 ? 'shut' : toss > 0.4 ? 'happy' : 'open', blinks(u, [[0.9, 0.94]]), 0.25 * on + 0.8 * toss), ...wings(u, { up: 10 * on * win(u, 0.2, 0.66, 0.06) + 14 * toss, back: -14 * on, r: { L: 9 * g, R: -9 * g }, beat: 1 }), ...hat(31 * d, 0, 1.6 * up) };
    } },
  },
});
delete rig.clips.idle_preen;   // it cannot reach a wing over the rim of its egg
const clips = Object.fromEntries(Object.entries(rig.clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }]));
export default rigDef({ joints: rig.joints.filter((j) => j.name !== 'tail'), clips });
