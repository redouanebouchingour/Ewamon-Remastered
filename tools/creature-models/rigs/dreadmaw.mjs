// Dreadmaw's rig: Gnashfin grown into a pirate. The model is a sculpt (sculpt/dreadmaw.mjs) with its own skin weights; the pivots come from it, the clips are the
// batch's `critter` (rigs/gnashfin.mjs) made slow and heavy. It claws with a torn flipper and roars while it does; the anchor swings on its chain, the ends of
// the bandana flutter. It keeps the old rig's fidgets: the slow grin, and the anchor hauled round and let go.
import { EYES, J } from '../sculpt/dreadmaw.mjs';
import { SIDES, critter, eyeJoints, eyesOf, sharkAir, trunkJoints } from './gnashfin.mjs';
import { K, TAU, merge, osc, rigDef, win } from './lib/anim.mjs';
import { euler, matR, mm, tr } from './lib/limbs.mjs';

const joints = [
  ...trunkJoints(J), ...eyeJoints(EYES), { name: 'dorsal', parent: 'head', at: J.dorsal }, ...SIDES.map((s) => ({ name: `ear${s}`, parent: 'head', at: J.ear[s] })),
  ...J.tail.map((at, i) => ({ name: `tail${i + 1}`, parent: i ? `tail${i}` : 'body', at })), { name: 'fan', parent: 'tail3', at: J.fan }, { name: 'anchor', parent: 'tail3', at: J.anchor },
  { name: 'ragA', parent: 'chest', at: J.knot }, { name: 'ragB', parent: 'chest', at: J.knot },
];
/** The tail with its anchor: it hangs straight whatever the tail does (most of the turns above it undone), and swings late. */
const air = (u, o = {}) => {
  const { g = 1, c = 1, back = 0, up = 0, swing = 1 } = o; const q = sharkAir(u, { ...o, wag: 3.4 });
  return merge(q, { anchor: { r: [5 * swing * g * osc(u, c, -0.3), 7 * swing * g * osc(u, c, -0.4), 0] }, ragA: { r: [0, -4 * g * osc(u, 2 * c, 0.1) + 0.6 * up, 5 * g * osc(u, 2 * c, 0.3) + 0.8 * back] }, ragB: { r: [1.2 * back + 4 * g * osc(u, 2 * c, 0.6), 0, 0] } });
};
const CHAIN = ['root', 'body', 'tail1', 'tail2', 'tail3'];
const plumb = (pose) => { let M = null; for (const j of CHAIN) { const r = pose[j]?.r; if (r) M = M ? mm(M, matR(r)) : matR(r); } if (M) { const r = pose.anchor?.r ?? [0, 0, 0]; pose.anchor = { ...pose.anchor, r: euler(mm(tr(M), matR(r))) }; } return pose; };

const lids = eyesOf();
const face = (kind, blink = 0, mouth = 0) => ({ ...lids(kind, blink), jaw: { r: [Math.max(-0.6, 23 * mouth), 0, 0] } });
const poses = {
  back: [[0.75, 0.75, 0.35], [0.4, 0.35, 0.85]], strike: [[0.25, -0.95, -0.15], [-0.35, -0.9, -0.25]], low: [[0.75, 0.25, -0.6], [0.65, 0.1, -0.75]], block: [[0.6, -0.75, -0.15], [-0.35, -0.85, 0.35]], wide: [[0.95, 0.05, -0.05], [0.9, -0.2, 0.25]], sky: [[0.85, -0.1, 0.45], [0.55, -0.25, 0.8]],
  drop: [[0.85, -0.2, -0.5], [0.8, -0.35, -0.35]], bow: [[0.6, -0.6, -0.5], [-0.55, -0.75, -0.15]], folded: [[0.55, -0.55, -0.6], [-0.6, -0.75, 0.15]],
};
const C = critter({ J, poses, face, loose: air, h: 1.0, soft: 0.025, quick: 0.15, stride: { x: 1.2, A: 2.9, H: 1.8, t: 0.82, toe: 5.0, heel: 3.0 }, attack: 'punch', faintZ: 2.6, nod: 0.75, z0: 0.2, swing: 0.28 });
const { stance, trunk, arm, arms } = C;

const fidgets = {
  // fidget: the slow grin: flippers folded, the jaw drops by degrees, the head tips to one side, and it snaps shut
  idle_grin: { seconds: 3, pose: (t, u) => {
    const on = K(u, [[0.02, 0], [0.2, 1], [0.84, 1], [0.98, 0]]); const open = K(u, [[0.18, 0], [0.56, 0.75], [0.62, 0.8], [0.66, -0.02]]); const snap = win(u, 0.65, 0.76, 0.03);
    return merge(stance([0.5 * on, -0.5 * on, -0.3 * on - 0.3 * snap]), trunk([2 * on, 0, 4 * on], [3 * on + 2 * snap, 0, 5 * on], [-5 * open + 3 * snap, 9 * on, 11 * on], 0.02 * snap), face('open', 0.35 * on * (1 - snap)), { jaw: { r: [23 * open, 0, 0] } }, arms(on, [[0, 'guard'], [1, 'folded']], [0, 0, 0.03 * osc(u, 3)]), air(u, { g: 1, c: 2 }));
  } },
  // fidget: it hauls the anchor round with its tail, lets it thump down and rolls a shoulder
  idle_anchor: { seconds: 2.8, pose: (t, u) => {
    const pull = K(u, [[0.04, 0], [0.24, 1], [0.38, 1], [0.48, -0.6], [0.7, -0.2], [0.92, 0]]); const thump = win(u, 0.46, 0.66, 0.04); const roll = win(u, 0.62, 0.94, 0.1); const sw = Math.sin(TAU * 4 * (u - 0.46)) * Math.exp(-6 * Math.max(0, u - 0.46)) * (u > 0.46 ? 1 : 0);
    return merge(stance([-0.8 * pull, 0, -0.35 * Math.abs(pull) - 0.35 * thump], [0, 2.4 * pull, 0]), trunk([1.5 * thump, -2 * pull, -7 * pull], [0, 0, -6 * pull], [2 * thump, 3 * pull, 20 * Math.max(0, pull) - 5 * pull], 0.02 * thump), face(thump > 0.5 ? 'shut' : 'open', 0.25 * Math.abs(pull), 0.2 * thump), arm('L', roll, [[0, 'guard'], [1, 'wide']], [0, 0, 0.2 * roll]), arm('R', 0, [[0, 'guard']]),
      air(u, { g: 0.5, c: 2 }), { tail1: { r: [6 * Math.abs(pull), 0, 16 * pull] }, tail2: { r: [4 * Math.abs(pull), 0, 12 * pull] }, tail3: { r: [0, 0, 9 * pull] }, anchor: { r: [16 * sw, -22 * pull + 26 * sw, 0] } });
  } },
};
const clips = C.finish(fidgets);
export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => plumb(c.pose(t, u)) }])) });
