import { CAPE, P } from '../../sculpt/trainers/bastion.mjs';
import { people } from './_people.mjs';

// planted wide with both fists on his belt: the gate is behind him and it stays there
const FISTS = [[0.82, 0.3, -0.85], [-0.62, -0.46, -0.68]];
export default people(P, {
  sinkEyes: true,
  extra: [{ name: 'cape1', parent: 'chest', at: CAPE[0], sway: [1.4, 1.2, 0], wind: [10, 0, 0] }, { name: 'cape2', parent: 'cape1', at: CAPE[1], sway: [2.4, 2, 0], lag: 0.15, wind: [16, 0, 0] }],
  arms: { L: FISTS, R: FISTS },
  stand: { shift: 0.15, turn: 2, lean: -1, tilt: 0.8, head: [1.5, 0, 1], feet: { L: { p: [0.7, -0.3, 0], r: [0, 0, 8] }, R: { p: [-0.7, 0.1, 0], r: [0, 0, -8] } } },
  gait: { narrow: 0.15, walk: { reach: 2.8, lift: 1.4, heel: 26, drop: 0.6, bob: 0.26, lean: 1.5, twist: 5.5, wind: 0.4 }, run: { reach: 4.8, lift: 3.2, heel: 50, drop: 1.3, bob: 0.6, lean: 9, twist: 8, wind: 1 } },
  clips: { poses: { swingF: [[0.5, -0.4, -1], [0.0, -1, -0.5]], swingB: [[0.52, 0.42, -1], [0.2, -0.15, -1]], up: [[0.9, -0.4, 0.35], [0.05, -0.25, 1]], hi: [[1, -0.35, 0.0], [0.2, -0.3, 1]], cock: [[0.95, 0.5, 0.05], [0.25, 0.15, 1]] } },
});
