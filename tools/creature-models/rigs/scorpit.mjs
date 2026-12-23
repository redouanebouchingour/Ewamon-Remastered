// Scorpit's rig: a scorpion pup behind a very large sting. The model is a sculpt (sculpt/scorpit.mjs) with its own skin weights; this file has the skeleton (its pivots)
// and the clips. Eight stumps planted by IK (the bug of rigs/ironcarab.mjs), two pincers on arms of two links with a moving finger each, a tail of six links that
// carries the bulb: it bobs after everything, coils back in `windup` and comes down over the head in `lunge`. Fidgets: `idle_snap` (both pincers, twice, and
// a waggle of the bulb), `idle_drip` (it looks up at its own venom and minds its head).
//
// `scorpion()` is shared with Dunevenom.
import { EYES, J, LEGS, MOUTH, TAIL_N } from '../sculpt/scorpit.mjs';
import { K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { bug } from './ironcarab.mjs';

const SIDES = ['L', 'R'];
/** Every clip of a scorpion: bug() with pincers and a sting. `strike` { back, over, down } degrees a tail link coils, whips over and stretches; `reach` how far the pincers go; `lift` how far they come up when the body goes down; `drop`, `rear`, `walk` as in bug(). */
export function scorpion({ J: P, eyes, mouth = null, legs, tailN, strike = { back: -7, over: 13, down: -18 }, sway = 1, reach = 1, extra = [], fidgets = () => ({}), pivot, drop, lift = 0, rear = 0.3, walk, still = 1, every = () => null }) {
  const tails = Array.from({ length: tailN }, (_, i) => `tail${i + 1}`);
  /** The tail: `curl` degrees over all its links, `bend(i)` more on one, a sideways wave of `amp`. */
  const tail = (u, { curl = 0, bend = () => 0, amp = 1.6, n = 1, side = 0, bob = 1 } = {}) => Object.fromEntries(tails.map((t, i) => [t, { r: [curl / tailN + bend(i) + bob * 0.7 * osc(u, 2 * n, -0.09 * i), 0, sway * amp * osc(u, n, -0.1 * i) + side / tailN] }]));
  /** One pincer: raised, swung out, opened. arm(s, up, out, open, twist). */
  const arm = (s, up = 0, out = 0, open = 0, tw = 0) => { const k = s === 'L' ? 1 : -1; return { [`claw${s}`]: { r: [-up * 0.55, 0, k * out * 0.6] }, [`hand${s}`]: { r: [-up * 0.6, k * tw, k * out * 0.5] }, [`pinch${s}`]: { r: [0, 0, -k * open] } }; };
  const arms = (up, out, open, tw) => merge(arm('L', up, out, open, tw), arm('R', up, out, open, tw));
  const joints = [...SIDES.flatMap((s) => [{ name: `claw${s}`, parent: 'root', at: P.claw[s] }, { name: `hand${s}`, parent: `claw${s}`, at: P.claw2[s] }, { name: `pinch${s}`, parent: `hand${s}`, at: P.pinch[s] }]), ...tails.map((n, i) => ({ name: n, parent: i ? tails[i - 1] : 'abdomen', at: P.tail[i] })), ...extra];
  const { back, over, down } = strike; const low = (i) => i < tailN / 2;
  const add = {
    idle: (t, u) => merge(tail(u, { amp: 1.8 }), arm('L', 2.5 * osc(u, 2, 0.1), 2 * osc(u, 1), 5 + 5 * osc(u, 2)), arm('R', 2.5 * osc(u, 2, 0.4), 2 * osc(u, 1, 0.4), 5 + 5 * osc(u, 2, 0.45))),
    walk: (t, u) => merge(tail(u, { amp: 2.6, curl: -6 }), arm('L', 5 + 4 * osc(u, 1, 0.1), 3, 6), arm('R', 5 + 4 * osc(u, 1, 0.6), 3, 6)),
    idle_look: (t, u) => { const on = win(u, 0, 0.94, 0.14); return merge(tail(u, { amp: 2.4, curl: 8 * on, n: 2 }), arms(8 * on, 5 * on, 12 * on)); },
    hurt: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); return merge(tail(u, { curl: -26 * k, side: 14 * shake(u, 4), bob: 0 }), arms(20 * k * reach, 14 * k, 18 * k)); },
    recoil: (t, u) => { const k = K(u, [[0, 0], [0.4, 1], [0.6, 1], [1, 0]]); return merge(tail(u, { curl: 12 * k }), arms(12 * k, -12 * k, -4 * k)); },
    faint: (t, u) => { const d = smooth((u - 0.2) / 0.5); const l = smooth((u - 0.42) / 0.45); return merge(tail(u, { amp: 2 * (1 - d), side: 44 * l, curl: -10 * l, bob: 1 - d }), arms(8 * win(u, 0, 0.25, 0.08) - 3 * d + lift * d, 12 * d, 14 * d)); },
    celebrate: (t, u) => { const k = win(u, 0, 1, 0.18); return merge(tail(u, { amp: 5 * k, n: 2, curl: -14 * k }), arm('L', (34 + 8 * osc(u, 4)) * k * reach, 6 * k, (12 + 12 * osc(u, 4)) * k), arm('R', (34 - 8 * osc(u, 4)) * k * reach, 6 * k, (12 - 12 * osc(u, 4)) * k)); },
    enter: (t, u) => { const c = 1 - smooth((u - 0.16) / 0.42); const o = win(u, 0.44, 0.98, 0.18); return merge(tail(u, { curl: 16 * c - 18 * o }), arms((lift - 4) * c + 22 * o * reach, -8 * c + 6 * o, 20 * o)); },
    exit: (t, u) => { const k = win(u, 0, 1.2, 0.35); return merge(tail(u, { side: 16 * k }), arm('R', 24 * k * reach, 8 * k, 14 * k * (0.5 + 0.5 * osc(u, 3)))); },
  };
  const tools = { tail, arm, arms };
  return bug({
    legs, eyes, mouth, head: P.head, abdomen: P.abdomen, pivot, drop, rear, walk, still, extra: joints, add, every,
    clips: {
      // battle: flat on the ground in front, pincers wide, the tail drawn back like a bow
      windup: { seconds: 0.25, pose: (t, u, { stand, head, abd, face }) => { const w = smooth(u / 0.85); return merge(stand([0, 1.6 * w, -0.35 * drop * w], [4 * w, 0, 0]), head(-5 * w), abd(0, -5 * w), face('open', 0.25 * w, 0.3 * w), tail(u, { bend: () => back * w, bob: 0, amp: 0 }), arms(14 * w * reach, 16 * w, 22 * w)); } },
      // battle: the sting comes over its head; it lands at u = 0.4
      lunge: { seconds: 0.3, pose: (t, u, { stand, head, abd, face, front }) => {
        const pre = K(u, [[0, 1], [0.2, 0.5], [0.3, 0]]); const hit = K(u, [[0.12, 0], [0.38, 1], [0.58, 1], [1, 0]]); const go = K(u, [[0, 0], [0.32, 1], [0.6, 1], [1, 0]]);
        return merge(stand([0, 1.6 * pre - 2.6 * go, -0.35 * drop * pre - 0.12 * drop * hit], [4 * pre + 3 * hit, 0, 0], { [`${front}L`]: { p: [0, -1.2 * go, 0] }, [`${front}R`]: { p: [0, -1.2 * go, 0] } }), head(-5 * pre - 3 * hit), abd(0, -5 * pre + 7 * hit), face('open', 0.25, 0.3 * pre + 0.8 * hit), tail(u, { bend: (i) => back * pre + (low(i) ? over : down) * hit, bob: 0, amp: 0 }), arms(14 * pre * reach + 4 * hit, 16 * pre + 14 * hit, 22 * pre - 6 * hit));
      } },
      ...fidgets(tools),
    },
  });
}

const rig = scorpion({
  J, eyes: EYES, mouth: MOUTH, legs: LEGS, tailN: TAIL_N, pivot: [0, 1, 10], drop: 2.6, walk: { A: 1.7, lift: 1.5, seconds: 0.5 },
  fidgets: ({ tail, arm, arms }) => ({
    // fidget: snap, snap, and a waggle of the bulb, very pleased with itself
    idle_snap: { seconds: 2.2, pose: (t, u, { stand, head, abd, face }) => { const q = Math.max(0, Math.sin(TAU * 2 * ((u - 0.08) / 0.46))) * win(u, 0.08, 0.54, 0.03); const wag = win(u, 0.54, 0.96, 0.08); const o = K(u, [[0, 0], [0.08, 1], [0.54, 1], [0.66, 0]]); return merge(stand([0.6 * osc(u, 4) * wag, 0, 0.3 * q], [-2 * o, 2.5 * osc(u, 4) * wag, 0]), head(-4 * o, 0, 4 * osc(u, 4) * wag), abd(0, 0, 5 * osc(u, 4, -0.1) * wag), face(wag > 0.4 ? 'happy' : 'open', 0, 0.5 * q + 0.5 * wag), tail(u, { amp: 1.6 + 7 * wag, n: 4 }), arms(26 * o, 4 * o, 24 * o - 30 * q)); } },
    // fidget: a drop is coming; it looks up, shuffles aside, too late, and shakes its head
    idle_drip: { seconds: 3, pose: (t, u, { stand, head, abd, face }) => { const up = K(u, [[0, 0], [0.12, 1], [0.46, 1], [0.52, 0]]); const hit = win(u, 0.5, 0.7, 0.03); const sh = Math.sin(TAU * 8 * u) * win(u, 0.58, 0.84, 0.06); return merge(stand([-1.2 * up * win(u, 0.24, 0.6, 0.08), 0.6 * up, -0.4 * hit], [-3 * up + 2 * hit, 0, 0]), head(-13 * up + 8 * hit, 4 * sh, 9 * sh), abd(0, 0, 2 * sh), face(hit > 0.4 ? 'shut' : 'open', blinks(u, [[0.9, 0.94]]), 0.45 * up), tail(u, { amp: 1.4, curl: 10 * up - 4 * hit }), arm('L', 10 * up + 14 * hit, 0, 8), arm('R', 10 * up + 14 * hit, 0, 8)); } },
  }),
});
export default rigDef({ joints: rig.joints, clips: rig.clips });
