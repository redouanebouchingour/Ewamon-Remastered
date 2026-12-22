// Ravatar (water relic)'s rig: Ravatar's skeleton and clips (rigs/ravatar.mjs) with the water on top: blue streaks swinging
// past the hands (streamL / streamR, turning about the arm), a whirlpool round each foot (whirlL / whirlR), the drops off
// the crest, and the tail, a wave that rolls to its tip.
import { HAND_AXES, J as BJ } from '../sculpt/ravatar.mjs';
import { CREST, J } from '../sculpt/ravatar_water.mjs';
import { K, osc, smooth, win } from './lib/anim.mjs';
import { euler } from './lib/limbs.mjs';
import { eyeSlits as eyes } from './lib/pose.mjs';
import { arm, grip, loose, makeRig, stance, tailPivotJoints, tails } from './ravatar.mjs';

const SIDES = ['L', 'R'];
const rotOf = ([x, y, z]) => euler([0, 1, 2].map((i) => [x[i], y[i], z[i]]));
const joints = [
  ...tailPivotJoints(J.tail),
  ...SIDES.map((s) => ({ name: `stream${s}`, parent: `hand${s}`, at: BJ.wrist[s], rot: rotOf(HAND_AXES[s]) })),
  ...SIDES.map((s) => ({ name: `whirl${s}`, parent: 'root', at: [BJ.ankle[s][0], BJ.ankle[s][1] - 0.6, 0] })),
  { name: 'drops', parent: 'tail7', at: CREST },
];
/** The water: `n` turns a clip of the whirlpools, `s` how high they stand, `roll` winds the crest up (+) or lets it out. */
const flow = (u, n = 1, { s = 1, hand = 1, roll = 0, c = 1 } = {}) => ({
  streamL: { r: [0, 34 * osc(u, c), 0], s: Math.max(1e-3, hand) }, streamR: { r: [0, 34 * osc(u, c, 0.35), 0], s: Math.max(1e-3, hand) },
  whirlL: { r: [0, 0, 360 * n * u], s: Math.max(1e-3, s) }, whirlR: { r: [0, 0, -360 * n * u], s: Math.max(1e-3, s) },
  [tails[4]]: { r: [0, 3 * osc(u, c, 0.1) + roll * 0.5, 0] }, [tails[5]]: { r: [0, 5 * osc(u, c, -0.05) + roll, 0] }, [tails[6]]: { r: [0, 7 * osc(u, c, -0.2) + roll * 1.3, 0] },
  drops: { p: [0.6 * osc(u, c, 0.3), 0, 0.9 * osc(u, c, 0.1)], r: [0, 10 * osc(u, c, 0.2), 0] },
});
const layer = (name, t, u) => {
  if (name === 'windup') { const w = smooth(u / 0.85); return flow(u * 0.3, 1, { roll: 12 * w, hand: 1 + 0.15 * w }); }
  if (name === 'lunge') { const h = win(u, 0.2, 0.95, 0.2); return flow(u * 0.5, 1, { s: 1 + 0.3 * h, hand: 1 - 0.1 * h, roll: 12 * (1 - smooth(u / 0.3)) - 14 * h }); }
  if (name === 'hurt' || name === 'recoil') return flow(-u * 0.2, 1, { s: 1 - 0.25 * win(u, 0, 1.3, 0.25), roll: -8 * win(u, 0, 1.3, 0.25) });
  if (name === 'faint') { const d = smooth((u - 0.1) / 0.65); return flow(u, 1, { s: 1 - d, hand: 1 - d, roll: 14 * d }); }
  if (name === 'enter') return flow(u, 1, { s: K(u, [[0, 0], [0.45, 1.35], [1, 1]]), hand: smooth(u / 0.5) });
  if (name === 'exit') return flow(u * 0.4, 1);
  if (name === 'celebrate' || name === 'idle_roar') { const k = win(u, 0.22, 0.92, 0.14); return flow(u, 1, { s: 1 + 0.3 * k, hand: 1, roll: -9 * k, c: 2 }); }
  if (name === 'idle_flow') { const k = win(u, 0.12, 0.9, 0.16); return flow(u, 2, { s: 1 + 0.2 * k, hand: 1 + 0.2 * k, roll: 12 * k * osc(u, 1), c: 2 }); }
  return flow(u, 1);
};

export default makeRig({
  tail: false, joints, layer, skip: ['idle_swish'],
  more: {
    // fidget: a slow water form: both palms draw a wide circle from one side to the other, the weight going with them
    idle_flow: {
      seconds: 4,
      pose: (t, u) => {
        const on = K(u, [[0, 0], [0.14, 1], [0.86, 1], [1, 0]]); const x = osc(u, 1) * on; const z = osc(u, 1, 0.25);
        return {
          ...stance([1.9 * x, -0.3 * on, -0.55 - 1.3 * on + 0.3 * z * on], [0, 0, 4 * x]),
          body: { r: [2 * on, 0, 6 * x] }, chest: { r: [2 * on, 1.5 * x, 13 * x] }, head: { r: [3 * on, 0, -5 * x] }, jaw: { r: [1.5, 0, 0] }, ...eyes(0.08 + 0.5 * on),
          ...arm('L', on, [[0, 'guard'], [1, 'open']], [0.45 * x, 0, 0.5 * z * on]), ...arm('R', on, [[0, 'guard'], [1, 'open']], [0.45 * x, 0, 0.5 * z * on]),
          ...grip(-0.1 * on), ...loose(u, { g: 1.2, cycles: 2, tail: 5 }),
        };
      },
    },
  },
});
