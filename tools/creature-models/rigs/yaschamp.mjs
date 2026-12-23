// Yaschamp's rig: the jackal boxer, hands on his hips until somebody rings a bell. The model is a sculpt (sculpt/yaschamp.mjs) with its own skin weights; the
// pivots come from it, the battle clips are `critter` (rigs/gnashfin.mjs) with a boxer's arms: feet planted, a right straight from the floor up. The jaw is
// sculpted open and held shut here. Ears, headband and tails follow a beat behind. Fidgets: `idle_flex` and `idle_bounce`, the old ones.
//
// boxer() is the rig of the line: Yasprime gives it a cape and a title belt to show off.
import { EYES, J, JAW } from '../sculpt/yaschamp.mjs';
import { SIDES, critter, eyeJoints, eyesOf, trunkJoints } from './gnashfin.mjs';
import { K, merge, osc, rigDef, win } from './lib/anim.mjs';

const POSES = {
  box: [[0.75, -0.5, -0.65], [-0.12, -0.6, 1]], back: [[0.85, 0.55, -0.35], [0.3, -0.75, 0.7]], strike: [[0.35, -1, 0.02], [-0.2, -1, 0.04]], jab: [[0.4, -1, 0], [-0.12, -1, 0.06]], low: [[0.8, -0.35, -0.6], [0.1, -0.85, 0.65]], block: [[0.65, -0.8, -0.3], [-0.4, -0.55, 1]],
  belt: [[0.8, -0.5, -0.75], [-0.75, -0.8, -0.35]], wide: [[1, -0.1, -0.2], [0.5, -0.85, -0.1]], sky: [[0.9, -0.1, 0.5], [0.15, -0.15, 1]], drop: [[0.85, -0.4, -0.55], [0.45, -0.85, -0.15]], bow: [[0.75, -0.65, -0.4], [-0.95, -0.55, 0.25]], flex: [[1, 0.05, 0.12], [-0.35, -0.25, 1]], point: [[0.75, -0.75, 0.15], [0.45, -1, 0.1]],
};
/**
 * The boxer: `parts` more joints, `air(u, o)` what hangs from them, `fidgets(B)` more clips. Returns { joints, clips }.
 */
export function boxer({ parts = [], air = () => ({}), fidgets = () => ({}), extra = () => null }) {
  const joints = [
    ...trunkJoints(J), ...eyeJoints(EYES), ...SIDES.flatMap((s) => [{ name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }, { name: `ear${s}`, parent: 'head', at: J.ear[s] }]),
    { name: 'band1', parent: 'head', at: J.band[0] }, { name: 'band2', parent: 'band1', at: J.band[1] }, ...parts,
  ];
  const loose = (u, { g = 1, c = 1, back = 0, up = 0 } = {}) => merge({
    band1: { r: [0.5 * back + 3 * g * osc(u, 2 * c, 0.1), -3.5 * g * osc(u, c, 0.05) - 0.5 * up, 5 * g * osc(u, c) + 0.6 * back] }, band2: { r: [0.4 * back + 5 * g * osc(u, 2 * c, -0.06), -7 * g * osc(u, c, -0.12) - 0.6 * up, 10 * g * osc(u, c, -0.16) + 0.8 * back] },
    earL: { r: [-0.6 * back + 0.7 * g * osc(u, 2 * c, 0.2), 0.5 * up, 0] }, earR: { r: [-0.6 * back + 0.7 * g * osc(u, 2 * c, 0.3), -0.5 * up, 0] },
  }, air(u, { g, c, back, up }));
  const lids = eyesOf(); const face = (kind, blink = 0, mouth = 0) => ({ ...lids(kind, blink), jaw: { r: [JAW.open * (Math.min(1.1, Math.max(0, 1.1 * mouth - 0.06)) - 1), 0, 0] } });
  const C = critter({ J, poses: POSES, face, loose, h: 1, soft: 0.012, quick: 0.55, stride: { x: 1.8, A: 3.2, H: 2.4, t: 0.7, toe: 6.4, heel: 3.2, y0: 0 }, attack: 'punch', lead: 'box', faintZ: 3.6, nod: 0.45, z0: 0.25, swing: 0.2 });
  const { stance, trunk, gait, arm, arms } = C; const fists = (l = 0, r = l) => ({ handL: { r: [l, 0, 0] }, handR: { r: [r, 0, 0] } });
  const B = { ...C, face, loose, fists };
  const more = {
    // on the move he boxes: gloves up, shoulders rolling, light for his weight
    walk: { seconds: 0.7, pose: (t, u) => {
      const s = osc(u, 1, 0.22); const c = osc(u, 1, 0.02);
      return merge(stance([0.8 * c, -0.2, -0.7 + 0.45 * osc(u, 2, -0.05)], [3, 1.8 * c, 4 * s], gait(u)), trunk([2, -1.2 * c, -3 * s], [3, 0, -6 * s], [-3 + 1.5 * osc(u, 2, 0.1), 1 * c, 6 * s], 0.008 * osc(u, 2, 0.18)), face('open', 0.05, 0.05), arm('L', 0, [[0, 'box']], [0, -0.22 * s, 0.09 * osc(u, 2, 0.2)]), arm('R', 0, [[0, 'box']], [0, 0.22 * s, 0.09 * osc(u, 2, 0.2)]), loose(u, { g: 1.5, c: 1, back: 9 }));
    } },
    // fidget: a double biceps, chin up, one pump after the other, and a very satisfied squint
    idle_flex: { seconds: 2.8, pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.76, 1], [0.94, 0]]); const pump = osc(u, 5) * win(u, 0.22, 0.7, 0.06);
      return merge(stance([0, 0.3 * on, -0.6 * on + 0.15 * pump]), trunk([-4 * on, 0, 0], [-5 * on, 0, 5 * osc(u, 1, -0.1) * on], [-10 * on, 5 * on, 12 * osc(u, 1, -0.05) * on], 0.012 * pump), face(on > 0.7 && u > 0.34 && u < 0.66 ? 'happy' : 'open', 0.3 * on, 0.32 * win(u, 0.34, 0.68, 0.07)), arms(u, [[0, 'guard'], [0.18, 'flex'], [0.76, 'flex'], [0.96, 'guard']], [0, 0, 0.05 * pump]), fists(-12 * on - 6 * pump), loose(u, { g: 1.1, c: 1, up: 5 * on }));
    } },
    // fidget: he keeps his feet warm: three bounces, one-two at the air, hands back on his hips
    idle_bounce: { seconds: 2.4, pose: (t, u) => {
      const on = win(u, 0.04, 0.95, 0.1); const b = Math.max(0, osc(u, 5, -0.05)) * on; const j = (a) => K(u, [[a, 0], [a + 0.05, 1], [a + 0.08, 1], [a + 0.16, 0]]); const l = j(0.46); const r = j(0.6); const sh = osc(u, 2.5) * on; const lift = { p: [0, 0, 0.9 * b], r: [9 * b, 0, 0] };
      return merge(stance([0.6 * sh, -0.8 * (l + r), -0.9 * on + 1.4 * b], [2 * on, 0, 0], b > 0.02 ? { L: lift, R: lift } : {}), trunk([2 * on, 0, -6 * l + 8 * r + 2 * sh], [3 * on, 0, -14 * l + 18 * r + 3 * sh], [-4 * on, 0, 17 * l - 22 * r - 4 * sh], 0.01 * b), face('open', 0.2 * on, 0.4 * (l + r)),
        arm('L', u, [[0, 'guard'], [0.12, 'box'], [0.44, 'box'], [0.51, 'jab'], [0.54, 'jab'], [0.62, 'box'], [0.8, 'box'], [0.97, 'guard']]), arm('R', u, [[0, 'guard'], [0.12, 'box'], [0.58, 'box'], [0.65, 'strike'], [0.68, 'strike'], [0.77, 'box'], [0.8, 'box'], [0.97, 'guard']]), loose(u, { g: 1.7, c: 5, back: 4 * on }));
    } },
    // battle: won: both gloves up where everybody can see them, on his toes
    celebrate: { seconds: 0.6, pose: (t, u) => {
      const g = win(u, 0, 0.22, 0.09) + win(u, 0.84, 1, 0.08); const k = K(u, [[0.1, 0], [0.3, 1], [0.66, 1], [1, 0]]); const hop = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.18) / 0.6)))) * 1.8; const lift = { p: [0, 0, hop], r: [10 * Math.min(1, hop), 0, 0] };
      return merge(stance([0, 0, -1.0 * g + hop], [0, 2 * osc(u, 2) * k, 0], hop > 0.02 ? { L: lift, R: lift } : {}), trunk([3 * g - 4 * k, 0, 0], [3 * g - 6 * k, 0, 0], [3 * g - 4 * k, 5 * osc(u, 2) * k, 0]), face(k > 0.35 ? 'happy' : 'open', 0.3 * g, 0.9 * k), arms(u, [[0, 'guard'], [0.12, 'low'], [0.32, 'sky'], [0.6, 'sky'], [0.82, 'low'], [1, 'guard']], [0, 0, 0.08 * osc(u, 4) * k]), loose(u, { g: 1.8, c: 3, up: 8 * k }));
    } },
    ...fidgets(B),
  };
  const clips = C.finish(more); for (const [n, c] of Object.entries(clips)) { const pose = c.pose; clips[n] = { ...c, pose: (t, u) => { const x = extra(n, u); const q = pose(t, u); return x ? merge(q, x) : q; } }; }
  return { joints, clips };
}

export default rigDef(boxer({}));
