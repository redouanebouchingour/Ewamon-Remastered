// Florasage's rig: the guardian of the grove. The model is a sculpt (sculpt/florasage.mjs) with its own skin weights; the engine is Budwing's
// drake(): four planted legs under a chest that stands upright, so it has arms as well. It is old and in no hurry: it breathes like a tree in
// the wind, the great wings open and settle, the long tail lies on the ground whatever the body above it does, and the sunflower at its end
// turns to the light and sometimes keeps it company.
import { EYES, J, LEG, TAIL_JOINTS } from '../sculpt/florasage.mjs';
import { drake, lying, wrapped } from './budwing.mjs';
import { K, TAU, merge, osc, rigDef, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser } from './lib/kit.mjs';

const SIDES = ['L', 'R'];
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);
/** The tail lies there: a slow swell runs down it, only its stalk rises and falls. */
const tail = (u, { amp = 4, c = 1, lift = 0, curl = 0 } = {}) => merge(wave(tails, u, { cycles: c, lag: 0.1, amp: [0, 0, 0.18 * amp], grow: 0.35 }), { tail8: { r: [0, 0.5 * amp * osc(u, c, -0.6), 0.6 * amp * osc(u, c, -0.8) + curl] }, tail1: { r: [0.12 * lift, 0, 0] } });
const D = drake({
  J, LEG, E: EYES, happy: false, tailN: TAIL_JOINTS, tail, z0: 0.25, sink: 3.4, step: 2.7, foot: 2.2, trot: 0.95, leap: 3.0, rear: 11, roar: 28, flap: 10, quick: 0, tailAmp: 4,
  extra: [{ name: 'flower', parent: 'tail8', at: J.flower }, ...SIDES.map((s) => ({ name: `twig${s}`, parent: 'head', at: J.twig[s] })), ...SIDES.flatMap((s) => [{ name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }])],
});
const { eyes, jaw, stand, wings } = D;

/** [upper arm, forearm] directions of the left arm; the right one mirrors. */
const { arm, arms } = armPoser(J, {
  open: [[0.85, -0.1, -0.35], [0.6, -0.6, 0.3]], back: [[0.6, 0.65, -0.4], [0.35, -0.6, 0.1]], strike: [[0.3, -0.95, 0.1], [-0.1, -1, 0.1]], raise: [[0.8, -0.2, 0.45], [0.35, -0.3, 0.9]],
  ward: [[0.5, -0.8, 0.0], [-0.55, -0.5, 0.65]], limp: [[0.4, -0.35, -0.85], [0.1, -0.6, -0.8]], offer: [[0.5, -0.7, -0.35], [0.1, -0.85, 0.5]], bless: [[0.65, -0.5, -0.1], [0.1, -0.5, 0.85]],
});
const flower = (u, g = 1, c = 1, k = 0, turn = 0) => ({ flower: { r: [3 * g * osc(u, c, -0.3), 5 * g * osc(u, c, -0.1) + turn, 0], s: 1 + k } });
const sway = (u, k = 1) => ({ handL: { r: [4 * k * osc(u, 2, 0.1), 0, 3 * k * osc(u, 1)] }, handR: { r: [-4 * k * osc(u, 2, 0.3), 0, 3 * k * osc(u, 1, 0.4)] } });
const G = (u) => K(u, [[0, 0], [0.18, 1], [0.6, 0.8], [1, 0.4]]);

const layers = {
  idle: (t, u) => merge(arm('L', u, [[0, 'guard']], [0.03 * osc(u, 1), 0, 0.06 * osc(u, 2, 0.15)]), arm('R', u, [[0, 'guard']], [0.03 * osc(u, 1, 0.3), 0, 0.06 * osc(u, 2, 0.4)]), sway(u), flower(u)),
  walk: (t, u) => merge(arm('L', u, [[0, 'guard']], [0, -0.22 * osc(u, 1), 0]), arm('R', u, [[0, 'guard']], [0, 0.22 * osc(u, 1), 0]), sway(u), flower(u, 1.5)),
  idle_look: (t, u) => merge(arms(0, [[0, 'guard']], [0.04, 0, 0.12 * win(u, 0.1, 0.9, 0.1)]), sway(u), flower(u)),
  windup: (t, u) => merge(arm('R', u, [[0, 'guard'], [0.85, 'back']]), arm('L', u, [[0, 'guard'], [0.85, 'offer']]), flower(u, 0.5)),
  lunge: (t, u) => merge(arm('R', u, [[0, 'back'], [0.08, 'back'], [0.38, 'strike'], [0.62, 'strike'], [1, 'guard']]), arm('L', u, [[0, 'offer'], [0.36, 'back'], [0.62, 'back'], [1, 'guard']]), { handR: { s: 1 + 0.15 * win(u, 0.2, 0.7, 0.15), r: [-14 * win(u, 0.2, 0.7, 0.15), 0, 0] } }, flower(u, 2)),
  hurt: (t, u) => merge(arms(G(u), [[0, 'guard'], [1, 'open']]), flower(u, 2.4, 2)),
  recoil: (t, u) => merge(arms(K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]), [[0, 'guard'], [1, 'ward']]), flower(u, 1.2)),
  faint: (t, u) => merge(arms(u, [[0, 'guard'], [0.14, 'open'], [0.72, 'limp']]), flower(u, 1, 1, -0.06 * u, 0), { tail8: { r: [16 * K(u, [[0.2, 0], [0.9, 1]]), 0, 0] } }),
  celebrate: (t, u) => merge(arms(u, [[0, 'guard'], [0.16, 'ward'], [0.38, 'raise'], [0.82, 'raise'], [1, 'guard']]), flower(u, 1, 2, 0.12 * win(u, 0.2, 0.9, 0.12), 40 * Math.sin(TAU * u) * win(u, 0.1, 0.95, 0.1))),
  enter: (t, u) => merge(arms(u, [[0, 'ward'], [0.3, 'ward'], [0.62, 'open'], [1, 'guard']]), flower(u, 2)),
  exit: (t, u) => merge(arms(u, [[0, 'guard'], [0.5, 'ward']]), flower(u)),
};
const fidgets = {
  // fidget: it turns its palms up and basks: wings wide to the sun, the sunflower opening and wheeling slowly
  idle_bask: {
    seconds: 3.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.2, 1], [0.76, 1], [0.95, 0]]);
      return merge(stand([0, 0, 0.12 * on * osc(u, 2)], [-0.8 * on, 0, 0]), { chest: { r: [-7 * on, 0, 2 * osc(u, 1) * on], s: [1 + 0.02 * on, 1, 1 + 0.02 * on] }, head: { r: [-4 * on, 0, 0] } }, eyes(win(u, 0.22, 0.72, 0.03) > 0.5 ? 'shut' : 'open', blinks(u, [[0.87, 0.9]])), jaw(1.5 * on),
        wings(u, { g: 2.5, up: 15 * on, back: -10 * on }), tail(u, { amp: 4 }), flower(u, 0.6, 1, 0.16 * on, 60 * Math.sin(TAU * u) * on), arms(u, [[0, 'guard'], [0.22, 'bless'], [0.74, 'bless'], [0.95, 'guard']], [0, 0, 0.05 * osc(u, 2) * on]));
    },
  },
  // fidget: the sunflower leans over to it, and it bends down to smell it
  idle_sniff: {
    seconds: 3,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.18, 1], [0.76, 1], [0.95, 0]]); const sn = osc(u, 9) * win(u, 0.3, 0.6, 0.05);
      return merge(stand([-0.7 * on, -0.3 * on, -0.3 * on], [1 * on, 0, 0]), { chest: { r: [5 * on, -5 * on, -16 * on] }, head: { r: [5 * on + 1.4 * sn, -4 * on, -20 * on] } }, eyes(win(u, 0.34, 0.66, 0.03) > 0.5 ? 'shut' : 'open', blinks(u, [[0.86, 0.9]])), jaw(0.6),
        wings(u, { g: 2, up: 4 * on, back: 6 * on }), tail(u, { amp: 2 }), { tail7: { r: [0, 7 * on, 0] }, tail8: { r: [-3 * on, 11 * on, 0] } }, flower(u, 0.8, 2, 0.08 * on, 0), arm('R', u, [[0, 'guard'], [0.2, 'offer'], [0.74, 'offer'], [0.95, 'guard']]), arm('L', u, [[0, 'guard']]), sway(u));
    },
  },
};

export default rigDef({ joints: D.joints, clips: wrapped({ ...D.layered(layers), ...fidgets }, lying(J.tail[0])) });
