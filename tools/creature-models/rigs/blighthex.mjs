// Blighthex's rig: a hulk on six legs that walks on its front knuckles. The model is a sculpt (sculpt/blighthex.mjs) with its own skin weights; the skeleton
// and the contract clips come from `bug()` (rigs/ironcarab.mjs), six feet planted by IK, everything slower and heavier than in Hexroach. Its forearms are its weapons: both
// go up and both come down. The sacs ride a joint each, the great one under the belly lags behind every step. Fidgets: `idle_flex` (up on its hind legs,
// talons spread, sacs swelling, a hiss), `idle_drum` (the talons of one hand drum on the ground, bored).
import { EYES, J, LEGS, MOUTH } from '../sculpt/blighthex.mjs';
import { K, TAU, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { sacs } from './hexroach.mjs';
import { bug } from './ironcarab.mjs';

const SIDES = ['L', 'R'];
const belly = (u, w, n = 1) => ({ belly: { r: [w * osc(u, n * 2, -0.2), 0, 0], s: [1 + 0.01 * w * osc(u, n * 2), 1, 1 + 0.012 * w * osc(u, n * 2, 0.5)] } });

const rig = bug({
  legs: LEGS, eyes: EYES, mouth: MOUTH, head: J.head, abdomen: J.abdomen, mand: J.mand, jaw: J.jaw, ant: J.ant, pivot: [0, 4, 12], drop: 4.6, rear: 0.9, walk: { A: 3.0, lift: 2.4, seconds: 0.85 },
  extra: [...SIDES.map((s) => ({ name: `sac${s}`, parent: 'abdomen', at: J.sac[s] })), { name: 'belly', parent: 'root', at: J.belly }],
  every: (name, t, u) => merge(name === 'idle_flex' ? null : sacs(u, 0, name === 'walk' ? 2 : name === 'hurt' || name === 'celebrate' ? 3 : 0.4, name === 'idle' ? 2 : 1), belly(u, name === 'walk' || name === 'celebrate' ? 3 : 0.8, name === 'idle' ? 2 : 1)),
  clips: {
    // battle: up on its hind legs, both forearms over its head
    windup: { seconds: 0.25, pose: (t, u, { stand, head, mand, ant, face, abd, sgn }) => { const w = smooth(u / 0.85); return merge(stand([0, 2.6 * w, 1.2 * w], [-17 * w, 0, 0], Object.fromEntries(SIDES.map((s) => [`1${s}`, { p: [sgn(s) * 2.0 * w, 0.5 * w, 19 * w], r: [-78 * w, 0, 0] }]))), head(13 * w), mand(15 * w, 14 * w), ant(u, { amp: 3, back: 18 * w }), abd(0, 3 * w), face('open', 0.12 * w, 0.7 * w)); } },
    // battle: both come down at once; they land at u = 0.4
    lunge: {
      seconds: 0.3,
      pose: (t, u, { stand, head, mand, ant, face, abd, sgn }) => {
        const pre = K(u, [[0, 1], [0.16, 1], [0.38, 0]]); const go = K(u, [[0.05, 0], [0.38, 1], [0.64, 1], [1, 0]]); const thud = win(u, 0.36, 0.7, 0.05);
        return merge(stand([0, 2.6 * pre - 3.8 * go, 1.2 * pre - 1.2 * thud], [-17 * pre + 6 * go, 0, 0], Object.fromEntries(SIDES.map((s) => [`1${s}`, { p: [sgn(s) * (2.0 * pre - 3.0 * go), 0.5 * pre - 6.0 * go, 19 * pre], r: [-78 * pre, 0, 0] }]))), head(13 * pre - 7 * go), mand(15 * pre + 9 * go, 14 * pre + 8 * go), ant(u, { amp: 2, back: 18 * pre + 12 * go }), abd(0, 3 * pre), face('open', 0.2, 0.7));
      },
    },
    // fidget: it rears, spreads its talons, and the sacs swell
    idle_flex: { seconds: 3, pose: (t, u, { stand, head, mand, ant, face, abd, sgn }) => { const on = K(u, [[0, 0], [0.2, 1], [0.7, 1], [0.88, 0]]); const sh = Math.sin(TAU * 15 * u) * win(u, 0.24, 0.68, 0.07); return merge(stand([0.1 * sh, 2.0 * on, 1.0 * on], [-13 * on, 0, 0], Object.fromEntries(SIDES.map((s) => [`1${s}`, { p: [sgn(s) * 4.0 * on, -1.0 * on, (11 + 0.5 * sh) * on], r: [-50 * on, 0, sgn(s) * -16 * on] }]))), head(7 * on, 0, 1.2 * sh), mand(14 * on + 2 * sh, 12 * on), ant(u, { amp: 6, n: 3, back: 8 * on }), abd(on), sacs(u, 2.6 * on, 3 * on, 3), face('open', 0.1 * on, 0.9 * on)); } },
    // fidget: one hand drums on the ground
    idle_drum: { seconds: 2.4, pose: (t, u, { stand, head, mand, ant, face, abd }) => { const on = K(u, [[0, 0], [0.12, 1], [0.8, 1], [0.94, 0]]); const beat = Math.max(0, Math.sin(TAU * 6 * u)) * win(u, 0.14, 0.78, 0.04); return merge(stand([-0.5 * on, 0, 0.1 * on], [0, -1.2 * on, 2 * on], { '1L': { p: [0.4 * on, -1.6 * on, 0.4 * on], r: [-20 * beat, 0, 0] } }), head(3 * on, 9 * on, 9 * on), mand(3 * on + 4 * beat), ant(u, { amp: 6 }), abd(osc(u, 1)), face('open', 0.4 * on)); } },
  },
});

export default rigDef({ joints: rig.joints, clips: rig.clips });
