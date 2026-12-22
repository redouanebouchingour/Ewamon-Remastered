// Hexroach's rig: a roach that would rather not be seen, and would rather be left alone. The model is a sculpt (sculpt/hexroach.mjs) with its own skin
// weights; the skeleton and the contract clips come from `bug()` (rigs/ironcarab.mjs), six feet planted by IK. Here: the front pair are sickles, so it cocks and
// slashes them one after the other; the poison sacs ride a joint each and swell with every breath. Fidgets: `idle_groom` (a feeler drawn down through the
// jaws with a front leg), `idle_brew` (the sacs swell and slosh, it shudders, pleased).
import { EYES, J, LEGS, MOUTH } from '../sculpt/hexroach.mjs';
import { K, TAU, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { bug } from './ironcarab.mjs';

const SIDES = ['L', 'R'];
/** The sacs: swollen by `k` (1 a full breath), rocking by `w` degrees. */
export const sacs = (u, k = 0, w = 0, n = 2) => Object.fromEntries(SIDES.map((s, i) => [`sac${s}`, { s: 1 + 0.05 * k + 0.012 * osc(u, n, 0.25 * i), r: [w * osc(u, n * 2, 0.3 * i), 0, w * osc(u, n * 2, 0.2 + 0.3 * i)] }]));

const rig = bug({
  legs: LEGS, eyes: EYES, mouth: MOUTH, head: J.head, abdomen: J.abdomen, mand: J.mand, ant: J.ant, pivot: [0, 3, 10], drop: 3.4, walk: { A: 2.8, lift: 2.0, seconds: 0.5 },
  extra: SIDES.map((s) => ({ name: `sac${s}`, parent: 'abdomen', at: J.sac[s] })),
  every: (name, t, u) => (name === 'idle_brew' ? null : sacs(u, 0, name === 'walk' ? 2 : name === 'hurt' || name === 'celebrate' ? 3 : 0.4, name === 'idle' ? 2 : 1)),
  clips: {
    // battle: low behind both raised sickles
    windup: { seconds: 0.25, pose: (t, u, { stand, head, mand, ant, face, abd }) => { const w = smooth(u / 0.85); return merge(stand([0, 2.2 * w, 0.2 * w], [-12 * w, 0, 5 * w], { '1L': { p: [2.5 * w, -1.0 * w, 12.5 * w], r: [-58 * w, 0, 0] }, '1R': { p: [-1.5 * w, -1.0 * w, 9 * w], r: [-42 * w, 0, 0] } }), head(8 * w, 0, -3 * w), mand(20 * w), ant(u, { amp: 3, back: 16 * w }), abd(), face('open', 0.12 * w, 0.4 * w)); } },
    // battle: left, right: two slashes, the first lands at u = 0.4
    lunge: {
      seconds: 0.3,
      pose: (t, u, { stand, head, mand, ant, face, abd }) => {
        const pre = K(u, [[0, 1], [0.2, 0.4], [0.3, 0]]); const go = K(u, [[0, 0], [0.36, 1], [0.66, 1], [1, 0]]); const l = K(u, [[0, 1], [0.2, 1], [0.4, 0], [1, 0]]); const r = K(u, [[0, 1], [0.38, 1], [0.6, 0], [1, 0]]); const reach = (k) => go * (1 - k);
        return merge(stand([0, 2.2 * pre - 3.6 * go, 0.2 * pre], [-12 * pre + 4 * go, 0, 5 * pre - 7 * go * (1 - l) + 9 * go * (1 - r)], { '1L': { p: [2.5 * l - 3.4 * reach(l), -1.0 * l - 4.6 * reach(l), 12.5 * l + 0.6 * reach(l)], r: [-58 * l + 8 * reach(l), 0, 0] }, '1R': { p: [-1.5 * r + 3.4 * reach(r), -1.0 * r - 4.2 * reach(r), 9 * r + 0.6 * reach(r)], r: [-42 * r + 8 * reach(r), 0, 0] } }), head(8 * pre - 5 * go, 0, 0), mand(20 * pre + 6 * go), ant(u, { amp: 2, back: 16 * pre + 14 * go }), abd(), face('open', 0.2, 0.5 * go));
      },
    },
    // fidget: a front leg hooks a feeler down and draws it through the jaws
    idle_groom: { seconds: 2.8, pose: (t, u, { stand, head, mand, ant, face, abd }) => { const on = K(u, [[0, 0], [0.16, 1], [0.78, 1], [0.94, 0]]); const rub = osc(u, 5) * win(u, 0.18, 0.76, 0.06); return merge(stand([-0.6 * on, 0.4 * on, 0.3 * on], [-3 * on, -2 * on, 0], { '1L': { p: [-6.5 * on, (-1.5 + 0.9 * rub) * on, (10.5 + 1.6 * rub) * on], r: [-40 * on, 0, 20 * on] } }), head((6 + 2 * rub) * on, 8 * on, 10 * on), mand(10 * on + 6 * Math.abs(rub)), ant(u, { amp: 4 * (1 - on) }), { antL1: { r: [(26 + 5 * rub) * on, 0, 0] }, antL2: { r: [(26 + 6 * rub) * on, 0, 0] }, antL3: { r: [14 * on, 0, 0] } }, abd(osc(u, 1)), face(on > 0.6 ? 'shut' : 'open')); } },
    // fidget: the sacs swell, slosh and gurgle; it shudders and looks pleased
    idle_brew: { seconds: 2.6, pose: (t, u, { stand, head, mand, ant, face, abd }) => { const on = K(u, [[0, 0], [0.24, 1], [0.6, 1], [0.8, 0]]); const sh = Math.sin(TAU * 13 * u) * win(u, 0.26, 0.62, 0.06); return merge(stand([0.12 * sh, 0, -0.9 * on], [2 * on, 1.2 * sh, 0]), head(-5 * on, 0, 1.5 * sh), mand(7 * on), ant(u, { amp: 5, n: 4, back: 8 * on }), abd(2 * on), sacs(u, 3.4 * on, 4 * on, 3), face(on > 0.55 ? 'happy' : 'open', 0, 0.5 * on)); } },
  },
});

export default rigDef({ joints: rig.joints, clips: rig.clips });
