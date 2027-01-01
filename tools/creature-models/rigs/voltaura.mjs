// Voltaura's rig: the Body of the trio, a duellist that carries its lightning on an open palm. The model is a sculpt
// (sculpt/voltaura.mjs) with its own skin weights; this file has the skeleton (its pivots) and the clips. The feet are planted by
// IK from the toes, the arms posed by direction, and the right palm stays level under the orb whatever the arm does (carry()).
// The upper wings have two joints each, the lower pair one; the antennae trail their sparks on a second joint; the rings round
// the orb turn on their own.
import { EYES, J, ORB, TAIL_JOINTS } from '../sculpt/voltaura.mjs';
import { HIDE, K, TAU, both, hash, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { euler, matR, mm, mv, tr } from './lib/limbs.mjs';
import { armPoser, planted } from './lib/pose.mjs';
import { KEYS, TT, atHome, strainOf, swell, trailing } from './lib/signature.mjs';

const SIDES = ['L', 'R'];
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);

const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...SIDES.flatMap((s) => [
    { name: `leg${s}`, parent: 'root', at: J.hip[s] }, { name: `shin${s}`, parent: `leg${s}`, at: J.knee[s] }, { name: `foot${s}`, parent: `shin${s}`, at: J.ankle[s] },
  ]),
  { name: 'body', parent: 'root', at: J.body }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'neck', parent: 'chest', at: J.neck }, { name: 'head', parent: 'neck', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw },
  ...SIDES.flatMap((s) => [
    { name: `eye${s}`, parent: 'head', at: J.eye[s], rot: euler(tr(EYES[s].axes)) }, { name: `shut${s}`, parent: 'head', at: J.eye[s], rot: euler(tr(EYES[s].axes)), scale: HIDE },
    { name: `ant${s}`, parent: 'head', at: J.ant[s] }, { name: `antb${s}`, parent: `ant${s}`, at: J.antb[s] },
    { name: `arm${s}`, parent: 'chest', at: J.shoulder[s] }, { name: `fore${s}`, parent: `arm${s}`, at: J.elbow[s] }, { name: `hand${s}`, parent: `fore${s}`, at: J.wrist[s] }, { name: `claw${s}`, parent: `hand${s}`, at: J.claw[s] },
    { name: `wing${s}`, parent: 'chest', at: J.wing[s] }, { name: `wingt${s}`, parent: `wing${s}`, at: J.wingt[s] }, { name: `low${s}`, parent: 'chest', at: J.low[s] },
  ]),
  { name: 'orb', parent: 'handR', at: ORB.at }, { name: 'ring', parent: 'handR', at: ORB.at },
  ...tails.map((n, i) => ({ name: n, parent: i ? tails[i - 1] : 'body', at: J.tail[i] })),
];

// ---- pieces -------------------------------------------------------------------------------------------------------------

const stance = planted(Object.fromEntries(SIDES.map((s) => [s, { hip: J.hip[s], knee: J.knee[s], ankle: J.ankle[s] }])));
/** A foot by its toes: `p` where they go from their place, `r` the foot's turn about them; planted() gets the ankle that follows. */
const TOE = [0, -3.6, -5.4];
const toes = (p, r = [0, 0, 0]) => { const q = mv(matR(r), TOE); return { p: p.map((v, i) => v + TOE[i] - q[i]), r }; };

/** [upper arm, forearm] directions for the left arm; the right mirrors x. */
const ARMS = {
  cast: [[0.3, -0.95, -0.12], [0.12, -1, 0.1]],        // the palm thrust out at the foe
  cocked: [[0.85, 0.5, -0.45], [0.75, -0.5, 0.2]],     // drawn back beside the shoulder
  claw: [[0.8, -0.25, -0.25], [0.35, -0.7, 0.6]],      // talons up, ready
  slash: [[0.5, -0.5, -0.75], [-0.1, -0.75, -0.6]],
  block: [[0.62, -0.7, -0.4], [-0.6, -0.72, 0.3]],
  across: [[0.45, -0.5, -0.8], [-0.9, -0.5, 0.0]],
  high: [[0.9, -0.15, 0.4], [0.45, -0.25, 0.9]],
  wide: [[0.95, 0.05, -0.15], [0.8, -0.5, 0.25]],
  low: [[0.42, 0.1, -1], [0.3, -0.4, -0.9]],
  flung: [[0.9, 0.25, 0.0], [0.85, -0.2, 0.4]],
  // the signature: a dancer's arms
  first: [[0.62, -0.62, -0.5], [-0.62, -0.72, 0.08]],     // rounded before the chest
  crown: [[0.5, -0.12, 0.95], [-0.42, -0.2, 0.92]],       // rounded overhead
  open: [[0.96, -0.12, 0.12], [0.94, -0.26, 0.24]],       // out to the side, long
  trail: [[0.72, 0.62, 0.1], [0.62, 0.76, -0.02]],        // swept back behind it
  throw: [[0.16, -1, 0.1], [0.02, -1, 0.14]],             // out to the foe
  bow: [[0.42, -0.6, -0.72], [-0.78, -0.55, -0.12]],
};
const { arm } = armPoser(J, ARMS);
const CHAIN = ['root', 'body', 'chest', 'armR', 'foreR'];
/** Turns the right hand so the palm stays level under the orb: every turn above it taken back, but for the body's own heading. `tip` leans it (degrees). */
function carry(pose, tip = [0, 0, 0], k = 1) {
  let M = matR([0, 0, 0]); let yaw = 0; for (const n of CHAIN) { const r = pose[n]?.r ?? [0, 0, 0]; M = mm(M, matR(r)); if (n === 'body' || n === 'chest' || n === 'root') yaw += r[2]; }
  const goal = euler(mm(tr(M), matR([tip[0], tip[1], tip[2] + yaw])));
  return { ...pose, handR: { r: goal.map((v) => v * k) } };
}
const claws = (L = 0, R = 0) => ({ clawL: { r: [-L, 0, 0] }, clawR: { r: [R, 0, 0] } });   // curls the talons (degrees)
const jaw = (v) => ({ jaw: { r: [v, 0, 0] } });
const eyes = (shut = 0) => { const b = Math.min(1, Math.max(0, shut)); const line = b > 0.82; const e = line ? { s: HIDE } : { s: [1, 1, 1 - 0.86 * b] }; return { eyeL: e, eyeR: e, shutL: { s: line ? 1 : HIDE }, shutR: { s: line ? 1 : HIDE } }; };
/** The antennae: `back` lays them down, `out` spreads them, `g` how much they sway, the sparks behind. */
const ants = (u, { back = 0, out = 0, g = 1, c = 1 } = {}) => ({
  ...both('ant', { r: [-back + 1.6 * g * osc(u, c, 0.1), out + 0.9 * g * osc(u, c, 0.3), 0] }), ...both('antb', { r: [-0.7 * back + 5 * g * osc(u, 2 * c, -0.05), 0.4 * out + 3 * g * osc(u, c, 0.05), 0] }),
});
/** The wings: `up` raises them, `back` folds them behind (or, below 0, throws them forward), `g` the beat, `lean` the bow of the chest they do not follow. */
const wings = (u, { g = 3, c = 1, up = 0, back = 0, lean = 0 } = {}) => ({
  ...both('wing', { r: [-0.8 * lean, -up + 0.4 * g * osc(u, c, 0.2), back + g * osc(u, c)] }), ...both('wingt', { r: [0, -0.3 * up, 0.35 * back + 1.1 * g * osc(u, c, -0.16)] }),
  ...both('low', { r: [-0.8 * lean, -0.55 * up - 0.4 * g * osc(u, c, 0.05), 0.8 * back + 0.9 * g * osc(u, c, -0.1)] }),
});
/** The tail: a slow wave running out to the crystal; `lift` raises its first links, `curl` tightens the hook. */
const tail = (u, { g = 1, c = 1, lift = 0, curl = 0, swing = 0 } = {}) => Object.fromEntries(tails.map((n, i) => [n, { r: [
  (i < 2 ? lift : 0) + 1.4 * g * osc(u, c, 0.1 - 0.1 * i), (i > 2 ? -curl : 0) + (1 + 0.5 * i) * g * osc(u, c, -0.12 * i), (i < 3 ? swing : 0) + 2.4 * g * osc(u, c, 0.25 - 0.1 * i)] }]));
/** The orb hums on counted beats and turns; its rings rock against it. `p` moves both off the palm. */
const orb = (u, { turns = 1, s = 1, p = [0, 0, 0], beats = 8, spin = 0, rock = 1 } = {}) => ({
  orb: { r: [0, 0, 360 * turns * u], s: s * (1 + 0.03 * osc(u, beats)), p: [p[0], p[1], p[2] + 0.25 * osc(u, 1)] },
  ring: { r: [9 * rock * osc(u, 1), 9 * rock * osc(u, 1, 0.25), 360 * spin * u], s: s * (1 + 0.02 * osc(u, beats, 0.4)), p: [p[0], p[1], p[2] + 0.25 * osc(u, 1)] },
});
/** A crackle on counted steps: 0..1, the same at both ends of a loop. */
const spark = (u, steps, seed = 0) => hash((Math.floor(u * steps + 1e-6) % steps) + seed * 17.3);

// ---- clips --------------------------------------------------------------------------------------------------------------

const Z0 = -0.3;
const clips = {
  // upright and springy: the weight shifts, the wings breathe, the head keeps watching; the orb hums on the palm
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.16, 0], [0.25, 11], [0.46, 11], [0.57, -9], [0.8, -9], [0.92, 0]]);
      return carry({
        ...stance([0.4 * osc(u, 1), 0.2 * osc(u, 1, 0.25), Z0 - 0.25 - 0.25 * osc(u, 2, 0.25)], [0, 0.5 * osc(u, 1), 0]),
        body: { r: [0.6 * br, -0.7 * osc(u, 1), 1.2 * osc(u, 1, 0.1)] }, chest: { r: [-1.4 * osc(u, 2, 0.1), 0, 1.4 * osc(u, 1, 0.1) + look * 0.12], s: [1 + 0.012 * br, 1 + 0.02 * br, 1] },
        neck: { r: [1.2 * osc(u, 2, 0.3), 0, 0.3 * look] }, head: { r: [1.2 * osc(u, 2, 0.45), 0.3 * look, 0.7 * look] }, ...jaw(0.6 + 0.6 * osc(u, 2, 0.5)), ...eyes(blinks(u, [[0.34, 0.37], [0.85, 0.88]])),
        ...ants(u), ...wings(u, { g: 3.5, c: 2 }), ...tail(u), ...claws(5 + 5 * osc(u, 1, 0.2), 4 * osc(u, 2)), ...orb(u, { beats: 16 }),
        ...arm('L', u, [[0, 'guard']], [0, 0, 0.04 * osc(u, 2, 0.1)]), ...arm('R', u, [[0, 'guard']], [0, 0, 0.05 * osc(u, 2, 0.35)]), handL: { r: [3 * osc(u, 1), 0, 0] },
      });
    },
  },

  // a stalking stride on its toes, wings swept back, the orb kept dead level
  walk: {
    seconds: 0.8,
    pose: (t, u) => {
      const foot = (s) => {
        const v = (((u + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.56; const A = 4.0; const o = s === 'L' ? 1 : -1; const y0 = (J.ankle.L[1] + J.ankle.R[1]) / 2 - J.ankle[s][1];
        if (v < down) { const q = v / down; return toes([-1.0 * o, y0 + A * (2 * q - 1), 0], [K(q, [[0, -14], [0.25, 0], [0.6, 6], [1, 26]]), 0, 0]); }
        const q = (v - down) / (1 - down);
        return toes([-1.0 * o * (1 - 0.2 * Math.sin(Math.PI * q)), y0 + A * (1 - 2 * smooth(q)), 2.3 * Math.sin(Math.PI * q) ** 1.2], [K(q, [[0, 26], [0.35, 38], [0.8, -10], [1, -14]]), 0, 0]);
      };
      const s = osc(u, 1, 0.22);
      return carry({
        ...stance([0.45 * osc(u, 1, 0.02), -0.3, Z0 - 0.7 + 0.35 * osc(u, 2, -0.05)], [4, 1.0 * s, 3 * s], { L: foot('L'), R: foot('R') }),
        body: { r: [4, -1.0 * s, -3 * s] }, chest: { r: [2, 0, -4.5 * s] }, neck: { r: [-3 + osc(u, 2, 0.1), 0, 2 * s] }, head: { r: [-6 + 1.2 * osc(u, 2, 0.2), 0, 2.5 * s] }, ...jaw(0.8), ...eyes(0.1),
        ...ants(u, { back: 7, g: 1.3 }), ...wings(u, { g: 3, c: 2, back: 13, lean: 10 }), ...tail(u, { g: 1.6, lift: 2 }), ...claws(12, 3), ...orb(u, { beats: 4 }),
        ...arm('L', u, [[0, 'guard']], [0, 0.38 * s, 0.05 * osc(u, 2, 0.2)]), ...arm('R', u, [[0, 'guard']], [0, -0.08 * s, 0.05 * osc(u, 2, 0.3)]),
      });
    },
  },

  // fidget: the antennae catch something, then the head goes there
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.18, 1], [0.76, 1], [0.94, 0]]); const twitch = 7 * win(u, 0.04, 0.2, 0.05) * osc(u, 14);
      return carry({
        ...stance([0.7 * on, -0.2 * on, Z0 - 0.25 - 0.4 * on + 0.15 * osc(u, 2)]), body: { r: [1.5 * on, 0, 4 * on] }, chest: { r: [2 * on, 0, 7 * on] }, neck: { r: [3 * on, 2 * on, 8 * on] }, head: { r: [-2 * on, 9 * on, 15 * on] }, ...jaw(0.8),
        ...eyes(0.3 * on * win(u, 0.22, 0.75, 0.08) + blinks(u, [[0.86, 0.9]])), ...merge(ants(u, { back: -5 * on, out: 2 * on }), { antL: { r: [twitch, 0, 0] }, antR: { r: [-twitch, 0, 0] } }),
        ...wings(u, { g: 2.5, c: 2, back: 6 * on }), ...tail(u, { c: 2 }), ...claws(8 + 14 * on, 0), ...orb(u, { beats: 10 }), ...arm('L', u, [[0, 'guard']], [0, -0.12 * on, 0.05 * on]), ...arm('R', u, [[0, 'guard']], [0, 0.06 * on, 0]),
      });
    },
  },

  // fidget: it lifts the orb to eye height and sets the rings whirling with a turn of the other hand
  idle_orb: {
    seconds: 2.8,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.2, 1], [0.78, 1], [0.96, 0]]); const th = smooth((u - 0.2) / 0.6);
      return carry(merge({
        ...stance([-0.6 * on, 0, Z0 - 0.25 - 0.2 * on]), body: { r: [0, 0, -4 * on] }, chest: { r: [-2 * on, 0, -6 * on] }, neck: { r: [-1 * on, 0, -8 * on] }, head: { r: [-2 * on, -6 * on, -14 * on] }, ...jaw(0.8 + 3 * on),
        ...eyes(blinks(u, [[0.14, 0.18], [0.86, 0.9]])), ...ants(u, { back: -6 * on }), ...wings(u, { g: 2.5, c: 2, up: 4 * on, back: -4 * on }), ...tail(u), ...claws(6 + 16 * on * (0.5 + 0.5 * osc(u, 4)), -8 * on), ...orb(u, { s: 1 + 0.12 * on, beats: 14, p: [0, 0, 0.5 * on] }),
        ...arm('L', u, [[0, 'guard'], [0.22, 'claw'], [0.76, 'claw'], [0.96, 'guard']], [0, 0, 0.08 * on * osc(u, 4)]), ...arm('R', u, [[0, 'guard']], [0.1 * on, 0, 0.18 * on]),
      }, { ring: { r: [0, 0, 720 * th] } }));
    },
  },

  // fidget: the wings snap open and crackle, the sparks on the antennae flare, and it settles again
  idle_crackle: {
    seconds: 2.4,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.14, -0.4], [0.3, 1], [0.7, 1], [0.9, 0]]); const k = Math.max(0, on); const buzz = k * win(u, 0.3, 0.7, 0.04); const f = (n) => 1 + 0.05 * buzz * (spark(u, 24, n) - 0.3);
      return carry(merge({
        ...stance([0, 0.2 * k, Z0 - 0.25 - 0.8 * Math.max(0, -on) + 0.3 * k]), body: { r: [-2 * on, 0, 0] }, chest: { r: [-5 * on, 0, 0], s: [1 + 0.03 * k, 1 + 0.04 * k, 1] }, neck: { r: [-3 * on, 0, 0] }, head: { r: [3 * on, 0, 0] }, ...jaw(9 * k), ...eyes(0.45 * k),
        ...ants(u, { back: -4 * k, out: 5 * k }), ...wings(u, { g: 1.5, up: 9 * on, back: -10 * on }), ...tail(u, { curl: 4 * k }), ...claws(18 * k, 0), ...orb(u, { s: 1 + 0.16 * k, beats: 20 }),
        ...arm('L', u, [[0, 'guard'], [0.3, 'wide'], [0.7, 'wide'], [0.92, 'guard']]), ...arm('R', u, [[0, 'guard']], [0, 0, 0.14 * k]),
      }, { wingL: { r: [0, 0, 2.2 * buzz * osc(u, 24)], s: f(1) }, wingR: { r: [0, 0, -2.2 * buzz * osc(u, 24)], s: f(2) }, lowL: { s: f(3) }, lowR: { s: f(4) }, antbL: { r: [4 * buzz * osc(u, 20), 0, 0] }, antbR: { r: [4 * buzz * osc(u, 20, 0.3), 0, 0] } }));
    },
  },

  // battle: coils down and back, the wings swept up, the orb drawn back beside the shoulder and swelling
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return carry({
        ...stance([0.5 * w, 1.4 * w, Z0 - 0.25 - 1.7 * w], [0, 0, -4 * w]), body: { r: [4 * w, 0, -9 * w] }, chest: { r: [4 * w, 0, -15 * w] }, neck: { r: [-2 * w, 0, 10 * w] }, head: { r: [-4 * w, 0, 14 * w] }, ...jaw(5 * w), ...eyes(0.35 * w),
        ...ants(u, { back: 12 * w, g: 0.3 }), ...wings(u, { g: 0, up: 10 * w, back: 20 * w, lean: 8 * w }), ...tail(u, { g: 0.3, lift: 4 * w, curl: 4 * w }), ...claws(24 * w, -8 * w), ...orb(u, { s: 1 + 0.22 * w, beats: 2, turns: 0.5 }),
        ...arm('R', u, [[0, 'guard'], [0.85, 'cocked']]), ...arm('L', u, [[0, 'guard'], [0.85, 'claw']]),
      });
    },
  },

  // battle: the palm thrust out and the orb shot at the foe on its rings; it lands at u = 0.4 and is back by the end
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const hit = K(u, [[0.05, 0], [0.38, 1], [0.6, 1], [1, 0]]); const pre = K(u, [[0, 1], [0.3, 0]]); const fly = K(u, [[0.18, 0], [0.4, 1], [0.55, 0.9], [0.95, 0]]);
      const step = K(u, [[0.02, 0], [0.34, 1], [0.66, 1], [1, 0]]); const air = win(u, 0.02, 0.34, 0.14) + win(u, 0.68, 0.98, 0.14); const tw = 30 * hit - 24 * pre;
      return carry({
        ...stance([0.5 * pre - 0.3 * hit, 1.4 * pre - 3.4 * hit, Z0 - 0.25 - 1.7 * pre - 1.4 * hit], [5 * hit, 0, 0], { R: toes([0, -4.2 * step, 1.3 * air], [-10 * air, 0, 0]) }),
        body: { r: [5 * hit + 4 * pre, 0, 0.35 * tw] }, chest: { r: [6 * hit + 4 * pre, 0, 0.65 * tw] }, neck: { r: [-4 * hit - 2 * pre, 0, -0.35 * tw] }, head: { r: [-9 * hit - 4 * pre, 0, -0.5 * tw] }, ...jaw(24 * hit), ...eyes(0.3),
        ...ants(u, { back: 22 * hit + 12 * pre, g: 0.4 }), ...wings(u, { g: 0, up: 10 * pre - 4 * hit, back: 20 * pre + 26 * hit, lean: 14 * hit + 8 * pre }), ...tail(u, { g: 0.6, lift: 6, swing: 5 * hit }), ...claws(24 * pre + 8 * hit, -14 * hit),
        ...orb(u, { s: 1.22 + 0.2 * hit - 0.22 * smooth((u - 0.7) / 0.3), beats: 3, p: [2.6 * fly, -8.5 * fly, -1.2 * fly] }),
        ...arm('R', u, [[0, 'cocked'], [0.08, 'cocked'], [0.36, 'cast'], [0.62, 'cast'], [1, 'guard']]), ...arm('L', u, [[0, 'claw'], [0.36, 'low'], [0.62, 'low'], [1, 'guard']], [0, 0.4 * hit, 0]),
      }, [0, 0, 0], 1);
    },
  },

  // battle: hit. The head snaps back, the wings are thrown forward round it, the orb gutters
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return carry({
        ...stance([0.5 * sh, 1.8 * k, Z0 - 0.25 - 1.2 * k], [-3 * k, 0, 2 * sh]), body: { r: [-6 * k, 2 * sh, 0] }, chest: { r: [-6 * k, 0, 4 * sh - 7 * k] }, neck: { r: [-7 * k, 3 * sh, 0] }, head: { r: [-9 * k, 5 * sh, 6 * sh + 7 * k] }, ...jaw(18 * k), ...eyes(u > 0.06 ? 1 : 0),
        ...ants(u, { back: -14 * k, out: 6 * k, g: 2, c: 2 }), ...wings(u, { g: 5 * (1 - u), c: 3, up: 8 * k, back: -20 * k, lean: -10 * k }), ...tail(u, { g: 2, c: 2, lift: 6 * k }), ...claws(-14 * k, -10 * k), ...orb(u, { s: 1 - 0.3 * k, beats: 4, turns: 0.5, p: [-1.2 * k, 0.6 * k, 0.8 * k] }),
        ...arm('L', k, [[0, 'guard'], [1, 'flung']]), ...arm('R', k, [[0, 'guard'], [1, 'wide']]),
      });
    },
  },

  // battle: a smaller blow, taken on the raised forearm behind half-closed wings
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return carry({
        ...stance([0, 1.3 * k, Z0 - 0.25 - 1.3 * k]), body: { r: [2 * k, 0, -5 * k] }, chest: { r: [4 * k, 0, -9 * k] }, neck: { r: [3 * k, 0, 4 * k] }, head: { r: [3 * k, 0, 6 * k] }, ...jaw(1), ...eyes(0.7 * k),
        ...ants(u, { back: 14 * k, g: 0.5 }), ...wings(u, { g: 1, back: -14 * k, up: 3 * k }), ...tail(u, { g: 0.8, lift: 3 * k }), ...claws(20 * k, 10 * k), ...orb(u, { s: 1 - 0.12 * k, beats: 2 }),
        ...arm('L', k, [[0, 'guard'], [1, 'block']]), ...arm('R', k, [[0, 'guard'], [1, 'cocked']]),
      });
    },
  },

  // battle: knocked out. A jolt, the light on the palm goes out, the knees give and the wings come down round it
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.6); const sway = Math.sin(TAU * 1.5 * u) * (1 - d); const out = Math.max(1e-3, 1 - 1.05 * smooth(u / 0.5));
      return carry({
        ...stance([0.6 * sway, 1.2 * jolt + 0.9 * d, Z0 - 0.25 - 4.6 * d], [3 * d, 2 * sway - 3 * d, 0], { R: { p: [-0.5 * d, 1.6 * d, 0], r: [0, 0, -8 * d] }, L: { p: [0.6 * d, -0.4 * d, 0], r: [0, 0, 8 * d] } }),
        body: { r: [-6 * jolt + 12 * d, 0, 0] }, chest: { r: [-6 * jolt + 13 * d, -3 * d, 4 * sway] }, neck: { r: [-6 * jolt + 9 * d, 4 * d, 0] }, head: { r: [-8 * jolt + 10 * d, 9 * d, 6 * sway] }, ...jaw(14 * jolt + 6 * d), ...eyes(u > 0.05 ? 1 : 0),
        ...ants(u, { back: -10 * jolt - 20 * d, out: 60 * d, g: 1 - d }), ...wings(u, { g: 4 * (1 - d), c: 3, up: 8 * jolt - 60 * d, back: -4 * d, lean: 14 * d }), ...tail(u, { g: 1 - d, lift: 10.5 * d }), ...claws(10 * d, 20 * d), ...orb(u, { s: out, beats: 9 }),
        ...arm('L', u, [[0, 'guard'], [0.14, 'flung'], [0.72, 'low']], [0, -0.35 * d, 0.1 * d]), ...arm('R', u, [[0, 'guard'], [0.14, 'wide'], [0.72, 'low']], [0, -0.35 * d, 0.1 * d]),
      }, [0, 0, 0], 1 - 0.75 * d);
    },
  },

  // battle / evolution: the orb held up blazing, all four wings thrown open
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.26, 0.12); const k = K(u, [[0.16, 0], [0.34, 1], [0.86, 1], [1, 0]]); const tr2 = Math.sin(TAU * 6 * u) * k;
      return carry({
        ...stance([0.1 * tr2, 0, Z0 - 0.25 - 1.6 * g + 0.4 * k]), body: { r: [5 * g - 3 * k, 0, 0.5 * tr2] }, chest: { r: [6 * g - 7 * k, 0, 0.8 * tr2] }, neck: { r: [3 * g - 4 * k, 0, 0] }, head: { r: [5 * g - 5 * k, 0, 1.2 * tr2] }, ...jaw(25 * k + 2 * tr2), ...eyes(0.5 * g + 0.25 * k),
        ...ants(u, { back: 8 * g - 4 * k, out: 7 * k, g: 1.6, c: 2 }), ...wings(u, { g: 4 * k, c: 3, up: 14 * k - 10 * g, back: 18 * g - 12 * k }), ...tail(u, { g: 1.6, c: 2, lift: 4 * k, curl: 5 * k }), ...claws(20 * g - 8 * k, -10 * k), ...orb(u, { s: 1 + 0.35 * k, beats: 6, spin: 2, p: [0, 0, 1.2 * k] }),
        ...arm('L', u, [[0, 'guard'], [0.18, 'low'], [0.36, 'wide'], [0.84, 'wide'], [1, 'guard']]), ...arm('R', u, [[0, 'guard'], [0.18, 'guard'], [0.36, 'high'], [0.84, 'high'], [1, 'guard']]),
      });
    },
  },

  // sent out: lands coiled in its own wings and springs open, the orb lighting up on the palm
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.22) / 0.5); const over = win(u, 0.55, 0.98, 0.16);
      return carry({
        ...stance([0, -0.4 * c, Z0 - 0.25 - 4.0 * c + 0.4 * over]), body: { r: [10 * c - 2 * over, 0, 0] }, chest: { r: [9 * c - 4 * over, 0, 0] }, neck: { r: [3 * c - 2 * over, 0, 0] }, head: { r: [2 * c - 3 * over, 0, 0] }, ...jaw(1 + 9 * over), ...eyes(u < 0.24 ? 1 : 0),
        ...ants(u, { back: 26 * c, g: 0.5 }), ...wings(u, { g: 0, up: 8 * over - 8 * c, back: 34 * c - 9 * over, lean: 12 * c }), ...tail(u, { g: 0.6, lift: 11 * c, curl: 6 * c }), ...claws(20 * c, 20 * c), ...orb(u, { s: Math.max(1e-3, smooth((u - 0.2) / 0.5) * (1 + 0.2 * over)), beats: 4 }),
        ...arm('L', u, [[0, 'low'], [0.3, 'low'], [0.8, 'guard']]), ...arm('R', u, [[0, 'low'], [0.3, 'low'], [0.8, 'guard']]),
      });
    },
  },

  // recalled: a bow, the free arm across, the wings folding
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = win(u, 0, 1.2, 0.38);
      return carry({
        ...stance([0, 0.3 * k, Z0 - 0.25 - 0.6 * k]), body: { r: [6 * k, 0, 0] }, chest: { r: [6 * k, 0, 0] }, neck: { r: [4 * k, 0, 0] }, head: { r: [4 * k, 0, 0] }, ...jaw(0.8), ...eyes(k), ...ants(u, { back: 9 * k }),
        ...wings(u, { g: 1, back: 24 * k, lean: 10 * k }), ...tail(u, { lift: 2 * k }), ...claws(8, 10 * k), ...orb(u, { s: 1 - 0.4 * k, beats: 3 }), ...arm('L', u, [[0, 'guard'], [0.5, 'across']]), ...arm('R', u, [[0, 'guard']], [0, 0, 0.08 * k]),
      });
    },
  },
};

// ---- the signature: Sparking Grace ---------------------------------------------------------------------------------------

/** The whole pose turned `yaw` degrees about the upright line through `at` ([x, y]) and raised by `up`: what stance() planted turns with it. */
function turned(pose, yaw, at, up) {
  const S = matR([0, 0, yaw]); const { p, r } = pose.root; const q = mv(S, [p[0] - at[0], p[1] - at[1], p[2]]); const e = euler(mm(S, matR(r)));
  return { ...pose, root: { p: [q[0] + at[0], q[1] + at[1], q[2] + up], r: [e[0], e[1], yaw + r[2]] } };
}
// 0 wings folded, head bowed; two steps onto the points of its feet (0.34, 0.54); 0.66 a pirouette, two turns on the left foot; 1.12 down
// into a plie, 1.24 the leap; it hangs in the air from 1.45, throws the light at 1.6, comes down like a feather at 2.05 and bows to the foe
clips.signature = {
  seconds: TT, at: KEYS,
  pose: (t) => {
    const folded = swell(t, 0, 0.2, 0.3, 0.55); const s1 = swell(t, 0.22, 0.34, 0.52, 0.62); const s2 = swell(t, 0.44, 0.54, 0.6, 0.7); const point = swell(t, 0.28, 0.44, 1.08, 1.17); const spin = swell(t, 0.6, 0.7, 1.05, 1.16);
    const plie = swell(t, 1.08, 1.18, 1.22, 1.3); const air = swell(t, 1.22, 1.38, 1.62, 2.02); const split = swell(t, 1.24, 1.42, 1.62, 1.96); const cast = swell(t, 1.585, 1.625, 2.0, 2.3); const bow = swell(t, 2.05, 2.4, 2.8, 3.25); const soft = win(t, 1.96, 2.2, 0.1);
    // up fast, slower and slower at the top, down like a feather
    const jump = K(t, [[1.2, 0], [1.4, 12.6], [1.6, 13.6]]) * (t < 1.6 ? 1 : 1 - smooth((t - 1.6) / 0.46));
    const yaw = 720 * K(t, [[0.62, 0], [0.74, 0.16], [1.0, 0.88], [1.14, 1]]); const still = t < 1.42 ? t : t < 1.6 ? 1.42 : t - 0.18; const u = still / TT;
    const L = toes([-1.0 * s1 - 4.1 * spin + 1.0 * bow, -1.6 * s1 * (1 - spin) - 1.4 * spin - 1.4 * bow, 1.6 * win(t, 0.22, 0.36, 0.06)], [46 * Math.max(point, 0) , 0, 0]);
    const R = toes([1.2 * s2 * (1 - spin) + 6.6 * spin - 0.6 * bow, -1.8 * s2 * (1 - spin) - 4.4 * spin + 4.6 * bow, 1.6 * win(t, 0.42, 0.56, 0.06) + 6.6 * spin + 0.6 * bow], [46 * point * (1 - spin) + 62 * spin + 34 * bow, 0, 0]);
    const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
    const legs = { L: { p: mix(L.p, [-1.4, 8.6, 7.4], split), r: mix(L.r, [96, 0, 0], split) }, R: { p: mix(R.p, [2.2, -10.6, 6.6], split), r: mix(R.r, [-34, 0, 0], split) } };
    let p = stance([0.5 * s1 - 0.4 * s2 - 0.6 * spin, -1.2 * s1 * (1 - spin) - 0.8 * spin + 0.6 * bow, Z0 - 0.25 - 0.3 * folded + 2.6 * point - 2.9 * plie - 1.6 * soft - 3.6 * bow], [4 * plie - 7 * split * (1 - cast) + 6 * cast * air + 5 * bow, 0, 0], legs);
    p = turned(p, yaw, [0.6, -1.2], jump);
    return carry({
      ...p,
      body: { r: [3 * folded - 3 * spin + 6 * plie - 5 * split * (1 - cast) + 7 * cast + 10 * bow, 0, 4 * s1 - 4 * s2 + 10 * split * (1 - cast) - 6 * cast] },
      chest: { r: [6 * folded - 6 * point + 6 * plie - 12 * split * (1 - cast) + 9 * cast + 15 * bow, 0, 5 * s1 - 5 * s2 + 13 * split * (1 - cast) - 12 * cast * air], s: 1 },
      neck: { r: [9 * folded - 5 * point - 7 * split + 8 * bow, 0, 3 * s2] }, head: { r: [12 * folded - 5 * point - 6 * split * (1 - cast) + 4 * cast + 9 * bow, 6 * s1 - 6 * s2, -6 * split * (1 - cast) + 8 * cast * air] }, ...jaw(0.8 + 8 * swell(t, 1.585, 1.63, 1.9, 2.2)),
      ...eyes(folded > 0.5 && t < 0.13 ? 1 : Math.max(0.55 * spin, 0.95 * bow)),
      ...ants(u, { back: 10 * folded + 14 * plie + 12 * cast - 6 * point, out: 4 * split, g: 1.2, c: 3 }),
      ...wings(u, { g: 2.2, c: 4, up: -4 * folded + 12 * point + 6 * split - 8 * plie + 4 * bow, back: 30 * folded - 6 * point + 14 * spin + 16 * plie - 16 * split + 16 * cast * air + 24 * bow, lean: 10 * bow }), ...tail(u, { g: 1.3, c: 3, lift: 6 * split + 8 * bow + 15 * swell(t, 1.0, 1.16, 1.24, 1.42), swing: -5 * spin }),
      ...claws(6 - 6 * point, -6 * split), ...orb(still / (TT - 0.18), { turns: 6, beats: 20, spin: 4, rock: 0, s: 1 + 0.25 * split * (1 - cast) - 0.5 * cast }),
      ...arm('R', t, [[0, 'guard'], [0.2, 'first'], [0.32, 'first'], [0.6, 'open'], [0.76, 'crown'], [1.04, 'crown'], [1.2, 'first'], [1.42, 'crown'], [1.584, 'crown'], [1.625, 'throw'], [2.0, 'throw'], [2.4, 'open'], [2.85, 'open'], [3.25, 'guard']], [0, 0, 0.02 * strainOf(t, 1) * split]),
      ...arm('L', t, [[0, 'guard'], [0.2, 'first'], [0.32, 'first'], [0.6, 'open'], [0.76, 'crown'], [1.04, 'crown'], [1.2, 'low'], [1.42, 'open'], [1.584, 'open'], [1.65, 'trail'], [2.0, 'trail'], [2.4, 'bow'], [2.85, 'bow'], [3.25, 'guard']]),
    });
  },
  // the air of its own turning, then of the leap
  wind: (t, n) => { const p = n.length * 2.3 + n.charCodeAt(n.length - 1); const up = 260 * swell(t, 0.6, 0.8, 1.0, 1.2) - 60 * swell(t, 1.24, 1.3, 1.36, 1.44) + 260 * swell(t, 1.62, 1.75, 1.95, 2.1); const back = 380 * swell(t, 1.6, 1.64, 1.8, 2.1); return [30 * Math.sin(t * 9 + p), back + 0.3 * up * Math.sin(t * 21 + p), up]; },
};

const def = rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { seconds: c.seconds, ...(c.at ? { at: c.at } : {}), pose: (t, u) => merge(c.pose(t, u)) }])) });
export default atHome(trailing(def, [
  [tails, { k: 330, c: 19, most: 17, end: [-1.5, -0.4, 6] }], [['antL', 'antbL'], { k: 420, c: 20, most: 26, end: [1.2, 3.4, 1.4] }], [['antR', 'antbR'], { k: 420, c: 20, most: 26, end: [-1.2, 3.4, 1.4] }],
], { wind: clips.signature.wind }));
