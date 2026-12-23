import { P, TIE } from '../../sculpt/trainers/emberwright.mjs';
import { add } from '../lib/limbs.mjs';
import { people } from './_people.mjs';

// the gauntlet hangs heavy, the other fist on her hip, chin up
const rig = people(P, {
  extra: [
    { name: 'crown', parent: 'head', at: TIE, sway: [1.2, 1, 0], wind: [7, 0, 0] },
    { name: 'crownL', parent: 'crown', at: add(TIE, [1.6, 0.4, 2.6]), sway: [1.5, 2.6, 1.5], lag: 0.08, wind: [9, 0, 0] },
    { name: 'crownR', parent: 'crown', at: add(TIE, [-1.6, 0.4, 2.6]), sway: [1.5, 2.6, 1.5], lag: 0.12, wind: [9, 0, 0] },
    { name: 'crownB', parent: 'crown', at: add(TIE, [0, 2.8, 1.8]), sway: [3, 2, 0], lag: 0.1, wind: [16, 0, 0] },
    { name: 'crownB2', parent: 'crownB', at: add(TIE, [0, 5.0, -4]), sway: [4, 3, 0], lag: 0.2, wind: [14, 0, 0] },
    { name: 'stray1', parent: 'head', at: P.h([3.7, 3.1, -2.6]), sway: [2, 2, 0], wind: [14, 0, 0] }, { name: 'stray2', parent: 'stray1', at: [5.5, 3.9, 27], sway: [4, 3, 0], lag: 0.15, wind: [14, 0, 0] },
    { name: 'temL', parent: 'head', at: P.h([4.1, -1.6, 0.6]), sway: [3, 2, 0], wind: [12, 0, 0] }, { name: 'temR', parent: 'head', at: P.h([-4.1, -1.6, 0.6]), sway: [3, 2, 0], lag: 0.1, wind: [12, 0, 0] },
    { name: 'apronL', parent: 'legL', at: [2.8, -2.6, 11.5], sway: [2, 1, 0], wind: [-4, 0, 0] }, { name: 'apronR', parent: 'legR', at: [-2.8, -2.6, 11.5], sway: [2, 1, 0], lag: 0.1, wind: [-4, 0, 0] },
    { name: 'hipL', parent: 'root', at: [3.9, 0.4, 17.5], sway: [1, 2, 0], wind: [8, 0, 0] }, { name: 'hipR', parent: 'root', at: [-3.9, 0.4, 17.5], sway: [1, 2, 0], lag: 0.1, wind: [8, 0, 0] },
    { name: 'hammer', parent: 'root', at: [3.8, 2.9, 18.6], sway: [1.5, 1.5, 0], wind: [7, 0, 0] },
  ],
  arms: { L: [[0.75, 0.42, -0.65], [-0.6, -0.64, -0.68]], R: [[0.42, 0.1, -1], [0.1, -0.3, -1]] },
  stand: { shift: 0.75, turn: 6, tilt: 3, head: [-4, 2, 3] },
});

// a shut eye sinks behind the skin, so the lash line drawn under it (sculpt: 'shut') is what stays: on dark skin the flattened white would shine
const sink = (pose) => { for (const e of ['eyeL', 'eyeR']) { const z = pose[e]?.s?.[2]; if (z !== undefined && z < 0.3) pose[e] = { ...pose[e], p: [0, 0.9 * (0.3 - z) / 0.23, 0] }; } return pose; };
export default { ...rig, clips: Object.fromEntries(Object.entries(rig.clips).map(([n, c]) => [n, { ...c, pose: (t, u) => sink(c.pose(t, u)) }])) };
