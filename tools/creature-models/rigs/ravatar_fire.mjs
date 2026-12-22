// Ravatar (fire relic)'s rig: Ravatar's skeleton and clips (rigs/ravatar.mjs) with fire on top: a blaze round each fist
// (flameL / flameR), fire licking at each foot (fireL / fireR), the sparks off the tail, and the tail itself, which flickers.
import { J as BJ } from '../sculpt/ravatar.mjs';
import { J, TAIL_TIP } from '../sculpt/ravatar_fire.mjs';
import { K, osc, smooth, win } from './lib/anim.mjs';
import { eyeSlits as eyes } from './lib/pose.mjs';
import { arm, grip, loose, makeRig, stance, tailPivotJoints, tails } from './ravatar.mjs';

const SIDES = ['L', 'R'];
const joints = [
  ...tailPivotJoints(J.tail),
  ...SIDES.map((s) => ({ name: `flame${s}`, parent: `hand${s}`, at: BJ.wrist[s] })),
  ...SIDES.map((s) => ({ name: `fire${s}`, parent: 'root', at: [BJ.ankle[s][0], BJ.ankle[s][1] - 0.6, 0] })),
  { name: 'sparks', parent: 'tail7', at: TAIL_TIP },
];
/** Flicker: heights and widths beating against each other, `n` whole beats a clip; `hand` / `foot` / `tail` their sizes. */
function burn(u, n, { hand = 1, foot = hand, tail = 1 } = {}) {
  const f = (p, k = 1) => 1 + k * (0.09 * osc(u, n, p) + 0.06 * osc(u, n * 2, p * 1.7 + 0.2)); const S = (k) => Math.max(1e-3, k);
  return {
    flameL: { s: [S(hand * f(0.1, 0.6)), S(hand * f(0.4, 0.6)), S(hand * f(0))], r: [5 * osc(u, n, 0.2), 5 * osc(u, n, 0.5), 0] },
    flameR: { s: [S(hand * f(0.6, 0.6)), S(hand * f(0.9, 0.6)), S(hand * f(0.5))], r: [5 * osc(u, n, 0.7), 5 * osc(u, n, 0), 0] },
    fireL: { s: [S(foot * f(0.3, 0.4)), S(foot * f(0.3, 0.4)), S(foot * f(0.25, 1.6))], r: [0, 0, 7 * osc(u, n, 0.1)] },
    fireR: { s: [S(foot * f(0.8, 0.4)), S(foot * f(0.8, 0.4)), S(foot * f(0.75, 1.6))], r: [0, 0, 7 * osc(u, n, 0.6)] },
    [tails[5]]: { s: tail * f(0.35, 0.3), r: [2 * osc(u, n, 0.3), 3 * osc(u, n), 0] }, [tails[6]]: { s: f(0.7, 0.8), r: [3 * osc(u, n, 0.1), 5 * osc(u, n, -0.2), 0] },
    sparks: { p: [0.5 * osc(u, n, 0.4), 0, 1.1 * osc(u, n, 0.15)], r: [0, 14 * osc(u, n, 0.55), 12 * osc(u, n)], s: S(tail * f(0.2, 2)) },
  };
}
const layer = (name, t, u, sec) => {
  const n = Math.max(1, Math.round(sec * 3));
  if (name === 'windup') { const w = smooth(u / 0.85); return burn(u, 1, { hand: 1 + 0.35 * w, foot: 1 }); }
  if (name === 'lunge') return burn(u, 1, { hand: K(u, [[0, 1.3], [0.3, 0.62], [0.65, 0.62], [1, 1]]), foot: 1 + 0.3 * win(u, 0.2, 0.9, 0.2), tail: 1 + 0.15 * win(u, 0.2, 0.9, 0.2) });
  if (name === 'hurt' || name === 'recoil') return burn(u, 1, { hand: 1 - 0.4 * win(u, 0, 1.3, 0.25), tail: 1 - 0.1 * win(u, 0, 1.3, 0.25) });
  if (name === 'faint') { const d = smooth((u - 0.1) / 0.6); return burn(u, n, { hand: 1 - d, tail: 1 - 0.3 * d }); }
  if (name === 'enter') { const g = K(u, [[0, 0], [0.45, 1.4], [1, 1]]); return burn(u, 1, { hand: g, foot: g }); }
  if (name === 'exit') return burn(u, 1);
  if (name === 'celebrate' || name === 'idle_roar') { const k = win(u, 0.22, 0.9, 0.14); return burn(u, n, { hand: 1 + 0.12 * k, foot: 1 + 0.35 * k, tail: 1 + 0.15 * k }); }
  if (name === 'idle_blaze') { const k = win(u, 0.26, 0.72, 0.12); const b = burn(u, n); b.flameL.s = b.flameL.s.map((v) => v * (1 + 0.45 * k)); return b; }
  return burn(u, n);
};

export default makeRig({
  tail: false, joints, layer, skip: ['idle_swish'], upright: ['flameL', 'flameR'],
  more: {
    // fidget: it raises a burning fist beside its face, watches the flame roar up, and shakes it out
    idle_blaze: {
      seconds: 3,
      pose: (t, u) => {
        const on = K(u, [[0, 0], [0.2, 1], [0.74, 1], [0.94, 0]]); const sh = win(u, 0.7, 0.86, 0.05) * osc(u, 18);
        return {
          ...stance([0.5 * on, 0.3 * on, -0.55 - 0.4 * on]),
          body: { r: [1 * on, 0, 4 * on] }, chest: { r: [-3 * on, 0, 8 * on] }, head: { r: [-2 * on, 5 * on, 24 * on] }, jaw: { r: [2 + 8 * win(u, 0.36, 0.62, 0.08), 0, 0] },
          ...eyes(0.08 + 0.35 * on),
          ...arm('L', u, [[0, 'guard'], [0.24, 'wide'], [0.7, 'wide'], [0.94, 'guard']], [0.06 * sh, -0.25 * on, 0.05 * sh]), ...arm('R', u, [[0, 'guard']], [0, 0, -0.05 * on]),
          ...grip(0.9 * win(u, 0.1, 0.44, 0.1) - 0.25 * win(u, 0.44, 0.76, 0.05), 0.3 * on),
          ...loose(u, { cycles: 2 }),
        };
      },
    },
  },
});
