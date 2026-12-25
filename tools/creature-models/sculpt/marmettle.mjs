// Marmettle (Water / Steel, second and last of its line): a marmot that is a kettle. Sculpted, drawn from its own pixel art.
//
// From the sprite: a big round kettle of blue enamel on two feet, one paw on its hip (the handle), and where the other arm should be a long bent spout with a white
// lip; a cream ruff out of the neck of it; a broad stern face that has kept an inn for thirty years: half-lidded amber eyes under heavy brows, two teeth; and on its
// head, upside down, the mug it was small in. That is its lid. New here: a jet of water out of the spout and three puffs of steam, both asleep until a clip wants them.
import { add, cone, cross, ell, field, mul, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { RAMPS as BASE, brushTail, froth, head, headAt, pawField, rolled, speckle, strap } from './lib/marmot.mjs';
import { lathe, soft } from './lib/snail.mjs';

export const RAMPS = BASE;
const C = [0, -1.4, 38.2]; const HEAD = headAt(C, { eye: [4.75, -7.4, 1.0], ear: [9.5, 1.6, 3.6] }); export const E = HEAD.E; export const ER = [3.05, 2.7, 3.2];
const TAIL = [[0, 11.0, 8.6], [0, 17.0, 6.8], [-0.4, 22.0, 9.6], [-0.8, 23.4, 16.0], [-0.4, 21.6, 23.0]];
/** The spout: out of the flank, up like a swan's neck, a lip that looks forward and out. */
export const SPOUT = [[-9.6, -1.6, 11.6], [-15.4, -2.8, 12.4], [-20.2, -3.8, 16.8], [-21.8, -4.4, 23.4], [-23.6, -5.2, 28.6], [-28.4, -6.8, 31.6]];
export const TIP = SPOUT[5]; export const WAY = unit(sub(SPOUT[5], SPOUT[4]));
const LEAN = unit([0.17, 0.05, 1]); export const LID = [1.0, -0.4, 44.3];                // the mug on its head, a little to one side
export const ARM = { sh: [9.2, 0.4, 28.4], el: [21.4, 1.8, 24.0], wr: [17.6, -5.6, 15.4] };
export const J = {
  body: [0, 0, 6], ruff: [0, 0, 28.4], neck: [0, 0.4, 24], head: [0, 0.2, 31.8], ear: HEAD.ear, mouth: HEAD.mouth, lid: LID, foot: { L: [6.6, -1.6, 5.0], R: [-6.6, -1.6, 5.0] },
  tail: [spline(TAIL, 0.12), spline(TAIL, 0.42), spline(TAIL, 0.7)], spout: [spline(SPOUT, 0.12), spline(SPOUT, 0.5), spline(SPOUT, 0.8)], tip: TIP,
};
const seg3 = (n, cut) => (t) => { const b = ss(cut[0], cut[1], t) * (1 - ss(cut[2], cut[3], t)); const c = ss(cut[2], cut[3], t); return [[`${n}1`, Math.max(0, 1 - b - c)], [`${n}2`, b], [`${n}3`, c]].filter((w) => w[1] > 0.001); };
const tailW = seg3('tail', [0.30, 0.52, 0.62, 0.82]); const spoutW = (t) => { const k = ss(0.02, 0.24, t); return [['body', 1 - k], ...seg3('spout', [0.36, 0.62, 0.70, 0.90])(t).map(([j, w]) => [j, w * k])].filter((w) => w[1] > 0.001); };

const PROF = [[0, 3.0], [8.4, 3.0], [9.8, 3.4], [10.6, 5.0], [13.2, 8.4], [15.2, 13.0], [15.5, 17.0], [14.2, 21.4], [11.6, 25.0], [9.5, 27.0], [9.1, 28.2]];

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const look = !!process.env.LOOK;
  kettle(S); spout(S, look); feet(S); arm(S);
  head(S, { c: C, er: ER, lid: 2, slant: -13, iris: 60, pupil: 33, jowl: 1.1, look, down: 10, brows: true, tuft: false, gaze: 0.05, seed: 9 });
  froth(S, { c: [0, 0, 29.4], R: 7.6, r: 3.5, n: 11, skin: () => [['ruff', 1]], seed: 8, drops: [[-28, 2.6, 1.6], [34, 3.4, 1.7], [170, 3.0, 1.6], [112, 2.4, 1.4], [246, 2.8, 1.5]] });
  lid(S);
  brushTail(S, { pts: TAIL, at: (t) => spline(TAIL, t), w: (t) => 2.5 + 2.3 * ss(0.1, 0.66, t) - 4.2 * ss(0.78, 1.0, t), skin: (p, { t }) => tailW(t), dark: 0.64, seed: 12 });
  return S.finish({ aoGain: 0.5, lift: 0.12, cull: 0.003 });
}

const onWall = (a, h) => {
  const r = (z) => { let lo = 0.24; let hi = 1; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (spline(PROF, m)[1] < z) lo = m; else hi = m; } return spline(PROF, lo)[0] + 0.03; };
  const q = (a * Math.PI) / 180; const k = r(h); const d = (r(h + 0.6) - r(h - 0.6)) / 1.2; const n = unit([Math.sin(q), -Math.cos(q), -d]); return { p: [Math.sin(q) * k, -Math.cos(q) * k, h], n };
};
function kettle(S) {
  const sk = () => [['body', 1]];
  lathe(S, 'kettle', { at: [0, 0, 0], sides: 52, seg: 30, skin: sk, ao: 0.45, prof: PROF, paint: ({ p, n, h }) => {
    const a = Math.atan2(p[0], -p[1]); if (h < 4.6) return { m: 'steel', s: 0.42 + 0.2 * n[2] };
    return { m: 'enamel', s: 0.53 + 0.15 * n[2] + 0.12 * ss(0.5, 0.95, Math.cos(a + 0.75)) * ss(8, 20, h) - 0.12 * ss(9, 5, h) - 0.1 * ss(4.6, 5.0, h) * ss(5.6, 5.0, h) };
  } });
  lathe(S, 'inside', { at: [0, 0, 0], sides: 36, seg: 7, skin: sk, ao: 0.8, prof: [[8.7, 28.2], [9.0, 26.4], [11.8, 23.0], [11.6, 19.0], [0, 18.4]], paint: ({ h }) => ({ m: 'rim', s: 0.24 + 0.4 * ss(18, 28, h) }) });
  rolled(S, 'collar', { c: [0, 0, 28.2], R: 9.0, r: 1.1, skin: sk }); rolled(S, 'foot ring', { c: [0, 0, 4.7], R: 10.7, r: 0.5, skin: sk, n: 36, notch: () => true });
  speckle(S, 'kettle', onWall, [[-64, 23.2, 0.7], [-56, 9.4, 0.8], [-50, 16.4, 0.62], [-36, 21.0, 0.9], [-30, 12.2, 0.7], [-18, 17.4, 0.62], [-10, 24.0, 0.6], [-6, 11.0, 0.9], [6, 19.6, 0.8], [14, 14.0, 0.62], [22, 23.0, 0.75], [30, 9.6, 0.72], [36, 17.4, 0.95], [50, 21.8, 0.62], [60, 12.4, 0.8], [112, 22.4, 0.75], [120, 14.6, 0.9], [134, 19.0, 0.62], [142, 9.8, 0.75], [156, 23.4, 0.65], [166, 15.8, 0.95], [182, 20.8, 0.7], [192, 11.0, 0.8], [206, 17.0, 0.65], [214, 23.6, 0.8], [226, 12.6, 0.7], [238, 19.4, 0.9]], [[-20, 7.2, 1.7], [44, 6.8, 1.2], [176, 7.0, 1.6]], sk);
}

function spout(S, look) {
  const w = (t) => 5.2 - 2.9 * ss(0, 0.62, t) - 0.10 * t;
  S.sweep('spout', { pts: SPOUT, seg: 40, sides: 16, up: [0, -1, 0], caps: false, ao: 0.4, whole: true, width: w, paint: ({ top, a, t }) => ({ m: 'enamel', s: 0.54 + 0.12 * Math.cos(a - 2.2) + 0.05 * top - 0.12 * ss(0.12, 0, t) }), skin: (p, { t }) => spoutW(t) });
  const tipW = () => [['spout3', 1]]; const x = unit(cross(WAY, [0, 1, 0])); void x;
  lathe(S, 'lip', { at: TIP, A: WAY, sides: 18, seg: 14, skin: tipW, ao: 0.3, prof: [[2.2, -1.2], [2.55, -0.4], [2.9, 0.6], [3.3, 1.4], [3.15, 1.9], [2.6, 1.8], [2.2, 1.0], [1.9, -0.6], [0, -0.9]], paint: ({ h, r, u }) => (u > 5.4 ? { m: 'ink', s: 0.25 - 0.1 * ss(2.2, 0, r) } : { m: 'rim', s: 0.72 + 0.2 * ss(-1, 1.8, h) }) });
  for (const [i, [t, a]] of [[0.28, 0.5], [0.40, 2.4], [0.52, 1.0], [0.62, 3.9], [0.72, 1.9], [0.80, 0.4], [0.46, 4.7]].entries()) {
    const c = spline(SPOUT, t); const d = unit(sub(spline(SPOUT, t + 0.02), spline(SPOUT, t - 0.02))); const u = unit(cross(d, cross([0, -1, 0], d))); const b = cross(d, u); const n = add(mul(b, Math.cos(a)), mul(u, Math.sin(a)));
    speckle(S, `spout ${i}`, () => ({ p: add(c, mul(n, w(t))), n }), [[0, 0, 0.6]], [], () => spoutW(t));
  }
  if (look) return;
  // what comes out: an arc of water, and three puffs of steam; each on a joint of its own that is shut until it is wanted
  const side = unit([WAY[0], WAY[1], 0]); const q = (k) => add(add(TIP, mul(side, 26 * k)), [0, 0, 8 * k - 38 * k * k]);
  S.sweep('jet', { pts: [0, 0.2, 0.45, 0.72, 1].map(q), seg: 22, sides: 9, up: [0, -1, 0], ao: 0, occludes: false, whole: true, width: (t) => (1.7 + 1.5 * t + 0.35 * Math.sin(t * 23)) * Math.sqrt(1 - ss(0.86, 1.02, t) * 0.9), paint: ({ top, t, a }) => ({ m: 'water', s: 0.5 + 0.2 * top + 0.24 * ss(0.6, 0.95, Math.sin(a * 2 + t * 21)) + 0.12 * t, glow: 0.12 }), skin: () => [['jet', 1]] });
  for (const [i, k, r] of [[0, 0.86, 1.6], [1, 1.02, 1.25], [2, 0.72, 1.0]]) { const c = add(q(k), [i === 1 ? 1.4 : -0.6, i === 0 ? -2.6 : 2.4, i === 2 ? 2.6 : 0.8]); S.sweep(`splash ${i}`, { pts: [add(c, [0, 0, r]), c, add(c, [0, 0, -r])], seg: 6, sides: 7, up: [0, -1, 0], ao: 0, occludes: false, whole: true, width: (t) => r * Math.sin(Math.PI * Math.min(0.98, 0.04 + 0.94 * t ** 1.3)) ** 0.8, paint: ({ top }) => ({ m: 'water', s: 0.74 + 0.2 * top, glow: 0.12 }), skin: () => [['jet', 1]] }); }
  for (let i = 0; i < 3; i++) {
    const g = field([-4.4, -4.4, -4], [4.4, 4.4, 4.2], 0.42); g.add(ell([2.3, 2.3, 2.1], [0, 0, 0])); for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + i; g.add(ell([1.5, 1.5, 1.4], [2.0 * Math.cos(a), 2.0 * Math.sin(a), 0.7 * Math.sin(a * 2 + i)]), 0.7); } g.add(ell([1.6, 1.6, 1.5], [0.4, 0, 1.9]), 0.6);
    S.surface(`steam ${i}`, g, { tris: 260, ao: 0, occludes: false, whole: true, place: { p: (p) => add(TIP, p), n: (n) => n }, skin: () => [[`steam${i}`, 1]], paint: (p, n) => ({ m: 'white', s: 0.62 + 0.3 * n[2] - 0.1 * soft(...p), glow: 0.1 }) });
  }
}

function feet(S) {
  for (const s of ['L', 'R']) {
    const o = s === 'L' ? 1 : -1; const c = [o * 7.0, -5.0, 2.7]; const f = pawField(c, { r: [4.5, 6.0, 2.5], toes: 1.8, reach: 4.0, o }); f.add(cone([o * 6.2, -0.6, 6.2], [o * 6.6, -2.6, 3.2], 3.4, 3.2), 1.2); f.sub({ lo: [-20, -20, -3], hi: [20, 20, 0.4], d: (x, y, z) => z - 0.04 }, 0.1);
    S.surface(`foot ${s}`, f, { tris: 1100, crease: 0.9, ao: 0.4, whole: true, skin: () => [[`foot${s}`, 1]], paint: (p, n, { cav }) => ({ m: p[1] < -8.8 ? 'cap' : 'fur', s: 0.52 + 0.16 * n[2] - 0.42 * cav }) });
    for (const i of [-1, 0, 1]) { const t = add(c, [i * 2.8 + o * 0.2, i === 0 ? -7.6 : -6.6, -0.6]); S.sweep(`claw ${s}${i}`, { pts: [t, add(t, [0, -1.2, -0.1]), add(t, [0, -2.1, -0.9])], seg: 4, sides: 6, up: [0, 0, 1], caps: false, ao: 0.1, whole: true, width: (k) => 0.62 * (1 - k ** 1.7) + 0.02, paint: ({ t: k }) => ({ m: 'cream', s: 0.4 + 0.4 * k }), skin: () => [[`foot${s}`, 1]] }); }
  }
}

/** The arm that is a handle: out from the shoulder, round, and the paw on the hip. */
function arm(S) {
  const { sh, el, wr } = ARM; const f = field([5.4, -10.4, 9.6], [26, 6.6, 33.6], 0.3);
  f.add(cone(add(sh, [-1.4, 0, -0.2]), sh, 3.5, 3.4)); f.add(cone(sh, el, 3.2, 2.7), 0.8); f.add(cone(el, wr, 2.75, 2.1), 1.2); f.add(ell([2.6, 2.2, 2.2], add(wr, [-0.7, -0.9, -1.0])), 0.8);
  for (const i of [-1, 0, 1]) f.add(cone(add(wr, [-1.6, -2.2 + i * 1.1, -1.2 - i * 0.9]), add(wr, [-3.4 - 0.4 * i, -4.2 + i * 1.5, -1.4 - i * 1.9]), 1.1, 0.82), 0.35);
  for (const [t, r] of [[0.35, 2.0], [0.62, 1.9], [0.9, 1.8]]) { const p = [0, 1, 2].map((k) => sh[k] + (el[k] - sh[k]) * t); f.add(cone(add(p, [0.8, 0.4, -1.2]), add(p, [3.0, 0.8, -4.2]), r, 0.25), 1.0); }
  const w = (p) => { const a = ss(0.72, 1.12, dot(sub(p, sh), unit(sub(el, sh))) / 13.2); const h = ss(0.74, 1.0, dot(sub(p, el), unit(sub(wr, el))) / 12.2) * a; const c = ss(3.4, -1.0, p[0] - sh[0]) * 0.25; return [['ruff', c * (1 - a)], ['arm', (1 - a) * (1 - c)], ['fore', a * (1 - h)], ['hand', h]].filter((q) => q[1] > 0.001); };
  S.surface('arm', f, { tris: 2200, crease: 1.0, ao: 0.4, whole: true, colour: 1.2, skin: w, paint: (p, n, { cav, ridge }) => ({ m: dot(sub(p, el), unit(sub(wr, el))) > 10.6 && p[2] < 17 ? 'cap' : 'fur', s: 0.54 + 0.16 * n[2] - 0.42 * cav + 0.1 * (ridge - 0.25) + 0.05 * soft(p[0] * 1.4, p[1] * 1.4, p[2], 1.4) }) });
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The mug it was small in, upside down. */
function lid(S) {
  const sk = () => [['lid', 1]]; const H = 10.2; const R = (h) => 7.4 - 0.95 * (h / H); const x = unit(cross([0, 1, 0], LEAN)); const y = cross(LEAN, x); const P = (r, a, h) => add(LID, add(mul(LEAN, h), add(mul(x, r * Math.sin(a)), mul(y, -r * Math.cos(a)))));
  lathe(S, 'lid', { at: LID, A: LEAN, sides: 34, seg: 14, skin: sk, ao: 0.4, prof: [[R(0), 0], [R(4), 4], [R(8.6), 8.6], [R(9.6) - 0.1, 9.7], [R(10) - 0.9, H], [3.4, H], [3.2, H - 0.35], [0, H - 0.35]], paint: ({ n, h, p, r }) => ({ m: r < 3.3 ? 'steel' : 'enamel', s: 0.54 + 0.16 * n[2] + 0.12 * ss(0.5, 0.95, -0.7 * unit([p[0] - LID[0], p[1] - LID[1], 0])[0] - 0.7 * unit([p[0] - LID[0], p[1] - LID[1], 0])[1]) + 0.04 * ss(3, 0, h) }) });
  lathe(S, 'lid inside', { at: LID, A: LEAN, sides: 28, seg: 4, skin: sk, ao: 0.8, prof: [[R(0) - 0.6, 0], [R(5) - 0.7, 5], [R(9) - 1.2, 9], [0, 9.2]], paint: () => ({ m: 'rim', s: 0.35 }) });
  rolled(S, 'lid rim', { c: LID, R: 7.3, r: 0.95, A: LEAN, skin: sk, n: 36 });
  strap(S, 'lid handle', { pts: [P(R(1.8) - 0.4, Math.PI / 2, 1.8), P(10.2, Math.PI / 2, 1.2), P(12.4, Math.PI / 2, 3.0), P(12.6, Math.PI / 2, 5.6), P(10.8, Math.PI / 2, 7.8), P(R(8) - 0.4, Math.PI / 2, 8.2)], up: (t, tan) => cross(y, tan), w: 1.5, th: 0.72, skin: sk });
  const on = (a, h) => { const q = (a * Math.PI) / 180; return { p: P(R(h), q, h), n: unit(add(sub(P(1, q, 0), LID), mul(LEAN, 0.09))) }; };
  speckle(S, 'lid', on, [[-58, 7.2, 0.6], [-40, 3.4, 0.5], [-20, 6.0, 0.62], [2, 8.2, 0.5], [12, 3.2, 0.62], [38, 6.2, 0.55], [60, 2.6, 0.5], [118, 6.6, 0.6], [138, 3.2, 0.55], [160, 7.6, 0.55], [180, 4.4, 0.65], [204, 7.0, 0.5], [226, 3.2, 0.6], [250, 6.0, 0.6], [278, 3.8, 0.55]], [[-4, 1.9, 0.9]], sk);
}

export default { build, J };
