// Auroracle's rig: the nine-plumed ice fox. The model is a sculpt (sculpt/auroracle.mjs) with its own skin weights; this file has the skeleton (its pivots) and the
// clips. It walks on Shiveruff's four-legged clips (`beast`) and carries Blizzhowl's wheel, but it is the calm one: long, slow steps, half-shut eyes, a mouth that only opens in battle.
// Splinters of ice drift round it in two swarms, hung off the root: they rise when it reads the sky and drop when it falls.
import { EYES, J, JAW, LEG, PIVOT, TAILS } from '../sculpt/auroracle.mjs';
import { K, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { foxAir, foxEars, foxJoints, wheel } from './blizzhowl.mjs';
import { beast, faceOf } from './shiveruff.mjs';

const joints = [...foxJoints({ J, LEG, EYES, TAILS }, false), { name: 'ice1', parent: 'root', at: J.ice1 }, { name: 'ice2', parent: 'root', at: J.ice2 }];
const face = faceOf(JAW.open, 0.7, false); const hair = foxAir(wheel(TAILS), 0.9);
/** The splinters bob and rock round the fox, never all the way: `lift` raises them, `spin` turns the swarms against each other. */
const drift = (u, { lift = 0, spin = 0, cycles = 1, wide = 0 } = {}) => ({ ice1: { p: [0, 0, 0.8 * osc(u, cycles) + lift], r: [0, 0, 5 * osc(u, cycles, 0.2) + spin], s: 1 + wide }, ice2: { p: [0, 0, 0.8 * osc(u, cycles, 0.45) + 0.8 * lift], r: [0, 0, 5 * osc(u, cycles, 0.7) - spin], s: 1 + wide } });
const air = (u, o = {}) => merge(hair(u, o), drift(u, { lift: 1.6 * (o.up ?? 0) - 1.2 * (o.down ?? 0), wide: 0.05 * (o.up ?? 0), spin: 8 * (o.back ?? 0) }));
const { clips, stand } = beast({ LEG, PIVOT, face, ears: foxEars, air, A: 4.0, lift: 2.4, pace: 0.8, sink: 4.4, rest: 0, bounce: 0.15, look: 13, calm: 0.3, glare: 0.25, toe: 4 });

Object.assign(clips, {
  // fidget: it closes its eyes and lifts its head; the wheel opens, the splinters rise and wheel about it, one swarm against the other
  idle_aurora: { seconds: 4, pose: (t, u) => {
    const k = K(u, [[0, 0], [0.2, 1], [0.78, 1], [0.96, 0]]); const spin = 34 * Math.sin(Math.PI * 2 * smooth((u - 0.08) / 0.84));
    return merge(stand([0, 0.6 * k, -0.3 * k + 0.15 * osc(u, 2)], [-3 * k, 0, 0]), hair(u, { up: 1.5 * k, g: 1 + 0.5 * k, cycles: 2 }), drift(u, { lift: 2.6 * k, spin, cycles: 2, wide: 0.05 * k }), { chest: { r: [-3 * k, 0, 0], s: [1 + 0.02 * k, 1, 1 + 0.02 * k] }, head: { r: [-7 * k, 0, 4 * osc(u, 1) * k] } }, face(k > 0.35 ? 'shut' : 'open', 0.12), foxEars(0.7 * k));
  } },
  // fidget: the oracle's stare: the head comes round slowly and tilts, one paw lifted, the plumes rippling after
  idle_omen: { seconds: 3.2, pose: (t, u) => {
    const k = K(u, [[0, 0], [0.22, 1], [0.74, 1], [0.94, 0]]);
    return merge(stand([-0.7 * k, 0.4 * k, -0.4 * k], [0, 0, 2 * k], { FL: { p: [0, -1.2 * k, 3.4 * k], r: [26 * k, 0, 0] } }), air(u, { g: 1 + 0.9 * k, cycles: 2, up: 0.4 * k }), { chest: { r: [0, 0, 4 * k] }, head: { r: [2 * k, 12 * k, 12 * k] } }, face('open', 0.12 + 0.3 * win(u, 0.36, 0.66, 0.08)), foxEars(0.5 * k));
  } },
});

export default rigDef({ joints, clips });
