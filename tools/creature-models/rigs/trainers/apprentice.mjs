import { NAPE, NET, P, PACK, SCALE } from '../../sculpt/trainers/apprentice.mjs';
import { people } from './_people.mjs';

// both thumbs behind the straps, toes in, leaning forward: about to ask you something
const STRAP = [[0.5, 0.14, -1], [-0.72, -0.95, 0.72]];
export { SCALE };
export default people(P, {
  sinkEyes: true,
  extra: [
    { name: 'pack', parent: 'chest', at: [PACK[0], 2.8, PACK[2] + 4], sway: [0.7, 0.8, 0.5], lag: 0.06, wind: [2.5, 0, 0] },
    { name: 'net', parent: 'pack', at: NET.foot, sway: [0.6, 1.2, 0], lag: 0.15, wind: [2, -1, 0] }, { name: 'netbag', parent: 'net', at: NET.hoop, sway: [3, 3, 0], lag: 0.25, wind: [14, 0, 0] },
    { name: 'charm', parent: 'pack', at: [-3.0, 7.9, PACK[2] + 1.3], sway: [3, 7, 0], lag: 0.2, wind: [12, 0, 0] },
    { name: 'brim', parent: 'head', at: NAPE, sway: [1.2, 0, 0.6], lag: 0.1, wind: [7, 0, 0] },
  ],
  arms: { L: STRAP, R: STRAP },
  stand: { shift: 0.3, turn: 3, lean: 2.5, tilt: 1.6, head: [-3.5, 3.5, 2], feet: { L: { p: [0.2, -0.3, 0], r: [0, 0, -7] }, R: { p: [-0.2, 0.15, 0], r: [0, 0, 6] } } },
  gait: { narrow: 0.35, walk: { reach: 2.6, lift: 1.7, heel: 34, drop: 0.55, bob: 0.4, lean: 3, twist: 6.5 }, run: { reach: 4.9, lift: 3.6, heel: 60, drop: 1.2, bob: 0.9, lean: 11, twist: 11 } },
  wave: 'L',
});
