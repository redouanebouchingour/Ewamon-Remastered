import { BOOK, HOOK, KEYS, P } from '../../sculpt/trainers/archivist.mjs';
import { merge } from '../lib/anim.mjs';
import { people } from './_people.mjs';

// bent a little forward, his hands together before his waistcoat, looking up at you from under his brows; short slow steps
const HANDS = [[0.42, -0.2, -1], [-0.62, -1, 0.16]];
const rig = people(P, {
  sinkEyes: true, throwArm: 'L',
  extra: [
    { name: 'lamp', parent: 'chest', at: HOOK, sway: [3.5, 4.5, 0], wind: [5, 0, 0] },
    { name: 'keys', parent: 'root', at: KEYS, sway: [2, 3, 0], lag: 0.1, wind: [5, 0, 0] }, { name: 'book', parent: 'root', at: BOOK, sway: [2, 2.5, 0], lag: 0.2, wind: [5, 0, 0] },
  ],
  arms: { L: HANDS, R: HANDS },
  stand: { shift: 0.3, turn: 3, lean: 5, tilt: 1.4, head: [-6, 2, 2], feet: { L: { p: [0.2, -0.4, 0], r: [0, 0, 11] }, R: { p: [-0.2, 0.3, 0], r: [0, 0, -12] } } },
  gait: { narrow: 0.25, reach: 0.8, lift: 0.65, bob: 0.6, lean: 4, twist: 0.7, wind: 0.75, walk: { reach: 6.2, on: 0.63, lean: 6 } },
  clips: { poses: { swingF: [[0.32, -0.42, -1], [-0.2, -1, -0.2]], swingB: [[0.36, 0.1, -1], [0, -0.8, -0.6]], runF: [[0.35, -0.5, -0.9], [-0.3, -1, 0.3]], runB: [[0.45, 0.5, -0.9], [0.05, -0.9, -0.35]], up: [[0.9, -0.4, 0.3], [0.1, -0.3, 1]] } },
});
/** The lantern, the keys and the ledger hang straight down whatever he does. */
const plumb = (q) => { const r = (j, i) => q[j]?.r?.[i] ?? 0; return { lamp: { r: [-0.85 * (r('root', 0) + r('chest', 0)), -0.85 * (r('root', 1) + r('chest', 1)), 0] }, keys: { r: [-0.7 * r('root', 0), -0.7 * r('root', 1), 0] }, book: { r: [-0.7 * r('root', 0), -0.7 * r('root', 1), 0] } }; };
export default { ...rig, clips: Object.fromEntries(Object.entries(rig.clips).map(([n, c]) => { return [n, { ...c, pose: (t, u) => { const q = c.pose(t, u); return merge(q, plumb(q)); } }]; })) };
