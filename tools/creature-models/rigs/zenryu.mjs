// Zenryu's rig: the martial artist. The model is a sculpt (sculpt/zenryu.mjs) that brings its own smooth skin weights,
// so this file only has the skeleton (the pivots come from the sculpt) and the clips.
//
// The feet are planted by IK (legIk): a clip moves the hips and says where the feet are, the knees follow. The arms are
// posed by direction (aimArm): the rest pose is its guard, right fist by the chin, left forearm across the chest.
// Beyond the biped template's joints: chest, jaw, shins and feet, eyes that narrow to a slit, eight tail links, the
// mane (crest, sides, three links down the back), the sash ends and the four wind rings.
import Z from '../sculpt/zenryu.mjs';
import { K, TAU, hash, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { add, aimArm, cross, dot, lerp, mul, mv, sub, tr, unit } from './lib/limbs.mjs';
import { armPoser, eyeSlits as eyes, planted } from './lib/pose.mjs';
import { KEYS, TT, atHome, strainOf, swell, trailing } from './lib/signature.mjs';
import { skeleton } from './lib/spring.mjs';

/** The rig over a sculpt made by make() in sculpt/zenryu.mjs; `majin` trades the wind rings for sparks and a crown of flames. */
export function zenryuRig({ HEAD, J, RINGS, SASH, SPARKS, TAIL_JOINTS }, { majin = false } = {}) {
  const SIDES = ['L', 'R'];
  const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);
  const mane = ['mane1', 'mane2', 'mane3'];

  const joints = [
    { name: 'root', at: [0, 0, 0] },
    ...SIDES.flatMap((s) => [
      { name: `leg${s}`, parent: 'root', at: J.hip[s] },
      { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] },
      { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] },
    ]),
    { name: 'body', parent: 'root', at: J.body },
    { name: 'chest', parent: 'body', at: J.chest },
    { name: 'head', parent: 'chest', at: J.head },
    { name: 'jaw', parent: 'head', at: J.jaw },
    // the eyes' own up is across the lids, so a flat scale shuts them along the slant
    ...SIDES.map((s) => ({ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: [HEAD.pitch, s === 'L' ? -19 : 19, 0] })),
    { name: 'crest', parent: 'head', at: J.crest },
    ...SIDES.map((s) => ({ name: `mane${s}`, parent: 'head', at: J.maneSide[s] })),
    ...mane.map((n, i) => ({ name: n, parent: i === 0 ? 'chest' : mane[i - 1], at: J.mane[i] })),
    ...SIDES.flatMap((s) => [
      { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] },
      { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] },
      { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] },
    ]),
    ...tails.map((n, i) => ({ name: n, parent: i === 0 ? 'body' : tails[i - 1], at: J.tail[i] })),
    ...SASH.flatMap((pts, i) => [{ name: `sash${i + 1}a`, parent: 'body', at: pts[0] }, { name: `sash${i + 1}b`, parent: `sash${i + 1}a`, at: pts[2] }]),
    ...(majin ? [] : RINGS.map((r, i) => ({ name: `ring${i + 1}`, parent: 'root', at: r.at, rot: r.tilt }))),
    ...(majin ? [{ name: 'flame', parent: 'crest', at: [0, 2.6, 33] }] : []),
    ...SPARKS.map(([at], i) => ({ name: `spark${i + 1}`, parent: 'root', at })),
  ];

  // ---- pieces ---------------------------------------------------------------------------------------------------------

  const LEG = Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }]));
  const stance = planted(LEG);

  /** Arm poses as [upper arm, forearm] directions, written for the left arm; the right one mirrors x. */
  const ARMS = {
    chamber: [[0.42, 0.72, -0.62], [-0.1, -1, 0.12]],     // the fist drawn back to the hip
    punch: [[0.02, -1, 0.04], [-0.12, -1, 0.04]],         // straight out
    reach: [[0.25, -0.85, -0.2], [-0.25, -0.85, 0.42]],   // the leading hand of a wide guard
    block: [[0.2, -0.9, 0.05], [-0.55, -0.3, 0.9]],       // both forearms up before the face
    flex: [[0.95, -0.05, -0.28], [0.15, -0.5, 0.95]],     // the roar: elbows wide, fists up
    low: [[0.75, 0.05, -0.75], [0.25, -0.5, -0.75]],      // hanging, open
    flung: [[0.82, -0.3, -0.35], [0.5, -0.62, 0.62]],
    salute: [[0.45, -0.72, -0.5], [-0.72, -0.62, 0.3]],   // fist to palm
    dantian: [[0.55, -0.35, -0.85], [-0.55, -0.8, -0.1]], // hands low before the belly
  };
  const { arm, arms } = armPoser(J, ARMS);

  /** Hair, tail and sash in the wind: `g` its strength, `back` how far everything streams behind. Whole cycles per loop. */
  function windy(u, { g = 1, back = 0, cycles = 2, tail = 4.5, tailCycles = 1, lift = 0 } = {}) {
    return {
      crest: { r: [2.2 * g * osc(u, cycles) - back * 0.8 + lift, 1.5 * g * osc(u, cycles, 0.3), 0] },
      maneL: { r: [0, -1.8 * g * osc(u, cycles, 0.15) - lift * 0.5, 2.2 * g * osc(u, cycles, 0.4) + back * 0.6] },
      maneR: { r: [0, 1.8 * g * osc(u, cycles, 0.65) + lift * 0.5, -2.2 * g * osc(u, cycles, 0.9) - back * 0.6] },
      ...Object.fromEntries(mane.map((n, i) => [n, { r: [back * 0.55 + (1.2 + 0.7 * i) * g * osc(u, cycles, -0.14 * i), 0, (1 + 0.6 * i) * g * osc(u, cycles / 2 === Math.floor(cycles / 2) ? cycles / 2 : cycles, -0.12 * i)] }])),
      ...wave(tails, u, { cycles: tailCycles, lag: 0.09, amp: [0.9 * g, 0, tail], grow: 0.12 }),
      ...Object.fromEntries([1, 2].flatMap((i) => ['a', 'b'].map((k, j) => [`sash${i}${k}`, { r: [back * 1.1 + 3.5 * g * osc(u, cycles, 0.2 * i - 0.18 * j), (4 + 3 * j) * g * osc(u, cycles, 0.35 * i - 0.2 * j), 0] }]))),
    };
  }
  /**
   * The rings swirl to and fro past each other instead of running round: each one is open at the front, and the gap has to
   * stay there or the wind crosses the face and the fists. `s` swells them, `z` lifts them.
   */
  function rings(u, { cycles = 1, s = 1, z = 0, rock = 20 } = {}) {
    if (majin) return crackle(u, 24, s + 0.06 * z);
    return Object.fromEntries([1, 2, 3, 4].map((i) => [`ring${i}`, {
      r: [1.6 * osc(u, cycles, i * 0.3), 1.6 * osc(u, cycles, 0.25 + i * 0.3), rock * (i === 1 ? 0.7 : 1) * osc(u, cycles, i * 0.21)],
      s: Math.max(1e-3, s * (1 + 0.025 * osc(u, cycles * 2, i * 0.17))), p: [0, 0, z * (0.6 + 0.2 * i) + 0.45 * osc(u, cycles, i * 0.25)],
    }]));
  }
  /** Majin: the flames lick and the lightning jumps, on whole beats per loop so it closes; `s` feeds both. */
  function crackle(u, beats, s = 1) {
    const b = Math.floor(u * beats + 1e-6) % beats;
    return {
      flame: { s: [1 + 0.03 * osc(u, Math.round(beats / 3), 0.2), 1, Math.max(0.05, s ** 2 * (1 + 0.07 * osc(u, Math.round(beats / 2)) + 0.05 * osc(u, beats, 0.3)))] },
      ...Object.fromEntries(SPARKS.map((_, i) => { const h = hash(b * 7 + i * 31); return [`spark${i + 1}`, { s: h < 0.45 ? 1e-3 : (0.5 + 0.7 * h) * s, r: [0, 40 * (hash(b * 3 + i) - 0.5), 0] }]; })),
    };
  }
  /** A short clip's rings only stir: a whole turn in a quarter of a second would flicker. */
  const stir = (u, a = 24, s = 1, z = 0) => (majin ? crackle(u, 6, s) : Object.fromEntries([1, 2, 3, 4].map((i) => [`ring${i}`, { r: [0, 0, a * (0.6 + 0.2 * i) * u], s: Math.max(1e-3, s), p: [0, 0, z] }])));

  // ---- clips ----------------------------------------------------------------------------------------------------------

  const clips = {
    // the guard, alive: the weight shifts over planted feet, the chest breathes, a measuring look to either side
    idle: {
      seconds: 4,
      pose: (t, u) => {
        const br = osc(u, 2);
        const look = K(u, [[0, 0], [0.16, 0], [0.26, 12], [0.46, 12], [0.58, -10], [0.8, -10], [0.92, 0]]);
        return {
          ...stance([0.55 * osc(u, 1), 0.35 * osc(u, 1, 0.25), -0.5 - 0.32 * osc(u, 2, 0.25)], [0, 0.6 * osc(u, 1), 0]),
          body: { r: [1 + 0.8 * br, -0.8 * osc(u, 1), 1.5 * osc(u, 1, 0.1)] },
          chest: { r: [-1.6 * osc(u, 2, 0.1), 0, 1.8 * osc(u, 1, 0.1) + look * 0.15], s: [1 + 0.012 * br, 1 + 0.02 * br, 1] },
          head: { r: [1.4 * osc(u, 2, 0.4), look * 0.25, look] },
          jaw: { r: [1.2 + 1.2 * osc(u, 2, 0.5), 0, 0] },
          ...eyes(Math.max(blinks(u, [[0.36, 0.39], [0.86, 0.89]]), 0.12)),
          ...arm('L', u, [[0, 'guard']], [0, 0, 0.05 * osc(u, 2, 0.15)]),
          ...arm('R', u, [[0, 'guard']], [0.02 * osc(u, 2, 0.3), 0, 0.05 * osc(u, 2, 0.4)]),
          ...windy(u), ...rings(u),
        };
      },
    },

    // a low, prowling stride: heel down, roll, push off the toes; the guard stays up
    walk: {
      seconds: 0.76,
      pose: (t, u) => {
        const foot = (s) => {
          const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1;
          const down = 0.56; const A = 5.4;
          const x = (s === 'L' ? -1 : 1) * 2.0;
          const y0 = J.ankle.L[1] / 2 + J.ankle.R[1] / 2 + 0.6 - J.ankle[s][1];
          if (v < down) { const q = v / down; return { p: [x, y0 + A * (2 * q - 1), 0.9 * smooth((q - 0.75) / 0.25)], r: [-12 * smooth(1 - q / 0.16) + 20 * smooth((q - 0.72) / 0.28), 0, 0] }; }
          const q = (v - down) / (1 - down);
          return { p: [x * (1 - 0.25 * Math.sin(Math.PI * q)), y0 + A * (1 - 2 * smooth(q)), 0.9 * (1 - q) + 2.7 * Math.sin(Math.PI * q)], r: [K(q, [[0, 20], [0.35, 32], [0.8, -10], [1, -12]]), 0, 0] };
        };
        const s = osc(u, 1, 0.22);
        return {
          ...stance([0.5 * osc(u, 1, 0.02), -0.6, -1.0 + 0.4 * osc(u, 2, -0.05)], [3, 1.2 * s, 3 * s], { L: foot('L'), R: foot('R') }),
          body: { r: [4, -1.2 * s, -3 * s] },
          chest: { r: [2, 0, -5 * s] },
          head: { r: [-6 + 1.2 * osc(u, 2, 0.1), 0, 5 * s] },
          jaw: { r: [2, 0, 0] },
          ...eyes(0.15),
          ...arm('L', u, [[0, 'guard']], [0, -0.16 * s, 0.07 * osc(u, 2, 0.2)]),
          ...arm('R', u, [[0, 'guard']], [0, 0.16 * s, 0.07 * osc(u, 2, 0.3)]),
          ...windy(u, { g: 1.4, back: 9, tail: 5 }), ...rings(u, { cycles: 1, rock: 14 }),
        };
      },
    },

    // fidget: something moved over there; the guard drops a hand's breadth, the eyes narrow
    idle_look: {
      seconds: 2.6,
      pose: (t, u) => {
        const on = K(u, [[0, 0], [0.16, 1], [0.76, 1], [0.94, 0]]);
        return {
          ...stance([0.8 * on, -0.3 * on, -0.5 - 0.5 * on + 0.2 * osc(u, 2)]),
          body: { r: [2 * on, 0, 5 * on] }, chest: { r: [2 * on, 0, 8 * on] },
          head: { r: [3 * on, 7 * on, 20 * on] },
          jaw: { r: [1, 0, 0] },
          ...eyes(0.12 + 0.42 * on * win(u, 0.2, 0.75, 0.08) + blinks(u, [[0.86, 0.9]])),
          ...arms(0, [[0, 'guard']], [0, -0.08 * on, -0.1 * on]),
          ...windy(u, { cycles: 2 }), ...rings(u),
        };
      },
    },

    // fidget: a short form: right, left, a front kick, and back into the guard on a long breath
    idle_kata: {
      seconds: 3.4,
      pose: (t, u) => {
        const p1 = K(u, [[0.1, 0], [0.16, 1], [0.24, 1], [0.32, 0]]);
        const p2 = K(u, [[0.24, 0], [0.31, 1], [0.4, 1], [0.48, 0]]);
        const pre = win(u, 0.02, 0.14, 0.07);
        const kick = K(u, [[0.5, 0], [0.62, 1], [0.68, 1], [0.8, 0]]);
        const cock = K(u, [[0.46, 0], [0.55, 1], [0.6, 0], [0.7, 0], [0.75, 0.9], [0.82, 0]]);
        const out = win(u, 0.82, 1, 0.08);
        const twist = 30 * p1 - 30 * p2 - 22 * pre + 12 * kick;
        return {
          ...stance([1.9 * Math.max(kick, cock), -1.6 * p1 - 1.6 * p2 + 1.6 * kick, -0.9 - 1.1 * Math.max(p1, p2) + 0.7 * kick - 0.4 * out], [-7 * kick, 0, 0],
            { R: { p: [2.6 * Math.max(kick, cock), -9.5 * kick - 3.2 * cock, 11 * kick + 6.5 * cock], r: [-42 * kick + 26 * cock, 0, 0] } }),
          body: { r: [5 * Math.max(p1, p2) - 9 * kick, 0, twist * 0.35] }, chest: { r: [3 * Math.max(p1, p2) - 4 * kick, 0, twist * 0.65] },
          head: { r: [-3 * Math.max(p1, p2) + 9 * kick, 0, -twist * 0.8] },
          jaw: { r: [16 * Math.max(p1, p2 * 0.8, kick) + 4 * out, 0, 0] },
          ...eyes(0.3 + 0.55 * out),
          ...arm('R', u, [[0, 'guard'], [0.09, 'chamber'], [0.17, 'punch'], [0.23, 'punch'], [0.32, 'chamber'], [0.46, 'reach'], [0.8, 'reach'], [0.95, 'guard']]),
          ...arm('L', u, [[0, 'guard'], [0.09, 'reach'], [0.17, 'chamber'], [0.24, 'chamber'], [0.32, 'punch'], [0.39, 'punch'], [0.5, 'block'], [0.78, 'block'], [0.95, 'guard']]),
          ...windy(u, { g: 1.3, cycles: 3, back: 6 * Math.max(p1, p2, kick) }), ...rings(u, { cycles: 2, s: 1 + 0.06 * Math.max(p1, p2, kick) }),
        };
      },
    },

    // fidget: it gathers its breath: the hands sink and rise, the eyes close, the wind climbs round it
    idle_breath: {
      seconds: 4,
      pose: (t, u) => {
        const on = K(u, [[0, 0], [0.2, 1], [0.78, 1], [0.95, 0]]);
        const up = Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.2) / 0.58))) ** 2;
        return {
          ...stance([0, 0, -0.5 - 1.4 * on + 1.1 * up]),
          body: { r: [1 - 2 * up, 0, 0] }, chest: { r: [4 * on - 9 * up, 0, 0], s: [1 + 0.035 * up, 1 + 0.05 * up, 1] },
          head: { r: [9 * on - 15 * up, 0, 0] }, jaw: { r: [3 * on, 0, 0] },
          ...eyes(0.12 + on),
          ...arms(u, [[0, 'guard'], [0.22, 'dantian'], [0.48, 'salute'], [0.76, 'dantian'], [0.96, 'guard']]),
          ...windy(u, { g: 1 + 0.8 * up, cycles: 2, lift: -7 * up, tail: 3 }), ...rings(u, { cycles: 2, s: 1 + 0.07 * up, z: 1.6 * up }),
        };
      },
    },

    // battle: sinks onto the back leg, the right fist drawn to the hip, the left hand measuring the distance
    windup: {
      seconds: 0.25,
      pose: (t, u) => {
        const w = smooth(u / 0.85);
        return {
          ...stance([0.9 * w, 2.0 * w, -0.5 - 1.6 * w], [0, 0, -4 * w]),
          body: { r: [-3 * w, 0, -12 * w] }, chest: { r: [4 * w, 0, -20 * w] }, head: { r: [2 * w, 0, 30 * w] },
          jaw: { r: [3 * w, 0, 0] }, ...eyes(0.12 + 0.35 * w),
          ...arm('R', u, [[0, 'guard'], [0.85, 'chamber']]), ...arm('L', u, [[0, 'guard'], [0.85, 'reach']]),
          ...windy(u, { g: 0.4, cycles: 1, back: -7 * w, tail: 3 }), ...stir(u, 30, 1 - 0.1 * w),
        };
      },
    },

    // battle: the straight right, stepping in and roaring; it lands at u = 0.4
    lunge: {
      seconds: 0.3,
      pose: (t, u) => {
        const hit = K(u, [[0.05, 0], [0.38, 1], [0.62, 1], [1, 0]]);
        const pre = K(u, [[0, 1], [0.3, 0]]);
        const step = K(u, [[0.02, 0], [0.34, 1], [0.66, 1], [1, 0]]);
        const air = win(u, 0.02, 0.34, 0.14) + win(u, 0.68, 0.98, 0.14);
        const tw = 34 * hit - 26 * pre;
        return {
          ...stance([0.9 * pre - 0.6 * hit, 2.0 * pre - 4.2 * hit, -0.5 - 1.6 * pre - 2.0 * hit], [5 * hit, 0, 0], { R: { p: [0, -4.8 * step, 1.3 * air], r: [-10 * air, 0, 0] } }),
          body: { r: [7 * hit - 3 * pre, 0, 0.35 * tw] }, chest: { r: [5 * hit + 4 * pre, 0, 0.65 * tw] }, head: { r: [-9 * hit, 0, -0.85 * tw] },
          jaw: { r: [27 * hit, 0, 0] }, ...eyes(0.35),
          ...arm('R', u, [[0, 'chamber'], [0.08, 'chamber'], [0.38, 'punch'], [0.62, 'punch'], [1, 'guard']]),
          ...arm('L', u, [[0, 'reach'], [0.36, 'chamber'], [0.62, 'chamber'], [1, 'guard']]),
          handR: { s: 1 + 0.12 * hit },
          ...windy(u, { g: 0.5, cycles: 1, back: 20 * hit, tail: 4 }), ...stir(u, 50, 1 + 0.14 * hit),
        };
      },
    },

    // battle: hit. The head snaps back, the guard is knocked open, it skids over its heels
    hurt: {
      seconds: 0.26,
      pose: (t, u) => {
        const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]);
        const sh = shake(u, 5);
        return {
          ...stance([0.5 * sh, 2.2 * k, -0.5 - 1.5 * k], [-3 * k, 0, 2 * sh]),
          body: { r: [-9 * k, 2 * sh, 0] }, chest: { r: [-8 * k, 0, 4 * sh - 8 * k] }, head: { r: [-17 * k, 5 * sh, 6 * sh + 8 * k] },
          jaw: { r: [17 * k, 0, 0] }, ...eyes(u > 0.06 ? 1 : 0),
          ...arms(k, [[0, 'guard'], [1, 'flung']]),
          ...windy(u, { g: 1, cycles: 2, back: -13 * k, tail: 4 }), ...stir(u, -24, 1 - 0.18 * k),
        };
      },
    },

    // battle: a smaller blow, taken on both forearms
    recoil: {
      seconds: 0.25,
      pose: (t, u) => {
        const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
        return {
          ...stance([0, 1.5 * k, -0.5 - 1.5 * k]),
          body: { r: [2 * k, 0, 0] }, chest: { r: [4 * k, 0, 0] }, head: { r: [9 * k, 0, 0] }, jaw: { r: [1, 0, 0] }, ...eyes(0.12 + 0.6 * k),
          ...arms(k, [[0, 'guard'], [1, 'block']]),
          ...windy(u, { g: 0.6, cycles: 1, back: -8 * k, tail: 3 }), ...stir(u, -14, 1 - 0.1 * k),
        };
      },
    },

    // battle: knocked out. A jolt; the wind dies, the knees go, and it sinks with its head bowed
    faint: {
      seconds: 0.9,
      pose: (t, u) => {
        const jolt = win(u, 0, 0.24, 0.06);
        const d = smooth((u - 0.16) / 0.6);
        const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
        return {
          ...stance([0.8 * sway, 1.6 * jolt + 1.2 * d, -0.5 - 6.2 * d], [2 * d, 2 * sway - 3 * d, 0], { R: { p: [-0.6 * d, 2.6 * d, 0], r: [0, 0, -8 * d] }, L: { p: [0.8 * d, -0.8 * d, 0], r: [0, 0, 8 * d] } }),
          body: { r: [-7 * jolt + 15 * d, 0, 0] }, chest: { r: [-7 * jolt + 19 * d, -3 * d, 4 * sway] }, head: { r: [-15 * jolt + 26 * d, 9 * d, 6 * sway] },
          jaw: { r: [14 * jolt + 9 * d, 0, 0] }, ...eyes(Math.max(d * 1.6, jolt)),
          ...arms(u, [[0, 'guard'], [0.14, 'flung'], [0.72, 'low']]),
          ...windy(u, { g: 1 - d, cycles: 2, back: -9 * jolt, tail: 4 * (1 - d) }), ...stir(u, 60, 1 - smooth(u / 0.6), -2 * d),
        };
      },
    },

    // battle / evolution: the roar. It gathers, then throws its elbows wide, the mane up and the wind out
    celebrate: {
      seconds: 0.6,
      pose: (t, u) => {
        const g = win(u, 0, 0.26, 0.12);
        const k = K(u, [[0.16, 0], [0.34, 1], [0.86, 1], [1, 0]]);
        const tr = Math.sin(TAU * 6 * u) * k;
        return {
          ...stance([0.12 * tr, 0, -0.5 - 1.8 * g - 1.0 * k]),
          body: { r: [6 * g - 5 * k, 0, 0.6 * tr] }, chest: { r: [8 * g - 12 * k, 0, 0.8 * tr], s: [1 + 0.05 * k, 1 + 0.05 * k, 1] }, head: { r: [10 * g - 13 * k, 0, 1.2 * tr] },
          jaw: { r: [34 * k + 2 * tr, 0, 0] }, ...eyes(0.6 * g + 0.1 * k),
          ...arms(u, [[0, 'guard'], [0.18, 'salute'], [0.36, 'flex'], [0.84, 'flex'], [1, 'guard']]),
          ...windy(u, { g: 1.5, cycles: 3, lift: -12 * k, tail: 8 }), ...stir(u, 46, 1 - 0.14 * g + 0.2 * k, 0.8 * k),
        };
      },
    },

    // sent out: it lands in a deep crouch, the wind bursts off the ground, and it rises into the guard
    enter: {
      seconds: 0.45,
      pose: (t, u) => {
        const c = 1 - smooth((u - 0.22) / 0.5);
        const over = win(u, 0.55, 0.98, 0.16);
        return {
          ...stance([0, -0.6 * c, -0.5 - 5.4 * c + 0.5 * over]),
          body: { r: [15 * c - 2 * over, 0, 0] }, chest: { r: [13 * c - 4 * over, 0, 0] }, head: { r: [8 * c - 4 * over, 0, 0] },
          jaw: { r: [2 + 8 * over, 0, 0] }, ...eyes(u < 0.24 ? 1 : 0.12),
          ...arms(u, [[0, 'low'], [0.3, 'dantian'], [0.8, 'guard']]),
          ...windy(u, { g: 0.8, cycles: 1, back: 6 * c, lift: -10 * c, tail: 5 }), ...stir(u - 1, 80, smooth(u / 0.45) * (1 + 0.12 * over)),
        };
      },
    },

    // recalled: fist to palm and a bow
    exit: {
      seconds: 0.35,
      pose: (t, u) => {
        const k = win(u, 0, 1.2, 0.38);
        return {
          ...stance([0, 0.5 * k, -0.5 - 0.5 * k]),
          body: { r: [11 * k, 0, 0] }, chest: { r: [10 * k, 0, 0] }, head: { r: [10 * k, 0, 0] }, jaw: { r: [1, 0, 0] }, ...eyes(k),
          ...arms(u, [[0, 'guard'], [0.5, 'salute']]),
          ...windy(u, { g: 0.5, cycles: 1, back: -4 * k, tail: 3 }), ...stir(u, 40),
        };
      },
    },
  };

  // ---- the signature: Kamehameha ----------------------------------------------------------------------------------------

  const SK = skeleton(joints);
  const BONE = Object.fromEntries(SIDES.map((s) => { const sh = J.shoulder[s]; const el = J.elbow[s]; const wr = J.wrist[s]; const to = unit(sub(wr, sh)); const b = sub(el, sh); return [s, { sh, el, wr, a: Math.hypot(...b), b: Math.hypot(...sub(wr, el)), pole: unit(sub(b, mul(to, dot(b, to)))) }]; }));
  /** Bends arm `s` so its wrist comes to `wrist` (the creature's frame), the elbow leaning to `pole` (the chest's frame). */
  function handTo(pose, s, wrist, pole) {
    const A = BONE[s]; const C = SK.world(pose, 'chest'); const to = sub(add(mv(tr(C.R), sub(wrist, C.p)), J.chest), A.sh);
    const d = Math.min((A.a + A.b) * 0.995, Math.max(Math.abs(A.a - A.b) + 0.05, Math.hypot(...to))); const dir = unit(to);
    const q = unit(sub(pole, mul(dir, dot(pole, dir)))); const x = (A.a * A.a - A.b * A.b + d * d) / (2 * d);
    const el = add(mul(dir, x), mul(q, Math.sqrt(Math.max(0, A.a * A.a - x * x)))); const r = aimArm(A, unit(el), unit(sub(mul(dir, d), el)));
    return { [`arm${s}`]: { r: r.arm }, [`fore${s}`]: { r: r.fore } };
  }
  /** Both hands through places: [t, middle of the two wrists, half the way from the right one to the left one, elbow L, elbow R]; no place = its guard. */
  function cup(pose, t, keys) {
    const C = SK.world(pose, 'chest'); const home = (s) => add(C.p, mv(C.R, sub(J.wrist[s], J.chest)));
    let i = 0; while (i < keys.length - 2 && t >= keys[i + 1][0]) i++;
    const A = keys[i]; const B = keys[i + 1]; const k = (B[5] ?? smooth)((t - A[0]) / (B[0] - A[0])); const kk = Math.min(1, Math.max(0, k));
    const place = (key, s) => (key[1] ? add(key[1], mul(key[2], s === 'L' ? 1 : -1)) : home(s)); const lean = (key, s) => (key[1] ? key[s === 'L' ? 3 : 4] : BONE[s].pole);
    return Object.assign({}, ...SIDES.map((s) => handTo(pose, s, lerp(place(A, s), place(B, s), kk), lerp(lean(A, s), lean(B, s), kk))));
  }
  const quick = (x) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;

  // 0 it lowers its head; 0.3 the heels of the hands meet in front and sweep to the right hip; it sinks and twists under the weight of
  // the light until 1.45, stands dead still, throws it out at 1.6, braces against it until 2.6 and comes back to its guard
  clips.signature = {
    seconds: TT, at: KEYS,
    pose: (t) => {
      const sink = swell(t, 0.3, 0.7, 1.58, 1.62); const deep = swell(t, 0.7, 1.4, 1.58, 1.62); const out = swell(t, 1.583, 1.63, 2.6, 3.2); const press = swell(t, 1.62, 1.7, 2.3, 2.7);
      const strain = swell(t, 0.75, 1.1, 1.4, 1.45) + 0.9 * press; const sh = (k, s) => k * strain * strainOf(t, s); const slide = swell(t, 1.62, 2.5, 2.65, 3.1); const brow = swell(t, 0.02, 0.22, 0.3, 0.55);
      const wide = swell(t, 0.28, 0.6, 2.7, 3.15); const lift = win(t, 0.28, 0.6, 0.14) + win(t, 2.72, 3.15, 0.18); const stamp = swell(t, 1.58, 1.62, 2.7, 3.1); const air = win(t, 1.572, 1.65, 0.03);
      const twist = -34 * sink - 12 * deep + 20 * out; const kick = out * Math.exp(-Math.max(0, t - 1.63) * 6) * Math.sin(Math.max(0, t - 1.63) * 22);
      const pose = {
        ...stance(
          [-1.0 * sink - 0.4 * deep + 0.3 * out, 1.0 * sink + 1.0 * deep - 3.6 * out + 1.5 * slide, -0.5 - 2.4 * sink - 1.9 * deep - 3.4 * out - 0.5 * kick + 0.4 * brow],
          [3 * sink + 7 * out - 2 * slide, 0, twist * 0.26],
          { L: { p: [1.2 * wide, -2.2 * wide - 1.6 * stamp + 1.1 * slide, 1.1 * lift + 0.9 * air], r: [-7 * lift, 0, 7 * wide] }, R: { p: [-1.6 * wide, 1.8 * wide + 1.1 * slide, 0.9 * lift], r: [0, 0, -10 * wide] } },
        ),
        body: { r: [4 * sink + 3 * deep + 5 * out + sh(0.4, 2), 0, twist * 0.32 + sh(0.3, 3)] },
        chest: { r: [4 * brow + 5 * sink + 6 * deep + 7 * out - 3 * kick + sh(0.6, 4), 0, twist * 0.42 + sh(0.4, 5)], s: [1 + 0.03 * deep, 1 + 0.05 * deep, 1] },
      };
      const j = [sh(0.14, 6), sh(0.12, 7), sh(0.16, 8)]; const hip = add([-11.4, -7.0, 18.6], j); const far = add([-12.6, -5.0, 18.0], j); const fire = add([0.2, -19.0, 19.2 - 0.8 * slide], [j[0], j[1] + 1.4 * kick, j[2]]);
      const stack = [1.7, -1.6, 1.3]; const L = [1, -0.4, -0.5]; const R = [-0.8, 0.8, -0.3];
      const arm2 = cup(pose, t, [
        [0], [0.16], [0.36, [0.5, -13.6, 22.0], [1.9, 0, 0.5], [1, 0, -0.6], [-1, 0, -0.6]], [0.42, [0.5, -14.0, 22.4], [1.8, 0, 0.6], [1, 0, -0.6], [-1, 0, -0.6]], [0.74, hip, stack, L, R], [1.4, far, stack, L, R], [1.575, add(far, [-0.3, 0.4, -0.2]), stack, L, R],
        [1.612, fire, [1.5, 0, 0.9], [1, 0, -0.5], [-1, 0, -0.5], (x) => Math.min(1, Math.max(0, x))], [2.62, fire, [1.5, 0, 0.9], [1, 0, -0.5], [-1, 0, -0.5]], [3.2], [TT],
      ]);
      // time runs on for the wind and the lightning but not through the held breath
      const run = t < 1.42 ? t : t < 1.6 ? 1.42 : t - 0.18; const u = run / TT; const gale = swell(t, 0.5, 1.2, 1.4, 1.44); const blast = swell(t, 1.6, 1.64, 2.3, 2.9);
      return {
        ...pose, ...arm2, handL: { r: [0, 0, 0] }, handR: { r: [0, 0, 0] },
        head: { r: [9 * brow - 6 * sink - 5 * deep - 13 * out + sh(0.7, 9), 0, -twist * 0.86 + sh(0.6, 10)] }, jaw: { r: [1 + 9 * deep + sh(1.5, 11) + 33 * swell(t, 1.585, 1.62, 2.2, 2.6), 0, 0] },
        ...eyes(0.12 + 0.35 * win(t, 0.06, 0.2, 0.06) + 0.3 * deep - 0.12 * out),
        crest: { r: [-9 * gale + 10 * blast, 0, 0] }, maneL: { r: [0, -9 * gale, 6 * blast] }, maneR: { r: [0, 9 * gale, -6 * blast] }, mane1: { r: [9 * gale + 10 * blast, 0, 0] }, mane2: { r: [10 * gale + 10 * blast, 0, 0] },
        tail1: { r: [4 * sink + 9 * out, 0, 7 * sink - 5 * out] }, tail2: { r: [6 * deep + 8 * out, 0, 0] }, tail3: { r: [0, 0, 6 * sink] },
        ...(majin ? crackle(u, 36, 1 + 0.14 * gale - 0.3 * swell(t, 1.42, 1.46, 1.58, 1.6) + 0.3 * swell(t, 1.6, 1.68, 1.9, 2.6)) : Object.fromEntries([1, 2, 3, 4].map((i) => [`ring${i}`, {
          r: [0, 0, 16 * osc(u, 5, i * 0.21)], s: 1 + 0.1 * gale - 0.12 * swell(t, 1.42, 1.46, 1.58, 1.6) + (0.2 + 0.06 * i) * swell(t, 1.6, 1.68, 1.9, 2.6),
        }]))),
      };
    },
    // the light drags the air up and in, lets go for the held breath, and the beam blows everything back
    wind: (t, n) => {
      const p = n.length * 1.9 + n.charCodeAt(n.length - 1); const up = 700 * swell(t, 0.5, 1.15, 1.41, 1.45); const back = 1000 * swell(t, 1.6, 1.65, 2.2, 2.8) + 60 * swell(t, 2.4, 2.7, 3.0, 3.3); const k = n.startsWith('tail') ? 0.3 : n.startsWith('sash') ? 1.1 : 0.7;
      return [k * (up * 0.35 * Math.sin(t * 31 + p) + back * 0.3 * Math.sin(t * 43 + p)), k * (back + up * 0.25 * Math.sin(t * 27 + p)), k * (up * (0.75 + 0.35 * Math.sin(t * 38 + p * 1.7)) + back * (0.25 + 0.3 * Math.sin(t * 51 + p)))];
    },
    stiff: (t) => 1 + 30 * swell(t, 1.42, 1.45, 1.575, 1.59), drag: (t) => 1 + 9 * swell(t, 1.42, 1.45, 1.575, 1.59),
  };
  const def = rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { seconds: c.seconds, ...(c.at ? { at: c.at } : {}), pose: (t, u) => merge(c.pose(t, u)) }])) });
  const { wind, stiff, drag } = clips.signature;
  return atHome(trailing(def, [
    [['crest'], { k: 240, c: 13, most: 26, end: [0, 4, 7] }], [['maneL'], { k: 240, c: 13, most: 22, end: [5, 3, -1] }], [['maneR'], { k: 240, c: 13, most: 22, end: [-5, 3, -1] }], [mane, { k: 210, c: 12, most: 24, end: [0, 3, -5] }],
    [tails, { k: 260, c: 15, most: 14, end: [2, 0, 5] }], [['sash1a', 'sash1b'], { k: 90, c: 7, most: 80, end: [-0.8, -0.8, -5] }], [['sash2a', 'sash2b'], { k: 90, c: 7, most: 80, end: [0.8, -0.6, -5] }],
  ], { wind, stiff, drag }));
}

export default zenryuRig(Z);
