import { NAPE, P } from '../../sculpt/trainers/tidewarden.mjs';
import { merge } from '../lib/anim.mjs';
import { armPoser } from '../lib/pose.mjs';
import { people } from './_people.mjs';

// the left fist on the net's rope, planted wide, leaning back a little: he has the whole tide
const HOLD = [[0.56, -0.48, -0.7], [-0.7, -0.66, 0.26]];
const { arm } = armPoser(P.J, { hold: HOLD });

const rig = people(P, {
  extra: [
    { name: 'coatFL', parent: 'root', at: [3, -2.4, 17.2], sway: [1.2, 0.6, 0], wind: [-2, 0, 0] }, { name: 'coatFR', parent: 'root', at: [-3, -2.4, 17.2], sway: [1.2, 0.6, 0], lag: 0.1, wind: [-2, 0, 0] },
    { name: 'coatBL', parent: 'root', at: [3, 2.4, 17.2], sway: [1.4, 0.6, 0], lag: 0.05, wind: [9, 0, 0] }, { name: 'coatBR', parent: 'root', at: [-3, 2.4, 17.2], sway: [1.4, 0.6, 0], lag: 0.15, wind: [9, 0, 0] },
    { name: 'braid1', parent: 'head', at: [-1.4, -4.7, 28], sway: [1, 3, 0], wind: [-5, 3, 0] }, { name: 'braid2', parent: 'braid1', at: [-1.8, -5, 25], sway: [2, 6, 0], lag: 0.15, wind: [-4, 5, 0] },
    { name: 'net1', parent: 'chest', at: [6.8, 7, 23.7], sway: [1.5, 1.5, 0], lag: 0.05, wind: [6, 0, 0] }, { name: 'net2', parent: 'net1', at: [7.8, 6.8, 20.3], sway: [2, 2.5, 3], lag: 0.2, wind: [5, 0, 0] },
    { name: 'brim', parent: 'head', at: NAPE, sway: [3, 0, 1.5], lag: 0.1, wind: [11, 0, 2] },
    { name: 'lamp', parent: 'coatFL', at: [4.2, -4.6, 16.9], sway: [3, 5, 0], lag: 0.1, wind: [3, 0, 0] },
  ],
  arms: { L: HOLD, R: [[0.5, 0.06, -1], [0.26, -0.3, -1]] },
  stand: { shift: 0.35, turn: 4, lean: -2.5, tilt: 1.6, head: [3.5, 1.5, 2], feet: { L: { p: [0.7, -0.6, 0], r: [0, 0, 10] }, R: { p: [-0.5, 0.35, 0], r: [0, 0, -9] } } },
  gait: { narrow: 0.1, walk: { reach: 2.7, lift: 1.25, heel: 26, drop: 0.7, bob: 0.3, lean: 0.5, twist: 6 }, run: { reach: 5.5, lift: 3.3, heel: 52, drop: 1.6, air: 0.72, bob: 0.6, lean: 6, twist: 9 } },
  wave: 'R',
  clips: { poses: { up: [[0.9, -0.45, 0.22], [0.05, -0.3, 1]] } },   // a big cape: the elbow goes out, not over the shoulder
});

/** What the thighs push, the cloth follows; what hangs, hangs straight down whatever the head and the chest do. */
const heavy = (name) => (t, u, q) => {
  const rx = (j, i = 0) => q[j]?.r?.[i] ?? 0;
  const out = {};
  for (const s of ['L', 'R']) { const a = rx(`leg${s}`); out[`coatF${s}`] = { r: [Math.min(0, 0.8 * (a + 3)), 0.5 * rx(`leg${s}`, 1), 0] }; out[`coatB${s}`] = { r: [Math.max(0, 0.75 * (a - 2)), 0.5 * rx(`leg${s}`, 1), 0] }; }
  const up = [0, 1].map((i) => rx('root', i) + rx('chest', i));
  out.net1 = { r: [-0.7 * up[0], -0.6 * up[1], 0] };
  out.braid1 = { r: [Math.min(1, -0.75 * (up[0] + rx('neck') + rx('head'))), -0.6 * (up[1] + rx('neck', 1) + rx('head', 1)), 0] };
  out.lamp = { r: [-0.8 * out.coatFL.r[0], 0, 0] };
  const roll = name === 'walk' || name === 'run' ? Math.sin(u * Math.PI * 2) : 0;   // his weight goes from boot to boot
  if (roll) out.chest = { r: [0, 1.6 * roll, 0] };
  if (name === 'walk' || name === 'run') { delete q.armL; delete q.foreL; Object.assign(out, arm('L', 0, [[0, 'hold']], [0, 0, 0.04 * Math.cos(u * Math.PI * 4)])); }
  return merge(q, out);
};
const SLOW = { walk: 1.2, run: 0.72 };
export default { ...rig, clips: Object.fromEntries(Object.entries(rig.clips).map(([name, c]) => { const f = heavy(name); const seconds = SLOW[name] ?? c.seconds; return [name, { ...c, seconds, pose: (t, u) => f(t, u, c.pose((t * c.seconds) / seconds, u)) }]; })) };
