import { P, SASHEND, TAIL } from '../../sculpt/trainers/champion.mjs';
import { drapes } from '../../sculpt/trainers/_elders.mjs';
import { merge } from '../lib/anim.mjs';
import { people } from './_people.mjs';

// upright and unhurried: one hand by the orbs, the other open; the mantle and the tail do the moving
const rig = people(P, {
  sinkEyes: true,
  extra: [
    { name: 'mantFL', parent: 'root', at: [3.4, -2.4, 22], sway: [0.9, 0.6, 0], wind: [-1, 0, 0] }, { name: 'mantFR', parent: 'root', at: [-3.4, -2.4, 22], sway: [0.9, 0.6, 0], lag: 0.1, wind: [-1, 0, 0] },
    { name: 'mantBL', parent: 'root', at: [3, 2.8, 22], sway: [1.1, 0.7, 0], lag: 0.05, wind: [11, 0, 0] }, { name: 'mantBR', parent: 'root', at: [-3, 2.8, 22], sway: [1.1, 0.7, 0], lag: 0.13, wind: [11, 0, 0] },
    { name: 'trainL', parent: 'mantBL', at: [3.4, 6, 9.5], sway: [2, 1.4, 0], lag: 0.18, wind: [14, 0, 0] }, { name: 'trainR', parent: 'mantBR', at: [-3.4, 6, 9.5], sway: [2, 1.4, 0], lag: 0.26, wind: [14, 0, 0] },
    { name: 'tail1', parent: 'head', at: TAIL[0], sway: [1, 1.2, 0.6], wind: [9, 0, 0] }, { name: 'tail2', parent: 'tail1', at: TAIL[1], sway: [1.6, 2, 0], lag: 0.12, wind: [14, 0, 0] }, { name: 'tail3', parent: 'tail2', at: TAIL[2], sway: [2.6, 3, 0], lag: 0.24, wind: [16, 0, 0] },
    { name: 'sashend', parent: 'root', at: SASHEND, sway: [1.6, 1.2, 0], lag: 0.1, wind: [-3, 0, 0] },
  ],
  arms: { L: [[0.62, 0.16, -1], [-0.5, -0.85, -0.42]], R: [[0.46, -0.02, -1], [0.42, -0.72, -0.72]] },
  stand: { shift: 0.4, turn: 4, tilt: 1.6, head: [-1, 1.2, 1.5] },
  gait: { narrow: 0.7, walk: { reach: 2.9, lift: 1.3, heel: 28, drop: 0.55, bob: 0.16, lean: 0.5, twist: 3.5, wind: 0.5 }, run: { reach: 5.2, lift: 3.4, heel: 52, drop: 1.3, bob: 0.5, lean: 7, twist: 7, wind: 1 } },
});
export default drapes(rig, merge, { n: 'mant', front: 0.6, back: 0.7, slack: [4, 2], slow: { walk: 1.1 }, more: (q, out) => { const r = (n) => q[n]?.r?.[0] ?? 0; out.sashend = { r: [Math.min(0, 0.7 * r('legL')), 0, 0] }; out.tail1 = { r: [Math.max(-14, Math.min(14, -0.6 * (r('head') + r('neck') + r('chest') + r('root')))), 0, 0] }; } });
