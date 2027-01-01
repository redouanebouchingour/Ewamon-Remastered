// Noxmyth's rig: the queen of the eclipse. Lumyth's skeleton and clips (lumyth.mjs `makeRig`) on her own sculpt, plus a second
// pair of arms (arm2 / fore2, L and R) that moves a beat behind the first and says something else with it. She never smiles: where
// Lumyth beams, her eyes only narrow. makeNox(opts) is shared with Noxmyth Majin.
import { J, J2 } from '../sculpt/noxmyth.mjs';
import { TAU, rigDef } from './lib/anim.mjs';
import { armPoser } from './lib/pose.mjs';
import { KEYS, TT, atHome, strainOf, swell, trailing } from './lib/signature.mjs';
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
  lift: [[1, -0.2, -0.25], [1, -0.3, 0.55]],
  reach: [[0.75, -0.9, 0.0], [0.15, -1, 0.25]],
};
/** The upper pair's own, for the signature: palms to the sky, the arms that let go, the fists that close on it. */
const HIGH = { sky: [[1, -0.15, 0.55], [0.75, -0.2, 1]], give: [[0.35, -1, 0.12], [0.1, -1, 0.3]], crush: [[0.45, -0.85, -0.25], [-0.9, -0.55, 0.35]] };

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
  const def = makeRig({
    J, happy: false, halo: false, arms: HIGH,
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
      // Stellar Devour, the film (3.6 s): she folds up like a bud, opens all four arms and draws the night down over her head, holds it there
      // without a breath, lets it go at 1.60 with the whole body behind the palms, and closes her fists on it when it swallows (2.1)
      signature: {
        seconds: TT, at: KEYS,
        pose: (t) => {
          const { osc } = x; const fold = swell(t, 0.03, 0.32, 0.38, 0.72); const high = swell(t, 0.4, 0.86, 1.585, 1.63); const strain = swell(t, 0.85, 1.1, 1.38, 1.44);
          const give = swell(t, 1.585, 1.64, 1.98, 2.1); const shut = swell(t, 2.0, 2.1, 2.42, 2.85); const calm = swell(t, 2.5, 2.9, 3.2, 3.5); const q = strain * strainOf(t); const w = strain * strainOf(t, 2);
          return {
            body: { p: [0, 1.0 * high - 3.2 * give - 1.2 * shut + 0.05 * q, 0.5 - 0.5 * fold + 2.6 * high + 0.8 * give + 0.4 * calm], r: [7 * fold - 9 * high + 15 * give + 9 * shut, 0, 0.4 * w - 6 * shut] },
            chest: { r: [9 * fold - 8 * high + 9 * give + 8 * shut + 0.4 * q, 0, 0.5 * w - 5 * shut] }, head: { r: [13 * fold - 9 * high - 14 * give - 7 * shut + 0.8 * w, 2 * shut, 0.7 * q + 9 * shut] },
            ...x.eyes(0.85 * x.win(t, 0.02, 0.24, 0.08) + 0.3 * shut + 0.8 * x.win(t, 2.66, 2.78, 0.05)),
            ...x.arms(t, [[0, 'guard'], [0.3, 'heart'], [0.42, 'heart'], [0.62, 'wide'], [0.9, 'sky'], [1.585, 'sky'], [1.65, 'give'], [2.0, 'give'], [2.09, 'crush'], [2.45, 'crush'], [2.85, 'wide'], [3.3, 'guard']], [0.015 * q, 0, 0.02 * w]),
            ...arms2(t, [[0, 'guard'], [0.3, 'cross'], [0.46, 'cross'], [0.7, 'back'], [1.0, 'lift'], [1.585, 'lift'], [1.68, 'reach'], [2.02, 'reach'], [2.11, 'cross'], [2.5, 'cross'], [2.95, 'wide'], [3.35, 'guard']], [0.015 * w, 0, 0.02 * q]),
            ...x.wings(t / TT, 3 * (1 - strain), 3, { up: -7 * fold + 19 * high - 4 * give + 6 * calm, back: -32 * fold + 8 * high + 20 * give - 20 * shut }),
            ...x.flow(t / TT, { g: 1 + 0.3 * strain, cycles: 2, spin: 3, flare: -6 * fold + 15 * high + 5 * give, cape: 5 * high, back: 3 * osc(t / TT, 2) }),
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
  // in the signature what hangs is drawn up towards the hole over her head, goes slack, and is torn along with it
  const up = (t) => 90 * swell(t, 0.8, 1.2, 1.4, 1.45); const pull = (t) => 260 * swell(t, 1.6, 1.7, 1.95, 2.15);
  return atHome(trailing(def, [
    [['tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'tail6'], { k: 150, c: 13, most: 16, floor: 3.6 }], [['curl1', 'curl2', 'curl3'], { k: 260, c: 14, most: 14 }], [['cape', 'cape2'], { k: 130, c: 11, most: 40, end: [0, 3, -9] }],
    ...SIDES.map((s) => [[`cape${s}`], { k: 110, c: 10, most: 40, end: [s === 'L' ? 5 : -5, 1, -7] }]), ...SIDES.flatMap((s) => [1, 2].map((i) => [[`rib${s}${i}a`, `rib${s}${i}b`], { k: 90, c: 8, most: 44 }])),
    ...SIDES.map((s) => [[`lock${s}`], { k: 160, c: 11, most: 26, end: [0, 0, -7] }]),
  ], { wind: (t, n) => { const g = /^(tail|curl)/.test(n) ? 0.35 : 1; return [6 * g * Math.sin(t * 9 + n.length), -pull(t) * g, up(t) * g * (0.8 + 0.2 * Math.sin(t * 31 + n.charCodeAt(n.length - 1)))]; } }));
}

export default rigDef(makeNox());
