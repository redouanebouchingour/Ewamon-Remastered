// Rimeidol's rig: a frost ghost drifting mask first, a horned hood, two clawed hands held a little out and forward,
// and everything else wide flat ribbons of frost trailing behind along +Y (scad ribbon(): a Catmull-Rom curve swept by
// thin flat ellipses). Streamer A over the top is the template's wisp chain; the pale band C and streamer B (curling
// down at its end), a mirrored pair each, copy it. The drape band D1 down the middle is the template's tail, and the
// other drape and fray pairs copy it, softer. Numbers are scad/rimeidol.scad's (the 2026-12-09 game-stance remodel).
import { K, merge, osc, rigDef, win } from './lib/anim.mjs';
import { eyeKit, mirrorEye } from './lib/face.mjs';
import { floaterClips } from './lib/floater.mjs';
import { capD, closest, ellD, fold, isAny, near, subFrame } from './lib/geo.mjs';

const SKULL = [0.93, 0.91, 0.87];
const HEADONLY = [SKULL, [0.78, 0.74, 0.77], [0.16, 0.11, 0.26], [0.72, 0.84, 1.00], [0.26, 0.26, 0.51]];
const FROST = [0.92, 0.96, 0.98];

// scad S() / SP(): a side-on sheet point [s, z] trailing back along +Y, at lateral x (fanning from x0 to x1)
const S = (s, z, x) => [x, -11 + (s + 8.4) * 0.85, z];
const SP = (sz, x0, x1) => sz.map(([s, z], i) => S(s, z, x0 + ((x1 - x0) * i) / (sz.length - 1)));
const mx = (P) => P.map(([x, y, z]) => [-x, y, z]);

const H = [0, -11, 21];
const HF = subFrame(H, [0, 0, 0]);

// ---- ribbon() maths, as in the scad
const SIDE = [1, 0, 0];
const FRONT = [0, -1, 0];
const TILT = [0.75, 0, 0.66];   // the side bands' faces turned out and up (polish 2026-12-10)
const sub = (a, b) => a.map((v, i) => v - b[i]);
const mul = (a, k) => a.map((v) => v * k);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => mul(v, 1 / Math.hypot(...v));
function cr(P, s) {
  const n = P.length;
  const i = Math.min(Math.floor(s), n - 2);
  const t = s - i;
  const [p0, p1, p2, p3] = [P[Math.max(i - 1, 0)], P[i], P[i + 1], P[Math.min(i + 2, n - 1)]];
  return [0, 1, 2].map((k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t
    + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t * t * t));
}
const lin = (V, s) => { const i = Math.min(Math.floor(s), V.length - 2); const t = s - i; return V[i] * (1 - t) + V[i + 1] * t; };
/** The swept ellipses of one ribbon, sampled finer than the scad's hull steps. */
function sweep(P, Wv, N, th) {
  const n = P.length;
  const out = [];
  for (let s = 0; s <= n - 1 + 1e-9; s += 1 / 12) {
    const T = unit(sub(cr(P, Math.min(s + 0.05, n - 1)), cr(P, Math.max(s - 0.05, 0))));
    const wd = unit(cross(N, T));
    const w = lin(Wv, s);
    out.push({ s, p: cr(P, s), T, wd, nn: cross(T, wd), w, t: Math.max(0.16, th * Math.min(1, w / 1.4)) });
  }
  return out;
}
/** Nearest point of a swept ribbon: { s, d } with d the normalised distance from the nearest ellipse. */
function ribbonHit(c, samples) {
  let best = { s: 0, d: Infinity };
  for (const e of samples) {
    const v = sub(c, e.p);
    const d = Math.hypot(dot(v, e.T) / 0.6, dot(v, e.wd) / e.w, dot(v, e.nn) / e.t);
    if (d < best.d) best = { s: e.s, d };
  }
  return best;
}

// the scad's rows: points, widths, thickness; `links` are the control points that start a joint. `pair` rows are
// built at +X (side L) and mirrored to -X (side R), as the scad's mirror_x() does.
const ROWS = [
  { name: 'wisp', parent: 'head', th: 2.6, links: [0, 1, 2, 3, 4, 5, 6],
    P: SP([[-4, 31.5], [-1.5, 35.8], [2.5, 37.4], [6.5, 36.3], [10.5, 37], [13.5, 38.6], [16.8, 36.6], [19.8, 34]], 0, 0),
    Wv: [1.8, 2.3, 2.5, 2.6, 2.4, 2.1, 1.7, 0.3] },
  { name: 'tail', parent: 'head', th: 2.0, links: [0, 2, 4],
    P: SP([[-3.5, 26], [1.5, 25], [6.5, 23.4], [10.5, 23.2], [14.5, 21.4], [17, 20.2]], 0, 0), Wv: [3, 3.4, 3.4, 3, 2.2, 0.3] },
  { name: 'band', pair: true, N: TILT, parent: 'head', th: 1.6, links: [0, 2],
    P: SP([[-2.5, 33], [2, 34.6], [6.5, 34], [10.5, 34.8], [14.5, 33.4]], 3, 8), Wv: [1.5, 1.9, 1.9, 1.6, 0.3] },
  { name: 'wispB', pair: true, N: TILT, parent: 'head', th: 1.3, links: [0, 2, 4, 5, 6, 7],
    P: SP([[-1.5, 28.8], [3, 29.4], [7, 29.7], [11, 30.1], [15, 29.5], [18.3, 27.2], [19.2, 23], [18.3, 18.6], [16.8, 16]], 5, 12.5),
    Wv: [2, 2.5, 2.6, 2.6, 2.4, 2.1, 1.8, 1.3, 0.3] },
  { name: 'veil', pair: true, N: TILT, parent: 'body', th: 1.8, links: [0, 2],
    P: SP([[-2.5, 20.5], [3, 19.6], [8, 18], [12.5, 17], [16.6, 17.6]], 6.5, 14), Wv: [3, 3.4, 3.2, 2.4, 0.3] },
  { name: 'fray', pair: true, N: TILT, parent: 'body', th: 1.8, links: [0, 2],
    P: SP([[0, 13.8], [5, 12.6], [10, 11.8], [14.6, 10.8], [17.6, 12.8]], 6.5, 13), Wv: [3, 3.2, 2.8, 1.9, 0.3] },
  { name: 'frayb', pair: true, N: TILT, parent: 'body', th: 1.8, links: [0, 2],
    P: SP([[-1.5, 8.6], [3, 7.4], [8, 6.6], [11.6, 5], [13.2, 2.6]], 4.6, 11), Wv: [2.8, 2.9, 2.5, 1.6, 0.3] },
  { name: 'veilb', pair: true, N: TILT, parent: 'body', th: 1.8, links: [0, 2],
    P: SP([[-1, 23.4], [4, 22.2], [9, 21], [12.6, 19.8], [14.6, 17.4]], 4, 10), Wv: [2.6, 3, 2.8, 1.9, 0.3] },
  { name: 'veilc', pair: true, N: TILT, parent: 'body', th: 1.8, links: [0, 2],
    P: SP([[0, 17], [5, 16], [10, 14.8], [13.4, 13.2], [15, 11.2]], 4.4, 11.5), Wv: [2.6, 3, 2.6, 1.6, 0.3] },
  { name: 'veild', pair: true, N: TILT, parent: 'body', th: 1.8, links: [0, 2],
    P: SP([[0.5, 11], [5, 9.8], [9.5, 8.8], [12.6, 7.6]], 3.2, 8.5), Wv: [2.4, 2.6, 2, 0.3] },
];
const STRANDS = ROWS.flatMap((r) => (r.pair
  ? [{ ...r, base: r.name, name: `${r.name}L` }, { ...r, base: r.name, name: `${r.name}R`, P: mx(r.P), N: r.N && [-r.N[0], r.N[1], r.N[2]] }]
  : [{ ...r, base: r.name }]))
  .map((r) => ({ ...r, samples: sweep(r.P, r.Wv, r.N ?? SIDE, r.th), names: r.links.map((_, k) => `${r.name}${k + 1}`) }));
const strand = Object.fromEntries(STRANDS.map((r) => [r.name, r]));
const byBase = (b) => STRANDS.filter((r) => r.base === b);
// the dangling hem tips (ribbons of the body) and the sleeve drapes (ribbons of the arms)
const RG = [[3.4, -4.4, 7], [3.9, -5.6, 4.2], [4.3, -6, 2.2]];
const TIPS = [
  sweep([[0, -5.2, 6.4], [0, -6.6, 3], [0, -7.2, 0.3]], [2.6, 2.2, 0.4], FRONT, 0.8),
  sweep(RG, [2, 1.7, 0.3], FRONT, 0.7), sweep(mx(RG), [2, 1.7, 0.3], FRONT, 0.7),
];
const SL = [[7.4, -8.6, 13.4], [8.6, -9.4, 10.6], [9.2, -9.8, 8.2]];
const DRAPE = { L: sweep(SL, [1.8, 1.6, 0.3], SIDE, 0.6), R: sweep(mx(SL), [1.8, 1.6, 0.3], SIDE, 0.6) };
const M0 = [S(20, 28.5, 3), S(21.5, 31, 5.5), S(18.5, 13.5, 7), S(14, 7.5, 6.5), S(20.5, 21.5, 8.5), S(12, 3.2, 5)];
const MOTES = [...M0, ...mx(M0)];
// the frost mass behind the hood (scad MASS, a hull of these): it rides the body under the bands
const MASS = [[[7.6, 5.2, 6.4], [0, -1, 21]], [[7.6, 6, 6.6], [0, 4, 17]], [[6.4, 5.4, 5.6], [0, 8.6, 12]],
  [[6.6, 5, 4.4], [0, 2.4, 8]]];

const linkOf = (r, s) => { let k = 0; r.links.forEach((l, i) => { if (s >= l) k = i; }); return r.names[k]; };
const strandHits = (c) => STRANDS.map((r) => { const h = ribbonHit(c, r.samples); return [linkOf(r, h.s), h.d]; });

// the skull's sockets: dark almonds turned 24 deg on the skull, closed by a skull-coloured lid
const eyeL = { side: 'L', at: [3.2, -5.2, 0], size: 2.3, yaw: 24, squash: 0.8, frame: HF };
const face = eyeKit({ eyes: [eyeL, mirrorEye(eyeL)], skin: SKULL, lid: [1.25, 1, 1.05] });

const ARM = { L: [[5.4, -8, 15], [11, -10.2, 12]], R: [[-5.4, -8, 15], [-11, -10.2, 12]] };
const joints = [
  { name: 'root', at: [0, 0, 0] },
  { name: 'body', parent: 'root', at: [0, -4, 9] },
  { name: 'head', parent: 'body', at: HF.world([0, 3, -4]) },
  { name: 'armL', parent: 'body', at: ARM.L[0] },
  { name: 'handL', parent: 'armL', at: ARM.L[1] },
  { name: 'armR', parent: 'body', at: ARM.R[0] },
  { name: 'handR', parent: 'armR', at: ARM.R[1] },
  ...STRANDS.flatMap((r) => r.names.map((name, k) => ({ name, parent: k === 0 ? r.parent : r.names[k - 1], at: r.P[r.links[k]] }))),
  ...face.joints,
];

function assign(c, rgb) {
  if (near(rgb, FROST, 0.03)) {
    // a speck rides the nearest strand link
    if (MOTES.some((p) => ellD(c, [1, 1, 1], p) < 1.3)) return closest(strandHits(c));
    return c[0] > 0 ? 'handL' : 'handR';   // the claws
  }
  if (isAny(rgb, HEADONLY, 0.025)) return 'head';
  const h = HF.local(c);
  const sd = c[0] > 0 ? 'L' : 'R';
  const hand = [c[0] > 0 ? 12.1 : -12.1, -10.9, 11.1];
  return closest([
    ['head', Math.min(ellD(h, [8.6, 7.4, 8], [0, 4.4, 2.8]), ellD(h, [8.1, 2.4, 8.3], [0, -2.8, 0.8]),
      capD(fold(h), [3.9, 2.2, 9.4], [5, 2, 15], 2.1, 0.25))],
    ['body', Math.min(
      ellD(c, [6, 5.4, 5.2], [0, -7.5, 15.5]), ellD(c, [6.6, 6, 4.4], [0, -4, 10.5]), ellD(c, [4.6, 4.8, 2.6], [0, -2, 5.8]),
      ...MASS.map(([r, at]) => ellD(c, r, at) * 1.05),
      ...TIPS.map((t) => ribbonHit(c, t).d))],
    [`arm${sd}`, Math.min(capD(c, ARM[sd][0], ARM[sd][1], 2.1, 2.5), ribbonHit(c, DRAPE[sd]).d)],
    [`hand${sd}`, ellD(c, [2.2, 1.9, 1.7], hand)],
    ...strandHits(c),
  ]);
}

// A at half the template's curl (seven links add up, or it stands up like an antenna), B and the band copying it;
// every other strand copies the tail (the drape band down the middle), softer the further from it. Both sides of a
// pair sway the same way, as streamers in one draught do.
const COPY = { veil: 0.9, veilb: 0.8, veilc: 0.75, veild: 0.65, fray: 0.8, frayb: 0.7 };
function follow(clips) {
  const A = strand.wisp.names;
  const T = strand.tail.names;
  const rOf = (p, n) => p[n]?.r ?? [0, 0, 0];
  for (const c of Object.values(clips)) {
    const pose = c.pose;
    c.pose = (t, u) => {
      const p = pose(t, u);
      const out = { ...p };
      A.forEach((n) => { out[n] = { r: mul(rOf(p, n), 0.5) }; });
      for (const r of byBase('wispB')) r.names.forEach((n, i) => { out[n] = { r: mul(rOf(p, A[Math.min(i + 1, A.length - 1)]), 0.42) }; });
      for (const r of byBase('band')) r.names.forEach((n, i) => { out[n] = { r: mul(rOf(p, A[2 * i]), 0.45) }; });
      for (const [b, k] of Object.entries(COPY)) {
        for (const r of byBase(b)) r.names.forEach((n, i) => { out[n] = { r: mul(rOf(p, T[Math.min(i, T.length - 1)]), k) }; });
      }
      return out;
    };
  }
  return clips;
}

const base = floaterClips({
  face, tail: strand.tail.names, wisp: strand.wisp.names, bob: 0.7,
  add: {
    // the streamers stream out level behind in the glide
    walk: () => Object.fromEntries(strand.wisp.names.map((n) => [n, { r: [-3, 0, 0] }])),
  },
});
delete base.idle_cackle;   // a skull with no jaw to cackle

const clips = follow({
  ...base,

  // fidget: a chill shudder, the claws flexing, the frost streamers lifting and rippling
  idle_shiver: {
    seconds: 2,
    pose: (t, u) => {
      const on = win(u, 0.1, 0.85, 0.08);
      const sh = osc(u, 14) * on;
      return merge({
        body: { p: [0, 0, 0.7 + 0.4 * on], r: [0, 1.5 * sh, 2 * sh] },
        head: { r: [-6 * on, 0, 3 * sh] },
        armL: { r: [0, -6 * on, -4 * on] },
        armR: { r: [0, 6 * on, 4 * on] },
        handL: { r: [-15 * on, 0, 0] },
        handR: { r: [-15 * on, 0, 0] },
        ...face.pose('open', 0.5 * on),
      },
      Object.fromEntries(strand.wisp.names.map((n, i) => [n, { r: [10 * on * (1 + 0.3 * i) + 6 * sh, 0, 6 * osc(u, 4, -0.1 * i) * on] }])),
      Object.fromEntries(strand.tail.names.map((n, i) => [n, { r: [4 * sh, 0, 8 * osc(u, 4, -0.15 * i) * on] }])));
    },
  },

  // fidget: a slow beckon with the right claw, the hood tilting towards it
  idle_beckon: {
    seconds: 2.6,
    pose: (t, u) => {
      const up = K(u, [[0, 0], [0.18, 1], [0.78, 1], [0.92, 0]]);
      const curl = Math.max(0, osc(u, 3)) * win(u, 0.2, 0.75, 0.06);
      return merge({
        body: { p: [0, 0, 0.7], r: [4 * up, 0, -6 * up] },
        head: { r: [6 * up, 8 * up, -10 * up] },
        armR: { r: [-20 * up, 15 * up, 0] },
        handR: { r: [-40 * curl, 0, 0] },
        ...face.pose('open'),
      },
      Object.fromEntries(strand.wisp.names.map((n, i) => [n, { r: [4 * osc(u, 2, -0.1 * i), 0, 6 * osc(u, 1, -0.1 * i)] }])),
      Object.fromEntries(strand.tail.names.map((n, i) => [n, { r: [0, 0, 6 * osc(u, 1, -0.12 * i)] }])));
    },
  },
});

// layered strands overlap one another (cloth on cloth): blend every seam between two strands' links, so a band
// moving a little apart from its neighbour stretches instead of cracking open
const LINKS = STRANDS.flatMap((r) => r.names.map((n) => [r.name, n]));
const seams = { allow: LINKS.flatMap(([ra, a], i) => LINKS.slice(i + 1).filter(([rb]) => rb !== ra).map(([, b]) => [a, b])) };

export default rigDef({ joints, assign, extras: face.extras, clips, seams });
