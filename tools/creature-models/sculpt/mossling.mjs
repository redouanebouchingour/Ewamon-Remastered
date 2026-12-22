// Mossling (Grass / Earth, first of Verdatide's line): a sleepy little tortoise with a garden on its back. Sculpted, not a scad.
//
// From the sprite: a high domed shell of deep green plates, cushions of light moss on the upper half of each and all over the top, a ring of rim plates that
// rises like a hood over the neck, seedlings with two leaves standing up all over it; a big round olive head with darker blotches on the crown, two
// large cream eyes half shut under heavy lids, brown irises, a long flat mouth with a point in the middle; a pair of leaves behind each cheek; thick
// legs ending in mud, blotches higher up, pale claws; a plastron like old wood; a stub of a tail. The pebbles and clods round it are scenery.
// The stance is the game's: facing -Y, looking straight ahead on four feet.
import { DEG, across, add, cone, cross, ell, field, mix, mul, rbox, rng, sculpture, ss, sub, unit } from '../src/sculpt.mjs';
import { disk, line } from './glowtent.mjs';
import { SIDES, leaf, sideOf, skinBy, snap } from './lib/kit.mjs';
import { glassEye, openMouth } from './lib/kit2.mjs';
import { eyeOn, skinOf } from './lib/skin.mjs';
import { frameOf, veinLeaf } from './snapling.mjs';

export const RAMPS = {
  shell: [[0, '#101c10'], [0.2, '#24381a'], [0.42, '#3c5a28'], [0.62, '#567834'], [0.82, '#7a9848'], [1, '#a8c06a']],
  moss: [[0, '#36521a'], [0.25, '#587824'], [0.5, '#86a034'], [0.72, '#acc04a'], [0.88, '#ccd86a'], [1, '#ecf09c']],
  skin: [[0, '#26341a'], [0.25, '#46582a'], [0.5, '#6e8438'], [0.72, '#8ea64c'], [0.88, '#acc068'], [1, '#d2de96']],
  mud: [[0, '#2a160a'], [0.3, '#4e2e16'], [0.6, '#7a4e28'], [0.85, '#a4743e'], [1, '#cca068']],
  wood: [[0, '#34200e'], [0.3, '#644222'], [0.6, '#966c3c'], [0.85, '#c09458'], [1, '#e4c088']],
  leaf: [[0, '#1c3a18'], [0.25, '#345e24'], [0.5, '#54862e'], [0.75, '#80ac40'], [1, '#b8d868']],
  claw: [[0, '#a08458'], [0.5, '#e4ccA0'], [1, '#fff6dc']],
  ink: [[0, '#0c1408'], [0.6, '#1e2c14'], [1, '#46582e']],
  eye: [[0, '#1c0e06'], [0.35, '#4a2a12'], [0.65, '#7e5026'], [1, '#c08c4c']],
  white: [[0, '#b89c6c'], [0.5, '#f0dcb0'], [1, '#fff8e2']],
  mouth: [[0, '#2c0c10'], [0.5, '#8c3a3c'], [1, '#e48c80']], tongue: [[0, '#8c3038'], [0.6, '#dc6c6c'], [1, '#ffaca0']],
};

// ---- what Verdatide borrows ----------------------------------------------------------------------------------------------

/**
 * A tortoise's shell: a dome of `r` round `c`, rim plates flaring out by `flare` and rising by `hood` over the neck, scutes grown round `seeds` [x, y] on the dome (both sides if
 * x > 0). plate(p) says how far a point lies from its plate's edge, which plate, and how high on it (-1 its lower end .. 1 the upper).
 */
export function shellOf({ c, r: [rx, ry, rz], flare = 1.9, thick = 3.4, hood = 3, hoodW = 6.4, seeds, rims = 20, rimZ = 3.2, puff = 0.55 }) {
  const dome = ell([rx, ry, rz], c); const rim = ell([rx + flare, ry + flare, thick], c); const lift = (x, y) => hood * Math.exp(-((x / hoodW) ** 2)) * ss(c[1] - ry * 0.45, c[1] - ry * 0.95, y);
  const S3 = seeds.flatMap(([x, y, w = 0]) => (x > 0.01 ? [[x, y, w], [-x, y, w]] : [[x, y, w]])).map(([x, y, w]) => { const q = 1 - (x / rx) ** 2 - ((y - c[1]) / ry) ** 2; return { p: [x, y, c[2] + rz * Math.sqrt(Math.max(0.02, q))], w }; });
  const plate = (p) => {
    const top = c[2] + rimZ + lift(p[0], p[1]); const a = Math.atan2(p[0], -(p[1] - c[1])) / (Math.PI * 2); const g = Math.hypot(p[0], p[1] - c[1]) * Math.PI * 2 / rims;
    if (p[2] < top) { const v = a * rims + 0.5; const q = Math.abs(v - Math.round(v)); return { edge: Math.min(q * g, top - p[2] + 0.1), id: 100 + Math.floor(v + rims), up: (p[2] - top + 3) / 3, rim: true }; }
    let d1 = 99; let d2 = 99; let id = 0; S3.forEach((s, i) => { const d = Math.hypot(p[0] - s.p[0], p[1] - s.p[1], (p[2] - s.p[2]) * 0.9) - s.w; if (d < d1) { d2 = d1; d1 = d; id = i; } else if (d < d2) d2 = d; });
    return { edge: Math.min((d2 - d1) * 0.55, p[2] - top), id, up: (p[2] - S3[id].p[2]) / 4 };
  };
  return {
    plate, lift, seeds: S3,
    /** The solid shell with its grooves; `open` primitives are cut out of it (the neck). */
    field(h, open = []) {
      const f = field([c[0] - rx - flare - 1.4, c[1] - ry - flare - 1.4, c[2] - thick - 1.4], [c[0] + rx + flare + 1.4, c[1] + ry + flare + 1.4, c[2] + rz + 2], h);
      f.add({ lo: dome.lo, hi: [dome.hi[0], dome.hi[1], dome.hi[2] + 0.1], d: (x, y, z) => Math.max(dome.d(x, y, z), c[2] - 1 - z) }); f.add({ lo: [rim.lo[0], rim.lo[1], rim.lo[2]], hi: [rim.hi[0], rim.hi[1], rim.hi[2] + hood], d: (x, y, z) => rim.d(x, y, z - lift(x, y)) }, 0.9);
      f.warp(f.lo, f.hi, (x, y, z) => { const { edge, rim: m } = plate([x, y, z]); return z < c[2] - 1.6 ? 0 : (m ? 0.8 : 1) * puff * (ss(0, 1.5, edge) - 0.75); });
      for (const [q, k] of open) f.sub(q, k); return f;
    },
  };
}
/** A cushion growing on a field: it stands `th` off the skin inside `sd` < 0 and rolls down to it at the edge, lumpy by `bump(x, y, z)`. */
export function cushion(S, name, f, lo, hi, sd, { h = 0.3, th = 0.6, roll = 1.2, bump = () => 0, ...o }) {
  const g = field(lo, hi, h); let i = 0; const [nx, ny, nz] = g.n;
  for (let c = 0; c < nz; c++) for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++, i++) { const p = [lo[0] + a * h, lo[1] + b * h, lo[2] + c * h]; const d = f.at(...p); if (d > 3 || d < -2) { g.v[i] = d < 0 ? Math.max(d, sd(p)) : d; continue; } const e = sd(p); g.v[i] = Math.max(d - 0.04 - (th + bump(...p)) * Math.sqrt(ss(0, -roll, e)), e); }
  S.surface(name, g, { ao: 0.35, error: 0.02, colour: 1, keep: (p) => f.at(...p) > 0.01, ...o });
}
/** Soft noise from a few sines, about -1 .. 1. */
export const soft = (x, y, z, k = 1) => (Math.sin(x * 1.3 * k + 1.7 * Math.sin(y * 0.9 * k)) + Math.sin(y * 1.5 * k + 1.3 * Math.sin(z * 1.1 * k + 2)) + Math.sin(z * 1.7 * k + 1.5 * Math.sin(x * 0.8 * k + 1))) / 3;
/** A seedling: a stalk and two leaves standing off it. */
export function sprout(S, name, { at, up, H = 2.6, L = 2.8, W = 1.1, turn = 0, skin, tone = 0, m = 'leaf' }) {
  const U = unit(up); const x = across([Math.cos(turn), Math.sin(turn), 0], U); const top = add(at, mul(U, H));
  S.sweep(`${name} stalk`, { pts: [sub(at, mul(U, 0.4)), add(at, add(mul(U, H * 0.5), mul(x, 0.18))), top], seg: 3, sides: 5, up: x, caps: false, ao: 0.3, width: (t) => 0.3 - 0.1 * t, paint: ({ t }) => ({ m, s: 0.42 + 0.2 * t + tone }), skin });
  for (const o of [1, -1]) { const d = unit(add(mul(x, o), mul(U, 0.62))); leaf(S, `${name} leaf ${o}`, { root: top, tip: add(top, mul(d, L * (o > 0 ? 1 : 0.88))), W, bow: mul(U, 0.32 * L * 0.5), face: unit(add(mul(U, 1), mul(x, -o * 0.5))), m, seg: 5, tone: 0.1 + tone, skin }); }
}
/** Blades of grass off one root. */
export function grass(S, name, R, { at, up, n = 4, H = 2.4, W = 0.34, m = 'moss', tone = 0, skin, spread = 0.55 }) {
  const U = unit(up); const x = across([1, 0.2, 0], U); const y = cross(U, x); const a0 = R() * 6;
  for (let i = 0; i < n; i++) { const a = a0 + (i / n) * Math.PI * 2; const o = add(mul(x, Math.cos(a)), mul(y, Math.sin(a))); const h = H * (0.7 + 0.5 * R()); const b = add(at, mul(o, 0.22)); S.sweep(`${name} ${i}`, { pts: [sub(b, mul(U, 0.3)), add(b, add(mul(U, h * 0.55), mul(o, h * spread * 0.25))), add(b, add(mul(U, h), mul(o, h * spread)))], seg: 3, sides: 4, up: o, round: 0.3, caps: false, ao: 0.25, width: (t) => W * (1 - t ** 1.6) + 0.02, thick: 0.1, paint: ({ t }) => ({ m, s: 0.4 + 0.4 * t + tone }), skin }); }
}
/** The skin straight above (x, y) on a field, and the way out there. */
export function onTop(f, x, y, z = f.hi[2] - 0.6) { const p = [x, y, z]; for (let i = 0; i < 400 && f.at(...p) > 0.01; i++) p[2] -= Math.min(0.3, Math.max(0.02, f.at(...p) * 0.6)); return { p, n: f.grad(...p, 1) }; }

// ==== Mossling ============================================================================================================

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const limb = (n, [hx, hy, hz], [kx, ky, kz], [ax, ay, az]) => { const o = n[1] === 'L' ? 1 : -1; const d = { FL: -0.6, FR: 0.6, BL: 0.6, BR: -0.6 }[n]; return [n, { hip: [o * hx, hy, hz], knee: [o * kx, ky + d * 0.4, kz], ankle: [o * ax, ay + d, az] }]; };
export const LEG = Object.fromEntries([...['FL', 'FR'].map((n) => limb(n, [9.4, -7.4, 8.8], [13.0, -8.8, 6.2], [14.2, -10.4, 3.0])), ...['BL', 'BR'].map((n) => limb(n, [9.2, 13.0, 8.6], [12.4, 13.8, 5.9], [13.2, 15.4, 2.9]))]);
export const PIVOT = [0, 3.4, 12];
export const SHELL = shellOf({ c: [0, 3.4, 12.2], r: [15.8, 16.4, 16.2], flare: 1.3, thick: 4.3, rimZ: 3.7, rims: 18, hood: 3.4, hoodW: 7.4, puff: 0.7, seeds: [[0, -8.4, 1.0], [0, 0.6, 1.0], [0, 9.6, 1.0], [0, 16.6, 0.2], [9.4, -7.6, 0.2], [11.0, 1.8, 0.4], [9.6, 11.2, 0.2]] });
const HEAD = [[ell([7.3, 6.4, 6.3], [0, -18.2, 14.4]), 0], [ell([6.6, 4.8, 3.9], [0, -20.6, 11.8]), 2.4], [ell([3.9, 2.4, 2.3], [0, -24.0, 11.7]), 2.0]]; const skull = skinOf(HEAD);
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeOn(skull.front(sideOf(s) * 4.1, 14.9, -0.15, -34), sideOf(s), 0, 0.5)]));
const lipZ = (x) => 10.5 - 0.5 * Math.max(0, 1 - Math.abs(x) / 1.1) - 0.018 * x * x;
export const JAW = { hinge: [-18.4, 10.0], open: 24 };
export const J = { body: [0, 3.4, 12], head: [0, -12.0, 12.2], jaw: [0, ...JAW.hinge], garden: [0, 3.4, 26], eye: { L: EYES.L.at, R: EYES.R.at }, leaf: { L: [6.8, -17.0, 12.8], R: [-6.8, -17.0, 12.8] } };
const BONES = [['body', ell([10.6, 13.6, 3.6], [0, 3.4, 9.4])], ['head', ell([6, 5.4, 5.4], [0, -17.8, 13.4])], ...Object.entries(LEG).flatMap(([n, l]) => [[`leg${n}`, cone(l.hip, l.knee, 3.4, 3.0)], [`shin${n}`, cone(l.knee, l.ankle, 2.9, 2.6)], [`foot${n}`, cone(add(l.ankle, [0, 0, -1.0]), add(l.ankle, [0, -2, -1.8]), 2.7, 2.4)]])];
const bodyW = skinBy(BONES, 3.0); const B = () => [['body', 1]];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(303);
  const f = shell(S, R); body(S); head(S); garden(S, f, R);
  return S.finish({ aoGain: 0.55, lift: 0.14, cull: 0.003 });
}

function shell(S) {
  const f = SHELL.field(0.36, [[ell([8.2, 9.4, 6.4], [0, -14.4, 10.6]), 0.8]]);
  S.surface('shell', f, {
    tris: 6200, crease: 1.0, ao: 0.45, whole: true, colour: 1.8, skin: B,
    paint: (p, n, { cav }) => {
      if (p[2] < 8.9 || (Math.hypot(p[0] / 8.3, (p[1] + 14.4) / 9.5, (p[2] - 10.6) / 6.5) < 1.05 && n[2] < 0.2)) return { m: 'shell', s: 0.12 };
      const { edge, id, rim } = SHELL.plate(p); const e = ss(0.12, 0.62, edge);
      return { m: 'shell', s: mix(0.04, (rim ? 0.6 : 0.52) + 0.05 * Math.sin(id * 2.7) + 0.12 * n[2] + 0.05 * soft(...p, 1.1), e) - 0.25 * cav };
    },
  });
  // the moss: all over the crown, and a cushion on the upper half of every plate
  const sd = ([x, y, z]) => { const q = SHELL.plate([x, y, z]); if (q.rim) return 2; const crown = 25.2 - z + 1.5 * soft(x, y, z, 0.8) + 0.05 * (y - 3); const m = SHELL.seeds[q.id]; const c = add(m.p, [m.p[0] * 0.02, 0, 1.2]); const own = Math.max(Math.hypot(x - c[0], y - c[1], (z - c[2]) * 0.9) - 4.0 - 0.9 * soft(x + q.id * 3, y, z, 1.1), 0.5 - q.edge); return Math.min(crown, own); };
  cushion(S, 'moss', f, [-16.8, -14.6, 15], [16.8, 21, 30.6], sd, { h: 0.36, th: 0.7, roll: 1.3, bump: (x, y, z) => 0.14 * soft(x, y, z, 1.9) + 0.13 * soft(x, y, z, 3.6), tris: 5400, crease: 0.9, skin: B, paint: (p, n, { cav, ridge }) => ({ m: 'moss', s: 0.52 + 0.16 * n[2] + 0.12 * soft(...p, 1.1) + 0.14 * Math.sign(soft(...p, 3.4)) * ss(0.1, 0.4, Math.abs(soft(...p, 3.4))) - 0.5 * cav + 0.2 * (ridge - 0.25) }) });
  // the plastron: old wood
  const g = field([-14.4, -14.4, 3.6], [14.4, 21.4, 12.6], 0.34); g.add(ell([12.8, 16.2, 4.2], [0, 3.4, 8.9])); g.sub(rbox([16, 20, 2], [0, 3, 3.2], 0.1), 0.5); g.warp(g.lo, g.hi, (x, y, z) => 0.16 * Math.sin(z * 4.2 + 0.7 * Math.sin(x * 0.7 + y * 0.5)));
  S.surface('plastron', g, { tris: 900, crease: 0.7, ao: 0.4, skin: B, paint: (p, n, { cav }) => ({ m: 'wood', s: 0.52 + 0.16 * Math.sin(p[2] * 4.2 + 0.7 * Math.sin(p[0] * 0.7 + p[1] * 0.5)) - 0.4 * cav + 0.1 * n[2] }) });
  return f;
}

function body(S) {
  const f = field([-19.4, -17.4, -0.4], [19.4, 25, 18.6], 0.34);
  f.add(ell([10.4, 13.0, 3.2], [0, 3.4, 10.0])); f.add(cone([0, -5, 11.0], [0, -14.8, 12.2], 5.2, 4.9), 1.6); f.add(cone([0, 16, 9.4], [0, 22.8, 6.6], 2.7, 0.8), 1.2);
  for (const [n, l] of Object.entries(LEG)) {
    const o = n[1] === 'L' ? 1 : -1; const F = n[0] === 'F'; f.add(cone(l.hip, l.knee, 4.0, 3.5), 1.4); f.add(cone(l.knee, l.ankle, 3.4, 2.9), 1.2);
    const t = o * (F ? 24 : 34) * DEG; const dir = [Math.sin(t), -Math.cos(t), 0]; const sd = [Math.cos(t), Math.sin(t), 0]; f.add(ell([3.3, 3.8, 2.3], add([l.ankle[0], l.ankle[1], 1.9], mul(dir, 1.0)), [sd, mul(dir, -1), [0, 0, 1]]), 1.0);
  }
  f.sub(rbox([24, 26, 3], [0, 3, -3], 0.05), 0.4);
  const mudZ = (p) => 4.3 + 0.9 * Math.sin(p[0] * 1.9 + p[1] * 0.8) + 0.6 * Math.sin(p[1] * 2.6 + 1);
  S.surface('body', f, {
    tris: 3800, crease: 1.4, ao: 0.45, whole: true, colour: 2.2, error: 0.03, skin: (p) => { const w = bodyW(p); return w; },
    paint: (p, n, { cav }) => { const leg = Math.abs(p[0]) > 7; if (leg && p[2] < mudZ(p)) return { m: 'mud', s: 0.5 + 0.16 * n[2] - 0.4 * cav + 0.1 * soft(...p, 1.6) }; const blot = leg && p[2] < 9 && soft(p[0] * 1.2, p[1] * 1.2, p[2] * 1.3, 1.25) > 0.34; return blot ? { m: 'mud', s: 0.6 } : { m: 'skin', s: 0.54 + 0.14 * n[2] - 0.5 * cav + 0.05 * soft(...p, 1.2) - 0.12 * ss(-0.1, -0.9, n[2]) }; },
  });
  // pale claws, three to a foot
  for (const [n, l] of Object.entries(LEG)) { const o = n[1] === 'L' ? 1 : -1; const t = o * (n[0] === 'F' ? 24 : 34) * DEG; for (const i of [-1, 0, 1]) { const a = t + i * 0.42; const d = [Math.sin(a), -Math.cos(a), 0]; const q = add([l.ankle[0], l.ankle[1], 1.15], add(mul([Math.sin(t), -Math.cos(t), 0], 1.0), mul(d, 3.3))); S.sweep(`claw ${n}${i}`, { pts: [sub(q, mul(d, 0.8)), add(q, mul(d, 0.5)), add(q, add(mul(d, 1.35), [0, 0, -0.6]))], seg: 4, sides: 6, up: [0, 0, 1], caps: false, ao: 0.2, width: (u) => 0.72 * (1 - 0.9 * u ** 1.5), paint: ({ t: u, top }) => ({ m: 'claw', s: 0.5 + 0.35 * u + 0.12 * top }), skin: () => [[`foot${n}`, 1]] }); } }
}

function head(S) {
  const I = frameOf([0, 0, 0], [[1, 0, 0], [0, 1, 0], [0, 0, 1]]); const on = () => [['head', 1]]; const look = !!process.env.LOOK;
  const f = field([-9.2, -28, 5.2], [9.2, -9, 22.6], 0.21); for (const [q, k] of HEAD) f.add(q, k); f.add(cone([0, -12.4, 12.2], [0, -16.6, 12.6], 4.9, 5.2), 1.6);
  // heavy lids: a hood of skin over the upper half of each eye, a pouch below
  for (const s of SIDES) { const E = EYES[s]; const z = E.axes[2]; const lid = ell([3.2, 1.85, 2.9], E.at, E.axes); f.add({ ...lid, d: (x, y, q) => Math.max(lid.d(x, y, q), 0.42 - ((x - E.at[0]) * z[0] + (y - E.at[1]) * z[1] + (q - E.at[2]) * z[2])) }, 0.3); f.add(ell([2.95, 0.75, 2.7], E.at, E.axes), 0.6); }
  const M = openMouth(f, { ...JAW, lip: lipZ, w: 5.6, yc: -21.0, yb: -19.8, dome: [0.9, 0.9], wall: 0.75 });
  S.surface('head', f, {
    tris: 4200, crease: 1.1, ao: 0.32, colour: 1.4, error: 0.025, whole: true, skin: M.weights,
    paint: (p, n, { cav, ridge }) => { const ins = M.inside(p); if (ins) return ins; const lid = SIDES.some((s) => { const [x, , z] = frameOf(EYES[s].at, EYES[s].axes).back(p); return Math.hypot(x / 3.3, z / 3.05) < 1 && z > 0.3; }); return { m: 'skin', s: (lid ? 0.5 : 0.66) + 0.12 * n[2] - 0.45 * cav + 0.12 * (ridge - 0.25) - 0.24 * ss(-0.1, -0.9, n[2]) + 0.03 * soft(...p, 1.4) }; },
  });
  M.fill(S, I, 1, { tongueAt: [0, -22.3, 9.3], tongueR: [2.5, 2.6, 0.5], teeth: [], lip: lipZ }); M.seam(S, I, { reach: 5.2, lip: lipZ, w: 0.17, y: -24 });
  for (const o of [1, -1]) disk(S, `nostril ${o}`, f, { at: [o * 1.0, -26.2, 12.7], r: [0.26, 0.4], n: 10, rows: 1, lift: 0.04, skin: on, bands: [[1, 'ink', 0.4]] });
  // blotches on the crown
  for (const [i, [x, y, z, a, b, r]] of [[0.5, -20.8, 21.2, 2.4, 1.8, 0.4], [-3.8, -19.2, 20.8, 1.9, 1.4, 1.9], [4.2, -18.4, 20.8, 1.7, 1.3, 2.6], [-0.8, -16.6, 21.4, 1.9, 1.5, 4.0], [-1.6, -23.6, 18.6, 1.1, 0.75, 0.9], [1.7, -23.2, 19.2, 0.8, 0.65, 5.0]].entries()) disk(S, `blotch ${i}`, f, { at: [x, y, z], up: [0, 1, 0.3], r: [a, b], n: 18, rows: 3, lift: 0.13, shape: (g) => 1 + 0.16 * Math.sin(3 * g + r) + 0.1 * Math.sin(5 * g + 2 * r), skin: on, bands: [[1, 'skin', 0.36]] });
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s); const place = frameOf(E.at, E.axes);
    glassEye(S, `eye ${s}`, E, o, { r: [2.75, 2.5], depth: 1.45, joint: `eye${s}`, k: 0.93, lid: (x) => 0.42 - 0.03 * x, layers: [
      { at: [0, -0.1], r: [2.55, 2.3], m: 'white', s: (x, z) => 0.86 - 0.3 * ss(-0.6, 0.6, z) }, { at: [-0.1 * o, -0.35], r: [1.42, 1.5], m: 'eye', s: 0.12 }, { at: [-0.1 * o, -0.35], r: [1.22, 1.3], m: 'eye', s: (x, z) => 0.42 + 0.4 * ss(0, -1.5, z) }, { at: [-0.1 * o, -0.3], r: [0.66, 0.76], m: 'eye', s: 0.02 }, { at: [-0.6, 0.0], r: [0.3, 0.26], m: 'white', s: 1, glow: 0.3 },
    ] });
    if (!look) { const at = (x, z) => snap(f, place.p([x * o, -1.6, z]), 0.1); line(S, `shut ${s}`, `shut${s}`, [[-2.2, -0.35], [-1.0, -0.75], [0.6, -0.8], [2.3, -0.5]].map(([x, z]) => at(x, z)), 0.3, 'ink', 0.25); line(S, `happy ${s}`, `happy${s}`, [[-2.0, -1.0], [-1.0, 0.0], [0, 0.35], [1.0, 0.0], [2.0, -1.0]].map(([x, z]) => at(x, z)), 0.32, 'ink', 0.25); }
    // the leaves behind the cheeks
    const X = (p) => [o * p[0], p[1], p[2]]; const sk = () => [[`leaf${s}`, 1]]; const root = X([6.6, -17.4, 13.0]);
    veinLeaf(S, `cheek ${s}`, { root, tip: X([13.4, -16.0, 18.6]), W: 2.6, face: unit(X([0.4, -0.85, 0.3])), bow: X([0.2, -0.3, 0.7]), cup: 0.2, n: 5, tone: 0.06, skin: sk });
    veinLeaf(S, `cheek low ${s}`, { root: X([6.7, -17.4, 12.0]), tip: X([12.2, -17.2, 10.6]), W: 1.7, face: unit(X([0.2, -0.9, 0.4])), bow: X([0, -0.2, 0.6]), cup: 0.2, n: 4, tone: 0, skin: sk });
  }
}

function garden(S, f, R) {
  const sway = (at, H) => (p) => { const k = 0.9 * ss(0.4, H + 1.6, p[2] - at[2]); return [['body', 1 - k], ['garden', k]]; }; const jit = (a) => (R() * 2 - 1) * a;
  // seedlings, the tall ones on the crown
  const L = [[-6.4, -4.6, 3.8, 4.8, 1.8, 0.2], [6.2, -3.4, 3.4, 4.2, 1.65, -0.3], [0.8, -9.8, 2.8, 3.6, 1.45, 0.1], [12.2, -3.2, 2.6, 3.4, 1.35, 0.9], [-12.4, 0.4, 2.6, 3.3, 1.35, -0.8], [6.4, 9.0, 3.2, 4.0, 1.6, 0.5], [-5.8, 8.4, 3.2, 4.1, 1.6, -0.4], [13.2, 6.6, 2.4, 3.1, 1.25, 1.2], [-12.8, 9.8, 2.4, 3.1, 1.25, -1.2], [0.8, 15.8, 2.8, 3.4, 1.4, 0]];
  L.forEach(([x, y, H, len, W, turn], i) => { const q = onTop(f, x, y); sprout(S, `sprout ${i}`, { at: q.p, up: unit(add(mul(q.n, 0.6), [0, 0, 0.8])), H, L: len, W, turn, tone: jit(0.05), skin: sway(q.p, H) }); });
  // blades of grass between them
  for (const [i, [x, y]] of [[-2.6, -6.2], [3.4, 0.0], [-3.6, 1.6], [2.4, 7.0], [-1.8, 11.2], [8.2, 4.4], [-8.4, 5.6], [8.8, -1.6]].entries()) { const q = onTop(f, x, y); grass(S, `grass ${i}`, R, { at: add(q.p, mul(q.n, 0.4)), up: unit(add(q.n, [0, 0, 0.8])), H: 2.3, tone: 0.06, skin: sway(q.p, 2) }); }
}

export default { build, J };
