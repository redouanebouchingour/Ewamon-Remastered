// Glimmereen Tenjin's rig: the serene pearl. The model is a sculpt (sculpt/glimmereen_tenjin.mjs) with its own smooth weights; the pivots come
// from it. It is all softness: the body squashes and stretches about its feet, the arms paddle, the bow's loops flop, the sun nods on its
// stalk, the streamers and the four wings trail behind, the halo rides a beat late on its own. Its eyes stay shut in a smile;
// only a blow brings out > < (eyesB) and an open mouth (mouthB), which wait inside the pearl.
// It keeps the old rig's fidgets: the twirl, and the look at its own bead that ends in a sneeze.
import { HALO_TILT, J } from '../sculpt/glimmereen_tenjin.mjs';
import { K, TAU, both, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';

const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'legL', parent: 'root', at: J.leg.L }, { name: 'legR', parent: 'root', at: J.leg.R }, { name: 'body', parent: 'root', at: J.body },
  { name: 'armL', parent: 'body', at: J.arm.L }, { name: 'armR', parent: 'body', at: J.arm.R },
  { name: 'eyesA', parent: 'body', at: J.eyes }, { name: 'eyesB', parent: 'body', at: J.eyes }, { name: 'mouthA', parent: 'body', at: J.mouth }, { name: 'mouthB', parent: 'body', at: J.mouth },
  { name: 'bow', parent: 'body', at: J.bow }, { name: 'loopL', parent: 'bow', at: J.loop.L }, { name: 'loopR', parent: 'bow', at: J.loop.R },
  { name: 'ant1', parent: 'bow', at: J.ant[0] }, { name: 'ant2', parent: 'ant1', at: J.ant[1] },
  ...J.rib.flatMap(([a, b], i) => [{ name: `rib${i + 1}a`, parent: 'bow', at: a }, { name: `rib${i + 1}b`, parent: `rib${i + 1}a`, at: b }]),
  { name: 'halo', parent: 'body', at: J.halo, rot: HALO_TILT },
  ...['L', 'R'].flatMap((s) => [{ name: `wing${s}`, parent: 'body', at: J.wing[s] }, { name: `tip${s}`, parent: `wing${s}`, at: J.tip[s] }, { name: `low${s}`, parent: 'body', at: J.low[s] }]),
  ...J.motes.map((at, i) => ({ name: `motes${i + 1}`, parent: 'root', at })),
];

const OUT = 1.6;   // how far the hidden faces come forward
/** The face: 'calm' (closed, smiling), 'ouch' (> < and an open mouth), 'oh' (calm eyes, open mouth). */
const face = (kind = 'calm', o = 1) => ({
  eyesA: { p: [0, kind === 'ouch' ? OUT : 0, 0] }, eyesB: { p: [0, kind === 'ouch' ? -OUT : 0, 0] }, mouthA: { p: [0, kind === 'calm' ? 0 : OUT, 0] }, mouthB: { p: [0, kind === 'calm' ? 0 : -OUT, 0], s: kind === 'calm' ? 1 : [o, 1, o] },
});
/** The body as a soft ball: `q` > 0 squashes it, < 0 stretches it. */
const soft = (q, r = [0, 0, 0], p = [0, 0, 0]) => ({ body: { s: [1 + 0.5 * q, 1 + 0.5 * q, 1 - q], r, p } });
/** Wings: `up` raises them, `back` folds them behind, `amp` × `cycles` beats; the tips and the lower pair come late. */
const wings = (u, { amp = 5, cycles = 2, up = 0, back = 0 } = {}) => merge(
  both('wing', { r: [0, -up - amp * 0.35 * osc(u, cycles), back + amp * osc(u, cycles)] }), both('tip', { r: [0, -up * 0.25 - amp * 0.2 * osc(u, cycles, -0.12), back * 0.35 + amp * 0.7 * osc(u, cycles, -0.12)] }),
  both('low', { r: [0, -Math.abs(up) * 0.3 + amp * 0.25 * osc(u, cycles, -0.1), back * 0.9 + amp * 0.85 * osc(u, cycles, -0.1)] }));
/** Bow, sun, streamers, halo and motes: `g` strength, `lag` how far they are thrown back. */
const dress = (u, { g = 1, lag = 0, cycles = 2, halo = 0, spin = 0, tip = 0, flop = 0, motes = 1, turn = 0 } = {}) => ({
  bow: { r: [lag * 0.25 + 1.5 * g * osc(u, cycles, -0.05), 0, 1.5 * g * osc(u, cycles / 2 >= 1 ? cycles / 2 : 1)] },
  loopL: { r: [0, 5 * g * osc(u, cycles, -0.1) + flop, 0] }, loopR: { r: [0, -5 * g * osc(u, cycles, -0.1) - flop, 0] },
  ant1: { r: [lag * 0.5 + 3 * g * osc(u, cycles, -0.12), 2.5 * g * osc(u, cycles, 0.15), 0] }, ant2: { r: [lag * 0.8 + 5 * g * osc(u, cycles, -0.24), 5 * g * osc(u, cycles, 0.02), 0] },
  ...Object.fromEntries([1, 2].flatMap((i) => [[`rib${i}a`, { r: [lag * 0.7 + 4 * g * osc(u, cycles, 0.2 * i - 0.1), 4 * g * osc(u, cycles, 0.35 * i), 0] }], [`rib${i}b`, { r: [lag * 1.0 + 7 * g * osc(u, cycles, 0.2 * i - 0.26), 8 * g * osc(u, cycles, 0.35 * i - 0.16), 0] }]])),
  halo: { p: [0, 0, halo + 0.45 * g * osc(u, cycles, -0.2)], r: [tip + 2.5 * g * osc(u, cycles, 0.1), 2 * g * osc(u, cycles, 0.35), 360 * spin] },
  motes1: { p: [0.7 * osc(u, 1, 0.1), 0.8 * osc(u, 1, 0.35), 1.1 * osc(u, 1, 0.6)], r: [0, 0, 16 * osc(u, 1, 0.2) + turn], s: Math.max(1e-3, motes * (1 + 0.14 * osc(u, cycles * 2))) },
  motes2: { p: [0.7 * osc(u, 1, 0.55), 0.8 * osc(u, 1, 0.8), 1.1 * osc(u, 1, 0.1)], r: [0, 0, -16 * osc(u, 1, 0.45) + turn], s: Math.max(1e-3, motes * (1 + 0.14 * osc(u, cycles * 2, 0.5))) },
});
const hands = (r, l = r) => both('arm', { r: l }, { r });

const clips = {
  // asleep on its feet, or wiser than all of us: a slow breath, wings opening and closing
  idle: {
    seconds: 4,
    pose: (t, u) => { const br = osc(u, 2); const tilt = K(u, [[0, 0], [0.2, 0], [0.34, 1], [0.5, 1], [0.64, -1], [0.82, -1], [0.95, 0]]); return { ...soft(0.022 * br, [1.2 * osc(u, 2, 0.2), 3 * tilt, 4 * tilt]), ...hands([4 * osc(u, 2, 0.5), 5 * osc(u, 2, 0.55), 0], [4 * osc(u, 2, 0.1), 5 * osc(u, 2, 0.15), 0]), ...face(), ...wings(u, { amp: 8, cycles: 2 }), ...dress(u) }; },
  },

  // a waddle that hardly touches the ground
  walk: {
    seconds: 0.72,
    pose: (t, u) => {
      const s = osc(u, 1); const hop = Math.abs(Math.sin(TAU * u)); const leg = (ph) => { const v = (((u + ph) % 1) + 1) % 1; const sw = Math.sin(TAU * v); return { r: [-24 * Math.cos(TAU * v), 0, 0], p: [0, 0, 1.1 * Math.max(0, sw)] }; };
      return { legL: leg(0), legR: leg(0.5), ...soft(-0.05 * hop + 0.03, [6, 6 * s, 4 * s], [0, 0, 0.8 * hop]), ...hands([-16 * s, 10 * hop, 0], [16 * s, -10 * hop, 0]), ...face(), ...wings(u, { amp: 13, cycles: 2, up: 4, back: 6 }), ...dress(u, { g: 1.2, lag: 9, cycles: 2 }) };
    },
  },

  // fidget: it leans to listen, one side, then nods
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => { const on = K(u, [[0, 0], [0.18, 1], [0.6, 1], [0.76, 0]]); const nod = win(u, 0.7, 0.94, 0.08) * Math.sin(TAU * 2 * (u - 0.7) / 0.24); return { ...soft(0.02 * osc(u, 1) + 0.03 * Math.abs(nod), [5 * nod, 11 * on, 16 * on]), armL: { r: [0, -38 * on, 0] }, armR: { r: [0, 6 * on, 0] }, ...face(), ...merge(wings(u, { amp: 6, up: 4 * on }), both('low', { r: [0, -13 * on, 0] })), ...dress(u, { flop: 6 * on }) }; },
  },

  // fidget: a happy little twirl on the spot, the wings buzzing, the streamers wound round it
  idle_twirl: {
    seconds: 2.2,
    pose: (t, u) => {
      const q = Math.min(1, Math.max(0, (u - 0.12) / 0.72)); const on = Math.sin(Math.PI * q); const dip = win(u, 0, 0.18, 0.08) + win(u, 0.82, 0.99, 0.07);
      return { root: { r: [0, 0, 720 * smooth(q)], p: [0, 0, 3.4 * on] }, legL: { r: [10 * on, -8 * on, 0] }, legR: { r: [14 * on, 8 * on, 0] }, ...soft(0.1 * dip - 0.07 * on, [0, 4 * on, 0]), ...both('arm', { r: [0, -48 * on, 0] }), ...face(), ...wings(u, { amp: 13 * on + 3, cycles: 9, up: 9 * on, back: 8 * on }), ...dress(u, { g: 1 + on, cycles: 4, flop: -12 * on, halo: 1.2 * on, spin: smooth(q), motes: 1 + 0.4 * on, turn: -300 * smooth(q) }) };
    },
  },

  // fidget: the stalk droops till the sun hangs before its nose, it tickles, and a sneeze shakes everything back up
  idle_bead: {
    seconds: 2.8,
    pose: (t, u) => {
      const down = K(u, [[0.06, 0], [0.32, 1], [0.6, 1], [0.66, 0]]); const wind = win(u, 0.46, 0.62, 0.07); const sn = K(u, [[0.62, 0], [0.655, 1], [0.74, 0.3], [0.9, 0]]); const wob = Math.sin(TAU * 7 * u) * K(u, [[0.64, 0], [0.68, 1], [0.94, 0]]);
      return { ...soft(-0.06 * wind + 0.12 * sn, [-3 * down - 9 * wind + 17 * sn, 0, 0], [0, -0.6 * sn, 0]), legL: { r: [-4 * sn, 0, 0] }, legR: { r: [-4 * sn, 0, 0] }, ...both('arm', { r: [-20 * wind - 34 * sn, -24 * wind, 0] }), ...face(sn > 0.25 ? 'ouch' : wind > 0.3 ? 'oh' : 'calm', wind > 0.3 && sn < 0.25 ? 0.6 : 1), ...wings(u, { amp: 5 + 6 * sn, cycles: 3, up: 12 * sn, back: -6 * wind }), ...merge(dress(u, { halo: 2.2 * sn + 5.5 * down, tip: 9 * wob, flop: 9 * wob }), { ant1: { r: [44 * down - 14 * sn + 10 * wob, 18 * down, 0] }, ant2: { r: [80 * down - 20 * sn + 16 * wob, 26 * down, 0] } }) };
    },
  },

  // battle: it sinks into itself and draws the light in
  windup: { seconds: 0.25, pose: (t, u) => { const w = smooth(u / 0.85); return { ...soft(0.13 * w, [-9 * w, 0, 0], [0, 0.8 * w, 0]), ...both('arm', { r: [22 * w, -26 * w, 0] }), ...face(), ...wings(u, { amp: 0, up: 9 * w, back: 20 * w }), ...dress(u, { g: 0.4, cycles: 1, lag: 9 * w, halo: 0.6 * w, spin: 0.12 * u, motes: 1 + 0.3 * w }) }; } },

  // battle: the whole pearl springs at the foe, belly first; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const pre = K(u, [[0, 1], [0.24, 0]]); const go = K(u, [[0.05, 0], [0.3, 1], [0.42, 0]]); const hit = K(u, [[0.32, 0], [0.42, 1], [0.6, 0.7], [1, 0]]);
      return { root: { p: [0, -4.4 * Math.max(go, hit), 2.6 * go + 1.0 * hit], r: [13 * go, 0, 0] }, legL: { r: [34 * go - 10 * hit, 0, 0] }, legR: { r: [34 * go - 10 * hit, 0, 0] }, ...soft(0.13 * pre - 0.13 * go + 0.15 * hit, [-9 * pre + 8 * hit, 0, 0]), ...both('arm', { r: [22 * pre - 62 * hit, -26 * pre - 14 * hit, 0] }), ...face(), ...wings(u, { amp: 0, up: 9 * pre - 4 * hit, back: 20 * pre + 16 * go - 18 * hit }), ...dress(u, { g: 0.6, cycles: 1, lag: 9 * pre - 26 * go + 20 * hit, halo: 1.1 * hit, spin: 0.12 + 0.2 * u, motes: 1.3 }) };
    },
  },

  // battle: hit. It wobbles like a dropped jelly, > <
  hurt: { seconds: 0.26, pose: (t, u) => { const k = K(u, [[0, 0], [0.16, 1], [0.6, 0.7], [1, 0.35]]); const sh = shake(u, 4); return { root: { p: [0, 1.6 * k, 0.6 * k], r: [-6 * k, 0, 0] }, ...soft(0.13 * sh, [-9 * k, 6 * sh, 4 * sh]), ...both('arm', { r: [0, -52 * k + 14 * sh, 0] }), ...face(u > 0.05 ? 'ouch' : 'calm'), ...wings(u, { amp: 11 * k, cycles: 3, up: -9 * k, back: 11 * k }), ...dress(u, { g: 1.6, cycles: 3, lag: -20 * k, halo: 1.6 * k, tip: 13 * sh, flop: 13 * sh }) }; } },

  // battle: a smaller blow; it closes its wings and lets it slide off the pearl
  recoil: { seconds: 0.25, pose: (t, u) => { const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]); return { ...soft(0.1 * k, [7 * k, 0, 5 * k], [0, 0.8 * k, 0]), ...both('arm', { r: [-54 * k, 18 * k, 0] }), ...face(), ...wings(u, { amp: 0, up: 3 * k, back: -22 * k }), ...dress(u, { g: 0.6, cycles: 1, lag: -7 * k, halo: -0.4 * k }) }; } },

  // battle: knocked out. It plumps down and falls asleep in earnest, the halo settling askew
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.22, 0.06); const d = smooth((u - 0.18) / 0.5); const plop = win(u, 0.5, 0.8, 0.1); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      return { root: { p: [0, 0.6 * jolt, 1.1 * jolt] }, legL: { r: [-62 * d, -9 * d, 0], p: [0, -1.0 * d, -5.4 * d] }, legR: { r: [-62 * d, 9 * d, 0], p: [0, -1.0 * d, -5.4 * d] }, ...soft(-0.06 * jolt + 0.09 * d + 0.07 * plop, [-7 * jolt + 9 * d, 6 * sway + 7 * d, 0], [0, 0, -5.4 * d]), ...both('arm', { r: [0, 24 * d - 40 * jolt, 0] }), ...face(jolt > 0.4 ? 'ouch' : 'calm'), ...merge(wings(u, { amp: 3 * (1 - d), up: 5 * jolt - 17 * d, back: 13 * d }), both('low', { r: [0, -36 * d, 0] })), ...dress(u, { g: 1 - d, lag: 19 * d, halo: 1.4 * jolt - 1.6 * d, tip: 12 * d, flop: 9 * d, motes: 1 - 0.9 * d }) };
    },
  },

  // battle / evolution: up on its wings with its arms high, a whole turn, stars everywhere
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => { const g = win(u, 0, 0.22, 0.1) + win(u, 0.86, 1, 0.07); const k = K(u, [[0.14, 0], [0.34, 1], [0.76, 1], [0.94, 0]]); return { root: { p: [0, 0, 4.6 * Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.14) / 0.76)))], r: [0, 0, 360 * smooth((u - 0.16) / 0.68)] }, legL: { r: [16 * k, -9 * k, 0] }, legR: { r: [16 * k, 9 * k, 0] }, ...soft(0.12 * g - 0.08 * k, [-6 * k, 0, 0]), ...both('arm', { r: [0, -74 * k + 12 * osc(u, 3) * k, 0] }), ...face(k > 0.4 ? 'oh' : 'calm', 0.85), ...wings(u, { amp: 15 * k, cycles: 4, up: 14 * k }), ...dress(u, { g: 1 + 0.6 * k, cycles: 3, halo: 1.7 * k, spin: smooth(u), flop: -13 * k, motes: 1 + 0.6 * k, turn: -200 * smooth(u) }) }; },
  },

  // sent out: it drifts down like a petal and the pearl gives as it lands
  enter: {
    seconds: 0.45,
    pose: (t, u) => { const a = 1 - smooth(u / 0.5); const land = win(u, 0.44, 0.76, 0.1); const over = win(u, 0.7, 0.98, 0.1); return { root: { p: [0, 0, 9 * a], r: [0, 0, 120 * a] }, legL: { r: [18 * a, 0, 0] }, legR: { r: [18 * a, 0, 0] }, ...soft(-0.06 * a + 0.15 * land - 0.05 * over), ...both('arm', { r: [0, -56 * a - 18 * land, 0] }), ...face(), ...wings(u, { amp: 7 * a, cycles: 3, up: 15 * a - 5 * land, back: 4 * land }), ...dress(u, { g: 0.8, lag: 5 * land, halo: 3.0 * a + 0.5 * over, spin: -0.3 * a, flop: -9 * a + 9 * land, motes: smooth(u / 0.6) }) }; },
  },

  // recalled: a curtsey with a wave of one paddle
  exit: { seconds: 0.35, pose: (t, u) => { const k = smooth(u / 0.5); return { ...soft(0.07 * k, [11 * k, 0, 0]), armL: { r: [0, -64 * k + 16 * osc(u, 2) * k, 0] }, armR: { r: [-24 * k, 0, 0] }, ...face(), ...wings(u, { amp: 4, up: 4 * k, back: 13 * k }), ...dress(u, { g: 0.8, lag: -5 * k, halo: 0.3 * k }) }; } },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });
