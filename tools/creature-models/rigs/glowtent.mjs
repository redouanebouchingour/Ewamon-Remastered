// Glowtent's rig: a young jellyfish. The model is a sculpt (sculpt/glowtent.mjs) with its own skin weights; this file has the skeleton (its
// pivots) and the clips. It swims the way a jelly does: the rim of the bell draws in and it rises, the rim opens and it sinks back, and ten arms of three
// links each stream after it, a beat behind and a step apart round the ring. The face swaps parts: eyes, shut and happy lines, a small mouth it opens only to
// cheer or yelp. Its fidgets are the old ones: a jet of a pulse, and a slow glow. `jelly` writes every clip; Toxiveil swims with the same ones.
import { EYES, J, LINKS, TEN } from '../sculpt/glowtent.mjs';
import { HIDE, K, TAU, merge, osc, rigDef, shake, smooth, win } from './lib/anim.mjs';
import { blinks } from './lib/face.mjs';
import { euler, mm, tr, turn, unit } from './lib/limbs.mjs';

const SIDES = ['L', 'R'];
export const eyeRot = (axes) => euler([0, 1, 2].map((i) => axes.map((a) => a[i])));
/** The eyes: 'open' (`blink` 0..1 squashes them, `wide` their size), or the drawn 'shut' / 'happy' line; what is not in use is shrunk away. */
export const eyes = (kind = 'open', blink = 0, wide = 1) => { const l = kind !== 'open' ? kind : blink > 0.7 ? 'shut' : null; return Object.assign({}, ...SIDES.map((s) => ({ [`eye${s}`]: { s: l ? HIDE : [wide, wide, wide * (1 - 0.72 * blink)] }, [`shut${s}`]: { s: l === 'shut' ? 1 : HIDE }, [`happy${s}`]: { s: l === 'happy' ? 1 : HIDE } }))); };
export const eyeJoints = (E, parent = 'head') => SIDES.flatMap((s) => [{ name: `eye${s}`, parent, at: E[s].at, rot: eyeRot(E[s].axes) }, { name: `shut${s}`, parent, at: E[s].at, scale: HIDE }, { name: `happy${s}`, parent, at: E[s].at, scale: HIDE }]);
export const mouth = (o = 0) => ({ mouth: { s: o > 0.12 ? [0.6 + 0.4 * o, 1, 0.35 + 0.65 * o] : HIDE } });

/** Every clip of a jelly over its joints root > body > rim, core, ten<i>_1…, drops1, drops2. `slow` stretches the calm loops, `menace` narrows its eyes to strike. */
export function jelly({ TEN: T, slow = 1, bob = 1.8, menace = 0.3, reach = 1 }) {
  const DN = [0, 0, -1];
  /**
   * The arms. `out` [three links] degrees away from the middle, `back` degrees streaming to +Y (minus: thrown ahead), `side` to +X, `amp` the ripple that
   * runs round the ring and down each arm, `cycles` how often. `part` 0..1 combs the arms aside from the middle of the front; `tilt` [rx, ry] undoes the lean of the body.
   */
  function arms(u, { out = [0, 0, 0], back = 0, side = 0, amp = 6, cycles = 1, curl = 0, part = 0, tilt = [0, 0] } = {}) {
    const res = {};
    T.forEach(({ a: a0 }, i) => {
      const off = Math.atan2(Math.sin(a0 + Math.PI / 2), Math.cos(a0 + Math.PI / 2)); const a = a0 + part * ((off < 0 ? -0.55 : 0.55) - off * 0.175);
      const o = [Math.cos(a), Math.sin(a)]; const g = [-o[1], o[0]]; const seed = i * 0.37; let M0 = null; let sum = [tilt[1], -tilt[0]];
      for (let k = 0; k < LINKS; k++) {
        const w = 0.7 + 0.45 * k; const q = out[k] + curl * k + amp * w * osc(u, cycles, seed * 0.6 - 0.14 * k); const h = amp * 0.8 * w * osc(u, cycles, seed + 0.25 - 0.14 * k); const bk = back * (0.75 + 0.35 * k);
        sum = [sum[0] + o[0] * q + g[0] * h + side * 0.7, sum[1] + o[1] * q + g[1] * h + bk * 0.7];
        // the whole bend so far as one turn from hanging straight, then what this link adds to the one above it
        const n = Math.hypot(...sum) || 1e-6; const ang = (Math.min(n, 150) * Math.PI) / 180; const M = turn(DN, unit([(sum[0] / n) * Math.sin(ang), (sum[1] / n) * Math.sin(ang), -Math.cos(ang)]));
        res[`ten${i}_${k + 1}`] = { r: euler(M0 ? mm(tr(M0), M) : M) }; M0 = M;
      }
    });
    return res;
  }
  /** The bell drawn in (q > 0) or spread (q < 0). */
  const bell = (q) => ({ body: { s: [1 - 0.035 * q, 1 - 0.035 * q, 1 + 0.05 * q] }, rim: { s: [1 - 0.085 * q, 1 - 0.085 * q, 1 + 0.03 * q] } });
  const drops = (u, n = 1, a = 1) => ({ drops1: { p: [0.5 * a * osc(u, n, 0.3), 0, 1.1 * a * osc(u, n)], r: [0, 0, 5 * a * osc(u, n, 0.2)] }, drops2: { p: [0.5 * a * osc(u, n, 0.8), 0, 1.1 * a * osc(u, n, 0.55)], r: [0, 0, 5 * a * osc(u, n, 0.7)] } });
  /** One swimming stroke at phase v: how far the bell is drawn in, how high it has come, how the arms trail. */
  const stroke = (v0) => { const v = v0 - Math.floor(v0); return { q: K(v, [[0, -0.35], [0.24, 1], [0.55, -0.5], [1, -0.35]]), z: K(v, [[0, 0], [0.12, -0.12], [0.45, 1], [1, 0]]), o: K(v, [[0, 9], [0.12, 12], [0.4, -7], [0.7, -2], [1, 9]]) }; };
  const base = (p, r = [0, 0, 0]) => ({ body: { p, r } });
  return {
    // hanging in the water: two slow strokes, each lifting it a little, the arms after it; a look to either side
    idle: {
      seconds: 4 * slow,
      pose: (t, u) => {
        const s = stroke(u * 2 + 0.06); const look = K(u, [[0, 0], [0.14, 0], [0.26, 13], [0.46, 13], [0.58, -11], [0.8, -11], [0.94, 0]]);
        return merge(base([0.5 * osc(u, 1), 0, bob * s.z], [1.5 * osc(u, 2, 0.3), 2 * osc(u, 1, 0.1), look]), bell(s.q), { core: { s: 1.03 + 0.03 * osc(u, 2) } }, eyes('open', blinks(u, [[0.2, 0.235], [0.52, 0.555], [0.88, 0.915]])), mouth(), arms(u, { out: [s.o * 0.5, s.o * 0.7, s.o * 0.7], amp: 5, cycles: 1 }), drops(u));
      },
    },
    // swimming: leaning into it, a stroke a step, the arms streaming behind
    walk: {
      seconds: 0.9 * slow,
      pose: (t, u) => { const s = stroke(u + 0.1); return merge(base([0, 0, 0.6 + 1.5 * s.z], [11 + 3 * osc(u, 1, 0.3), 2.5 * osc(u, 1), 0]), bell(1.2 * s.q), eyes(), mouth(), arms(u, { out: [s.o * 0.4, s.o * 0.7, s.o * 0.8], back: 13, amp: 6, cycles: 1 }), drops(u, 1, 0.6)); },
    },
    // fidget: a jet: it squeezes hard, shoots up, and drifts down with its arms spread
    idle_pulse: {
      seconds: 2.2,
      pose: (t, u) => {
        const sq = K(u, [[0, 0], [0.16, -1.2], [0.3, 1.7], [0.52, -0.9], [0.8, -0.4], [1, 0]]); const up = K(u, [[0.16, 0], [0.42, 1], [0.6, 0.85], [1, 0]]); const o = K(u, [[0, 4], [0.16, 26], [0.36, -10], [0.6, 24], [0.86, 8], [1, 4]]);
        return merge(base([0, 0, 5.2 * up - 0.8 * win(u, 0.05, 0.28, 0.1)], [0, 3 * osc(u, 1), 0]), bell(sq), eyes(u > 0.2 && u < 0.42 ? 'shut' : 'open', blinks(u, [[0.42, 0.47]])), mouth(), arms(u, { out: [o * 0.7, o * 0.5, o * 0.4], amp: 3, cycles: 2 }), drops(u, 1, 1.5));
      },
    },
    // fidget: it drifts closer, tips over and peers
    idle_look: {
      seconds: 2.6 * slow,
      pose: (t, u) => { const on = K(u, [[0, 0], [0.18, 1], [0.76, 1], [0.95, 0]]); const s = stroke(u * 2 + 0.06); return merge(base([1.4 * on, -1.6 * on, bob * 0.6 * s.z], [7 * on, 13 * on, 16 * on]), bell(0.7 * s.q), eyes('open', blinks(u, [[0.36, 0.4], [0.44, 0.48], [0.88, 0.92]]), 1 + 0.06 * on), mouth(), arms(u, { out: [s.o * 0.4 + 4 * on, s.o * 0.5, s.o * 0.5], side: -8 * on, amp: 5 }), drops(u)); },
    },
    // battle: it draws up and back, arms spread and curling, the bell wide
    windup: {
      seconds: 0.25,
      pose: (t, u) => { const w = smooth(u / 0.85); return merge(base([0, 1.6 * w, 2.6 * w], [-13 * w, 0, -6 * w]), bell(-1.2 * w), eyes('open', menace * w), mouth(), arms(u, { out: [24 * w, 10 * w, 14 * w], back: 14 * w, amp: 3 }), drops(u, 1, 0.3)); },
    },
    // battle: a squeeze and it shoots ahead, every arm whipping round to the front; it lands at u = 0.4
    lunge: {
      seconds: 0.3,
      pose: (t, u) => { const pre = K(u, [[0, 1], [0.2, 0]]); const hit = K(u, [[0.1, 0], [0.38, 1], [0.6, 1], [1, 0]]); return merge(base([0, 1.6 * pre - 3.4 * hit, 2.6 * pre + 2.8 * hit], [-13 * pre - 8 * hit, 0, 0]), bell(-1.2 * pre + 1.5 * hit), eyes('open', menace), mouth(hit * 0.8), arms(u, { out: [24 * pre - 5 * hit, 10 * pre, 14 * pre], back: 14 * pre - 40 * reach * hit, amp: 4 })); },
    },
    // battle: hit: squashed flat, eyes screwed shut, the arms flung out
    hurt: {
      seconds: 0.26,
      pose: (t, u) => { const k = K(u, [[0, 0], [0.18, 1], [0.6, 0.75], [1, 0.45]]); const sh = shake(u, 5); return merge(base([0.6 * sh, 1.2 * k, 0.4], [-11 * k, 5 * sh, 5 * sh]), bell(-1.5 * k), eyes(u > 0.06 ? 'shut' : 'open'), mouth(0.8 * k), arms(u, { out: [22 * k, 10 * k, 8 * k], back: -10 * k, amp: 9 * k, cycles: 2 }), drops(u, 2, 1.2)); },
    },
    // battle: a flinch, arms drawn in
    recoil: {
      seconds: 0.25,
      pose: (t, u) => { const k = K(u, [[0, 0], [0.38, 1], [0.6, 1], [1, 0]]); return merge(base([0, 0.9 * k, 0.6 * k], [-6 * k, 0, 6 * k]), bell(1.0 * k), eyes(k > 0.4 ? 'shut' : 'open'), mouth(), arms(u, { out: [-6 * k, -4 * k, 6 * k], back: -8 * k, amp: 3 })); },
    },
    // battle: out: a last shudder, then it sinks and spreads over its own arms like a wet cap
    faint: {
      seconds: 0.9,
      pose: (t, u) => { const j = win(u, 0, 0.22, 0.06); const d = smooth((u - 0.16) / 0.62); const a = smooth((u - 0.1) / 0.5); const w = Math.sin(TAU * 1.5 * u) * (1 - d); return merge(base([0.8 * w, 0, 1.0 * j - 15 * d], [-8 * j - 9 * d, 4 * w + 5 * d, 3 * w]), bell(-0.8 * j - 1.7 * d), { core: { s: 1.01 } }, eyes(u > 0.06 ? 'shut' : 'open'), mouth(0.7 * j), arms(u, { out: [16 * j + 50 * a, 20 * d, 14 * d], amp: 4 * (1 - d), cycles: 2, part: d, tilt: [-9 * d, 5 * d] }), { drops1: { p: [0, 0, -3 * d] }, drops2: { p: [0, 0, -2 * d] } }); },
    },
    // battle / evolution: a squeeze, a leap and a twirl, all arms out
    celebrate: {
      seconds: 0.6,
      pose: (t, u) => { const g = win(u, 0, 0.2, 0.09); const h = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.14) / 0.74)))); return merge(base([0, 0, 5.4 * h - 0.8 * g], [-7 * h, 6 * osc(u, 1) * h, 14 * osc(u, 1, 0.1) * h]), bell(1.3 * g - 1.4 * h), { core: { s: 1 + 0.1 * h } }, eyes(h > 0.3 ? 'happy' : 'open'), mouth(h), arms(u, { out: [-6 * g + 34 * h, 14 * h, 16 * h], amp: 6 * h, cycles: 2 }), drops(u, 1, 1.6)); },
    },
    // sent out: it comes down folded up and pops open
    enter: {
      seconds: 0.45,
      pose: (t, u) => { const c = 1 - smooth((u - 0.16) / 0.42); const over = win(u, 0.44, 0.98, 0.18); return merge(base([0, 0, 5 * c + 0.5 * over], [5 * c, 0, 22 * c]), bell(1.9 * c - 1.1 * over), eyes(u < 0.3 ? 'shut' : over > 0.5 ? 'happy' : 'open'), mouth(over * 0.7), arms(u, { out: [-7 * c + 18 * over, -4 * c + 8 * over, 12 * c], amp: 4, cycles: 2 })); },
    },
    // recalled: a little bob of a bow, arms tucked in, and up it goes
    exit: {
      seconds: 0.35,
      pose: (t, u) => { const k = win(u, 0, 1.2, 0.36); return merge(base([0, 0, 1.4 * k], [9 * k, 0, 0]), bell(1.1 * k), eyes(k > 0.4 ? 'happy' : 'open'), mouth(), arms(u, { out: [-5 * k, -4 * k, 5 * k], back: 6 * k, amp: 4 })); },
    },
    parts: { arms, bell, drops, base, stroke },
  };
}
/** Its skeleton. */
export const jellyJoints = (j, E) => [
  { name: 'root', at: [0, 0, 0] }, { name: 'body', parent: 'root', at: j.body }, { name: 'rim', parent: 'body', at: j.rim }, { name: 'core', parent: 'body', at: j.core }, ...eyeJoints(E, 'rim'),
  ...j.ten.flatMap((q, i) => q.map((at, k) => ({ name: `ten${i}_${k + 1}`, parent: k ? `ten${i}_${k}` : 'body', at }))), { name: 'drops1', parent: 'root', at: j.drops[0] }, { name: 'drops2', parent: 'root', at: j.drops[1] },
];

const { parts: { arms, bell, drops, base }, ...clips } = jelly({ TEN });
// fidget: the light in it swells in slow heartbeats, its eyes shut with pleasure
clips.idle_glow = {
  seconds: 2.6,
  pose: (t, u) => { const on = win(u, 0.06, 0.92, 0.1); const beat = Math.max(0, Math.sin(TAU * 3 * u)) ** 2 * on; return merge(base([0, 0, 1.2 * on + 0.5 * beat], [-3 * on, 5 * osc(u, 1) * on, 0]), bell(-0.7 * beat), { core: { s: 1 + 0.16 * beat } }, eyes(on > 0.6 ? 'happy' : 'open'), mouth(), arms(u, { out: [7 * beat, 5 * beat, 4 * beat], amp: 5, cycles: 1 }), drops(u, 1, 1 + on)); },
};

export default rigDef({ joints: [...jellyJoints(J, EYES), { name: 'mouth', parent: 'rim', at: J.mouth, scale: HIDE }], clips });
