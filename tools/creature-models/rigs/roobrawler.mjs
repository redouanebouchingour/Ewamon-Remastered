// Roobrawler's rig: the champion. The model is a sculpt (sculpt/roobrawler.mjs) with its own skin weights; this file has the skeleton (its pivots) and the clips. Joeyjab's `boxer`, heavier: the hop is lower and slower and
// lands on bent knees, the guard barely moves, the cross comes from the hips; the bandaged tail swings in four links and is strong enough to stand on.
import { EYES, J, JAW } from '../sculpt/roobrawler.mjs';
import { K, merge, osc, rigDef, win } from './lib/anim.mjs';
import { boxer, poses as light } from './joeyjab.mjs';

const poses = { ...light, back: [[0.95, 0.45, -0.45], [0.55, -0.75, 0.3]], sky: [[0.75, -0.1, 0.7], [0.05, -0.1, 1]], flex: [[0.98, -0.05, 0.15], [-0.35, -0.15, 0.95]], upper: [[0.4, -0.85, -0.3], [-0.15, -0.55, 0.85]], block: [[0.45, -0.85, -0.05], [-0.45, -0.45, 0.8]] };
const C = boxer({ J, EYES, open: JAW.open, poses, h: 1, soft: 0.012, quick: 0.45, stride: { x: 1.6, A: 3, H: 2.2, toe: 7.0, heel: 1.8 }, faintZ: 4.0, nod: 0.6, z0: 0.35, swing: 0.16, wag: 3, hop: { t: 0.66, A: 3.8, H: 3.4, sink: 2.0, lean: 8 } });
const { stance, trunk, arm, arms, face, loose } = C;

const fidgets = {
  // fidget: a combination: jab, cross, a hook off the left, an uppercut from the floor that lifts it onto its toes
  idle_combo: { seconds: 2.6, pose: (t, u) => {
    const on = win(u, 0.03, 0.94, 0.08); const j = win(u, 0.1, 0.22, 0.05); const x = win(u, 0.24, 0.38, 0.06); const h = win(u, 0.4, 0.55, 0.06); const c = win(u, 0.56, 0.68, 0.05); const v = win(u, 0.66, 0.84, 0.06); const tw = -11 * j + 24 * x - 22 * h + 12 * c - 16 * v; const heel = { p: [0, 0, 0], r: [16 * v, 0, 0] };
    return merge(stance([0.5 * osc(u, 2) * on, -0.6 * j - 1.4 * x - 0.8 * h - 0.6 * v, -0.4 * on - 1.4 * c + 1.0 * v], [0, 0, 0], { R: heel }), trunk([2 * on + 5 * c - 4 * v, 0, 0.35 * tw], [2 * on + 5 * c - 6 * v, 0, 0.8 * tw], [-1 * on - 2 * v, 0, -tw]), face('open', 0.35 * on, 0.4 * (x + v)),
      arm('L', u, [[0, 'guard'], [0.1, 'guard'], [0.16, 'jab'], [0.24, 'guard'], [0.38, 'low'], [0.48, 'hook'], [0.6, 'guard'], [1, 'guard']]), arm('R', u, [[0, 'guard'], [0.2, 'back'], [0.31, 'strike'], [0.42, 'guard'], [0.54, 'guard'], [0.62, 'low'], [0.74, 'upper'], [0.84, 'upper'], [0.94, 'guard'], [1, 'guard']]), loose(u, { g: 1, c: 3, back: 6 * x, up: 5 * v }));
  } },
  // fidget: it leans back on its tail, lets the champion have a look at you, and shows the arms that won the belt
  idle_tailrest: { seconds: 3.2, pose: (t, u) => {
    const on = K(u, [[0, 0], [0.18, 1], [0.8, 1], [0.96, 0]]); const pump = Math.max(0, osc(u, 6, 0.1)) * win(u, 0.28, 0.76, 0.06);
    return merge(stance([0, 1.5 * on, -1.0 * on]), trunk([-7 * on, 0, 0], [-4 * on, 0, 5 * on], [7 * on, 6 * on, 8 * on], -0.02 * pump), face(u > 0.5 && u < 0.6 ? 'shut' : 'open', 0.3 * on, 0.2 * on), arms(u, [[0, 'guard'], [0.2, 'flex'], [0.78, 'flex'], [0.96, 'guard']], [0, 0, 0.07 * pump]), loose(u, { g: 0.6, c: 2, up: 7 * on }));
  } },
};
export default rigDef({ joints: C.joints, clips: C.finish(fidgets) });
