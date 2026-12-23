// The Gatekeeper: opens the gate at six, shuts it at ten and knows every cart by the squeak of its axle. About thirty-five, square, dependable,
// a little proud of the lantern. A watchman, not a soldier: he carries keys, a light, a whistle and a flag to wave carts through.
//
// Reads as: broad shoulders in ochre panels on a short dove-grey field jacket, a soft grey cap pushed back with the brass token on it, a strong
// jaw and one raised brow, a leather cross-belt, thick gloves, knee-guards over high boots, big keys and a lantern at the belt, a rolled signal flag on the back.
import { sculpture } from '../../src/sculpt.mjs';
import { BASE, SIDES, add, cloth, cone, cross, ell, mix, mul, only, onto, person, placeAt, plan, rbox, rng, sg, spline, ss, sub, unit } from './_human.mjs';
import { COLOURS, bell, coat, collar, sleeve, token } from './_livery.mjs';

export const P = plan({ wide: 1.18, hips: 1.14, limb: 1.18, legs: 1.02, torso: 1.03, head: 1.02, spread: 1.3 });
export const RAMPS = {
  ...BASE, ...COLOURS, skin: [[0, '#5f261a'], [0.3, '#a04e30'], [0.55, '#c67348'], [0.75, '#da8f5e'], [1, '#f0b588']],   // SKIN.tan, a shade redder: it stood out yellow beside the ochre
  hair: [[0, '#54301c'], [0.25, '#8c5c34'], [0.5, '#ce8e4e'], [0.75, '#f2b874'], [1, '#ffe2b4']],
  iris: [[0, '#0e2430'], [0.35, '#245a72'], [0.7, '#5aa6b8'], [1, '#c2eeee']],
  ochre: [[0, '#5c2408'], [0.28, '#a8500e'], [0.55, '#e2861a'], [0.8, '#ffae3c'], [1, '#ffdc94']],
  boot: [[0, '#22100c'], [0.3, '#47231a'], [0.55, '#6e3a28'], [0.8, '#9c5e40'], [1, '#d29a70']],
  glove: [[0, '#40200f'], [0.3, '#7a4420'], [0.55, '#b0703a'], [0.8, '#d89a5a'], [1, '#f8cc92']],
  wood: [[0, '#33170e'], [0.45, '#7a4322'], [0.8, '#b87742'], [1, '#e6b078']],
  flame: [[0, '#c0520c'], [0.5, '#ff9a2c'], [1, '#ffe08c']],
};
/** Pivots of what hangs at the belt. */
export const HANG = { lamp: [2.75, -3.25, P.hipZ + 1.3], keys: [-3.9, -1.5, P.hipZ + 1.2] };

export function make({ ramps = {} } = {}) {
  const RR = { ...RAMPS, ...ramps };
  const S = sculpture(RR); const T = person(S, P, RR); const { J, h, k } = P; const R = rng(31); const j = (a) => (R() * 2 - 1) * a;
  const H = P.hipZ; const Sh = P.shZ; const N = P.neckZ; const head = only('head'); const chest = only('chest'); const hip = only('root'); const trunk = T.near(['root', 'chest']);

  // ---- face: a jaw to rest a gate on, one brow up
  T.head({ jaw: 1.34, chin: 1.25, cheek: 0.9, nose: 1.2, noseW: 1.3, blush: 0.55, brow: 0.12, neckR: 1.5, long: 0.1, tris: 2000 });
  for (const s of SIDES) { const up = s === 'L' ? 1 : 0; T.eye(s, { w: 1.02, h: 1.14, z: -0.48, lid: up ? 0.08 : 0.2, tilt: 0.02, lash: 0.24, wing: 0.1, irisR: [0.74, 0.92], shut: true });
    T.brow(s, { z: 1.42 + 0.36 * up, from: 0.72, to: 2.85, w: 0.31, thick: 0.24, arch: 0.2 + 0.12 * up, tilt: up ? 0.05 : 0.12, tone: 0.2 }); const o = sg(s);
    T.strip(`fold ${s}`, { joint: 'head', lift: 0.03 * k, m: 'skin', s: 0.54, n: 6, edge: (t) => { const x = mix(1.18, 1.66, t); const z = mix(-1.95, -2.75, t); const w = 0.055 * Math.sin(Math.PI * mix(0.1, 1, t)) + 0.004; return [[o * (x - w), z], [o * (x + w), z]]; } }); }
  T.mouth({ w: 0.98, z: -2.78, curve: 0.14, skew: 0.14, th: 0.1 });
  T.strip('chin dent', { joint: 'head', lift: 0.03 * k, m: 'skin', s: 0.44, n: 5, edge: (t) => { const z = mix(-3.85, -4.2, t); const w = 0.07 * Math.sin(Math.PI * t) + 0.004; return [[-w, z], [w, z]]; } });

  // ---- short fair hair
  T.scalp({ th: 0.28, front: 2.85, temple: 0.5, nape: -2.9, s: 0.42, tris: 420 });
  const L = (n, path, o = {}) => T.lock(`hair ${n}`, { path, tone: j(0.05), base: 0.42, end: 0.7, shine: 0.22, tip: 1.9, root: 0.75, seg: 8, ...o });
  for (let i = 0; i < 10; i++) { const a = 92 + i * 19.6; L(`nape${i}`, [[a, 10, 0.2], [a + 2, -12, 0.5], [a + j(5), -31 - 5 * Math.sin(i * 1.7), 0.42]], { W: 0.98 }); }
  for (let i = 0; i < 9; i++) { const a = 96 + i * 21; L(`mid${i}`, [[a, 40, 0.2], [a + 2, 16, 0.6], [a + 5 + j(5), -8, 0.7]], { W: 1.1 }); }
  for (const o of [1, -1]) for (let i = 0; i < 4; i++) L(`side${o}${i}`, [[o * (52 + i * 12), 36, 0.25], [o * (57 + i * 12), 14, 0.55], [o * (62 + i * 12), -9 - (i === 1 ? 14 : i === 0 ? 4 : 0), 0.4]], { W: 0.74, base: 0.36 });
  // the tuft the cap leaves free: brushed up and over to their right
  for (const [i, [a, z, b, w]] of [[36, 27, 30, 0.7], [24, 19, 6, 1.12], [6, 27, -12, 0.62], [0, 20, -30, 1.2], [-20, 26, -40, 0.66], [-32, 17, -58, 0.95]].entries()) L(`tuft${i}`, [[a, 52, 0.3], [a - 4, 42, 1.1], [mix(a, b, 0.6), 33, 1.45], [b, z, 0.95]], { W: w, seg: 11, full: 0.42, tone: 0.05 + j(0.03) });

  // ---- the cap: soft, dove grey, pushed well back, an ochre band, a short turned-up brim, the token in front
  { const back = 25 * Math.PI / 180; const Z = [0, Math.sin(back), Math.cos(back)]; const Y = [0, Math.cos(back), -Math.sin(back)]; const place = placeAt(h([0, 1.15, 3.0]), [[1, 0, 0], Y, Z], k); const w = (p) => place.p(p); const dir = (v) => add(add(mul([1, 0, 0], v[0]), mul(Y, v[1])), mul(Z, v[2]));
    const az2 = (x, y) => Math.atan2(x, -y);
    T.garment('cap', { lo: [-6.6, -6.6, -0.8], hi: [6.6, 7.0, 5.2], h: 0.24, tris: 760, m: 'coat', place, skin: head, whole: true, ao: 0.3, add: [[ell([5.35, 5.6, 1.75], [0, 0.35, 2.15]), 0], [ell([4.95, 4.95, 2.2], [0, 0, 0.9]), 0.6]],
      folds: (x, y, z) => -0.16 * ss(1.0, 2.2, z) * Math.exp(-(((((az2(x, y) / (Math.PI / 4) + 100.5) % 1) - 0.5) / 0.09) ** 2)) * ss(0.4, 1.6, Math.hypot(x, y)) + 0.07 * Math.sin(az2(x, y) * 9 + z * 2) * ss(2.4, 1.0, z), cut: (x, y, z) => 0.1 - z, paint: cloth('coat', { s: 0.6, cav: 0.9 }) });
    T.ball('cap button', w([0, 0.35, 3.98]), 0.55, { m: 'ochre', s: 0.55, out: Z, flat: 0.55, seg: 8, rings: 4, skin: head });
    T.cuff('cap band', w([0, 0, 0.55]), Z, [4.86 * k, 4.86 * k], { w: 0.62, t: 0.2, m: 'slate', s: 0.58, n: 30, sides: 6, round: 0.4, skin: head });
    T.garment('brim', { lo: [-5.4, -8.2, -1.2], hi: [5.4, -1.2, 2.6], h: 0.2, tris: 360, place, skin: head, m: 'coat', add: [[ell([4.3, 2.5, 3.0], [0, -4.0, 0.2]), 0]], cut: (x, y, z) => { const m = 0.35 + 0.16 * (-y - 4.6) + 0.055 * x * x * -1 + 0.35; return Math.max(Math.abs(z - m) - 0.2, 4.55 - Math.hypot(x, y)); }, paint: (p, n) => ({ m: n[2] < 0 ? 'slate' : 'coat', s: 0.6 + 0.12 * n[2] }) });
    T.tube('brim rim', Array.from({ length: 15 }, (_, i) => { const a = mix(-1.35, 1.35, i / 14); const x = 4.2 * Math.sin(a); const y = -4 - 2.4 * Math.cos(a); return w([x, y, 0.7 + 0.16 * (-y - 4.6) - 0.055 * x * x]); }), { r: 0.27, seg: 20, sides: 6, m: 'slate', s: 0.62, up: Z, skin: head, ao: 0.15 });
    token(T, 'token', w([0, -5.3, 1.75]), 1.15, { out: unit(dir([0, -1, 0.05])), skin: head, loop: false, up: Z }); }

  // ---- the jacket: short, square, buttoned to the collar
  const HEM = H - 1.9; const WZ = H + 1.5;
  const C = coat(T, P, { gap: () => -1, hem: (a) => HEM + 0.15 * Math.cos(a), hip: H, folds: 0.12, skirts: false, tris: 1700, shR: 1.72, shIn: 0.95, neck: [1.75, 1.7],
    keys: [[HEM - 0.8, 4.95, 3.55, 0.1], [H - 0.2, 4.7, 3.35, 0.08], [WZ, 4.0, 2.85, 0.02], [H + 6.4, 4.35, 2.95, 0], [Sh - 0.6, 4.1, 2.55, 0.2], [Sh + 0.7, 3.1, 2.25, 0.3], [N, 2.45, 2.1, 0.35], [N + 1.1, 2.1, 1.9, 0.35]], paint: cloth('coat', { s: 0.56, cav: 0.8, ridge: 0.08 }) });
  const F = C.front;
  T.garment('neckerchief', { lo: [-3.2, -3.4, N - 1.2], hi: [3.2, 3.4, N + 1.8], h: 0.2, tris: 220, m: 'slate', skin: T.near(['neck', 'chest']), add: [[bell([[N - 0.8, 2.0, 1.85, 0.3], [N + 0.5, 1.95, 1.85, 0.3], [N + 1.3, 1.7, 1.65, 0.3]]), 0]], folds: (x, y, z) => 0.08 * Math.sin(z * 5 + x), paint: cloth('slate', { s: 0.66 }) });
  collar(T, P, { m: 'coat', inner: 'ochre', r: [2.55, 2.3], up: 1.45, front: 0.15, open: 0.75, flare: 0.5, s: 0.6 });
  // ochre over the shoulders, a point front and back, edged in leather
  const pz = (x, y) => (y > 0 ? Sh - 3.0 + 0.36 * Math.abs(x) : Sh - 2.3 + 0.12 * Math.abs(x));
  T.panel('yoke', C.f, { lo: [-7, -4.4, Sh - 3.8], hi: [7, 4.4, N + 0.6], th: 0.22, tris: 620, m: 'ochre', skin: C.W, paint: cloth('ochre', { s: 0.6, ridge: 0.1 }), cut: (x, y, z) => Math.max(pz(x, y) - z, z - N - 0.1, y < 0 ? 0.9 - Math.abs(x) : -9) });
  for (const [n, y0, x0] of [['back', 9, -3.7], ['front L', -9, 0.95], ['front R', -9, -3.7]]) T.strap(`yoke edge ${n}`, null, Array.from({ length: n === 'back' ? 19 : 9 }, (_, i) => { const x = n === 'back' ? mix(-3.7, 3.7, i / 18) : mix(x0, x0 + 2.75, i / 8); return onto(C.f, [x, y0, pz(x, y0)], [0, -Math.sign(y0), 0], 0.14); }), { w: 0.16, t: 0.17, seg: n === 'back' ? 16 : 7, sides: 5, m: 'cream', s: 0.66, skin: C.W, dense: 18 });
  // the closing: a placket with five brass buttons, two pockets, a hem band
  T.strap('placket', null, Array.from({ length: 10 }, (_, i) => F(0, mix(HEM + 0.4, N - 0.5, i / 9), 0.04)), { w: 0.72, t: 0.14, seg: 14, sides: 6, m: 'coat', s: 0.78, skin: C.W, dense: 16, edge: 0.2 });
  for (let i = 0; i < 4; i++) T.ball(`button ${i}`, F(0, N - 1.5 - i * 1.95, 0.24), 0.36, { m: 'brass', flat: 0.6, seg: 8, rings: 4, skin: C.W });
  for (const o of [1, -1]) { const cx = 2.35; const cz = H + 5.6; if (o < 0) { T.panel('pocket', C.f, { lo: [-4, -4.6, cz - 1.8], hi: [-0.8, 0, cz + 1.6], h: 0.18, th: 0.24, tris: 110, m: 'coat', skin: C.W, paint: cloth('coat', { s: 0.6 }), cut: (x, y, z) => Math.max(Math.abs(x + cx) - 1.05, Math.abs(z - cz) - 1.15, y + 0.5) });
      T.panel('pocket flap', C.f, { lo: [-4.2, -4.8, cz - 0.4], hi: [-0.6, 0, cz + 1.8], h: 0.18, th: 0.36, tris: 110, m: 'ochre', skin: C.W, cut: (x, y, z) => Math.max(Math.abs(x + cx) - 1.2, z - cz - 1.25, cz + 0.3 - z + 0.25 * Math.abs(x + cx), y + 0.5) }); }
    T.panel(`side pocket ${o}`, C.f, { lo: [o > 0 ? 1.4 : -4.4, -4.4, HEM], hi: [o > 0 ? 4.4 : -1.4, 0, HEM + 2.2], h: 0.18, th: 0.26, tris: 110, m: 'coat', skin: C.W, paint: cloth('coat', { s: 0.74 }), cut: (x, y, z) => Math.max(Math.abs(o * x - 2.75) - 1.15, Math.abs(z - HEM - 1.2) - 0.42, y + 0.3) }); }
  T.ring('hem', C.f, { z: (a) => HEM + 0.42 + 0.15 * Math.cos(a / 57.3), n: 30, w: 0.4, t: 0.16, sides: 5, m: 'ochre', s: 0.56, skin: C.W });

  // ---- belt and cross-belt
  const bz = WZ + 0.35; T.ring('belt', C.f, { z: bz, w: 0.72, t: 0.22, off: 0.16, m: 'leather', s: 0.56, n: 28, sides: 6, round: 0.3, skin: trunk });
  T.garment('buckle', { lo: [-1.6, -4.6, bz - 1.4], hi: [1.6, -1.8, bz + 1.4], h: 0.16, tris: 130, m: 'brass', skin: trunk, add: [[rbox([1.0, 0.18, 0.82], F(0, bz, 0.42), 0.18), 0]], sub: [[rbox([0.55, 0.5, 0.4], F(0, bz, 0.42), 0.1), 0.08]], paint: (p, n) => ({ m: 'brass', s: 0.62 + 0.2 * n[2] }) });
  const cb = { w: 0.62, t: 0.15, off: 0.3, s: 0.6, skin: C.W, seg: 22 };
  T.strap('cross front', C.f, [[3.0, -0.4, Sh + 1.3], [2.8, -2.4, Sh - 1.2], [1.2, -3.0, H + 6.0], [-1.0, -3.0, H + 4.0], [-3.2, -2.0, H + 2.2]], cb); T.strap('cross back', C.f, [[3.0, -0.4, Sh + 1.3], [2.9, 2.0, Sh - 0.6], [1.0, 3.2, H + 6.0], [-1.2, 3.0, H + 4.0], [-3.2, 2.0, H + 2.2]], cb);
  { const q = onto(C.f, [1.95, -9, H + 6.75], [0, 1, 0], 0.55); T.cuff('cross buckle', q, unit([0.1, -1, 0.05]), [0.78, 0.6], { w: 0.14, t: 0.17, m: 'brass', s: 0.66, n: 12, sides: 5, fwd: unit([0.6, 0, 0.7]), skin: chest }); }

  // ---- arms and thick gloves
  for (const s of SIDES) { const o = sg(s); const u = unit(sub(J.elbow[s], J.shoulder[s])); const { end, d } = sleeve(T, P, s, { r: [1.5, 1.58, 1.46], stop: -1.1, tris: 420, tone: 0.6 }); const fw = only(`fore${s}`);
    // the shoulder panel runs on over the top of the sleeve
    T.garment(`shoulder ${s}`, { lo: [Math.min(o * 2.4, o * 8.6), -2.8, Sh - 4.4], hi: [Math.max(o * 2.4, o * 8.6), 3.4, Sh + 2.6], h: 0.2, tris: 240, m: 'ochre', whole: true, skin: only(`arm${s}`), add: [[cone(add(J.shoulder[s], [-o * 0.3, 0, -0.35]), add(J.shoulder[s], mul(u, 2.6)), 1.76, 1.82), 0]], cut: (x, y, z) => { const q = sub([x, y, z], J.shoulder[s]); return q[0] * u[0] + q[1] * u[1] + q[2] * u[2] - 1.9; }, paint: cloth('ochre', { s: 0.6, ridge: 0.1 }) });
    T.cuff(`shoulder edge ${s}`, add(J.shoulder[s], mul(u, 1.85)), u, 1.78, { w: 0.18, t: 0.17, m: 'cream', s: 0.68, n: 18, sides: 5, skin: only(`arm${s}`) });
    T.cuff(`gauntlet ${s}`, add(end, mul(d, 0.35)), d, 1.42, { w: 1.0, t: 0.32, m: 'glove', s: 0.58, n: 18, sides: 7, round: 0.5, skin: fw }); T.cuff(`gauntlet lip ${s}`, add(end, mul(d, -0.62)), d, 1.62, { w: 0.26, t: 0.24, m: 'glove', s: 0.76, n: 18, sides: 6, skin: fw });
    T.hand(s, { size: 1.36, wristR: 0.86, tris: 520, curl: s === 'L' ? [0.7, 0.74, 0.78, 0.8] : [0.34, 0.4, 0.46, 0.52], thumb: s === 'L' ? 0.7 : 0.4, m: 'glove', paint: (p, n, { cav, ridge }) => ({ m: 'glove', s: 0.62 - 0.6 * cav + 0.3 * (ridge - 0.3) - (Math.abs(p[2] - 1.75) < 0.1 && p[1] < 0 ? 0.14 : 0) }) }); }

  // ---- trousers, knee-guards, high boots
  const tf = T.garment('trousers', { lo: [-6.4, -3.6, 5.6], hi: [6.4, 3.6, H + 1.6], h: 0.23, tris: 760, m: 'slate', add: [[ell([3.4, 2.4, 1.6], [0, 0.1, H - 1.2]), 0], ...SIDES.map((s) => [cone(add(J.hip[s], [0, 0, -1.4]), J.knee[s], 1.9, 1.75), 0.5]), ...SIDES.map((s) => [cone(J.knee[s], add(J.knee[s], [0, 0.3, -3]), 1.8, 1.55), 0.4])], folds: (x, y, z) => 0.12 * Math.sin(z * 1.9 + Math.abs(x) * 1.8 + y) + 0.1 * ss(11, 8, z) * Math.sin(z * 3.4), cut: (x, y, z) => 6.4 - z, paint: cloth('slate', { s: 0.52 }) });
  for (const s of SIDES) { const o = sg(s); const kn = J.knee[s]; const sk = T.near([`leg${s}`, `shin${s}`]); const low = only(`shin${s}`);
    const c = onto(tf, [kn[0], -9, kn[2] + 0.1], [0, 1, 0], 0);
    T.garment(`knee ${s}`, { lo: [kn[0] - 2.4, c[1] - 1.4, kn[2] - 2.8], hi: [kn[0] + 2.4, c[1] + 1.8, kn[2] + 2.8], h: 0.18, tris: 240, m: 'leather', skin: low, add: [[ell([1.6, 0.95, 1.85], [kn[0], c[1] + 0.35, kn[2] + 0.1]), 0], [ell([0.95, 0.7, 1.0], [kn[0], c[1] - 0.2, kn[2] + 0.15]), 0.3]], cut: (x, y, z) => y - c[1] - 1.1, paint: cloth('leather', { s: 0.62, ridge: 0.5 }) });
    T.ball(`knee stud ${s}`, [kn[0], c[1] - 0.92, kn[2] + 0.15], 0.5, { m: 'brass', flat: 0.4, seg: 9, rings: 4, skin: low });
    for (const [i, dz] of [1.15, -1.15].entries()) T.cuff(`knee strap ${s}${i}`, [kn[0], kn[1] + 0.12, kn[2] + dz], [0, 0, 1], [1.96 - i * 0.12, 1.98 - i * 0.12], { w: 0.24, t: 0.13, m: 'leather', s: 0.46, n: 16, sides: 5, skin: i ? low : sk });
    const b = T.boot(s, { top: 7.3, r: 2.0, r0: 1.5, toe: 1.2, wide: 1.2, len: 1.08, soleH: 0.7, soleOut: 0.2, tris: 460, m: 'boot', folds: (x, y, z) => 0.12 * ss(2, 3, z) * ss(5.4, 4, z) * Math.sin(z * 3.4 + y * 0.8), paint: (p, n, q) => (p[1] < -2.5 && p[2] < 1.95 ? { m: 'boot', s: 0.4 + 0.25 * n[2] } : cloth('boot', { s: 0.58, ridge: 0.5 })(p, n, q)) }); const w = (q) => b.place.p(q);
    T.cuff(`boot top ${s}`, w([0, 0.1, 6.95]), [0, 0, 1], 2.12, { w: 0.62, t: 0.26, m: 'ochre', s: 0.54, n: 16, sides: 6, skin: low }); T.cuff(`boot strap ${s}`, w([0, 0.05, 3.1]), [0, 0.12, 1], 1.74, { w: 0.34, t: 0.17, m: 'leather', s: 0.72, n: 14, sides: 5, skin: low }); T.ball(`boot buckle ${s}`, w([o * 1.85, -0.2, 3.1]), 0.42, { m: 'brass', out: [o, -0.2, 0], flat: 0.45, seg: 6, rings: 3, skin: low }); }

  // ---- the lantern-whistle: a brass case, warm glass, a whistle for a chimney
  { const sk = only('lamp'); const [x, y, z] = HANG.lamp; const at = (dz, dx = 0, dy = 0) => [x + dx, y - 0.65 + dy, z + dz]; const tube = (n, a, b, r, m, s, o = {}) => T.tube(`lamp ${n}`, [at(a), at((a + b) / 2), at(b)], { r, seg: 2, sides: 9, m, s, up: [0, -1, 0], skin: sk, ...o });
    T.strap('lamp loop', null, [[x, y + 0.2, z + 0.7], [x, y - 0.65, z + 0.5], at(-0.35)], { w: 0.28, t: 0.12, seg: 4, m: 'leather', s: 0.66, skin: sk, dense: 6 });
    T.cuff('lamp ring', at(-0.6), [1, 0, 0], 0.42, { w: 0.1, t: 0.1, m: 'brass', s: 0.7, n: 10, sides: 5, skin: sk });
    tube('whistle', -1.0, -1.75, 0.42, 'brass', 0.62); T.tube('lamp mouth', [at(-1.38), at(-1.3, 0.62, -0.1), at(-1.26, 1.05, -0.15)], { r: (t) => mix(0.34, 0.22, t), seg: 3, sides: 6, m: 'brass', s: 0.56, up: [0, 0, 1], skin: sk }); T.ball('lamp slot', at(-1.32, 0.05, -0.42), 0.2, { m: 'ink', s: 0.2, flat: 0.4, seg: 6, rings: 3, skin: sk });
    T.tube('lamp roof', [at(-1.7), at(-2.05), at(-2.35)], { r: (t) => mix(0.45, 1.2, t), seg: 3, sides: 10, m: 'brass', s: 0.58, up: [0, -1, 0], skin: sk });
    T.tube('lamp glass', [at(-2.3), at(-3.1), at(-3.9)], { r: (t) => 0.82 + 0.16 * Math.sin(Math.PI * t), seg: 5, sides: 10, m: 'flame', s: 0.62, glow: 0.42, up: [0, -1, 0], skin: sk, ao: 0 });
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.78; const c = Math.cos(a) * 1.02; const q = Math.sin(a) * 1.02; T.tube(`lamp bar${i}`, [at(-2.3, c, q), at(-3.9, c, q)], { r: 0.12, seg: 1, sides: 4, m: 'brass', s: 0.6, up: [0, -1, 0], skin: sk }); }
    T.tube('lamp foot', [at(-3.85), at(-4.1), at(-4.4)], { r: (t) => mix(1.16, 1.2, t), seg: 2, sides: 10, m: 'brass', s: 0.52, up: [0, -1, 0], skin: sk }); }

  // ---- the keys: a big iron ring, four keys fanned on it, each with its own bow and bit
  { const sk = only('keys'); const [x, y, z] = HANG.keys; const out = unit([-0.72, -0.7, 0]); const side = unit(cross([0, 0, 1], out)); const c = add([x, y, z - 1.45], mul(out, 0.4));
    T.strap('key loop', null, [[x, y, z + 0.6], add([x, y, z], mul(out, 0.45)), add(c, [0, 0, 0.9])], { w: 0.28, t: 0.12, seg: 4, m: 'leather', s: 0.66, skin: sk, dense: 6 });
    T.cuff('key ring', c, out, 1.08, { w: 0.13, t: 0.13, m: 'steel', s: 0.62, n: 20, sides: 5, fwd: [0, 0, 1], skin: sk });
    for (const [i, [a, l, m]] of [[-34, 2.5, 'brass'], [-10, 3.1, 'steel'], [14, 2.8, 'brass'], [38, 2.3, 'steel']].entries()) { const q = a * Math.PI / 180; const d = add(mul(side, Math.sin(q)), [0, 0, -Math.cos(q)]); const e = cross(out, d); const p = add(add(c, mul(d, 1.05)), mul(out, 0.18 * (i % 2 ? 1 : -1))); const g = (t, u) => add(add(p, mul(d, t)), mul(e, u));
      T.cuff(`key bow ${i}`, g(0.3, 0), out, [0.52, 0.52], { w: 0.12, t: 0.14, m, s: 0.66, n: 10, sides: 5, fwd: d, skin: sk }); T.tube(`key shank ${i}`, [g(0.8, 0), g(l, 0)], { r: 0.16, seg: 1, sides: 6, m, s: 0.62, up: out, skin: sk });
      for (const t of [l - 0.2, l - 0.62]) T.tube(`key bit ${i}${t}`, [g(t, 0), g(t, 0.62)], { r: 0.16, seg: 1, sides: 4, m, s: 0.7, up: out, skin: sk }); } }

  // ---- the signal flag, rolled on its pole across the back: ochre and cream in a spiral, two straps, a brass knob
  { const a = [-3.4, 4.2, H - 1.4]; const b = [7.1, 5.6, N + 7.2]; const d = unit(sub(b, a)); const at = (t) => add(a, mul(sub(b, a), t)); const sk = chest;
    T.tube('pole', [a, at(0.5), b], { r: 0.3, seg: 3, sides: 7, m: 'wood', s: 0.58, up: [0, 1, 0], skin: sk }); T.ball('pole knob', b, 0.62, { m: 'brass', out: d, flat: 1.1, seg: 8, rings: 5, skin: sk }); T.cuff('pole foot', a, d, 0.36, { w: 0.35, t: 0.14, m: 'brass', s: 0.6, n: 9, sides: 5, skin: sk });
    const pts = [at(0.3), at(0.45), at(0.62), at(0.8), at(0.95)]; const fr = (t) => 0.62 + 0.42 * Math.sin(Math.PI * mix(0.12, 0.9, t)) ** 0.7; const e1 = unit(cross(d, [0, 1, 0])); const e2 = cross(d, e1);
    S.sweep('flag', { pts, seg: 9, sides: 10, up: [0, 1, 0], round: 1, ao: 0.35, skin: sk, width: fr, paint: ({ top }) => ({ m: 'ochre', s: 0.6 + 0.12 * top }) });
    // the cream half of the cloth, one long strip wound round it
    { const hx = Array.from({ length: 41 }, (_, i) => { const t = mix(0.03, 0.97, i / 40); const q = t * 3.4 * Math.PI * 2; const r = add(mul(e1, Math.cos(q)), mul(e2, Math.sin(q))); return { p: add(at(mix(0.3, 0.95, t)), mul(r, fr(t) + 0.05)), r }; });
      S.sweep('flag stripe', { pts: hx.map((q) => q.p), seg: 52, sides: 5, up: (t) => spline(hx.map((q) => q.r), t), round: 0.3, ao: 0.25, skin: sk, width: () => 0.62, thick: 0.1, paint: ({ top, side }) => ({ m: 'cream', s: 0.76 + 0.08 * top - 0.12 * Math.abs(side) ** 3 }) }); }
    for (const [i, t] of [0.42, 0.8].entries()) T.cuff(`flag tie ${i}`, at(t), d, 1.05, { w: 0.24, t: 0.14, m: 'leather', s: 0.56, n: 12, sides: 5, skin: sk });
    T.garment('flag tongue', { lo: add(at(0.88), [-3, -2, -4]), hi: add(at(0.88), [3, 2, 2]), h: 0.2, tris: 60, m: 'ochre', whole: true, skin: sk, add: [[cone(at(0.86), add(at(0.86), [0.5, 0.35, -2.3]), 0.75, 0.12), 0]], cut: (x, y) => Math.abs(y - at(0.86)[1] - 0.2) - 0.3 }); }
  return S.finish({ aoGain: 0.45, lift: 0.1, cull: 0.004 });
}
export const build = () => make();
