// Verdatide's rig: an old sea turtle with a meadow on its back. The model is a sculpt (sculpt/verdatide.mjs) with its own skin weights; this file has the
// skeleton (its pivots) and the clips. It shares Mossling's joints and face, slower still: four flippers planted by IK that row it along, a wrinkled head that draws back
// under the hood, a beard of weed in two links that swings after everything, grass and flowers that bow with the wind. Its fidgets are the old ones: it
// ponders, nodding, and strokes its beard with a flipper; and a sigh that lifts the whole meadow.
import { EYES, J, JAW, LEG, PIVOT } from '../sculpt/verdatide.mjs';
import { faceOfTurtle, hide, turtleJoints } from './mossling.mjs';
import { K, merge, osc, rigDef, win } from './lib/anim.mjs';
import { beast } from './shiveruff.mjs';

const joints = turtleJoints(J, LEG, EYES, [{ name: 'beard1', parent: 'jaw', at: J.beard[0] }, { name: 'beard2', parent: 'beard1', at: J.beard[1] }]);
const face = faceOfTurtle(JAW.open);
/** `sw` swings the beard to its left, `back` streams it behind. */
const beard = (u, { g = 1, back = 0, sw = 0, c = 1 } = {}) => ({ beard1: { r: [back + 2.5 * g * osc(u, 2 * c, 0.1), sw + 2.5 * g * osc(u, c, 0.1), 0] }, beard2: { r: [1.2 * back + 4 * g * osc(u, 2 * c, -0.05), 1.2 * sw + 4 * g * osc(u, c, -0.06), 0] } });
const air = (u, { g = 1, back = 0, up = 0, down = 0, cycles = 1 } = {}) => ({ garden: { r: [2.4 * g * osc(u, cycles * 2, 0.1) + 4 * back - 3 * down, 3 * g * osc(u, cycles, 0.2), 0], s: 1 + 0.02 * up }, ...beard(u, { g, back: 9 * back + 5 * down, c: cycles }) });
const { clips, stand } = beast({ LEG, PIVOT, face, ears: () => ({}), air, A: 2.7, lift: 1.7, pace: 1.5, sink: 2.4, rest: 0, bounce: 0.12, narrow: 0.2, idle: 6, look: 12, low: 0.15, toe: 1.6 });
/** Adds a layer to a clip `beast` wrote. */
const over = (name, fn) => { const c = clips[name]; clips[name] = { ...c, pose: (t, u) => merge(c.pose(t, u), fn(u)) }; };
/** A bowed head lets the beard hang: it undoes the nod. */
const plumb = (a) => ({ beard1: { r: [-a, 0, 0] } });
const by = [0, 4.6, 0.2];
/** The head drawn in by `k`, the beard gathered up a little so it does not sweep the ground. */
const draw = (k) => merge(hide(k, by), { beard1: { s: [1, 1, 1 - 0.24 * Math.max(0, k)] } });
over('recoil', (u) => draw(0.9 * K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]])));
over('hurt', (u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.7], [1, 0.3]]); return merge(draw(0.35 * k), beard(u, { back: -14 * k, g: 2, c: 2 })); });
over('windup', (u) => draw(0.8 * K(u, [[0, 0], [0.85, 1]])));
over('lunge', (u) => { const k = K(u, [[0, 0.8], [0.2, 0.7], [0.38, -0.7], [0.6, -0.6], [1, 0]]); const h = win(u, 0.25, 0.9, 0.12); return merge({ head: { p: by.map((v) => v * k) }, beard1: { s: [1, 1, 1 - 0.24 * Math.max(0, k)] } }, beard(u, { back: 8 * h, g: 0.5 })); });
over('faint', (u) => { const d = K(u, [[0.2, 0], [0.8, 1]]); return merge(plumb(14 * d), { beard1: { s: [1, 1, 1 - 0.3 * d] } }); });
over('enter', (u) => draw(K(u, [[0, 1], [0.35, 1], [0.7, -0.15], [1, 0]])));
over('exit', (u) => draw(K(u, [[0, 0], [0.7, 1]])));

Object.assign(clips, {
  // fidget: two slow, sage nods, then it strokes its beard with a flipper
  idle_ponder: { seconds: 4.6, pose: (t, u) => {
    const nod = win(u, 0.06, 0.2, 0.06) + win(u, 0.24, 0.38, 0.06); const s = win(u, 0.46, 0.92, 0.09); const m = osc(u, 5) * s;
    return merge(stand([-1.0 * s, 0.3 * s, 0.2 * s], [0, -1.6 * s, 0], { FL: { p: [-9.4 * s + 0.4 * m, -7.4 * s, 4.6 * s + 1.0 * m], r: [0, 26 * s, -58 * s] } }), air(u, { g: 1 - 0.4 * s }), { head: { r: [7 * nod - 5 * s, 0, 9 * s] } }, beard(u, { sw: 5 * m, g: 0 }), face(nod > 0.6 || s > 0.7 ? 'shut' : 'open', 0.3 * s, 0));
  } },
  // fidget: a sigh that lifts the shell and sets the whole meadow swaying
  idle_sigh: { seconds: 3.4, pose: (t, u) => {
    const i = K(u, [[0, 0], [0.36, 1], [0.48, 1], [0.66, -0.4], [1, 0]]); const out = win(u, 0.48, 0.86, 0.08);
    return merge(stand([0, 0, 0.7 * i], [-1.2 * i, 0, 0]), { body: { s: [1 + 0.012 * i, 1 + 0.01 * i, 1 + 0.02 * i] } }, air(u, { g: 1 + 1.6 * out, cycles: 2 }), { head: { r: [-6 * i, 0, 0] } }, beard(u, { back: -10 * out, g: 0 }), face(u > 0.3 && u < 0.8 ? 'shut' : 'open', 0, 0.5 * out));
  } },
});

export default rigDef({ joints, clips });
