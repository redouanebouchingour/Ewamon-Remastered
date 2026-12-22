// Rambull's rig: the ram of a centaur. The model is a sculpt (sculpt/rambull.mjs) with its own skin weights; this file has the skeleton (its pivots) and the
// clips. Below, four hooves planted by IK on Shiveruff's four-legged clips (`beast`), heavy and sure of itself; above, a bodybuilder's trunk on `chest` with two arms that move through
// named poses. So it walks like an ox and fights like a wrestler: it rears its fists over its horns and brings both down. The old rig had it on two legs; the drawings have four.
import { EYES, J, JAW, LEG, PIVOT } from '../sculpt/rambull.mjs';
import { K, merge, osc, rigDef, win } from './lib/anim.mjs';
import { armPoser } from './lib/kit.mjs';
import { flop } from './mufflo.mjs';
import { beast, eyeJoints, faceOf, legJoints } from './shiveruff.mjs';

const SIDES = ['L', 'R'];
const joints = [
  { name: 'root', at: [0, 0, 0] }, ...legJoints(LEG), { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw }, ...eyeJoints(EYES),
  ...SIDES.map((s) => ({ name: `ear${s}`, parent: 'head', at: J.ear[s] })), ...SIDES.flatMap((s) => [{ name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }]), { name: 'tail1', parent: 'body', at: J.tail },
];
const { arm, arms } = armPoser(J, {
  flex: [[0.98, -0.05, 0.12], [-0.42, -0.2, 0.95]], over: [[0.62, -0.3, 0.85], [-0.45, -0.25, 0.9]], smash: [[0.42, -0.9, -0.15], [-0.35, -0.75, -0.6]], pull: [[0.75, 0.45, -0.5], [0.2, -0.95, 0.1]],
  block: [[0.5, -0.8, 0.1], [-0.55, -0.4, 0.75]], flung: [[0.95, 0.15, 0.0], [0.7, -0.2, -0.55]], brace: [[0.7, -0.35, -0.65], [0.15, -0.55, -0.85]], hang: [[0.62, -0.15, -0.8], [0.05, -0.35, -0.95]],
});
const face = faceOf(JAW.open, 0.8);
const air = (u, { g = 1, up = 0, down = 0, cycles = 1 } = {}) => ({ tail1: { r: [3 * g * osc(u, cycles * 2, 0.2) + 8 * up - 6 * down, 0, 8 * g * osc(u, cycles * 2, 0.35)] } });
const { clips, stand } = beast({ LEG, PIVOT, face, ears: flop, air, A: 3.6, lift: 2.0, pace: 0.8, sink: 3.6, rest: 0, bounce: 0.3, narrow: 0.4, look: 12, calm: 0.2, glare: 0.3, toe: 2.6, rear: 13 });

/** What the trunk and the arms do in each clip, laid over the legs. */
const both = (u, keys, sway) => arms(u, keys, sway); const s1 = (u, p = 0) => osc(u, 1, p);
const upper = {
  idle: (u) => ({ ...arm('L', 0, [[0, 'guard']], [0.03 * osc(u, 2, 0.15), 0, 0.03 * osc(u, 2, 0.15)]), ...arm('R', 0, [[0, 'guard']], [-0.03 * osc(u, 2, 0.2), 0, 0.03 * osc(u, 2, 0.2)]), chest: { s: [1 + 0.016 * osc(u, 2), 1 + 0.02 * osc(u, 2), 1] } }),
  walk: (u) => ({ ...arm('L', 0, [[0, 'guard']], [0, 0.34 * s1(u, 0.22), 0]), ...arm('R', 0, [[0, 'guard']], [0, -0.34 * s1(u, 0.22), 0]), chest: { r: [2, 0, -6 * s1(u, 0.2)] } }),
  idle_look: (u) => ({ ...both(u, [[0, 'guard'], [0.2, 'hang'], [0.8, 'hang'], [1, 'guard']]) }),
  windup: (u) => ({ ...both(u, [[0, 'guard'], [0.85, 'over']]), chest: { r: [-13 * win(u, 0, 1.6, 0.8), 0, 0] }, head: { r: [12 * win(u, 0, 1.6, 0.8), 0, 0] } }),
  lunge: (u) => { const h = K(u, [[0.06, 0], [0.38, 1], [0.62, 1], [1, 0]]); return { ...both(u, [[0, 'over'], [0.1, 'over'], [0.38, 'smash'], [0.62, 'smash'], [1, 'guard']]), chest: { r: [K(u, [[0, -13], [0.38, 20], [0.62, 18], [1, 0]]), 0, 0] }, head: { r: [-9 * h, 0, 0] } }; },
  hurt: (u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); return { ...both(k, [[0, 'guard'], [1, 'flung']]), chest: { r: [-7 * k, 0, 0] } }; },
  recoil: (u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return both(k, [[0, 'guard'], [1, 'block']]); },
  faint: (u) => { const d = K(u, [[0.16, 0], [0.76, 1]]); return { ...both(u, [[0, 'guard'], [0.12, 'flung'], [0.74, 'hang']]), chest: { r: [15 * d, 0, 0] }, head: { r: [-5 * d, 0, 0] } }; },
  celebrate: (u) => { const k = K(u, [[0.1, 0], [0.34, 1], [0.7, 1], [1, 0]]); return { ...both(u, [[0, 'guard'], [0.34, 'flex'], [0.66, 'flex'], [1, 'guard']], [0, 0, 0.05 * osc(u, 6) * k]), chest: { r: [8 * k, 0, 0], s: [1 + 0.05 * k, 1 + 0.04 * k, 1] } }; },
  enter: (u) => ({ ...both(u, [[0, 'brace'], [0.3, 'brace'], [0.8, 'guard']]), chest: { r: [12 * (1 - win(u, 0.4, 2, 0.4)), 0, 0] } }),
  exit: (u) => ({ ...both(u, [[0, 'guard'], [0.6, 'block']]), chest: { r: [4 * win(u, 0, 1.4, 0.4), 0, 0] } }),
};
for (const [n, over] of Object.entries(upper)) { const c = clips[n]; clips[n] = { ...c, pose: (t, u) => merge(c.pose(t, u), over(u)) }; }

Object.assign(clips, {
  // fidget: a double biceps: up go the arms, it pumps them twice, tilts its head and gives you the smirk and a slow blink
  idle_flex: { seconds: 2.8, pose: (t, u) => {
    const on = K(u, [[0, 0], [0.18, 1], [0.76, 1], [0.94, 0]]); const pump = Math.max(0, osc(u, 5, 0.1)) * win(u, 0.26, 0.74, 0.05);
    return merge(stand([0, 0.4 * on, -0.5 * on + 0.35 * pump], [-3 * on, 0, 0]), air(u, { up: 0.6 * on, cycles: 2 }), arms(u, [[0, 'guard'], [0.2, 'flex'], [0.74, 'flex'], [0.96, 'guard']], [0, 0, 0.07 * pump]), { chest: { r: [-3 * on, 0, 5 * on], s: [1 + 0.04 * on + 0.025 * pump, 1 + 0.04 * on, 1] }, head: { r: [-2 * on, 9 * on, 12 * on] } }, face(u > 0.5 && u < 0.58 ? 'shut' : 'open', 0.2 * on, 0.35 * on), flop(0.6 * on));
  } },
  // fidget: it lowers its horns, plants its fists and paws the ground, snorting
  idle_paw: { seconds: 2.4, pose: (t, u) => {
    const on = win(u, 0.05, 0.88, 0.12); const v = ((u - 0.16) / 0.28) % 1; const act = u > 0.16 && u < 0.72; const q = act ? v : 0; const snort = osc(u, 8) * on;
    const p = act ? [0, K(q, [[0, 0], [0.35, -2.8], [0.45, -2.8], [0.85, 1.8], [1, 0]]), K(q, [[0, 0], [0.2, 2.6], [0.42, 0.3], [0.85, 0.9], [1, 0]])] : [0, 0, 0];
    return merge(stand([-0.9 * on, 0.6 * on, -0.9 * on], [2 * on, -1.5 * on, 0], { FL: { p, r: [act ? K(q, [[0, 0], [0.2, 28], [0.42, -6], [0.8, 20], [1, 0]]) : 0, 0, 0] } }), air(u, { cycles: 2, g: 1.4 }), arms(u, [[0, 'guard'], [0.18, 'pull'], [0.8, 'pull'], [1, 'guard']]), { chest: { r: [13 * on + 0.8 * snort, 0, 0] }, head: { r: [6 * on + 1.2 * snort, 0, 5 * on] } }, face('open', 0.4 * on, 0.25 * Math.max(0, snort)), flop(-0.8 * on));
  } },
});

export default rigDef({ joints, clips });
