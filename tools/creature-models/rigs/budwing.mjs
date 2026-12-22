// Budwing's rig: the grove hatchling on three pairs of stumps. The model is a sculpt (sculpt/budwing.mjs) with its own skin weights; the
// pivots come from it. Every foot is planted by IK; it trundles like a wind-up toy, its big head nodding, the leaf wings fluttering without
// ever lifting it, the bud on its stalk swinging after everything.
//
// drake() is the shared engine of the four-legged (and six-legged) dragons: Bloomdrake, Glacifang and Blizzraak build theirs with it, each
// with its own numbers, fidgets and layers.
import { EYES, J, LEG, TAIL_JOINTS } from '../sculpt/budwing.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { beat } from './lib/fly.mjs';
import { fourPaws } from './lib/kit.mjs';
import { euler, matR, mv, tr } from './lib/limbs.mjs';

const SIDES = ['L', 'R'];
const both = (n, r, p) => ({ [`${n}L`]: { r, ...(p ? { p } : {}) }, [`${n}R`]: { r: [r[0], -r[1], -r[2]], ...(p ? { p: [-p[0], p[1], p[2]] } : {}) } });

/** The joints of a pair of dragonEyes() and the face they make: open (blink 0..1 shuts them), shut or happy. */
export const eyeJoints = (E, happy = true) => SIDES.flatMap((s) => [['eye', 1], ['shut', HIDE], ...(happy ? [['happy', HIDE]] : [])].map(([n, k]) => ({ name: `${n}${s}`, parent: 'head', at: E[s].at, rot: euler(tr(E[s].axes)), ...(k === 1 ? {} : { scale: HIDE }) })));
export function eyes(kind = 'open', blink = 0) {
  const line = kind === 'happy' ? 'happy' : kind === 'shut' || blink > 0.8 ? 'shut' : null; const b = Math.min(1, Math.max(0, blink));
  const e = line ? HIDE : [1, 1 - 0.7 * smooth((b - 0.55) / 0.4), 1 - 0.88 * b]; const on = (n) => (line === n ? 1 : HIDE);
  return { eyeL: { s: e }, eyeR: { s: e }, shutL: { s: on('shut') }, shutR: { s: on('shut') }, happyL: { s: on('happy') }, happyR: { s: on('happy') } };
}

/** For a tail that lies on the ground (its root pivot at `at`): it gives back what the body above it sinks and pitches. Wraps a finished pose. */
export const lying = (at, k = 0.96) => (pose) => { const { p, r } = pose.root; const R = matR(r); const dz = mv(R, at)[2] + p[2] - at[2]; return merge(pose, { tail1: { p: mv(tr(R), [0, 0, -k * dz]), r: euler(tr(R)).map((x) => x * k) } }); };
export const wrapped = (clips, fn) => Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => fn(c.pose(t, u)) }]));

/**
 * A winged dragon on `LEG` (named F.L, B.R …, any number of pairs) whose sculpt gives the pivots J { body, chest, head, jaw, wing, wing2, tail }.
 * `extra` joints hang off what you say. Numbers: `z0` how far it stands below its modelled height, `sink` how far it can drop before the belly
 * touches, `step` half a stride, `foot` how high a paw lifts, `trot` seconds per stride, `leap` how far it springs, `rear` degrees it rears up,
 * `roar` degrees the jaw drops, `tail` a tail of its own (u, { amp, c, lift, curl }) => pose, `flap` degrees of a wing beat, `wingK` how much of a clip's raise the wings take (wrists near the middle meet), `quick` 0 (heavy) to 1 (skittish). Returns { joints, clips, and the pieces }.
 */
export function drake({ J: P, LEG: L, E, happy = true, tailN, extra = [], phase = (n) => (n === 'FL' || n === 'BR' ? 0 : 0.5), z0 = 0.3, sink = 3, step = 2.6, foot = 2, trot = 0.72, leap = 3, rear = 20, roar = 26, flap = 12, quick = 0.5, tailAmp = 6, tailUp = 0, calm = 1, chin = 0, wingK = 1, tail: ownTail = null }) {
  const names = Object.keys(L); const front = names.filter((n) => n[0] === 'F'); const tails = Array.from({ length: tailN }, (_, i) => `tail${i + 1}`);
  const joints = [
    { name: 'root', at: [0, 0, 0] },
    ...names.flatMap((n) => [{ name: `leg${n}`, parent: 'root', at: L[n].hip }, { name: `shin${n}`, parent: `leg${n}`, at: L[n].knee }, { name: `foot${n}`, parent: `shin${n}`, at: L[n].ankle }]),
    { name: 'body', parent: 'root', at: P.body }, { name: 'chest', parent: 'body', at: P.chest }, { name: 'head', parent: 'chest', at: P.head }, { name: 'jaw', parent: 'head', at: P.jaw },
    ...eyeJoints(E, happy),
    ...(P.wing ? SIDES.flatMap((s) => [{ name: `wing${s}`, parent: 'chest', at: P.wing[s] }, { name: `wing2${s}`, parent: `wing${s}`, at: P.wing2[s] }]) : []),
    ...tails.map((n, i) => ({ name: n, parent: i ? tails[i - 1] : 'body', at: P.tail[i] })),
    ...extra,
  ];
  const stand0 = fourPaws(L, P.body);
  const stand = (p = [0, 0, 0], r, feet) => stand0([p[0], p[1], p[2] - z0], r, feet);
  const feet = (list, f) => Object.fromEntries(list.map((n) => [n, f(n, n.at(-1) === 'L' ? 1 : -1)]));
  /** The wings: `up` raises them (degrees), `back` folds them along the body (minus brings them forward), `g` x `c` flutters, the tips late. */
  const wings = (u, { up: up0 = 0, back = 0, g = 3, c = 2, tip = 1 } = {}) => { const up = up0 > 0 ? up0 * wingK : up0; return merge(both('wing', [0, -up - g * osc(u, c), back + 0.4 * g * osc(u, c, 0.25)]), both('wing2', [0, (-0.35 * up - 1.3 * g * osc(u, c, -0.14)) * tip, 0.5 * back + 0.5 * g * osc(u, c, 0.1)])); };
  /** The tail: a wave down it, `lift` raising it (shared over the first links), `curl` to the side. */
  const tail = ownTail ?? ((u, { amp = tailAmp, c = 1, lift = 0, curl = 0, wag = 0.4 } = {}) => merge(wave(tails, u, { cycles: c, lag: 0.12, amp: [0.3 * amp, 0, amp], grow: wag }), Object.fromEntries(tails.map((n, i) => [n, { r: [(lift + tailUp) * (i === 0 ? 1 : i === 1 ? 0.5 : 0.2), 0, curl * (0.6 + 0.3 * i)] }]))));
  const jaw = (a) => ({ jaw: { r: [a, 0, 0] } });
  const q = quick; const D = sink;
  const gait = (u, A = step, H = foot) => feet(names, (n) => {
    const v = (((u + phase(n)) % 1) + 1) % 1; const down = 0.55;
    if (v < down) { const w = v / down; return { p: [0, A * (2 * w - 1), 0.35 * smooth((w - 0.78) / 0.22)], r: [-6 * smooth(1 - w / 0.16) + 14 * smooth((w - 0.74) / 0.26), 0, 0] }; }
    const w = (v - down) / (1 - down); return { p: [0, A * (1 - 2 * smooth(w)), 0.35 * (1 - w) + H * Math.sin(Math.PI * w)], r: [K(w, [[0, 14], [0.4, 26], [0.85, -4], [1, -6]]), 0, 0] };
  });

  const clips = {
    // standing: it breathes from the chest, looks about, blinks; the wings settle and lift
    idle: {
      seconds: 4,
      pose: (t, u) => {
        const br = osc(u, 2); const look = K(u, [[0, 0], [0.15, 0], [0.25, 17], [0.45, 17], [0.57, -14], [0.8, -14], [0.92, 0]]);
        return merge(stand([0.25 * osc(u, 1), 0.15 * osc(u, 1, 0.25), -0.16 * osc(u, 2, 0.25)], [0.4 * osc(u, 1, 0.2), 0.8 * osc(u, 1), 0]), {
          chest: { r: [-1.2 * osc(u, 2, 0.1), 0, look * 0.14], s: [1 + 0.012 * br, 1, 1 + 0.012 * br] }, head: { r: [1.8 * osc(u, 2, 0.4) + chin, look * 0.28, look * calm] },
        }, jaw(0.6 + 0.6 * osc(u, 2, 0.5)), eyes('open', blinks(u, [[0.34, 0.375], [0.84, 0.87], [0.9, 0.925]])), wings(u, { g: 3 }), tail(u));
      },
    },
    walk: {
      seconds: trot,
      pose: (t, u) => { const s = osc(u, 1, 0.22); return merge(stand([0.3 * s, 0, -0.35 + 0.3 * osc(u, 2, 0.05)], [0.8 * osc(u, 2, 0.3), 1.8 * s, 0], gait(u)), { body: { r: [0, 0, 2.2 * s] }, chest: { r: [1.4 * osc(u, 2, 0.2), 0, -3.4 * s] }, head: { r: [1 + 2.6 * osc(u, 2, 0.35) + chin, 1.6 * s, 2.2 * s] } }, jaw(1), eyes('open', 0.08), wings(u, { g: 5, c: 2, up: 3 }), tail(u, { amp: tailAmp * 1.2, lift: 5 })); },
    },
    // fidget: the head tips to one side and it stares, very interested
    idle_look: {
      seconds: 2.6,
      pose: (t, u) => {
        const on = K(u, [[0, 0], [0.16, 1], [0.76, 1], [0.94, 0]]);
        return merge(stand([0.6 * on, -0.4 * on, -0.3 * on + 0.1 * osc(u, 2)], [2 * on, 0, 2 * on]), { chest: { r: [3 * on, 0, 9 * on] }, head: { r: [4 * on + chin, (10 + 5 * q) * on, 18 * on] } }, jaw(1), eyes('open', blinks(u, [[0.42, 0.46], [0.5, 0.54], [0.88, 0.92]])), wings(u, { g: 2, up: 9 * on }), tail(u, { amp: tailAmp * 1.3, c: 2 }));
      },
    },
    // battle: sinks back on its haunches, wings up
    windup: {
      seconds: 0.25,
      pose: (t, u) => { const w = smooth(u / 0.85); return merge(stand([0, 0.62 * leap * w, -0.5 * D * w], [5 * w, 0, 0]), { chest: { r: [2 * w, 0, 0] }, head: { r: [-3 * w + chin, 0, 0] } }, jaw(7 * w), eyes('open', 0.3 * w), wings(u, { g: 1, c: 1, up: 24 * w, back: -7 * w }), tail(u, { amp: 2, lift: 14 * w })); },
    },
    // battle: the spring and the bite, wings slamming down; it lands at u = 0.4
    lunge: {
      seconds: 0.3,
      pose: (t, u) => {
        const pre = K(u, [[0, 1], [0.22, 0]]); const air = K(u, [[0.04, 0], [0.24, 1], [0.44, 0]]); const hit = K(u, [[0.1, 0], [0.38, 1], [0.62, 1], [1, 0]]);
        return merge(stand([0, 0.62 * leap * pre - leap * hit, -0.5 * D * pre + 0.75 * leap * air - 0.2 * D * hit], [5 * pre - 9 * air + 6 * hit, 0, 0], feet(front, (n, o) => ({ p: [0, -1.25 * leap * hit, (1.1 * leap + 0.4 * o) * air], r: [-22 * air, 0, 0] }))),
          { chest: { r: [2 * pre + 4 * hit, 0, 0] }, head: { r: [-3 * pre - 14 * air - 2 * hit + chin, 0, 0] } }, jaw(7 * pre + roar * 1.1 * K(u, [[0.05, 0], [0.26, 1], [0.44, 0.2], [1, 0]])), eyes('open', 0.25), wings(u, { g: 0, up: 24 * pre - 22 * hit, back: 12 * hit - 7 * pre }), tail(u, { amp: 3, lift: 14 * pre + 5 }));
      },
    },
    // battle: hit: thrown back, a yelp, wings flung open
    hurt: {
      seconds: 0.26,
      pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5); return merge(stand([0.4 * sh, 0.55 * leap * k, -0.3 * D * k], [-4 * k, 3 * sh, 2 * sh]), { chest: { r: [-5 * k, 0, 4 * sh] }, head: { r: [-10 * k + chin, 8 * sh, 7 * sh + 5 * k] } }, jaw(0.65 * roar * k), eyes(u > 0.06 ? 'shut' : 'open'), wings(u, { g: 9 * (1 - u), c: 5, up: 20 * k, back: -8 * k }), tail(u, { amp: 4, lift: -4 * k })); },
    },
    recoil: {
      seconds: 0.25,
      pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return merge(stand([0, 0.4 * leap * k, -0.35 * D * k], [1 * k, 0, 0]), { chest: { r: [2 * k, 0, 0] }, head: { r: [8 * k + chin, 0, 6 * k] } }, jaw(0.5), eyes(k > 0.5 ? 'shut' : 'open', k), wings(u, { g: 2, c: 1, up: -8 * k, back: 14 * k }), tail(u, { amp: 3 })); },
    },
    // battle: knocked out: the legs slide out and the belly goes down, the chin after it
    faint: {
      seconds: 0.9,
      pose: (t, u) => {
        const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.55); const d2 = smooth((u - 0.3) / 0.5); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
        return merge(stand([0.5 * sway, 0.8 * jolt, -D * d], [-4 * jolt + 2 * d2, 2 * sway - 2 * d2, 0], feet(names, (n, o) => ({ p: [o * 1.3 * d, n[0] === 'F' ? -1.4 * d : 0.8 * d2, 0], r: [0, 0, o * 12 * d] }))),
          { chest: { r: [-4 * jolt + 6 * d2, 0, 3 * sway] }, head: { r: [-10 * jolt + 9 * d2 + chin, 11 * d2, 6 * sway - 6 * d2] } }, jaw(0.5 * roar * jolt + 4 * d), eyes(u > 0.05 ? 'shut' : 'open'), wings(u, { g: 5 * (1 - d), c: 3, up: 14 * jolt - 20 * d2, back: 16 * d2 }), tail(u, { amp: tailAmp * (1 - d), lift: 3 * d }));
      },
    },
    // battle / evolution: rears up, wings beating, and crows
    celebrate: {
      seconds: 0.6,
      pose: (t, u) => {
        const g = win(u, 0, 0.24, 0.1); const k = K(u, [[0.14, 0], [0.36, 1], [0.76, 1], [0.98, 0]]); const tr2 = Math.sin(TAU * 6 * u) * k; const back = Math.max(...names.map((n) => L[n].hip[1])) - P.body[1];
        return merge(stand([0, 0.4 * leap * k, -0.45 * D * g + back * 0.55 * Math.sin((rear * Math.PI) / 180) * k], [3 * g - rear * k, 0, 0], feet(front, (n, o) => ({ p: [0.4 * o * k, -1.0 * k, (0.36 * rear + 0.7 * o * tr2 * 0.5) * k], r: [10 * k, 0, 0] }))),
          { chest: { r: [2 * g - 3 * k, 0, 0.8 * tr2] }, head: { r: [6 * g + 0.4 * rear * k + chin, 5 * osc(u, 2) * k * q, 1.2 * tr2] } }, jaw(0.95 * roar * k), eyes(k > 0.35 && happy ? 'happy' : 'open', 0.3 * g), wings(u, { g: flap * 1.4 * k, c: 3, up: 20 * k - 8 * g }), tail(u, { amp: tailAmp * 1.6, c: 2, lift: 8 * k }));
      },
    },
    // sent out: lands flat with its wings spread and bobs up
    enter: {
      seconds: 0.45,
      pose: (t, u) => { const c = 1 - smooth((u - 0.2) / 0.45); const over = win(u, 0.52, 0.98, 0.16); return merge(stand([0, -0.2 * c, -0.75 * D * c + 0.35 * over], [2 * c - 2 * over, 0, 0]), { chest: { r: [3 * c - 3 * over, 0, 0] }, head: { r: [5 * c - 7 * over + chin, 0, 0] } }, jaw(1 + 0.4 * roar * over), eyes(u < 0.24 ? 'shut' : over > 0.5 && happy ? 'happy' : 'open'), wings(u, { g: 0, up: 26 * c + 8 * over, back: -6 * c }), tail(u, { amp: 4, lift: 10 * c })); },
    },
    // recalled: a bow over its front paws, wings folding
    exit: {
      seconds: 0.35,
      pose: (t, u) => { const k = win(u, 0, 1.2, 0.38); return merge(stand([0, 0.2 * leap * k, -0.3 * D * k], [4 * k, 0, 0]), { chest: { r: [2 * k, 0, 0] }, head: { r: [6 * k + chin, 0, 0] } }, jaw(0.5), eyes(k > 0.4 ? (happy ? 'happy' : 'shut') : 'open', k), wings(u, { g: 1, c: 1, up: -6 * k, back: 16 * k }), tail(u, { amp: 4, lift: 6 * k })); },
    },
  };
  /** In the air (Ewa Utopia): level, the legs tucked, wide slow beats. */
  const fly = ({ seconds = 1.6, up = 34, down = 30, pitch = 6, tuck = 34, open = 0, tip = 0, beats = 2 } = {}) => ({
    seconds,
    pose: (t, u) => {
      const w = beat(u, beats); const w2 = beat(u, beats, 0.1); const a = (x) => (x > 0 ? up * x : down * x); const rise = 0.9 * (1 - smooth((w + 1) / 2));
      return merge({ root: { p: [0, 0, rise], r: [pitch, 0, 0] } }, Object.fromEntries(names.flatMap((n) => [[`leg${n}`, { r: [tuck, 0, 0] }], [`shin${n}`, { r: [(n[0] === 'F' ? 1.1 : 0.5) * tuck, 0, 0] }], [`foot${n}`, { r: [0.5 * tuck, 0, 0] }]])),
        { chest: { r: [-1.5 * w, 0, 0] }, head: { r: [-pitch - 1.5 * osc(u, beats) + chin, 0, 1.5 * osc(u, 1)] } }, jaw(1.5), eyes('open', 0.12), both('wing', [0, -a(w) - open, 0]), both('wing2', [0, -0.55 * a(w2) - tip, 0]), tail(u, { amp: 4, lift: 5 }));
    },
  });
  /** Layers on top of a clip: { clip: (t, u) => pose }. */
  const layered = (add) => Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u), add[n]?.(t, u)) }]));
  return { joints, clips, layered, stand, feet, wings, tail, jaw, eyes, gait, fly, tails };
}

// ==== Budwing ============================================================================================================

const PH = { FL: 0, MR: 0, BL: 0, FR: 0.5, ML: 0.5, BR: 0.5 };
const D = drake({
  J, LEG, E: EYES, tailN: TAIL_JOINTS, phase: (n) => PH[n], z0: 0.1, sink: 2.3, step: 1.7, foot: 1.5, trot: 0.6, leap: 2.6, rear: 13, roar: 24, flap: 15, quick: 1, tailAmp: 5,
  extra: [{ name: 'bud', parent: 'tail3', at: J.bud }, ...SIDES.map((s) => ({ name: `twig${s}`, parent: 'head', at: J.twig[s] }))],
});
const { eyes: face, jaw, stand, tail, wings } = D;
/** The bud on its stalk nods after everything; the twigs quiver. */
const bud = (u, g = 1, c = 2, k = 0) => ({ bud: { r: [6 * g * osc(u, c, -0.3), 7 * g * osc(u, c, -0.1), 0], s: 1 + k }, twigL: { r: [0, 1.2 * g * osc(u, 2 * c), 0] }, twigR: { r: [0, 1.2 * g * osc(u, 2 * c, 0.2), 0] } });
const g = { idle: [1, 2], walk: [1.5, 2], idle_look: [1.2, 2], windup: [0.6, 1], lunge: [2, 1], hurt: [2.4, 2], recoil: [1.2, 1], faint: [1, 1], celebrate: [2.2, 3], enter: [2, 1], exit: [1, 1] };

const fidgets = {
  // fidget: it looks round at its own bud, which swells and glows with stored sunlight
  idle_bud: {
    seconds: 3,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.76, 1], [0.94, 0]]); const p = Math.max(0, osc(u, 3, -0.2)) * on;
      return merge(stand([-0.5 * on, 0, -0.2 * on], [0, -1.5 * on, 4 * on]), { chest: { r: [0, 0, 14 * on] }, head: { r: [-3 * on, 5 * on, 34 * on] } }, face(win(u, 0.42, 0.74, 0.03) > 0.5 ? 'happy' : 'open', blinks(u, [[0.3, 0.34]])), jaw(1 + 5 * p), wings(u, { g: 4, c: 3, up: 8 * on }), tail(u, { amp: 2, lift: 11 * on, curl: -13 * on }), bud(u, 0.7, 3, 0.3 * p));
    },
  },
  // fidget: it tries to fly: crouches, beats its little wings like mad, leaves the ground by a hand and plumps down again
  idle_flap: {
    seconds: 2.6,
    pose: (t, u) => {
      const g0 = win(u, 0.06, 0.26, 0.08); const on = win(u, 0.22, 0.76, 0.05); const up = K(u, [[0.26, 0], [0.42, 1], [0.6, 0.85], [0.7, 0]]); const plop = win(u, 0.7, 0.84, 0.05); const z = 2.2 * up;
      return merge(stand([0, 0, -1.4 * g0 + z - 1.6 * plop], [3 * g0 - 5 * up, 0, 0], D.feet(Object.keys(LEG), (n, o) => ({ p: [0.25 * o * up * osc(u, 9), 0.4 * up, z * 0.86], r: [16 * up, 0, 0] }))), { chest: { r: [2 * g0 - 4 * up + 4 * plop, 0, 0] }, head: { r: [6 * g0 - 9 * up + 8 * plop, 0, 0] } },
        face(plop > 0.4 ? 'shut' : 'open', 0.3 * g0 + blinks(u, [[0.88, 0.93]])), jaw(2 + 9 * on), wings(u, { g: 24 * on, c: 13, up: 12 * on + 10 * g0 }), tail(u, { amp: 4, c: 3, lift: 8 * on }), bud(u, 1 + on, 5));
    },
  },
};
export default rigDef({ joints: D.joints, clips: { ...D.layered(Object.fromEntries(Object.entries(g).map(([n, [a, c]]) => [n, (t, u) => bud(u, a, c)]))), ...fidgets } });
