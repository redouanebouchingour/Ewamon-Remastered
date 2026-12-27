import { BELT, P, RING, TONGS, prong } from '../../sculpt/trainers/foreman.mjs';
import { merge } from '../lib/anim.mjs';
import { people } from './_people.mjs';

// both fists on his hips, planted wide, chin up: it is his yard
const HIP = [[0.95, 0.28, -0.72], [-0.5, -0.24, -0.84]];
const rig = people(P, {
  sinkEyes: true,
  extra: [
    { name: 'apronL', parent: 'root', at: [3, -4.6, BELT - 0.5], sway: [1, 0.5, 0], wind: [-2, 0, 0] }, { name: 'apronR', parent: 'root', at: [-3, -4.6, BELT - 0.5], sway: [1, 0.5, 0], lag: 0.1, wind: [-2, 0, 0] },
    ...['L', 'R'].flatMap((s, i) => { const o = i ? -1 : 1; return [{ name: `beard${s}1`, parent: 'head', at: prong(o, 0.1), sway: [1, 1.5, 0], lag: 0.06 * i, wind: [-4, 0, 0] }, { name: `beard${s}2`, parent: `beard${s}1`, at: prong(o, RING - 0.06), sway: [2, 3, 0], lag: 0.15 + 0.06 * i, wind: [-4, 0, 0] }]; }),
    { name: 'tongs', parent: 'root', at: TONGS, sway: [1.5, 2, 0], lag: 0.1, wind: [-5, 3, 0] },
    { name: 'cloth', parent: 'root', at: [-6, -1.4, BELT - 0.9], sway: [1.5, 1.5, 0], lag: 0.15, wind: [8, 0, 0] },
  ],
  arms: { L: HIP, R: HIP },
  stand: { shift: 0.3, turn: 3, lean: -2, tilt: 1.4, head: [-1, 1, 1], feet: { L: { p: [0.8, -0.5, 0], r: [0, 0, 9] }, R: { p: [-0.7, 0.3, 0], r: [0, 0, -9] } } },
  gait: { narrow: 0.05, reach: 0.92, lift: 0.8, bob: 1.1, lean: -4, twist: 1.1 },
  wave: 'R',
  clips: { poses: { swingF: [[0.5, -0.42, -1], [0.1, -1, -0.6]], swingB: [[0.55, 0.5, -1], [0.2, -0.15, -1]], runF: [[0.55, -0.5, -0.9], [-0.1, -1, 0.3]], runB: [[0.7, 0.85, -0.8], [0.15, -0.65, -0.75]], hip: HIP } },
});

/** What the thighs push, the hide follows; the beard hangs down whatever the head and the chest do. */
const GAIT = new Set(['walk', 'jog', 'run']);
const heavy = (name) => (t, u, q) => {
  const rx = (j, i = 0) => q[j]?.r?.[i] ?? 0; const out = {};
  for (const s of ['L', 'R']) out[`apron${s}`] = { r: [Math.min(0, 1.02 * (rx(`leg${s}`) + 1)), 0.5 * rx(`leg${s}`, 1), 0] };
  const up = [0, 1].map((i) => rx('root', i) + rx('chest', i) + rx('neck', i) + rx('head', i));
  for (const s of ['L', 'R']) out[`beard${s}1`] = { r: [Math.min(1, -0.75 * (rx('neck') + rx('head'))), -0.6 * up[1], 0] };
  out.tongs = { r: [0.75 * out.apronL.r[0], 0, 0] };
  const roll = GAIT.has(name) ? Math.sin(u * Math.PI * 2) : 0; if (roll) out.chest = { r: [0, 1.6 * roll, 0] };
  return merge(q, out);
};
export default { ...rig, clips: Object.fromEntries(Object.entries(rig.clips).map(([name, c]) => { const f = heavy(name); return [name, { ...c, pose: (t, u) => f(t, u, c.pose(t, u)) }]; })) };
