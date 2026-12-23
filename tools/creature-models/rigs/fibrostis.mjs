// Fibrostis's rig: a small haystack that has learned to walk. The model is a sculpt (sculpt/fibrostis.mjs) with its own skin weights; the pivots come from it, the
// clips are `critter` (rigs/gnashfin.mjs): soft, unhurried, arms swinging loose. The hair of its head hangs from a crest and two tufts and follows a beat
// behind; dust puffs out of it when it is hit, falls or shakes itself. Fidgets: `idle_shake` (a wet dog, and the dust that comes out of it) and `idle_peek`
// (down into its own fur, a look round, and up again), both from before.
import { EYES, J } from '../sculpt/fibrostis.mjs';
import { SIDES, critter, eyeJoints, eyesOf, trunkJoints } from './gnashfin.mjs';
import { HIDE, K, merge, osc, rigDef, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';

const joints = [
  ...trunkJoints(J).map((j) => (j.name === 'jaw' ? { ...j, scale: HIDE } : j)), ...eyeJoints(EYES), ...SIDES.flatMap((s) => [{ name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }, { name: `tuft${s}`, parent: 'head', at: J.tuft[s] }]), { name: 'crest', parent: 'head', at: J.crest },
  ...['L', 'R', 'T'].map((k) => ({ name: `wisp${k}`, parent: 'root', at: J.wisp[k], scale: HIDE })),
];
/** The puffs of dust, `fly` 0 to 1.9: out, up, and gone. */
export const puffs = (fly) => Object.fromEntries([['L', 2.4, 1.4, 0], ['R', -2.4, 1.6, 0.4], ['T', 2.2, 1.6, 0.7]].map(([k, x, z, p]) => [`wisp${k}`, { p: [x * fly, 0, z * fly], r: [0, x * 4 * fly, 0], s: fly > 0.04 && fly < 1.86 ? Math.sin((Math.PI * fly) / 1.9) * (0.85 + 0.2 * p) : HIDE }]));
/** Hair and hands: `g` how lively, `back` blown behind, `up` standing on end. */
const air = (u, { g = 1, c = 1, back = 0, up = 0 } = {}) => {
  return { crest: { r: [-0.7 * back - 0.5 * up + 1.6 * g * osc(u, 2 * c, 0.1), 2.2 * g * osc(u, c, 0.05), 0] }, tuftL: { r: [-0.4 * back, -0.6 * up - 2.2 * g * osc(u, 2 * c, 0.15), 0.4 * back] }, tuftR: { r: [-0.4 * back, 0.6 * up + 2.2 * g * osc(u, 2 * c, 0.25), -0.4 * back] }, handL: { r: [5 * g * osc(u, c, 0.1), 0, 0] }, handR: { r: [5 * g * osc(u, c, 0.45), 0, 0] } };
};
const lids = eyesOf(); const face = (kind, blink = 0, mouth = 0) => ({ ...lids(kind, blink), jaw: { s: mouth > 0.22 ? [0.6 + 0.4 * Math.min(1, mouth), 1, Math.min(1.1, mouth)] : HIDE } });
const poses = {
  back: [[0.75, 0.75, -0.35], [0.5, 0.2, 0.2]], strike: [[0.35, -1, -0.1], [-0.15, -1, 0.05]], low: [[0.75, 0.3, -0.75], [0.55, -0.2, -0.75]], block: [[0.65, -0.7, -0.5], [-0.55, -0.7, 0.1]], wide: [[1, -0.05, -0.1], [0.85, -0.3, 0.1]], sky: [[0.85, -0.1, 0.6], [0.45, -0.15, 0.9]],
  drop: [[0.9, -0.25, -0.35], [0.85, -0.45, -0.1]], bow: [[0.5, -0.65, -0.6], [-0.5, -0.75, -0.25]], hug: [[0.7, -0.7, -0.5], [-0.8, -0.6, 0.15]],
};
const C = critter({ J, poses, face, loose: air, h: 0.8, soft: 0.05, quick: 0.55, extra: (n, u) => { const k = { hurt: u * 1.9, faint: u > 0.52 ? (u - 0.52) * 4 : 0, enter: u > 0.3 ? (u - 0.3) * 2.7 : 0 }[n] ?? 0; return k > 0.04 && k < 1.86 ? puffs(k) : null; }, stride: { x: 0.5, A: 2.2, H: 1.6, t: 0.7, toe: 4.4, heel: 2.4 }, attack: 'punch', faintZ: 3.4, nod: 0.6, z0: 0.15, swing: 0.4 });
const { stance, trunk, arms } = C;

const fidgets = {
  // fidget: it shakes itself from the head down, arms flung out, and the dust goes everywhere
  idle_shake: { seconds: 2, pose: (t, u) => {
    const on = win(u, 0.1, 0.72, 0.08); const a = osc(u, 9) * on; const b = osc(u, 9, -0.12) * on; const c = osc(u, 9, -0.22) * on; const puff = K(u, [[0.22, 0], [0.66, 1.9]]); const sigh = win(u, 0.76, 0.96, 0.07);
    return merge(stance([0.3 * c, 0, -0.5 * on], [0, 1.5 * c, 2 * c]), trunk([2 * on, 0, 5 * c], [2 * on, 2 * b, 7 * b], [-3 * on, 5 * a, 15 * a], 0.02 * sigh), face(on > 0.4 ? 'wince' : sigh > 0.5 ? 'happy' : 'open', 0, 0), arms(on, [[0, 'guard'], [1, 'wide']], [0, 0.12 * b, -0.25]), air(u, { g: 1, c: 1, up: 14 * on }), puffs(puff), { crest: { r: [0, 9 * b, 0] }, tuftL: { r: [0, 0, 9 * b] }, tuftR: { r: [0, 0, 9 * b] } });
  } },
  // fidget: too many people. It sinks into its own fur, looks left, looks right, and comes up again
  idle_peek: { seconds: 3, pose: (t, u) => {
    const d = K(u, [[0, 0], [0.14, 1], [0.7, 1], [0.82, -0.12], [0.94, 0]]); const h = Math.max(0, d); const look = K(u, [[0.2, 0], [0.28, 17], [0.42, 17], [0.52, -15], [0.64, -15], [0.72, 0]]);
    return merge(stance([0, 0, -1.6 * d]), trunk([3 * h, 0, 0.1 * look], [4 * h, 0, 0.15 * look], [-6 * h, 0, look], 0.07 * d), { head: { p: [0, 0, -1.5 * d] } }, face('open', Math.max(blinks(u, [[0.46, 0.5], [0.86, 0.9]]), 0), 0), arms(h, [[0, 'guard'], [1, 'hug']]), air(u, { g: 0.6, c: 1, up: -4 * d }));
  } },
};
export default rigDef({ joints, clips: C.finish(fidgets) });
