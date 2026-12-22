// Raidori's rig: the sabre-toothed thunder beast. The model is a sculpt (sculpt/raidori.mjs) with its own skin weights; this file has the skeleton
// (its pivots) and the clips. All four paws are planted by IK (stand()): a clip moves the trunk and says where the feet are, elbows and hocks
// follow. The mane of bolts swings in four parts and crackles: now and then it jumps in size and forks of lightning leap off it. The hip crest
// flares, the tail is a chain with the star at its end. Its Tenjin form stands on the same bones, calmer; this one is restless, always
// about to go off. It keeps the old rig's fidgets: the crackling roar and the paw at the ground.
import { HEAD, J, LEG, TAIL_JOINTS } from '../sculpt/raidori.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { legIk } from './lib/limbs.mjs';

const SIDES = ['L', 'R'];
const LEGS = Object.keys(LEG);
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);

const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...LEGS.flatMap((n) => [{ name: `leg${n}`, parent: 'root', at: LEG[n].hip }, { name: `shin${n}`, parent: `leg${n}`, at: LEG[n].knee }, { name: `foot${n}`, parent: `shin${n}`, at: LEG[n].ankle }]),
  { name: 'body', parent: 'root', at: J.body },
  { name: 'chest', parent: 'body', at: J.chest },
  { name: 'head', parent: 'chest', at: J.head },
  { name: 'jaw', parent: 'head', at: J.jaw },
  ...SIDES.map((s) => ({ name: `eye${s}`, parent: 'head', at: J.eye[s], rot: [HEAD.pitch, s === 'L' ? -18 : 18, 0] })),
  ...SIDES.map((s) => ({ name: `ear${s}`, parent: 'head', at: J.ear[s] })),
  ...SIDES.map((s) => ({ name: `mane${s}`, parent: 'head', at: J.maneS[s] })),
  { name: 'maneT', parent: 'head', at: J.maneT }, { name: 'maneC', parent: 'head', at: J.maneC },
  { name: 'crest', parent: 'body', at: J.crest },
  ...tails.map((n, i) => ({ name: n, parent: i === 0 ? 'body' : tails[i - 1], at: J.tail[i] })),
  { name: 'spark1', parent: 'head', at: [0, -9, 27], scale: HIDE }, { name: 'spark2', parent: 'head', at: [0, -9, 27], scale: HIDE },
];

/** The trunk moved by `p` and turned by `r` about its middle, over paws that stay put or go to `feet.<leg>` { p, r }. */
function stand(p = [0, 0, 0], r = [0, 0, 0], feet = {}) {
  const pivot = J.body; const out = { root: { p, r } };
  // the root joint turns about the ground: shift it so the turn is about the trunk's middle instead
  const rad = (v) => (v * Math.PI) / 180; const [cx, sx, cz, sz, cy, sy] = [Math.cos(rad(r[0])), Math.sin(rad(r[0])), Math.cos(rad(r[2])), Math.sin(rad(r[2])), Math.cos(rad(r[1])), Math.sin(rad(r[1]))];
  const rot = ([x, y, z]) => { [y, z] = [y * cx - z * sx, y * sx + z * cx]; [x, z] = [x * cy + z * sy, -x * sy + z * cy]; return [x * cz - y * sz, x * sz + y * cz, z]; };
  const q = rot(pivot); out.root.p = p.map((v, i) => v + pivot[i] - q[i]);
  for (const n of LEGS) {
    const f = feet[n] ?? {}; const a = legIk(LEG[n], { p: out.root.p, r }, LEG[n].ankle.map((v, i) => v + (f.p?.[i] ?? 0)), f.r ?? [0, 0, 0]);
    out[`leg${n}`] = { r: a.leg }; out[`shin${n}`] = { r: a.shin }; out[`foot${n}`] = { r: a.foot };
  }
  return out;
}

/** The lids: the lens flattens and sinks back into its socket, or its bulge would still show from above. */
const eyes = (shut = 0) => { const k = Math.min(1, Math.max(0, shut)); const q = { s: [1, 1 - 0.75 * k, 1 - 0.93 * k], p: [0, 0.6 * k, 0] }; return { eyeL: q, eyeR: q }; };
const ears = (a, b = a) => ({ earL: { r: [a, 0, 0] }, earR: { r: [b, 0, 0] } });
/** A crackle at `u0` for `len` of the clip: the forks flash on and off by turns, the bolts of the mane jump. */
const zap = (u, u0, len, amp = 0.06) => { const v = (u - u0) / len; if (v <= 0 || v >= 1) return {}; const f = Math.floor(v * 6); const j = amp * Math.sin(Math.PI * v) * (f % 2 ? 1 : 0.35); const on = (k) => ({ s: f % 2 === k ? 0.9 + 0.25 * Math.sin(Math.PI * v) : HIDE }); return { spark1: on(0), spark2: on(1), maneL: { s: 1 + j }, maneR: { s: 1 + j }, maneT: { s: 1 + 1.2 * j }, maneC: { s: 1 + 0.6 * j } }; };
/** Mane, crest and tail: `g` the wind, `back` how far all streams behind, `up` the mane standing on end. */
function air(u, { g = 1, back = 0, cycles = 2, up = 0, tail = 6, lift = 0, tailCycles = 1 } = {}) {
  const o = (c, p) => osc(u, c, p);
  return {
    maneL: { r: [1.5 * g * o(cycles, 0.4), -2 * g * o(cycles, 0.1) - up * 0.5, 3 * g * o(cycles, 0) + back * 0.9] }, maneR: { r: [1.5 * g * o(cycles, 0.9), 2 * g * o(cycles, 0.6) + up * 0.5, -3 * g * o(cycles, 0.5) - back * 0.9] },
    maneT: { r: [2.4 * g * o(cycles, 0.2) - back * 0.5 + up * 0.8, 1.2 * g * o(cycles, 0.45), 0] }, maneC: { r: [3 * g * o(cycles, 0.7) + back * 0.8 - up * 0.3, 0, 2 * g * o(1, 0.3)] },
    crest: { r: [2.5 * g * o(cycles, 0.3) - back * 0.6, 0, 0], s: 1 + 0.03 * g * o(cycles * 2, 0.1) + 0.012 * up },
    ...merge(wave(tails, u, { cycles: tailCycles, lag: 0.11, amp: [1.5 * g, 0, tail], grow: 0.16 }), Object.fromEntries(tails.map((n, i) => [n, { r: [lift * (i === 0 ? 1 : 0.35), 0, 0] }]))),
  };
}

const clips = {
  // standing at its ease: the chest fills, the head turns, the star swings slowly over the flank
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.16, 0], [0.27, 15], [0.46, 15], [0.58, -13], [0.8, -13], [0.92, 0]]);
      return {
        ...stand([0.4 * osc(u, 1), 0.2 * osc(u, 1, 0.25), -0.35 - 0.2 * osc(u, 2, 0.25)], [0.5 * osc(u, 1, 0.2), 0.8 * osc(u, 1), 0]), body: { r: [0.3 * br, 0, 1.2 * osc(u, 1, 0.1)] },
        chest: { r: [-0.8 * osc(u, 2, 0.1), 0, look * 0.12], s: [1 + 0.014 * br, 1, 1 + 0.018 * br] }, head: { r: [1.8 * osc(u, 2, 0.4), look * 0.22, look] }, jaw: { r: [1 + osc(u, 2, 0.5), 0, 0] },
        ...eyes(blinks(u, [[0.36, 0.4], [0.86, 0.89]])), ...ears(2 * osc(u, 2) - 9 * win(u, 0.62, 0.69, 0.025), 2 * osc(u, 2, 0.2) - 9 * win(u, 0.2, 0.27, 0.025)), ...air(u),
      };
    },
  },

  // a trot: diagonal pairs, the back flexing, everything streaming
  walk: {
    seconds: 0.72,
    pose: (t, u) => {
      const foot = (n) => {
        const front = n[0] === 'F'; const v = (((u + (n === 'FL' || n === 'BR' ? 0 : 0.5)) % 1) + 1) % 1; const down = 0.52; const A = 4.2; const x = -Math.sign(LEG[n].hip[0]) * 0.9; const y0 = -({ FL: -1.3, FR: 1.0, BL: 1.1, BR: -0.9 }[n]);
        if (v < down) { const q = v / down; return { p: [x, y0 + A * (2 * q - 1), 0.7 * smooth((q - 0.75) / 0.25)], r: [-6 * smooth(1 - q / 0.16) + 24 * smooth((q - 0.72) / 0.28), 0, 0] }; }
        const q = (v - down) / (1 - down);
        return { p: [x, y0 + A * (1 - 2 * smooth(q)), 0.7 * (1 - q) + (front ? 3.0 : 2.4) * Math.sin(Math.PI * q)], r: [K(q, [[0, 24], [0.35, front ? 52 : 30], [0.8, -4], [1, -6]]), 0, 0] };
      };
      const s = osc(u, 1, 0.22);
      return {
        ...stand([0.3 * s, 0, -0.9 + 0.55 * osc(u, 2, 0.05)], [0.8 * osc(u, 2, 0.3), 1.6 * s, 0], Object.fromEntries(LEGS.map((n) => [n, foot(n)]))), body: { r: [0, 0, 2.5 * s] }, chest: { r: [1.2 * osc(u, 2, 0.2), 0, -4 * s] },
        head: { r: [2 + 2.4 * osc(u, 2, 0.35), 0, 2.4 * s] }, jaw: { r: [2, 0, 0] }, ...eyes(0.1), ...ears(-7 + 3 * osc(u, 2)), ...air(u, { g: 1.3, back: 9, tail: 7, lift: 6 }),
      };
    },
  },

  // fidget: the head comes round and low, following something along the ground
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.18, 1], [0.76, 1], [0.94, 0]]);
      return {
        ...stand([0.7 * on, -0.3 * on, -0.35 - 0.4 * on + 0.12 * osc(u, 2)], [1.5 * on, 0, 2 * on]), body: { r: [0, 0, 3 * on] }, chest: { r: [3 * on, 0, 8 * on] }, head: { r: [8 * on, 7 * on, 20 * on] }, jaw: { r: [1, 0, 0] },
        ...eyes(0.4 * on * win(u, 0.22, 0.75, 0.08) + blinks(u, [[0.86, 0.9]])), ...ears(-8 * on, -14 * on), ...air(u, { tail: 8 }),
      };
    },
  },

  // fidget: planted, the jaw wide: a crackling roar at the sky, mane and crest on end, the star raised
  idle_roar: {
    seconds: 2.2,
    pose: (t, u) => {
      const g = win(u, 0.02, 0.24, 0.1); const k = K(u, [[0.16, 0], [0.3, 1], [0.68, 1], [0.86, 0]]); const tr = osc(u, 24) * k;
      return {
        ...stand([0.06 * tr, 0.8 * k - 0.3 * g, -0.35 - 1.1 * g - 0.5 * k], [3 * g - 4 * k, 0, 0]), chest: { r: [4 * g - 5 * k, 0, 0.5 * tr], s: [1 + 0.04 * k, 1, 1 + 0.03 * k] }, head: { r: [12 * g - 20 * k, 0, 1.2 * tr] }, jaw: { r: [32 * k + 2 * tr, 0, 0] },
        ...eyes(0.5 * g + 0.15 * k), ...ears(-14 * k), ...air(u, { g: 1.2, cycles: 4, up: 15 * k, tail: 6 + 5 * k, lift: 16 * k }),
      };
    },
  },

  // fidget: paws the ground twice like a bull about to charge, sparks jumping
  idle_paw: {
    seconds: 2,
    pose: (t, u) => {
      const on = win(u, 0.06, 0.84, 0.12); const v = ((u - 0.14) / 0.31) % 1; const act = u > 0.14 && u < 0.76; const q = act ? v : 0;
      const p = act ? [0, K(q, [[0, 0], [0.35, -3.6], [0.45, -3.6], [0.85, 2.0], [1, 0]]), K(q, [[0, 0], [0.2, 2.6], [0.4, 0.5], [0.8, 0.9], [0.92, 1.0], [1, 0]])] : [0, 0, 0];
      return {
        ...stand([-0.9 * on, 0.5 * on, -0.35 - 0.8 * on], [3 * on, -1.5 * on, 0], { FL: { p, r: [act ? K(q, [[0, 0], [0.2, 34], [0.42, -6], [0.8, 26], [1, 0]]) : 0, 0, 0] } }), chest: { r: [3 * on, 0, 0] }, head: { r: [11 * on + 2 * osc(u, 6) * on, 0, 5 * on] }, jaw: { r: [3 * on, 0, 0] },
        ...eyes(0.45 * on + blinks(u, [[0.9, 0.94]])), ...ears(-12 * on), ...air(u, { g: 1.1, cycles: 3, up: 5 * on, tail: 9, tailCycles: 2 }),
      };
    },
  },

  // battle: sinks back on its haunches, coiled, the star up behind it
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return { ...stand([0, 2.6 * w, -0.35 - 2.2 * w], [4 * w, 0, 0]), chest: { r: [2 * w, 0, 0] }, head: { r: [-3 * w, 0, 0] }, jaw: { r: [6 * w, 0, 0] }, ...eyes(0.4 * w), ...ears(-20 * w), ...air(u, { g: 0.4, cycles: 1, back: -7 * w, up: 8 * w, tail: 3, lift: 18 * w }) };
    },
  },

  // battle: the pounce: off the hind legs, forepaws reaching, sabres down at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const pre = K(u, [[0, 1], [0.22, 0]]); const air1 = K(u, [[0.04, 0], [0.24, 1], [0.44, 0]]); const hit = K(u, [[0.1, 0], [0.38, 1], [0.62, 1], [1, 0]]);
      const fp = (d) => ({ p: [0, -4.6 * hit, 4.4 * air1 + d], r: [-26 * air1, 0, 0] });
      return {
        ...stand([0, 2.6 * pre - 3.4 * hit, -0.35 - 2.2 * pre + 2.2 * air1 - 1.0 * hit], [4 * pre - 10 * air1 + 6 * hit, 0, 0], { FL: fp(0), FR: fp(0.6 * air1) }), chest: { r: [2 * pre + 3 * hit, 0, 0] }, head: { r: [-3 * pre - 14 * air1 + 9 * hit, 0, 0] }, jaw: { r: [6 * pre + 34 * K(u, [[0.05, 0], [0.26, 1], [0.44, 0.25], [1, 0]]), 0, 0] },
        ...eyes(0.3), ...ears(-22), ...air(u, { g: 0.6, cycles: 1, back: 16 * hit - 7 * pre, up: 6, tail: 4, lift: 18 * pre + 6 }),
      };
    },
  },

  // battle: hit: the head is thrown back, it skids on all fours
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return { ...stand([0.5 * sh, 2.0 * k, -0.35 - 1.4 * k], [-4 * k, 3 * sh, 2 * sh]), body: { r: [0, 0, 2 * sh] }, chest: { r: [-4 * k, 0, 4 * sh] }, head: { r: [-14 * k, 7 * sh, 7 * sh + 6 * k] }, jaw: { r: [18 * k, 0, 0] }, ...eyes(u > 0.06 ? 1 : 0), ...ears(-26 * k), ...air(u, { g: 1.2, back: -12 * k, tail: 5, lift: -12 * k }) };
    },
  },

  // battle: a flinch, head tucked behind the mane
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return { ...stand([0, 1.5 * k, -0.35 - 1.1 * k], [1 * k, 0, 0]), chest: { r: [2 * k, 0, 0] }, head: { r: [11 * k, 0, 5 * k] }, jaw: { r: [1, 0, 0] }, ...eyes(0.8 * k), ...ears(-16 * k), ...air(u, { g: 0.7, cycles: 1, back: -7 * k, up: 5 * k, tail: 3 }) };
    },
  },

  // battle: knocked out: the forelegs give, then the rest; the head sinks between the paws and the mane goes flat
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.16) / 0.55); const d2 = smooth((u - 0.3) / 0.5); const sway = Math.sin(TAU * 1.5 * u) * (1 - d);
      const f = (n) => ({ p: [Math.sign(LEG[n].hip[0]) * 1.6 * d, n[0] === 'F' ? -2.6 * d : 1.0 * d2, 0], r: [0, 0, Math.sign(LEG[n].hip[0]) * 10 * d] });
      return {
        ...stand([0.6 * sway, 1.0 * jolt, -0.35 - 4.6 * d - 1.4 * d2], [-4 * jolt + 8 * d - 5 * d2, 2 * sway - 3 * d2, 0], Object.fromEntries(LEGS.map((n) => [n, f(n)]))), chest: { r: [-3 * jolt + 4 * d, 0, 3 * sway] }, head: { r: [-12 * jolt + 22 * d, 9 * d, 6 * sway - 5 * d] }, jaw: { r: [14 * jolt + 6 * d, 0, 0] },
        ...eyes(Math.max(jolt, d * 1.6)), ...ears(-10 * jolt + 12 * d), ...air(u, { g: 1 - d, back: -8 * jolt, tail: 5 * (1 - d), lift: -16 * d }),
      };
    },
  },

  // battle / evolution: rears up on its hind legs, forepaws in the air, roaring
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.24, 0.1); const k = K(u, [[0.14, 0], [0.36, 1], [0.76, 1], [0.98, 0]]); const tr = Math.sin(TAU * 6 * u) * k;
      const fp = (o) => ({ p: [0.4 * o * k, -1.6 * k, 9.0 * k + 0.8 * o * tr], r: [8 * k, 0, 0] });
      return {
        ...stand([0, 2.0 * k, -0.35 - 1.6 * g + 1.4 * k], [3 * g - 24 * k, 0, 0], { FL: fp(1), FR: fp(-1) }), chest: { r: [2 * g - 3 * k, 0, 0.8 * tr] }, head: { r: [8 * g + 4 * k, 0, 1.4 * tr] }, jaw: { r: [30 * k, 0, 0] }, ...eyes(0.4 * g), ...ears(-10 * k),
        ...air(u, { g: 1.2, cycles: 3, up: 14 * k, tail: 9, tailCycles: 2, lift: 10 * k }),
      };
    },
  },

  // sent out: lands flat on four paws with a flash and rises
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.2) / 0.5); const over = win(u, 0.55, 0.98, 0.16);
      return {
        ...stand([0, -0.4 * c, -0.35 - 4.2 * c + 0.4 * over], [2 * c - 2 * over, 0, 0]), chest: { r: [3 * c - 2 * over, 0, 0] }, head: { r: [6 * c - 8 * over, 0, 0] }, jaw: { r: [1 + 12 * over, 0, 0] }, ...eyes(u < 0.24 ? 1 : 0), ...ears(-14 * c),
        ...air(u, { g: 0.8, cycles: 1, back: 5 * c, up: 14 * c, tail: 5, lift: 14 * c }),
      };
    },
  },

  // recalled: a bow, one foreleg stretched out
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = win(u, 0, 1.2, 0.38);
      return { ...stand([0, 0.6 * k, -0.35 - 1.5 * k], [6 * k, 0, 0], { FL: { p: [0, -1.8 * k, 0] } }), chest: { r: [3 * k, 0, 0] }, head: { r: [8 * k, 0, 0] }, jaw: { r: [1, 0, 0] }, ...eyes(k), ...ears(-8 * k), ...air(u, { g: 0.5, cycles: 1, tail: 4, lift: 8 * k }) };
    },
  },
};

// when it goes off: [from, length, how hard] in each clip
const ZAPS = { idle: [[0.62, 0.07, 0.05]], idle_look: [[0.4, 0.1, 0.05]], idle_roar: [[0.28, 0.4, 0.13]], idle_paw: [[0.2, 0.14, 0.06], [0.52, 0.14, 0.06]], windup: [[0.35, 0.64, 0.08]], lunge: [[0.12, 0.6, 0.12]], hurt: [[0.02, 0.7, 0.08]], celebrate: [[0.24, 0.6, 0.14]], enter: [[0.02, 0.5, 0.12]] };

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => { const z = (ZAPS[n] ?? []).map((q) => zap(u, ...q)).find((q) => q.spark1); const pose = merge(c.pose(t, u), z); return z ? { ...pose, spark1: z.spark1, spark2: z.spark2 } : { ...pose, spark1: { s: HIDE }, spark2: { s: HIDE } }; } }])) });
