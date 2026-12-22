// Blizzraak's rig: Glacifang grown into a walking glacier. The model is a sculpt (sculpt/blizzraak.mjs) with its own skin weights; the engine is
// Budwing's drake(). Everything takes it longer: the feet come down one after the other with their full weight, the wings creak open, the tail
// drags its blade along the ground and lifts it when it means business. The jaw never quite shuts and its breath freezes in front of it.
import { EYES, J, LEG, PUFF, TAIL_JOINTS } from '../sculpt/blizzraak.mjs';
import { drake, lying, wrapped } from './budwing.mjs';
import { frost } from './glacifang.mjs';
import { HIDE, K, merge, osc, rigDef, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';

const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);
/** The tail lies round behind it; `lift` raises the blade at its end, `curl` leans it over to the front. */
const tail = (u, { amp = 3, c = 1, lift = 0, curl = 0 } = {}) => merge(wave(tails, u, { cycles: c, lag: 0.1, amp: [0, 0, 0.14 * amp], grow: 0.25 }), { tail1: { r: [0.05 * lift, 0, 0] }, tail7: { r: [-0.25 * lift, 0, 0] }, tail8: { r: [0.5 * lift + 0.5 * amp * osc(u, c, -0.7), 0.6 * amp * osc(u, c, -0.8) + curl, 0] } });
const PH = { BL: 0, FL: 0.25, BR: 0.5, FR: 0.75 };
const D = drake({
  J, LEG, E: EYES, happy: false, tailN: TAIL_JOINTS, tail, phase: (n) => PH[n], z0: 0.4, sink: 4.8, step: 3.1, foot: 2.3, trot: 1.1, leap: 3.8, rear: 13, roar: 30, flap: 9, wingK: 0.45, quick: 0, tailAmp: 3,
  extra: [1, 2].map((i) => ({ name: `puff${i}`, parent: 'head', at: PUFF, scale: HIDE })),
});
const { eyes, jaw, stand, wings } = D;
const none = { puff1: { s: HIDE }, puff2: { s: HIDE } };
const ajar = jaw(7);

const layers = {
  idle: (t, u) => merge(ajar, frost(u, [[0.1, 0.34], [0.58, 0.82]], 0.9)), walk: (t, u) => merge(ajar, none, { head: { r: [-3 * osc(u, 2, 0.1), 0, 0] }, body: { r: [0, 1.6 * osc(u, 1, 0.1), 0] } }), idle_look: (t, u) => merge(ajar, frost(u, [[0.3, 0.6]], 0.9)),
  windup: () => merge(ajar, none), lunge: (t, u) => frost(u, [[0.3, 0.95]], 1), hurt: () => none, recoil: () => none, faint: (t, u) => frost(u, [[0.6, 0.99]], 0.7), celebrate: (t, u) => frost(u, [[0.26, 0.9]], 1.1), enter: (t, u) => merge(jaw(5 * u), frost(u, [[0.5, 0.98]], 1.2)), exit: () => none,
};
const fidgets = {
  // fidget: braced on all fours it roars, wings flung wide, the blade of the tail standing straight up, a cloud of frost before it
  idle_roar: {
    seconds: 2.8,
    pose: (t, u) => {
      const g = win(u, 0.02, 0.26, 0.1); const k = K(u, [[0.18, 0], [0.32, 1], [0.7, 1], [0.87, 0]]); const z = osc(u, 28) * k;
      return merge(stand([0.05 * z, 0.7 * k, -0.9 * g - 0.7 * k], [2 * g - 3 * k, 0, 0]), { chest: { r: [3 * g - 5 * k, 0, 0.4 * z], s: [1 + 0.03 * k, 1, 1 + 0.03 * k] }, head: { r: [8 * g - 10 * k, 0, 1.1 * z] } }, jaw(7 + 27 * k + 1.5 * z), eyes('open', 0.4 * g),
        wings(u, { g: 1, up: 34 * k, back: -9 * k }), tail(u, { amp: 3, c: 2, lift: 12 * k }), frost(u, [[0.3, 0.62], [0.52, 0.86]], 1.1));
    },
  },
  // fidget: it shakes the loose ice off its armour, slowly, from the shoulders back
  idle_shake: {
    seconds: 2.2,
    pose: (t, u) => {
      const on = win(u, 0.12, 0.76, 0.12); const a = osc(u, 5) * on; const b = osc(u, 5, -0.12) * on; const c = osc(u, 5, -0.22) * on;
      return merge(stand([0, 0, -0.9 * on], [0, 2.5 * c, 0]), { body: { r: [0, 3 * c, 0] }, chest: { r: [2 * on, 5 * b, 2 * b] }, head: { r: [2 * on, 9 * a, 7 * a] } }, jaw(7 - 5 * on), eyes(on > 0.5 ? 'shut' : 'open', on), wings(u, { g: 0, back: 8 * on, up: 6 * b }), tail(u, { amp: 4, c: 3 }), frost(u, [[0.76, 0.98]], 1));
    },
  },
};
// in the air (Ewa Utopia): slow heavy beats; the tail comes off the ground and trails
const fly0 = D.fly({ seconds: 1.7, up: 30, down: 30, pitch: 5, tuck: 46 });
const fly = { ...fly0, pose: (t, u) => merge(fly0.pose(t, u), jaw(4), none, { tail1: { r: [6, 0, 0] } }) };
export default rigDef({ joints: D.joints, clips: { ...wrapped({ ...D.layered(layers), ...fidgets }, lying(J.tail[0])), fly } });
