// Puffinch's rig: the chick that has just found out it has wings. The model is a sculpt (sculpt/puffinch.mjs) with its own skin weights; this file
// has the skeleton (its pivots) and the clips. Head and body are one egg: it looks by turning all of itself. The feet are planted by IK, the tuft
// on its crown bobs a beat behind, and the two ribbon feathers lie on the ground behind it and only sway sideways, so they never sink into it.
// The face swaps parts: eyes, shut and happy lines; the lower half of the beak opens.
import { EYES, J } from '../sculpt/puffinch.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { planted } from './lib/kit.mjs';
import { add, euler, matR, mm, mv, sub, tr } from './lib/limbs.mjs';

const TOE = 5.4; const HEEL = 1.2; const JAW = [-7, 24];   // the beak: shut, wide open (it is modelled ajar)
const SIDES = ['L', 'R'];
const eyeRot = (s) => euler([0, 1, 2].map((i) => EYES[s].axes.map((a) => a[i])));
const stand = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
/** The whole bird moved by `p` and leaned by `r` over planted feet; a foot that tips onto its toes or heel is raised by as much as they swing down. */
function stance(p = [0, 0, 0], r = [0, 0, 0], feet = {}) {
  const clear = (s, f) => { const a = ((f.r?.[0] ?? 0) * Math.PI) / 180; const q = f.p ?? [0, 0, 0]; const drop = (a > 0 ? TOE : -HEEL) * Math.sin(a) - J.ankle[s][2] * (1 - Math.cos(a)); return { ...f, p: [q[0], q[1], Math.max(q[2], drop)] }; };
  return stand(p, r, Object.fromEntries(Object.entries(feet).map(([s, f]) => [s, clear(s, f)])));
}
/** Both feet in the air with the body: tucked up by `t`, trailing back by `b`. */
const airborne = (h, t = 0.8, b = 0) => Object.fromEntries(SIDES.map((s) => [s, { p: [0, b, h + t], r: [Math.min(1, h) * 24, 0, 0] }]));
/** One foot's step in a walk of stride `A`, lifted by `lift`: flat on the ground for `down` of the cycle. */
function step(u, s, { A = 2.6, lift = 2.0, down = 0.56, inn = 0.8 } = {}) {
  const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const x = (s === 'L' ? -1 : 1) * inn;
  if (v < down) { const q = v / down; return { p: [x, A * (2 * q - 1), 0.4 * smooth((q - 0.76) / 0.24)], r: [-6 * smooth(1 - q / 0.16) + 24 * smooth((q - 0.72) / 0.28), 0, 0] }; }
  const q = (v - down) / (1 - down); return { p: [x, A * (1 - 2 * smooth(q)), 0.4 * (1 - q) + lift * Math.sin(Math.PI * q)], r: [K(q, [[0, 24], [0.35, 42], [0.8, -4], [1, -6]]), 0, 0] };
}
/** The face: eyes 'open' (`blink` 0..1 squashes them), 'shut' or 'happy'; the beak open by `o` (0..1). */
function face(kind = 'open', blink = 0, o = 0) {
  const line = kind === 'happy' ? 'happy' : kind === 'shut' || blink > 0.7 ? 'shut' : null; const e = line ? HIDE : [1, 1, 1 - 0.75 * blink]; const on = (k) => ({ s: line === k ? 1 : HIDE });
  return { eyeL: { s: e }, eyeR: { s: e }, shutL: on('shut'), shutR: on('shut'), happyL: on('happy'), happyR: on('happy'), jaw: { r: [JAW[0] + (JAW[1] - JAW[0]) * o, 0, 0] } };
}
/** The wings: `up` lifts them (degrees), `back` sweeps them behind, `beat` a flap of that many degrees, `n` flaps a clip, the hand lagging; `fold` curls the hand down, `r` adds to one side. */
function wings(u, { up = 0, back = 0, beat = 0, n = 2, fold = 0, r = {} } = {}) {
  const out = {};
  for (const s of SIDES) { const k = s === 'L' ? -1 : 1; const a = up + (r[s] ?? 0) + beat * osc(u, n); const b = beat * 0.7 * osc(u, n, -0.14) - fold; out[`wing${s}`] = { r: [0, k * a, -k * back] }; out[`wing2${s}`] = { r: [0, k * b, -k * back * 0.5] }; }
  return out;
}
const legJoints = SIDES.flatMap((s) => [{ name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] }]);
const faceJoints = (parent) => [{ name: 'jaw', parent, at: J.jaw }, ...SIDES.flatMap((s) => [{ name: `eye${s}`, parent, at: J.eye[s], rot: eyeRot(s) }, { name: `shut${s}`, parent, at: J.eye[s], rot: eyeRot(s), scale: HIDE }, { name: `happy${s}`, parent, at: J.eye[s], rot: eyeRot(s), scale: HIDE }])];
const wingJoints = (parent) => SIDES.flatMap((s) => [{ name: `wing${s}`, parent, at: J.wing[s] }, { name: `wing2${s}`, parent: `wing${s}`, at: J.wing2[s] }]);
/**
 * Keeps things that lie on the ground where they lie while the bird above them leans, breathes and squashes: the joints `names` (children of `body`,
 * resting at `at[i]`) get their own turn in the world's frame, and are only carried up by a hop. The pull of the body stays inside its feathers.
 */
function still(q, names, at) {
  const o = [0, 0, 0]; const root = q.root ?? {}; const body = q.body ?? {}; const Rr = matR(root.r ?? o); const Rb = matR(body.r ?? o); const s = Array.isArray(body.s) ? body.s : [1, 1, 1].map(() => body.s ?? 1); const rp = root.p ?? o; const bp = body.p ?? o;
  const out = { ...q };
  names.forEach((n, i) => {
    const want = add(at[i], [rp[0] * 0.6, rp[1] * 0.6, Math.max(0, rp[2] + 0.3)]); const inBody = mv(tr(Rb), sub(sub(mv(tr(Rr), sub(want, rp)), J.body), bp)).map((v, k) => v / s[k]);
    out[n] = { ...q[n], r: euler(mm(tr(mm(Rr, Rb)), matR(q[n]?.r ?? o))), p: sub(inBody, sub(at[i], J.body)) };
  });
  return out;
}

const joints = [
  { name: 'root', at: [0, 0, 0] }, ...legJoints, { name: 'body', parent: 'root', at: J.body }, ...faceJoints('body'), ...wingJoints('body'),
  { name: 'crest1', parent: 'body', at: J.crest[0] }, { name: 'crest2', parent: 'crest1', at: J.crest[1] },
  ...['a', 'b'].flatMap((n) => J[n].map((at, i) => ({ name: `${n}${i + 1}`, parent: i ? `${n}${i}` : 'body', at }))),
];

/** The egg: turned by `r`, breathing out by `puff`, squashed by `sq`. */
const egg = (r = [0, 0, 0], puff = 0, sq = 0) => ({ body: { r, s: [1 + 0.05 * puff + 0.08 * sq, 1 + 0.05 * puff + 0.08 * sq, 1 + 0.03 * puff - 0.11 * sq] } });
/** What trails: the tuft (`tip` bends it back) and the ribbons, which lie on the ground: they swing sideways. */
const trail = (u, { n = 2, g = 1, tip = 0, drag = 0 } = {}) => {
  const out = { crest1: { r: [-tip * 0.5 + 3 * g * osc(u, n, 0.1), 2.5 * g * osc(u, n, 0.3), 0] }, crest2: { r: [-tip * 0.7 + 5 * g * osc(u, n, -0.05), 4 * g * osc(u, n, 0.15), 0] } };
  for (const [k, c] of ['a', 'b'].entries()) for (let i = 0; i < 3; i++) out[`${c}${i + 1}`] = { r: [0, 0, 3.4 * g * osc(u, n / 2, 0.3 * k - 0.14 * i) - drag * (i ? 0.7 : 1)] };
  return out;
};

const clips = {
  // it rocks from foot to foot, looking about with all of itself; a hopeful twitch of the wings now and then
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const look = K(u, [[0, 0], [0.14, 0], [0.2, 20], [0.42, 20], [0.49, -16], [0.74, -16], [0.82, 0]]); const tilt = K(u, [[0, 0], [0.24, 0], [0.29, 8], [0.39, 8], [0.44, 0]]); const tw = win(u, 0.55, 0.7, 0.04); const br = osc(u, 2);
      return { ...stance([0.35 * osc(u, 1), 0, -0.3 - 0.2 * osc(u, 2, 0.25)], [0, 1.6 * osc(u, 1), 0]), ...egg([1 * br, 1.5 * osc(u, 1, 0.1) + tilt, look], 0.4 * br), ...face('open', blinks(u, [[0.17, 0.2], [0.46, 0.49], [0.52, 0.55], [0.86, 0.89]]), 0.1 + 0.25 * tw), ...wings(u, { beat: 3 + 13 * tw, n: 12, up: 2 + 12 * tw }), ...trail(u) };
    },
  },

  // a waddle in a hurry, wings out for balance
  walk: {
    seconds: 0.6,
    pose: (t, u) => { const s = osc(u, 1, 0.22); return { ...stance([0.7 * osc(u, 1, 0.02), 0, -0.5 + 0.4 * osc(u, 2, -0.05)], [5, 7 * s, 0], { L: step(u, 'L'), R: step(u, 'R') }), ...egg([-1, 3 * s, 6 * s]), ...face('open', 0, 0.25), ...wings(u, { up: 12, beat: 9, n: 2, back: 6 }), ...trail(u, { tip: 14, n: 2, g: 1.3 }) }; },
  },

  // fidget: head over on one side: and what are you?
  idle_look: {
    seconds: 2.4,
    pose: (t, u) => { const k = K(u, [[0, 0], [0.12, 1], [0.78, 1], [0.92, 0]]); const flip = K(u, [[0, 1], [0.44, 1], [0.52, -1], [1, -1]]); return { ...stance([0.7 * k * flip, 0, -0.3 - 0.3 * k], [3 * k, 7 * k * flip, 0]), ...egg([4 * k, 9 * k * flip, 14 * k * flip]), ...face('open', blinks(u, [[0.24, 0.28], [0.46, 0.5], [0.7, 0.74]]), 0.15), ...wings(u, { beat: 2, r: { L: 12 * k * flip, R: -12 * k * flip } }), ...trail(u) }; },
  },

  // fidget: flapping for all it is worth: a hop, a hop, nearly
  idle_flap: {
    seconds: 2.4,
    pose: (t, u) => { const on = win(u, 0.06, 0.76, 0.06); const h = (Math.max(0, Math.sin(TAU * (u - 0.12) / 0.4)) ** 0.8) * win(u, 0.12, 0.72, 0.03); const puffed = win(u, 0.78, 0.97, 0.06); return { ...stance([0, 0, -0.3 - 0.7 * on * (1 - h) + 3.4 * h - 0.6 * puffed], [-2 * on, 0, 0], airborne(3.0 * h, 0.4 * h)), ...egg([-6 * on + 6 * puffed, 3 * osc(u, 5) * on, 0], -0.4 * puffed, 0.35 * (on * (1 - h)) + 0.3 * puffed), ...face(on > 0.3 ? 'happy' : puffed > 0.4 ? 'shut' : 'open', 0, 0.1 + 0.6 * on + 0.5 * puffed), ...wings(u, { up: 18 * on - 12 * puffed, beat: 28 * on, n: 14 }), ...trail(u, { n: 4, g: 1 + 0.6 * on, tip: -8 * h }) }; },
  },

  // fidget: it bends down for a peck at something shiny, twice, and swallows it
  idle_peck: {
    seconds: 2.2,
    pose: (t, u) => { const lean = win(u, 0.06, 0.66, 0.1); const pk = Math.max(0, Math.sin(TAU * 2 * (u - 0.2) / 0.4)) * win(u, 0.2, 0.6, 0.03); const up = win(u, 0.68, 0.94, 0.07); return { ...stance([0, 0.6 * lean, -0.3 - 0.8 * lean - 0.4 * pk], [15 * lean + 9 * pk - 8 * up, 0, 0]), ...egg([7 * lean + 5 * pk - 6 * up, 0, 5 * lean], 0.3 * up, 0.2 * pk), ...face(up > 0.4 ? 'happy' : 'open', blinks(u, [[0.12, 0.16]]), 0.1 + 0.45 * pk), ...wings(u, { beat: 2, back: 16 * lean, up: 5 * lean + 8 * up }), ...trail(u, { tip: -12 * pk + 8 * up }) }; },
  },

  // battle: it rears back, wings up behind it, cross as can be
  windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85); return { ...stance([0, 0.9 * w, -0.3 - 1.1 * w], [-9 * w, 0, 0]), ...egg([-4 * w, 0, 0], 0.7 * w, 0.2 * w), ...face('open', 0.4 * w, 0), ...wings(u, { up: 34 * w, back: 22 * w }), ...trail(u, { n: 2, g: 0.4, tip: -8 * w }) }; } },

  // battle: head first with a hop; the beak lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => { const pre = K(u, [[0, 1], [0.24, 0]]); const hit = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]); const air = K(u, [[0.04, 0], [0.28, 1], [0.55, 0.2], [0.9, 0]]); return { ...stance([0, 0.9 * pre - 2.6 * hit, -0.3 - 1.1 * pre + 1.9 * air], [-9 * pre + 13 * hit, 0, 0], { L: { p: [0, -2.0 * hit + 1.4 * air, 2.2 * air], r: [28 * air, 0, 0] }, R: { p: [0, -2.0 * hit + 2.0 * air, 1.8 * air], r: [28 * air, 0, 0] } }), ...egg([-4 * pre + 5 * hit, 0, 0], 0.7 * pre), ...face('open', 0.3, hit), ...wings(u, { up: 34 * pre - 6 * hit, back: 22 * pre + 34 * hit }), ...trail(u, { n: 2, g: 0.4, tip: -8 * pre + 24 * hit }) }; },
  },

  // battle: hit: bowled back, wings and tuft flung up
  hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5); return { ...stance([0.5 * sh, 1.4 * k, -0.3 - 0.8 * k], [-10 * k, 3 * sh, 0]), ...egg([-5 * k, 5 * sh, 8 * sh], -0.3 * k, 0.6 * k), ...face(u > 0.06 ? 'shut' : 'open', 0, k), ...wings(u, { up: 42 * k, beat: 9, n: 3 }), ...trail(u, { n: 2, tip: -22 * k, g: 1.5 }) }; } },

  // battle: a smaller blow, taken behind its wings
  recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return { ...stance([0, 0.8 * k, -0.3 - 1.0 * k], [2 * k, 0, 0]), ...egg([4 * k, 0, 0], -0.2 * k, 0.5 * k), ...face(k > 0.3 ? 'shut' : 'open', 0, 0), ...wings(u, { up: 6 * k, back: -56 * k }), ...trail(u, { g: 0.5, tip: -8 * k }) }; } },

  // battle: knocked out: a wobble, and it sits down with a bump, wings spread on the ground
  faint: {
    seconds: 0.9,
    pose: (t, u) => { const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.24) / 0.42); const bump = win(u, 0.62, 0.88, 0.09); const sway = Math.sin(TAU * 1.5 * u) * (1 - d); return { ...stance([0.7 * sway, 0.6 * jolt, -0.3 - 1.9 * d + 0.4 * bump], [-7 * jolt + 4 * d, 8 * sway + 6 * d, 0]), ...egg([-4 * jolt + 3 * d, 4 * d, 5 * d], -0.3 * d, 0.7 * d - 0.3 * bump), ...face(u > 0.05 ? 'shut' : 'open', 0, 0.8 * jolt + 0.3 * d), ...wings(u, { up: 22 * jolt - 26 * d, beat: 5 * (1 - d), n: 4 }), ...trail(u, { g: 1 - d, tip: 34 * d }) }; },
  },

  // battle / evolution: it won! two hops and a flutter
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => { const h = Math.abs(Math.sin(TAU * u)) * win(u, 0, 1, 0.08); const k = win(u, 0.04, 0.96, 0.1); return { ...stance([0, 0, -0.3 - 0.7 * (k - h) + 3.4 * h], [-3 * k, 0, 0], airborne(3.2 * h, 0.4 * h)), ...egg([-4 * k, 6 * osc(u, 2) * k, 0], 0.3 * h, 0.3 * (k - h)), ...face(k > 0.4 ? 'happy' : 'open', 0, k), ...wings(u, { up: 24 * k, beat: 26 * k, n: 5 }), ...trail(u, { n: 4, g: 1.4, tip: 10 * osc(u, 2) }) }; },
  },

  // sent out: lands in a crouch with its wings round itself, stretches up, and there it is
  enter: { seconds: 0.45, pose: (t, u) => { const c = 1 - smooth((u - 0.2) / 0.38); const over = win(u, 0.46, 0.98, 0.16); return { ...stance([0, 0, -0.3 - 1.6 * c + 0.6 * over]), ...egg([7 * c - 4 * over, 0, 0], 0.6 * over, 0.7 * c - 0.3 * over), ...face(u < 0.34 ? 'shut' : over > 0.5 ? 'happy' : 'open', 0, over), ...wings(u, { up: 34 * over - 8 * c, back: -42 * c }), ...trail(u, { tip: 16 * c - 8 * over }) }; } },

  // recalled: a small bow, wings back
  exit: { seconds: 0.35, pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return { ...stance([0, 0, -0.3 - 0.8 * k], [7 * k, 0, 0]), ...egg([5 * k, 0, 0], 0, 0.3 * k), ...face(k > 0.4 ? 'happy' : 'open', 0, 0), ...wings(u, { up: 6 * k, back: 26 * k }), ...trail(u, { g: 0.5, tip: -6 * k }) }; } },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => still(merge(c.pose(t, u)), ['a1', 'b1'], [J.a[0], J.b[0]]) }])) });
