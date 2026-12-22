// Tidespine's rig: the young tide lizard on two sturdy legs. The model is a sculpt (sculpt/tidespine.mjs) with its own skin weights; the pivots come from it, the
// clips are the batch's `critter` (rigs/gnashfin.mjs). The long neck follows every move of the head by its share, the tail and its leaf trail behind, the
// crystal fan shivers when it lands. Its fidgets are the old rig's: three sniffs and a sneeze, and a happy swish of the tail.
//
// `saurianRig` is the skeleton and the manner of the whole line: Tsunamite uses it with its own numbers.
import { EYES, J, TAIL_JOINTS } from '../sculpt/tidespine.mjs';
import { SIDES, critter, eyeJoints, eyesOf, trunkJoints } from './gnashfin.mjs';
import { K, TAU, merge, osc, rigDef, wave, win } from './lib/anim.mjs';

/** The arms of the line, forearms forward, claws down: [upper arm, forearm] for the left one. */
export const SAUR_ARMS = {
  back: [[0.7, 0.55, 0.3], [0.35, -0.45, 0.85]], strike: [[0.3, -0.95, 0.05], [-0.2, -0.95, -0.2]], low: [[0.65, -0.1, -0.65], [0.35, -0.95, -0.05]], block: [[0.5, -0.75, -0.1], [-0.4, -0.65, 0.65]], wide: [[0.95, -0.05, 0.0], [0.75, -0.55, 0.35]],
  sky: [[0.75, -0.3, 0.55], [0.25, -0.45, 0.9]], drop: [[0.75, -0.45, -0.25], [0.45, -0.9, 0.35]], bow: [[0.4, -0.6, -0.7], [-0.5, -0.8, 0.1]],
};
export function saurianRig({ J: P, E, tailN, extra = [], critter: opts, face, neck = 0.45, tail: amp = 4, air = () => null, sail = 1 }) {
  const tails = Array.from({ length: tailN }, (_, i) => `tail${i + 1}`);
  const joints = [
    ...trunkJoints(P).map((j) => (j.name === 'head' ? { ...j, parent: 'neck' } : j)).flatMap((j) => (j.name === 'head' ? [{ name: 'neck', parent: 'chest', at: P.neck }, j] : [j])), ...eyeJoints(E), ...SIDES.map((s) => ({ name: `hand${s}`, parent: `fore${s}`, at: P.wrist[s] })),
    { name: 'sail', parent: 'chest', at: P.sail }, ...tails.map((n, i) => ({ name: n, parent: i ? tails[i - 1] : 'body', at: P.tail[i] })), { name: 'fan', parent: tails[tailN - 1], at: P.fan }, ...extra,
  ];
  /** Tail, leaf and fan: the tail waves from side to side, its end late; `up` lifts it at the root, `back` lets it stream. */
  const loose = (u, o = {}) => { const { g = 1, c = 1, back = 0, up = 0 } = o; return merge(wave(tails, u, { cycles: c, lag: 0.11, amp: [0.3 * amp * g, 0, amp * g], grow: 0.18 }), { tail1: { r: [0.8 * up - 0.3 * back, 0, 0] }, tail2: { r: [0.4 * up, 0, 0] }, fan: { r: [0, 0, 1.6 * amp * g * osc(u, c, -0.55)] }, sail: { r: [-0.25 * back * sail + 0.8 * g * osc(u, 2 * c, 0.2), 0.9 * g * osc(u, c, 0.1), 0] } }, air(u, o)); };
  const C = critter({ J: P, poses: SAUR_ARMS, face, loose, ...opts });
  const share = (pose) => { const h = pose.head?.r ?? [0, 0, 0]; const n = pose.neck?.r ?? [0, 0, 0]; return { ...pose, neck: { r: h.map((v, i) => v * neck + n[i]) }, head: { ...pose.head, r: h.map((v) => v * (1 - neck)) } }; };
  /** The claws: they hang loose, and open for a blow. */
  const claws = (n, u) => { const k = n === 'lunge' ? win(u, 0.1, 0.8, 0.2) : n === 'celebrate' ? win(u, 0.2, 0.9, 0.15) : 0; const w = 3 * osc(u, n === 'walk' ? 2 : 1, 0.2); return { handL: { r: [-18 * k + w, 0, 0] }, handR: { r: [-18 * k - w, 0, 0] } }; };
  const finish = (more = {}) => Object.fromEntries(Object.entries(C.finish(more)).map(([n, c]) => [n, { ...c, pose: (t, u) => share(merge(c.pose(t, u), claws(n, u))) }]));
  return { ...C, joints, finish, loose };
}

// ==== Tidespine ==========================================================================================================

const lids = eyesOf();
const face = (kind, blink = 0, mouth = 0) => ({ ...lids(kind, blink), jaw: { r: [Math.max(0, 24 * mouth - 1), 0, 0] } });
const R = saurianRig({ J, E: EYES, tailN: TAIL_JOINTS, face, tail: 4.2, critter: { h: 0.9, soft: 0.02, quick: 0.55, stride: { x: 0.9, A: 3.0, H: 2.3, t: 0.66, toe: 6.6, heel: 2.4 }, attack: 'bite', faintZ: 3.4, nod: 0.9, z0: 0.3, swing: 0.24 } });
const { stance, trunk, arms, loose } = R;

const fidgets = {
  // fidget: snout up, three quick sniffs, and a sneeze that jolts it from snout to tail
  idle_sniff: { seconds: 2.8, pose: (t, u) => {
    const on = K(u, [[0.02, 0], [0.16, 1], [0.5, 1], [0.6, 0]]); const sniff = win(u, 0.2, 0.27, 0.025) + win(u, 0.31, 0.38, 0.025) + win(u, 0.42, 0.49, 0.025); const pre = win(u, 0.52, 0.64, 0.05); const boom = win(u, 0.64, 0.8, 0.025); const sh = Math.sin(TAU * 9 * u) * win(u, 0.64, 0.92, 0.05);
    return merge(stance([0.4 * on, 0.7 * pre - 0.7 * boom, -0.2 - 0.3 * pre - 0.6 * boom]), trunk([-2 * pre + 4 * boom, 0, 4 * on], [-3 * pre + 6 * boom, 0, 5 * on], [-9 * on - 3 * sniff - 14 * pre + 16 * boom, 0, 10 * on + 1.5 * sh]), face(pre + boom > 0.4 ? 'shut' : 'open', 0.35 * on, 0.25 * pre + 0.7 * boom), arms(boom, [[0, 'guard'], [1, 'low']]), loose(u, { g: 1 + 1.4 * boom, c: 2, up: 7 * boom }), { sail: { r: [0, 1.6 * sh, 0] } });
  } },
  // fidget: a happy swish of the tail from side to side, the head bobbing along
  idle_swish: { seconds: 2.4, pose: (t, u) => {
    const on = win(u, 0.05, 0.95, 0.14); const s = osc(u, 3) * on; return merge(stance([0.7 * s, 0, -0.2 * on - 0.3 * Math.abs(s)], [0, 2 * s, 0]), trunk([0, -1.5 * s, -5 * s], [0, 0, -4 * s], [-4 * on, 6 * s, 9 * s]), face(on > 0.8 && u > 0.28 && u < 0.74 ? 'happy' : 'open', 0, 0.3 * on), arms(on, [[0, 'guard'], [1, 'wide']], [0, 0, -0.55 + 0.1 * s]), loose(u, { g: 1 + 1.6 * on, c: 3, up: 3 * on }));
  } },
};
export default rigDef({ joints: R.joints, clips: R.finish(fidgets) });
