// Noxmyth's rig: the queen of the eclipse. Lumyth's skeleton and clips (lumyth.mjs `makeRig`) on her own sculpt, plus a second
// pair of arms (arm2 / fore2, L and R) that moves a beat behind the first and says something else with it. She never smiles: where
// Lumyth beams, her eyes only narrow. makeNox(opts) is shared with Noxmyth Majin.
import { J, J2 } from '../sculpt/noxmyth.mjs';
import { TAU, rigDef } from './lib/anim.mjs';
import { armPoser } from './lib/pose.mjs';
import { makeRig } from './lumyth.mjs';

const SIDES = ['L', 'R'];
/** The lower pair's poses, written for its left arm. */
const LOW = {
  back: [[0.8, 0.45, -0.4], [0.75, -0.3, 0.1]],
  push: [[0.5, -1, 0.2], [0.05, -1, 0.35]],
  wide: [[1, 0, -0.35], [0.9, -0.35, 0.1]],
  high: [[0.95, -0.2, 0.05], [0.6, -0.3, 0.8]],
  limp: [[0.5, 0.1, -1], [0.2, -0.3, -1]],
  hold: [[0.5, -0.7, -0.55], [-0.45, -0.9, -0.1]],
  cross: [[0.6, -0.6, -0.4], [-0.85, -0.45, 0.15]],
};

export function makeNox(o = {}) {
  const low = armPoser(J2, LOW);
  /** The lower arms through their poses, under their own joint names. */
  const arms2 = (u, keys, sway) => Object.fromEntries(Object.entries(low.arms(u, keys, sway)).map(([k, q]) => [k.replace(/(arm|fore)/, '$12'), q]));
  // what the lower pair does in each clip: [u, pose] keys
  const second = {
    windup: [[0, 'guard'], [0.9, 'back']],
    lunge: [[0, 'back'], [0.1, 'back'], [0.42, 'push'], [0.66, 'push'], [1, 'guard']],
    hurt: [[0, 'guard'], [0.24, 'wide'], [1, 'wide']],
    recoil: [[0, 'guard'], [0.35, 'cross'], [0.6, 'cross'], [1, 'guard']],
    faint: [[0, 'guard'], [0.2, 'wide'], [0.8, 'limp']],
    celebrate: [[0, 'guard'], [0.18, 'hold'], [0.42, 'high'], [0.84, 'high'], [1, 'guard']],
    enter: [[0, 'cross'], [0.3, 'cross'], [0.78, 'wide'], [1, 'guard']],
    exit: [[0, 'guard'], [0.6, 'cross']],
  };
  const extra = o.clips ?? (() => ({}));
  return makeRig({
    J, happy: false, halo: false,
    joints: SIDES.flatMap((s) => [{ name: `arm2${s}`, parent: 'chest', at: J2.shoulder[s] }, { name: `fore2${s}`, parent: `arm2${s}`, at: J2.elbow[s] }]),
    drop: ['idle_twirl', 'idle_stargaze', ...(o.drop ?? [])],
    clips: (x) => ({
      // fidget: all four hands close on a small black hole, it drags at her cape and hair, and she crushes it
      idle_gravity: {
        seconds: 3.2,
        pose: (t, u) => {
          const { K, smooth, osc } = x;
          const h = K(u, [[0, 0], [0.18, 1], [0.8, 1], [0.96, 0]]); const on = K(u, [[0.12, 0], [0.3, 1], [0.7, 1], [0.78, 0]]); const pull = K(u, [[0.3, 0], [0.55, 1], [0.7, 1], [0.8, 0]]);
          return {
            body: { p: [0, 0, 0.5 + 0.5 * h + 0.2 * osc(u, 2)], r: [2 * h, 0, 0] }, chest: { r: [3 * h, 0, 1.2 * Math.sin(TAU * 9 * u) * pull] }, head: { r: [9 * h - 10 * x.win(u, 0.76, 0.96, 0.08), 0, 0] },
            ...x.eyes(0.45 * h), ...x.arms(h, [[0, 'guard'], [1, 'cup']]), ...arms2(h, [[0, 'guard'], [1, 'hold']]),
            ...x.orb(on, [0, -4.7, -1.4], 900 * smooth(u)),
            ...x.wings(u, 5, 2, { up: 5 * h, back: -14 * pull }), ...x.flow(u, { g: 1 + 0.6 * pull, cycles: 2, spin: 2, back: -9 * pull, flare: 10 * pull }),
          };
        },
      },
      // fidget: a queen's contempt. The chin goes up, one lower hand waves the matter away
      idle_scorn: {
        seconds: 2.8,
        pose: (t, u) => {
          const { K, osc } = x;
          const on = K(u, [[0, 0], [0.2, 1], [0.78, 1], [0.96, 0]]); const wv = K(u, [[0.3, 0], [0.42, 1], [0.54, 0.15], [0.66, 1], [0.8, 0]]);
          return {
            body: { p: [0, 0, 0.5 + 0.5 * on + 0.2 * osc(u, 1)], r: [-4 * on, 0, -9 * on] }, chest: { r: [-4 * on, 0, -5 * on] }, head: { r: [-7 * on, -5 * on, 24 * on] },
            ...x.eyes(0.42 * on), ...x.arms(on, [[0, 'guard'], [1, 'wide']]), ...arms2(on, [[0, 'guard'], [1, 'cross']]),
            ...Object.fromEntries(Object.entries(arms2(wv, [[0, 'cross'], [1, 'wide']])).filter(([k]) => k.endsWith('L') && on > 0.98)),
            ...x.wings(u, 5, 2, { up: 4 * on, back: 10 * on }), ...x.flow(u, { spin: 1, flare: 5 * on }),
          };
        },
      },
      ...extra(x, arms2),
    }),
    add: (n, t, u, x) => {
      const w = x.osc;
      const swing = second[n] ? arms2(u, second[n]) : ['idle', 'idle_look', 'walk'].includes(n)
        ? arms2(n === 'walk' ? 0.5 : 0, [[0, 'guard'], [1, 'back']], [0.03 * w(u, 1, 0.3), 0, (n === 'walk' ? 0.07 : 0.1) * w(u, 1, -0.12)]) : null;
      return x.merge(swing, o.add?.(n, t, u, x));
    },
  });
}

export default rigDef(makeNox());
