// Rexaloft's rig: the grown wyvern, upright on two legs. The model is a sculpt (sculpt/rexaloft.mjs) with its own skin weights; the engine is
// Budwing's drake() with two legs and a pair of arms on top. It is a duellist: still, weight low, claws loose; the ruff opens when something
// takes its interest, the wings hang like a cloak until they snap out, and the tail keeps its hoop over the head like a scorpion's.
import { EYES, J, LEG, TAIL_JOINTS } from '../sculpt/rexaloft.mjs';
import { drake } from './budwing.mjs';
import { K, TAU, merge, osc, rigDef, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser } from './lib/kit.mjs';

const SIDES = ['L', 'R'];
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);
/** The hoop: it sways as one piece with a small lag, `lift` draws it back and up (it strikes over the head when that goes negative). */
const tail = (u, { amp = 4, c = 1, lift = 0, curl = 0 } = {}) => merge(wave(tails, u, { cycles: c, lag: 0.09, amp: [0.16 * amp, 0.22 * amp, 0.12 * amp], grow: 0.25 }), Object.fromEntries(tails.slice(3).map((n, i) => [n, { r: [-lift * (0.12 + 0.05 * i), curl * 0.3, 0] }])));
const D = drake({
  J, LEG, E: EYES, happy: false, tailN: TAIL_JOINTS, tail, phase: (n) => (n === 'BL' ? 0 : 0.5), z0: 0.35, sink: 5.0, step: 3.2, foot: 2.6, trot: 0.86, leap: 3.0, rear: 9, roar: 28, flap: 9, wingK: 0.75, quick: 0.2, tailAmp: 4,
  extra: [{ name: 'ruff', parent: 'head', at: J.ruff }, ...SIDES.flatMap((s) => [{ name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }])],
});
const { eyes, jaw, stand, wings } = D;
const { arm, arms } = armPoser(J, {
  open: [[0.85, 0.05, -0.4], [0.6, -0.65, 0.2]], back: [[0.6, 0.7, -0.35], [0.4, -0.65, 0.15]], strike: [[0.25, -0.95, 0.15], [-0.15, -1, 0.05]], raise: [[0.85, -0.2, 0.35], [0.5, -0.35, 0.8]],
  ward: [[0.5, -0.82, 0.0], [-0.5, -0.5, 0.7]], limp: [[0.45, -0.6, -0.7], [0.15, -0.95, -0.3]], fly: [[0.45, 0.25, -0.85], [0.1, -0.35, -0.95]], offer: [[0.5, -0.75, -0.3], [0.0, -0.9, 0.35]],
});
/** The ruff: `open` flares it forward and wide, below 0 it lies back; it trembles with `z`. */
const ruff = (u, open = 0, z = 0) => ({ ruff: { r: [-9 * open + 1.5 * osc(u, 2, 0.2), 0, 0], s: 1 + 0.1 * open + 0.02 * osc(u, 2) + 0.03 * z * Math.sin(TAU * 12 * u) } });
const hands = (u, k = 1) => ({ handL: { r: [5 * k * osc(u, 2, 0.1), 0, 3 * k * osc(u, 1)] }, handR: { r: [-5 * k * osc(u, 2, 0.35), 0, 3 * k * osc(u, 1, 0.4)] } });

const layers = {
  idle: (t, u) => merge(arm('L', u, [[0, 'guard']], [0.03 * osc(u, 1), 0, 0.06 * osc(u, 2, 0.15)]), arm('R', u, [[0, 'guard']], [0.03 * osc(u, 1, 0.3), 0, 0.06 * osc(u, 2, 0.4)]), hands(u), ruff(u, 0.2 * win(u, 0.2, 0.55, 0.06))),
  walk: (t, u) => merge(arm('L', u, [[0, 'guard']], [0, -0.28 * osc(u, 1), 0]), arm('R', u, [[0, 'guard']], [0, 0.28 * osc(u, 1), 0]), hands(u), ruff(u, -0.3), { chest: { r: [3, 0, 0] }, head: { r: [-3, 0, 0] } }),
  idle_look: (t, u) => merge(arms(0, [[0, 'guard']], [0.05, 0, 0.14 * win(u, 0.1, 0.9, 0.1)]), hands(u), ruff(u, win(u, 0.1, 0.86, 0.1))),
  windup: (t, u) => merge(arm('R', u, [[0, 'guard'], [0.85, 'back']]), arm('L', u, [[0, 'guard'], [0.85, 'offer']]), ruff(u, -0.6 * smooth(u))),
  lunge: (t, u) => { const h = win(u, 0.2, 0.7, 0.15); return merge(arm('R', u, [[0, 'back'], [0.08, 'back'], [0.38, 'strike'], [0.62, 'strike'], [1, 'guard']]), arm('L', u, [[0, 'offer'], [0.36, 'back'], [0.62, 'back'], [1, 'guard']]), { chest: { r: [0, 0, 16 * h] }, head: { r: [0, 0, -13 * h] }, handR: { s: 1 + 0.16 * h, r: [-16 * h, 0, 0] } }, ruff(u, h)); },
  hurt: (t, u) => merge(arms(K(u, [[0, 0], [0.18, 1], [0.6, 0.8], [1, 0.4]]), [[0, 'guard'], [1, 'open']]), ruff(u, -1)),
  recoil: (t, u) => merge(arms(K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]), [[0, 'guard'], [1, 'ward']]), ruff(u, -0.6)),
  faint: (t, u) => merge(arms(u, [[0, 'guard'], [0.14, 'open'], [0.72, 'limp']]), ruff(u, -1.6 * smooth(u * 1.4)), { wingL: { r: [0, -9 * smooth((u - 0.2) / 0.4), 0] }, wingR: { r: [0, 9 * smooth((u - 0.2) / 0.4), 0] } }, Object.fromEntries(tails.slice(3).map((n) => [n, { r: [-5 * smooth((u - 0.2) / 0.6), 0, 0] }]))),
  celebrate: (t, u) => { const k = win(u, 0.2, 0.92, 0.12); return merge(arms(u, [[0, 'guard'], [0.16, 'ward'], [0.38, 'raise'], [0.82, 'raise'], [1, 'guard']]), ruff(u, 1.6 * k, k)); },
  enter: (t, u) => merge(arms(u, [[0, 'ward'], [0.3, 'ward'], [0.62, 'open'], [1, 'guard']]), ruff(u, 1.4 * win(u, 0.4, 0.98, 0.16))),
  exit: (t, u) => merge(arms(u, [[0, 'guard'], [0.5, 'ward']]), ruff(u, -0.5)),
};
const fidgets = {
  // fidget: the ruff flares to its full width and shivers, the wings half open behind it, a hiss: come closer if you dare
  idle_display: {
    seconds: 2.8,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.18, 1], [0.72, 1], [0.93, 0]]);
      return merge(stand([0, -0.3 * on, -0.7 * on], [2 * on, 0, 0]), { chest: { r: [5 * on, 0, 1.2 * osc(u, 3) * on] }, head: { r: [-6 * on, 0, 4 * osc(u, 2) * on] } }, eyes('open', 0.25 * on + blinks(u, [[0.86, 0.9]])), jaw(17 * on + 2 * osc(u, 14) * on),
        wings(u, { g: 1.5, up: 24 * on, back: -8 * on }), tail(u, { amp: 4, c: 2, lift: 14 * on }), ruff(u, 2 * on, on), arms(u, [[0, 'guard'], [0.2, 'open'], [0.72, 'open'], [0.94, 'guard']]), hands(u));
    },
  },
  // fidget: it rolls its shoulders, throws the wings wide and draws them round itself again
  idle_stretch: {
    seconds: 3,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.26, 1], [0.56, 1], [0.8, -0.35], [0.96, 0]]); const o = Math.max(0, on);
      return merge(stand([0, 0, 0.15 * o], [-2 * o, 0, 0]), { chest: { r: [-7 * o, 3 * osc(u, 2) * o, 0] }, head: { r: [-3 * o, 0, 0] } }, eyes(o > 0.8 ? 'shut' : 'open', o), jaw(8 * win(u, 0.24, 0.5, 0.06)),
        wings(u, { g: 1, up: 34 * o, back: -10 * o + 10 * Math.max(0, -on) }), tail(u, { amp: 4 }), ruff(u, -0.5 * o), arms(u, [[0, 'guard'], [0.26, 'raise'], [0.56, 'raise'], [0.8, 'ward'], [0.97, 'guard']]), hands(u));
    },
  },
};
/** In the air: the folded wings opened flat, the body stretched out ahead of them, the hoop trailing. */
const fly0 = D.fly({ seconds: 1.7, up: 26, down: 26, pitch: 24, tuck: 46, open: -30, tip: 74 });
const fly = { ...fly0, pose: (t, u) => merge(fly0.pose(t, u), arms(0, [[0, 'fly']], [0, 0.05 * osc(u, 2), 0]), ruff(u, -0.8), Object.fromEntries(tails.slice(2).map((n) => [n, { r: [-5, 0, 0] }]))) };
export default rigDef({ joints: D.joints, clips: { ...D.layered(layers), ...fidgets, fly } });
