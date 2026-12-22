// Rivetalon's rig: a raptor that wears its armour like a banner. The model is a sculpt (sculpt/rivetalon.mjs) with its own skin weights; the skeleton and the
// contract clips come from `steelBird()` (rigs/alloylark.mjs), heavier and slower than the songbird it was: it stalks, it does not hop. Fidgets: `idle_display` (the
// wings spread wide and every blade rattles), `idle_preen`. `fly` is what a rider sees in the air.
import { EYES, J } from '../sculpt/rivetalon.mjs';
import { K, TAU, merge, osc, rigDef, smooth, win } from './lib/anim.mjs';
import { withFly } from './lib/fly.mjs';
import { steelBird } from './alloylark.mjs';

const rig = steelBird({
  J, eyes: EYES, toe: 6.6, heel: 4.0, jaw: [-7, 24], heavy: 1, walk: { A: 3.2, lift: 2.5, seconds: 0.75 }, fold: 66,
  clips: {
    // battle: a stoop: up off the ground behind raised wings, talons first; it lands at u = 0.4
    lunge: {
      seconds: 0.3,
      pose: (t, u, { stance, trunk, face, wings, ring }) => {
        const pre = K(u, [[0, 1], [0.22, 0]]); const hit = K(u, [[0.05, 0], [0.38, 1], [0.6, 1], [1, 0]]); const a = K(u, [[0.04, 0], [0.26, 1], [0.44, 0.45], [0.6, 0.35], [0.95, 0]]);
        const claw = (s, d) => ({ p: [0, -5.2 * hit + d, (4.4 + d) * a], r: [-34 * hit * Math.min(1, a * 2), 0, s * 4 * hit] });
        return { ...stance([0, pre - 2.0 * hit, -0.2 - 1.6 * pre + 2.6 * a], [-3 * pre - 8 * hit, 0, 0], { L: claw(1, 0), R: claw(-1, 0.8) }), ...trunk([-3 * pre + 5 * hit, 0, 0], [-4 * pre + 5 * hit, 0, 0], [-6 * pre + 8 * hit, 0, 0], [11 * pre - 8 * hit, 0, 0]), ...face('open', 0.1, 0.2 * pre + 0.8 * hit), ...wings(u, { up: 24 * pre + 10 * hit, back: 22 * pre - 24 * hit }), ...ring(u, { n: 1, amp: 0.4, tip: -8 * pre - 8 * hit, lift: 6 * pre - 6 * hit, fan: 1 + 0.12 * hit }) };
      },
    },
    // fidget: the great wings thrown wide, every blade rattling, the head high
    idle_display: {
      seconds: 2.8,
      pose: (t, u, { stance, trunk, face, wings, ring }) => { const on = K(u, [[0, 0], [0.2, 1], [0.7, 1], [0.9, 0]]); const r = osc(u, 20) * win(u, 0.24, 0.68, 0.06); return { ...stance([0, 0.2 * on, -0.2 + 0.2 * on], [-1.5 * on, 0, 0]), ...trunk([-3 * on, 0, 0], [-4 * on, 0, 5 * Math.sin(TAU * u) * on], [-5 * on, 0, 0], [-3 * on, 0, 8 * Math.sin(TAU * u) * on], 1.5 * on), ...face('open', 0, 0.55 * win(u, 0.26, 0.6, 0.06)), ...wings(u, { up: -14 * on + 1.6 * r, back: -16 * on, hand: -8 * on + 1.4 * r }), ...ring(u, { n: 20, amp: 1.6 * win(u, 0.24, 0.68, 0.06), tip: -9 * on, lift: 7 * smooth(on), fan: 1 + 0.16 * on }) }; },
    },
  },
});

// free flight: the raised wings turn level, then beat; the talons trail, the train streams
const flying = withFly(rigDef({ joints: rig.joints, clips: rig.clips }), { wingRest: [0, 30, 0], up: 34, down: 34, beats: 2, seconds: 1.2, pitch: 30, tuck: 48, tail: [] });
const air = flying.clips.fly.pose;
export default { ...flying, clips: { ...flying.clips, fly: { ...flying.clips.fly, pose: (t, u) => merge(air(t, u), { neck: { r: [-8, 0, 0] }, shinL: { r: [40, 0, 0] }, shinR: { r: [40, 0, 0] }, footL: { r: [34, 0, 0] }, footR: { r: [34, 0, 0] }, jaw: { r: [-7, 0, 0] }, tail: { r: [6 + 4 * osc(u, 2, -0.2), 0, 0] }, crest: { r: [-10 + 2 * osc(u, 2, 0.2), 0, 0] } }) } } };
