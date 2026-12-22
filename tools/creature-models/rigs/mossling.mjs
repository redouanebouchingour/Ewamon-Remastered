// Mossling's rig: a sleepy little tortoise with a garden on its back. The model is a sculpt (sculpt/mossling.mjs) with its own skin weights; this file has
// the skeleton (its pivots) and the clips. Four thick legs planted by IK (`beast`, in no hurry at all) under a stiff shell; a head on a neck that slides back
// under the hood of the shell whenever it has had enough; a mouth sculpted open that the clips keep shut; leaves behind the cheeks for ears; the seedlings nod
// along behind. Its eyes are half shut at the best of times. Its fidgets are the old ones: a nap inside its shell, and an enormous yawn.
import { EYES, J, JAW, LEG, PIVOT } from '../sculpt/mossling.mjs';
import { eyeJoints, eyes } from './glowtent.mjs';
import { K, merge, osc, rigDef, win } from './lib/anim.mjs';
import { beast, legJoints } from './shiveruff.mjs';

/** What Verdatide's rig shares: joints, face, and the way everything on the shell and the head hangs along. */
export const turtleJoints = (P, L, E, extra = []) => [
  { name: 'root', at: [0, 0, 0] }, ...legJoints(L), { name: 'body', parent: 'root', at: P.body }, { name: 'head', parent: 'body', at: P.head }, { name: 'jaw', parent: 'head', at: P.jaw }, ...eyeJoints(E), { name: 'garden', parent: 'body', at: P.garden }, ...extra,
];
export const faceOfTurtle = (open, squint = 1) => (kind = 'open', blink = 0, o = 0) => ({ ...eyes(kind, Math.min(1, blink * squint)), jaw: { r: [open * (o - 1), 0, 0] } });
/** Head and neck drawn back under the shell by `k`. */
export const hide = (k, by = [0, 5.6, -0.8]) => ({ head: { p: by.map((v) => v * k), r: [4 * k, 0, 0] } });

const joints = turtleJoints(J, LEG, EYES, ['L', 'R'].map((s) => ({ name: `leaf${s}`, parent: 'head', at: J.leaf[s] })));
const face = faceOfTurtle(JAW.open);
const ears = (up, turn = 0) => ({ leafL: { r: [-6 * up, -12 * up, turn] }, leafR: { r: [-6 * up, 12 * up, turn] } });
const air = (u, { g = 1, back = 0, up = 0, down = 0, cycles = 1 } = {}) => ({
  garden: { r: [2.2 * g * osc(u, cycles * 2, 0.1) + 5 * back - 3 * down, 2.6 * g * osc(u, cycles, 0.2), 0], s: 1 + 0.02 * up },
  leafL: { r: [2 * g * osc(u, cycles * 2, 0.2) - 8 * back, -3 * g * osc(u, cycles * 2, 0.35) + 10 * down, 0] }, leafR: { r: [2 * g * osc(u, cycles * 2, 0.3) - 8 * back, 3 * g * osc(u, cycles * 2, 0.45) - 10 * down, 0] },
});
const { clips, stand } = beast({ LEG, PIVOT, face, ears, air, A: 2.4, lift: 1.6, pace: 1.05, sink: 1.9, rest: 0, bounce: 0.2, narrow: 0.3, idle: 5, look: 11, low: 0.15, toe: 4 });
/** Adds a layer to a clip `beast` wrote. */
const over = (name, fn) => { const c = clips[name]; clips[name] = { ...c, pose: (t, u) => merge(c.pose(t, u), fn(u)) }; };
over('recoil', (u) => hide(0.85 * K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]])));
over('hurt', (u) => hide(0.45 * K(u, [[0, 0], [0.18, 1], [0.6, 0.7], [1, 0.3]])));
over('windup', (u) => hide(0.6 * K(u, [[0, 0], [0.85, 1]])));
over('lunge', (u) => { const k = K(u, [[0, 0.6], [0.2, 0.5], [0.38, -0.55], [0.6, -0.5], [1, 0]]); return { head: { p: [0, 5.6 * k, -0.8 * k] } }; });
over('faint', (u) => ({ head: { p: [0, 1.4 * K(u, [[0.2, 0], [0.8, 1]]), 0] } }));
over('enter', (u) => hide(K(u, [[0, 1], [0.35, 1], [0.7, -0.15], [1, 0]])));
over('exit', (u) => hide(K(u, [[0, 0], [0.7, 1]])));

Object.assign(clips, {
  // fidget: enough of this: in goes the head, a doze under the hood, and one eye out again
  idle_nap: { seconds: 4, pose: (t, u) => {
    const k = K(u, [[0, 0], [0.16, 1], [0.66, 1], [0.78, 0.45], [0.88, 0.45], [1, 0]]); const z = win(u, 0.14, 0.7, 0.05); const br = osc(u, 5) * z;
    return merge(stand([0, 0, -1.1 * z - 0.15 * br], [0, 0, 0]), { body: { s: [1 + 0.008 * br, 1, 1 + 0.012 * br] } }, air(u, { g: 0.6, down: z }), hide(k), { head: { r: [0, 0, 9 * win(u, 0.74, 0.96, 0.06)] } }, face(z > 0.5 ? 'shut' : 'open', 0, 0));
  } },
  // fidget: an enormous yawn, head up and eyes shut, and a smack of the lips
  idle_yawn: { seconds: 3, pose: (t, u) => {
    const y = K(u, [[0, 0], [0.26, 1], [0.54, 1], [0.68, 0]]); const sm = Math.max(0, osc(u, 8)) * win(u, 0.7, 0.92, 0.05);
    return merge(stand([0, 0.6 * y, 0.35 * y], [-2 * y, 0, 0]), { body: { s: 1 + 0.012 * y } }, air(u, { g: 0.7, up: y }), { head: { r: [-15 * y + 3 * sm, 5 * y, 0], p: [0, -0.8 * y, 0.4 * y] } }, face(y > 0.4 ? 'shut' : 'open', sm > 0.1 ? 0.4 : 0, 1.15 * y + 0.22 * sm), ears(1.2 * y));
  } },
});

export default rigDef({ joints, clips });
