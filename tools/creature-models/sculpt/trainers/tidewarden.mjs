// The Tidewarden (Saltmourn): sixty-two, reads the tide for the fog-grey harbour and has raised water Ewamons for forty years.
// Big as a door, gentle, dry.
//
// Reads as: a bell of saffron oilskin on short booted legs, a storm cape over the shoulders, an iron-grey beard blown to one side with
// one thick braid in it, a sou'wester pushed far back, a net of glass floats over the left shoulder, a ship's lantern and two orbs
// on a rope belt.
import { sculpture } from '../../src/sculpt.mjs';
import { BASE, DEG, SIDES, add, cloth, cone, cross, dot, ell, field, flip, mix, mul, only, onto, person, plan, rng, sg, spline, ss, sub, unit, wind } from './_human.mjs';

export const P = plan({ wide: 1.42, hips: 1.22, limb: 1.3, head: 1.04, legs: 0.86, torso: 1.08, spread: 1.45 });
export const RAMPS = {
  ...BASE,
  skin: [[0, '#46180f'], [0.3, '#864026'], [0.55, '#b4673c'], [0.75, '#d08a54'], [1, '#e8b07c']],
  nose: [[0, '#7c2f20'], [0.35, '#b0563a'], [0.7, '#c17449'], [1, '#d08a54']],
  // iron grey, kept warm: the game's light turns a neutral grey blue
  hair: [[0, '#2c1e18'], [0.25, '#5c463a'], [0.5, '#9a7c66'], [0.75, '#d6b896'], [1, '#fcead0']],
  iris: [[0, '#16241e'], [0.35, '#466652'], [0.7, '#86aa8a'], [1, '#d6e8cc']],
  oil: [[0, '#5a1c0e'], [0.24, '#a8390c'], [0.5, '#f0640c'], [0.75, '#ff7e18'], [1, '#ffa442']],
  coat: [[0, '#38120a'], [0.24, '#73290b'], [0.5, '#ae480a'], [0.75, '#d2670f'], [1, '#ee8c28']],
  brass: [[0, '#4a1d0e'], [0.3, '#96461a'], [0.55, '#dc7e28'], [0.78, '#fbb04a'], [1, '#ffe2a0']],
  wet: [[0, '#3c160c'], [0.35, '#702c10'], [0.65, '#a5500f'], [1, '#d47c22']],
  salt: [[0, '#a87c50'], [0.5, '#ecd2a4'], [1, '#fff4dc']],
  navy: [[0, '#0b1024'], [0.3, '#172348'], [0.55, '#263a6c'], [0.8, '#3f5a94'], [1, '#7c96c6']],
  rubber: [[0, '#0d1119'], [0.35, '#1e2735'], [0.65, '#38465a'], [0.88, '#66788e'], [1, '#b4c4d2']],
  pale: [[0, '#5a3a26'], [0.3, '#946a42'], [0.6, '#cda06a'], [1, '#f4d29c']],
  rope: [[0, '#54301c'], [0.35, '#a5683a'], [0.65, '#e0a468'], [1, '#ffdca4']],
  wood: [[0, '#33170e'], [0.45, '#7a4322'], [0.8, '#b87742'], [1, '#e6b078']],
  green: [[0, '#06403c'], [0.35, '#0f7c68'], [0.65, '#2fc29a'], [0.85, '#8cf0c8'], [1, '#e6fff2']],
  blue: [[0, '#0c2a5c'], [0.35, '#1f5ca4'], [0.65, '#4a9ade'], [0.85, '#a0d6f8'], [1, '#eefaff']],
  clear: [[0, '#3c6c74'], [0.35, '#7cb0b2'], [0.65, '#bce0da'], [0.85, '#e6f8f0'], [1, '#ffffff']],
  copper: [[0, '#4a1f16'], [0.4, '#a4532c'], [0.7, '#db8c4e'], [1, '#ffd3a0']],
  flame: [[0, '#b8460c'], [0.5, '#ff962a'], [1, '#ffdc80']],
  gem: [[0, '#0f4a5a'], [0.5, '#2fa8b8'], [0.8, '#7be4e0'], [1, '#e8fffb']],
  gem2: [[0, '#8a2f0c'], [0.5, '#f08a24'], [0.8, '#ffc65a'], [1, '#fff3c4']],
};

/** Values along z, eased between keys [[z, v…], …] (rising). */
const keyed = (keys) => (z) => {
  if (z <= keys[0][0]) return keys[0].slice(1);
  for (let i = 1; i < keys.length; i++) if (z <= keys[i][0]) { const [a, b] = [keys[i - 1], keys[i]]; const t = (z - a[0]) / (b[0] - a[0]); const e = mix(t, t * t * (3 - 2 * t), 0.5); return a.slice(1).map((v, k) => mix(v, b[k + 1], e)); }
  return keys[keys.length - 1].slice(1);
};
/** Cloth hanging round the body: an ellipse per height, keys [[z, rx, ry, middle y], …]. */
const bell = (keys) => {
  const at = keyed(keys); const lo = keys[0][0]; const hi = keys[keys.length - 1][0]; const R = Math.max(...keys.map((k) => Math.max(k[1], k[2] + Math.abs(k[3]))));
  return { lo: [-R, -R, lo], hi: [R, R, hi], d: (x, y, z) => { const [rx, ry, cy] = at(z); const b = y - cy; const k0 = Math.hypot(x / rx, b / ry); const k1 = Math.hypot(x / (rx * rx), b / (ry * ry)); return Math.max(k1 < 1e-5 ? -Math.min(rx, ry) : (0.9 * k0 * (k0 - 1)) / k1, lo - z, z - hi); } };
};
const az = (x, y) => Math.atan2(x, -y);   // 0 the front, + their left

export const HEM = 9.6; export const BELT = 17.3;

export function make({ ramps = {} } = {}) {
  const RP = { ...RAMPS, ...ramps };
  const S = sculpture(RP); const T = person(S, P, RP); const { J, h, k } = P; const R = rng(23); const j = (a) => (R() * 2 - 1) * a;
  const lk = (n, path, o = {}) => T.lock(n, { path, seg: 8, sides: 5, tone: j(0.05), base: 0.5, end: 0.8, shine: 0.16, ring: 0.4, groove: 0.22, ao: 0.42, ...o });

  // ---- weights of the hanging cloth: four hem joints, front and back, left and right
  const trunk = T.near(['root', 'chest']);
  const coatW = (p) => {
    const t = ss(17.6, 11.2, p[2]); const f = ss(2.6, -2.6, p[1]); const l = ss(-1.8, 1.8, p[0]);
    return [...trunk(p).map(([n, w]) => [n, w * (1 - t)]), ['coatFL', t * f * l], ['coatFR', t * f * (1 - l)], ['coatBL', t * (1 - f) * l], ['coatBR', t * (1 - f) * (1 - l)]];
  };
  // the cape goes only part of the way with a lifted arm, and its front corners stay on the chest
  const near = T.near(['chest', 'neck', 'armL', 'armR'], 2.4);
  const capeW = (p) => { const k0 = 0.76 * ss(2.8, 6.2, Math.abs(p[0])) * mix(1, 0.6, ss(0.8, 4, p[1])); const w = near(p); const all = w.reduce((a, x) => a + x[1], 0); let kept = 0; const out = w.map(([n, x]) => { const y = (x / all) * (n.startsWith('arm') ? k0 : 1); kept += y; return [n, y]; }); return [...out.filter(([n]) => n !== 'chest'), ['chest', 1 - kept + (out.find(([n]) => n === 'chest')?.[1] ?? 0)]]; };

  // ---- the head
  face(T, P, S, lk, j);
  hat(T, P, S);

  // ---- the jumper: navy, a fat roll neck, cables down the front
  const jum = T.garment('jumper', { lo: [-6.2, -5.9, 15], hi: [6.2, 5.6, 30.6], h: 0.26, tris: 540, m: 'navy', skin: trunk, ao: 0.3,
    add: [[bell([[15.2, 5.1, 4.0, -0.05], [18, 5.5, 4.55, -0.2], [21, 5.6, 4.85, -0.25], [24.5, 5.2, 4.25, 0], [27, 3.6, 2.6, 0.2], [28.4, 2.4, 2.2, 0.25]]), 0], [cone([0, 0.3, 27.6], [0, 0.2, 29.6], 2.3, 2.1), 0.6]], paint: cloth('navy', { s: 0.5 }) });
  const front = (x, z, off) => onto(jum, [x, -9, z], [0, 1, 0], off);
  for (const [n, x0, ph] of [['a', -0.62, 0], ['b', 0.62, Math.PI]]) for (const q of [0, Math.PI]) {
    const pts = Array.from({ length: 27 }, (_, i) => { const u = i / 26; const a = u * Math.PI * 6 + ph * 0 + q; return front(x0 + 0.27 * Math.sin(a), mix(15.8, 27.2, u), 0.12 + 0.1 * Math.cos(a)); });
    S.sweep(`cable ${n}${q ? 2 : 1}`, { pts, seg: 24, sides: 4, up: [0, -1, 0.1], ao: 0.35, skin: trunk, width: () => 0.25, thick: 0.24, paint: ({ top, side }) => ({ m: 'navy', s: 0.7 + 0.26 * top - 0.12 * Math.abs(side) }) });
  }
  for (const x of [-1.42, -2.1, 1.42, 2.1]) T.tube(`rib ${x}`, Array.from({ length: 7 }, (_, i) => front(x, mix(16.5, 26.6, i / 6), 0.02)), { r: 0.17, seg: 8, sides: 4, up: [0, -1, 0], m: 'navy', s: 0.66, skin: trunk, ao: 0.35 });
  T.garment('roll', { lo: [-4, -4, 26.8], hi: [4, 4, 31], h: 0.22, tris: 300, m: 'navy', skin: T.near(['chest', 'neck']), add: [[{ lo: [-3.6, -3.4, 27.2], hi: [3.6, 3.8, 30.4], d: (x, y, z) => { const r = Math.hypot(x / 1.08, y - 0.25); return Math.hypot((r - 2.3) * 0.95, (z - 28.7 - 0.12 * (y - 0.25)) * 0.72) - 0.78; } }, 0]],
    folds: (x, y) => 0.09 * Math.sin(az(x, y) * 22), paint: cloth('navy', { s: 0.58, ridge: 0.6 }) });

  // ---- the oilskin: a heavy bell to the knee, open in front
  const BODY = [[HEM - 1, 9.3, 7.1, 0.35], [HEM + 1.6, 8.4, 6.4, 0.3], [14, 7.1, 5.55, 0.1], [BELT, 6.45, 5.05, -0.1], [20, 6.95, 5.45, -0.25], [23, 7.15, 5.35, -0.1], [25.4, 6.7, 4.6, 0.15], [27.2, 5.2, 3.5, 0.3], [28.6, 3.4, 2.8, 0.35]];
  const FOLD = (x, y, z) => { const a = az(x, y); const low = ss(17.5, 10, z);
    return low * (0.42 * Math.sin(a * 5 + 0.6 + 0.4 * Math.sin(a * 2)) + 0.2 * Math.sin(a * 9 + 2.1)) + 0.13 * ss(15, 17, z) * ss(20.4, 18, z) * Math.sin(a * 13 + Math.sin(z * 1.4)) + 0.13 * ss(18, 20, z) * Math.sin(z * 1.25 + 2.1 * Math.sin(a * 2 + 0.5)); };
  const guide = field([-10.6, -8.8, HEM - 1.4], [10.6, 8.8, 29.4], 0.3); guide.add(bell(BODY), 0); guide.warp([-10.6, -8.8, HEM - 1.4], [10.6, 8.8, 29.4], FOLD);
  const gap = (z) => (z > 20.4 ? 0.95 + 1.75 * ss(20.4, 27, z) : z > BELT ? 0.95 : 0.95 + 2.5 * ss(BELT, HEM + 0.5, z) ** 1.15);
  const hemZ = (a) => HEM + 0.25 * Math.sin(a * 3 + 1) + 0.35 * Math.cos(a);
  const inside = (p) => guide.at(...p) < -0.24;
  T.garment('coat', { lo: [-10.6, -8.8, HEM - 1.4], hi: [10.6, 8.8, 29.4], h: 0.28, tris: 1840, whole: true, m: 'coat', hollow: 0.5, crease: 1.3, ao: 0.45, skin: coatW, add: [[bell(BODY), 0]], folds: FOLD,
    cut: (x, y, z) => Math.max(hemZ(az(x, y)) - z, z - 28.2, Math.min(gap(z) - Math.abs(x), -0.4 - y)),
    paint: (p, n, { cav, ridge }) => { if (inside(p)) return { m: 'wet', s: 0.42 + 0.1 * n[2] };
      return { m: 'coat', s: 0.6 - 1.0 * cav + 0.25 * (ridge - 0.3) + 0.14 * n[2] - 0.12 * ss(14, HEM, p[2]) }; } });
  // the wet hem, rolled, and the salt line the sea left above it
  const ring = (n, o) => T.ring(n, guide, { skin: coatW, ...o });
  const turn = (z, w) => (Math.asin(Math.min(0.95, (gap(z) + w) / 7.2)) / DEG);
  const HF = turn(HEM + 0.6, 0.1);
  T.panel('wet hem', guide, { lo: [-10.6, -8.6, HEM - 0.8], hi: [10.6, 8.8, HEM + 3.4], h: 0.26, th: 0.17, tris: 640, skin: coatW, cut: (x, y, z) => { const a = az(x, y); return Math.max(hemZ(a) - 0.12 - z, z - (HEM + 1.75 + 0.3 * Math.sin(a * 4 + 0.5) + 0.2 * Math.sin(a * 7)), Math.min(gap(z) - 0.05 - Math.abs(x), -0.4 - y)); },
    paint: (p, n, { cav, ridge }) => ({ m: 'wet', s: 0.6 - 0.7 * cav + 0.4 * (ridge - 0.3) + 0.1 * n[2] }) });
  T.line('salt', guide, T.ringPts(guide, { z: (a) => HEM + 1.95 + 0.3 * Math.sin(a * DEG * 4 + 0.5) + 0.2 * Math.sin(a * DEG * 7), from: HF + 1, to: 359 - HF, n: 44 }), { w: (t) => 0.1 + 0.05 * Math.sin(t * 60) + 0.03 * Math.sin(t * 143), m: 'salt', s: 0.75, seg: 60, lift: 0.1, skin: coatW, ao: 0.2 });
  // front edges: a turned facing, thick enough to catch the light
  for (const s of SIDES) { const o = sg(s); const zs = [HEM + 0.3, 11.5, 13.5, 15.5, BELT, 19, 21, 23, 25, 26.8];
    T.strap(`edge ${s}`, null, zs.map((z) => onto(guide, [o * (gap(z) + 0.2), -11, z], [0, 1, 0], 0.03)), { w: 0.34, t: 0.24, seg: 20, sides: 6, m: 'oil', s: 0.78, edge: 0.3, skin: coatW, dense: 20, ao: 0.35, paint: ({ top, side, p }) => ({ m: p[2] < HEM + 1.8 ? 'wet' : 'oil', s: 0.66 + 0.14 * top - 0.25 * Math.abs(side) ** 3 }) }); }

  // a chest pocket with a flap under the cape, and a navy patch from the old jumper on the other side
  T.panel('pocket', guide, { lo: [2, -8, 17.8], hi: [6.4, 0, 22], h: 0.2, th: 0.3, tris: 120, m: 'coat', paint: cloth('coat', { s: 0.7 }), skin: trunk, cut: (x, y, z) => Math.max(Math.abs(x - 3.95) - 1.35, Math.abs(z - 19.7) - 1.35, y + 0.5) });
  T.panel('pocket flap', guide, { lo: [1.8, -8, 19], hi: [6.6, 0, 22.4], h: 0.2, th: 0.5, tris: 110, m: 'oil', paint: cloth('oil', { s: 0.6 }), skin: trunk, cut: (x, y, z) => Math.max(Math.abs(x - 3.95) - 1.5, z - 21.4, 20.1 - z + 0.22 * Math.abs(x - 3.95), y + 0.5) });
  T.ball('pocket button', onto(guide, [3.95, -11, 20.5], [0, 1, 0], 0.55), 0.3, { m: 'wood', s: 0.7, flat: 0.5, seg: 7, rings: 3, skin: trunk });
  const PC = [-5.0, 13.3]; const patch = (u, v) => onto(guide, [PC[0] + u * 0.98 + v * 0.14, -11, PC[1] + v - u * 0.12], [0, 1, 0], 0);
  T.panel('patch', guide, { lo: [-7, -9, 11.4], hi: [-3, 0, 15.2], h: 0.2, th: 0.24, tris: 120, m: 'navy', paint: cloth('navy', { s: 0.72 }), skin: coatW, cut: (x, y, z) => { const a = x - PC[0]; const b = z - PC[1]; const u = a - b * 0.14; const v = b + a * 0.12; return Math.max(Math.abs(u) - 1.2, Math.abs(v) - 1.15, y + 0.5); } });
  for (let i = 0; i < 12; i++) { const e = i % 3 - 1; const [u, v, du, dv] = [[e * 0.8, 1.15, 0, 1], [1.2, e * 0.75, 1, 0], [e * 0.8, -1.15, 0, 1], [-1.2, e * 0.75, 1, 0]][Math.floor(i / 3)]; T.line(`patch stitch ${i}`, guide, [patch(u - du * 0.24, v - dv * 0.24), patch(u + du * 0.24, v + dv * 0.24)], { w: 0.09, m: 'pale', s: 0.7, seg: 1, lift: 0.32, skin: coatW, ao: 0 }); }

  // ---- sleeves, and the big cuffs turned back to the lining
  const dirU = {}; const dirF = {};
  for (const s of SIDES) {
    dirU[s] = unit(sub(J.elbow[s], J.shoulder[s])); dirF[s] = unit(sub(J.wrist[s], J.elbow[s])); const o = sg(s); const end = add(J.wrist[s], mul(dirF[s], -0.5));
    T.garment(`sleeve ${s}`, { lo: [Math.min(o * 3, o * 13.6), -4, 13.6], hi: [Math.max(o * 3, o * 13.6), 4.2, 28.6], h: 0.25, tris: 390, whole: true, m: 'coat', ao: 0.4, skin: T.near([`arm${s}`, `fore${s}`], 1.7), crease: 1.1,
      add: [[cone(J.shoulder[s], J.elbow[s], 1.35, 1.66), 0], [cone(J.elbow[s], end, 1.66, 1.9), 0.5]],
      folds: (x, y, z) => { const e = Math.exp(-(((z - J.elbow[s][2]) / 1.8) ** 2)); return 0.2 * e * Math.sin(z * 3.4 + y * 1.1) + 0.1 * Math.sin(z * 2.1 + x * 1.3 + y); },
      cut: (x, y, z) => dot(sub([x, y, z], end), dirF[s]), paint: cloth('coat', { s: 0.58, ridge: 0.4 }) });
    T.cuff(`cuff ${s}`, add(end, mul(dirF[s], -0.75)), dirF[s], 2.02, { w: 1.15, t: 0.36, n: 16, sides: 7, round: 0.75, m: 'navy', skin: only(`fore${s}`), paint: ({ top, side }) => ({ m: 'navy', s: 0.56 + 0.12 * top - 0.25 * Math.abs(side) ** 4 }) });
    T.cuff(`cuff lip ${s}`, add(end, mul(dirF[s], -1.85)), dirF[s], 2.18, { w: 0.2, t: 0.26, n: 16, sides: 5, m: 'oil', s: 0.74, skin: only(`fore${s}`) });
  }

  // ---- the storm cape and its collar
  const CAPE = [[20.6, 11.4, 6.9, 0.45], [22.5, 11.0, 6.6, 0.4], [24.4, 10.1, 6.0, 0.35], [26, 8.5, 5.1, 0.3], [27.3, 6.3, 4.1, 0.35], [28.5, 4.3, 3.6, 0.4], [29.3, 3.4, 3.1, 0.45]];
  const capeHem = (a) => 22.3 - 0.75 * ss(0.3, -1, Math.cos(a)) + 0.18 * Math.sin(a * 5 + 1);
  const cFold = (x, y, z) => { const a = az(x, y); return ss(27.5, 22, z) * (0.3 * Math.sin(a * 6 + 1.2) + 0.12 * Math.sin(a * 11)); };
  const CM = [[bell(CAPE), 0], ...SIDES.map((s) => [cone(add(J.shoulder[s], [-sg(s) * 1.4, 0, 0.3]), add(J.shoulder[s], [sg(s) * 1.2, 0.1, -0.5]), 2.5, 2.55), 1.5])];
  const cLo = [-13, -8.2, 20]; const cHi = [13, 8.6, 30]; const cg = field(cLo, cHi, 0.28); for (const [q, r] of CM) cg.add(q, r); cg.warp(cLo, cHi, cFold);
  const cGap = (z) => 2.35 + 1.5 * ss(27.5, 22, z);
  const capeCut = (x, y, z) => Math.max(capeHem(az(x, y)) - z, z - 29.4, (1 - Math.hypot(x / 3.5, (y - 0.45) / 3.05)) * 2.6, Math.min(cGap(z) - Math.abs(x), -0.4 - y));
  T.garment('cape', { lo: cLo, hi: cHi, h: 0.26, tris: 1300, m: 'oil', hollow: 0.5, crease: 1.2, ao: 0.4, skin: capeW, add: CM, folds: cFold, cut: capeCut,
    paint: (p, n, { cav, ridge }) => (cg.at(...p) < -0.24 ? { m: 'wet', s: 0.4 } : { m: 'oil', s: 0.6 - 0.9 * cav + 0.22 * (ridge - 0.3) + 0.16 * n[2] }) });
  const cF = 26;
  T.ring('cape hem', cg, { z: (a) => capeHem(a * DEG) + 0.28, from: cF, to: 360 - cF, n: 40, w: 0.36, t: 0.24, sides: 5, m: 'oil', s: 0.74, skin: capeW });
  for (const s of SIDES) T.strap(`cape edge ${s}`, null, [22.7, 24, 25.4, 26.8, 28].map((z) => onto(cg, [sg(s) * (cGap(z) + 0.15), -11, z], [0, 1, 0], 0.03)), { w: 0.3, t: 0.22, seg: 10, sides: 5, m: 'oil', s: 0.74, skin: capeW, dense: 10, ao: 0.35 });
  T.line('cape stitch', cg, T.ringPts(cg, { z: (a) => capeHem(a * DEG) + 1.05, from: cF, to: 360 - cF, n: 40 }), { w: 0.06, m: 'wet', s: 0.45, seg: 46, lift: 0.05, skin: capeW });
  T.garment('collar', { lo: [-5.4, -4.4, 26.6], hi: [5.4, 5.6, 32], h: 0.24, tris: 340, m: 'oil', hollow: 0.44, skin: T.near(['chest', 'neck']), add: [[bell([[27, 3.7, 3.1, 0.4], [28.4, 3.7, 3.2, 0.45], [30, 4.2, 3.8, 0.6], [31.4, 4.7, 4.3, 0.8]]), 0]],
    cut: (x, y, z) => Math.max(27.4 - z, z - (29.2 + 1.1 * ss(-3, 2.5, y)), Math.min(2.5 - Math.abs(x), -0.4 - y)), paint: (p, n) => ({ m: n[0] * p[0] + n[1] * (p[1] - 0.5) < 0 && n[2] < 0.75 ? 'navy' : 'oil', s: 0.62 + 0.12 * n[2] }) });

  // ---- wooden toggles on rope loops across the opening
  for (const [i, z] of [22.7, 19.8].entries()) {
    const g = gap(z); const pt = (x, dz, off) => onto(guide, [x, -11, z + dz], [0, 1, 0], off); const sk = trunk;
    for (const dz of [0.24, -0.24]) T.tube(`loop ${i}${dz}`, [pt(-g - 1.5, dz * 0.4, 0.3), pt(-g - 0.5, dz, 0.42), add(pt(g + 0.3, dz, 0.5), [-g, 0, 0]), pt(g + 0.35, dz, 0.45), pt(g + 0.85, dz * 0.3, 0.45)], { r: 0.17, seg: 8, sides: 5, m: 'rope', s: 0.68, skin: sk });
    T.ball(`stop ${i}`, pt(-g - 1.6, 0, 0.25), 0.36, { m: 'rope', s: 0.6, flat: 0.6, seg: 7, rings: 4, skin: sk });
    const c = pt(g + 0.55, 0, 0.62); T.tube(`toggle ${i}`, [add(c, [-0.16, 0, 1.0]), c, add(c, [0.16, 0, -1.0])], { r: (t) => 0.22 + 0.24 * Math.sin(Math.PI * mix(0.12, 0.88, t)), seg: 6, sides: 7, up: [0, -1, 0], m: 'wood', s: 0.6, skin: sk });
  }

  // ---- the rope belt, its knot, two orbs, the ship's lantern
  const twist = (N) => ({ t, a, top }) => ({ m: 'rope', s: 0.6 + 0.16 * top + 0.16 * Math.sin(a + t * N) });
  const beltPts = T.ringPts(guide, { z: BELT, n: 40, off: 0.24 }).slice(0, 40); const loop = [beltPts[39], ...beltPts, beltPts[0], beltPts[1]].map((p) => (Math.abs(p[0]) < 1.2 && p[1] > -3.6 ? p : p));
  S.sweep('belt', { pts: loop, seg: 60, sides: 5, up: [0, 0, 1], caps: false, ao: 0.35, skin: trunk, width: () => 0.4, thick: 0.4, bump: (t, a) => 0.13 * Math.sin(2 * a + t * 190), paint: twist(95) });
  const kn = onto(guide, [-1.5, -11, BELT], [0, 1, 0], 0.5);
  T.ball('belt knot', kn, 0.72, { m: 'rope', s: 0.58, flat: 0.8, seg: 9, rings: 6, skin: trunk });
  for (const [i, [dx, l]] of [[-0.35, 3.3], [0.5, 2.5]].entries()) { const e = onto(guide, [kn[0] + dx * 1.7, -11, BELT - l], [0, 1, 0], 0.35); T.tube(`belt end ${i}`, [kn, add(mix3(kn, e, 0.45), [dx * 0.5, -0.25, 0]), e], { r: (t) => 0.24 + (t > 0.9 ? 0.12 : 0), seg: 9, sides: 5, m: 'rope', s: 0.6, skin: coatW }); }
  for (const [i, a] of [-47, -76].entries()) { const [q] = T.ringPts(guide, { z: BELT - 1.25, from: a, to: a + 1, n: 1, off: 0.35 }); const out = unit([q[0] / 30, q[1] / 20, 0.02]);
    T.orb(`orb${i}`, q, 1.22, { out, gem: i ? 'gem2' : 'gem', metal: i ? 'steel' : 'copper', skin: only('root') }); }
  lantern(T, S, T.ringPts(guide, { z: BELT - 0.35, from: 47, to: 48, n: 1, off: 1.25 })[0]);
  net(T, S, cg, capeW);

  // ---- hands: a thick work glove on the one that holds the rope
  T.hand('L', { tris: 500, size: 1.42, wristR: 0.85, curl: [0.75, 0.8, 0.82, 0.85], thumb: 0.7, m: 'leather', paint: (p, n, { cav, ridge }) => ({ m: 'leather', s: 0.66 - 0.6 * cav + 0.35 * (ridge - 0.3) + (p[2] > 1.7 && p[2] < 1.95 ? -0.12 : 0) }) });
  T.cuff('glove cuff', add(J.wrist.L, mul(dirF.L, -0.1)), dirF.L, 1.3, { w: 0.5, t: 0.26, n: 14, m: 'leather', s: 0.5, skin: only('handL') });
  T.hand('R', { tris: 520, size: 1.4, wristR: 0.85, curl: [0.3, 0.38, 0.46, 0.52] });

  // ---- legs: dark trousers into tall rubber boots, the pale lining turned down
  T.garment('trousers', { lo: [-6, -3.6, 6.4], hi: [6, 3.8, 18.4], h: 0.27, tris: 420, m: 'rubber', add: [[ell([4.0, 2.9, 2.2], [0, 0.1, 16.4]), 0], ...SIDES.map((s) => [cone(J.hip[s], add(J.knee[s], [0, 0, -0.6]), 2.4, 2.0), 0.8])], cut: (x, y, z) => 6.9 - z, paint: cloth('navy', { s: 0.4 }) });
  for (const s of SIDES) {
    const b = T.boot(s, { top: 7.7, r: 2.3, r0: 1.85, toe: 1.25, wide: 1.34, len: 1.12, tris: 430, soleH: 0.75, soleOut: 0.22, m: 'rubber', folds: (x, y, z) => 0.13 * ss(2, 3.2, z) * ss(6.6, 5, z) * Math.sin(z * 3.3 + y * 0.8),
      paint: (p, n, { cav, ridge }) => ({ m: 'rubber', s: 0.52 - 0.55 * cav + 0.35 * (ridge - 0.3) + 0.26 * ss(0.2, 0.95, n[2]) + 0.2 * ss(0.8, 1, dot(n, unit([-0.5, -0.75, 0.45]))) }) });
    const w = (q) => b.place.p(q); const sk = only(`shin${s}`);
    T.cuff(`boot top ${s}`, w([0, 0.1, 7.1]), [0, 0, 1], 2.42, { w: 0.95, t: 0.24, n: 16, sides: 6, m: 'pale', round: 0.5, skin: sk, paint: ({ top, side }) => ({ m: 'pale', s: 0.46 + 0.14 * top + 0.14 * side }) });
    T.cuff(`boot band ${s}`, w([0, 0.1, 6.06]), [0, 0, 1], 2.4, { w: 0.16, t: 0.2, n: 16, sides: 4, m: 'oil', s: 0.66, skin: sk });
  }
  return S.finish({ aoGain: 0.5, lift: 0.1, cull: 0.004 });
}
const mix3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t));

// ---- the face: small kind eyes under heavy brows, a broad crooked nose, an iron-grey beard the wind has pushed to their right --------------------------------
function face(T, P, S, lk, j) {
  const { h, k } = P; const at = (x, z, l = 0) => { for (let c = 1; c > 0.4; c -= 0.08) try { const q = T.faceAt(x * c, z, l); return { p: add(mul(sub(q.p, P.C), 1 / k), [x * (1 - c), 0, 0]), n: q.n }; } catch { /* past the edge of the face: a step further in */ } throw new Error(`no face at ${x}, ${z}`); };
  T.head({ jaw: 1.16, chin: 1.1, cheek: 1.12, nose: 1.1, noseW: 1.5, blush: 0.8, brow: 0.6, neckR: 1.6, tris: 1300 });
  // the nose: broad, broken once and set a little to one side
  const N = field(h([-1.8, -6.4, -3]), h([1.8, -3, 0.8]), 0.12 * k);
  N.add(T.hc([0.02, -3.85, 0.0], [0.2, -4.5, -0.75], 0.36, 0.42), 0).add(T.hc([0.2, -4.5, -0.75], [-0.08, -4.75, -1.4], 0.42, 0.52), 0.25).add(T.he([0.84, 0.6, 0.56], [-0.1, -4.85, -1.5]), 0.4).add([T.he([0.46, 0.46, 0.36], [0.58, -4.5, -1.64]), T.he([0.46, 0.46, 0.36], [-0.76, -4.5, -1.6])], 0.3);
  S.surface('nose', N, { tris: 320, skin: only('head'), ao: 0.15, crease: 0.5, paint: (p, n, { cav }) => { const q = mul(sub(p, P.C), 1 / k); const d = Math.hypot((q[0] + 0.1) / 1.05, (q[1] + 5.2) / 1.0, (q[2] + 1.6) / 0.8); return { m: 'nose', s: 0.62 + 0.4 * ss(0.3, 1.3, d) - 0.4 * cav + 0.14 * n[2] }; } });
  for (const s of SIDES) {
    const o = sg(s);
    oldEye(T, k, s);
    // crow's feet, and a soft fold under the eye
    for (const [i, [z0, z1, x1]] of [[-0.1, 0.12, 3.52], [-0.4, -0.44, 3.6], [-0.68, -0.96, 3.48]].entries()) T.strip(`crow ${s}${i}`, { joint: 'head', lift: 0.05 * k, m: 'skin', s: 0.4, n: 5, edge: (t) => { const x = mix(3.16, x1, t); const z = mix(z0, z1, t); const w = 0.055 * Math.sin(Math.PI * mix(0.12, 1, t)) + 0.004; return [[o * x, z - w], [o * x, z + w]]; } });
    T.strip(`bag ${s}`, { joint: 'head', lift: 0.03 * k, m: 'skin', s: 0.4, n: 8, edge: (t) => { const x = mix(1.15, 2.95, t); const z = -1.42 - 0.26 * Math.sin(Math.PI * t) + 0.08 * t; const w = 0.075 * Math.sin(Math.PI * t) + 0.004; return [[o * x, z - w], [o * x, z + w]]; } });
    // the brow: a heavy bank of grey, resting almost on the lid
    const bp = [[0.55, 1.34, 0.3], [1.2, 1.46, 0.4], [2.1, 1.26, 0.42], [2.95, 0.74, 0.4], [3.45, 0.2, 0.5]].map(([x, z, l]) => at(o * x, z, l));
    S.sweep(`brow ${s}`, { pts: bp.map((q) => h(q.p)), seg: 14, sides: 9, up: (t) => spline(bp.map((q) => q.n), t), round: 0.8, whole: true, occludes: false, ao: 0.15, skin: only(`brow${s}`), width: (t) => k * 0.6 * (0.72 + 0.4 * ss(0, 0.3, t)) * (1 - ss(0.5, 1.02, t) ** 1.4 * 1.08), thick: (t) => k * 0.46 * (1 - 0.7 * ss(0.5, 1, t)),
      bump: (t, a) => 0.13 * Math.sin(a * 4 + t * 9), paint: ({ t, a, top }) => ({ m: 'hair', s: 0.4 + 0.18 * top + 0.12 * Math.sin(a * 4 + t * 9) + 0.22 * ss(0.4, 1, t) }) });
    for (const [i, [x, z, dx, dz]] of [[0.8, 1.62, 1.0, 0.2], [1.8, 1.5, 1.15, -0.25]].entries()) lk(`browlock ${s}${i}`, [at(o * x, z - 0.12, 0.38), at(o * (x + dx * 0.5), z + dz * 0.3 + 0.12, 0.62), { p: add(at(o * (x + dx), z + dz, 0.6).p, [0, -0.08, 0]) }], { W: 0.4, T: 0.6, seg: 5, base: 0.42, end: 0.78, skin: only(`brow${s}`) });
  }
  T.mouth({ w: 0.95, z: -3.02, curve: 0.34, skew: 0.05, th: 0.13, s: 0.1, lower: false });

  // the beard: one mass from ear to ear, then rows of locks that all lean to -X
  const hd = only('head'); const he = T.he; const both = (q) => [q, flip(q)];
  const B = field(h([-7.6, -7.4, -10.6]), h([6, 3, 1.2]), 0.19 * k);
  B.add(both(T.hc([3.75, -0.5, -0.5], [3.2, -1.9, -2.9], 0.42, 0.95)), 0).add(both(T.hc([3.1, -1.9, -2.9], [1.5, -3.2, -4.3], 1.0, 1.25)), 0.8)
    .add(he([3.05, 2.3, 1.9], [-0.15, -2.2, -4.4]), 1.2).add(he([2.7, 1.85, 1.3], [-0.5, -2.5, -5.2]), 1.0);
  B.sub(he([1.25, 2.0, 0.62], [0, -4.6, -3.0]), 0.5);
  const B0 = field(B.lo, B.hi, B.h); B0.v.set(B.v);
  const on = (a, z, l) => { const d = [Math.sin(a * DEG), -Math.cos(a * DEG), 0]; const q = add(reach(B0, h([d[0] * 7.4 - 0.3, -1.2 + d[1] * 5.7, z]), mul(d, -1)), mul(d, l * k)); return { p: mul(sub(q, P.C), 1 / k), n: B0.grad(...q, 0.6) }; };
  S.surface('beard', B, { tris: 460, skin: hd, ao: 0.3, paint: (p, n, { cav }) => ({ m: 'hair', s: 0.3 - 0.3 * cav + 0.1 * n[2] }) });
  // long combed locks that follow the mass down and leave it at the tip, all leaning with the wind; they end on one level line, cut square
  const char = (a) => (Math.abs(Math.abs(a) - 46) < 6 ? -0.2 : 0.04);   // a charcoal streak outside each corner of the mouth; right under it, it reads as an open mouth
  const row = (n, as, z0, end, W, { off = 0, ...o } = {}) => as.forEach((a, i) => { const z = z0(a); const l = z - end + j(0.3); const up = off + (i % 2) * 0.07; const lean = 12 + 15 * Math.cos(a * DEG);
    const q = [on(a, z, -0.05 + off * 0.6), on(a - lean * 0.3, z - l * 0.3, 0.28 + up), on(a - lean * 0.9, z - l * 0.62, 0.34 + up), on(a - lean * 1.7, z - l * 0.86, 0.34 + up)]; const tip = add(q[3].p, [-1.15 - 0.2 * l, -0.1, -0.12 * l]);
    lk(`${n}${i}`, [...q, { p: tip, n: q[3].n }], { W: W * (1 + j(0.1)), T: 0.4, full: 0.4, tip: 2.3, root: 0.5, seg: 9, base: 0.32, end: 0.96, shine: 0.1, groove: 0.2, tone: char(a) + j(0.05), ...o }); });
  row('chin low', [-62, -44, -22, 0, 20, 44, 62], (a) => -4.75 + 0.01 * Math.abs(a), -6.95, 0.92, { off: -0.1 });
  row('chin mid', [-64, -46, -25, -4, 17, 45, 63], (a) => -3.6 + 0.022 * Math.abs(a), -6.0, 0.98, { base: 0.46, end: 0.84, groove: 0.12, off: 0.3 });
  for (const s of SIDES) { const o = sg(s); row(`jowl ${s}`, [64, 82].map((a) => a * o), (a) => -1.0 - 0.05 * (90 - Math.abs(a)), -5.2, 0.9, { end: 0.66, off: 0.12 }); row(`burn ${s}`, [92].map((a) => a * o), () => 0.1, -3.2, 0.78, { end: 0.56 }); }
  // the moustache: a walrus one, two fat locks a side
  for (const s of SIDES) { const o = sg(s); const w = s === 'R' ? 0.25 : -0.05;
    lk(`moustache ${s}0`, [at(o * 0.02, -2.0, 0.3), at(o * 0.75, -2.12, 0.66), at(o * 1.75, -2.62, 0.7), { p: add(at(o * 2.6, -3.3, 0.7).p, [o * w * 0.6, -0.1, 0]) }, { p: add(at(o * 3.0, -3.7, 0.7).p, [o * (0.35 + w), -0.15, 0.35]) }], { W: 0.86, T: 0.62, seg: 11, sides: 7, base: 0.36, end: 0.74, full: 0.36, tip: 2.2, root: 0.5, tone: 0.04, groove: 0.1 });
    lk(`moustache ${s}1`, [at(o * 0.25, -1.86, 0.35), at(o * 1.05, -1.95, 0.75), at(o * 2.0, -2.2, 0.75), { p: add(at(o * 2.85, -2.45, 0.75).p, [o * (0.15 + w), -0.12, 0.12]) }], { W: 0.5, T: 0.7, seg: 8, base: 0.48, end: 0.86, full: 0.4, tone: 0.06 }); }

  // the braid: three strands, a rope tie, a bead of sea glass
  const top = h([-1.75, -4.0, -5.55]); const low = add(top, [-0.75, -0.75, -5.0]);
  const bw = (p) => { const t = (top[2] - p[2]) / (top[2] - low[2]); const a = ss(-0.02, 0.22, t); const b = ss(0.4, 0.75, t); return [['head', 1 - a], ['braid1', a * (1 - b)], ['braid2', a * b]]; };
  const mid = (t) => add(mix3(top, low, t), [0, -0.35 * Math.sin(Math.PI * t), 0]); const n = 21;
  for (let i = 0; i < 3; i++) S.sweep(`plait ${i}`, { pts: Array.from({ length: n + 1 }, (_, q) => { const t = q / n; const a = t * Math.PI * 4.4 + (i * Math.PI * 2) / 3; const w = 1.08 - 0.3 * t; return add(mid(t), [0.55 * w * Math.sin(a), -0.3 * w * Math.sin(2 * a), 0]); }), seg: 16, sides: 4, up: [0, -1, 0], ao: 0.4, skin: bw, width: (t) => 0.55 - 0.13 * t, thick: (t) => 0.48 - 0.12 * t, paint: ({ top: u, side, t }) => ({ m: 'hair', s: 0.76 + 0.22 * u - 0.24 * Math.abs(side) ** 2 + 0.2 * t }) });
  const b2 = only('braid2'); const tie = add(low, [0, -0.05, 0.1]); const dn = unit(sub(low, top));
  for (const i of [0, 1]) T.cuff(`braid tie ${i}`, add(tie, mul(dn, i * 0.36)), dn, 0.62, { w: 0.21, t: 0.2, n: 10, sides: 5, m: 'rope', s: 0.6, skin: b2 });
  const bead = add(tie, mul(dn, 1.12)); T.ball('bead', bead, 0.68, { out: dn, flat: 0.85, skin: b2, seg: 10, rings: 6, ao: 0.1, paint: glass('green', 0.2) });
  for (const [i, dx] of [-0.32, 0.05, 0.36].entries()) lk(`braid tuft ${i}`, [{ p: loc(P, add(bead, [dx * 0.4, 0, -0.4])), n: [0, -1, 0] }, { p: loc(P, add(bead, [dx * 1.2, -0.12, -1.0])), n: [0, -1, 0] }, { p: loc(P, add(bead, [dx * 2 - 0.2, -0.05, -1.9 + Math.abs(dx)])), n: [0, -1, 0] }], { W: 0.42, T: 0.6, seg: 5, skin: b2 });

  // hair: thinning on top, so only what the hat lets out: a fringe tuft, the temples, the nape
  T.scalp({ th: 0.26, front: 3.75, temple: 1.2, nape: -2.8, tris: 300, s: 0.3 });
  for (const s of SIDES) { const o = sg(s); for (let i = 0; i < 3; i++) { const a = o * (64 + i * 17); lk(`temple ${s}${i}`, [[a - o * 4, 40, 0.2], [a, 22, 0.6], [a + o * 5, 4, 0.7], [a + o * (15 + i * 3), -10 - i * 5, 1.1]], { W: 0.95, T: 0.4, base: 0.28, end: 0.68, tone: [0.04, -0.1, 0.02][i] }); } }
  for (let i = 0; i < 4; i++) { const a = 126 + i * 36; lk(`nape ${i}`, [[a, 4, 0.3], [a - 4, -20, 0.7], [a - 10, -44, 0.9]], { W: 1.4, seg: 6, base: 0.28, end: 0.62 }); }
  for (const [i, [a, b, e, W]] of [[42, 26, 30, 1.0], [22, -6, 21, 1.15], [0, -22, 30, 0.8], [-14, -44, 22, 1.1], [-36, -62, 27, 0.8]].entries()) lk(`fringe ${i}`, [[a + 6, 60, 0.35], [a, 46, 0.6], [mix(a, b, 0.6), 35, 0.75], [b, e, 0.4]], { W, base: 0.3, end: 0.78, tone: [0.02, -0.1, 0.1, -0.02, -0.12][i] });
}
/**
 * An old sailor's eye: small, the lids heavy and a little lower at the outer corner, the lower one pushed up by a smile. A thin lash
 * line under a fold of skin, a grey-green iris that both lids cut, one glint.
 */
function oldEye(T, k, s) {
  const o = sg(s); const X = 1.92; const Z = -0.36; const W = 0.95; const tilt = -0.09; const joint = `eye${s}`; const n = 24;
  const top = (u) => 0.7 * Math.max(0, 1 - Math.abs(u / W) ** 2.5) ** 0.62 + tilt * u; const bot = (u) => -0.62 * Math.max(0, 1 - Math.abs(u / W) ** 2.3) ** 0.75 + tilt * u;
  const uv = (x, z) => [o * x - X, z - Z]; const at = (u, v) => [o * (X + u), Z + v]; const inEye = (x, z, m = 0) => { const [u, v] = uv(x, z); return Math.abs(u) < W - m && v < top(u) - m && v > bot(u) + m; };
  T.fan(`${joint} white`, { cx: at(0, 0)[0], cz: Z, inside: inEye, lift: 0.075 * k, rings: 3, joint, n, paint: (r, x, z) => { const [u, v] = uv(x, z); return { m: 'eyeW', s: 0.86 - 0.5 * ss(0.3, 1, v / Math.max(0.2, top(u))) }; } });
  const [ix, iz] = at(-0.05, 0.0); const disc = (rx, rz) => (x, z) => inEye(x, z, 0.02) && Math.hypot((x - ix) / rx, (z - iz) / rz) < 1;
  T.fan(`${joint} iris`, { cx: ix, cz: iz, rings: 3, n, lift: 0.11 * k, joint, inside: disc(0.62, 0.7), paint: (r, x, z) => { const q = Math.hypot((x - ix) / 0.62, (z - iz) / 0.7); return { m: 'iris', s: q > 0.86 ? 0.04 : 0.56 - 0.42 * ((z - iz) / 0.7) - 0.1 * q, glow: 0.05 }; } });
  T.fan(`${joint} pupil`, { cx: ix, cz: iz, n: 14, rings: 1, lift: 0.14 * k, joint, inside: disc(0.31, 0.37), paint: () => ({ m: 'ink', s: 0.05 }) });
  T.fan(`${joint} glint`, { cx: ix - 0.2, cz: iz + 0.26, n: 10, rings: 1, R: 1, lift: 0.175 * k, joint, inside: (x, z) => Math.hypot((x - ix + 0.2) / 0.17, (z - iz - 0.26) / 0.19) < 1, paint: () => ({ m: 'shine', s: 1, glow: 0.3 }) });
  T.strip(`${joint} lash`, { joint, lift: 0.17 * k, m: 'ink', s: 0.14, n: 14, puff: 0.03, edge: (t) => { const u = mix(-W * 0.99, W * 0.99, t); const v = top(u); return [at(u, v - 0.06), at(u, v + 0.15 * Math.sin(Math.PI * mix(0.12, 0.9, t)))]; } });
  T.strip(`${joint} low`, { joint, lift: 0.12 * k, m: 'skin', s: 0.16, n: 10, edge: (t) => { const u = mix(-W * 0.8, W * 0.97, t); const v = bot(u); const w = 0.09 * Math.sin(Math.PI * mix(0.05, 0.92, t)); return [at(u, v - w), at(u, v + 0.02)]; } });
  // the fold of the upper lid, hanging lower at the outside
  T.strip(`lid fold ${s}`, { joint: 'head', lift: 0.06 * k, m: 'skin', s: (t) => 0.6 - 0.1 * t, n: 12, puff: 0.17 * k, edge: (t) => { const u = mix(-W * 0.95, W * 1.22, t); const v = top(Math.min(u, W * 0.98)) + 0.14 - 0.12 * ss(0.7, 1, t); const w = 0.34 * Math.sin(Math.PI * mix(0.08, 0.97, t)) ** 0.7; return [at(u, v), at(u, v + w)]; } });
}
/** Where a ray first meets a field, or where it comes nearest to it. */
const reach = (f, from, dir) => { let best = from; let m = 9; for (let t = 0; t < 9; t += 0.06) { const p = add(from, mul(dir, t)); const d = f.at(...p); if (d < 0) return p; if (d < m) { m = d; best = p; } } return best; };
const loc = (P, p) => mul(sub(p, P.C), 1 / P.k);
/** Glass: a dark rim, light gathered low on the far side, a soft glow. */
const glass = (m, glow) => (c) => ({ m, s: 0.42 + 0.34 * Math.max(0, -0.2 * c[0] - 0.75 * c[1]) + 0.18 * Math.max(0, c[1]) + 0.2 * Math.max(0, c[2]) ** 2, glow });

// ---- the sou'wester, pushed far back: a panelled crown, a short brim turned up in front, a tail to the nape that flares (joint `brim`) --------------------------
function hat(T, P, S) {
  const { h, k } = P; const O = [0, 1.45, 2.3]; const c = Math.cos(23 * DEG); const s = Math.sin(23 * DEG);
  const inH = (x, y, z) => { const q = [(x - P.C[0]) / k - O[0], (y - P.C[1]) / k - O[1], (z - P.C[2]) / k - O[2]]; return [q[0], q[1] * c - q[2] * s, q[1] * s + q[2] * c]; };
  const out = (q) => h(add(O, [q[0], q[1] * c + q[2] * s, -q[1] * s + q[2] * c]));
  const sk = only('head'); const lo = h([-8.4, -6.5, -7]); const hi = h([8.4, 12, 8.6]);
  const fr = (a) => 0.5 + 0.5 * Math.cos(a); const rim = (a) => 1.2 + 1.9 * (1 - ss(0.0, 0.55, fr(a)));   // how far the brim reaches: short in front, to just past the nape behind
  const RX = 4.95; const RY = 5.15; const F = field(lo, hi, 0.26 * k); const box = { lo, hi }; const R0 = (t) => 1 / Math.hypot(Math.sin(t) / RX, Math.cos(t) / RY);
  F.add({ ...box, d: (x, y, z) => { const [a, b, e] = inH(x, y, z); const t = az(a, b); const rib = 1 - 0.03 * Math.exp(-((Math.sin(t * 3) / 0.22) ** 2)); return Math.max(ell([RX * rib, RY * rib, 4.3], [0, 0.1, 0.1]).d(a, b, e), -0.4 - e) * k; } }, 0);
  S.surface('hat', F, { tris: 540, skin: sk, ao: 0.4, crease: 1.0, paint: (p, n, { cav, ridge }) => ({ m: 'oil', s: 0.62 - 0.8 * cav + 0.3 * (ridge - 0.3) + 0.16 * n[2] }) });
  const brimH = (e, a) => { const f = fr(a); const up = ss(0.6, 0.97, f); const back = ss(0.55, 0.12, f); return up * (1.15 * e + 0.12 * e * e) - (1 - up) * (0.62 * e - 0.02 * e * e) + back * 0.17 * Math.max(0, e - 0.9) ** 2 + 0.34 * back * Math.sin(a * 6 + 0.9) * ss(0.7, 3, e); };
  const pt = (t, e, up) => { const q = R0(t) + e * (1 - 0.35 * ss(0.7, 1, fr(t))); return out([Math.sin(t) * q, -Math.cos(t) * q, brimH(e, t) + up]); };
  const flap = (p) => { const [a, b] = inH(...p); const t = az(a / RX, b / RY); const e = (Math.hypot(a / RX, b / RY) - 1) * R0(t); const w = ss(0.42, 0.12, fr(t)) * ss(0, 1.4, e); return [['head', 1 - w], ['brim', w]]; };
  // the brim: oilskin above, the dark lining below
  const n = 35; const nv = 3; const v = []; const I = [];
  for (const side of [1, -1]) { const base = v.length; for (let i = 0; i < n; i++) for (let q = 0; q <= nv; q++) { const t = (i / n) * Math.PI * 2; const e = mix(-0.4, rim(t), q / nv); const p = pt(t, e, side * 0.17); const N = unit(cross(sub(pt(t + 0.04, e, 0), pt(t - 0.04, e, 0)), sub(pt(t, e + 0.05, 0), pt(t, e - 0.05, 0)))); const N2 = mul(N, side * (dot(N, sub(out([0, 0, 9]), out([0, 0, 0]))) < 0 ? -1 : 1));
      v.push({ p, n: N2, m: side > 0 ? 'oil' : 'wet', s: side > 0 ? 0.62 + 0.14 * N2[2] + 0.04 * Math.sin(t * 5 + 1) - (q === 1 ? 0.08 : 0) : 0.4 + 0.06 * q, skin: flap(p) }); }
    for (let i = 0; i < n; i++) for (let q = 0; q < nv; q++) { const a = base + i * (nv + 1) + q; const b = base + ((i + 1) % n) * (nv + 1) + q; I.push(a, b, a + 1, b, b + 1, a + 1); } }
  wind(v, I); T.M.push('hat brim', v, I, { ao: 0.4 });
  const ringOf = (fn) => Array.from({ length: n + 3 }, (_, i) => fn(((i - 1) / n) * Math.PI * 2)); const mid = out([0, 0, 0]);
  S.sweep('hat edge', { pts: ringOf((t) => pt(t, rim(t), 0)), seg: n + 2, sides: 5, caps: false, up: [0, 0, 1], ao: 0.25, skin: flap, width: () => 0.28 * k, thick: 0.28 * k, paint: ({ top }) => ({ m: 'oil', s: 0.7 + 0.14 * top }) });
  S.sweep('hat stitch', { pts: Array.from({ length: 31 }, (_, i) => { const t = mix(0.62, Math.PI * 2 - 0.62, i / 30); return pt(t, rim(t) - 0.62, 0.2); }), seg: 34, sides: 3, up: [0, 0, 1], ao: 0.1, skin: flap, width: () => 0.09, thick: 0.09, paint: () => ({ m: 'wet', s: 0.5 }) });
  S.sweep('hat band', { pts: ringOf((t) => out([Math.sin(t) * R0(t) * 0.99, -Math.cos(t) * R0(t) * 0.99, 0.75])), seg: n + 2, sides: 4, caps: false, up: (u) => { const t = (u * (n + 2) - 1) / n * Math.PI * 2; return unit(sub(out([Math.sin(t), -Math.cos(t), 0]), mid)); }, ao: 0.3, skin: sk, width: () => 0.4 * k, thick: 0.2 * k, round: 0.6, paint: ({ top, side }) => ({ m: 'wet', s: 0.62 + 0.1 * top - 0.2 * Math.abs(side) ** 3 }) });
  for (let i = 0; i < 6; i++) { const t = (i / 6) * Math.PI * 2; T.tube(`hat seam ${i}`, [12, 32, 52, 72, 88].map((e) => out([Math.sin(t) * Math.cos(e * DEG) * RX * 0.985, 0.1 - Math.cos(t) * Math.cos(e * DEG) * RY * 0.985, 0.1 + Math.sin(e * DEG) * 4.27])), { r: 0.13 * k, seg: 7, sides: 3, m: 'wet', s: 0.62, skin: sk, ao: 0.2 }); }
  T.ball('hat button', out([0, 0.1, 4.35]), 0.42 * k, { out: unit(sub(out([0, 0, 5]), mid)), flat: 0.6, m: 'wet', s: 0.65, seg: 8, rings: 4, skin: sk });
}

// ---- the ship's lantern on the left hip (joint `lamp`) ------------------------------------------------------------------------------
function lantern(T, S, at) {
  const sk = only('lamp'); const Z = (z) => add(at, [0, 0, z * 1.12]);
  const turnd = (n, z0, z1, w, m, s, o = {}) => S.sweep(`lantern ${n}`, { pts: [Z(z0), Z((z0 + z1) / 2), Z(z1)], seg: o.seg ?? 4, sides: 10, up: [0, -1, 0], ao: 0.25, skin: sk, width: w, paint: ({ top, side, t }) => ({ m, s: s + 0.18 * top + 0.12 * side + (o.up ?? 0) * t, glow: o.glow ?? 0 }) });
  T.cuff('lantern ring', Z(-0.15), [0.4, -0.9, 0], 0.55, { w: 0.13, t: 0.13, n: 12, sides: 5, m: 'brass', s: 0.6, fwd: [0, 0, 1], skin: sk });
  turnd('cap', -0.65, -1.75, (t) => mix(0.3, 1.22, Math.sqrt(t)), 'brass', 0.44, { seg: 5 });
  turnd('glass', -1.7, -3.3, (t) => 0.84 + 0.18 * Math.sin(Math.PI * t), 'flame', 0.42, { glow: 0.35, seg: 4 });
  turnd('base', -3.25, -3.95, (t) => (t < 0.3 ? 1.0 : 1.2), 'brass', 0.4);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.5; const o = [Math.cos(a) * 1.08, Math.sin(a) * 1.08, 0]; T.tube(`lantern bar ${i}`, [add(Z(-1.65), o), add(Z(-2.5), mul(o, 1.08)), add(Z(-3.35), o)], { r: 0.1, seg: 3, sides: 4, m: 'brass', s: 0.6, skin: sk }); }
}

// ---- the net: three glass floats, forty winters of finds, on a rope over the left shoulder (joints net1, net2) ------------------------
const FLOATS = [['green', 2.15, [10.7, 5.2, 16.3]], ['blue', 1.8, [7.9, 7.3, 14.4]], ['clear', 1.55, [8.7, 7.0, 18.9]]];
/** Where the hat's tail hinges, for the rig. */
export const NAPE = add(P.C, mul([0, 1.45 + 5.15 * Math.cos(23 * DEG), 2.3 - 5.15 * Math.sin(23 * DEG)], P.k));
export const KNOT = [6.8, 7.0, 22.5];
function net(T, S, cg, rw) {
  const nw = (p) => { const t = ss(22.5, 17.5, p[2]); return [['net1', 1 - t], ['net2', t]]; };
  for (const [m, r, at] of FLOATS) {
    T.ball(`float ${m}`, at, r, { out: [0, 0, 1], seg: 12, rings: 8, skin: nw, ao: 0.2, paint: (c) => { const f = -c[1]; return { m, s: 0.4 + 0.26 * ss(0.5, -0.9, c[2]) + 0.12 * f + 0.2 * ss(0.55, 0.95, c[2]) - 0.0, glow: 0.12 }; } });
    for (const [i, d] of [[-0.45, -0.72, 0.55], [0.35, 0.75, 0.55]].entries()) { const o = unit(d); T.ball(`glint ${m}${i}`, add(at, mul(o, r * 0.985)), r * 0.24, { out: o, flat: 0.12, m: 'shine', s: 1, glow: 0.2, seg: 7, rings: 3, skin: nw, ao: 0 }); }
  }
  // the bag as one skin round them, and a mesh of cord lying on it
  const f = field([3.2, 1.6, 11.4], [14.8, 11.2, 24.6], 0.24);
  for (const [, r, at] of FLOATS) f.add(ell([r + 0.12, r + 0.12, r + 0.12], at), 1.6);
  f.add(cone(FLOATS[2][2], KNOT, 1.1, 0.35), 1.4);
  const ax = (z) => { const t = ss(12.5, 17, z); const u = ss(18, 22.4, z); return [mix(mix(9.1, 9.4, t), KNOT[0], u), mix(mix(6.3, 6.0, t), KNOT[1], u)]; };
  const zLo = 12.75; const at = (a, z) => { const [cx, cy] = ax(z); let q = null; for (let R = 5.2; R > 0.05 && !q; R -= 0.12) { const p = [cx + Math.sin(a) * R, cy - Math.cos(a) * R, z]; if (f.at(...p) < 0) q = p; } return add(q ?? [cx, cy, z], mul([Math.sin(a), -Math.cos(a), 0], 0.1)); };
  const N = 8; const M = 9; const zOf = (i) => mix(22.2, zLo, (i / M) ** 0.9);
  for (const o of [1, -1]) for (let q = 0; q < N; q++) T.tube(`net ${o}${q}`, Array.from({ length: M + 1 }, (_, i) => at((q / N) * Math.PI * 2 + o * i * (Math.PI / N), zOf(i))), { r: 0.13, seg: M, sides: 3, m: 'rope', s: 0.7, skin: nw, ao: 0.3 });
  for (let i = 2; i < M; i++) for (let q = 0; q < N; q++) T.ball(`net knot ${i}${q}`, at((q / N) * Math.PI * 2 + (i % 2) * (Math.PI / N), zOf(i)), 0.24, { m: 'rope', s: 0.74, seg: 4, rings: 2, skin: nw, ao: 0.2 });
  T.cuff('net gather', add(KNOT, [0, 0, -0.1]), [0.15, 0, 1], 0.5, { w: 0.36, t: 0.24, n: 10, sides: 5, m: 'rope', s: 0.55, skin: only('net1') });
  // the rope: from the bag over the shoulder, down the chest to the fist, its end hanging free
  const over = [[KNOT[0], KNOT[1], KNOT[2]], [6.2, 6.1, 24.3], [4.4, 3.4, 27], [4.1, 0.6, 28.2], [3.9, -2.4, 26.9], [3.7, -4.2, 24.6], [3.6, -4.9, 22.6]];
  const pts = Array.from({ length: 23 }, (_, i) => { let p = spline(over, i / 22); if (i > 1) for (let q = 0; q < 12; q++) { const d = cg.at(...p); if (Math.abs(d - 0.32) < 0.02 || d > 6) break; p = add(p, mul(cg.grad(...p), Math.max(-0.5, Math.min(0.5, 0.32 - d)))); } return p; });
  S.sweep('net rope', { pts, seg: 34, sides: 5, up: [0, 0, 1], ao: 0.35, skin: (p) => { const t = p[1] > 3 ? ss(25.6, 23, p[2]) : 0; return [...rw(p).map(([n, w]) => [n, w * (1 - t)]), ['net1', t]]; }, width: () => 0.36, thick: 0.36, bump: (t, a) => 0.12 * Math.sin(2 * a + t * 120), paint: ({ t, a, top }) => ({ m: 'rope', s: 0.6 + 0.16 * top + 0.16 * Math.sin(a + t * 60) }) });
}
export const build = () => make();
