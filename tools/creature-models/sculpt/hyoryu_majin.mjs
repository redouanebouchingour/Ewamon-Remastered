// Hyoryu Majin: Hyoryu (sculpt/hyoryu.mjs, the same body and skeleton) with its ice turned to blood.
//
// From the sprite: every crystal crimson with pink tips, red cracks over a darker, bluer hide, small spines all along the
// coil and the tail, two big red plates on the breast, wings that glow red at the root over dark blue with pale edges and
// drip crimson icicles, a lilac mane, plum horns, burning eyes under a scowl, a jaw that hangs open with freezing breath
// pouring out of it, a ragged blade bloodied up from the tail, and dark splinters in the air.
import { add, mix, rng, spline, ss, unit } from '../src/sculpt.mjs';
import { bodyAt, bodyR, bodyW, headPlace, make, onBack, shard, torsoU, uAt, wingW } from './hyoryu.mjs';
import { fire } from './kelvyre.mjs';

const RAMPS = {
  skin: [[0, '#12123c'], [0.2, '#25315f'], [0.42, '#2c6884'], [0.62, '#4597ac'], [0.8, '#83cbdc'], [1, '#dbf3fa']],
  belly: [[0, '#181848'], [0.3, '#2c5f86'], [0.6, '#45a4ac'], [0.82, '#86dcd8'], [1, '#dcf8f4']],
  indigo: [[0, '#100c34'], [0.45, '#2c2860'], [0.75, '#4c3880'], [1, '#7a68ac']],
  ice: [[0, '#34061c'], [0.25, '#7c0f30'], [0.5, '#c81c38'], [0.75, '#e8405a'], [1, '#ffa6ba']],
  wing: [[0, '#1c1c58'], [0.3, '#2a4390'], [0.55, '#3c6cc0'], [0.8, '#a4bcec'], [1, '#f6f6ff']],
  sheen: [[0, '#8a0a26'], [0.6, '#f01c34'], [1, '#ff6a70']],
  fur: [[0, '#38286c'], [0.25, '#6450a6'], [0.5, '#8f7ecc'], [0.75, '#b8acea'], [1, '#e2dcff']],
  horn: [[0, '#22061c'], [0.35, '#5c1139'], [0.62, '#8c2c60'], [0.85, '#cc6c9c'], [1, '#f4bcd8']],
  claw: [[0, '#25204c'], [0.5, '#9cb4dc'], [1, '#ffffff']],
  ink: [[0, '#0a030f'], [1, '#2a0a28']],
  mouth: [[0, '#38061a'], [1, '#c02440']],
  eye: [[0, '#d80c08'], [0.5, '#ff4a14'], [1, '#ffd048']],
  flame: [[0, '#dcf6ff'], [0.25, '#8ed4fc'], [0.5, '#46a2f0'], [0.78, '#2468cc'], [1, '#183f94']],   // the frost it breathes
  breath: [[0, '#2464c4'], [0.45, '#3f9cec'], [0.8, '#8ed4fc'], [1, '#e8fbff']],
};

const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

export const build = () => make({
  ramps: RAMPS, scowl: 1, fang: 0.5,
  // cracks: short red streaks running with the body, more of them towards the back
  bodyPaint: (info, q) => {
    const i = Math.round(info.t * 92); const j = Math.round((info.a / (Math.PI * 2)) * 18);
    const run = hash(Math.floor((i + j * 3) / 5), j);
    return run > (q.m === 'indigo' ? 0.74 : 0.86) && info.top < 0.5 ? { m: 'ice', s: 0.34 + 0.34 * hash(i, j) + 0.2 * info.n[2], ao: 0.4 } : q;
  },
  platePaint: ({ u, k, i, x, s }) => {
    const chest = u < 0.42 && hash(k, 3) > 0.45;
    if (i === 2 && hash(k, 5) > 0.62) return { m: 'ice', s: 0.3 + 0.2 * hash(k, 1) };   // some plates' lower edges are raw
    if (i === 2) return { m: 'indigo', s: 0.6 };
    return chest && Math.abs(x - (hash(k, 9) * 1.4 - 0.7)) < 0.16 ? { m: 'ice', s: 0.62 } : { m: 'belly', s };
  },
  // red welling up from the root, dark blue beyond, a red heart towards the tip, white edges
  featherPaint: ({ t, k, i, cover }) => {
    const edge = k === 0 || k === 4; const mid = k === 2;
    if (t < (cover ? 0.26 : 0.18) || (mid && t < 0.62)) return { m: 'sheen', s: mix(0.78, 0.36, ss(0, 0.5, t)) };
    if (mid) return { m: 'wing', s: 0.8 };
    if (edge) return { m: 'wing', s: mix(0.62, 1, ss(0.3, 0.7, t)) };
    if (!cover && i % 3 === 0 && k === 1 && t > 0.55 && t < 0.88) return { m: 'sheen', s: 0.4 + 0.3 * t };
    return { m: 'wing', s: 0.16 + 0.5 * ss(0.45, 1, t) + (k === 3 ? -0.08 : 0.04) };
  },
  bladePaint: ({ t, k }) => (t < [0.3, 0.72, 0.5, 0.38][k] ? { m: 'ice', s: 0.3 + 0.5 * t + 0.08 * k } : { m: 'breath', s: k === 0 || k === 3 ? 1 : 0.62 + 0.36 * t }),
  driftRamp: 'indigo', drift: { L: 2.5, W: 0.85, n: 5, tone: -0.02 },
  wingExtra: (S, s, { R, jit, P, feathers }) => {
    // crimson icicles hanging off the feathers' lower edges
    feathers.slice(0, 7).forEach(([a, b, W], i) => {
      for (const [f, L] of [[0.97, 2.6], [0.8, 3.4], [0.6, 2.3]].slice(0, i < 5 ? 3 : 1)) {
        const u = mix(a[0], b[0], f); const v = mix(a[1], b[1], f) - W * (1 - f) * 1.5;
        shard(S, `icicle ${s}.${i}.${f}`, { at: P([u, v, -0.1]), dir: [jit(0.06), jit(0.06), -1], out: [0, -1, 0], L: L * (1 + jit(0.25)), W: 0.32, n: 4, girdle: 0.12, neck: 0.45, tone: 0.02, skin: () => wingW(s, u, v) }, R);
      }
    });
  },
  extra: (S, { R, jit }) => {
    const Q = rng(66);
    // spines all the way round the coil and down the tail
    for (let i = 0; i < 46; i++) {
      const u = mix(0.36, 0.975, i / 45); const deg = (i % 3 === 0 ? 0 : i % 3 === 1 ? 62 : -62) + (Q() - 0.5) * 34;
      if (u > 0.575 && u < 0.8 && Math.abs(deg) < 40) continue;                          // the crown of the coil has its own
      const q = onBack(u, deg); const k = bodyR(u) / 2.6;
      shard(S, `spine ${i}`, { at: q.p, dir: add(q.n, [q.tan[0] * 0.75, q.tan[1] * 0.75, q.tan[2] * 0.75]), out: q.tan, L: (2.5 + Q() * 1.9) * (0.5 + 0.5 * k), W: 0.72 * (0.5 + 0.5 * k), n: 4, skin: () => bodyW(u) }, R);
    }
    // the breast's red plates, lying over the belly from either flank
    for (const m of [1, -1]) for (const [z, L, W] of [[23.2, 5.6, 1.7], [20.0, 5.0, 1.5]]) {
      const u = uAt((p) => p[2] < z); const q = onBack(u, 146 * -m, 0.5);
      shard(S, `breast ${m}.${z}`, { at: q.p, dir: unit([-m * 0.22, -0.16, -1]), out: q.n, L, W, flat: 0.42, tone: 0.05, skin: (p) => bodyW(torsoU(p)) }, R);
    }
    // the ragged edge of the blade and what drips from it
    const e = bodyAt(1); const rag = [[-0.3, 0.1, 0.4], [-2.0, 0, 2.8], [-3.3, -0.2, 5.2], [-3.6, -0.3, 8.0], [-2.7, -0.5, 11.2]];
    for (let i = 0; i < 7; i++) {
      const p = spline(rag, i / 6.5);
      shard(S, `rag ${i}`, { at: add(e, p), dir: [-0.65 + jit(0.2), jit(0.1), -1 + 0.1 * i], out: [0, -1, 0], L: 2.5 - i * 0.15 + jit(0.4), W: 0.52, n: 4, m: i < 4 ? 'ice' : 'breath', skin: () => [['tail8', 1]] }, R);
    }
    // the breath: frost pouring out of the open mouth like cold fire
    fire(S, 'breath', { at: headPlace.p([0, -4.2, -1.55]), up: headPlace.n([0.06, -1, -0.62]), H: 8.4, W: 1.2, n: 6, spread: 0.34, joint: 'jaw', R, glow: 0.5 });
    fire(S, 'breath low', { at: headPlace.p([0.1, -5.6, -2.0]), up: headPlace.n([-0.05, -0.55, -1]), H: 5.4, W: 0.85, n: 4, spread: 0.3, joint: 'jaw', R, glow: 0.4 });
  },
});
