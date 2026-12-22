// Tidalfang's rig: the sea dragon pup, on two feet with a body that lies in a loop behind it. The model is a sculpt (sculpt/tidalfang.mjs) with
// its own skin weights; the engine is Budwing's drake() with two legs, no wings and a pair of arms. It moves as if the air were water: a
// ripple always running down the loop, the sail leaning after it like a rudder, the ears paddling; the drops bob round it and fly when it shakes.
import { EYES, J, LEG, TAIL_JOINTS } from '../sculpt/tidalfang.mjs';
import { drake, lying, wrapped } from './budwing.mjs';
import { K, TAU, merge, osc, rigDef, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser } from './lib/kit.mjs';

const SIDES = ['L', 'R'];
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);
/** The loop lies on the ground: a small ripple along it, the fern at the tip curling and uncurling. */
const tail = (u, { amp = 4, c = 1, lift = 0, curl = 0 } = {}) => merge(wave(tails, u, { cycles: c, lag: 0.12, amp: [0, 0, 0.17 * amp], grow: 0.3 }), { tail1: { r: [0.1 * lift, 0, 0] }, tail7: { r: [0, 1.1 * amp * osc(u, c, -0.7), 0.3 * curl] }, tail8: { r: [0, 2.2 * amp * osc(u, c, -0.85) + curl, 0] } });
const D = drake({
  J, LEG, E: EYES, tailN: TAIL_JOINTS, tail, phase: (n) => (n === 'BL' ? 0 : 0.5), z0: 0.3, sink: 4.4, step: 2.7, foot: 2.4, trot: 0.68, leap: 2.8, rear: 8, roar: 24, quick: 1, tailAmp: 4,
  extra: [{ name: 'sail', parent: 'tail1', at: J.sail }, { name: 'sail2', parent: 'sail', at: J.sail2 }, ...SIDES.map((s) => ({ name: `ear${s}`, parent: 'head', at: J.ear[s] })), { name: 'drops1', parent: 'root', at: J.drops[0] }, { name: 'drops2', parent: 'root', at: J.drops[1] },
    ...SIDES.flatMap((s) => [{ name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }])],
});
const { eyes, jaw, stand } = D;
const { arm, arms } = armPoser(J, {
  open: [[0.9, 0.0, -0.2], [0.75, -0.4, 0.5]], back: [[0.6, 0.65, -0.4], [0.4, -0.6, 0.3]], strike: [[0.25, -0.95, 0.15], [-0.1, -1, 0.1]], raise: [[0.8, -0.25, 0.5], [0.4, -0.3, 0.9]],
  ward: [[0.5, -0.8, 0.0], [-0.5, -0.45, 0.75]], limp: [[0.5, -0.6, -0.6], [0.2, -0.95, -0.2]], paddle: [[0.75, -0.55, -0.35], [0.3, -0.9, 0.2]],
});
/** Sail (its `lean` to the side, `flare` up), ears (`e` flung out, minus laid back) and the drops (`fly` how far they are thrown, `d` their size). */
const water = (u, { g = 1, c = 2, lean = 0, flare = 0, e = 0, fly = 0, d = 1 } = {}) => ({
  sail: { r: [1.6 * g * osc(u, c, 0.1) - 0.5 * flare, 2.2 * g * osc(u, c, 0.3) + lean, 0], s: 1 + 0.004 * flare }, sail2: { r: [2.4 * g * osc(u, c, -0.05) - 0.6 * flare, 3.4 * g * osc(u, c, 0.14) + 0.8 * lean, 0] },
  earL: { r: [0, -e - 4 * g * osc(u, c, 0.2), -0.6 * e] }, earR: { r: [0, e + 4 * g * osc(u, c, 0.2), 0.6 * e] },
  drops1: { p: [-2.4 * fly, 0, 0.7 * osc(u, 1) + 1.8 * fly], r: [0, 0, 5 * osc(u, 1, 0.3)], s: d * (1 + 0.12 * fly) }, drops2: { p: [2.4 * fly, 0, 0.7 * osc(u, 1, 0.5) + 1.8 * fly], r: [0, 0, -5 * osc(u, 1)], s: d * (1 + 0.12 * fly) },
});
const hands = (u, k = 1) => ({ handL: { r: [7 * k * osc(u, 2, 0.1), 0, 5 * k * osc(u, 1)] }, handR: { r: [-7 * k * osc(u, 2, 0.35), 0, 5 * k * osc(u, 1, 0.4)] } });
const hop = (u) => win(u, 0.2, 0.9, 0.12);

const layers = {
  idle: (t, u) => merge(arm('L', u, [[0, 'guard']], [0.05 * osc(u, 1), 0, 0.1 * osc(u, 2, 0.15)]), arm('R', u, [[0, 'guard']], [0.05 * osc(u, 1, 0.3), 0, 0.1 * osc(u, 2, 0.4)]), hands(u), water(u)),
  walk: (t, u) => merge(arm('L', u, [[0, 'paddle']], [0, -0.35 * osc(u, 1), 0]), arm('R', u, [[0, 'paddle']], [0, 0.35 * osc(u, 1), 0]), hands(u), water(u, { g: 1.5, e: -6, lean: 4 * osc(u, 1) }), { head: { r: [0, 2.5 * osc(u, 1, 0.3), 0] } }),
  idle_look: (t, u) => merge(arms(0, [[0, 'guard']], [-0.05, 0, 0.18 * hop(u)]), hands(u), water(u, { e: 14 * win(u, 0.1, 0.86, 0.1) })),
  windup: (t, u) => merge(arm('R', u, [[0, 'guard'], [0.85, 'back']]), arm('L', u, [[0, 'guard'], [0.85, 'ward']]), water(u, { g: 0.4, c: 1, e: -14 * smooth(u), flare: 6 * smooth(u) })),
  lunge: (t, u) => { const h = win(u, 0.2, 0.7, 0.15); return merge(arm('R', u, [[0, 'back'], [0.08, 'back'], [0.38, 'strike'], [0.62, 'strike'], [1, 'guard']]), arm('L', u, [[0, 'ward'], [0.36, 'back'], [0.62, 'back'], [1, 'guard']]), { chest: { r: [0, 0, 14 * h] }, head: { r: [0, 0, -11 * h] } }, water(u, { g: 0.6, c: 1, e: 10 * h, flare: 12 * h, lean: -5 * h, fly: 0.5 * h })); },
  hurt: (t, u) => merge(arms(K(u, [[0, 0], [0.18, 1], [0.6, 0.8], [1, 0.4]]), [[0, 'guard'], [1, 'open']]), water(u, { g: 2, e: -18 * win(u, 0, 1.2, 0.15), lean: 6, fly: 0.8 * win(u, 0.05, 0.9, 0.2) })),
  recoil: (t, u) => merge(arms(K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]), [[0, 'guard'], [1, 'ward']]), water(u, { c: 1, e: -16 * win(u, 0.05, 0.95, 0.3) })),
  faint: (t, u) => { const d = smooth((u - 0.2) / 0.6); return merge(arms(u, [[0, 'guard'], [0.14, 'open'], [0.72, 'limp']]), water(u, { g: 1 - d, e: -20 * d, lean: 9 * d, d: 1 - 0.999 * smooth((u - 0.3) / 0.5) }), { drops1: { p: [0, 0, -9 * d] }, drops2: { p: [0, 0, -9 * d] } }); },
  celebrate: (t, u) => merge(arms(u, [[0, 'guard'], [0.16, 'ward'], [0.38, 'raise'], [0.82, 'raise'], [1, 'guard']]), water(u, { g: 1.5, c: 3, e: 16 * hop(u), flare: 14 * hop(u), fly: 0.9 * hop(u) })),
  enter: (t, u) => merge(arms(u, [[0, 'ward'], [0.3, 'ward'], [0.62, 'open'], [1, 'guard']]), water(u, { c: 1, e: 12 * win(u, 0.4, 0.98, 0.16), fly: win(u, 0, 0.7, 0.2), flare: 8 * win(u, 0.4, 0.98, 0.16) })),
  exit: (t, u) => merge(arms(u, [[0, 'guard'], [0.5, 'ward']]), water(u, { c: 1, e: -8 * win(u, 0, 1.2, 0.38) })),
};
const fidgets = {
  // fidget: it shakes itself dry from the ears down, and the drops go everywhere
  idle_shake: {
    seconds: 1.8,
    pose: (t, u) => {
      const on = win(u, 0.12, 0.72, 0.08); const sh = osc(u, 9) * on; const s2 = osc(u, 9, -0.14) * on; const fly = K(u, [[0.1, 0], [0.36, 1], [0.66, 1], [0.95, 0]]);
      return merge(stand([0, 0, -0.9 * on]), { body: { r: [0, 0, -3 * sh] }, chest: { r: [3 * on, 0, 5 * s2] }, head: { r: [4 * on, 7 * sh, 17 * sh] } }, eyes(on > 0.3 ? 'shut' : 'open', blinks(u, [[0.8, 0.88]])), jaw(1), tail(u, { amp: 6, c: 3 }), arms(on, [[0, 'guard'], [1, 'open']], [0, 0, 0.12 * s2]),
        water(u, { g: 0.5, fly: 1.7 * fly, lean: 9 * s2, e: 10 * on }), { earL: { r: [0, 16 * s2, 0] }, earR: { r: [0, 16 * s2, 0] } });
    },
  },
  // fidget: it turns round to its own sail and runs its nose along the edge, very pleased with it
  idle_preen: {
    seconds: 3.2,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.18, 1], [0.76, 1], [0.95, 0]]); const w = osc(u, 3, -0.1) * on;
      return merge(stand([0.5 * on, 0.2 * on, 0], [0, 1.5 * on, 3 * on]), { chest: { r: [-3 * on, 5 * on, 17 * on] }, head: { r: [-6 * on + 4 * w, 8 * on, 36 * on] } }, eyes(win(u, 0.32, 0.7, 0.03) > 0.5 ? 'happy' : 'open', blinks(u, [[0.24, 0.28]])), jaw(2 + 2 * w), tail(u, { amp: 5, curl: 10 * on }),
        water(u, { lean: -9 * on, flare: 4 * on, e: 8 * on }), arm('L', u, [[0, 'guard'], [0.2, 'open'], [0.74, 'open'], [0.95, 'guard']]), arm('R', u, [[0, 'guard'], [0.2, 'paddle'], [0.74, 'paddle'], [0.95, 'guard']]), hands(u));
    },
  },
};
export default rigDef({ joints: D.joints, clips: wrapped({ ...D.layered(layers), ...fidgets }, lying(J.tail[0])) });
