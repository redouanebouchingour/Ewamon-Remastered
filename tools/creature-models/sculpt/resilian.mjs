// Resilian (Bug / Nature, first of its line): a dragonfly nymph with a head too big for it. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a leaf-green cap of a head between two huge orange compound eyes that wrap round its sides, a dark little snout; two black feelers with orange
// ends; a green back in plates; six slate legs hooked down to red claws; four diamond leaves for wings, lime inside a jagged crimson border, one pair swept up and
// one out; the abdomen rears up behind in square segments, each with a red square on it, and ends in two stalks with a big white downy leaf on each.
// The stance is the game's: facing -Y, standing on its six claws, the abdomen up like a flag.
//
// The parts (`leg`, `wingBlade`, `segments`, `feeler`, `compound`) also make Resilith, and some of Resilithorn.
import { across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mul, placeAt, rbox, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { ID, lr, on } from './darkone.mjs';
import { SIDES, kit, pastBend, sideOf } from './lib/kit.mjs';
import { eyeFrames } from './lib/kit2.mjs';
import { skinOf } from './lib/skin.mjs';

export const RAMPS = {
  green: [[0, '#1c2210'], [0.25, '#46521e'], [0.5, '#829434'], [0.72, '#b2c64e'], [0.88, '#d0e070'], [1, '#eef6b0']],
  slate: [[0, '#100e16'], [0.3, '#2c2834'], [0.6, '#4a4452'], [1, '#7c7484']],
  crimson: [[0, '#3c0812'], [0.3, '#821c2a'], [0.58, '#c23844'], [0.82, '#e4646a'], [1, '#ffa8a0']],
  claw: [[0, '#4c0810'], [0.35, '#a81a28'], [0.65, '#e23a42'], [1, '#ff8c84']],
  orange: [[0, '#3a1606'], [0.25, '#8c3c0c'], [0.5, '#d06e1c'], [0.75, '#f49c3c'], [1, '#ffd48c']],
  down: [[0, '#7c7880'], [0.35, '#b8b4b8'], [0.65, '#e6e2e0'], [1, '#ffffff']],
  ink: [[0, '#0a0a08'], [0.5, '#22261a'], [1, '#4c523a']],
  white: [[0, '#b0b0a8'], [1, '#ffffff']],
  maw: [[0, '#38080c'], [0.5, '#8c1c20'], [1, '#e0604c']],
};

const HEAD = [[ell([5.6, 5.0, 4.9], [0, -9.0, 11.8]), 0], [ell([3.0, 3.0, 2.4], [0, -12.8, 9.4]), 1.6]];
const skinH = skinOf(HEAD);
const EYE_R = [4.1, 2.3, 4.0];
export const EYES = (() => { const q = skinH.front(4.3, 11.8, 0); return eyeFrames(ID, add(q.p, [0.1, 0.5, 0]), unit([0.72, -0.69, 0.12]), 8); })();
/** The abdomen: segment middles from the thorax up, and half their width. */
export const TAIL = [[0, 5.6, 12.0], [0, 9.4, 14.2], [0.5, 12.2, 17.8], [1.0, 13.6, 22.0], [1.3, 13.8, 26.4], [1.4, 13.2, 30.2]];
const leg3 = (y, r, k = 0) => [[3.4, y * 0.62 + 0.6, 9.6], [8.4 + k, y, 10.4], [r, y * 1.18, 0.3]];
export const LEGS = { 1: leg3(-5.0, 10.4), 2: leg3(0.4, 11.4, 0.4), 3: leg3(6.0, 10.6) };
export const LEG = Object.fromEntries(Object.entries(LEGS).flatMap(([n, p]) => SIDES.map((s) => { const [hip, knee, ankle] = p.map(([x, y, z]) => [x * sideOf(s), y, z]); return [`${n}${s}`, { hip, knee, ankle }]; })));
export const FEELER = [[1.7, -10.4, 16.0], [2.6, -12.0, 19.4], [5.0, -13.0, 22.6], [6.8, -14.6, 23.4]];
export const J = {
  body: [0, 1, 9.6], head: [0, -5.4, 11.4], jaw: [0, -10.6, 8.8], tail: TAIL.slice(0, 5), wing: lr([3.2, 1.6, 13.4]), wing2: lr([3.4, 4.0, 12.4]),
  ant1: lr(FEELER[0]), ant2: lr(FEELER[1]), plume: { L: [2.8, 13.2, 31.2], R: [0, 13.2, 31.2] },
};

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const K = kit(S, RAMPS);
  thorax(S); head(S);
  for (const [n, p] of Object.entries(LEGS)) for (const s of SIDES) leg(S, `${n}${s}`, p.map(([x, y, z]) => [x * sideOf(s), y, z]), { r: [1.35, 1.05, 0.72], claw: 2.6 });
  segments(S, TAIL, { w: [4.0, 3.6, 3.3, 3.1, 2.7], h: [3.5, 3.0, 2.7, 2.5, 2.2], mark: 1.15 });
  // four diamond leaves: a pair swept up and back, a pair out to the sides
  for (const s of SIDES) {
    wingBlade(S, K, `wing ${s}`, { root: J.wing[s], tip: [sideOf(s) * 17.4, 8.4, 32.0], face: [sideOf(s) * -0.5, -1, 0.42], w: 5.6, joint: `wing${s}`, wide: 0.52, belly: 0.9, notch: 0.09 });
    wingBlade(S, K, `wing2 ${s}`, { root: J.wing2[s], tip: [sideOf(s) * 23.0, 8.0, 18.6], face: [sideOf(s) * -0.16, -0.72, 0.85], w: 5.2, joint: `wing2${s}`, wide: 0.5, belly: 0.8, notch: 0.09 });
    feeler(S, `feeler ${s}`, FEELER.map(([x, y, z]) => [x * sideOf(s), y, z]), s); plume(S, s);
  }
  return S.finish({ aoGain: 0.5, lift: 0.13, cull: 0.003 });
}

/** Shading for shell: a light back, dark flanks, a bright edge on every ridge. */
export const shellPaint = (m, more = 0) => (p, n, { cav, ridge }) => ({ m, s: 0.5 + 0.3 * n[2] - 0.55 * cav + 0.4 * (ridge - 0.3) + more });

function thorax(S) {
  const f = field([-6.4, -6, 5.4], [6.4, 9.4, 17.4], 0.22); f.add(ell([4.6, 5.8, 3.9], [0, 0.6, 11.0])); f.add(ell([3.9, 3.6, 3.3], [0, 5.0, 11.8]), 1.2); f.add(cone([0, -3.6, 11.4], [0, -6.4, 11.4], 3.2, 2.8), 1.0);
  // three plates over the back, each sliding under the one before it
  const plate = (y) => { const x = (y + 5.4) / 4.4; return x - Math.floor(x); }; f.warp([-6.4, -5.4, 10], [6.4, 7.8, 17.4], (x, y, z) => 0.42 * ss(0, 0.14, plate(y)) * (1 - 0.9 * plate(y)) * ss(10.6, 12.4, z) - 0.1 * Math.exp(-((x / 0.24) ** 2)) * ss(13, 14, z));
  S.surface('thorax', f, { tris: 1700, crease: 0.8, ao: 0.4, whole: true, skin: on('body'), paint: (p, n, q) => { const u = plate(p[1]); const side = ss(12.4, 10.4, p[2]); return { m: 'green', s: shellPaint('green')(p, n, q).s + 0.05 + 0.12 * ss(1.9, 1.3, Math.abs(p[0])) * ss(13, 14, p[2]) - 0.24 * side - 0.26 * Math.exp(-((Math.min(u, 1 - u) / 0.05) ** 2)) * (1 - side) }; } });
}

function head(S) {
  const f = field([-8.4, -17, 5], [8.4, -3, 18.6], 0.2); for (const [q, k] of HEAD) f.add(q, k);
  for (const s of SIDES) f.add(ell([EYE_R[0] * 1.03, EYE_R[1] * 0.74, EYE_R[2] * 1.03], EYES[s].at, EYES[s].axes), 0.35);
  f.add(both(ell([0.5, 0.5, 0.4], [0.95, -15.2, 10.3])), 0.3); f.sub(both(ell([0.34, 0.6, 0.26], [0.95, -15.8, 10.3])), 0.1);
  f.sub(ell([1.9, 2.8, 0.62], [0, -14.8, 8.0]), 0.2);
  S.surface('head', f, {
    tris: 2100, crease: 0.8, ao: 0.35, whole: true, colour: 1.2, skin: on('head'), paint: (p, n, q) => {
      if (Math.hypot(p[0] / 1.8, (p[2] - 8.0) / 0.62) < 1 && p[1] < -12.6 && n[2] < 0.5) return { m: 'maw', s: 0.3 };
      if (p[1] < -15.0 && Math.hypot((Math.abs(p[0]) - 0.95) / 0.36, (p[2] - 10.3) / 0.28) < 1) return { m: 'ink', s: 0.05 };
      const snout = ss(-12.6, -13.8, p[1]) * ss(11.6, 10.6, p[2]); const stripe = 0.18 * ss(1.5, 0.9, Math.abs(p[0])) * ss(14, 15.6, p[2]);
      return { m: 'green', s: shellPaint('green')(p, n, q).s + 0.1 + stripe - 0.24 * snout - 0.16 * ss(9.6, 7.4, p[2]) };
    },
  });
  const j = field([-3.4, -15.6, 4.8], [3.4, -9, 9.6], 0.17); j.add(ell([2.3, 2.7, 1.2], [0, -12.2, 7.5])); j.sub(ell([1.4, 2.0, 0.55], [0, -12.8, 8.6]), 0.2);
  S.surface('jaw', j, { tris: 420, crease: 0.6, ao: 0.3, whole: true, colour: 1.2, skin: on('jaw'), paint: (p, n, q) => (n[2] > 0.3 && Math.hypot(p[0] / 1.6, (p[1] + 12.8) / 2.3) < 1 ? { m: 'maw', s: 0.55 } : { m: 'green', s: shellPaint('green')(p, n, q).s - 0.12 }) });
  for (const s of SIDES) compound(S, s, EYES[s], EYE_R, { size: 1.75 });
}

/**
 * A compound eye: big amber facets in dark seams, brighter towards the top, a soft dark spot that looks at you and a glint; under it, for when it shuts, the
 * lash line on the lid. Joints eye / shut / happy <s>. `pupil` takes the place of the soft spot: (x, z) => paint or null, x towards the outer corner.
 */
export function compound(S, s, E, [rx, ry, rz], { size = 1.6, pupil = null, tris = 760, m = 'orange', lash = 0.36, look = -0.35, spot = 0.3 }) {
  const o = sideOf(s); const place = placeAt(E.at, E.axes); const f = field([-rx - 0.5, -ry - 0.4, -rz - 0.5], [rx + 0.5, ry + 0.4, rz + 0.5], rx / 22); f.add(ell([rx, ry, rz], [0, 0, 0]));
  // hexagons on the lens: the two nearest middles of a honeycomb
  const hex = (x, z) => { const a = size; const b = size * 0.866; const j0 = Math.round(z / b); let m1 = 9; let m2 = 9; let id = 0; for (let j = j0 - 1; j <= j0 + 1; j++) { const shift = (((j % 2) + 2) % 2) * 0.5; const i0 = Math.round(x / a - shift); for (let i = i0 - 1; i <= i0 + 1; i++) { const d = Math.hypot(x - (i + shift) * a, z - j * b); if (d < m1) { m2 = m1; m1 = d; id = i * 7 + j * 13; } else if (d < m2) m2 = d; } } return [m2 - m1, id]; };
  S.surface(`eye ${s}`, f, {
    tris, place, ao: 0, occludes: false, whole: true, colour: 1.1, error: 0.05, skin: on(`eye${s}`), paint: (p) => {
      const x = (p[0] * o) / rx; const z = p[2] / rz; const q = Math.hypot(x, z); if (q > 0.965) return { m: 'ink', s: 0.1 };
      if (Math.hypot((x - look - 0.2) / 0.2, (z - 0.46) / 0.15) < 1) return { m: 'white', s: 1, glow: 0.3 }; if (Math.hypot((x - look + 0.16) / 0.09, (z - 0.14) / 0.08) < 1 && !pupil) return { m: 'white', s: 0.95, glow: 0.2 };
      const own = pupil?.(x, z); if (own) return own;
      const [d, id] = hex(p[0] + 0.3, p[2]); const c = Math.hypot((x - look) / spot, (z + 0.06) / (spot * 1.25)); const edge = ss(0.26, 0.1, d);
      return { m, s: 0.5 + 0.26 * z + 0.07 * Math.sin(id * 2.3) - 0.3 * edge - (pupil ? 0 : 0.62 * ss(1.15, 0.7, c)), glow: 0.1 * (1 - edge) };
    },
  });
  if (process.env.LOOK) return;
  const on2 = ([x, z]) => place.p([x * o * rx, -0.8 * ry * Math.sqrt(Math.max(0.04, 1 - (x / 1.05) ** 2 - (z / 1.05) ** 2)) - 0.12, z * rz]);
  for (const [n, P] of [['shut', [[-0.76, 0.02], [-0.3, -0.12], [0.2, -0.2], [0.72, -0.24]]], ['happy', [[-0.76, -0.26], [-0.4, 0.12], [0, 0.26], [0.4, 0.12], [0.76, -0.26]]]]) S.sweep(`${n} ${s}`, { pts: P.map(on2), seg: 12, sides: 6, up: mul(E.axes[1], -1), width: (t) => lash * (0.35 + 0.65 * Math.sin(Math.PI * t) ** 0.6), thick: lash * 0.6, ao: 0, occludes: false, paint: () => ({ m: 'ink', s: 0.05 }), skin: on(`${n}${s}`) });
}

/** A hooked insect leg: hip, knee and tip, jointed (leg / shin <n>), its end a claw `claw` long. `m`, `mc` the ramps; `fat(t)` swells it. */
export function leg(S, n, [a, b, c], { r, claw, m = 'slate', mc = 'claw', tone = 0.5, seg = 9, sides = 8, hook = [0, 0, 0] }) {
  const d = unit(sub(c, b)); const end = add(c, mul(d, -claw)); const out = unit([c[0] - a[0], 0, 0.001]); const skin = (p) => { const k = pastBend(p, b, sub(b, a), sub(c, b), 1.0); return [[`leg${n}`, 1 - k], [`shin${n}`, k]]; };
  const joint = (t, x) => Math.exp(-(((t - x) / 0.06) ** 2));
  S.sweep(`leg ${n}`, { pts: [a, add(lerp3(a, b, 0.55), [0, 0, 0.6]), b, add(lerp3(b, end, 0.5), mul(out, 0.55)), end], seg, sides, up: [0, -1, 0.1], whole: true, ao: 0.4, width: (t) => spline1([r[0], r[0] * 0.92, r[1] * 1.08, r[1] * 0.9, r[2]], t), paint: ({ t, n: q, side }) => ({ m, s: tone + 0.24 * q[2] + 0.12 * Math.abs(side) * -0.5 - 0.2 * joint(t, 0.52) + 0.08 * Math.sin(t * 40) * 0.5 }), skin });
  S.sweep(`claw ${n}`, { pts: [add(end, mul(d, -0.5)), add(add(end, mul(d, claw * 0.45)), mul(out, 0.3)), add(c, hook)], seg: 5, sides: 7, up: [0, -1, 0.1], whole: true, ao: 0.2, caps: false, width: (t) => r[2] * 1.32 * (1 - t ** 1.7) * (0.8 + 0.5 * ss(0, 0.25, t)) + 0.02, paint: ({ t, side }) => ({ m: mc, s: 0.6 + 0.2 * side * Math.sign(out[0]) - 0.16 * ss(0.2, 0, t) + 0.12 * t }), skin });
}

/** A feeler: thin, black, its end an ember. */
export function feeler(S, name, pts, s, { r = 0.36, tip = 'orange' } = {}) {
  S.sweep(name, { pts, seg: 14, sides: 5, up: [0, -1, 0.2], whole: true, ao: 0.2, width: (t) => r * (1 - 0.35 * t) * (t > 0.86 ? 1.5 : 1), paint: ({ t, top }) => (t > 0.85 ? { m: tip, s: 0.62 + 0.2 * top, glow: 0.12 } : { m: 'slate', s: 0.34 + 0.2 * top }), skin: (p, { t }) => { const k = ss(0.22, 0.46, t); return [[`ant1${s}`, 1 - k], [`ant2${s}`, k]]; } });
}

/**
 * The abdomen: a chain of square segments along `pts`, each a block with a light lip that slides over the next, a red square let into its back and its belly.
 * Joints tail1..tailN, one a segment; `w`, `h` half their width and depth.
 */
export function segments(S, pts, { w, h, mark = 1.1, m = 'green', name = 'segment', joint = 'tail', tris = 340, belly = true, bend = 0.4 }) {
  const n = pts.length - 1;
  for (let i = 0; i < n; i++) {
    const a = pts[i]; const b = pts[i + 1]; const z = unit(sub(b, a)); const x = across([1, 0, 0], z); const y = cross(z, x); const L = Math.hypot(...sub(b, a)); const place = placeAt(lerp3(a, b, 0.5), [x, y, z]); const f = field([-w[i] - 1, -h[i] - 1, -L / 2 - 1.6], [w[i] + 1, h[i] + 1, L / 2 + 1.6], 0.2);
    f.add(rbox([w[i], h[i], L / 2 + 0.55], [0, 0, 0], 1.0)); f.warp(f.lo, f.hi, (X, Y, Z) => 0.4 * ss(L / 2 - 1.3, L / 2 - 0.5, Z) - 0.35 * ss(-L / 2 + 1.0, -L / 2 - 0.3, Z) - 0.05 * Math.abs(X) * bend);
    const nm = `${joint}${i + 1}`; const skin = (p) => { const t = dot(sub(p, a), z) / L; const lo = 0.45 * ss(0.16, -0.08, t); return i ? [[`${joint}${i}`, lo], [nm, 1 - lo]] : [['body', lo], [nm, 1 - lo]]; };
    S.surface(`${name} ${i}`, f, { tris, place, crease: 0.7, ao: 0.4, whole: true, skin, paint: (p, q, { cav, ridge }) => ({ m, s: 0.62 + 0.14 * q[2] - 0.5 * cav + 0.3 * (ridge - 0.3) - 0.26 * ss(-L / 2 + 0.9, -L / 2 - 0.2, p[2]) - 0.24 * ss(0.5, 0.95, Math.abs(q[0])) + 0.1 * ss(L / 2 - 1.2, L / 2 - 0.4, p[2]) }) });
    if (!mark) continue;
    // the red square, a frame round green, front and back
    const k = mark * (0.8 + 0.2 * (w[i] / w[0]));
    for (const o of belly ? [1, -1] : [1]) { const Y = -o * (h[i] + 0.03 - 0.05 * bend); const P = [[-k, -k], [k, -k], [k, k], [-k, k], [-k, -k]].map(([u, v]) => place.p([u, Y, v - 0.15])); for (let e = 0; e < 4; e++) S.sweep(`mark ${i}${o}${e}`, { pts: [P[e], P[e + 1]], seg: 1, sides: 4, up: place.n([0, -o, 0]), whole: true, occludes: false, caps: true, ao: 0.1, width: () => 0.38 * k, thick: 0.1, paint: () => ({ m: 'crimson', s: 0.56 }), skin }); }
  }
}

/** A leaf for a wing: `w` half its width at `wide` of its length, lime with a crimson border whose teeth are nicked by `notch`; veins pale by `vein`; `belly` its camber, `shape(u)` its outline. */
export function wingBlade(S, K, name, { root, tip, face, w, joint, wide = 0.5, belly = 0.8, notch = 0.08, tris = 620, vein = 0, shape = null, border = 0.2, skew = 0, base = 'body', lead = 0, tone = 0, skin = null }) {
  const d = sub(tip, root); const L = Math.hypot(...d); const T = unit(d); const N = across(face, T); const B = cross(T, N);
  const prof = shape ?? ((u) => (u < wide ? ss(-0.18, 1, u / wide) ** 1.25 : 1 - ((u - wide) / (1 - wide)) ** 1.35)); const nick = (u, v) => 1 - notch * Math.abs(((u * 13 + (v > 0 ? 0.3 : 0)) % 1) - 0.5) * 2 * ss(0.12, 0.3, u);
  const at = (u, v) => { const c = v * 2 - 1; const half = w * prof(u) * nick(u, c) + 0.32; return add(add(root, mul(T, u * L)), add(mul(B, (c + skew * (1 - c * c) * 0) * half + lead * Math.sin(Math.PI * u)), mul(N, belly * Math.sin(Math.PI * u) * (1 - 0.8 * c * c) - 0.35 * w * 0.2 * c * c))); };
  K.sheet(name, {
    nu: 30, nv: 14, tris, error: 0.004, colour: 1.6, ao: 0.3, rim: 0.03, whole: true, out: face, at, thick: () => 0.3,
    paint: ({ u, v, back }) => {
      const c = Math.abs(v * 2 - 1); const half = w * prof(u) + 0.32; const edge = Math.min((1 - c) * half, (1 - u) * L * 0.55); const b = border * w * (0.86 + 0.3 * Math.sin(u * 40) * Math.sin(u * 17));
      if (edge < b || u < 0.1) return { m: 'crimson', s: 0.62 + 0.14 * ss(0, b, edge) - (back ? 0.1 : 0) - 0.2 * ss(0.12, 0, u) + tone, u };
      const rib = Math.abs(v * 2 - 1); const veins = vein ? Math.max(Math.exp(-((rib / 0.07) ** 2)), 0.9 * Math.exp(-((Math.abs(((u * 7 - rib * 1.4) % 1 + 1) % 1 - 0.5) / 0.09) ** 2))) : 0.35 * Math.exp(-((rib / 0.1) ** 2));
      return { m: 'green', s: 0.8 + vein * 0.2 * veins + (vein ? 0 : 0.1 * veins) - 0.24 * ss(0.5, 0.1, u) - 0.12 * ss(0.1, 0.9, v) - (back ? 0.07 : 0) + tone, u };
    },
    skin: skin ?? ((p, q) => { const k = ss(0.0, 0.1, q.u); return [[base, 1 - k], [joint, k]]; }),
  });
}

/** One of the two downy leaves on the end of the abdomen, on a green stalk, its rib green too. */
function plume(S, s) {
  const o = sideOf(s); const a = [1.4 + o * 1.5, 13.2, 31.4]; const P = [a, [1.4 + o * 2.5, 13.0, 32.8], [1.4 + o * 3.6, 12.6, 34.2]]; const skin = (p, { t }) => { const k = ss(0, 0.5, t); return [['tail5', 1 - k], [`plume${s}`, k]]; }; const W = on(`plume${s}`);
  S.sweep(`stalk ${s}`, { pts: P, seg: 6, sides: 6, up: [0, -1, 0], whole: true, ao: 0.3, width: (t) => 0.75 - 0.2 * t, paint: ({ top }) => ({ m: 'green', s: 0.4 + 0.2 * top }), skin });
  const Q = [P[2], [1.4 + o * 4.6, 12.2, 37.4], [1.4 + o * 5.2, 12.0, 41.0], [1.4 + o * 5.0, 12.0, 44.2]]; const f = field([Math.min(...Q.map((q) => q[0])) - 4, 10, 33.2], [Math.max(...Q.map((q) => q[0])) + 4, 14.4, 46], 0.2);
  // an egg of down, its outline ruffled in small barbs that run up and out
  f.add({ lo: f.lo, hi: f.hi, d: (x, y, z) => { const t = clamp((z - 34.4) / 9.8); const c = spline(Q, t); const r = 3.0 * Math.sin(Math.PI * clamp(0.04 + 0.93 * t ** 0.8)) ** 0.75 + 0.05; const e = Math.abs(x - c[0]) / r; const barb = 0.1 * Math.sin((z - Math.abs(x - c[0]) * 0.9) * 4.4) * ss(0.45, 1, e); return (Math.hypot((x - c[0]) / (r * (1 + barb)), (y - c[1]) / (0.34 * r + 0.25), Math.max(0, Math.abs(z - 39.3) - 4.9) / 1.0) - 1) * Math.min(r * 0.34 + 0.25, 1.1); } });
  f.warp(f.lo, f.hi, (x, y, z) => { const c = spline(Q, clamp((z - 34.4) / 9.8)); return 0.045 * Math.sin((z - Math.abs(x - c[0]) * 0.9) * 4.4); });
  S.surface(`down ${s}`, f, { tris: 700, crease: 0.6, ao: 0.25, whole: true, skin: W, paint: (p, n, { cav }) => { const c = spline(Q, clamp((p[2] - 34.4) / 9.8)); const e = Math.abs(p[0] - c[0]) / 3.0; return { m: 'down', s: 0.94 - 0.5 * cav - 0.26 * ss(0.45, 1.0, e) - 0.3 * ss(37, 34.6, p[2]) + 0.05 * n[2] }; } });
  for (const q of [1, -1]) S.sweep(`rib ${s}${q}`, { pts: Q.slice(0, 3).concat([lerp3(Q[2], Q[3], 0.35)]).map((p, i) => add(p, [0, -q * [0.5, 1.12, 1.16, 0.95][i], 0])), seg: 8, sides: 5, up: [0, -q, 0], whole: true, occludes: false, ao: 0, caps: false, width: (t) => 0.42 * (1 - 0.85 * t) + 0.03, thick: 0.16, paint: () => ({ m: 'green', s: 0.66 }), skin: W });
}

export default { build, J, EYES };
