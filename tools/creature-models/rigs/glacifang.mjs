// Glacifang's rig: the frost hatchling, four sturdy feet, a head too heavy for it and a tail like a flail. The model is a sculpt
// (sculpt/glacifang.mjs) with its own skin weights; the engine is Budwing's drake(). It prowls: low, stiff-legged, very sure of itself, until
// it sneezes. Bubbles of frost come off its breath (puff1, puff2: drawn into the mouth when not in use).
import { EYES, J, LEG, PUFF, TAIL_JOINTS } from '../sculpt/glacifang.mjs';
import { drake } from './budwing.mjs';
import { HIDE, K, merge, osc, rigDef, shake, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';

const D = drake({
  J, LEG, E: EYES, tailN: TAIL_JOINTS, z0: 0.35, sink: 4.4, step: 2.8, foot: 2.2, trot: 0.74, leap: 3.6, rear: 15, roar: 26, flap: 13, wingK: 0.42, quick: 0.7, tailAmp: 4.2,
  extra: [1, 2].map((i) => ({ name: `puff${i}`, parent: 'head', at: PUFF, scale: HIDE })),
});
const { eyes, jaw, stand, tail, wings } = D;
/** A breath of frost: out of the mouth from share a to b of the clip, growing, drifting up and gone. */
export const frost = (u, spans, k = 1) => Object.fromEntries([1, 2].map((i) => {
  let q = { s: HIDE }; spans.forEach(([a, b], n) => { const v = (u - a - (i === 2 ? 0.12 * (b - a) : 0)) / (b - a); if (v > 0 && v < 1 && (n + i) % 3 !== 0) q = { s: Math.max(HIDE, k * Math.min(1, v * 3) * (1 - Math.max(0, (v - 0.6) / 0.4))), p: [0.8 * Math.sin(v * 5 + i), -3.8 * v * k, (0.9 * v * v - 0.4 * v) * k], r: [0, 30 * v, 0] }; }); return [`puff${i}`, q];
}));
const none = { puff1: { s: HIDE }, puff2: { s: HIDE } };

const layers = {
  idle: (t, u) => frost(u, [[0.08, 0.32], [0.56, 0.8]], 0.7), walk: () => none, idle_look: (t, u) => frost(u, [[0.3, 0.6]], 0.7), windup: () => none, lunge: (t, u) => frost(u, [[0.3, 0.95]], 0.9), hurt: () => none, recoil: () => none, faint: (t, u) => frost(u, [[0.6, 0.99]], 0.5),
  celebrate: (t, u) => frost(u, [[0.26, 0.9]], 1.2), enter: (t, u) => frost(u, [[0.5, 0.98]], 1), exit: () => none,
};
const fidgets = {
  // fidget: rears its head up and roars at the sky, a small roar, with a great deal of frost
  idle_roar: {
    seconds: 2.6,
    pose: (t, u) => {
      const g = win(u, 0.02, 0.26, 0.1); const k = K(u, [[0.18, 0], [0.32, 1], [0.68, 1], [0.86, 0]]); const z = osc(u, 26) * k;
      return merge(stand([0.05 * z, 0.5 * k, -0.7 * g - 0.4 * k], [3 * g - 4 * k, 0, 0]), { chest: { r: [3 * g - 5 * k, 0, 0.4 * z], s: [1 + 0.03 * k, 1, 1 + 0.03 * k] }, head: { r: [8 * g - 11 * k, 0, 1.1 * z] } }, jaw(27 * k + 1.5 * z), eyes(k > 0.55 ? 'shut' : 'open', 0.4 * g),
        wings(u, { g: 1.5, up: 30 * k, back: -9 * k }), tail(u, { amp: 4, c: 2, lift: 9 * k }), frost(u, [[0.3, 0.62], [0.52, 0.86]], 1.1));
    },
  },
  // fidget: it sniffs the ground, its nose tickles, and it sneezes itself backwards in a cloud
  idle_sneeze: {
    seconds: 2.8,
    pose: (t, u) => {
      const down = K(u, [[0, 0], [0.14, 1], [0.44, 1], [0.56, 0]]); const up = K(u, [[0.44, 0], [0.62, 1], [0.66, 0]]); const bang = win(u, 0.65, 0.8, 0.02); const sh = shake(Math.min(1, Math.max(0, (u - 0.8) / 0.16)), 3) * win(u, 0.8, 0.96, 0.02); const sn = osc(u, 11) * win(u, 0.16, 0.42, 0.04);
      return merge(stand([0, -0.5 * down + 1.6 * bang, -1.0 * down - 0.8 * bang], [3 * down - 2 * up, 0, 0]), { chest: { r: [5 * down - 4 * up + 3 * bang, 0, 0] }, head: { r: [6 * down + 1.2 * sn - 10 * up - 1 * bang, 8 * sh, 5 * down * osc(u, 2) + 12 * sh] } }, jaw(9 * up + 17 * bang), eyes(up > 0.5 || bang > 0.1 || Math.abs(sh) > 0.1 ? 'shut' : 'open', Math.max(0.5 * up, blinks(u, [[0.3, 0.34]]))),
        wings(u, { g: 2, up: 8 * up + 24 * bang, back: 5 * down - 8 * bang }), tail(u, { amp: 4, lift: 5 * down + 9 * bang }), frost(u, [[0.65, 0.97]], 1.2));
    },
  },
};
export default rigDef({ joints: D.joints, clips: { ...D.layered(layers), ...fidgets } });
