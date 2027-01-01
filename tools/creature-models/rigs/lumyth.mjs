// Lumyth's rig: a spirit girl who floats on her own hair. The model is a sculpt (sculpt/lumyth.mjs) that brings smooth skin
// weights; the pivots come from there, so this file is only the skeleton and the clips. Everything that hangs has its own
// joints and trails behind: the rope of hair (tail1…6) with the little galaxy at its end (disc, always turning), the curl, the
// side locks, the cape (cape, cape2, its two points capeL / capeR), four ribbons, two-part wings; the crown of stars (halo)
// turns slowly over the head. `orb` is a little galaxy kept inside the chest that a fidget and the attack take out.
// makeRig(opts) is shared by Lumyth Tenjin and Noxmyth.
import { CURL_N, HALO_TILT, J, TAIL_N } from '../sculpt/lumyth.mjs';
import { K, TAU, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { armPoser } from './lib/pose.mjs';
import { KEYS, TT, atHome, strainOf, swell, trailing } from './lib/signature.mjs';

const SIDES = ['L', 'R'];
const HIDE = 1e-3;

/** Arm poses as [upper arm, forearm] directions for the left arm. */
const ARMS = {
  back: [[0.8, 0.5, -0.1], [0.55, -0.2, 0.85]],
  push: [[0.35, -1, 0.3], [-0.1, -1, 0.42]],
  high: [[0.8, -0.25, 0.35], [0.3, -0.35, 1]],
  wide: [[1, -0.15, 0.0], [0.75, -0.35, 0.6]],
  shield: [[0.5, -0.8, 0.0], [-0.6, -0.45, 0.85]],
  limp: [[0.5, 0.05, -1], [0.1, -0.4, -1]],
  cup: [[0.45, -0.75, -0.55], [-0.45, -0.85, 0.3]],
  heart: [[0.4, -0.6, -0.75], [-0.75, -0.6, 0.45]],
  sky: [[0.72, -0.35, 0.72], [0.28, -0.3, 1]],             // both palms up to it, wide
  seed: [[0.42, -0.7, 0.5], [-0.42, -0.45, 0.85]],         // and closed round a point over the brow
  bring: [[0.55, -0.85, -0.05], [0.3, -1, 0.05]],          // brought down, open, towards the foe
};

export function makeRig(o = {}) {
  const P = o.J ?? J;
  const TN = o.tailN ?? TAIL_N; const CN = o.curlN ?? CURL_N;
  const tail = Array.from({ length: TN }, (_, i) => `tail${i + 1}`);
  const curl = Array.from({ length: CN }, (_, i) => `curl${i + 1}`);
  const joints = [
    { name: 'root', at: [0, 0, 0] },
    { name: 'body', parent: 'root', at: P.body },
    { name: 'chest', parent: 'body', at: P.chest },
    { name: 'head', parent: 'chest', at: P.head },
    ...SIDES.flatMap((s) => [
      { name: `eye${s}`, parent: 'head', at: P.eye[s], rot: P.eyeRot?.[s] ?? [0, 0, 0] },
      ...(o.happy === false ? [] : [{ name: `happy${s}`, parent: 'head', at: P.eye[s] }]),
      { name: `lock${s}`, parent: 'head', at: P.lock[s] },
      { name: `arm${s}`, parent: 'chest', at: P.shoulder[s] },
      { name: `fore${s}`, parent: `arm${s}`, at: P.elbow[s] },
      { name: `wing${s}`, parent: 'chest', at: P.wing[s] },
      { name: `wing2${s}`, parent: `wing${s}`, at: P.wing2[s] },
    ]),
    ...(o.halo === false ? [] : [{ name: 'halo', parent: 'head', at: P.halo, rot: HALO_TILT }]),
    ...curl.map((n, i) => ({ name: n, parent: i ? curl[i - 1] : 'head', at: P.curl[i] })),
    { name: 'cape', parent: 'chest', at: P.cape }, { name: 'cape2', parent: 'cape', at: P.cape2 },
    ...SIDES.map((s) => ({ name: `cape${s}`, parent: 'cape', at: P[`cape${s}`] })),
    ...SIDES.flatMap((s) => P.ribbon[s].flatMap(([a, b], i) => [{ name: `rib${s}${i + 1}a`, parent: 'cape2', at: a }, { name: `rib${s}${i + 1}b`, parent: `rib${s}${i + 1}a`, at: b }])),
    ...tail.map((n, i) => ({ name: n, parent: i ? tail[i - 1] : 'body', at: P.tail[i] })),
    { name: 'disc', parent: tail[TN - 1], at: P.disc },
    { name: 'orb', parent: 'chest', at: P.orb },
    ...(o.joints ?? []),
  ];

  const { arm, arms } = armPoser(P, { ...ARMS, ...o.arms });
  /** The eyes: open (0) to shut (1), or the happy arcs. */
  const eyes = (shut = 0, happy = false) => Object.fromEntries(SIDES.flatMap((s) => [
    [`eye${s}`, happy && o.happy !== false ? { s: HIDE } : { s: [1, 1, 1 - 0.92 * Math.min(1, Math.max(happy ? 0.45 : 0, shut))], p: [0, -0.12 * Math.min(1, Math.max(0, shut)), 0] }],
    [`happy${s}`, { p: [0, happy ? -0.66 : 0, 0] }],
  ]));
  /** Wings: `amp` of the beat about the vertical and `up` raised, both sides, the tips a little late. */
  const wings = (u, amp, cycles, { up = 0, back = 0 } = {}) => Object.fromEntries(SIDES.flatMap((s) => {
    const m = s === 'L' ? 1 : -1; const b = osc(u, cycles); const c = osc(u, cycles, -0.12);
    return [[`wing${s}`, { r: [0, m * (-up - amp * 0.35 * b), m * (back + amp * b)] }], [`wing2${s}`, { r: [0, m * (-up * 0.3 - amp * 0.25 * c), m * (back * 0.4 + amp * 0.55 * c)] }]];
  }));
  /**
   * Everything that hangs, in one slow current: `g` its strength, `back` how far it streams behind, `cycles` whole cycles.
   * `coil` bends the rope in its own plane.
   */
  const flow = (u, { g = 1, back = 0, cycles = 1, spin = 0, coil = 0, cape = 0, flare = 0 } = {}) => ({
    ...merge(wave(tail, u, { cycles, lag: 0.11, amp: [2.2 * g, 2.6 * g, 0], grow: 0.16 }), Object.fromEntries(tail.map((n, i) => [n, { r: [back * 0.42, coil * (i > 1 ? 1 : 0.3), 0] }]))),
    disc: { r: [0, spin * 360, 0] },
    ...wave(curl, u, { cycles: cycles * 2, lag: 0.12, amp: [2.5 * g, 4 * g, 0], grow: 0.35 }),
    ...Object.fromEntries(SIDES.map((s, i) => [`lock${s}`, { r: [back * 0.5 + 2.2 * g * osc(u, cycles * 2, 0.2 + 0.4 * i), (s === 'L' ? 1 : -1) * (2.5 * g * osc(u, cycles, 0.3 + 0.3 * i) - flare * 0.5), 0] }])),
    cape: { r: [back * 0.35 + cape + 1.2 * g * osc(u, cycles, 0.05), 0, 0] },
    cape2: { r: [back * 0.7 + cape + 2.6 * g * osc(u, cycles, -0.12), 1.8 * g * osc(u, cycles, 0.2), 0] },
    ...Object.fromEntries(SIDES.map((s, i) => { const m = s === 'L' ? 1 : -1; return [`cape${s}`, { r: [back * 0.5 + 3 * g * osc(u, cycles, 0.15 + 0.3 * i), m * (-flare + 3.5 * g * osc(u, cycles, -0.1 + 0.3 * i)), m * back * 0.4] }]; })),
    ...Object.fromEntries(SIDES.flatMap((s, i) => [1, 2].flatMap((q) => ['a', 'b'].map((e, j) => { const m = s === 'L' ? 1 : -1; const w = osc(u, cycles, 0.1 + 0.35 * i + 0.2 * q - 0.16 * j); return [`rib${s}${q}${e}`, { r: [back * (0.4 + 0.2 * j) + 4 * g * w, m * ((5 + 3 * j) * g * osc(u, cycles, 0.3 + 0.35 * i + 0.2 * q - 0.16 * j) - flare * 0.7), 0] }]; })))),
  });
  const halo = (deg = 0, z = 0, tip = 0) => ({ halo: { r: [tip, 0, deg], p: [0, 0, z] } });
  const orb = (k, at = [0, -4.4, 0.6], spin = 0) => (k > 0.01 ? { orb: { p: at.map((v) => v * Math.min(1, k * 1.4)), s: 1 + 1.4 * k, r: [0, spin, 0] } } : {});
  const x = { arm, arms, eyes, wings, flow, halo, orb, K, osc, win, smooth, merge, TAU };

  const clips = {
    // adrift: she rises and sinks on a slow breath, the palms weigh the air, the rope winds underneath
    idle: {
      seconds: 4,
      pose: (t, u) => {
        const br = osc(u, 1); const up = 0.5 + 0.5 * osc(u, 1, 0.05);
        const look = K(u, [[0, 0], [0.18, 0], [0.3, 13], [0.46, 13], [0.6, -10], [0.8, -10], [0.93, 0]]);
        return {
          body: { p: [0, 0, 0.75 * up], r: [1.5 * osc(u, 1, 0.3), 1.6 * osc(u, 1, 0.1), 2 * osc(u, 1, 0.25)] },
          chest: { r: [-1.5 * br, -1.2 * osc(u, 1, 0.05), 0], s: [1 + 0.01 * br, 1 + 0.015 * br, 1] },
          head: { r: [1.8 * osc(u, 1, 0.45), look * 0.3 + 1.5 * osc(u, 1, 0.2), look] },
          ...eyes(blinks(u, [[0.24, 0.27], [0.7, 0.73]])),
          ...arm('L', u, [[0, 'guard']], [0.05 * osc(u, 1, 0.1), 0, 0.09 * osc(u, 1, 0.12)]), ...arm('R', u, [[0, 'guard']], [-0.05 * osc(u, 1, 0.2), 0, 0.09 * osc(u, 1, 0.3)]),
          ...wings(u, 7, 2), ...flow(u, { spin: 1 }), ...halo(22 * osc(u, 1), 0.18 * osc(u, 1, 0.3)),
        };
      },
    },

    // gliding: she leans into it, the arms open behind her, cape and rope streaming
    walk: {
      seconds: 0.8,
      pose: (t, u) => ({
        body: { p: [0, 0, 0.9 + 0.3 * osc(u, 1)], r: [8, 1.5 * osc(u, 1), 0] }, chest: { r: [5, 0, 2 * osc(u, 1, 0.2)] },
        head: { r: [-11 + 1.5 * osc(u, 1, 0.3), 0, 0] }, ...eyes(0),
        ...arms(0.45, [[0, 'guard'], [1, 'back']], [0, 0, 0.07 * osc(u, 1)]),
        ...wings(u, 12, 1, { up: 4, back: 6 }), ...flow(u, { g: 1.3, back: 8, spin: 1 }), ...halo(22 * osc(u, 1), 0, -5),
      }),
    },

    // fidget: something in the sky; she tips her head back and follows it
    idle_look: {
      seconds: 2.6,
      pose: (t, u) => {
        const on = K(u, [[0, 0], [0.18, 1], [0.74, 1], [0.94, 0]]); const pan = K(u, [[0.18, 0], [0.42, 1], [0.6, 0.5], [0.74, 0.7], [0.94, 0]]);
        return {
          body: { p: [0, 0, 0.6 + 0.4 * on + 0.2 * osc(u, 1)], r: [-2 * on, 0, 7 * pan] }, chest: { r: [-3 * on, 0, 6 * pan] },
          head: { r: [-9 * on, 7 * pan, 20 * pan] }, ...eyes(blinks(u, [[0.5, 0.54]])),
          ...arm('L', u, [[0, 'guard'], [0.25, 'wide'], [0.7, 'wide'], [0.94, 'guard']], [0, 0, 0.05 * osc(u, 1)]), ...arm('R', u, [[0, 'guard']], [0, 0, 0.12 * on]),
          ...wings(u, 6, 2, { up: 5 * on }), ...flow(u, { spin: 1 }), ...halo(22 * osc(u, 1), 0.2 * on),
        };
      },
    },

    // fidget: she draws a little galaxy out of her chest, turns it between her palms, eyes shut in delight, and takes it back
    idle_stargaze: {
      seconds: 3.4,
      pose: (t, u) => {
        const on = K(u, [[0, 0], [0.16, 0], [0.32, 1], [0.76, 1], [0.92, 0]]); const h = K(u, [[0, 0], [0.18, 1], [0.8, 1], [0.95, 0]]);
        return {
          body: { p: [0, 0, 0.5 + 0.7 * on + 0.2 * osc(u, 2)], r: [-2 * h, 0, 3 * osc(u, 1) * h] }, chest: { r: [2 * h, 0, 0] },
          head: { r: [9 * h - 3 * on, 5 * osc(u, 1) * on, 0] }, ...eyes(0, u > 0.4 && u < 0.72),
          ...arms(h, [[0, 'guard'], [1, 'cup']], [0.04 * osc(u, 3) * on, 0, 0.05 * osc(u, 3, 0.2) * on]),
          ...orb(on, [0, -4.6, -0.2 + 0.25 * osc(u, 3)], 720 * smooth((u - 0.2) / 0.7)),
          ...wings(u, 8, 3, { up: 6 * on }), ...flow(u, { g: 1.2, spin: 2, flare: 5 * on }), ...halo(135 * smooth(u), 0.5 * on),
        };
      },
    },

    // fidget: a slow pirouette, cape and ribbons opening like a flower
    idle_twirl: {
      seconds: 2.4,
      pose: (t, u) => {
        const on = win(u, 0.05, 0.92, 0.2); const a = 360 * smooth((u - 0.1) / 0.75);
        return {
          body: { p: [0, 0, 0.5 + 1.8 * on], r: [0, 3 * on, a] }, chest: { r: [-3 * on, 0, 0] }, head: { r: [-6 * on, -4 * on, 8 * win(u, 0.05, 0.4, 0.12)] }, ...eyes(0, u > 0.25 && u < 0.78),
          ...arm('L', u, [[0, 'guard'], [0.25, 'high'], [0.75, 'high'], [1, 'guard']]), ...arm('R', u, [[0, 'guard'], [0.25, 'wide'], [0.75, 'wide'], [1, 'guard']]),
          ...wings(u, 9, 3, { up: 8 * on, back: 8 * on }), ...flow(u, { g: 1.1, spin: 2, flare: 17 * on, cape: 9 * on }), ...halo(180 * smooth(u), 0.6 * on),
        };
      },
    },

    // battle: she draws back and up, wings and arms opening, a galaxy lighting before her chest
    windup: {
      seconds: 0.25,
      pose: (t, u) => {
        const w = smooth(u / 0.85);
        return {
          body: { p: [0, 1.6 * w, 0.4 + 1.6 * w], r: [-11 * w, 0, 0] }, chest: { r: [-5 * w, 0, 0] }, head: { r: [11 * w, 0, 0] }, ...eyes(0.3 * w),
          ...arms(w, [[0, 'guard'], [1, 'back']]), ...orb(w * 0.8, [0, -3.6, 1.0], 200 * u),
          ...wings(u, 0, 1, { up: 16 * w, back: 20 * w }), ...flow(u, { g: 0.3, back: -7 * w, spin: u, flare: 8 * w }), ...halo(20 * u, 0.4 * w),
        };
      },
    },

    // battle: both palms thrust the galaxy at the foe; it lands at u = 0.4
    lunge: {
      seconds: 0.3,
      pose: (t, u) => {
        const hit = K(u, [[0.06, 0], [0.38, 1], [0.62, 1], [1, 0]]); const pre = K(u, [[0, 1], [0.3, 0]]);
        const fly = K(u, [[0.05, 0], [0.4, 1]]); const gone = K(u, [[0.44, 1], [0.64, 0]]);
        return {
          body: { p: [0, 1.6 * pre - 2.4 * hit, 0.4 + 1.6 * pre + 0.4 * hit], r: [-11 * pre + 17 * hit, 0, 0] }, chest: { r: [-5 * pre + 9 * hit, 0, 0] }, head: { r: [11 * pre - 20 * hit, 0, 0] }, ...eyes(0.25),
          ...arms(u, [[0, 'back'], [0.06, 'back'], [0.36, 'push'], [0.64, 'push'], [1, 'guard']]),
          orb: { p: [0, (-3.6 - 5.4 * fly) * Math.min(1, gone * 2), (1.0 + 2.8 * fly) * gone], s: Math.max(0.6, (2.1 + 1.6 * fly) * gone), r: [0, 200 + 500 * u, 0] },
          ...wings(u, 0, 1, { up: 16 * pre - 6 * hit, back: 20 * pre - 22 * hit }), ...flow(u, { g: 0.4, back: 20 * hit - 7 * pre, spin: u, flare: 8 * pre }), ...halo(20 + 25 * u, 0, -8 * hit),
        };
      },
    },

    // battle: hit. Knocked back, the arms flung open, the crown jolted askew
    hurt: {
      seconds: 0.26,
      pose: (t, u) => {
        const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
        return {
          body: { p: [0.4 * sh, 1.6 * k, 0.4], r: [-12 * k, 3 * sh, 3 * sh] }, chest: { r: [-8 * k, 0, 4 * sh - 6 * k] }, head: { r: [-14 * k, 6 * sh, 5 * sh + 8 * k] }, ...eyes(u > 0.06 ? 1 : 0),
          ...arms(k, [[0, 'guard'], [1, 'wide']], [0, 0, 0.1 * sh]),
          ...wings(u, 12, 3, { up: -8 * k, back: 14 * k }), ...flow(u, { g: 1.4, cycles: 2, back: -13 * k, spin: -0.2 * u, flare: 8 * k }), halo: { r: [-10 * k, 14 * k + 6 * sh, 0], p: [0.4 * k, 0.6 * k, 0.8 * k] },
        };
      },
    },

    // battle: a smaller blow, taken behind crossed palms and folded wings
    recoil: {
      seconds: 0.25,
      pose: (t, u) => {
        const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
        return {
          body: { p: [0, 1.1 * k, 0.4], r: [-5 * k, 0, 4 * k] }, chest: { r: [5 * k, 0, 0] }, head: { r: [9 * k, 0, 5 * k] }, ...eyes(0.9 * k),
          ...arms(k, [[0, 'guard'], [1, 'shield']]),
          ...wings(u, 0, 1, { up: 3 * k, back: -20 * k }), ...flow(u, { g: 0.6, back: -7 * k, spin: 0.1 * u }), ...halo(10 * u, 0.2 * k),
        };
      },
    },

    // battle: knocked out. The light goes; she folds forward and sinks into her own cape
    faint: {
      seconds: 0.9,
      pose: (t, u) => {
        const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.62); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
        return {
          body: { p: [0.5 * sway, 0.8 * jolt + 0.6 * d, 0.4 + 0.8 * jolt - 1.4 * d], r: [-9 * jolt + 6 * d, 4 * sway + 5 * d, 0] }, chest: { r: [-6 * jolt + 9 * d, 0, 4 * sway] }, head: { r: [-12 * jolt + 15 * d, 14 * d, 5 * sway] }, ...eyes(Math.max(jolt, d * 1.8)),
          ...arms(u, [[0, 'guard'], [0.16, 'wide'], [0.74, 'limp']]),
          ...wings(u, 4 * (1 - d), 2, { up: 6 * jolt - 24 * d, back: 10 * d }), ...flow(u, { g: 1 - d, back: -4 * jolt - 5 * d, spin: 0.3 * smooth(u), coil: 4 * d, flare: -6 * d }), halo: { r: [10 * d, 9 * d, 0], p: [0, -0.4 * d, -0.7 * d] },
        };
      },
    },

    // battle / evolution: she soars with her arms up, everything opening like a flower
    celebrate: {
      seconds: 0.6,
      pose: (t, u) => {
        const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.14, 0], [0.36, 1], [0.84, 1], [1, 0]]);
        return {
          body: { p: [0, 0, 0.4 - 0.3 * g + 2.4 * k], r: [4 * g - 4 * k, 0, 0] }, chest: { r: [5 * g - 8 * k, 0, 3 * osc(u, 3) * k] }, head: { r: [8 * g - 11 * k, 5 * osc(u, 3) * k, 0] }, ...eyes(0, u > 0.14 && u < 0.94),
          ...arms(u, [[0, 'guard'], [0.16, 'heart'], [0.38, 'high'], [0.82, 'high'], [1, 'guard']], [0, 0, 0.12 * osc(u, 3) * k]),
          ...wings(u, 12 * k, 3, { up: 16 * k, back: -10 * g + 8 * k }), ...flow(u, { g: 1.4, cycles: 2, spin: 1, flare: 15 * k, cape: 7 * k }), ...halo(180 * smooth(u), 1.2 * k),
        };
      },
    },

    // sent out: she unfolds out of her cape as it spins open
    enter: {
      seconds: 0.45,
      pose: (t, u) => {
        const c = 1 - smooth((u - 0.12) / 0.6); const over = win(u, 0.5, 0.98, 0.18);
        return {
          body: { p: [0, 0, 0.4 + 2.2 * c + 0.4 * over], r: [15 * c - 3 * over, 0, -110 * c] }, chest: { r: [14 * c - 4 * over, 0, 0] }, head: { r: [16 * c - 5 * over, 0, 0] }, ...eyes(u < 0.42 ? 1 : 0),
          ...arms(u, [[0, 'heart'], [0.25, 'heart'], [0.7, 'wide'], [1, 'guard']]),
          ...wings(u, 0, 1, { up: -8 * c + 12 * over, back: -34 * c + 8 * over }), ...flow(u, { g: 0.6, back: 6 * c, spin: smooth(u), flare: -8 * c + 12 * over, cape: 5 * over }), ...halo(120 * smooth(u) - 120, 1.4 * c),
        };
      },
    },

    // recalled: hands to the heart and a bow
    exit: {
      seconds: 0.35,
      pose: (t, u) => {
        const k = smooth(u / 0.55);
        return {
          body: { p: [0, 0, 0.4 + 0.8 * k], r: [8 * k, 0, 0] }, chest: { r: [8 * k, 0, 0] }, head: { r: [13 * k, 0, 0] }, ...eyes(0, u > 0.3),
          ...arms(k, [[0, 'guard'], [1, 'heart']]), ...wings(u, 0, 1, { up: -4 * k, back: -26 * k }), ...flow(u, { g: 0.6, spin: 0.4 * u, back: -3 * k }), ...halo(20 * u),
        };
      },
    },
    ...o.clips?.(x),
  };
  for (const n of o.drop ?? []) delete clips[n];
  const add = o.add ?? (() => null);
  return rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u), add(n, t, u, x)) }])) });
}

/**
 * Cosmic Miracle, the film (3.6 s): she sleeps folded over her own hands; she wakes and lifts her head, the palms go up to the sky and the
 * dust comes; the hands close round one point of light and she holds her breath. At 1.60 it is born and she is flung open like a flower;
 * then she brings the light down on the foe, and at last holds out her hands for what comes back. `x`: the pieces makeRig gives a clip.
 */
export const signature = (x) => ({
  seconds: TT, at: KEYS,
  pose: (t) => {
    const u = t / TT; const { osc, win } = x;
    const sleep = swell(t, 0.02, 0.18, 0.28, 0.62); const wake = swell(t, 0.36, 0.86, 1.2, 1.5); const seed = swell(t, 0.98, 1.38, 1.585, 1.62); const born = swell(t, 1.585, 1.66, 1.86, 2.12);
    const down = swell(t, 1.9, 2.1, 2.3, 2.7); const take = swell(t, 2.5, 2.86, 3.08, 3.45); const hush = swell(t, 1.36, 1.44, 1.585, 1.6); const q = swell(t, 1.12, 1.3, 1.36, 1.44) * strainOf(t);
    return {
      body: { p: [0, 0.6 * wake + 1.1 * seed - 1.4 * born - 2.4 * down, 0.4 - 0.7 * sleep + 2.2 * wake + 1.2 * seed + 3.6 * born + 1.6 * down + 2.3 * take + 0.25 * osc(u, 3)], r: [9 * sleep - 6 * wake + 5 * seed - 13 * born + 11 * down - 3 * take, 1.4 * osc(u, 2), 3 * osc(u, 2) * (1 - hush)] },
      chest: { r: [10 * sleep - 6 * wake + 5 * seed - 12 * born + 8 * down - 2 * take + 0.3 * q, 0, 0] }, head: { r: [20 * sleep - 13 * wake - 2 * seed - 10 * born - 8 * down + 5 * take + 0.4 * q, 7 * sleep + 5 * osc(u, 1) * take, 5 * wake * osc(t, 0.5)] },
      ...x.eyes(0, (t > 0.07 && t < 0.33) || (t > 1.05 && t < 1.59) || (t > 2.6 && t < 3.22)),   // the lids are shut in a smile, not narrowed
      ...x.arms(t, [[0, 'guard'], [0.18, 'heart'], [0.34, 'heart'], [0.86, 'sky'], [1.0, 'sky'], [1.38, 'seed'], [1.585, 'seed'], [1.66, 'wide'], [1.84, 'high'], [2.1, 'bring'], [2.36, 'bring'], [2.8, 'cup'], [3.1, 'heart'], [3.45, 'guard']], [0.05 * osc(t, 1.2) * wake, 0, 0.012 * q]),
      ...x.orb(Math.max(0.5 * seed, 0), [0, -5.2, 9.5], 500 * t),
      ...x.wings(u, 7 * (1 - hush) + 5 * take, 5, { up: -10 * sleep + 12 * wake - 6 * seed + 24 * born + 7 * down + 8 * take, back: -34 * sleep + 4 * wake - 16 * seed + 14 * born + 12 * down + 2 * take }),
      ...x.flow(u, { g: 1.1 * (1 - 0.8 * hush), cycles: 3, spin: 3, back: 7 * down - 3 * born, flare: -6 * sleep + 5 * wake - 5 * seed + 24 * born + 8 * take, cape: 9 * born }),
      ...x.halo(360 * smooth((t - 0.4) / 2.6), 0.5 * wake + 2.2 * born + 0.6 * take, -6 * wake),
    };
  },
});
/** What hangs follows by itself in it: drawn up while the dust gathers, blown wide open at the birth. */
export const blessed = (def, tailN = TAIL_N) => {
  const chain = (n, c) => Array.from({ length: c }, (_, i) => `${n}${i + 1}`);
  return atHome(trailing(def, [
    [chain('tail', tailN), { k: 220, c: 32, most: 5 }], [['cape', 'cape2'], { k: 120, c: 10, most: 40, end: [0, 3, -9] }],
    ...SIDES.map((s) => [[`cape${s}`], { k: 100, c: 9, most: 42, end: [s === 'L' ? 5 : -5, 1, -7] }]), ...SIDES.flatMap((s) => [1, 2].map((i) => [[`rib${s}${i}a`, `rib${s}${i}b`], { k: 80, c: 7, most: 46 }])),
  ], { wind: (t, n) => {
    const g = /^tail/.test(n) ? 0.12 : 1; const side = /L/.test(n) ? 1 : /R/.test(n) ? -1 : 0.15; const up = 46 * swell(t, 0.5, 1.0, 1.3, 1.42); const open = 380 * swell(t, 1.6, 1.64, 1.72, 2.0);
    return [g * (side * open + 5 * Math.sin(t * 5 + n.length)), 0.5 * g * open, g * (up + 0.35 * open) * (0.85 + 0.15 * Math.sin(t * 27 + n.charCodeAt(n.length - 1)))];
  } }));
};

export default blessed(makeRig({ clips: (x) => ({ signature: signature(x) }) }));
