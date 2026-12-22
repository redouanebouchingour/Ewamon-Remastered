// Scalewisp's rig: the wyvern hatchling, two strong legs under a body hung between a big head and a long tail. The model is a sculpt
// (sculpt/scalewisp.mjs) with its own skin weights; the engine is Budwing's drake(), here with two legs. It is all nerves and wings: it hops
// from foot to foot, the wings too big for it never quite still, the tail's frond answering the head.
import { EYES, J, LEG, TAIL_JOINTS } from '../sculpt/scalewisp.mjs';
import { drake } from './budwing.mjs';
import { K, TAU, merge, osc, rigDef, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';

const D = drake({ J, LEG, E: EYES, tailN: TAIL_JOINTS, phase: (n) => (n === 'BL' ? 0 : 0.5), z0: 0.35, sink: 4.4, step: 2.9, foot: 2.6, trot: 0.62, leap: 3.2, rear: 13, roar: 26, flap: 14, wingK: 0.4, quick: 1, tailAmp: 4.5 });
const { eyes, jaw, stand, tail, wings } = D;
const hop = (u, u0, u1) => Math.sin(Math.PI * Math.min(1, Math.max(0, (u - u0) / (u1 - u0))));
const all = (p, r = [0, 0, 0]) => ({ BL: { p, r }, BR: { p, r } });

const layers = {
  // the bird's walk: the head leads, the tail swings against the hips
  walk: (t, u) => ({ head: { r: [-3 * osc(u, 2, 0.1), 0, 0], p: [0, -0.5 * osc(u, 2, 0.05), 0] }, body: { r: [0, 3 * osc(u, 1, 0.22), 0] } }),
};
const fidgets = {
  // fidget: one wing stretched right up, then the other, like a cat its legs; a shiver through both
  idle_stretch: {
    seconds: 3.2,
    pose: (t, u) => {
      const l = win(u, 0.06, 0.4, 0.1); const r = win(u, 0.38, 0.72, 0.1); const sh = Math.sin(TAU * 10 * u) * win(u, 0.74, 0.92, 0.05);
      return merge(stand([0.8 * (r - l), 0, -0.5 * (l + r)], [0, -4 * (r - l), 0]), { chest: { r: [2 * (l + r), 5 * (l - r), 0] }, head: { r: [-5 * (l + r), 4 * (r - l) + 5 * sh, 16 * (l - r)] } }, eyes(Math.max(l, r) > 0.75 || Math.abs(sh) > 0.25 ? 'shut' : 'open', Math.max(l, r)), jaw(9 * win(u, 0.14, 0.34, 0.06)),
        wings(u, { g: 1.5 }), { wingL: { r: [0, -26 * l + 10 * r - 6 * sh, -10 * l] }, wing2L: { r: [0, -20 * l + 8 * r - 9 * sh, -12 * l] }, wingR: { r: [0, 26 * r - 10 * l + 6 * sh, 10 * r] }, wing2R: { r: [0, 20 * r - 8 * l + 9 * sh, 12 * r] } }, tail(u, { amp: 4, lift: 5 * (l + r), curl: 5 * (l - r) }));
    },
  },
  // fidget: practice: three wild wing beats, a real hop with the last one, and a proud look round
  idle_hop: {
    seconds: 2.4,
    pose: (t, u) => {
      const on = win(u, 0.05, 0.62, 0.06); const c = win(u, 0.04, 0.4, 0.1); const h = hop(u, 0.4, 0.62); const land = win(u, 0.6, 0.76, 0.06); const z = 4.6 * h;
      return merge(stand([0, 0, -1.6 * c - 1.8 * land + z], [4 * c - 7 * h, 0, 0], all([0, 0.5 * h, 0.9 * z], [26 * h, 0, 0])), { chest: { r: [2 * c - 4 * h + 4 * land, 0, 0] }, head: { r: [3 * c - 4 * h + 6 * land - 6 * win(u, 0.76, 0.94, 0.06), 0, 14 * win(u, 0.76, 0.96, 0.07)] } }, eyes(land > 0.5 ? 'shut' : u > 0.78 && u < 0.92 ? 'happy' : 'open', 0.3 * c), jaw(12 * h + 6 * win(u, 0.76, 0.94, 0.06)),
        wings(u, { g: 0, up: on * 26 * Math.sin(TAU * 6.5 * u) + 14 * land }), tail(u, { amp: 4, c: 2, lift: 10 * c - 8 * h }));
    },
  },
};
export default rigDef({ joints: D.joints, clips: { ...D.layered(layers), ...fidgets } });
