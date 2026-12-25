// Marmug (Water / Steel, first of Marmettle's line): a marmot pup that lives in an enamel mug. Sculpted, drawn from its own pixel art.
//
// From the sprite: a tall blue mug with white flecks, a white rolled rim with one bite out of it, steel where it was dropped; two small feet that stick out underneath,
// because it wears the mug more than it sits in it; a cream ruff that comes up over the rim like the cream on cocoa; a wide flat head with a dark cap, drowsy amber
// eyes, small low ears, two teeth; both paws over the rim; a bushy tail with a dark end that had to go somewhere, and hangs out at the back.
import { add, cone, ell, field, mul, sculpture, spline, ss, unit } from '../src/sculpt.mjs';
import { RAMPS as BASE, brushTail, froth, head, headAt, pawField, rolled, speckle, strap } from './lib/marmot.mjs';
import { lathe } from './lib/snail.mjs';

export const RAMPS = BASE;
export const FLOOR = 3.6; const H = 15.2; const R0 = 10.4; const R1 = 11.7; const wall = (h) => R0 + (R1 - R0) * (h / H);
const C = [0, -1.4, 28.8]; const HEAD = headAt(C); export const E = HEAD.E; export const ER = [3.3, 2.9, 3.6];
const TAIL = [[0, 6.0, 20.0], [0, 11.6, 23.6], [-0.4, 15.4, 20.6], [-0.8, 16.0, 14.6], [-0.6, 15.4, 8.0]];
export const J = {
  mug: [0, 0, FLOOR], neck: [0, 0.6, 12], ruff: [0, 0, 19.4], head: [0, 0.2, 22.4], ear: HEAD.ear, mouth: HEAD.mouth, foot: { L: [4.9, -1.0, 4.4], R: [-4.9, -1.0, 4.4] }, arm: { L: [6.8, -7.2, 20.4], R: [-6.8, -7.2, 20.4] },
  tail: [spline(TAIL, 0.2), spline(TAIL, 0.5), spline(TAIL, 0.76)],
};
const tailW = (t) => { const a = ss(0.10, 0.34, t) * (1 - ss(0.40, 0.60, t)); const b = ss(0.40, 0.60, t) * (1 - ss(0.68, 0.86, t)); const c = ss(0.68, 0.86, t); return [['tail1', Math.max(0, 1 - b - c) || a], ['tail2', b], ['tail3', c]].filter((w) => w[1] > 0.001); };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const look = !!process.env.LOOK;
  mug(S); feet(S);
  head(S, { c: C, er: ER, lid: -42, slant: 6, iris: 62, pupil: 38, look, down: 10 });
  froth(S, { c: [0, 0.1, 19.8], R: 8.5, r: 3.5, n: 12, skin: () => [['ruff', 1]], drops: [[-6, 3.6, 1.7], [58, 3.0, 1.5], [-74, 2.6, 1.4], [128, 3.4, 1.6], [214, 3.0, 1.5]] });
  paws(S);
  brushTail(S, { pts: TAIL, at: (t) => spline(TAIL, t), w: (t) => 2.3 + 1.9 * ss(0.1, 0.62, t) - 3.6 * ss(0.78, 1.0, t), skin: (p, { t }) => tailW(t), dark: 0.66 });
  return S.finish({ aoGain: 0.5, lift: 0.12, cull: 0.003 });
}

function mug(S) {
  const sk = () => [['mug', 1]]; const at = [0, 0, FLOOR];
  lathe(S, 'mug', { at, sides: 44, seg: 16, skin: sk, ao: 0.4, prof: [[0, 0], [R0 * 0.6, 0], [R0 - 0.8, 0.06], [R0 - 0.1, 0.5], [wall(1.6), 1.6], [wall(5), 5], [wall(10), 10], [wall(H), H]], paint: ({ p, n, h }) => { const a = Math.atan2(p[0], -p[1]); return { m: 'enamel', s: 0.54 + 0.10 * n[2] + 0.13 * ss(0.55, 0.95, Math.cos(a + 0.75)) - 0.12 * ss(3, 0, h) + 0.05 * ss(H - 4, H, h) }; } });
  lathe(S, 'inside', { at, sides: 36, seg: 8, skin: sk, ao: 0.7, prof: [[wall(H) - 0.7, H], [wall(9) - 0.9, 9], [wall(3) - 1.0, 3], [R0 - 3, 1.4], [0, 1.4]], paint: ({ h }) => ({ m: 'rim', s: 0.3 + 0.45 * ss(2, H, h) }) });
  // the bite out of the rim, front left of the handle
  rolled(S, 'rim', { c: [0, 0, FLOOR + H + 0.1], R: 11.5, r: 1.05, skin: sk, notch: (p) => Math.hypot(p[0] - 9.2, p[1] + 6.9) < 1.7 });
  strap(S, 'handle', { pts: [[10.4, 0, 16.2], [14.6, 0, 17.2], [18.0, 0, 15.0], [18.8, 0, 11.6], [16.6, 0, 8.2], [10.0, 0, 6.9]], up: (t, tan) => [tan[2], 0, -tan[0]].map((v) => -v), w: 2.1, th: 0.95, skin: sk });
  const on = (a, h) => { const q = (a * Math.PI) / 180; const n = unit([Math.sin(q), -Math.cos(q), -(R1 - R0) / H]); return { p: [Math.sin(q) * wall(h), -Math.cos(q) * wall(h), FLOOR + h], n }; };
  speckle(S, 'mug', on, [[-60, 11.4, 0.62], [-46, 5.0, 0.72], [-33, 8.6, 0.5], [-20, 10.6, 0.7], [-8, 3.6, 0.58], [4, 7.6, 0.82], [18, 11.8, 0.5], [30, 5.2, 0.7], [42, 9.4, 0.6], [58, 3.0, 0.6], [66, 12.6, 0.62], [112, 9.8, 0.7], [120, 3.6, 0.6], [134, 12.2, 0.5], [148, 7.4, 0.82], [164, 11.0, 0.55], [178, 4.2, 0.66], [196, 8.4, 0.75], [212, 12.0, 0.6], [226, 4.6, 0.7], [244, 9.8, 0.6], [262, 6.2, 0.78], [280, 11.6, 0.55], [292, 3.2, 0.6]], [[-28, 1.5, 1.45], [20, 1.2, 1.0], [184, 1.4, 1.3]], sk);
}

function feet(S) {
  for (const s of ['L', 'R']) {
    const o = s === 'L' ? 1 : -1; const c = [o * 4.9, -3.4, 2.2]; const f = pawField(c, { r: [3.3, 4.3, 2.1], o }); f.add(cone([o * 4.9, -0.8, 5.6], [o * 4.9, -1.8, 2.6], 2.7, 2.6), 1.0); f.sub({ lo: [-20, -20, -3], hi: [20, 20, 0.4], d: (x, y, z) => z - 0.04 }, 0.1);
    S.surface(`foot ${s}`, f, { tris: 900, crease: 0.8, ao: 0.4, whole: true, skin: () => [[`foot${s}`, 1]], paint: (p, n, { cav }) => ({ m: p[1] < -6.2 ? 'cap' : 'fur', s: 0.52 + 0.16 * n[2] - 0.42 * cav }) });
  }
}

function paws(S) {
  for (const s of ['L', 'R']) {
    const o = s === 'L' ? 1 : -1; const f = field([Math.min(o * 2.4, o * 11.6), -16, 13.4], [Math.max(o * 2.4, o * 11.6), -3.4, 24.4], 0.22);
    f.add(cone([o * 6.2, -5.4, 20.6], [o * 6.9, -10.4, 21.2], 2.5, 2.3)); f.add(ell([2.6, 2.1, 2.2], [o * 7.0, -11.4, 20.4]), 0.9);
    for (const i of [-1, 0, 1]) f.add(cone([o * 7.0 + i * 1.5, -11.9, 20.2], [o * 7.1 + i * 1.75, -12.6 + 0.35 * Math.abs(i), 17.0 + 0.5 * Math.abs(i)], 1.15, 0.86), 0.45);
    S.surface(`paw ${s}`, f, { tris: 800, crease: 0.7, ao: 0.4, whole: true, skin: () => [[`arm${s}`, 1]], paint: (p, n, { cav }) => ({ m: p[2] < 18.6 && p[1] < -10 ? 'cap' : 'fur', s: 0.56 + 0.16 * n[2] - 0.45 * cav }) });
  }
}

export { add, mul };
export default { build, J };
