// Gnashfin's rig: the reef shark that is nearly all grin. The model is a sculpt (sculpt/gnashfin.mjs) with its own skin weights; the pivots come from it.
// Two stubby planted legs, a body that squashes and stretches, flipper arms, a tail with its fin, and a jaw that swings on the corners of the grin.
//
// `critter` is the shared engine of this batch's creatures on two legs: every clip of the contract, for any body that brings its own arm poses, face and
// what hangs from it. Dreadmaw, Tidespine, Tsunamite, Ripshell and Brookrawl stand on it, each with its own numbers and fidgets.
import { EYES, J } from '../sculpt/gnashfin.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser, planted } from './lib/kit.mjs';

export const SIDES = ['L', 'R'];
/** The joints of two eyes and the lines they shut to: eye, shut, happy, wince (or the `kinds` you have). */
export const eyeJoints = (E, kinds = ['shut', 'happy', 'wince'], parent = 'head') => SIDES.flatMap((s) => [{ name: `eye${s}`, parent, at: E[s].at, rot: E[s].rot }, ...kinds.map((k) => ({ name: `${k}${s}`, parent, at: E[s].at, rot: E[s].rot, scale: HIDE }))]);
/** Eyes 'open' (`blink` 0..1), or a line: 'shut', 'happy', 'wince'. */
export function eyesOf(kinds = ['shut', 'happy', 'wince'], flat = 0.75) {
  return (kind = 'open', blink = 0) => { const line = kind === 'open' ? (blink > 0.78 ? 'shut' : null) : kinds.includes(kind) ? kind : 'shut'; const b = Math.min(1, Math.max(0, blink)); const e = {}; for (const s of SIDES) { e[`eye${s}`] = { s: line ? HIDE : [1, 1 - 0.6 * smooth((b - 0.5) / 0.4), 1 - flat * b] }; for (const k of kinds) e[`${k}${s}`] = { s: line === k ? 1 : HIDE }; } return e; };
}
/** Legs and trunk every critter has. */
export const trunkJoints = (P) => [
  { name: 'root', at: [0, 0, 0] }, ...SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: P.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: P.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: P.ankle[s] }]),
  { name: 'body', parent: 'root', at: P.body }, { name: 'chest', parent: 'body', at: P.chest }, { name: 'head', parent: 'chest', at: P.head }, { name: 'jaw', parent: 'head', at: P.jaw },
  ...SIDES.flatMap((s) => [{ name: `arm${s}`, parent: 'chest', at: P.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: P.elbow[s] }]),
];

/**
 * critter({ J, poses, … }) returns { clips, stance, arm, arms, face }. Arm poses (left side, [upper, fore] directions): back, strike, low, block, wide, sky, drop, bow; 'guard' is the rest.
 *   face(kind, blink, mouth) the pose of eyes and jaw, mouth 0 (at rest) to 1 (wide open), a little below 0 clenches it
 *   loose(u, { g, c, back, up }) what hangs: g how lively, c cycles, back how far it streams behind, up raised
 *   h crouch and step in units, `soft` how much the body squashes, `quick` 0 heavy to 1 nimble, `stride` { x, A, H, t, toe, heel } the walk, `attack` 'bite' or 'punch' (`lead` the other arm's pose while it winds up: low, or it hides the face), `nod` how much the head bows, `chin` added to the head's pitch everywhere, `z0` its bend at rest
 */
export function critter({ J: P, poses, face, loose, h = 1, soft = 0.05, quick = 0.5, stride = {}, attack = 'bite', nod = 1, chin = 0, z0 = 0.3, lean = 0, faintZ = 3, swing = 0.4, lead = 'low', extra = () => null }) {
  const stand0 = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: P.hip[s], knee: P.knee[s], ankle: P.ankle[s] }])));
  const { x: sx = 0.8, A = 2.6, H = 1.8, t: st = 0.66, toe = 3.6, heel = 2.2, y0: sy = 0 } = stride;
  /** The feet stay put; one that tips is raised by what its toes or heel swing down. */
  const stance = (p = [0, 0, 0], r = [0, 0, 0], feet = {}) => stand0([p[0] * h, p[1] * h, p[2] * h - z0], r, Object.fromEntries(Object.entries(feet).map(([s, f]) => { const a = ((f.r?.[0] ?? 0) * Math.PI) / 180; const q = f.p ?? [0, 0, 0]; const drop = (a > 0 ? toe : -heel) * Math.sin(a) - P.ankle[s][2] * (1 - Math.cos(a)); return [s, { ...f, p: [q[0], q[1], Math.max(q[2], drop)] }]; })));
  const { arm, arms } = armPoser(P, poses);
  const trunk = (b = [0, 0, 0], c = [0, 0, 0], d = [0, 0, 0], q = 0) => ({ body: { r: [b[0] + lean, b[1], b[2]], s: [1 + 0.5 * q, 1 + 0.5 * q, 1 - q] }, chest: { r: c }, head: { r: [d[0] * nod + chin, d[1], d[2]] } });
  const gait = (u) => Object.fromEntries(SIDES.map((s) => {
    const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.56; const x = (s === 'L' ? -1 : 1) * sx; const y0 = sy + (P.ankle.L[1] + P.ankle.R[1]) / 2 - P.ankle[s][1];
    if (v < down) { const q = v / down; return [s, { p: [x, y0 + A * (2 * q - 1), 0], r: [-9 * smooth(1 - q / 0.18) + 20 * smooth((q - 0.7) / 0.3), 0, 0] }]; }
    const q = (v - down) / (1 - down); return [s, { p: [x * (1 - 0.3 * Math.sin(Math.PI * q)), y0 + A * (1 - 2 * smooth(q)), H * Math.sin(Math.PI * q)], r: [K(q, [[0, 20], [0.35, 26], [0.8, -7], [1, -9]]), 0, 0] }];
  }));
  const clips = {
    idle: { seconds: 4, pose: (t, u) => {
      const br = osc(u, 2); const sw = osc(u, 1); const look = K(u, [[0, 0], [0.15, 0], [0.25, 15], [0.45, 15], [0.58, -12], [0.8, -12], [0.93, 0]]);
      return merge(stance([0.5 * sw, 0, -0.12 - 0.14 * osc(u, 2, 0.25)], [0, 0.9 * sw, 0]), trunk([0.8 * br, -1.0 * sw, 1.2 * sw], [-1.2 * osc(u, 2, 0.1), 0, look * 0.16], [1.4 * osc(u, 2, 0.4), look * 0.22, look], soft * 0.5 * br), face('open', blinks(u, [[0.34, 0.375], [0.85, 0.88], [0.9, 0.925]]), 0.05 + 0.05 * osc(u, 2, 0.5)),
        arm('L', 0, [[0, 'guard']], [0.05 * osc(u, 2, 0.15), 0, 0.06 * osc(u, 2, 0.15)]), arm('R', 0, [[0, 'guard']], [-0.05 * osc(u, 2, 0.25), 0, 0.06 * osc(u, 2, 0.25)]), loose(u, { g: 1, c: 1 }));
    } },
    walk: { seconds: st, pose: (t, u) => {
      const s = osc(u, 1, 0.22); const c = osc(u, 1, 0.02);
      return merge(stance([0.75 * c, -0.1, -0.35 + 0.35 * osc(u, 2, -0.05)], [2, 2.4 * c * (0.6 + quick), 3 * s], gait(u)), trunk([2, -1.6 * c, -3 * s], [2, 0, -4 * s], [-4 + 1.8 * osc(u, 2, 0.1), 1.4 * c, 5 * s], soft * 0.9 * osc(u, 2, 0.18)), face('open', 0.05, 0.12), arm('L', 0, [[0, 'guard']], [0, swing * s, 0.08 * osc(u, 2, 0.2)]), arm('R', 0, [[0, 'guard']], [0, -swing * s, 0.08 * osc(u, 2, 0.2)]), loose(u, { g: 1.5, c: 1, back: 5 }));
    } },
    // fidget: something over there: it leans, turns its head well round and stares
    idle_look: { seconds: 2.6, pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.76, 1], [0.94, 0]]);
      return merge(stance([0.8 * on, -0.3 * on, -0.12 - 0.25 * on + 0.1 * osc(u, 2)]), trunk([2.5 * on, 0, 5 * on], [2 * on, 0, 8 * on], [-2 * on, 8 * on * (0.4 + quick), 19 * on]), face('open', 0.3 * win(u, 0.34, 0.7, 0.05) + blinks(u, [[0.24, 0.28], [0.86, 0.9]]), 0.12 * on), arms(on, [[0, 'guard'], [1, 'guard']], [0, -0.1 * on, 0.05 * on]), loose(u, { g: 1.2, c: 2, up: 4 * on }));
    } },
    // battle: it sinks back and loads up
    windup: { seconds: 0.25, pose: (t, u) => {
      const w = smooth(u / 0.85); const punch = attack === 'punch';
      return merge(stance([punch ? -0.6 * w : 0, 1.5 * w, -1.25 * w], [-2 * w, 0, punch ? -4 * w : 0]), trunk([(punch ? 2 : -3) * w, 0, punch ? -9 * w : 0], [(punch ? 3 : -5) * w, 0, punch ? -20 * w : 0], [(punch ? 1 : 1) * w, 0, punch ? 27 * w : 4 * w], soft * 1.6 * w), face('open', 0.3 * w, 0.28 * w), ...(punch ? [arm('R', u, [[0, 'guard'], [0.85, 'back']]), arm('L', u, [[0, 'guard'], [0.85, lead]])] : [arms(u, [[0, 'guard'], [0.85, 'back']])]), loose(u, { g: 0.4, c: 1, back: -4 * w, up: 9 * w }));
    } },
    // battle: the blow, at u = 0.4: jaws first, or the right fist
    lunge: { seconds: 0.3, pose: (t, u) => {
      const pre = K(u, [[0, 1], [0.24, 0]]); const hit = K(u, [[0.06, 0], [0.36, 1], [0.62, 1], [1, 0]]); const step = K(u, [[0.02, 0], [0.33, 1], [0.66, 1], [1, 0]]); const air = win(u, 0.02, 0.36, 0.14) + win(u, 0.68, 0.98, 0.14);
      const feet = { R: { p: [0, -1.35 * A * step, 0.8 * H * air], r: [-8 * air, 0, 0] } };
      if (attack === 'punch') { const tw = 36 * hit - 29 * pre; return merge(stance([-0.6 * pre, 1.5 * pre - 2.7 * hit, -1.25 * pre - 0.9 * hit], [-2 * pre + 5 * hit, 0, 0], feet), trunk([2 * pre + 4 * hit, 0, 0.3 * tw], [3 * pre + 4 * hit, 0, 0.7 * tw], [1 * pre - 9 * hit, 0, -0.9 * tw], soft * (1.6 * pre - hit)), face('open', 0.25, 0.28 * pre + 0.75 * hit), arm('R', u, [[0, 'back'], [0.08, 'back'], [0.36, 'strike'], [0.6, 'strike'], [1, 'guard']]), arm('L', u, [[0, lead], [0.36, 'low'], [0.62, 'low'], [1, 'guard']]), loose(u, { g: 0.6, c: 1, back: 13 * hit, up: 9 * pre })); }
      const bite = K(u, [[0, 0.28], [0.22, 1.15], [0.34, 1], [0.41, -0.05], [0.7, 0], [1, 0.05]]);
      return merge(stance([0, 1.5 * pre - 3.0 * hit, -1.25 * pre - 0.7 * hit], [-2 * pre + 9 * hit, 0, 0], feet), trunk([-3 * pre + 7 * hit, 0, 0], [-5 * pre + 7 * hit, 0, 0], [1 * pre - 13 * hit, 0, 0], soft * (1.6 * pre - 1.4 * hit)), face('open', 0.15, bite), arms(u, [[0, 'back'], [0.34, 'low'], [0.62, 'low'], [1, 'guard']]), loose(u, { g: 0.7, c: 1, back: 13 * hit, up: 9 * pre }));
    } },
    hurt: { seconds: 0.26, pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return merge(stance([0.5 * sh, 1.7 * k, -0.8 * k], [-5 * k, 0, 2 * sh]), trunk([-6 * k, 2 * sh, 0], [-6 * k, 0, 4 * sh], [-4 * k, 6 * sh, 6 * sh + 6 * k], soft * 2 * sh), face(u > 0.05 ? 'wince' : 'open', 0, 0.75 * k), arms(k, [[0, 'guard'], [1, 'wide']]), loose(u, { g: 1.6, c: 2, back: -6 * k, up: 4 * k }));
    } },
    recoil: { seconds: 0.25, pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return merge(stance([0, 1.2 * k, -1.0 * k]), trunk([3 * k, 0, 0], [4 * k, 0, 0], [5 * k, 0, 5 * k], soft * 1.6 * k), face(k > 0.5 ? 'shut' : 'open', k, 0), arms(k, [[0, 'guard'], [1, 'block']]), loose(u, { g: 0.6, c: 1, back: -5 * k }));
    } },
    // battle: knocked out: a jolt, a sway, and it sits down and tips to its left
    faint: { seconds: 0.9, pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.18) / 0.55); const sway = Math.sin(TAU * 1.5 * u) * (1 - d); const thud = win(u, 0.64, 0.84, 0.07);
      return merge(stance([0.8 * sway, (1.2 * jolt + 0.5 * d) / 1, -(faintZ * d + 0.25 * thud) / h], [-4 * jolt + 4 * d, 3 * sway + 4 * d, 0], { L: { p: [0.9 * d, -0.9 * d, 0], r: [0, 0, 10 * d] }, R: { p: [-0.9 * d, -0.4 * d, 0], r: [0, 0, -10 * d] } }), trunk([-6 * jolt + 6 * d, 2 * d, 0], [-6 * jolt + 6 * d + 2 * thud, 3 * d, 4 * sway], [-8 * jolt + 6 * d + 3 * thud, 8 * d, 6 * sway + 6 * d], soft * (2.2 * thud + 0.8 * d)), face(u > 0.05 ? (d > 0.4 ? 'shut' : 'wince') : 'open', 0, 0.7 * jolt + 0.3 * d), arms(u, [[0, 'guard'], [0.14, 'wide'], [0.7, 'drop']]), loose(u, { g: 1 - d, c: 2, back: 3 * d, up: 5 * jolt - 5 * d }));
    } },
    celebrate: { seconds: 0.6, pose: (t, u) => {
      const g = win(u, 0, 0.24, 0.1) + win(u, 0.86, 1, 0.07); const k = K(u, [[0.14, 0], [0.32, 1], [0.84, 1], [1, 0]]); const hop = quick * Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.17) / 0.68)))) * 4.2; const lift = { p: [0, 0, hop * 0.96], r: [10 * Math.min(1, hop), 0, 0] };
      return merge(stance([0, 0, -1.1 * g + hop / h + 0.2 * k], [0, 2.4 * osc(u, 2) * k, 0], hop > 0.02 ? { L: lift, R: lift } : {}), trunk([4 * g - 4 * k, 0, 0], [4 * g - 6 * k, 0, 0], [4 * g - 2 * k, 5 * osc(u, 2) * k, 0], soft * (2 * g - 1.4 * k)), face(k > 0.35 ? 'happy' : 'open', 0.4 * g, 0.95 * k), arms(u, [[0, 'guard'], [0.14, 'low'], [0.34, 'sky'], [0.82, 'sky'], [1, 'guard']], [0, 0, 0.1 * osc(u, 4) * k]), loose(u, { g: 1.8, c: 3, up: 8 * k }));
    } },
    enter: { seconds: 0.45, pose: (t, u) => {
      const c = 1 - smooth((u - 0.2) / 0.45); const over = win(u, 0.52, 0.98, 0.16);
      return merge(stance([0, 0, (-0.8 * faintZ * c) / h + 0.35 * over]), trunk([5 * c - 2 * over, 0, 0], [6 * c - 4 * over, 0, 0], [-1 * c - 3 * over, 0, 0], soft * (2.4 * c - 1.6 * over)), face(u < 0.24 ? 'shut' : 'open', 0, 0.65 * over), arms(u, [[0, 'wide'], [0.22, 'low'], [0.58, 'wide'], [1, 'guard']]), loose(u, { g: 0.9, c: 1, up: 9 * c }));
    } },
    exit: { seconds: 0.35, pose: (t, u) => {
      const k = win(u, 0, 1.2, 0.38); return merge(stance([0, 0.3 * k, -0.5 * k]), trunk([5 * k, 0, 0], [4 * k, 0, 0], [5 * k, 0, 0], soft * k), face(k > 0.4 ? 'happy' : 'open', k, 0), arms(k, [[0, 'guard'], [1, 'bow']]), loose(u, { g: 0.6, c: 1, back: 3 * k }));
    } },
  };
  /** The clips with `extra(name, u)` laid over them, `more` added. */
  const finish = (more = {}) => Object.fromEntries(Object.entries({ ...clips, ...more }).map(([n, c]) => [n, { ...c, pose: (t, u) => { const q = c.pose(t, u); const x = extra(n, u); return x ? merge(q, x) : q; } }]));
  return { clips, finish, stance, trunk, gait, arm, arms, face, loose };
}

// ==== Gnashfin ===========================================================================================================

const joints = [
  ...trunkJoints(J), ...eyeJoints(EYES), { name: 'dorsal', parent: 'head', at: J.dorsal }, ...SIDES.map((s) => ({ name: `ear${s}`, parent: 'head', at: J.ear[s] })),
  ...J.tail.map((at, i) => ({ name: `tail${i + 1}`, parent: i ? `tail${i}` : 'body', at })), { name: 'fan', parent: 'tail3', at: J.fan },
];
/** Tail, dorsal and ear fins of the sharks: the tail beats from side to side, the fin late. */
export const sharkAir = (u, { g = 1, c = 1, back = 0, up = 0, wag = 5 } = {}) => ({
  tail1: { r: [0.7 * up, 0, wag * g * osc(u, c)] }, tail2: { r: [0.5 * up, 0, 1.3 * wag * g * osc(u, c, -0.12)] }, tail3: { r: [0.3 * up, 0, 1.4 * wag * g * osc(u, c, -0.22)] }, fan: { r: [0, 0, 2.4 * wag * g * osc(u, c, -0.33)] },
  dorsal: { r: [-0.7 * back + 1.2 * g * osc(u, 2 * c, 0.2), 1.6 * g * osc(u, c, -0.1), 0] }, earL: { r: [0, -0.9 * up - 4 * g * osc(u, 2 * c, 0.1), 0.9 * back] }, earR: { r: [0, 0.9 * up + 4 * g * osc(u, 2 * c, 0.1), -0.9 * back] },
});
const lids = eyesOf();
const face = (kind, blink = 0, mouth = 0) => ({ ...lids(kind, blink), jaw: { r: [Math.max(-1, 25 * mouth), 0, 0] } });
const poses = {
  back: [[0.7, 0.75, -0.1], [0.5, 0.75, 0.1]], strike: [[0.4, -0.9, -0.1], [0.1, -1, -0.1]], low: [[0.6, 0.45, -0.6], [0.5, 0.5, -0.5]], block: [[0.55, -0.75, 0.15], [-0.35, -0.85, 0.45]], wide: [[0.95, 0.05, 0.25], [0.85, -0.1, 0.5]], sky: [[0.8, -0.1, 0.65], [0.55, -0.2, 0.85]],
  drop: [[0.85, -0.15, -0.35], [0.85, -0.2, -0.25]], bow: [[0.5, -0.7, -0.35], [-0.5, -0.75, -0.1]], wave: [[0.75, -0.2, 0.7], [0.35, -0.2, 1]],
};
const C = critter({ J, poses, face, loose: sharkAir, h: 0.9, soft: 0.06, quick: 0.9, stride: { x: 0.9, A: 2.1, H: 1.6, t: 0.56, toe: 4.2, heel: 2.4 }, attack: 'bite', faintZ: 2.0, nod: 0.8, z0: 0.15 });
const { stance, trunk, arm, arms } = C;

const fidgets = {
  // fidget: chomp, chomp at the air, and a grin at you
  idle_chomp: { seconds: 2.4, pose: (t, u) => {
    const on = win(u, 0.04, 0.94, 0.12); const bite = Math.max(K(u, [[0.14, 0], [0.26, 1.05], [0.31, 0]]), K(u, [[0.36, 0], [0.46, 1.05], [0.51, 0]])); const snap = win(u, 0.29, 0.38, 0.03) + win(u, 0.49, 0.58, 0.03); const smug = win(u, 0.62, 0.92, 0.06);
    return merge(stance([0.3 * on, -0.8 * snap, -0.3 * on - 0.5 * snap]), trunk([4 * snap, 0, 4 * on], [3 * snap, 0, 5 * on], [-7 * bite + 5 * snap, 5 * smug, 9 * on], 0.05 * snap), face(smug > 0.6 ? 'happy' : 'open', 0.2 * bite, bite), arms(on, [[0, 'guard'], [1, 'wide']], [0, 0, -0.3 + 0.15 * osc(u, 6)]), sharkAir(u, { g: 1.6, c: 3, up: 5 * on }));
  } },
  // fidget: a dance on the spot, the tail sweeping one way and the flippers the other
  idle_swish: { seconds: 2.4, pose: (t, u) => {
    const on = win(u, 0.05, 0.95, 0.12); const s = osc(u, 3) * on; return merge(stance([0.9 * s, 0, -0.25 * on - 0.25 * Math.abs(s)], [0, 3 * s, 0]), trunk([0, -2 * s, -6 * s], [0, 0, -5 * s], [-2 * on, 5 * s, 8 * s], 0.04 * Math.abs(s)), face(on > 0.8 && u > 0.3 && u < 0.7 ? 'happy' : 'open', 0, 0.3 * on), arm('L', on, [[0, 'guard'], [1, 'wide']], [0, 0, 0.35 * s]), arm('R', on, [[0, 'guard'], [1, 'wide']], [0, 0, -0.35 * s]), sharkAir(u, { g: 1 + 2 * on, c: 3 }));
  } },
};
export default rigDef({ joints, clips: C.finish(fidgets) });
