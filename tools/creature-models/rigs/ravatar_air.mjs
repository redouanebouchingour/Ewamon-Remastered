// Ravatar (air relic)'s rig: Ravatar's skeleton and clips (rigs/ravatar.mjs) with the wind on top: a gust round each claw
// (gustL / gustR, turning about the arm), a whirl on the ground round each foot (whirlL / whirlR), and the cloud tail.
import { HAND_AXES, J as BJ } from '../sculpt/ravatar.mjs';
import { J } from '../sculpt/ravatar_air.mjs';
import { K, osc, win } from './lib/anim.mjs';
import { euler } from './lib/limbs.mjs';
import { eyeSlits as eyes } from './lib/pose.mjs';
import { arms, grip, loose, makeRig, stance, tailPivotJoints } from './ravatar.mjs';

const SIDES = ['L', 'R'];
const rotOf = ([x, y, z]) => euler([0, 1, 2].map((i) => [x[i], y[i], z[i]]));
const joints = [
  ...tailPivotJoints(J.tail),
  ...SIDES.map((s) => ({ name: `gust${s}`, parent: `hand${s}`, at: BJ.wrist[s], rot: rotOf(HAND_AXES[s]) })),
  ...SIDES.map((s) => ({ name: `whirl${s}`, parent: 'root', at: [BJ.ankle[s][0], BJ.ankle[s][1] - 0.6, 0] })),
];
/** The wind: `n` whole turns a loop, `s` how far it blows out. */
const wind = (u, n = 1, s = 1, hands = s) => ({
  gustL: { r: [0, 360 * n * u, 0], s: Math.max(1e-3, hands) }, gustR: { r: [0, -360 * n * u, 0], s: Math.max(1e-3, hands) },
  whirlL: { r: [0, 0, 360 * n * u], s: Math.max(1e-3, s) }, whirlR: { r: [0, 0, -360 * n * u], s: Math.max(1e-3, s) },
});
const layer = (name, t, u) => {
  if (name === 'windup') return wind(u * 0.4, 1, 1 - 0.15 * u, 1 + 0.25 * u);
  if (name === 'lunge') return wind(u * 0.6, 1, 1 + 0.3 * win(u, 0.2, 0.9, 0.2), 1 + 0.1 * win(u, 0.15, 0.85, 0.2));
  if (name === 'hurt' || name === 'recoil') return wind(-u * 0.3, 1, 1 - 0.25 * win(u, 0, 1.4, 0.3));
  if (name === 'faint') return wind(u, 1, 1 - K(u, [[0.1, 0], [0.7, 1]]));
  if (name === 'enter') return wind(u, 1, K(u, [[0, 0], [0.5, 1.2], [1, 1]]));
  if (name === 'exit') return wind(u * 0.5, 1, 1);
  if (name === 'celebrate') return wind(u, 1, 1 + 0.3 * win(u, 0.2, 0.95, 0.15), 1.08);
  if (name === 'idle_roar') return wind(u, 2, 1 + 0.25 * win(u, 0.25, 0.8, 0.1));
  if (name === 'idle_gale') return wind(u, 3, 1 + 0.35 * win(u, 0.2, 0.85, 0.15));
  return wind(u, 1, 1 + 0.03 * osc(u, 2));
};

export default makeRig({
  tail: false, joints, layer, skip: ['idle_swish'],
  more: {
    // fidget: it calls up the wind. The hands sink, then sweep up and out while the whirls race and the tail streams
    idle_gale: {
      seconds: 3,
      pose: (t, u) => {
        const on = K(u, [[0, 0], [0.18, 1], [0.8, 1], [0.96, 0]]); const up = K(u, [[0.24, 0], [0.5, 1], [0.76, 1], [0.94, 0]]);
        return {
          ...stance([0, 0, -0.55 - 1.5 * on + 1.3 * up]),
          body: { r: [4 * on - 6 * up, 0, 0] }, chest: { r: [5 * on - 11 * up, 0, 0], s: [1 + 0.03 * up, 1 + 0.04 * up, 1] }, head: { r: [6 * on - 13 * up, 0, 0] }, jaw: { r: [2 + 4 * up, 0, 0] },
          ...eyes(0.08 + 0.85 * on * (1 - up)),
          ...arms(u, [[0, 'guard'], [0.2, 'low'], [0.5, 'wide'], [0.76, 'wide'], [0.96, 'guard']]), ...grip(0.3 * on - 0.5 * up),
          ...loose(u, { g: 1 + 0.8 * up, cycles: 3, back: -7 * up, tail: 5, tailCycles: 2 }),
        };
      },
    },
  },
});
