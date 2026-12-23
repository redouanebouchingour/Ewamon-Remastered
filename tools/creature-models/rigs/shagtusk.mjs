// Shagtusk's rig: the mammoth in its sullen years. The model is a sculpt (sculpt/shagtusk.mjs) with its own skin weights; this file has the skeleton (its pivots) and the clips. Tuskling's skeleton
// (`tusker`) on Shiveruff's four-legged clips (`beast`) at the weight of a boulder: slow, low, the hump rolling, the trunk swinging between the tusks a beat behind the head.
import { EYES, J, LEG, PIVOT, TRUNK } from '../sculpt/shagtusk.mjs';
import { K, merge, osc, rigDef, win } from './lib/anim.mjs';
import { beast } from './shiveruff.mjs';
import { tusker } from './tuskling.mjs';

const { joints, face, ears, air, curl } = tusker({
  LEG, J, EYES, TRUNK, open: 15, squint: 0.8, hangs: true, lift: [-30, -24, -18, -12], extra: [{ name: 'cap', parent: 'head', at: J.cap }], glad: true,
  air: (u, { g, back, up, cycles }) => ({ cap: { r: [0.9 * g * osc(u, cycles * 2, 0.15) - back + up, 1.0 * g * osc(u, cycles, 0.3), 0] } }),
});
const { clips, stand } = beast({ LEG, PIVOT, face, ears, air, A: 3.4, lift: 2.0, pace: 0.86, sink: 3.6, rest: 0, bounce: 0.12, narrow: 0.4, look: 11, toe: 3.2, low: 0.12, rear: 9, glare: 0.12 });

/** One forefoot that scrapes the ground: up and forward, down, and back through the snow. */
export const scrape = (q, reach = 2.6) => ({ p: [0, K(q, [[0, 0], [0.35, -reach], [0.45, -reach], [0.85, reach * 0.6], [1, 0]]), K(q, [[0, 0], [0.2, 2.2], [0.42, 0.3], [0.85, 0.8], [1, 0]])], r: [K(q, [[0, 0], [0.2, 18], [0.42, -4], [0.8, 12], [1, 0]]), 0, 0] });

Object.assign(clips, {
  // fidget: a snort: it draws its trunk in, blows it out with a jolt that shakes the snow on its brow, and glares
  idle_snort: { seconds: 2.2, pose: (t, u) => {
    const d = win(u, 0.06, 0.4, 0.12); const b = K(u, [[0.38, 0], [0.45, 1], [0.62, 0.7], [0.86, 0]]); const j = osc(u, 12) * win(u, 0.42, 0.72, 0.05);
    return merge(stand([0, 0.8 * d - 0.7 * b, -0.7 * d], [2 * d - 1.5 * b, 0, 0]), air(u, { g: 0.7 }), curl(-0.5 * d + 0.75 * b, 0, 0.6 * j), { chest: { s: 1 + 0.025 * d }, head: { r: [5 * d - 6 * b, 0.8 * j, 0] }, cap: { p: [0, 0, 0.3 * Math.max(0, j)] } }, face('open', 0.45 * b, 0.45 * b));
  } },
  // fidget: it lowers its head, scrapes the ground twice with a forefoot and swings its tusks from side to side
  idle_paw: { seconds: 2.8, pose: (t, u) => {
    const on = win(u, 0.05, 0.92, 0.12); const v = (u - 0.16) / 0.26; const act = v > 0 && v < 2;
    return merge(stand([-1.0 * on, 0.7 * on, -0.8 * on], [2 * on, -1.2 * on, 0], act ? { FL: scrape(v % 1) } : {}), air(u, { cycles: 2, g: 0.8 }), curl(-0.35 * on, 3 * osc(u, 2) * on), { chest: { r: [3 * on, 0, 0] }, head: { r: [5 * on, 3 * osc(u, 2, 0.1) * on, 8 * osc(u, 2) * on] } }, face('open', 0.4 * on, 0));
  } },
});

export default rigDef({ joints, clips });
