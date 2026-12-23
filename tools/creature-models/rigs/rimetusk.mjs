// Rimetusk's rig: the glacier that walks. The model is a sculpt (sculpt/rimetusk.mjs) with its own skin weights; this file has the skeleton (its pivots) and the clips. The mammoths' skeleton (`tusker`) on
// Shiveruff's four-legged clips (`beast`), at the pace of something that has never had to hurry: a slow heave of the whole hump, a trunk of five joints that hangs and sways between the tusks, ears that fan.
import { EYES, J, LEG, PIVOT, TRUNK } from '../sculpt/rimetusk.mjs';
import { K, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { beast } from './shiveruff.mjs';
import { tusker } from './tuskling.mjs';

const { joints, face, ears, air, curl } = tusker({ LEG, J, EYES, TRUNK, open: 15, squint: 0.8, ear: 0.8, hangs: true, lift: [-34, -26, -20, -14, -10] });
const { clips, stand } = beast({ LEG, PIVOT, face, ears, air, A: 3.6, lift: 2.0, pace: 1.0, sink: 2.8, rest: 0, bounce: 0.05, narrow: 0.4, look: 9, toe: 3.2, low: 0.12, rear: 9, glare: 0.1 });

Object.assign(clips, {
  // fidget: it rears up a little, throws its trunk high and trumpets, ears wide, the note shaking the whole beast
  idle_trumpet: { seconds: 2.8, pose: (t, u) => {
    const d = win(u, 0.04, 0.3, 0.1); const k = K(u, [[0.24, 0], [0.4, 1], [0.7, 1], [0.92, 0]]); const q = osc(u, 18) * win(u, 0.4, 0.7, 0.05);
    return merge(stand([0, 0.9 * d - 0.3 * k, -0.9 * d + 0.2 * k], [2 * d - 3.5 * k, 0, 0]), air(u, { g: 0.6, up: 0.15 * k }), curl(1.0 * k - 0.4 * d, 0, 0.5 * q), { chest: { r: [-2 * k, 0, 0], s: 1 + 0.02 * d }, head: { r: [4 * d - 9 * k, 0.6 * q, 0] } }, face('open', 0.35 * k, 1.0 * k), ears(-0.6 * d + 1.2 * k + 0.15 * q));
  } },
  // fidget: a stomp: a forefoot goes up, stays there a moment, comes down, and the ground jolts through the ice on its back
  idle_stomp: { seconds: 2.4, pose: (t, u) => {
    const h = K(u, [[0.08, 0], [0.34, 1], [0.46, 1], [0.53, 0]]); const e = Math.max(0, u - 0.53); const jolt = u > 0.53 ? Math.exp(-e * 9) * Math.sin(Math.PI * 2 * 5 * e) * (1 - smooth((u - 0.8) / 0.18)) : 0;
    return merge(stand([-1.5 * h, 0.6 * h, 0.2 * h - 0.7 * jolt], [-1.5 * h + 1.2 * jolt, 1.2 * h, 0], { FL: { p: [0, -1.4 * h, 4.4 * h], r: [16 * h, 0, 0] } }), air(u, { g: 0.8 }), { head: { r: [-3 * h + 4 * jolt, 0, 4 * h] } }, curl(0.18 * h - 0.2 * jolt), face(jolt > 0.45 ? 'shut' : 'open', 0.3 * h), ears(0.5 * h + 1.1 * jolt));
  } },
});

export default rigDef({ joints, clips });
