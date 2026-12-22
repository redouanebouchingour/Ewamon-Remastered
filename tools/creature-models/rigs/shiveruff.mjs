// Shiveruff's rig: the snow-fox pup. The model is a sculpt (sculpt/shiveruff.mjs) with its own skin weights; this file has the skeleton (its pivots) and the
// clips. Four stubby legs planted by IK under a trunk that turns about its middle, a head that leads every move, a laughing mouth on one jaw
// joint (sculpted open: the clips shut it), a ruff in three parts and a snowball of a tail on a short stalk. It is all bounce: the tail lags behind everything.
//
// `beast` writes every contract clip of a four-legged creature, planted by IK; Blizzhowl, Auroracle, Mufflo and Wooltug stand on it too, each with its own numbers,
// its own hair (`air`) and its own fidgets.
import { EYES, FEET, J, JAW, LEG, PIVOT } from '../sculpt/shiveruff.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { fourPaws } from './lib/kit.mjs';

const SIDES = ['L', 'R'];

/** The legs' joints, off the root. */
export const legJoints = (LEG_) => Object.entries(LEG_).flatMap(([n, l]) => [{ name: `leg${n}`, parent: 'root', at: l.hip }, { name: `shin${n}`, parent: `leg${n}`, at: l.knee }, { name: `foot${n}`, parent: `shin${n}`, at: l.ankle }]);
/** The eyes' joints: the open lens, and the lines of a shut and of a happy one, hidden until a clip swaps them in. */
export const eyeJoints = (eyes, parent = 'head', glad = true) => SIDES.flatMap((s) => [{ name: `eye${s}`, parent, at: eyes[s].at, rot: eyes[s].rot }, { name: `shut${s}`, parent, at: eyes[s].at, rot: eyes[s].rot, scale: HIDE }, ...(glad ? [{ name: `happy${s}`, parent, at: eyes[s].at, rot: eyes[s].rot, scale: HIDE }] : [])]);
/** face(kind, blink, o): eyes 'open' (narrowed by `blink`), 'shut' or 'happy'; the jaw from shut (0) to as sculpted (1) and wider. */
export const faceOf = (open, squint = 0.8, glad = true) => (kind = 'open', blink = 0, o = 0) => {
  const line = kind === 'happy' ? (glad ? 'happy' : 'shut') : kind === 'shut' || blink > 0.7 ? 'shut' : null;
  return { ...Object.fromEntries(SIDES.flatMap((s) => [[`eye${s}`, { s: line ? HIDE : [1, 1, 1 - squint * blink] }], [`shut${s}`, { s: line === 'shut' ? 1 : HIDE }], [`happy${s}`, { s: line === 'happy' ? 1 : HIDE }]])), jaw: { r: [open * (o - 1), 0, 0] } };
};

/**
 * Every contract clip of a creature on four legs. The numbers: `A` the stride, `lift` how high a paw goes, `pace` seconds per trot, `sink` how far the trunk may drop,
 * `rest` the mouth at rest (0 shut, 1 as sculpted), `bounce` 0 (stately) to 1 (a pup), `y0` where each paw stands off its square, `air(u, o)` everything that hangs,
 * `ears(up, turn)`, `rear` degrees it rears in triumph.
 */
export function beast({ LEG: L, PIVOT: P, face, ears, air, A = 2.7, lift = 1.9, pace = 0.5, sink = 3.4, rest = 0, bounce = 1, narrow = 0.7, idle = 4, look = 14, low = 0.2, rear = 0, calm = 0, glare = 0.3, toe = 5 }) {
  const names = Object.keys(L); const stand0 = fourPaws(L, P); const stand = (p, r, f) => stand0([p[0], p[1], p[2] - low], r, f); const F = (n) => n[0] === 'F'; const o = (n) => (n[1] === 'L' ? 1 : -1);
  const mid = (n) => { const m = names.filter((q) => F(q) === F(n)); return (L[m[0]].ankle[1] + L[m[1]].ankle[1]) / 2 - L[n].ankle[1]; };
  const up = (r) => toe * Math.sin((Math.max(0, r) * Math.PI) / 180);   // how high the ankle must go for toes that swing down
  const each = (fn) => Object.fromEntries(names.map((n) => [n, fn(n)])); const eyes = calm > 0.5 ? 0.12 : 0;
  const clips = {
    idle: { seconds: idle, pose: (t, u) => {
      const br = osc(u, 2); const q = K(u, [[0, 0], [0.14, 0], [0.24, look], [0.46, look], [0.57, -look * 0.85], [0.8, -look * 0.85], [0.92, 0]]);
      return merge(stand([0.35 * osc(u, 1), 0, -0.18 * osc(u, 2, 0.25)], [0, 0.8 * osc(u, 1), 0]), air(u, {}), { body: { s: [1 + 0.012 * br, 1, 1 + 0.012 * br] }, chest: { r: [0.8 * br, 0, q * 0.15], s: [1 + 0.012 * br, 1, 1 + 0.012 * br] }, head: { r: [1.5 * osc(u, 2, 0.35), q * 0.25, q] } }, face('open', Math.max(eyes, blinks(u, [[0.34, 0.375], [0.82, 0.85], [0.87, 0.9]])), Math.max(0, rest + 0.08 * osc(u, 4))), ears(0.3 * osc(u, 2, 0.1) + 0.9 * win(u, 0.6, 0.68, 0.03), 0.25 * q));
    } },
    walk: { seconds: pace, pose: (t, u) => {
      const feet = each((n) => {
        const v = (((u + (n === 'FL' || n === 'BR' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.52; const y0 = mid(n); const x = -o(n) * narrow;
        if (v < down) { const q = v / down; const r = 14 * smooth((q - 0.74) / 0.26); return { p: [x, y0 + A * (2 * q - 1), 0.8 * up(r)], r: [r, 0, 0] }; }
        const q = (v - down) / (1 - down); const r = K(q, [[0, 14], [0.35, 24], [0.8, -6], [1, 0]]); return { p: [x, y0 + A * (1 - 2 * smooth(q)), 0.8 * up(r) + lift * Math.sin(Math.PI * q)], r: [r, 0, 0] };
      });
      const b = osc(u, 2, -0.05); const s = osc(u, 1, 0.2);
      return merge(stand([0, 0, -0.25 + (0.18 + 0.3 * bounce) * b], [1.6 * bounce * osc(u, 2, 0.15), (1 + bounce) * s, 1.5 * s], feet), air(u, { back: 1, g: 1.2, cycles: 2 }), { chest: { r: [0, 0, -3 * s] }, head: { r: [-2 + (1 + 1.6 * bounce) * osc(u, 2, 0.2), -2 * s, 1.5 * s] } }, face('open', eyes, rest * 0.9), ears(-0.4 + 0.5 * osc(u, 2, 0.3)));
    } },
    idle_look: { seconds: 2.4, pose: (t, u) => {
      const k = K(u, [[0, 0], [0.14, 1], [0.44, 1], [0.58, -1], [0.84, -1], [1, 0]]); const a = Math.max(0, k); const b = Math.max(0, -k); const w = 0.35 + 0.65 * bounce;
      return merge(stand([-0.7 * k, 0.3 * Math.abs(k), 0], [0, 0, 0], { FL: { p: [0, -0.7 * a * w, 2.4 * a * w], r: [14 * a * w, 0, 0] }, FR: { p: [0, -0.7 * b * w, 2.4 * b * w], r: [14 * b * w, 0, 0] } }), air(u, { cycles: 2 }), { chest: { r: [0, 0, 3 * k] }, head: { r: [1, 17 * k * (0.5 + 0.5 * bounce), 9 * k] } }, face('open', Math.max(eyes, blinks(u, [[0.49, 0.54]])), rest * (1 - 0.8 * Math.abs(k))), ears(0.6 * Math.abs(k), 5 * k));
    } },
    windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85); return merge(stand([0, 1.9 * w, -0.4 * sink * w], [6 * w, 0, 0]), air(u, { up: 0.6 * w, g: 0.4 }), { chest: { r: [2 * w, 0, 0] }, head: { r: [-6 * w, 0, 0] } }, face('open', glare * w, rest * (1 - w)), ears(-1.3 * w)); } },
    lunge: { seconds: 0.3, pose: (t, u) => {
      const pre = K(u, [[0, 1], [0.24, 0]]); const h = K(u, [[0.05, 0], [0.38, 1], [0.6, 1], [1, 0]]); const fly = win(u, 0.02, 0.42, 0.2);
      const f = each((n) => ({ p: [0, (F(n) ? -1.2 : -0.45) * A * h, (F(n) ? 1.3 * lift : up(20)) * fly], r: [(F(n) ? -14 : 20) * fly, 0, 0] }));
      return merge(stand([0, 1.9 * pre - 1.2 * A * h, -0.4 * sink * pre + 1.6 * fly - 0.15 * sink * h], [6 * pre - 9 * fly + 5 * h, 0, 0], f), air(u, { back: 1.6 * h - 0.5 * pre, up: 0.6 * pre, g: 0.4 }), { chest: { r: [2 * pre + 3 * h, 0, 0] }, head: { r: [-6 * pre - 10 * fly + 2 * h, 0, 0] } }, face('open', glare, Math.max(rest * (1 - pre), 1.25 * K(u, [[0.05, 0], [0.28, 1], [0.46, 0.3], [1, 0]]))), ears(-1.4));
    } },
    hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const q = shake(u, 5); return merge(stand([0.4 * q, 1.5 * k, -0.3 * sink * k], [-4 * k, 3 * q, 2 * q]), air(u, { back: -1 * k, up: 0.5 * k, g: 1.2 }), { chest: { r: [-3 * k, 0, 3 * q] }, head: { r: [-11 * k, 8 * q, 7 * q + 6 * k] } }, face(u > 0.06 ? 'shut' : 'open', 0, Math.max(rest * (1 - k), 0.75 * k)), ears(-1.9 * k)); } },
    recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return merge(stand([0, 1.2 * k, -0.4 * sink * k], [2 * k, 0, 0]), air(u, { back: -0.5 * k, g: 0.5 }), { chest: { r: [2 * k, 0, 0] }, head: { r: [6 * k, 0, 3 * k] } }, face(k > 0.4 ? 'shut' : 'open', 0, rest * (1 - k)), ears(-1.5 * k)); } },
    faint: { seconds: 0.9, pose: (t, u) => {
      const j = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const w = Math.sin(TAU * 1.5 * u) * (1 - d);
      return merge(stand([0.8 * w, 0.8 * j, -sink * d], [-2 * j + 1 * d, 5 * w * (0.4 + 0.6 * bounce), 0], each((n) => ({ p: [1.5 * o(n) * d, (F(n) ? -0.7 : 0.6) * A * d, 0], r: [0, 0, 14 * o(n) * d] }))), air(u, { g: 1 - d, down: d }), { chest: { r: [-3 * j + 4 * d, 0, 3 * w] }, head: { r: [-9 * j + 10 * d, 9 * d + 6 * w, 6 * d] } }, face(u > 0.05 ? 'shut' : 'open', 0, Math.max(rest * (1 - smooth(u / 0.2)), 0.7 * j, 0.2 * d)), ears(-1.8 * d - 0.8 * j));
    } },
    celebrate: { seconds: 0.6, pose: (t, u) => {
      const g = win(u, 0, 0.22, 0.1) + win(u, 0.82, 1, 0.08); const h = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.16) / 0.68)))); const k = K(u, [[0.1, 0], [0.3, 1], [0.86, 1], [1, 0]]); const H_ = rear > 0 ? 0 : 1; const tr = osc(u, 5) * k;
      const f = rear > 0 ? each((n) => (F(n) ? { p: [0.3 * o(n) * k, -0.1 * rear * k, 0.42 * rear * k + 0.8 * o(n) * tr], r: [10 * k, 0, 0] } : {})) : each((n) => ({ p: [0, (F(n) ? -0.6 : 0.6) * h, 3.7 * h * bounce], r: [(F(n) ? 12 : 26) * h, 0, 0] }));
      return merge(stand([0, rear > 0 ? 0.08 * rear * k : 0, -0.25 * sink * g + 4.2 * h * bounce * H_ + 0.05 * rear * k], [-7 * h * H_ - rear * k, 3 * osc(u, 1) * H_, 0], f), air(u, { up: k, g: 1.4, cycles: 2 }), { chest: { r: [-3 * k, 0, 0] }, head: { r: [2 * g - 4 * k + 0.35 * rear * k, 7 * osc(u, 2) * k * bounce, 0] } }, face(k > 0.3 ? 'happy' : 'open', 0, Math.max(rest, 1.15 * k)), ears(1.0 * h - 0.5 * g));
    } },
    enter: { seconds: 0.45, pose: (t, u) => {
      const c = 1 - smooth((u - 0.2) / 0.4); const over = win(u, 0.48, 0.98, 0.16);
      return merge(stand([0, 0, -0.85 * sink * c + 0.5 * over], [0, 0, 0], each((n) => ({ p: [o(n) * c, (F(n) ? -1 : 1) * c, 0] }))), air(u, { up: over, down: 0.6 * c, g: 0.6 }), { body: { s: [1 + 0.05 * c, 1 + 0.03 * c, 1 - 0.06 * c + 0.03 * over * bounce] }, head: { r: [6 * c - 5 * over, 0, 0] } }, face(u < 0.3 ? 'shut' : 'open', 0, Math.max(rest * (1 - c), 0.8 * over)), ears(-1.6 * c + 0.9 * over));
    } },
    exit: { seconds: 0.35, pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return merge(stand([0, 1.1 * k, -0.35 * sink * k], [-10 * k * bounce, 0, 0]), air(u, { g: 0.5, up: 0.3 * k }), { chest: { r: [5 * k, 0, 0] }, head: { r: [9 * k, 0, 0] } }, face(k > 0.4 ? (bounce > 0.5 ? 'happy' : 'shut') : 'open', 0, rest * (1 - k)), ears(-0.5 * k)); } },
  };
  return { clips, stand, each };
}

const tails = ['tail1', 'tail2', 'tail3'];
const joints = [
  { name: 'root', at: [0, 0, 0] }, ...legJoints(LEG),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'head', parent: 'chest', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw }, ...eyeJoints(EYES),
  ...SIDES.map((s) => ({ name: `ear${s}`, parent: 'head', at: J.ear[s] })), { name: 'ruffC', parent: 'chest', at: J.ruffC }, ...SIDES.map((s) => ({ name: `ruff${s}`, parent: 'chest', at: J.ruffS[s] })),
  ...tails.map((n, i) => ({ name: n, parent: i ? tails[i - 1] : 'body', at: J.tail[i] })),
];
const face = faceOf(JAW.open, 0.75);
/** Ears: `up` pricks them (< 0 lays them flat), `turn` swivels both to one side. */
const ears = (up, turn = 0) => ({ earL: { r: [-6 * up, -7 * up, turn] }, earR: { r: [-6 * up, 7 * up, turn] } });
/** What hangs: the ruff rises and falls with the breath and flares (`up`), the snowball bobs and lags; `back` streams behind, `down` sinks to the ground. */
const air = (u, { g = 1, back = 0, up = 0, down = 0, cycles = 1 } = {}) => merge(wave(tails, u, { cycles, lag: 0.12, amp: [1.6 * g, 0, 5 * g], grow: 0.35 }), {
  tail1: { r: [6 * up - 4 * back - 5 * down, 0, 0] }, tail2: { r: [5 * up - 3 * back + 2 * down, 0, 0] }, tail3: { r: [4 * up, 0, 0], s: 1 + 0.03 * up },
  ruffC: { r: [2.4 * g * osc(u, cycles * 2, 0.1) + 7 * back - 9 * up - 14 * down, 0, 1.5 * g * osc(u, cycles, 0.2)], s: 1 + 0.03 * up }, ruffL: { r: [0, 1.8 * g * osc(u, cycles * 2, 0.3) - 5 * up, 3 * back], s: 1 + 0.03 * up }, ruffR: { r: [0, -1.8 * g * osc(u, cycles * 2, 0.4) + 5 * up, -3 * back], s: 1 + 0.03 * up },
});
const { clips, stand } = beast({ LEG, PIVOT, face, ears, air, A: 2.6, lift: 1.9, pace: 0.48, sink: 2.05, rest: 0.85, bounce: 1 });

Object.assign(clips, {
  // fidget: it shivers from nose to tail until ruff and snowball stand on end, then beams
  idle_shiver: { seconds: 2, pose: (t, u) => {
    const on = win(u, 0.08, 0.62, 0.05); const q = (l) => osc(u, 16, -l) * on; const glad = win(u, 0.66, 0.96, 0.06);
    return merge(stand([0.12 * q(0), 0, -0.7 * on + 0.5 * glad], [0, 1.4 * q(0.1), 0]), air(u, { up: 0.9 * on + 0.5 * glad, g: 0.5 }), { chest: { r: [0, 1.6 * q(0.15), 0] }, head: { r: [5 * on - 6 * glad, 2.4 * q(0.3), 7 * glad] }, tail3: { r: [0, 0, 3 * q(0.5)] } }, face(on > 0.4 ? 'shut' : glad > 0.4 ? 'happy' : 'open', 0, 0.85 * (1 - on) + 0.25 * glad), ears(-1.2 * on + 0.8 * glad));
  } },
  // fidget: a fox's pounce on the spot: it crouches, wiggles its rump, and dives nose first on something under the snow
  idle_pounce: { seconds: 2.4, pose: (t, u) => {
    const c = K(u, [[0, 0], [0.18, 1], [0.46, 1], [0.54, 0]]); const wig = osc(u, 9) * win(u, 0.2, 0.46, 0.04); const h = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.5) / 0.2)))); const nose = win(u, 0.62, 0.86, 0.08);
    const f = { FL: { p: [0, -1.4 * nose, 3.4 * h], r: [-10 * h, 0, 0] }, FR: { p: [0, -1.4 * nose, 3.4 * h], r: [-10 * h, 0, 0] }, BL: { p: [0, 0, 2.4 * h], r: [22 * h, 0, 0] }, BR: { p: [0, 0, 2.4 * h], r: [22 * h, 0, 0] } };
    return merge(stand([0.5 * wig, 1.6 * c - 1.0 * nose, -1.5 * c + 3.4 * h - 0.5 * nose], [5 * c - 7 * h + 8 * nose, 0, 4 * wig], f), air(u, { up: 0.8 * h + 0.6 * c, g: 1.2, cycles: 2 }), { head: { r: [-3 * c + 9 * nose, 0, 5 * osc(u, 10) * nose] }, tail2: { r: [0, 0, 7 * wig] } }, face(nose > 0.5 ? 'shut' : 'open', 0.25 * c, 0.85 * (1 - c) * (1 - nose)), ears(0.8 * c - 0.8 * nose));
  } },
});

export default rigDef({ joints, clips });
export { FEET };
