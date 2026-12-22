// Snapling's rig: a lizard with a flytrap for a head. The model is a sculpt (sculpt/snapling.mjs) with its own skin weights; this file has the skeleton (its
// pivots) and the clips. Four short legs planted by IK (`beast`), a head that is all mouth: both bowls hinge at the back, `gape` opens them (1 as sculpted, 0 lip
// on lip), and whatever happens it bites. It has no eyes: the leaves behind its jaws do the talking, and the tail with its thorny pod swings along.
// Its fidgets are the old ones: snapping at a fly, and the pod coming round for a slow spin.
import { J, LEG, PIVOT, TAIL_JOINTS, TRAP } from '../sculpt/snapling.mjs';
import { K, TAU, merge, osc, rigDef, wave, win } from './lib/anim.mjs';
import { beast, legJoints } from './shiveruff.mjs';

const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);
const joints = [
  { name: 'root', at: [0, 0, 0] }, ...legJoints(LEG), { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head },
  { name: 'trap', parent: 'head', at: J.head }, { name: 'jaw', parent: 'head', at: J.head }, ...['L', 'R'].map((s) => ({ name: `leaf${s}`, parent: 'head', at: J.leaf[s] })),
  ...tails.map((n, i) => ({ name: n, parent: i ? tails[i - 1] : 'body', at: J.tail[i] })), { name: 'bud', parent: tails[TAIL_JOINTS - 1], at: J.bud },
];
/** How far the trap is open: 1 as sculpted, 0 shut, over 1 wider. */
const gape = (o) => ({ trap: { r: [TRAP.up * (1 - o), 0, 0] }, jaw: { r: [-TRAP.low * (1 - o), 0, 0] } });
const face = (kind, blink, o = 0.9) => gape(kind === 'shut' ? 0.35 + 0.4 * o : o);
const ears = (up, turn = 0) => ({ leafL: { r: [-9 * up, -7 * up, turn] }, leafR: { r: [-9 * up, 7 * up, turn] } });
const air = (u, { g = 1, back = 0, up = 0, down = 0, cycles = 1 } = {}) => merge(wave(tails, u, { cycles, lag: 0.11, amp: [1.2 * g, 0.6 * g, 3.4 * g], grow: 0.18 }), {
  tail1: { r: [4 * up - 3 * back + 2.5 * down, 0, 0] }, tail2: { r: [4 * up - 2 * back + 1.5 * down, 0, 0] }, tail3: { r: [-3 * back - 5 * down, 0, 0] }, tail4: { r: [-3 * back - 12 * down, 0, 0] }, tail5: { r: [-10 * down, 0, 0] },
  bud: { r: [0, 5 * g * osc(u, cycles, 0.3), 10 * g * osc(u, cycles, 0.1)], s: 1 + 0.03 * osc(u, cycles * 2) }, leafL: { r: [2.5 * g * osc(u, cycles * 2, 0.1) - 8 * back, 2 * g * osc(u, cycles, 0.2), 0] }, leafR: { r: [2.5 * g * osc(u, cycles * 2, 0.3) - 8 * back, -2 * g * osc(u, cycles, 0.35), 0] },
});
const { clips, stand } = beast({ LEG, PIVOT, face, ears, air, A: 2.5, lift: 1.7, pace: 0.5, sink: 2.4, rest: 0.92, bounce: 0.8, look: 13, low: 0.15, toe: 4 });
const jaws = (name, fn) => { const c = clips[name]; clips[name] = { ...c, pose: (t, u) => ({ ...c.pose(t, u), ...gape(fn(u)) }) }; };
// the bite: wide, wider, and shut on it at u = 0.4
jaws('windup', (u) => 0.92 + 0.3 * K(u, [[0, 0], [0.85, 1]]));
jaws('lunge', (u) => K(u, [[0, 1.22], [0.26, 1.3], [0.4, 0.04], [0.66, 0.04], [1, 0.92]]));
jaws('celebrate', (u) => K(u, [[0, 0.92], [0.16, 0.3], [0.32, 1.15], [0.5, 0.35], [0.66, 1.15], [0.84, 0.6], [1, 0.92]]));
jaws('enter', (u) => K(u, [[0, 0.05], [0.4, 0.05], [0.7, 1.15], [1, 0.92]]));
jaws('exit', (u) => K(u, [[0, 0.92], [0.7, 0.06]]));

Object.assign(clips, {
  // fidget: a fly: it tracks it with its whole head, three quick snaps, then chews on what it caught
  idle_snap: { seconds: 2.4, pose: (t, u) => {
    const at = K(u, [[0, 0], [0.14, 16], [0.34, -13], [0.54, 7], [0.8, 0]]); const bite = win(u, 0.17, 0.26, 0.03) + win(u, 0.37, 0.46, 0.03) + win(u, 0.56, 0.68, 0.03); const chew = win(u, 0.66, 0.96, 0.05); const on = win(u, 0.02, 0.7, 0.08);
    return merge(stand([0.05 * at, -0.7 * bite, 0.2 * on], [-1.5 * on + 2.5 * bite, 0, 0.12 * at]), air(u, { up: 0.5 * on, g: 1.2, cycles: 2 }), { chest: { r: [0, 0, 0.25 * at] }, head: { r: [-7 * on + 8 * bite, 0.3 * at, at] } }, gape(0.95 + 0.15 * on - 1.05 * Math.min(1, bite) * on - chew * (0.74 + 0.16 * osc(u, 9))), ears(0.8 * on - 1.4 * bite));
  } },
  // fidget: the pod comes round over its back for a slow spin, its rump wiggling along
  idle_bud: { seconds: 2.8, pose: (t, u) => {
    const on = K(u, [[0, 0], [0.2, 1], [0.76, 1], [0.96, 0]]); const wig = osc(u, 4) * on;
    return merge(stand([0.5 * wig, 0, -0.3 * on], [0, 2 * wig, 2.5 * wig]), air(u, { up: 0.8 * on, g: 1 - 0.5 * on }), { head: { r: [-6 * on, -5 * wig, 12 * on] }, tail3: { r: [0, 0, -8 * on] }, tail4: { r: [0, -7 * on, -8 * on] }, bud: { r: [0, 0, K(u, [[0.12, 0], [0.88, 360]])], s: 1 + 0.12 * on } }, gape(0.92 - 0.35 * on + 0.1 * Math.sin(TAU * 4 * u) * on), ears(0.6 * on, 6 * wig));
  } },
});

export default rigDef({ joints, clips });
