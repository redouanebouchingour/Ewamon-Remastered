// Ripshell's rig: the wandering turtle brawler. The model is a sculpt (sculpt/ripshell.mjs) with its own skin weights; the pivots come from it, the clips are the
// batch's `critter` (rigs/gnashfin.mjs) in a wide, weighty crouch: a straight right behind which the whole shell turns. The shell sits a little loose on the
// back, the pack a little looser on the shell, the strap flies after both, the ears turn. The old rig's fidgets stay: the head drawn in under the shell, and the
// pack hitched up with a shrug.
import { EYES, J } from '../sculpt/ripshell.mjs';
import { SIDES, critter, eyeJoints, eyesOf, trunkJoints } from './gnashfin.mjs';
import { K, merge, osc, rigDef, win } from './lib/anim.mjs';

const joints = [
  ...trunkJoints(J), ...eyeJoints(EYES), ...SIDES.flatMap((s) => [{ name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }, { name: `ear${s}`, parent: 'head', at: J.ear[s] }]),
  { name: 'shell', parent: 'chest', at: J.shell }, { name: 'pack', parent: 'shell', at: J.pack }, { name: 'strap1', parent: 'pack', at: J.strap }, { name: 'strap2', parent: 'strap1', at: [J.strap[0] + 4.4, J.strap[1] + 0.8, J.strap[2] - 0.8] },
];
const air = (u, { g = 1, c = 1, back = 0, up = 0 } = {}) => ({
  shell: { r: [0.6 * g * osc(u, 2 * c, 0.3) - 0.12 * back, 0.7 * g * osc(u, c, -0.1), 0] }, pack: { r: [1.1 * g * osc(u, 2 * c, 0.15) - 0.2 * back, 1.4 * g * osc(u, c, -0.2), 0], p: [0, 0, 0.12 * g * osc(u, 2 * c, 0.1)] },
  strap1: { r: [0, -6 * g * osc(u, 2 * c, 0.1) - 0.6 * up, 7 * g * osc(u, 2 * c, 0.35) + 0.9 * back] }, strap2: { r: [0, -9 * g * osc(u, 2 * c, -0.05) - 0.6 * up, 10 * g * osc(u, 2 * c, 0.2) + 0.9 * back] },
  earL: { r: [-0.5 * back, 0, 5 * g * osc(u, c, 0.2)] }, earR: { r: [-0.5 * back, 0, -4 * g * osc(u, c, 0.6)] },
});
const lids = eyesOf();
const face = (kind, blink = 0, mouth = 0) => ({ ...lids(kind, blink), jaw: { r: [Math.max(0, 24 * mouth - 1), 0, 0] } });
const poses = {
  back: [[0.85, 0.65, -0.1], [0.35, -0.75, 0.7]], strike: [[0.35, -1, 0.05], [-0.2, -1, 0.05]], low: [[0.75, -0.2, -0.65], [0.45, -0.85, 0.05]], block: [[0.6, -0.85, -0.05], [-0.45, -0.5, 0.95]], wide: [[1, 0, 0.0], [0.7, -0.55, 0.5]], sky: [[0.85, -0.2, 0.5], [0.25, -0.25, 1]],
  drop: [[0.8, -0.4, -0.4], [0.35, -0.9, -0.05]], bow: [[0.65, -0.65, -0.4], [-0.9, -0.65, 0.3]], flex: [[1, -0.05, 0.1], [-0.05, -0.2, 1]], thumbs: [[0.85, -0.1, -0.5], [-0.25, -0.4, 0.95]],
};
const C = critter({ J, poses, face, loose: air, h: 1.15, soft: 0.012, quick: 0.12, stride: { x: 3.0, A: 3.9, H: 2.4, t: 0.82, toe: 6.4, heel: 2.6 }, attack: 'punch', faintZ: 4.2, nod: 0.8, z0: 0.4, swing: 0.2 });
const { stance, trunk, arm, arms } = C;

const fidgets = {
  // fidget: the turtle's trick: the head goes in under the shell, the shell comes down over it; one look left, one look right, and it is out again
  idle_tuck: { seconds: 3, pose: (t, u) => {
    const k = K(u, [[0.03, 0], [0.16, 1], [0.44, 1], [0.54, 0.35], [0.76, 0.3], [0.9, 0]]); const peek = K(u, [[0.5, 0], [0.57, 1], [0.64, 1], [0.7, -1], [0.78, -1], [0.88, 0]]);
    return merge(stance([0, 0.5 * k, -1.7 * k]), trunk([6 * k, 0, 0], [7 * k, 0, 0], [-6 * k, 0, 22 * peek]), { head: { p: [0, 3.4 * k, -3.0 * k] }, shell: { p: [0, -2.4 * k, 1.0 * k], r: [9 * k, 0, 0] } }, face(k > 0.7 ? 'shut' : 'open', 0.2 * k), arms(k, [[0, 'guard'], [1, 'block']]), air(u, { g: 0.7, c: 2 }));
  } },
  // fidget: a shrug that hitches the pack up; it hops, settles, and the strap slaps after it
  idle_hitch: { seconds: 2.4, pose: (t, u) => {
    const g = win(u, 0.06, 0.26, 0.08); const hop = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.26) / 0.24)))); const land = win(u, 0.49, 0.66, 0.05); const on = win(u, 0.04, 0.92, 0.12);
    return merge(stance([0, 0, -0.9 * g + 0.5 * hop - 0.5 * land]), trunk([3 * g - 2 * hop, 0, -5 * on], [4 * g - 5 * hop + 3 * land, 0, -4 * on], [2 * g + 3 * land, 0, 17 * on]), { shell: { p: [0, 0, 1.0 * hop - 0.25 * land], r: [-3 * hop + 2 * land, 0, 0] }, pack: { p: [0, 0.3 * hop, 2.1 * hop - 0.3 * land], r: [-6 * hop + 3 * land, 3 * hop, 0] } }, face(land > 0.5 ? 'shut' : 'open', 0.2 * on), arm('L', on, [[0, 'guard'], [1, 'thumbs']]), arm('R', on, [[0, 'guard'], [1, 'thumbs']]), air(u, { g: 1 + hop, c: 2, up: 26 * hop }));
  } },
};
export default rigDef({ joints, clips: C.finish(fidgets) });
