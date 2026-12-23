// The Emberwright (Cinderhold): she casts the rings that orbs are set in and trains fire Ewamons on the side. About 28, broad,
// loud, proud of her hands.
//
// Reads as: a fountain of thick locs, coal at the roots and ember at the tips, brass forge goggles pushed up under it; one huge
// forge gauntlet (her right) against a bare strong arm bound in cloth; a charcoal vest buckled across, a rust sash, a split
// smith's apron with two repairs; two finished orbs at the belt and one ring just cast, still hot; a hammer behind the hip.
import { sculpture } from '../../src/sculpt.mjs';
import { BASE, DEG, SKIN, SIDES, across, add, cloth, cone, cross, dot, ell, field, lerp3, mix, mul, onto, only, person, plan, rbox, rng, sg, spline, ss, sub, unit, wind } from './_human.mjs';
import { placeAt } from '../../src/sculpt.mjs';

export const P = plan({ wide: 1.2, hips: 1.1, limb: 1.18, head: 1.07, legs: 0.97, stance: 1.1 });
/** Where the locs are tied, and the axis they rise along: the rig hangs the crown from it. */
export const TIE = P.h([0, 2.7, 4.75]);

export const RAMPS = {
  ...BASE, skin: SKIN.deep, teeth: [[0, '#d8c0a8'], [1, '#fff6e4']], eyeW: [[0, '#a08c98'], [0.5, '#ecdfdc'], [1, '#fffaf2']],
  hair: [[0, '#120b10'], [0.3, '#271a1d'], [0.55, '#41292a'], [0.8, '#734a40'], [1, '#b98369']],
  coal: [[0, '#3a100c'], [0.3, '#7a2010'], [0.6, '#b93a14'], [1, '#e8662a']],
  ember: [[0, '#a02a0a'], [0.35, '#ec5a10'], [0.7, '#ff8f26'], [1, '#ffc765']],
  iris: [[0, '#5a1c04'], [0.35, '#c4600c'], [0.7, '#ffae2c'], [1, '#ffe89a']],
  vest: [[0, '#25171a'], [0.3, '#4a3436'], [0.55, '#6e524b'], [0.8, '#9a776a'], [1, '#d4ad9a']],
  trouser: [[0, '#301c1c'], [0.3, '#5a3c38'], [0.55, '#846156'], [0.8, '#ab8574'], [1, '#d4b09a']],
  rust: [[0, '#4a0f0e'], [0.3, '#8a1f16'], [0.55, '#c23a20'], [0.8, '#e2603a'], [1, '#ff9a6a']],
  apron: [[0, '#2c1512'], [0.28, '#6b3420'], [0.55, '#a85a30'], [0.8, '#d18448'], [1, '#f2b57a']],
  apron2: [[0, '#25110f'], [0.3, '#54261b'], [0.55, '#7f3d26'], [0.8, '#a85a38'], [1, '#d08a5c']],
  copper: [[0, '#4a1d14'], [0.35, '#a04a24'], [0.65, '#e0853f'], [0.85, '#ffb873'], [1, '#ffe3b8']],
  iron: [[0, '#1d130f'], [0.3, '#40312a'], [0.55, '#6a5447'], [0.8, '#a88b77'], [1, '#ecd2b8']],
  linen: [[0, '#5c4238'], [0.3, '#a5846a'], [0.6, '#dcc19c'], [1, '#fff0d4']],
  gem: [[0, '#7a1604'], [0.5, '#e8500c'], [0.8, '#ff8f24'], [1, '#ffd884']],
  gem2: [[0, '#4c0618'], [0.5, '#b0122e'], [0.8, '#ee3a48'], [1, '#ffb4a4']],
  glass: [[0, '#2a1410'], [0.35, '#7a3412'], [0.65, '#e08a2c'], [1, '#ffeab0']],
};

export function make({ ramps = {} } = {}) {
  const RP = { ...RAMPS, ...ramps };
  const S = sculpture(RP); const T = person(S, P, RP); const { J, h, k } = P; const R = rng(23); const j = (a) => (R() * 2 - 1) * a;
  const zf = (p, f, a) => [p[0] * f, p[1] * f, p[2] + a];

  // ---- a sheet with thickness: P(u, v) its outer face, u across, v down; the rim is its own band, so a worn edge stays crisp
  const slab = (name, { at, nu = 8, nv = 8, th = 0.3, out, paint, skin, ao = 0.45, inner = true, us = null, closed = false }) => {
    const v = []; const I = []; const U = us ?? Array.from({ length: nu + 1 }, (_, i) => i / nu); const n1 = U.length; const G = [];
    for (let c = 0; c <= nv; c++) for (let a = 0; a < n1; a++) {
      const u = U[a]; const w = c / nv; const e = 0.012; const p = at(u, w);
      const du = sub(at(closed ? u + e : Math.min(1, u + e), w), at(closed ? u - e : Math.max(0, u - e), w)); const dv = sub(at(u, Math.min(1, w + e)), at(u, Math.max(0, w - e)));
      let n = unit(cross(du, dv)); if (dot(n, out(p, u, w)) < 0) n = mul(n, -1);
      G.push({ p, n, u, w, b: sub(p, mul(n, typeof th === 'function' ? th(u, w) : th)) });
    }
    const quad = (o, m) => { for (let c = 0; c < nv; c++) for (let a = 0; a < n1 - 1; a++) { const q = o + c * n1 + a; I.push(q, q + n1, q + 1, q + 1, q + n1, q + n1 + 1); } };
    for (const g of G) v.push({ p: g.p, n: g.n, ...paint({ ...g, face: 'out' }), skin: skin(g.p, g) }); quad(0);
    if (inner) { const o = v.length; for (const g of G) v.push({ p: g.b, n: mul(g.n, -1), ...paint({ ...g, face: 'in' }), skin: skin(g.p, g) }); quad(o); }
    const edge = (list, dir) => { const o = v.length; for (const [i, i2] of list) { const g = G[i]; const n = unit(sub(g.p, G[i2].p)); for (const p of [g.p, g.b]) v.push({ p, n, ...paint({ ...g, face: 'rim', dir }), skin: skin(g.p, g) }); } for (let i = 0; i < list.length - 1; i++) { const a = o + i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } };
    const row = (c, c2) => Array.from({ length: n1 }, (_, a) => [c * n1 + a, c2 * n1 + a]); const col = (a, a2) => Array.from({ length: nv + 1 }, (_, c) => [c * n1 + a, c * n1 + a2]);
    edge(row(0, 1), 'top'); edge(row(nv, nv - 1), 'hem'); if (!closed) { edge(col(0, 1), 'l'); edge(col(n1 - 1, n1 - 2), 'r'); }
    wind(v, I); T.M.push(name, v, I, { ao });
  };

  // ---- face: a crooked open grin, their left brow up
  T.head({ jaw: 1.06, chin: 1.12, cheek: 1.1, nose: 1.05, noseW: 1.3, blush: 0.75, neckR: 1.5, tris: 1800 });
  T.eye('L', { w: 1.14, h: 1.3, tilt: 0.17, lash: 0.28, wing: 0.36, lid: 0.06 });
  T.eye('R', { w: 1.14, h: 1.3, tilt: 0.17, lash: 0.3, wing: 0.36, lid: 0.22 });
  T.brow('L', { z: 2.02, tilt: -0.02, arch: 0.44, w: 0.27, tone: 0.1 });
  T.brow('R', { z: 1.42, tilt: 0.24, arch: 0.14, w: 0.29, tone: 0.1 });
  const G = { w: 1.5, z: -2.45, curve: 0.36, skew: 0.24, open: 0.92 }; const g0 = (x) => G.z + G.curve * (x / G.w) ** 2 + G.skew * (x / G.w); const g1 = (x) => g0(x) - G.open * Math.max(0, 1 - Math.abs(x / G.w) ** 2.2) ** 0.7;
  T.mouth({ kind: 'grin', ...G, th: 0.09, lower: false });
  T.strip('teeth full', { joint: 'mouth', lift: 0.095 * k, m: 'teeth', s: 0.92, n: 14, edge: (t) => { const x = mix(-G.w * 0.9, G.w * 0.9, t); return [[x, Math.max(g1(x) + 0.05, g0(x) - 0.5 * G.open)], [x, g0(x) - 0.02]]; } });
  T.strip('lip up', { joint: 'mouth', lift: 0.105 * k, m: 'lip', s: 0.52, n: 14, puff: 0.05, edge: (t) => { const x = mix(-G.w, G.w, t); const q = Math.sin(Math.PI * t) ** 0.7; return [[x, g0(x) - 0.04], [x, g0(x) + 0.02 + q * (0.2 - 0.07 * Math.exp(-((x / 0.22) ** 2)))]]; } });
  T.strip('lip low', { joint: 'mouth', lift: 0.05 * k, m: 'lip', s: 0.66, n: 14, puff: 0.07, edge: (t) => { const x = mix(-G.w * 0.95, G.w * 0.95, t); const q = Math.sin(Math.PI * t); return [[x, g1(x) - 0.27 * q - 0.02], [x, g1(x) + 0.03]]; } });
  // the lash line of the shut eye: it waits under the white, and the rig sinks the eye behind it when it shuts
  for (const s of SIDES) T.strip(`shut ${s}`, { joint: 'head', lift: 0.045 * k, m: 'ink', s: 0.15, n: 12, edge: (q) => { const u = mix(-0.98, 1.12, q); const v = -0.42 - 0.3 * (1 - (u / 1.1) ** 2) + 0.17 * u; const e = 0.045 + 0.09 * Math.sin(Math.PI * Math.min(1, q * 0.8 + 0.12)); return [[sg(s) * (1.86 + u), -0.5 + v + 0.35 - e], [sg(s) * (1.86 + u), -0.5 + v + 0.35 + e]]; } });
  // soot: two finger smears across the cheek
  for (const [i, [x0, z0, x1, z1, q]] of [[-3.45, -1.2, -2.05, -2.0, 0.2], [-3.3, -1.85, -2.45, -2.4, 0.13]].entries()) T.strip(`soot${i}`, { joint: 'head', lift: 0.03 * k, m: 'skin', s: 0.24, n: 8, edge: (t) => { const x = mix(x0, x1, t); const z = mix(z0, z1, t); const e = q * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)) ** 0.6 * (1 + 0.25 * Math.sin(t * 9 + i)); return [[x - e * 0.4, z - e], [x + e * 0.4, z + e]]; } });
  for (const s of SIDES) T.cuff(`earring ${s}`, h([sg(s) * 4.15, 0.1, -2.35]), [1, 0.25 * sg(s), 0], 0.62, { w: 0.14, t: 0.14, m: 'copper', s: 0.7, n: 12, sides: 4, skin: only('head') });

  // ---- hair: rows of locs drawn off the face to one tie high on the back of the head, then a fountain
  T.scalp({ front: 3.35, temple: 0.2, nape: -3.2, th: 0.18, s: 0.3, tris: 340 });
  const tieN = unit([0, 0.42, 0.9]); const jw = (n) => [[n, 1]];
  const loc = (name, pts, { r = 0.62, seg = 11, sides = 6, hot = 0.7, tone = 0, skin, end = 0.94, taper = 0.45, slim = 0.45, glow = 0.15, base = 0.3 }) => {
    const ph = R() * 6; const mid = add(TIE, [0, 0.8, -1.2]);
    S.sweep(name, { pts, seg, sides, caps: false, round: 1, ao: 0.62, skin, up: (t) => unit(add(sub(spline(pts, t), mid), [0, 0, 0.01])),
      ease: (u) => u ** 0.8, width: (t) => r * mix(0.72, 1, ss(0, 0.25, t)) * mix(1, slim, Math.max(0, (t - taper) / (1 - taper)) ** 1.25) * (t > end ? Math.sqrt(Math.max(0.004, 1 - ((t - end) / (1 - end)) ** 2)) : 1) * (1 + 0.075 * Math.sin(t * 17 + ph)),
      paint: ({ t, top, a }) => { const c = t - hot; const m = c < 0 ? 'hair' : c < 0.13 ? 'coal' : 'ember'; return { m, s: (c < 0 ? base + 0.32 * ss(0, 0.4, t) : c < 0.13 ? 0.45 : 0.36 + 0.5 * c) + 0.17 * top + 0.12 * Math.sin(a * 2 + t * 26 + ph) + tone, glow: c < 0.08 ? 0 : glow * ss(0.08, 0.26, c) }; } });
  };
  // the rows, combed back over the skull
  const tl = [0, 2.7, 4.75];
  for (let i = 0; i < 17; i++) {
    const az = -158 + i * (316 / 16); const f = Math.cos(az * DEG); const el0 = Math.abs(az) < 62 ? 25 + 9 * f : Math.abs(az) < 100 ? 6 : -28 - 10 * (Math.abs(az) - 100) / 60;
    const a = T.scalpAt(az, el0, 0.02); const from = mul(sub(a.p, P.C), 1 / k);
    const pts = [0, 0.25, 0.5, 0.75, 1].map((t) => { const q = lerp3(from, tl, t); const c = [0, 0.55, 0.75]; const d = unit(sub(q, c)); const e = 1 / Math.hypot(d[0] / 4.3, d[1] / 4.72, d[2] / 4.55); return t > 0.85 ? h(add(c, mul(d, e + 0.45))) : onto(T.cap, h(add(c, mul(d, 8))), mul(d, -1), 0.1 + 0.16 * Math.sin(Math.PI * t)); });
    loc(`row${i}`, pts, { r: 0.6, seg: 6, sides: 5, hot: 2, skin: only('head'), tone: 0.02 + j(0.05), end: 0.97, slim: 0.9, base: 0.32 });
  }
  // the tie: a rust wrap and a cast copper ring
  T.cuff('tie', add(TIE, mul(tieN, 0.35)), tieN, 1.62, { w: 0.55, t: 0.36, m: 'rust', s: 0.55, n: 14, sides: 6, skin: only('crown') });
  T.cuff('tie ring', add(TIE, mul(tieN, 1.05)), tieN, 1.76, { w: 0.24, t: 0.26, m: 'copper', s: 0.68, n: 16, sides: 5, skin: only('crown') });
  // the heart of the mass, never seen as such, only the dark between the locs
  T.garment('heart', { lo: zf(TIE, 1, 0).map((v, i) => v - [4, 4, 2][i]), hi: zf(TIE, 1, 0).map((v, i) => v + [4, 6, 6][i]), h: 0.36, tris: 90, m: 'hair', skin: only('crown'), add: [[cone(TIE, add(TIE, [0, 1.0, 2.2]), 1.2, 1.7), 0]], paint: () => ({ m: 'hair', s: 0.12 }) });
  /** One loc of the fountain: out along azimuth `az` (0 the front) by `reach`, up at `up`, drawn down by `fall`, then a flick at the tip. */
  const spout = (name, az, reach, up, fall, o = {}) => {
    const d = [Math.sin(az * DEG), -Math.cos(az * DEG), 0]; const r0 = 1.05; const wob = j(reach < 3 ? 0.3 : 0.8); const wp = j(2); const flick = o.flick ?? 0.5; const lean = o.lean ?? [0.9, 1.0, 0];
    const pts = Array.from({ length: 10 }, (_, i) => { const t = i / 9; const x = reach * (1 - (1 - t) ** 1.3); return add(add(TIE, mul(tieN, 0.5)), add(mul(d, r0 * (1 - 0.3 * t) + x), [lean[0] * t * t + wob * t * Math.sin(t * 2.6 + wp), lean[1] * t, up * t - fall * t * t + flick * Math.max(0, t - 0.75) * 4])); });
    const back = Math.max(0, -Math.cos(az * DEG)); const side = Math.sin(az * DEG);
    const skin = o.skin ?? ((p, { t }) => { const e = ss(0.12, 0.5, t); const e2 = ss(0.5, 0.85, t) * back; const w = [['crown', 1 - e], ['crownB', e * back * back * (1 - e2)], ['crownB2', e * back * back * e2]]; const rest = e * (1 - back * back); w.push([side > 0 ? 'crownL' : 'crownR', rest * Math.min(1, Math.abs(side) * 1.4)], ['crown', rest * (1 - Math.min(1, Math.abs(side) * 1.4))]); return w; });
    loc(name, pts, { r: (o.r ?? 0.68) + j(0.05), skin, tone: j(0.06), hot: (o.hot ?? 0.7) + j(0.06), seg: o.seg ?? 10, sides: o.sides ?? 6, taper: o.taper, slim: o.slim });
  };
  // the top: tall and swept over to their left, every tip curling down again
  [[-32, 5.6, 14.6, 11.2], [6, 5.8, 15.6, 11.6], [38, 6.4, 14.4, 11.2], [72, 6.8, 14.6, 11.6], [104, 6.6, 15.4, 11.8], [145, 6.0, 14.2, 11.0], [188, 6.0, 15.2, 11.6], [230, 5.8, 15.4, 11.6], [268, 5.6, 15.8, 11.6], [304, 5.6, 16.2, 11.8], [335, 1.9, 16.2, 9.8], [135, 2.4, 15.8, 9.6], [245, 1.9, 16.6, 9.8]].forEach(([a, r, u, f], i) => spout(`top${i}`, a + j(7), r, u + j(0.7), f, { r: 0.84, flick: 0, lean: [1.5, 1.1, 0], hot: 0.74, seg: 10, taper: 0.3, slim: 0.3 }));
  // the flare: out to the sides, arching over and down
  [[-58, 5.4, 10.4, 10.2], [42, 6.0, 10.4, 9.8], [68, 7.0, 10.0, 11.4], [90, 7.2, 8.6, 12.4], [112, 6.6, 9.0, 14.0], [250, 6.4, 9.0, 14.0], [270, 6.8, 8.6, 12.6], [290, 6.6, 9.8, 11.4]].forEach(([a, r, u, f], i) => spout(`flare${i}`, a + j(5), r, u + j(0.5), f, { r: 0.72, flick: 0.6 }));
  // the fall: long ones down the back
  [[118, 4.6, 5.6, 16.5], [138, 3.9, 5.2, 19.0], [156, 3.0, 6.4, 20.0], [171, 3.4, 5.0, 22.0], [188, 2.8, 6.4, 20.5], [204, 3.4, 5.2, 21.0], [222, 3.9, 5.6, 19.0], [243, 4.6, 5.4, 15.5]].forEach(([a, r, u, f], i) => spout(`fall${i}`, a + j(4), r, u, f + j(0.9), { r: 0.76, flick: 0.6, lean: [0.4, 0.3, 0], hot: 0.76, seg: 10, slim: 0.55 }));
  // loose at the temples, each with a copper bead
  for (const [n, s, az, len, y] of [['a', 'L', 64, 6.6, 0], ['b', 'L', 78, 5.0, 0.35], ['c', 'R', -62, 5.6, 0], ['d', 'R', -77, 7.0, 0.4]]) {
    const o = sg(s); const a = mul(sub(T.scalpAt(az, 16, -0.1).p, P.C), 1 / k); const pts = [a, add(a, [o * 0.45, -0.25, -1.2]), add(a, [o * 0.62, -0.3 + y * 0.4, -len * 0.5]), add(a, [o * 0.5, -0.42 + y, -len * 0.8]), add(a, [o * 0.85, -0.62 + y, -len])].map((p) => h(p));
    loc(`temple ${n}`, pts, { r: 0.4, seg: 9, sides: 6, hot: 0.72, base: 0.4, skin: (p, { t }) => { const e = ss(0.05, 0.5, t); return [['head', 1 - e], [`tem${s}`, e]]; } });
    const b = spline(pts, 0.52); T.cuff(`bead ${n}`, b, sub(spline(pts, 0.6), b), 0.42, { w: 0.3, t: 0.15, m: 'copper', s: 0.68, n: 8, sides: 4, skin: only(`tem${s}`) });
  }
  // the one that never stays up: down behind their left ear and over the shoulder's back
  for (const [i, [x, y, l, r]] of [[0, 0, 0, 0.62], [0.75, 0.75, -2.2, 0.55]].entries()) {
    const pts = [h([2.5, 3.0, -0.6]), h([3.7 + x * 0.6, 3.1 + y, -2.6]), [5.0 + x, 3.6 + y, 29.6], [5.5 + x, 3.9 + y, 27.0 - l * 0.2], [5.2 + x, 4.0 + y, 24.6 - l * 0.5], [5.8 + x, 3.7 + y, 22.2 - l]];
    loc(`stray${i}`, pts, { r, seg: 12, hot: 0.74, skin: (p, { t }) => { const a = ss(0.05, 0.35, t); const b = ss(0.45, 0.75, t); return [['head', 1 - a], ['stray1', a * (1 - b)], ['stray2', a * b]]; } });
    for (const u of i ? [0.55] : [0.48, 0.6]) { const c = spline(pts, u); T.cuff(`stray bead${i}${u}`, c, sub(spline(pts, u + 0.05), c), r + 0.03, { w: 0.22, t: 0.14, m: 'copper', s: 0.68, n: 8, sides: 4, skin: only(u > 0.55 ? 'stray2' : 'stray1') }); }
  }

  // ---- goggles, pushed up on the hairline
  const gsk = only('head');
  T.ring('goggle strap', T.cap, { z: (a) => P.C[2] + k * (3.75 - 3.1 * (1 - Math.cos(a * DEG)) / 2), n: 24, w: 0.42, t: 0.16, off: 0.42, m: 'leather', s: 0.5, skin: gsk, sides: 6 });
  for (const s of SIDES) {
    const o = sg(s); const a = T.scalpAt(o * 24, 43, 0.5); const out = unit(add(a.n, [0, -0.3, 0])); const c = add(a.p, mul(out, 0.35));
    T.cuff(`goggle cup ${s}`, sub(c, mul(out, 0.2)), out, 1.32, { w: 0.62, t: 0.22, m: 'leather', s: 0.42, n: 14, sides: 4, fwd: [0, 0, 1], skin: gsk });
    T.cuff(`goggle rim ${s}`, add(c, mul(out, 0.42)), out, 1.32, { w: 0.24, t: 0.3, m: 'brass', s: 0.64, n: 18, sides: 6, fwd: [0, 0, 1], skin: gsk });
    T.ball(`goggle lens ${s}`, add(c, mul(out, 0.22)), 1.2, { out, flat: 0.34, skin: gsk, seg: 14, rings: 6, ao: 0, paint: (q) => { const band = Math.abs(q[0] * 0.75 + q[1] * 0.66 - 0.32); return { m: 'glass', s: 0.38 + 0.28 * q[1] + (band < 0.17 ? 0.42 : 0) }; } });
  }
  { const a = T.scalpAt(0, 42, 0.95); T.ball('goggle bridge', a.p, 0.42, { m: 'brass', out: a.n, flat: 0.7, skin: gsk, seg: 8, rings: 5 }); }

  // ---- arms: bare and strong; the gauntlet covers their right one from above the elbow
  const D = Object.fromEntries(SIDES.map((s) => [s, { up: unit(sub(J.elbow[s], J.shoulder[s])), fo: unit(sub(J.wrist[s], J.elbow[s])) }]));
  for (const s of SIDES) {
    const o = sg(s); const L = s === 'L'; const sh = J.shoulder[s]; const el = J.elbow[s]; const wr = J.wrist[s]; const on = (t, q = [0, 0, 0]) => add(lerp3(sh, el, t), q); const of = (t, q = [0, 0, 0]) => add(lerp3(el, wr, t), q);
    const add0 = [[ell([1.85, 1.9, 1.95], add(sh, [o * 0.25, 0, -0.35])), 0], [cone(add(sh, [-o * 1.4, 0, -0.1]), on(0.3), 1.0, 1.3), 0.8], [ell([1.28, 1.25, 1.75], on(0.52, [o * 0.05, -0.55, 0])), 0.7], [ell([1.24, 1.2, 1.8], on(0.55, [o * 0.15, 0.65, 0.1])), 0.7], [cone(on(0.6), el, 1.15, 1.08), 0.6]];
    if (L) add0.push([cone(el, wr, 1.08, 0.78), 0.4], [ell([1.22, 1.2, 1.7], of(0.27, [o * 0.12, 0.05, 0])), 0.6]);
    T.garment(`arm ${s}`, { lo: [o > 0 ? 2.4 : -9.6, -2.8, L ? 16 : 20], hi: [o > 0 ? 9.6 : -2.4, 3.6, 30], h: 0.19, tris: L ? 640 : 380, m: 'skin', ao: 0.45, crease: 0.8, skin: T.near(['chest', `arm${s}`, `fore${s}`], 2.3), add: add0, paint: (p, n, { cav, ridge }) => (L && dot(sub(p, el), D.L.fo) > 2.1 ? { m: 'linen', s: 0.4 } : { m: 'skin', s: 0.78 - 0.9 * cav + 0.14 * (ridge - 0.3) + 0.1 * n[2] + 0.05 * -n[1] }) });
  }
  // their left: cloth wound from the palm up, a copper cuff over its end
  { const E = J.elbow.L; const W = J.wrist.L; const d = D.L.fo; const sk = T.near(['foreL']);
    for (let i = 0; i < 5; i++) { const t = 0.44 + i * 0.12; const r = mix(1.22, 0.86, ss(0.35, 0.95, t)); T.cuff(`wrap${i}`, lerp3(E, W, t), add(d, [j(0.16), (i % 2 ? 0.16 : -0.14), 0]), r, { w: 0.45, t: 0.16, m: 'linen', s: 0.6 + j(0.06), n: 11, sides: 5, skin: sk }); }
    T.cuff('cuff L', lerp3(E, W, 0.33), d, 1.34, { w: 0.42, t: 0.2, m: 'copper', s: 0.64, n: 14, sides: 5, skin: sk });
    T.hand('L', { size: 1.1, tris: 500, curl: [0.5, 0.56, 0.6, 0.64], thumb: 0.55, wristR: 0.72, paint: (p, n, { cav, ridge }) => (p[2] < 1.45 ? { m: 'linen', s: 0.62 - 0.6 * cav + 0.12 * Math.sin(p[2] * 9) } : { m: 'skin', s: 0.8 - 0.8 * cav + 0.2 * (ridge - 0.3) }) }); }

  // ---- the gauntlet
  { const s = 'R'; const E = J.elbow.R; const W = J.wrist.R; const d = D.R.fo; const u = D.R.up; const fore = only('foreR'); const upper = only('armR'); const hand = only('handR');
    const frame = (z) => { const f = across([0, -1, 0], z); const c = cross(z, f); return { f, o: mul(c, c[0] < 0 ? 1 : -1) }; };
    T.garment('gauntlet sleeve', { lo: [-10, -3, 15.6], hi: [-4, 4, 25.6], h: 0.24, tris: 180, m: 'leather', skin: T.near(['armR', 'foreR']), add: [[cone(sub(E, mul(u, 1.6)), E, 1.7, 1.9), 0], [cone(E, W, 1.9, 1.1), 0.5]], paint: cloth('leather', { s: 0.34 }) });
    const metal = (m, base = 0.5) => ({ n, face, w, a, dir }) => (face === 'rim' ? { m, s: dir === 'hem' ? 0.86 : 0.6 } : face === 'in' ? { m: 'iron', s: 0.08 } : { m, s: base + 0.24 * n[2] - 0.1 * n[1] + 0.12 * Math.sin(3 * Math.atan2(n[1], n[0]) + 1) + 0.16 * ss(0.75, 1, w) - 0.12 * ss(0.3, 0, w) });
    /** One hoop of plate round the limb: from h0 to h1 along `z` from `at`, its hem dipping on the outer side. */
    const hoop = (name, at, z, { h0, h1, r0, r1, m, sk, dip = 0.4, belly = 0.12, base, nu = 16, nv = 3, inner = false }) => { const F = frame(z); slab(name, { nu, nv, th: 0.2, closed: true, ao: 0.4, inner, skin: sk, out: (p) => { const q = sub(p, at); return sub(q, mul(z, dot(q, z))); }, paint: metal(m, base),
      at: (q, w) => { const a = q * Math.PI * 2; const side = Math.sin(a); const hh = mix(h0, h1 + dip * Math.max(0, side) ** 2, w); const r = mix(r0, r1, w) + belly * Math.sin(Math.PI * w); return add(add(at, mul(z, hh)), add(mul(F.f, Math.cos(a) * r), mul(F.o, side * r * 1.04))); } }); };
    hoop('plate wrist', E, d, { h0: 3.2, h1: 4.9, r0: 1.75, r1: 2.0, m: 'iron', sk: fore, dip: 0.2, belly: -0.05, inner: true });
    hoop('plate low', E, d, { h0: 1.9, h1: 3.75, r0: 2.2, r1: 2.12, m: 'copper', sk: fore, base: 0.42 });
    hoop('plate high', E, d, { h0: -0.1, h1: 2.45, r0: 2.35, r1: 2.38, m: 'iron', sk: fore, dip: 0.55, belly: 0.2 });
    hoop('plate upper', E, mul(u, -1), { h0: 0.6, h1: 2.6, r0: 2.15, r1: 2.6, m: 'iron', sk: upper, dip: 0.7, inner: true });
    T.cuff('gauntlet lip', sub(E, mul(u, 2.75)), u, 2.62, { w: 0.26, t: 0.28, m: 'copper', s: 0.66, n: 18, sides: 5, skin: upper });
    const Fe = frame(d); const elb = unit(add(mul(Fe.o, 0.75), [0, 0.75, 0]));
    T.ball('elbow cop', add(E, mul(elb, 2.2)), 1.45, { out: elb, flat: 0.5, m: 'copper', seg: 12, rings: 7, skin: (p) => [['armR', 0.45], ['foreR', 0.55]] });
    T.ball('elbow boss', add(E, mul(elb, 2.9)), 0.55, { out: elb, flat: 0.8, m: 'iron', seg: 8, rings: 5, skin: () => [['armR', 0.45], ['foreR', 0.55]] });
    // three vents on the outer face of the great plate: a dark slot with the ember line in it
    for (let i = 0; i < 3; i++) { const a = (-0.42 + i * 0.42); const r = 2.62; const at = (hh, q) => add(add(E, mul(d, hh)), add(mul(Fe.f, Math.sin(a + 0.6) * q), mul(Fe.o, Math.cos(a + 0.6) * q * 1.04))); const up = sub(at(1, 3), at(1, 2));
      T.tube(`vent slot${i}`, [at(0.45, r - 0.02), at(1.3, r + 0.03), at(2.2, r)], { r: 0.2, thick: 0.08, seg: 4, sides: 5, m: 'iron', s: 0.0, up, skin: fore, ao: 0 });
      T.tube(`vent${i}`, [at(0.6, r + 0.05), at(1.3, r + 0.1), at(2.05, r + 0.07)], { r: 0.09, thick: 0.07, seg: 4, sides: 4, m: 'ember', s: 0.45, glow: 0.8, up, skin: fore, ao: 0 }); }
    // the hand: a slab of a palm, fingers of three plates each
    const z = d; const x = Fe.f; const inw = mul(Fe.o, -1); const place = placeAt(W, [x, inw, z], 1.28);
    const f = field([-2.6, -2, -1.2], [3.2, 3.6, 5.6], 0.17); f.add(rbox([1.36, 0.72, 1.2], [0, 0, 1.35], 0.5), 0).add(cone([0, 0, -1], [0, 0, 0.6], 1.15, 1.1), 0.4);
    const kn = [];
    const seg = (a, b, r, q = 0.06) => { const e = unit(sub(b, a)); const X = [1, 0, 0]; const Xp = across(X, e); f.add(rbox([r, r * 0.98, dot(sub(b, a), e) / 2 + r * 0.55], lerp3(a, b, 0.5), r * 0.55, [Xp, cross(e, Xp), e]), q); };
    for (let i = 0; i < 4; i++) { let p = [1.03 - i * 0.69, 0.02, 2.45]; let a = 14 + i * 3; const L = [0.98, 1.06, 0.98, 0.8][i]; const r = [0.38, 0.39, 0.38, 0.35][i]; for (let q = 0; q < 3; q++) { const l = L * [1.0, 0.86, 0.62][q]; const e = add(p, [0, Math.sin(a * DEG) * l, Math.cos(a * DEG) * l]); seg(p, e, r * (1 - 0.05 * q)); if (q === 0) kn.push(p); p = e; a += [44, 40, 0][q]; } }
    seg([1.15, 0.2, 0.8], [1.8, 0.65, 1.7], 0.42, 0.2); seg([1.8, 0.65, 1.7], [1.72, 1.25, 2.6], 0.38);
    S.surface('gauntlet hand', f, { tris: 700, place, skin: hand, ao: 0.4, crease: 0.45, colour: 1.1, paint: (p, n, { cav, ridge }) => ({ m: 'iron', s: 0.76 - 1.0 * cav + 0.5 * (ridge - 0.3) + 0.16 * n[2] }) });
    const g = field([-2, -1.6, -0.4], [2, 0.4, 3.4], 0.15); g.add(rbox([1.22, 0.24, 0.95], [0, -0.86, 1.2], 0.2), 0); for (const p of kn) g.add(rbox([0.3, 0.26, 0.34], add(p, [0, -0.48, 0.08]), 0.18), 0.05);
    S.surface('gauntlet back', g, { tris: 300, place, skin: hand, ao: 0.35, crease: 0.4, paint: (p, n, { cav, ridge }) => ({ m: 'copper', s: 0.52 - 0.8 * cav + 0.45 * (ridge - 0.3) + 0.1 * n[2] }) });
    T.tube('hand vent', [[-0.7, -1.12, 1.2], [0, -1.14, 1.2], [0.7, -1.12, 1.2]].map(place.p), { r: 0.1, thick: 0.07, seg: 3, sides: 4, m: 'ember', s: 0.45, glow: 0.8, up: place.n([0, -1, 0]), skin: hand, ao: 0 });
  }

  // ---- the vest
  const hz = P.hipZ; const armCut = (x, y, z) => Math.abs(x) - (4.25 - 0.3 * ss(27.2, 24, z) + 0.12 * (z - 27));
  const gapV = (x, z) => 0.16 + 1.25 * ss(26.4, 28.9, z);   // open at the throat
  const body = [[ell([3.0, 2.15, 2.6], [0, 0.1, hz + 3.2]), 0], [ell([3.95, 2.4, 3.1], [0, 0.15, hz + 7.0]), 1.8], [ell([1.55, 1.35, 1.45], [1.45, -1.35, hz + 6.6]), 1.1], [ell([1.55, 1.35, 1.45], [-1.45, -1.35, hz + 6.6]), 1.1], [cone([-3.7, 0.3, P.shZ - 0.35], [3.7, 0.3, P.shZ - 0.35], 1.55), 1.4], [cone([0, 0.4, 27.4], [0, 0.35, 29.4], 2.1, 1.75), 1.0], ...SIDES.map((s) => [ell([1.7, 1.95, 2.0], [sg(s) * 3.7, 0.3, 26.75]), 0.6])];
  const vestM = { lo: [-5.6, -4, 19.4], hi: [5.6, 3.8, 30.2] };
  T.garment('neck skin', { lo: [-3.6, -3, 25], hi: [3.6, 2.6, 30.6], h: 0.24, tris: 130, m: 'skin', skin: T.near(['chest', 'neck']), add: [[ell([3.2, 1.9, 2.3], [0, 0.1, 26.4]), 0], [cone([0, 0.35, 27], [0, 0.3, 30.4], 1.65, 1.4), 1.0]], paint: (p, n, { cav }) => ({ m: 'skin', s: 0.7 - 0.7 * cav + 0.1 * n[2] }) });
  const hem = (x, y) => 21.35 - 0.9 * ss(2.2, 0, Math.abs(x - 0.6)) * (y < 0 ? 1 : 0.5);
  const vf0 = T.garment('vest0', { ...vestM, h: 0.2, build: false, add: body });
  const vf = T.garment('vest', { ...vestM, h: 0.2, tris: 1200, m: 'vest', crease: 1.0, add: body, skin: T.near(['root', 'chest', 'neck']),
    folds: (x, y, z) => 0.08 * ss(25, 21.5, z) * Math.sin(z * 3.2 + Math.abs(x) * 1.6 + y) + 0.05 * Math.sin(Math.abs(x) * 3 - z * 1.4),
    cut: (x, y, z) => Math.max(hem(x, y) - z, z - 29.0 - 0.3 * y, armCut(x, y, z), Math.min(gapV(x, z) - 0.16 - Math.abs(x), -0.5 - y, z - 26.4 > 0 ? 9 : -9)), paint: cloth('vest', { s: 0.56, ridge: 0.6 }) });
  // the front laps over to their left; copper piping on its edge, three buckled straps across it
  const lap = (z) => 1.55 + 0.1 * (z - 21) - 0.35 * ss(26, 28.6, z);
  T.panel('lap', vf, { lo: [-4.6, -4, 19.8], hi: [4, 0, 29.4], th: 0.2, tris: 480, m: 'vest', skin: T.near(['root', 'chest']), paint: cloth('vest', { s: 0.66, ridge: 0.6 }), cut: (x, y, z) => Math.max(x - lap(z), -3.6 - x, y + 0.7, hem(x, y) + 0.02 - z, z > 26.2 ? 0.1 + 1.25 * ss(26.4, 28.9, z) - Math.abs(x) : -1, z - 28.6) });
  const square = (name, at, n, w, hh, skin) => { const Y = across([0, 0, 1], n); const X = cross(Y, n); const pts = Array.from({ length: 15 }, (_, i) => { const a = ((i - 0.5) / 12) * Math.PI * 2; const e = (q) => Math.sign(q) * Math.abs(q) ** 0.45; return add(at, add(mul(X, e(Math.cos(a)) * w), mul(Y, e(Math.sin(a)) * hh))); }); S.sweep(name, { pts, seg: 14, sides: 4, caps: false, round: 1, ao: 0.2, skin, up: () => n, width: () => 0.13, thick: 0.13, paint: ({ top }) => ({ m: 'copper', s: 0.72 + 0.2 * top }) }); };
  const on = (x, z, off = 0.2) => onto(vf, [x, -7, z], [0, 1, 0], off); const trunk = T.near(['root', 'chest']);
  T.tube('lap piping', Array.from({ length: 9 }, (_, i) => { const z = mix(20.9, 27.6, i / 8); return on(lap(z), z, 0.22); }), { r: 0.13, seg: 14, sides: 5, m: 'copper', s: 0.66, skin: trunk });
  for (const [i, z] of [22.55, 24.4, 26.25].entries()) {
    const c = lap(z); T.strap(`buckle strap${i}`, vf, [on(c - 1.15, z + 0.08), on(c - 0.2, z), on(c + 0.65, z - 0.05), on(c + 1.35, z - 0.12)], { w: 0.3, t: 0.12, off: 0.3, seg: 8, sides: 5, dense: 8, m: 'leather', s: 0.55, skin: trunk });
    const q = on(c + 0.35, z - 0.02, 0.42); square(`buckle${i}`, q, vf.grad(...q), 0.46, 0.5, trunk);
  }
  for (const s of SIDES) { const o = sg(s); const c = [o * 3.95, 0.2, 26.4]; const pts = Array.from({ length: 21 }, (_, i) => { const a = ((i - 1) / 18) * Math.PI * 2; const e = [0, Math.cos(a), Math.sin(a)]; let p = c; for (let q = 0; q < 60; q++) { if (vf0.at(...p) > -0.02) break; p = add(p, mul(e, 0.08)); p = [o * (4.2 - 0.3 * ss(27.2, 24, p[2]) + 0.12 * (p[2] - 27)), p[1], p[2]]; } return p; });
    S.sweep(`armhole ${s}`, { pts, seg: 20, sides: 5, caps: false, round: 1, ao: 0.4, skin: T.near(['chest']), up: (t) => unit(sub(spline(pts, t), c)), width: () => 0.22, paint: ({ top }) => ({ m: 'copper', s: 0.58 + 0.2 * top }) }); }
  // the collar stands up round the neck, open at the throat
  slab('collar', { nu: 13, nv: 3, th: 0.3, ao: 0.45, skin: () => [['chest', 0.7], ['neck', 0.3]], out: (p) => [p[0], p[1] - 0.4, 0],
    at: (u, w) => { const a = mix(30, 330, u) * DEG; const b = (1 - Math.cos(a)) / 2; const z = mix(29.0 + 1.75 * b, 27.6 + 0.7 * b, w); const r = mix(2.55, 2.15, w) + 0.12 * Math.sin(w * 3); return [Math.sin(a) * r * 1.08, 0.45 - Math.cos(a) * r * 1.02, z]; },
    paint: ({ n, face, w }) => (face === 'in' ? { m: 'rust', s: 0.5 } : { m: face === 'rim' ? 'copper' : 'vest', s: (face === 'rim' ? 0.7 : 0.62) + 0.12 * n[2] + 0.1 * (1 - w) }) });
  T.tube('collar piping', Array.from({ length: 13 }, (_, i) => { const a = mix(30, 330, i / 12) * DEG; const b = (1 - Math.cos(a)) / 2; return [Math.sin(a) * 2.42 * 1.08, 0.45 - Math.cos(a) * 2.42 * 1.02, 29.03 + 1.75 * b]; }), { r: 0.17, seg: 20, sides: 5, m: 'copper', s: 0.64, skin: () => [['chest', 0.7], ['neck', 0.3]] });

  // ---- the sash
  const sf = T.garment('sash', { lo: [-4.8, -3.8, 18], hi: [4.8, 3.9, 22.6], h: 0.2, tris: 380, m: 'rust', skin: trunk, add: [[ell([3.8, 2.78, 3.4], [0, 0.1, 20.0]), 0]], cut: (x, y, z) => Math.max(18.4 - z, z - 21.9 - 0.12 * x), folds: (x, y, z) => 0.13 * Math.sin(z * 4.6 + x * 0.55 + 0.5 * Math.sin(y * 1.4)), paint: cloth('rust', { s: 0.62, cav: 1.2 }) });

  // ---- trousers: baggy, gathered into the boots
  T.garment('trousers', { lo: [-6.6, -3.8, 5.6], hi: [6.6, 3.8, 20], h: 0.22, tris: 1150, m: 'trouser', crease: 1.1,
    add: [[ell([3.35, 2.35, 2.3], [0, 0.15, hz + 0.6]), 0], ...SIDES.map((s) => [cone(J.hip[s], add(J.knee[s], [0, 0, 0.8]), 1.92, 1.95), 1.0]), ...SIDES.map((s) => [ell([2.2, 2.1, 2.3], add(J.knee[s], [sg(s) * 0.1, 0.2, -1.6])), 1.2])],
    folds: (x, y, z) => { const a = Math.abs(x); return 0.2 * ss(12.5, 9, z) * Math.sin(z * 2.7 + Math.sin(a * 1.8 + y) * 1.6) + 0.1 * ss(11, 16, z) * Math.sin(z * 1.8 + a * 2.2 + y * 1.2); }, cut: (x, y, z) => 6.1 - z, paint: cloth('trouser', { s: 0.6, cav: 0.9 }) });

  // ---- boots: steel toes, copper on the shin
  for (const s of SIDES) {
    const b = T.boot(s, { top: 6.9, r: 1.85, r0: 1.5, toe: 1.2, wide: 1.22, len: 1.04, tris: 500, turn: 10, folds: (x, y, z) => 0.05 * ss(1.8, 3, z) * ss(6.4, 4.4, z) * Math.sin(z * 3.6 + y), paint: cloth('leather', { s: 0.42, ridge: 0.6 }) });
    const ft = only(`foot${s}`); const sk = only(`shin${s}`); const box = { lo: [-2.8, -5, 0], hi: [2.8, 0.6, 7.6], place: b.place };
    T.panel(`toe cap ${s}`, b.f, { ...box, hi: [2.8, -1, 3.2], th: 0.2, tris: 190, m: 'iron', skin: ft, cut: (x, y, z) => Math.max(y + 2.5 - 0.1 * x * x, 0.35 - z), paint: (p, n, { ridge }) => ({ m: 'iron', s: 0.62 + 0.3 * n[2] + 0.3 * (ridge - 0.3) }) });
    T.panel(`shin plate ${s}`, b.f, { ...box, lo: [-2.4, -3, 2.6], th: (x) => 0.2 + 0.22 * Math.max(0, 1 - Math.abs(x) / 1.3), tris: 190, m: 'copper', skin: sk, cut: (x, y, z) => Math.max(y + 0.35 + 0.16 * x * x, 3.3 + 0.25 * Math.abs(x) - z, z - 6.3 + 0.3 * Math.abs(x)), paint: (p, n, { ridge, cav }) => ({ m: 'copper', s: 0.5 + 0.2 * n[2] + 0.35 * (ridge - 0.3) - 0.5 * cav }) });
    T.cuff(`boot cuff ${s}`, b.place.p([0, 0.1, 6.75]), [0, 0, 1], 1.9, { w: 0.42, t: 0.24, m: 'leather', s: 0.62, n: 18, sides: 6, skin: sk });
    T.cuff(`boot strap ${s}`, b.place.p([0, 0.05, 2.75]), [0, 0.35, 1], [1.62, 1.72], { w: 0.28, t: 0.16, m: 'copper', s: 0.5, n: 16, sides: 5, skin: only(`shin${s}`) });
  }

  // ---- the apron: one hide split up the front, a shorter panel over each hip
  const rad = (z) => [mix(3.82, 5.7, ss(19.5, 9, z)), mix(2.72, 3.75, ss(19.5, 7, z))];
  const hang = (a, z, off = 0) => { const [rx, ry] = rad(z); const q = a * DEG; const f = off + 0.24 * ss(18, 9, z) * Math.sin(a * 0.105 + z * 0.12); return [Math.sin(q) * (rx + f), 0.1 - Math.cos(q) * (ry + f), z]; };
  const ow = (p) => [p[0], p[1], 0];
  for (const s of SIDES) {
    const o = sg(s); const leg = `leg${s}`; const jt = `apron${s}`;
    const w = (p) => { const t = ss(19.0, 15.2, p[2]) * 0.96; const b = ss(12.5, 8.5, p[2]); return [['root', 1 - t], [leg, t * (1 - b)], [jt, t * b]]; };
    const hemZ = (u) => (s === 'L' ? 7.5 : 8.3) + 0.45 * Math.sin(u * 9 + (s === 'L' ? 0 : 2)) + 0.3 * Math.sin(u * 21 + 1) + 0.9 * u * u;
    const front = (u, v, off = 0) => { const z = mix(19.3, hemZ(u), v); const g = 0.6 + 7.5 * ss(16.8, 9, z); return hang(o * mix(g, 58 + 3 * v, u), z, off + 0.22 + 0.4 * ss(18.5, 15.5, z)); };
    slab(`apron ${s}`, { nu: 8, nv: 10, th: 0.3, ao: 0.4, out: ow, skin: w, at: front,
      paint: ({ p, n, face, u, w: v, dir }) => { const burn = ss(0.74 + 0.1 * Math.sin(u * 11 + o * 2), 1.02, v); return face === 'in' ? { m: 'apron2', s: 0.3 } : { m: 'apron', s: (face === 'rim' ? (dir === 'hem' ? 0.3 : 0.86) : 0.62 + 0.16 * Math.sin(u * 7.5 + v * 2.2 + o) * v) - 0.42 * burn + 0.05 * n[2] }; } });
    // the seam that runs along the edge
    T.tube(`apron seam ${s}`, Array.from({ length: 9 }, (_, i) => front(0.1, 0.06 + 0.9 * i / 8, 0.03)), { r: 0.07, thick: 0.05, seg: 12, sides: 4, m: 'apron', s: 0.98, up: [0, -1, 0], skin: w, ao: 0.2 });
    // a repair on each: a patch of other leather, big pale stitches
    const [u0, u1, v0, v1] = s === 'L' ? [0.32, 0.78, 0.5, 0.7] : [0.3, 0.72, 0.46, 0.63]; const patch = (u, v, off = 0) => front(mix(u0, u1, u + 0.07 * Math.sin(v * 5)), mix(v0, v1, v + (s === 'L' ? 0.16 : -0.14) * u), 0.13 + off);
    slab(`patch ${s}`, { nu: 4, nv: 4, th: 0.2, inner: false, ao: 0.3, out: ow, skin: w, at: patch, paint: ({ face }) => (s === 'L' ? { m: 'rust', s: face === 'rim' ? 0.35 : 0.52 } : { m: 'vest', s: face === 'rim' ? 0.4 : 0.62 }) });
    for (let i = 0; i < 10; i++) { const e = [0, 0, 0, 1, 1, 2, 2, 2, 3, 3][i]; const t = e % 2 ? 0.3 + (i % 5 - 3) * 0.4 : 0.18 + (i % 5) * 0.32; const [a, b] = [[[t, -0.1], [t, 0.16]], [[1.08, t], [0.84, t]], [[t, 1.1], [t, 0.84]], [[-0.08, t], [0.16, t]]][e]; T.tube(`stitch ${s}${i}`, [patch(...a, 0.03), lerp3(patch(...a, 0.13), patch(...b, 0.13), 0.5), patch(...b, 0.05)], { r: 0.09, seg: 2, sides: 4, caps: false, m: 'linen', s: 0.8, up: ow(patch(0.5, 0.5)), skin: w, ao: 0 }); }
    // over the hip: shorter, darker, under the front one
    const side = (u, v) => hang(o * mix(48, 114, u), mix(19.3, 12.2 + 0.5 * Math.sin(u * 8 + o) + 1.6 * (u - 0.5) ** 2 + (s === 'L' ? 0 : -0.7), v), 0.02 + 0.42 * v ** 0.5);
    slab(`hip panel ${s}`, { nu: 7, nv: 7, th: 0.28, ao: 0.4, out: ow, at: side, skin: (p) => { const t = ss(18.2, 13, p[2]); return [['root', 1 - 0.95 * t], [leg, 0.45 * t], [`hip${s}`, 0.5 * t]]; },
      paint: ({ n, face, u, w: v, dir }) => (face === 'in' ? { m: 'apron2', s: 0.2 } : { m: 'apron2', s: (face === 'rim' ? 0.85 : 0.6 + 0.1 * Math.sin(u * 9)) - 0.3 * ss(0.75, 1.02, v) }) });
  }
  // the sash is knotted at the back; two ends hang over the trousers
  T.ball('knot', [0.5, 3.05, 20.2], 0.85, { m: 'rust', out: [0, 1, 0], flat: 0.6, s: 0.58, seg: 9, rings: 6, skin: only('root') });
  for (const [i, [a0, a1, z1, sk]] of [[171, 150, 9.6, 'L'], [168, 186, 11.6, 'R']].entries()) slab(`sash end${i}`, { nu: 3, nv: 8, th: 0.2, ao: 0.35, out: ow, at: (u, v) => { const z = mix(20.3, z1 + 0.9 * (u - 0.5), v); return hang(mix(a0, a1, v) + (u - 0.5) * mix(10, 26, v), z, 0.1 + 0.35 * i + 0.14 * Math.sin(v * 9 + u * 5)); }, skin: (p) => { const t = ss(18.5, 12, p[2]) * 0.8; return [['root', 1 - t], [`leg${sk}`, t]]; },
    paint: ({ n, face, u, w: v }) => (face === 'in' ? { m: 'rust', s: 0.25 } : { m: v > 0.86 && v < 0.96 ? 'copper' : 'rust', s: (face === 'rim' ? 0.8 : 0.58 + 0.16 * Math.sin(u * 9 + v * 4)) }) });
  // the belt, its cast buckle: a ring round a bar, their guild's mark
  const bf = T.garment('belt0', { build: false, lo: [-5.4, -4.4, 16.6], hi: [5.4, 4.6, 21.6], h: 0.24, add: [[ell([4.1, 3.0, 5.5], [0, 0.1, 19.1]), 0]] });
  T.ring('belt', bf, { z: (a) => 19.1 - 0.012 * a * 0, w: 0.72, t: 0.2, off: 0.02, n: 28, m: 'leather', s: 0.5, sides: 6, skin: only('root') });
  const bk = onto(bf, [0, -7, 19.1], [0, 1, 0], 0.32); T.cuff('buckle ring', bk, [0, -1, 0], 0.98, { w: 0.2, t: 0.24, m: 'copper', s: 0.66, n: 20, sides: 6, fwd: [0, 0, 1], skin: only('root') });
  T.tube('buckle bar', [add(bk, [-0.9, 0, 0.0]), add(bk, [0.9, 0, 0])], { r: 0.2, seg: 2, sides: 5, m: 'copper', s: 0.7, up: [0, -1, 0], skin: only('root') });

  // ---- orbs: two finished, one ring just out of the mould
  const hangOrb = (a) => { const d = [Math.sin(a * DEG), -Math.cos(a * DEG), 0]; const p = onto(bf, [d[0] * 9, d[1] * 9, 17.6], mul(d, -1), 0.6); return { p: [p[0], p[1], 17.35], out: unit([d[0], d[1], 0.12]) }; };
  const hangL = () => [['root', 0.4], ['legL', 0.6]]; const o1 = hangOrb(33); T.orb('orb1', o1.p, 1.12, { glow: 0.15, out: o1.out, skin: hangL });
  const o2 = hangOrb(-35); T.orb('orb2', o2.p, 1.12, { glow: 0.12, out: o2.out, metal: 'iron', gem: 'gem2', skin: () => [['root', 0.4], ['legR', 0.6]] });
  const o3 = hangOrb(66); T.cuff('fresh ring', o3.p, o3.out, 0.84, { w: 0.38, t: 0.27, n: 20, sides: 7, fwd: [0, 0, 1], skin: hangL, ao: 0.2, paint: ({ top }) => (top < -0.4 ? { m: 'ember', s: 0.75, glow: 0.7 } : { m: 'copper', s: 0.6 + 0.22 * top }) });

  // ---- the hammer through its loop, behind the left hip
  { const sk = only('hammer'); const a = [3.75, 2.75, 19.9]; const d = unit([0.12, 0.16, -1]); const X = unit([0.75, -0.66, 0]); const at = (t) => add(a, mul(d, t));
    T.tube('hammer haft', [at(-0.6), at(2), at(4.4), at(6.6)], { r: (t) => 0.3 + 0.08 * ss(0.6, 1, t), seg: 6, sides: 7, m: 'leather', s: 0.72, up: X, skin: sk });
    const g = field(sub(a, [2.6, 2.6, 1.8]), add(a, [2.6, 2.6, 1.6]), 0.17); const B = [X, unit(cross(d, X)), d]; g.add(rbox([1.0, 0.72, 0.72], a, 0.16, B), 0).add(rbox([0.42, 0.86, 0.86], add(a, mul(X, 1.35)), 0.14, B), 0.1).add(rbox([0.45, 0.8, 0.4], add(a, mul(X, -1.3)), 0.14, B), 0.12);
    S.surface('hammer head', g, { tris: 220, skin: sk, ao: 0.35, crease: 0.5, paint: (p, n, { ridge, cav }) => ({ m: 'iron', s: 0.55 + 0.5 * (ridge - 0.3) - 0.5 * cav + 0.16 * n[2] }) });
    T.cuff('hammer loop', at(1.3), d, 0.55, { w: 0.4, t: 0.16, m: 'leather', s: 0.5, n: 12, sides: 5, skin: only('root') }); }

  return S.finish({ aoGain: 0.5, lift: 0.1, cull: 0.004 });
}
export const build = () => make();
