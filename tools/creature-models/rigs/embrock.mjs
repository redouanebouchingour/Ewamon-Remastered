// Embrock's rig: the smug little lava lizard. The model is a sculpt (sculpt/embrock.mjs) with its own weights; the pivots come from it.
// Four feet planted by IK (`fourPaws`), the trunk moving over them in two halves, a neck that carries a big head, six links of tail with a molten
// hook that swings after them, and a wisp of fire on each nostril that flares when it is excited. The face swaps parts: eyes, shut and happy
// lines; the jaw opens. It keeps the old rig's fidget, the snap at a passing ember, and gains a sneeze of sparks.
import { EYES, J, LEG, PIVOT, TAIL_JOINTS } from '../sculpt/embrock.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, wave, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { fourPaws } from './lib/kit.mjs';
import { euler } from './lib/limbs.mjs';

const SIDES = ['L', 'R']; const PAWS = Object.keys(LEG);
const tails = Array.from({ length: TAIL_JOINTS }, (_, i) => `tail${i + 1}`);
const eyeRot = (s) => euler([0, 1, 2].map((i) => EYES[s].axes.map((a) => a[i])));
const joints = [
  { name: 'root', at: [0, 0, 0] },
  ...PAWS.flatMap((n) => [{ name: `leg${n}`, parent: 'root', at: LEG[n].hip }, { name: `shin${n}`, parent: `leg${n}`, at: LEG[n].knee }, { name: `foot${n}`, parent: `shin${n}`, at: LEG[n].ankle }]),
  { name: 'body', parent: 'root', at: PIVOT }, { name: 'chest', parent: 'body', at: J.chest }, { name: 'neck', parent: 'chest', at: J.neck }, { name: 'head', parent: 'neck', at: J.head }, { name: 'jaw', parent: 'head', at: J.jaw },
  ...SIDES.flatMap((s) => [
    { name: `eye${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s) }, { name: `shut${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s), scale: HIDE }, { name: `happy${s}`, parent: 'head', at: J.eye[s], rot: eyeRot(s), scale: HIDE },
    { name: `flame${s}`, parent: 'head', at: J.flame[s] },
  ]),
  ...tails.map((n, i) => ({ name: n, parent: i === 0 ? 'body' : tails[i - 1], at: J.tail[i] })), { name: 'tip', parent: tails[TAIL_JOINTS - 1], at: J.tip }, { name: 'ember', parent: 'tip', at: J.ember },
];

const stand = fourPaws(LEG, PIVOT);
/** A foot that tips is raised by as much as its toes or heel swing down. */
function stance(p = [0, 0, 0], r = [0, 0, 0], feet = {}) {
  const clear = (n, f) => { const a = ((f.r?.[0] ?? 0) * Math.PI) / 180; const q = f.p ?? [0, 0, 0]; const drop = (a > 0 ? 5.4 : -2.8) * Math.sin(a) - LEG[n].ankle[2] * (1 - Math.cos(a)); return { ...f, p: [q[0], q[1], Math.max(q[2], drop)] }; };
  return stand(p, r, Object.fromEntries(Object.entries(feet).map(([n, f]) => [n, clear(n, f)])));
}

/** The face: eyes open (`blink` 0..1 squashes them), 'shut', 'happy' or 'pain'; `o` opens the jaw (degrees). */
function face(kind = 'open', blink = 0, o = 0) {
  const ow = kind === 'pain'; const line = kind === 'happy' ? 'happy' : kind === 'shut' || ow || blink > 0.7 ? 'shut' : null; const e = line ? HIDE : [1, 1, 1 - 0.75 * blink]; const l = (m) => ({ s: line === 'shut' ? 1 : HIDE, r: [0, ow ? m * 18 : 0, 0] });
  return { eyeL: { s: e }, eyeR: { s: e }, shutL: l(1), shutR: l(-1), happyL: { s: line === 'happy' ? 1 : HIDE }, happyR: { s: line === 'happy' ? 1 : HIDE }, jaw: { r: [o, 0, 0] } };
}
/** The wisps on its nose: `k` how high they burn, `back` lays them over in the wind. */
const fires = (u, k = 1, back = 0, f = 3) => ({
  flameL: { r: [-back + 5 * osc(u, f, 0.1), 7 * osc(u, f, 0.35), 0], s: [0.8 + 0.2 * k, 0.8 + 0.2 * k, Math.max(0.02, k * (1 + 0.12 * osc(u, f, 0.2)))] },
  flameR: { r: [-back + 5 * osc(u, f, 0.6), 7 * osc(u, f, 0.8), 0], s: [0.8 + 0.2 * k, 0.8 + 0.2 * k, Math.max(0.02, k * (1 + 0.12 * osc(u, f, 0.7)))] },
});
/** The tail: `amp` its swing, `lift` raises its root, `curl` winds its end up. */
const tail = (u, { amp = 4, cycles = 1, lift = 0, side = 0, curl = 0 } = {}) => merge(
  wave(tails, u, { cycles, amp: [0, 0, amp], lag: 0.1, grow: 0.12 }), { tail1: { r: [lift, 0, side] }, tail2: { r: [lift * 0.6, 0, side * 0.6] }, tail5: { r: [0, curl, 0] }, tail6: { r: [0, curl, 0] } },
  { tip: { r: [0, 5 * osc(u, cycles * 2, 0.2) + curl, 0] }, ember: { p: [0, 0, 0.9 * osc(u, cycles * 2, 0.4)], s: 1 + 0.25 * osc(u, cycles * 2, 0.1) } },
);

const clips = {
  // chin up, very pleased with itself; the chest swells, the tail draws slow circles
  idle: {
    seconds: 4,
    pose: (t, u) => {
      const br = osc(u, 2); const look = K(u, [[0, 0], [0.16, 0], [0.26, 14], [0.47, 14], [0.59, -13], [0.8, -13], [0.93, 0]]);
      return {
        ...stance([0.3 * osc(u, 1), 0, -0.2 - 0.18 * osc(u, 2, 0.25)], [0.4 * br, 0.8 * osc(u, 1), 0]), body: { s: [1 + 0.012 * br, 1, 1 + 0.014 * br] }, chest: { r: [-0.8 * osc(u, 2, 0.1), 0, look * 0.08], s: [1 + 0.012 * br, 1, 1 + 0.014 * br] }, neck: { r: [1.0 * osc(u, 2, 0.3), 0, look * 0.4] }, head: { r: [1.2 * osc(u, 2, 0.4), look * 0.2, look * 0.6] },
        ...face('open', blinks(u, [[0.3, 0.34], [0.84, 0.87], [0.9, 0.93]]), 0.6 + 0.6 * osc(u, 2, 0.5)), ...fires(u, 1, 0, 6), ...tail(u, { amp: 3.4 }),
      };
    },
  },

  // a rolling lizard trot, the spine bending from side to side
  walk: {
    seconds: 0.62,
    pose: (t, u) => {
      const foot = (n) => {
        const ph = n === 'FL' || n === 'BR' ? 0 : 0.5; const v = (((u + ph) % 1) + 1) % 1; const down = 0.56; const A = 2.9; const x = (n[1] === 'L' ? -1 : 1) * 0.7;
        if (v < down) { const q = v / down; return { p: [x, A * (2 * q - 1), 0.4 * smooth((q - 0.76) / 0.24)], r: [-7 * smooth(1 - q / 0.16) + 14 * smooth((q - 0.72) / 0.28), 0, 0] }; }
        const q = (v - down) / (1 - down); return { p: [x, A * (1 - 2 * smooth(q)), 0.4 * (1 - q) + 1.9 * Math.sin(Math.PI * q)], r: [K(q, [[0, 14], [0.35, 20], [0.8, -6], [1, -7]]), 0, 0] };
      };
      const s = osc(u, 1, 0.22); const c = osc(u, 1, 0);
      return {
        ...stance([0.4 * c, 0, -0.25 + 0.3 * osc(u, 2, -0.05)], [0, 1.8 * c, 3 * s], Object.fromEntries(PAWS.map((n) => [n, foot(n)]))), chest: { r: [0, 0, -5 * s] }, neck: { r: [1.4 * osc(u, 2, 0.1), 0, 1 * s] }, head: { r: [-1 + 1.2 * osc(u, 2, 0.2), -1.2 * c, 3 * s] },
        ...face('open', 0, 1), ...fires(u, 0.95, -24, 2), ...tail(u, { amp: 6, cycles: 1, lift: 3 }),
      };
    },
  },

  // fidget: it cocks its head at something, one lid low
  idle_look: {
    seconds: 2.6,
    pose: (t, u) => {
      const on = K(u, [[0, 0], [0.16, 1], [0.76, 1], [0.94, 0]]);
      return { ...stance([0.5 * on, -0.2 * on, -0.2 - 0.2 * on + 0.1 * osc(u, 2)], [0, 0, 2 * on]), chest: { r: [0, 0, 4 * on] }, neck: { r: [1 * on, 2 * on, 9 * on] }, head: { r: [1 * on, 12 * on, 15 * on] }, ...face('open', blinks(u, [[0.4, 0.44], [0.47, 0.51], [0.88, 0.92]])), ...fires(u, 1, 0, 4), ...tail(u, { amp: 5, cycles: 2 }) };
    },
  },

  // fidget: two snaps at a passing ember, then a puff of the chest that sets the molten tip swinging
  idle_snap: {
    seconds: 2.6,
    pose: (t, u) => {
      const at = (c) => K(u, [[c - 0.09, 0], [c, 1], [c + 0.05, 0]]); const reach = (c) => win(u, c - 0.12, c + 0.14, 0.09); const s = at(0.2) + at(0.44); const r1 = reach(0.2); const r2 = reach(0.44); const puff = win(u, 0.64, 0.93, 0.08);
      return {
        ...stance([0.4 * r1 - 0.4 * r2, -0.6 * (r1 + r2), -0.2 - 0.2 * (r1 + r2) + 0.3 * puff], [-2 * (r1 + r2) - 2 * puff, 0, 0]), chest: { r: [-2 * puff, 0, 0], s: [1 + 0.04 * puff, 1, 1 + 0.04 * puff] }, neck: { r: [-5 * (r1 + r2) - 2 * puff, 0, 7 * r1 - 8 * r2] }, head: { r: [-7 * (r1 + r2) - 4 * puff, 0, 7 * r1 - 8 * r2] },
        ...face(puff > 0.5 ? 'happy' : 'open', 0.2 * s, 30 * s), ...fires(u, 1 + 0.35 * puff, 0, 5), ...tail(u, { amp: 3.4 + 4 * puff, cycles: 3, lift: 5 * puff }),
      };
    },
  },

  // fidget: its own fire tickles. It draws in its breath, holds it, and sneezes sparks
  idle_sneeze: {
    seconds: 2.4,
    pose: (t, u) => {
      const inn = K(u, [[0.05, 0], [0.4, 1], [0.48, 1], [0.54, 0]]); const out = K(u, [[0.49, 0], [0.55, 1], [0.62, 1], [0.76, 0]]); const daze = win(u, 0.64, 0.9, 0.06); const tr = Math.sin(TAU * 14 * u) * inn;
      return {
        ...stance([0, 0.5 * inn - 0.9 * out, -0.2 + 0.2 * inn - 0.7 * out], [-3 * inn + 3 * out, 0, 0]), chest: { r: [-3 * inn + 3 * out, 0, 0], s: [1 + 0.04 * inn, 1, 1 + 0.05 * inn] }, neck: { r: [-7 * inn + 7 * out, 0, 0] }, head: { r: [-10 * inn + 8 * out + 0.7 * tr, 0, 6 * osc(u, 5) * daze] },
        ...face(inn > 0.45 || out > 0.3 ? 'shut' : 'open', daze > 0.5 ? 0.35 : 0, 12 * inn + 18 * out), ...fires(u, 1 - 0.7 * inn + 1.5 * out, -50 * out, 7), ...tail(u, { amp: 3 + 4 * out, cycles: 2, lift: 5 * inn }),
      };
    },
  },

  // battle: it gathers itself on its haunches, the fires flat along its nose
  windup: {
    seconds: 0.25,
    pose: (t, u) => {
      const w = smooth(u / 0.85);
      return { ...stance([0, 1.6 * w, -0.2 - 1.6 * w], [-3 * w, 0, 0]), chest: { r: [3 * w, 0, 0] }, neck: { r: [8 * w, 0, 0] }, head: { r: [-3 * w, 0, 0] }, ...face('open', 0.35 * w, 4 * w), ...fires(u, 1 + 0.3 * w, -20 * w, 2), ...tail(u, { amp: 2, lift: 14 * w, curl: 8 * w }) };
    },
  },

  // battle: a pounce, jaws first, with a gust of fire; it lands at u = 0.4
  lunge: {
    seconds: 0.3,
    pose: (t, u) => {
      const hit = K(u, [[0.05, 0], [0.38, 1], [0.6, 1], [1, 0]]); const pre = K(u, [[0, 1], [0.28, 0]]); const step = K(u, [[0.02, 0], [0.34, 1], [0.66, 1], [1, 0]]); const air = win(u, 0.02, 0.36, 0.14) + win(u, 0.68, 0.98, 0.14);
      const f = { p: [0, -3.4 * step, 1.9 * air], r: [-10 * air, 0, 0] }; const b = { p: [0, -1.6 * step, 0.5 * air], r: [8 * air, 0, 0] };
      return { ...stance([0, 1.6 * pre - 3.2 * hit, -0.2 - 1.6 * pre + 0.2 * hit], [-3 * pre - 2 * hit, 0, 0], { FL: f, FR: f, BL: b, BR: b }), chest: { r: [3 * pre + 1 * hit, 0, 0] }, neck: { r: [8 * pre + 5 * hit, 0, 0] }, head: { r: [-3 * pre - 7 * hit, 0, 0] }, ...face('open', 0.25, 4 * pre + 30 * hit), ...fires(u, 1.3 + 0.7 * hit, -20 - 45 * hit, 2), ...tail(u, { amp: 2, lift: 14 * pre + 7 * hit, curl: 8 * pre }) };
    },
  },

  // battle: hit. A yelp, everything thrown back, the fires all but blown out
  hurt: {
    seconds: 0.26,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.4]]); const sh = shake(u, 5);
      return { ...stance([0.5 * sh, 1.4 * k, -0.2 - 0.7 * k], [-3 * k, 2 * sh, 2 * sh]), chest: { r: [-3 * k, 0, 3 * sh] }, neck: { r: [-5 * k, 0, 5 * sh] }, head: { r: [-5 * k, 6 * sh, 6 * sh + 4 * k] }, ...face(u > 0.06 ? 'pain' : 'open', 0, 20 * k), ...fires(u, 1 - 0.6 * k, 40 * k, 2), ...tail(u, { amp: 5, cycles: 2, lift: 9 * k }) };
    },
  },

  // battle: a smaller blow; it ducks behind its own brow
  recoil: {
    seconds: 0.25,
    pose: (t, u) => {
      const k = K(u, [[0, 0], [0.35, 1], [0.6, 1], [1, 0]]);
      return { ...stance([0, 0.9 * k, -0.2 - 1.1 * k], [1 * k, 0, 0]), chest: { r: [2 * k, 0, 0] }, neck: { r: [6 * k, 0, 0] }, head: { r: [4 * k, 0, 4 * k] }, ...face(k > 0.4 ? 'pain' : 'open', 0, 2 * k), ...fires(u, 1 - 0.3 * k, 15 * k, 2), ...tail(u, { amp: 3, lift: 6 * k }) };
    },
  },

  // battle: knocked out. The legs slide out, the chin comes down on the ground, the fires go out in two puffs
  faint: {
    seconds: 0.9,
    pose: (t, u) => {
      const jolt = win(u, 0, 0.24, 0.06); const d = smooth((u - 0.18) / 0.5); const sway = Math.sin(TAU * 1.5 * u) * (1 - d); const bump = win(u, 0.62, 0.8, 0.06);
      const spread = (n) => ({ p: [(n[1] === 'L' ? 2.4 : -2.4) * d, (n[0] === 'F' ? -2.2 : 1.0) * d, 0], r: [0, 0, (n[1] === 'L' ? 16 : -16) * d] });
      return { ...stance([0.7 * sway, 0.9 * jolt, -0.2 - 5.1 * d + 0.3 * bump], [-3 * jolt + 1 * d, 3 * sway, 0], Object.fromEntries(PAWS.map((n) => [n, spread(n)]))), chest: { r: [-3 * jolt + 3 * d, 0, 0] }, neck: { r: [-5 * jolt + 11 * d - 2 * bump, 0, 2 * sway] }, head: { r: [-5 * jolt - 3 * d, 7 * d, 5 * sway + 6 * d] }, ...face(u > 0.05 ? (d > 0.5 ? 'shut' : 'pain') : 'open', 0, 16 * jolt + 3 * d), ...fires(u, 1 - smooth((u - 0.3) / 0.4), 20 * jolt, 3), ...merge(tail(u, { amp: 3 * (1 - d), lift: 21 * d }), { tail3: { r: [-9 * d, 0, -8 * d] }, tail4: { r: [-9 * d, 8 * d, 0] } }) };
    },
  },

  // battle / evolution: it bounces on its front feet, tail high, both fires roaring
  celebrate: {
    seconds: 0.6,
    pose: (t, u) => {
      const g = win(u, 0, 0.22, 0.1) + win(u, 0.84, 1, 0.08); const h = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.14) / 0.7)))); const k = K(u, [[0.1, 0], [0.3, 1], [0.84, 1], [1, 0]]);
      const f = (n) => (n[0] === 'F' ? { p: [n[1] === 'L' ? 0.5 * h : -0.5 * h, -1.4 * h, 7.4 * h], r: [26 * h, 0, 0] } : { p: [0, 0, 0] });
      return { ...stance([0, 0.6 * h, -0.2 - 0.9 * g + 1.9 * h], [2 * g - 19 * h, 0, 0], Object.fromEntries(PAWS.map((n) => [n, f(n)]))), chest: { r: [-3 * k, 0, 0] }, neck: { r: [6 * k, 0, 4 * osc(u, 2) * k] }, head: { r: [7 * k, 6 * osc(u, 2) * k, 0] }, ...face(k > 0.3 ? 'happy' : 'open', 0, 24 * k), ...fires(u, 1 + 0.8 * k, 0, 4), ...tail(u, { amp: 7, cycles: 2, lift: 14 * h }) };
    },
  },

  // sent out: it lands flat on four feet and heaves its chin back up
  enter: {
    seconds: 0.45,
    pose: (t, u) => {
      const c = 1 - smooth((u - 0.22) / 0.4); const over = win(u, 0.5, 0.98, 0.16);
      return { ...stance([0, 0, -0.2 - 3.0 * c + 0.4 * over], [-2 * over, 0, 0]), chest: { r: [1 * c - 2 * over, 0, 0] }, neck: { r: [4 * c - 4 * over, 0, 0] }, head: { r: [2 * c - 4 * over, 0, 0] }, ...face(u < 0.25 ? 'shut' : 'open', 0, 16 * over), ...fires(u, smooth((u - 0.2) / 0.3) * (1 + 0.6 * over), 0, 3), ...tail(u, { amp: 4, cycles: 2, lift: 9 * c }) };
    },
  },

  // recalled: curls its tail round and shuts its eyes, smiling
  exit: {
    seconds: 0.35,
    pose: (t, u) => {
      const k = smooth(u / 0.6);
      return { ...stance([0, 0.3 * k, -0.2 - 0.9 * k]), chest: { r: [2 * k, 0, 0] }, neck: { r: [4 * k, 0, 4 * k] }, head: { r: [2 * k, 5 * k, 5 * k] }, ...face(k > 0.4 ? 'happy' : 'open'), ...fires(u, 1 - 0.4 * k, 0, 2), ...tail(u, { amp: 2, lift: 5 * k, side: -10 * k }) };
    },
  },
};

export default rigDef({ joints, clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { ...c, pose: (t, u) => merge(c.pose(t, u)) }])) });
