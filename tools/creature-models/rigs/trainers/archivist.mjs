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
  gait: { narrow: 0.25, walk: { reach: 1.6, lift: 0.75, heel: 18, drop: 0.4, bob: 0.14, lean: 7, twist: 3.5, wind: 0.3 }, run: { reach: 4.7, lift: 2.4, heel: 44, drop: 1.2, bob: 0.4, air: 0.7, lean: 11, twist: 6, wind: 0.8 } },
  clips: { poses: { swingF: [[0.32, -0.42, -1], [-0.2, -1, -0.2]], swingB: [[0.36, 0.1, -1], [0, -0.8, -0.6]], runF: [[0.35, -0.5, -0.9], [-0.3, -1, 0.3]], runB: [[0.45, 0.5, -0.9], [0.05, -0.9, -0.35]], up: [[0.9, -0.4, 0.3], [0.1, -0.3, 1]] } },
});
/** The lantern, the keys and the ledger hang straight down whatever he does. */
const plumb = (q) => { const r = (j, i) => q[j]?.r?.[i] ?? 0; return { lamp: { r: [-0.85 * (r('root', 0) + r('chest', 0)), -0.85 * (r('root', 1) + r('chest', 1)), 0] }, keys: { r: [-0.7 * r('root', 0), -0.7 * r('root', 1), 0] }, book: { r: [-0.7 * r('root', 0), -0.7 * r('root', 1), 0] } }; };
const SLOW = { walk: 1.15, run: 0.7 };
export default { ...rig, clips: Object.fromEntries(Object.entries(rig.clips).map(([n, c]) => { const seconds = SLOW[n] ?? c.seconds; return [n, { ...c, seconds, pose: (t, u) => { const q = c.pose((t * c.seconds) / seconds, u); return merge(q, plumb(q)); } }]; })) };
