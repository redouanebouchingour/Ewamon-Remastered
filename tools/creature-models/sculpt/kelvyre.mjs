// Kelvyre (Fire / Ice, legendary): a lean, digitigrade biped split down the middle. Sculpted (src/sculpt.mjs).
//
// From the sprite: its right half (-X) is dark volcanic flesh with a web of glowing cracks, a horn curling up round a crown of
// flame, fire on the shoulder and the forearm, and a clawed hand held palm up under a floating flame; its left half (+X) is
// cut ice, all flat facets, with a crest of shards on the head, shards on the shoulder and the forearm, and a hanging claw.
// A molten seam runs between them, front and back. A broad, mouthless mask of a face on a pointed chin, one amber eye and one
// of white ice; a ring round the neck, half melting, half frozen; and a long ice tail whose end burns.
// The two halves are the same field cut in two along a wavering line, the left one then broken into facets (facet()).
//
// Kelvyre Majin and Tenjin (sculpt/kelvyre_majin.mjs, kelvyre_tenjin.mjs) call make() with their colours, cracks and extras.
import {
  DEG, across, add, both, clamp, cone, cross, dot, ell, field, len, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, ss, sub, unit,
} from '../src/sculpt.mjs';
import { chainW, pastBend, scaleW } from './lib/parts.mjs';
import { pushMesh, shard } from './hyoryu.mjs';

export const RAMPS = {
  lava: [[0, '#2a0c14'], [0.3, '#5e2022'], [0.6, '#a23a2c'], [0.85, '#cc5636'], [1, '#e88050']],
  crack: [[0, '#c03408'], [0.5, '#f86c08'], [1, '#ffb030']],
  rift: [[0, '#b8340c'], [0.5, '#f8780c'], [1, '#ffc850']],        // the forms' cracks through the ice
  seam: [[0, '#f08010'], [0.5, '#ffc040'], [1, '#fff0b4']],
  flame: [[0, '#ffe684'], [0.28, '#ffc034'], [0.52, '#ff8a10'], [0.78, '#f05208'], [1, '#c42c06']],
  ice: [[0, '#0c3478'], [0.25, '#1c76d0'], [0.5, '#54a8f0'], [0.75, '#a0d8fc'], [1, '#ffffff']],
  copper: [[0, '#2a1218'], [0.4, '#6e3416'], [0.75, '#bc6c28'], [1, '#f0ac58']],
  steel: [[0, '#0c121c'], [0.4, '#404a58'], [0.75, '#8694a2'], [1, '#dce8f0']],
  claw: [[0, '#3a1010'], [0.5, '#e85a10'], [1, '#ffc048']],        // the fire hand's hot fingertips
  ink: [[0, '#06081c'], [1, '#141c3c']],
  eyeF: [[0, '#f08a10'], [0.6, '#ffc83a'], [1, '#fff2a0']],
  eyeI: [[0, '#1464c8'], [0.5, '#8cd0fa'], [1, '#ffffff']],
};

// ---- the skeleton's numbers -----------------------------------------------------------------------------------------------

const side = (s) => (s === 'L' ? 1 : -1);
const pair = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
export const J = {
  body: [0, 0.4, 16.4], chest: [0, 0.2, 21.0], head: [0, -0.2, 28.4],
  hip: { L: [2.3, 0.3, 15.4], R: [-2.3, 0.1, 15.4] }, knee: { L: [4.5, -2.0, 10.4], R: [-4.6, -3.1, 10.5] }, ankle: { L: [5.1, 2.2, 4.9], R: [-5.2, 0.6, 4.9] },
  shoulder: pair([5.0, 0.1, 25.2]),
  elbow: { L: [7.8, 0.9, 19.7], R: [-8.0, 1.2, 19.3] },
  wrist: { L: [8.5, -1.4, 14.2], R: [-10.4, -4.0, 22.0] },
};
export const HEAD = { at: [0, -0.6, 31.9], pitch: 6, k: 1.1 };
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
export const headPlace = placeAt(HEAD.at, HB, HEAD.k);
const EYE = [2.0, -3.1, 0.0];
const eyeAxes = (() => { const x = unit([0.82, 0.5, 0.4]); const y = across([0.48, -0.88, 0.05], x); return [x, y, cross(x, y)]; })();
/** The eyes' own frames for the rig: a flat scale on z shuts them. */
export const eyeFrame = (s) => eyeAxes.map((a, i) => { const n = headPlace.n(a); return s === 'L' ? n : mul([-n[0], n[1], n[2]], i === 0 ? -1 : 1); });
J.eye = { L: headPlace.p(EYE), R: headPlace.p([-EYE[0], EYE[1], EYE[2]]) };

export const TAIL = [[0, 1.6, 14.8], [0.8, 5.4, 11.2], [3.2, 8.8, 6.6], [7.0, 10.2, 3.2], [11.4, 9.6, 2.3], [15.0, 8.2, 4.4], [16.2, 7.4, 8.4], [15.2, 7.2, 12.0]];
const TAIL_R = [1.9, 1.75, 1.6, 1.5, 1.4, 1.25, 1.1, 0.8];
export const TAIL_JOINTS = 7;
export const tailAt = (u) => spline(TAIL, u);
const tailR = (u) => spline(TAIL_R.map((r) => [r]), u)[0];
J.tail = Array.from({ length: TAIL_JOINTS }, (_, i) => tailAt((i / TAIL_JOINTS) * 0.92));

// the fire hand lies palm up, its fingers curling up round the flame that floats over it
const HAND_AXES = {
  R: (() => { const y = unit([-0.34, -0.86, 0.34]); const z = across([0.05, -0.25, -1], y); return [mul(cross(y, z), 1), y, z]; })(),
  L: (() => { const y = unit([0.06, -0.3, -1]); const z = across([0.9, 0.35, 0], y); return [cross(y, z), y, z]; })(),
};
J.flameH = add(J.wrist.R, add(mul(HAND_AXES.R[1], 2.1), [0, 0, 3.0]));
J.flameT = tailAt(0.98);
J.crown = headPlace.p([-2.3, 0.5, 3.4]);
J.flameS = add(J.shoulder.R, [-0.9, 0.7, 0.9]);
J.flameF = lerp3(J.elbow.R, J.wrist.R, 0.2);

/** The line between the halves: ice on x > seam. */
export const seamX = (y, z) => 0.3 * Math.sin(z * 1.55) + 0.2 * Math.sin(z * 3.7 + y * 1.3) + 0.12 * Math.sin(y * 2.3 + 1);

// ---- skin weights ----------------------------------------------------------------------------------------------------------

const trunk = ell([4.3, 3.0, 6.4], [0, 0.2, 22.4]);
const armBone = { L: cone(J.shoulder.L, J.elbow.L, 1.5, 1.3), R: cone(J.shoulder.R, J.elbow.R, 1.5, 1.3) };
const torsoW = (p) => { const c = ss(17.8, 22.2, p[2]); const h = ss(27.2, 29.0, p[2]); return [['body', 1 - c], ['chest', c * (1 - h)], ['head', c * h]]; };
function armW(s, p) {
  const f = pastBend(p, J.elbow[s], sub(J.elbow[s], J.shoulder[s]), sub(J.wrist[s], J.elbow[s]), 0.9);
  const h = ss(-0.7, 0.5, dot(sub(p, J.wrist[s]), unit(sub(J.wrist[s], J.elbow[s])))) * f;
  return [[`arm${s}`, 1 - f], [`fore${s}`, f * (1 - h)], [`hand${s}`, f * h]];
}
function legW(s, p) {
  const o = s === 'L' ? 'R' : 'L';
  const th = sub(J.knee[s], J.hip[s]); const sh = sub(J.ankle[s], J.knee[s]);
  const t = dot(sub(p, J.hip[s]), th) / dot(th, th);
  const leg = ss(-0.1, 0.42, t) * ss(17.6, 15.4, p[2]);
  const shin = pastBend(p, J.knee[s], th, sh, 1.3); const foot = pastBend(p, J.ankle[s], sh, [0, -0.8, -1], 0.9) * ss(7.2, 5.6, p[2]);
  const mid = 0.5 * ss(1.2, 0, Math.abs(p[0]));
  return [['body', 1 - leg], [`leg${s}`, leg * (1 - shin) * (1 - mid)], [`leg${o}`, leg * (1 - shin) * mid], [`shin${s}`, leg * shin * (1 - foot)], [`foot${s}`, leg * shin * foot]];
}
export function bodyW(p) {
  const s = p[0] >= 0 ? 'L' : 'R';
  if (p[2] < 12.5 || (p[2] < 17.6 && Math.abs(p[0]) < 6.4)) return legW(s, p);   // the feet stand wider than the hips
  const a = ss(-0.8, 1.1, trunk.d(...p) - armBone[s].d(...p)) * Math.max(ss(3.4, 5.2, Math.abs(p[0])), ss(24.2, 22.6, p[2]) * ss(3.0, 4.4, Math.abs(p[0])));
  return [...scaleW(torsoW(p), 1 - a), ...scaleW(armW(s, p), a)];
}
const headSkin = () => [['head', 1]];

// ---- tools -------------------------------------------------------------------------------------------------------------------

/** Breaks everything added since `mark` into flat facets, each with its own tone: cut ice. */
export function facet(S, mark, R, { m = 'ice', spread = 0.46, base = 0.6, ao = 0.5, flash = 0.3 } = {}) {
  const M = S.M; const [v0, i0] = mark;
  const tris = M.idx.slice(i0); const old = {};
  for (const [k, w] of [['pos', 3], ['nrm', 3], ['mat', 1], ['s', 1], ['glow', 1], ['ao', 1], ['skin', 1]]) { old[k] = M[k].slice(v0 * w); M[k].length = v0 * w; }
  M.idx.length = i0;
  const v = []; const names = S.names;
  for (let t = 0; t < tris.length; t += 3) {
    const q = [0, 1, 2].map((j) => tris[t + j] - v0);
    const P = q.map((i) => old.pos.slice(i * 3, i * 3 + 3));
    const n = unit(cross(sub(P[1], P[0]), sub(P[2], P[0])));
    // a few facets flash white, the ones turned down and away fall into the deep blue
    const lit = R() > 0.86 ? flash : 0;
    const s = base + 0.2 * n[2] - 0.08 * n[1] + (R() - 0.5) * spread + lit;
    q.forEach((i, j) => {
      const keep = names[old.mat[i]] !== m;
      v.push(i);
      M.pos.push(...P[j]); M.nrm.push(...(keep ? old.nrm.slice(i * 3, i * 3 + 3) : n)); M.mat.push(old.mat[i]);
      M.s.push(keep ? old.s[i] : s + (j === 0 ? 0.1 : -0.02) + 0.35 * (old.s[i] - 0.7)); M.glow.push(old.glow[i]); M.ao.push(ao); M.skin.push(old.skin[i]);
    });
    M.idx.push(v0 + v.length - 3, v0 + v.length - 2, v0 + v.length - 1);
  }
}
export const mark = (S) => [S.M.pos.length / 3, S.M.idx.length];

/** The first point of the field's skin on the way from `p` along `d`. */
function hit(f, p, d, far = 9) {
  const u = unit(d);
  for (let t = 0; t < far; t += 0.06) { const q = add(p, mul(u, t)); if (f.at(...q) < 0) return { p: q, n: f.grad(...q) }; }
  return null;
}
/** A glowing line lying on the skin through `hits` [{ p, n }]. */
function vein(S, name, hits, { w = 0.2, m = 'crack', glow = 0.6, skin = bodyW, seg = null, tone = 0, lift = 0.05, flat = 0.16 }) {
  const pts = hits.map((h) => add(h.p, mul(h.n, lift)));
  S.sweep(name, {
    pts, seg: seg ?? Math.max(3, pts.length * 2 - 1), sides: 4, caps: false, occludes: false, ao: 0, round: 0.4,
    up: (t) => { const x = t * (hits.length - 1); const i = Math.min(hits.length - 2, Math.floor(x)); return unit(lerp3(hits[i].n, hits[i + 1].n, x - i)); },
    width: (t) => w * (0.35 + 0.65 * Math.sin(Math.PI * clamp(t, 0.02, 0.98)) ** 0.5), thick: flat,
    paint: ({ side: x }) => ({ m, s: 0.95 - 0.75 * Math.abs(x) + tone, glow: glow * (1 - 0.6 * Math.abs(x)) }), skin,
  });
}
/** Cracks round a limb: zigzags from a to b, each point found by looking in from outside. `at` [angle, …] where they run. */
function cracks(S, name, f, a, b, r, runs, R, o = {}) {
  const ax = unit(sub(b, a)); const X = across(o.front ?? [0, -1, 0], ax); const Y = cross(ax, X);
  runs.forEach(([a0, t0, t1, n, twist = 0], i) => {
    const hits = [];
    for (let k = 0; k <= n; k++) {
      const t = mix(t0, t1, k / n) + (R() - 0.5) * 0.5 / n; const ang = (a0 + twist * (k / n) + (k % 2 ? 1 : -1) * (13 + 9 * R())) * DEG;
      const d = add(mul(X, Math.cos(ang)), mul(Y, Math.sin(ang)));
      const h = hit(f, add(lerp3(a, b, t), mul(d, r)), mul(d, -1), r);
      // a ray that finds another limb first, or the other half, ends the line
      if (!h || h.p[0] * a[0] < 0.1 || (hits.length && len(sub(h.p, hits[hits.length - 1].p)) > 3.4)) { if (hits.length > 2) break; hits.length = 0; } else hits.push(h);
    }
    if (hits.length < 2) return;
    vein(S, `${name} ${i}`, hits, o);
    // a branch off the middle
    if (o.branch !== false && hits.length > 3) {
      const j = 1 + Math.floor(R() * (hits.length - 2)); const h = hits[j]; const g = across(add(mul(Y, R() > 0.5 ? 1 : -1), mul(ax, (R() - 0.5) * 1.4)), h.n);
      const out = [h];
      for (const l of [0.9, 1.8]) { const q = hit(f, add(add(h.p, mul(g, l)), mul(h.n, 1.2)), mul(h.n, -1), 3); if (q) out.push(q); }
      if (out.length > 1) vein(S, `${name} ${i}b`, out, { ...o, w: (o.w ?? 0.2) * 0.75 });
    }
  });
}

/** One tongue of flame: a teardrop that leans, licks back and ends in a point. Pale at the heart, red at the tip. */
function tongue(S, name, { at, dir, L, W, curl, m = 'flame', hot = 0, glow, joint, seg = 7, sides = 6 }) {
  const D = unit(dir); const c = across(curl, D);
  const pts = [at, add(add(at, mul(D, L * 0.32)), mul(c, L * 0.13)), add(add(at, mul(D, L * 0.66)), mul(c, -L * 0.07)), add(add(at, mul(D, L)), mul(c, L * 0.12))];
  S.sweep(name, {
    pts, seg, sides, caps: false, occludes: false, ao: 0, up: cross(D, c), ease: (u) => u ** 1.25,
    width: (t) => W * (t < 0.24 ? mix(0.04, 1, Math.sqrt(clamp(t / 0.24))) : clamp(1 - (t - 0.24) / 0.76) ** 0.9 + 0.01), thick: (t) => W * 0.72 * (t < 0.24 ? mix(0.04, 1, Math.sqrt(clamp(t / 0.24))) : clamp(1 - (t - 0.24) / 0.76) ** 0.9 + 0.01),
    paint: ({ t, p }) => ({ m, s: clamp(0.18 + 0.85 * t - hot + 0.1 * Math.sin(p[0] * 3 + p[2] * 2)), glow: glow * (1 - 0.65 * t) }),
    skin: typeof joint === 'function' ? joint : () => [[joint, 1]],
  });
}
/** A fire: tall tongues round a heart of short pale ones. `up` where it climbs, `n` tongues, `spread` how wide they lean. */
export function fire(S, name, { at, up = [0, 0, 1], H, W, n = 6, spread = 0.4, joint, R, glow = 0.42 }) {
  const D = unit(up); const X = across(Math.abs(D[1]) > 0.8 ? [1, 0, 0] : [0, -1, 0], D); const Y = cross(D, X);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + R() * 0.6; const o = add(mul(X, Math.cos(a)), mul(Y, Math.sin(a)));
    const tall = i === 0 ? 1 : 0.5 + 0.34 * R();
    tongue(S, `${name} ${i}`, { at: add(at, mul(o, W * (i === 0 ? 0.05 : 0.42))), dir: add(D, mul(o, i === 0 ? 0.05 : spread * (0.6 + 0.8 * R()))), L: H * tall, W: W * (i === 0 ? 0.72 : 0.5), curl: add(mul(X, R() - 0.5), mul(Y, R() - 0.5)), glow, joint });
  }
  for (let i = 0; i < 3; i++) {                                                          // the pale heart, showing between them
    const a = (i / 3) * Math.PI * 2 + 0.2; const o = add(mul(X, Math.cos(a)), mul(Y, Math.sin(a)));
    tongue(S, `${name} heart ${i}`, { at: add(at, add(mul(o, W * 0.55), mul(D, -W * 0.08))), dir: add(D, mul(o, spread * 0.35)), L: H * 0.5, W: W * 0.44, curl: Y, hot: 0.22, glow: glow * 1.5, joint, seg: 5 });
  }
}

// ---- the creature -----------------------------------------------------------------------------------------------------------

/**
 * opts: ramps; ring (false for none); riftIce { m, glow, w }: cracks through the ice as well; fires: how big the flames are;
 * claws: dark hooked claws instead of blunt fingertips; grin: a fanged mouth; seamRamp, extra(S, tools).
 */
export function make(opts = {}) {
  const ramps = { ...RAMPS, ...(opts.ramps ?? {}) };
  const S = sculpture(ramps); S.names = Object.keys(ramps);
  const R = rng(7741);
  const o = { opts, R, jit: (a) => (R() * 2 - 1) * a };
  body(S, o); hands(S, o); head(S, o); tail(S, o); collar(S, o); shards(S, o); fires(S, o);
  opts.extra?.(S, o);
  return S.finish({ aoGain: 0.75, lift: 0.12, cull: 0.004 });
}
export const build = () => make();

function bodyField() {
  const f = field([-13, -8.2, -0.6], [11, 5.8, 30], 0.21);
  f.add(ell([3.0, 2.4, 2.5], [0, 0.4, 15.8]));
  f.add(cone([0, 0.3, 17], [0, 0, 20.4], 2.65, 2.45), 1.4);
  f.add(ell([4.3, 2.7, 3.4], [0, 0.1, 23.6]), 1.6);
  f.add(both(cone([0.9, 0.4, 26.8], [4.3, 0.2, 25.8], 1.15, 1.4)), 1.0);
  f.add(cone([0, 0.1, 26], [0, -0.6, 30], 1.65, 1.5), 0.9);
  f.add(both(ell([1.95, 1.0, 1.5], [1.75, -1.95, 24.4])), 0.6);
  f.add(both(ell([1.0, 0.6, 2.4], [0.95, -2.15, 19.6])), 0.5);
  f.add(both(ell([1.8, 1.7, 2.0], [1.7, 1.5, 14.6])), 1.0);
  f.add(both(cone([1.6, 1.8, 25.4], [1.3, 1.9, 20.6], 0.9, 0.7)), 0.8);                    // either side of the spine
  for (const s of ['L', 'R']) {
    const [h, k, a, sh, e, w] = [J.hip[s], J.knee[s], J.ankle[s], J.shoulder[s], J.elbow[s], J.wrist[s]];
    const x = side(s);
    f.add(cone(h, k, 2.55, 1.5), 1.2);
    f.add(ell([1.5, 1.5, 2.6], add(lerp3(h, k, 0.45), [x * 0.3, -0.5, 0])), 0.7);          // thigh
    f.add(cone(k, a, 1.45, 0.95), 0.5);
    f.add(ell([1.15, 1.25, 1.9], add(lerp3(k, a, 0.36), [0, 0.6, 0.2])), 0.6);             // calf
    f.add(cone(a, [a[0], a[1] - 2.6, 1.6], 1.05, 1.4), 0.4);
    f.add(ell([2.3, 2.5, 1.3], [a[0] + x * 0.15, a[1] - 3.3, 1.15]), 0.8);
    for (const q of [-1.25, 0, 1.25]) {
      f.add(cone([a[0] + x * 0.15 + q * 0.95, a[1] - 4.2, 1.3], [a[0] + x * 0.15 + q * 1.4, a[1] - 6.2, 0.9], 1.0, 0.92), 0.1);
    }
    f.add(ell([1.7, 1.75, 1.8], add(sh, [x * 0.25, 0, 0])), 0.5);
    f.add(cone(sh, e, 1.35, 1.05), 0.5);
    f.add(ell([1.15, 1.25, 1.9], add(lerp3(sh, e, 0.5), [0, -0.25, 0])), 0.4);
    f.add(cone(e, lerp3(e, w, 0.4), 1.1, 1.3), 0.4);
    f.add(cone(lerp3(e, w, 0.35), w, 1.3, 0.9), 0.4);
  }
  f.sub(cone([0, -3.0, 22.6], [0, -2.9, 26.4], 0.18, 0.3), 0.5);
  f.sub(rbox([14, 9, 3], [0, 0, -3], 0.05), 0.2);
  return f;
}
const half = (s, f, place = null) => {
  const k = side(s);
  return { lo: f.lo, hi: f.hi, d: (x, y, z) => { const w = place ? place.p([x, y, z]) : [x, y, z]; return -k * (w[0] - seamX(w[1], w[2])); } };
};

/** The same field again, to cut: building it is the slow part. */
const copy = (f) => { const g = field(f.lo, f.hi, f.h); g.v.set(f.v); return g; };

function body(S, { opts, R }) {
  const whole = bodyField();
  const cut = (s) => { const f = copy(whole); f.and(half(s, f), 0.02); return f; };
  S.surface('fire body', cut('R'), {
    tris: 4200, crease: 0.8, ao: 0.34, skin: bodyW,
    paint: (p, n, { cav, ridge }) => {
      if (p[2] < 1.7 && p[1] < J.ankle.R[1] - 5.6 && opts.claws !== true) return { m: 'lava', s: 0.4 };
      // charred: dark hollows, a ruddy light on what stands out
      const char = 0.1 * Math.sin(p[0] * 2.1 + p[2] * 1.3) * Math.sin(p[2] * 2.2 - p[1] * 1.7);
      return { m: 'lava', s: Math.max(0.3, 0.64 + 0.2 * n[2] - 0.1 * n[1] - 0.6 * cav + 0.3 * (ridge - 0.3) + char) };
    },
  });
  const at = mark(S);
  S.surface('ice body', cut('L'), { tris: 900, error: 0.9, crease: 0.9, colour: 0.05, skin: bodyW, paint: (p, n, { cav, ridge }) => ({ m: 'ice', s: 0.78 - 0.6 * cav + 0.2 * (ridge - 0.3) }) });
  facet(S, at, R);
  // the cracks, down every limb of the fire side
  const c = { R, m: 'crack' };
  const web = (s, name, o, k = 1) => {
    const [h, kn, a, sh, e, w] = [J.hip[s], J.knee[s], J.ankle[s], J.shoulder[s], J.elbow[s], J.wrist[s]]; const m = side(s);
    const g = (l) => l.map(([ang, ...q]) => [ang * m, ...q]);
    cracks(S, `${name} thigh`, whole, h, kn, 5, g([[-35, 0.05, 1.05, 5], [30, 0.0, 1.05, 5, 20], [95, 0.1, 1.0, 5], [170, 0.0, 1.0, 5]].slice(0, k > 0.7 ? 4 : 3)), R, o);
    cracks(S, `${name} shin`, whole, kn, a, 4, g([[0, 0.0, 1.0, 4], [70, 0.1, 1.0, 4, 20], [150, 0.05, 1.0, 4]]), R, o);
    cracks(S, `${name} foot`, whole, a, [a[0], a[1] - 4.4, 1.0], 4, g([[30, 0.1, 1.0, 3], [-40, 0.2, 0.9, 2]]), R, { ...o, front: [0, 0, 1], branch: false });
    cracks(S, `${name} arm`, whole, sh, e, 4, g([[-10, 0.0, 1.0, 4], [110, 0.05, 0.95, 4], [200, 0.2, 1.0, 3]]), R, o);
    cracks(S, `${name} fore`, whole, e, w, 4, g([[0, 0.0, 0.95, 4], [150, 0.1, 0.9, 3]]), R, o);
    // the flank and the breast: from the side in to the seam
    const torso = (list, dirY, tag) => list.forEach((q, i) => {
      const hits = q.map(([x, z]) => hit(whole, [x * m, dirY * 6, z], [0, -dirY, 0], 8)).filter(Boolean);
      if (hits.length > 1) vein(S, `${name} ${tag} ${i}`, hits, o);
    });
    torso([[[0.5, 25.6], [1.6, 25.2], [2.2, 24.0], [3.4, 23.2]], [[2.2, 24.0], [1.6, 22.2], [0.4, 21.4]], [[1.6, 22.2], [2.4, 20.4], [1.6, 18.6], [0.4, 17.8]], [[1.6, 18.6], [2.6, 16.8], [3.0, 14.8]], [[3.4, 23.2], [4.6, 24.6], [4.2, 26.0]]], -1, 'front');
    torso([[[0.5, 26.0], [2.0, 25.0], [2.6, 23.0], [1.4, 21.2], [2.2, 19.0], [1.0, 17.2]], [[2.6, 23.0], [3.7, 22.0]], [[2.2, 19.0], [3.0, 16.6], [2.2, 14.2]], [[1.4, 21.2], [0.4, 20.4]]], 1, 'back');
  };
  web('R', 'crack', { ...c, w: 0.25, glow: 0.55, ...opts.crack });
  if (opts.riftIce) web('L', 'rift', { m: 'rift', w: 0.15, glow: 0.4, lift: 0.14, ...opts.riftIce }, 0.6);
  // the seam: up the front, down the back
  const line = (dirY, z0, z1, n) => Array.from({ length: n + 1 }, (_, i) => { const z = mix(z0, z1, i / n); const x = seamX(dirY * 2.4, z); return hit(whole, [x, dirY * 6, z], [0, -dirY, 0], 8); }).filter(Boolean);
  const under = [[0, -1.6, 9], [0, 0, 9], [0, 1.4, 9]].map((p) => hit(whole, p, [0, 0, 1], 9)).filter(Boolean);
  vein(S, 'seam front', line(-1, 14.0, 29.4, 22), { m: 'seam', w: 0.36, glow: 0.7, flat: 0.24, lift: 0.04, seg: 44 });
  vein(S, 'seam back', line(1, 13.4, 29.6, 20), { m: 'seam', w: 0.34, glow: 0.7, flat: 0.24, lift: 0.04, seg: 40 });
  if (under.length > 1) vein(S, 'seam under', under, { m: 'seam', w: 0.3, glow: 0.6 });
  if (opts.claws) for (const s of ['L', 'R']) for (const q of [-1.25, 0, 1.25]) {
    const a = J.ankle[s]; const x = a[0] + side(s) * 0.15 + q * 1.25;
    S.sweep(`toe claw ${s}${q}`, { pts: [[x, a[1] - 6.2, 1.0], [x + q * 0.12, a[1] - 7.2, 0.9], [x + q * 0.16, a[1] - 8.0, 0.12]], seg: 4, sides: 6, up: [0, 0, 1], width: (t) => 0.44 * (1 - 0.95 * t), paint: ({ t }) => ({ m: opts.clawRamp ?? 'claw', s: 0.3 + 0.6 * t }), skin: () => [[`foot${s}`, 1]] });
  }
}

/** The hands, in their own frames: x to the thumb, y along the fingers, z out of the back of the hand. */
function hands(S, { opts, R }) {
  const make_ = (fingers, thumb, hook) => {
    const f = field([-3.6, -1.6, -4.4], [3.8, 6.8, 2.2], 0.14); const tips = [];
    f.add(cone([0, -0.9, 0], [0, 0.3, 0], 0.98, 0.95)); f.add(ell([1.45, 1.45, 0.82], [0, 1.2, 0]), 0.6);
    for (const [x, l, sp, c] of fingers) {
      const q = [[x, 1.7, 0.05], [x + sp, 1.7 + 1.5 * l, 0.35 - 0.3 * c], [x + sp * 1.6, 1.7 + 2.5 * l, -0.2 - 1.2 * c], [x + sp * 1.7, 1.7 + (3.0 - 0.4 * c) * l, -1.0 - 2.1 * c]];
      f.add(cone(q[0], q[1], 0.66, 0.6), 0.12); f.add(cone(q[1], q[2], 0.62, 0.5), 0.06); f.add(cone(q[2], q[3], 0.5, hook), 0.05); tips.push([q[2], q[3]]);
    }
    const [t0, t1, t2, t3] = thumb;
    f.add(cone(t0, t1, 0.6, 0.52), 0.25); f.add(cone(t1, t2, 0.52, 0.42), 0.06); f.add(cone(t2, t3, 0.42, hook), 0.05); tips.push([t2, t3]);
    return { f, tips };
  };
  const hook = opts.claws ? 0.06 : 0.2;
  const hot = (tips, p, from) => Math.max(0, ...tips.map(([a, b]) => { const d = sub(b, a); const t = dot(sub(p, a), d) / dot(d, d); return len(sub(p, lerp3(a, b, clamp(t)))) < 0.75 ? ss(from, 1.0, t) : 0; }));
  const F = make_([[-1.1, 0.8, -0.5, 0.75], [0, 0.88, -0.05, 0.8], [1.05, 0.82, 0.45, 0.75]], [[1.1, 0.5, -0.1], [2.2, 1.0, -0.5], [2.7, 1.6, -1.5], [2.5, 1.9, -2.6]], hook);
  const place = (s, k = 1.05) => placeAt(add(J.wrist[s], mul(HAND_AXES[s][1], 0.15)), [mul(HAND_AXES[s][0], 1), HAND_AXES[s][1], HAND_AXES[s][2]], k);
  S.surface('fire hand', F.f, {
    place: place('R', 1.05), tris: 1050, crease: 0.55, ao: 0.4, error: 0.03, skin: (p) => { const h = ss(-0.6, 0.5, dot(sub(p, J.wrist.R), HAND_AXES.R[1])); return [['foreR', 1 - h], ['handR', h]]; },
    paint: (p, n, { cav, ridge }) => { const h = hot(F.tips, p, 0.15); return h > 0.12 ? { m: opts.clawRamp ?? 'claw', s: 0.35 + 0.6 * h, glow: opts.claws ? 0 : 0.35 * h } : { m: 'lava', s: 0.6 - 0.7 * cav + 0.25 * ridge }; },
  });
  const I = make_([[-1.1, 1.05, -0.3, 0.35], [0, 1.2, 0, 0.3], [1.1, 1.05, 0.3, 0.35]], [[1.1, 0.4, -0.2], [2.0, 1.3, -0.9], [2.1, 2.4, -1.5], [1.7, 3.1, -2.2]], hook);
  const at = mark(S);
  S.surface('ice hand', I.f, {
    place: place('L', 1.2), tris: 480, error: 0.3, colour: 0.4, crease: 0.55, skin: (p) => { const h = ss(-0.6, 0.5, dot(sub(p, J.wrist.L), HAND_AXES.L[1])); return [['foreL', 1 - h], ['handL', h]]; },
    paint: (p, n, { cav }) => (opts.claws && hot(I.tips, p, 0.2) > 0.1 ? { m: opts.clawRamp ?? 'claw', s: 0.5 } : { m: 'ice', s: 0.82 - 0.7 * cav }),
  });
  facet(S, at, R, { base: 0.66 });
  if (opts.crack?.none !== true) for (const [i, x] of [-0.6, 0.6].entries()) {
    const hits = [[x, -0.4], [x * 0.5, 0.8], [x * 1.4, 1.9]].map(([a, b]) => hit(F.f, [a, b, 2.1], [0, 0, -1], 4)).filter(Boolean).map((h) => ({ p: place('R').p(h.p), n: place('R').n(h.n) }));
    if (hits.length > 1) vein(S, `crack hand ${i}`, hits, { w: 0.16, m: 'crack', glow: 0.5, skin: () => [['handR', 1]] });
  }
}

function headField(opts) {
  const M = (q) => both(q);
  const f = field([-6.2, -5.4, -4.6], [6.2, 5.2, 5.4], 0.14);
  f.add(ell([4.35, 3.6, 2.75], [0, 0.55, 1.35]));
  f.add(ell([3.7, 3.0, 2.3], [0, -0.5, -0.3]), 1.2);
  f.add(cone([0, -1.5, -1.2], [0, -2.6, -2.75], 1.95, 0.85), 1.0);                       // the pointed chin
  f.add(M(cone([3.2, -0.7, 0.0], [0.85, -2.95, -2.0], 1.15, 0.8)), 0.8);
  f.add(cone([0, -2.7, 1.3], [0, -3.85, -1.0], 0.75, 0.55), 0.8);
  f.add(M(cone([0.6, -3.75, 0.42], [3.7, -1.75, 1.75], 0.36, 0.62)), 0.4);               // brows, up and out
  f.add(M(ell([1.3, 1.0, 0.8], [2.5, -2.2, -1.05])), 0.6);
  f.sub(M(ell([1.45, 0.85, 0.5], EYE, eyeAxes)), 0.16);
  if (opts.grin) f.sub(M(cone([0, -4.0, -2.1], [2.1, -2.95, -1.3], 0.42, 0.32)), 0.1);
  return f;
}

function head(S, { opts, R }) {
  const f0 = headField(opts);
  const at = { place: headPlace, whole: true, skin: headSkin };
  const eyeD = (p) => { const q = [Math.abs(p[0]) - EYE[0], p[1] - EYE[1], p[2] - EYE[2]]; return Math.hypot(dot(eyeAxes[0], q) / 1.5, dot(eyeAxes[1], q) / 1.5, dot(eyeAxes[2], q) / 0.58); };
  const mouth = (p) => opts.grin && Math.min(...[1, -1].map((m) => cone([0, -4.0, -2.1], [2.1 * m, -2.95, -1.3], 0.48, 0.38).d(...p))) < 0;
  const F = copy(f0); F.and(half('R', F, headPlace), 0.02);
  S.surface('fire head', F, {
    ...at, tris: 1700, crease: 0.6, error: 0.03, colour: 1.1, ao: 0.5,
    paint: (p, n, { cav, ridge }) => (eyeD(p) < 1 ? { m: 'ink', s: 0.4 } : mouth(p) ? { m: 'ink', s: 0.2 } : { m: 'lava', s: 0.62 + 0.18 * n[2] - 0.62 * cav + 0.3 * (ridge - 0.3) }),
  });
  const I = copy(f0); I.and(half('L', I, headPlace), 0.02);
  // the ice half of the face keeps a smooth skin round the eye, and breaks into facets away from it
  const m0 = mark(S);
  S.surface('ice head', I, {
    ...at, tris: 620, crease: 0.6, error: 0.2, colour: 1.0, ao: 0.32,
    paint: (p, n, { cav, ridge }) => (eyeD(p) < 1 ? { m: 'ink', s: 0.5 } : mouth(p) ? { m: 'ink', s: 0.2 } : { m: 'ice', s: 0.84 - 0.6 * cav + 0.2 * (ridge - 0.3) }),
  });
  facet(S, m0, R, { base: 0.66, spread: 0.1, ao: 0.32, flash: 0 });
  // the seam runs over the whole head
  const ring = Array.from({ length: 25 }, (_, i) => {
    const a = mix(-128, 214, i / 24) * DEG; const d = [0, -Math.cos(a), Math.sin(a)]; const p = [0, d[1] * 6, d[2] * 6];
    const w = headPlace.p(p); const x = seamX(w[1], w[2]);
    const h = hit(f0, [x, p[1], p[2]], mul(d, -1), 6.4); return h && { p: headPlace.p(h.p), n: headPlace.n(h.n) };
  }).filter(Boolean);
  vein(S, 'seam head', ring, { m: 'seam', w: 0.34, glow: 0.7, flat: 0.24, lift: 0.04, seg: 48, skin: headSkin });
  const web = (m, o) => [[[0.4, 3.2], [1.4, 2.5], [2.2, 3.4], [3.4, 2.6]], [[1.4, 2.5], [1.0, 1.4]], [[3.0, -0.9], [2.0, -1.5], [1.4, -2.4]]].forEach((q, i) => {
    const hits = q.map(([x, z]) => hit(f0, [x * m, -5.3, z], [0, 1, 0], 9)).filter(Boolean).map((h) => ({ p: headPlace.p(h.p), n: headPlace.n(h.n) }));
    if (hits.length > 1) vein(S, `face crack ${m}.${i}`, hits, { ...o, skin: headSkin });
  });
  const webBack = (m, o) => [[[0.4, 3.0], [1.6, 2.0], [1.2, 0.4], [2.2, -0.8]], [[1.6, 2.0], [3.0, 2.2]]].forEach((q, i) => {
    const hits = q.map(([x, z]) => hit(f0, [x * m, 5.1, z], [0, -1, 0], 9)).filter(Boolean).map((h) => ({ p: headPlace.p(h.p), n: headPlace.n(h.n) }));
    if (hits.length > 1) vein(S, `nape crack ${m}.${i}`, hits, { ...o, skin: headSkin });
  });
  const c = { w: 0.17, m: 'crack', glow: 0.5, ...opts.crack }; web(-1, c); webBack(-1, c);
  if (opts.riftIce) { const r = { m: 'rift', w: 0.14, glow: 0.4, lift: 0.1, ...opts.riftIce }; web(1, r); webBack(1, r); }
  for (const s of ['L', 'R']) {
    const e = field([0.2, -5.0, -1.3], [3.9, -1.2, 1.5], 0.08);
    e.add(ell([1.26, 0.5, 0.38], sub(EYE, mul(eyeAxes[1], -0.16)), eyeAxes));
    S.surface(`eye ${s}`, e, {
      place: s === 'L' ? headPlace : placeAt(HEAD.at, [mul(HB[0], -1), HB[1], HB[2]], HEAD.k), skin: () => [[`eye${s}`, 1]], tris: 120, ao: 0,
      paint: (p) => {
        const q = sub(p, EYE); const a = dot(eyeAxes[0], q); const b = dot(eyeAxes[2], q);
        if (s === 'R' || opts.blank) return { m: s === 'R' ? 'eyeF' : 'eyeI', s: 1 - 0.8 * Math.hypot(a / 1.2, b / 0.42) ** 2, glow: 0.8 };
        return Math.hypot((a + 0.25) / 0.36, b / 0.5) < 1 ? { m: 'eyeI', s: 0.12 - 0.2 * b, glow: 0.2 } : { m: 'eyeI', s: 0.96, glow: 0.4 };
      },
    });
  }
  // the fire side's horn: out, up and curling in over the crown of flame
  const H = (l) => l.map((p) => headPlace.p(p));
  S.sweep('horn', {
    pts: H([[-2.9, 0.5, 1.6], [-4.9, 0.5, 2.9], [-5.6, 0.4, 5.2], [-4.6, 0.2, 7.4], [-2.9, 0.0, 8.5 + (opts.horn ?? 0)]]), seg: 18, sides: 10, up: headPlace.n([0, -1, 0.1]), skin: headSkin, ao: 0.4,
    width: (t) => 1.75 * clamp(1 - t) ** 0.62 * mix(0.85, 1, ss(0, 0.2, t)) + 0.03, thick: (t) => 1.35 * clamp(1 - t) ** 0.62 + 0.03, bump: (t, a) => 0.045 * Math.sin(t * 40 + Math.cos(a) * 2),
    paint: ({ t, side: x }) => ({ m: opts.hornRamp ?? 'lava', s: 0.62 - 0.4 * t + 0.16 * Math.sin(t * 40) * (1 - t) - 0.18 * x }),
  });
}

function tail(S, { opts, R }) {
  const at = mark(S); const N = 26; const cut = 0.7;
  const pts = Array.from({ length: 9 }, (_, i) => tailAt(mix(0, cut, i / 8)));
  S.sweep('ice tail', { pts, seg: N, sides: 9, weave: true, up: [0, 0.4, 1], width: (t) => tailR(t * cut) * (1 + 0.05 * Math.sin(t * N * 2.4)), paint: ({ n }) => ({ m: 'ice', s: 0.72 + 0.06 * n[2] }), skin: (p, { t }) => chainW('tail', TAIL_JOINTS, 'body', t * cut) });
  facet(S, at, R);
  const end = Array.from({ length: 6 }, (_, i) => tailAt(mix(cut - 0.015, 1, i / 5)));
  S.sweep('fire tail', {
    pts: end, seg: 12, sides: 10, up: [0, 0.4, 1], width: (t) => tailR(mix(cut, 1, t)) * (1 + 0.1 * ss(0.12, 0, t)), ao: 0.4,
    paint: ({ t, a }) => ({ m: t < 0.05 ? 'seam' : 'lava', s: t < 0.05 ? 0.6 : 0.5 + 0.14 * Math.sin(a * 3 + t * 14), glow: t < 0.05 ? 0.5 : 0 }), skin: (p, { t }) => chainW('tail', TAIL_JOINTS, 'body', mix(cut, 1, t)),
  });
  const on = (u, a) => { const c = tailAt(u); const T = unit(sub(tailAt(Math.min(1, u + 0.01)), tailAt(u - 0.01))); const X = across([0, 0.4, 1], T); const n = add(mul(X, Math.cos(a)), mul(cross(T, X), Math.sin(a))); return { p: add(c, mul(n, tailR(u))), n }; };
  for (const a0 of [0.4, 2.6, 4.6]) vein(S, `tail crack ${a0}`, [0, 1, 2, 3, 4].map((i) => on(mix(0.73, 0.98, i / 4), a0 + (i % 2 ? 0.5 : -0.3))), { m: 'crack', w: 0.16, glow: 0.5, ...opts.crack, skin: (p, { t }) => chainW('tail', TAIL_JOINTS, 'body', mix(0.73, 0.98, t)) });
  if (opts.riftIce) for (const a0 of [0.2, 2.2, 4.3]) vein(S, `tail rift ${a0}`, Array.from({ length: 9 }, (_, i) => on(mix(0.06, 0.69, i / 8), a0 + (i % 2 ? 0.55 : -0.35))), { m: 'rift', w: 0.15, glow: 0.4, lift: 0.1, ...opts.riftIce, skin: (p, { t }) => chainW('tail', TAIL_JOINTS, 'body', mix(0.06, 0.69, t)) });
  // small shards ride the top of it
  for (let i = 0; i < 6; i++) { const u = mix(0.1, 0.62, i / 5); const q = on(u, (i % 2 ? 0.35 : -0.35)); shard(S, `tail ice ${i}`, { at: add(q.p, mul(q.n, -0.3)), dir: add(q.n, mul(unit(sub(tailAt(u + 0.02), tailAt(u))), 0.8)), out: [0, 1, 0], L: 2.0 + 0.4 * (i % 2), W: 0.55, skin: () => chainW('tail', TAIL_JOINTS, 'body', u) }, R); }
}

/** The ring round its neck: copper and running on the fire side, iron on the other, hung with ice. */
function collar(S, { opts, R }) {
  if (opts.ring === false) return;
  const C = [0, -0.35, 27.7]; const rad = 3.05; const skin = () => [['chest', 0.75], ['head', 0.25]];
  const at = (a, r = rad, z = 0) => [C[0] + Math.sin(a) * r, C[1] - Math.cos(a) * r * 0.92, C[2] + z - 0.35 * Math.cos(a) + 0.16 * Math.sin(a * 2)];
  const mat = (a) => { return opts.ringRamp ?? (Math.sin(a) < -0.05 ? 'copper' : 'steel'); };
  const pts = Array.from({ length: 25 }, (_, i) => at((i / 24) * Math.PI * 2 + Math.PI));
  S.sweep('ring', {
    pts, seg: 40, sides: 8, caps: false, bump: (t, a) => 0.14 * Math.sin(t * 73) * Math.sin(t * 29 + a), up: (t) => { const a = t * Math.PI * 2 + Math.PI; return [Math.sin(a), -Math.cos(a), 0]; }, width: () => 0.8, thick: () => 0.58, skin, ao: 0.5, whole: true,
    paint: ({ t, top, side: x }) => ({ m: mat(t * Math.PI * 2 + Math.PI), s: 0.52 + 0.24 * top - 0.12 * x + 0.12 * Math.sin(t * 60), glow: 0 }),
  });
  if (opts.ringRamp || opts.drips === false) return;
  for (const [a, L, W] of [[-0.45, 1.9, 0.34], [-0.85, 2.6, 0.4], [-1.3, 1.5, 0.32], [-1.75, 2.0, 0.32]]) {                      // it runs
    const p = at(a, rad + 0.28, -0.35);
    S.sweep(`drip ${a}`, { pts: [p, add(p, [0, 0, -L * 0.5]), add(p, [0, 0.12, -L])], seg: 6, sides: 6, up: [Math.sin(a), -Math.cos(a), 0], width: (t) => W * (t < 0.7 ? mix(1, 0.55, t / 0.7) : mix(0.55, 0.95, ss(0.7, 0.85, t)) * Math.sqrt(clamp(1 - ((t - 0.7) / 0.3) ** 4)) + 0.01), paint: ({ t }) => ({ m: 'copper', s: 0.5 + 0.35 * t }), skin });
  }
  for (const [a, L] of [[0.3, 2.0], [0.62, 1.4], [0.95, 2.3], [1.3, 1.3]]) shard(S, `ring ice ${a}`, { at: at(a, rad + 0.2, -0.25), dir: [Math.sin(a) * 0.12, -0.1, -1], out: [Math.sin(a), -Math.cos(a), 0], L, W: 0.36, n: 4, girdle: 0.12, skin, tone: 0.12 }, R);
}

function shards(S, { R, jit, opts }) {
  const put = (name, list, base, skin) => list.forEach(([p, d, L, W], i) => shard(S, `${name} ${i}`, { at: base(p), dir: name === 'crest' ? headPlace.n(unit(d)) : d, out: [0.3, -1, 0], L: L * (opts.shards ?? 1) * (1 + jit(0.06)), W, flat: 0.62, tone: 0.06, skin }, R));
  put('crest', [
    [[2.4, -0.2, 2.6], [0.82, 0.12, 1], 7.6, 1.35], [[3.3, 0.0, 1.6], [1, 0.2, 0.42], 5.6, 1.15], [[1.6, 0.4, 3.2], [0.42, 0.25, 1], 5.0, 1.1], [[3.4, 0.3, 0.3], [1, 0.35, -0.02], 4.0, 0.95],
    [[2.4, 1.8, 2.4], [0.7, 0.75, 0.8], 5.4, 1.15], [[3.0, 1.9, 1.0], [0.9, 0.9, 0.2], 4.2, 1.0], [[1.1, 2.4, 2.8], [0.3, 0.8, 0.9], 4.4, 1.05], [[2.2, 2.8, 0.2], [0.55, 1, -0.05], 3.4, 0.9],
  ], (p) => headPlace.p(p), headSkin);
  put('shoulder', [[[0.6, -0.2, 1.0], [0.72, -0.1, 1], 5.0, 1.15], [[1.2, 0.2, 0.4], [1, 0.15, 0.55], 4.0, 1.05], [[0.2, 0.8, 1.0], [0.5, 0.55, 1], 3.9, 1.0], [[1.3, -0.2, -0.6], [1, 0, 0.05], 2.7, 0.8]], (p) => add(J.shoulder.L, p), () => [['armL', 1]]);
  const E = J.elbow.L; const W = J.wrist.L;
  put('forearm', [[0.05, [1, 0.25, 1.1], 4.4, 1.0], [0.3, [1, 0.0, 0.9], 4.9, 1.05], [0.56, [1, -0.15, 0.7], 4.2, 0.95], [0.8, [1, 0.1, 0.5], 3.0, 0.8], [0.25, [0.6, 0.9, 0.9], 3.6, 0.85], [0.6, [0.6, 0.9, 0.7], 3.0, 0.75]].map(([t, d, L, w]) => [add(lerp3(E, W, t), mul(unit(d), 0.5)), d, L, w]), (p) => p, () => [['foreL', 1]]);
  put('knee', [[add(J.knee.L, [0.8, 0.9, 0.3]), [0.6, 1, 0.75], 2.8, 0.75], [add(J.ankle.L, [0.4, 0.5, 0.6]), [0.4, 1, 0.7], 2.2, 0.6]], (p) => p, (p) => (p[2] > 7.5 ? [['shinL', 1]] : [['footL', 0.4], ['shinL', 0.6]]));
}

function fires(S, { opts, R }) {
  const k = opts.fires ?? 1;
  fire(S, 'hand flame', { at: add(J.flameH, [0, 0, -0.4]), H: 6.6 * k, W: 1.75 * k, n: 7, spread: 0.32, joint: (p, { t }) => { const u = ss(0.25, 0.9, t); return [['flameH', 1 - u], ['flameH2', u]]; }, R });
  fire(S, 'crown', { at: J.crown, up: [0.1, 0.05, 1], H: 6.0 * k, W: 1.6 * k, n: 6, spread: 0.5, joint: 'crown', R });
  fire(S, 'shoulder flame', { at: J.flameS, up: [-0.35, 0.25, 1], H: 5.4 * k, W: 1.45 * k, n: 6, spread: 0.45, joint: 'flameS', R });
  const F = (t) => lerp3(J.elbow.R, J.wrist.R, t);
  [[0.0, [-0.35, 0.7, -1], 5.8], [0.34, [-1, 0.55, -0.6], 5.2], [0.66, [-1, 0.5, -0.1], 4.0], [0.0, [0.5, 1, -0.25], 4.4]].forEach(([t, d, H], i) => fire(S, `arm flame ${i}`, { at: add(F(t), mul(unit(d), 0.7)), up: d, H: H * k, W: 1.35 * k, n: 4, spread: 0.5, joint: 'flameF', R }));
  fire(S, 'tail flame', { at: add(J.flameT, [0, 0, -0.5]), up: [-0.22, 0, 1], H: 8.2 * k, W: 2.0 * k, n: 8, spread: 0.42, joint: 'flameT', R });
}
export { cracks, hit, vein };
