// Periwick (Water / Fire, first of Beaconch's line): a baby sea snail that is on duty. Sculpted, drawn from its own pixel art.
//
// From the sprite: a fat round snail standing very straight on a short foot; a big head with a small firm smile; two thick stalks with enormous eyes, one looking at
// you and one rolled up at its own lamp to see whether it still burns; a sand-coloured, ribbed front; a dark mantle where the shell begins; a cream shell like a
// turban, leaning back, with one wide red stripe winding up it; on the very top a crooked brass lantern. Everything on it is a size too big.
import { DEG, add, cone, ell, field, mix, mul, sculpture, ss, sub, unit } from '../src/sculpt.mjs';
import { disk, line } from './glowtent.mjs';
import { snap } from './lib/kit.mjs';
import { patch } from './lib/skin.mjs';
import { RAMPS as BASE, ballEye, lantern, lip, shellSkin, soft, stand, whorls } from './lib/snail.mjs';

export const RAMPS = BASE;
const TILT = unit([0.26, 0.40, 1]); export const AXIS = [-TILT[0], TILT[1], TILT[2]];
export const SHELL = whorls({ centre: [-4.0, 6.4, 11.8], axis: TILT, turns: 3.05, R0: 5.7, r0: 9.7, w: 0.545, H: 24, start: 1.02 * Math.PI, mirror: true });
const TIP = SHELL.f(1).p; export const LAMP = add(TIP, mul(AXIS, -0.4)); export const UPRIGHT = unit([0.02, 0.22, 1]);
export const E = { L: [5.6, -11.6, 29.4], R: [-5.4, -11.0, 31.2] }; export const ER = [4.7, 4.5, 4.9];
export const J = { glass: true, neck: [0, -4.5, 6], head: [0, -7.6, 13.4], stalk: { L: [3.5, -9.8, 21.6], R: [-3.5, -9.6, 21.6] }, shell: [0.4, 6.0, 7.0], lamp: LAMP, flame: add(LAMP, mul(UPRIGHT, 1.7)), mouth: [0, -17.6, 14.4], tail: [[0, 9, 2.4], [0, 15, 1.8]], foot: [[0, -9, 0], [0, 0, 0], [0, 9, 0]] };

/** Weights: the sole in three stretches that creep, the neck over it, then the head; the stalks come out of the head. */
export const bodyW = (p) => {
  const [x, y, z] = p; const o = x > 0 ? 'L' : 'R';
  const st = ss(20.6, 24.2, z) * ss(1.2, 2.6, Math.abs(x)); const h = ss(9.5, 16.5, z - 0.12 * (y + 8)); const nk = ss(2.2, 9, z) * ss(6, -2, y);
  const f1 = ss(-1, -8, y); const f3 = ss(2, 8, y) * (1 - ss(9, 13, y)); const t1 = ss(9, 13, y) * (1 - ss(14, 18, y)); const t2 = ss(14, 18, y); const f2 = Math.max(0, 1 - f1 - ss(2, 8, y));
  const low = (1 - nk) * (1 - h); return [[`stalk${o}`, st], ['head', (1 - st) * h], ['neck', (1 - st) * (1 - h) * nk], ['foot1', low * f1], ['foot2', low * f2], ['foot3', low * f3], ['tail1', low * t1], ['tail2', low * t2]].filter((w) => w[1] > 0.001);
};

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const look = !!process.env.LOOK;
  body(S, look); shell(S);
  return S.finish({ aoGain: 0.5, lift: 0.12, cull: 0.003 });
}

function body(S, look) {
  const f = field([-13, -20, -0.6], [13, 25, 29], 0.27);
  // the foot: a flat sole with a wavy hem, a short tail
  f.add(ell([8.0, 13.2, 3.0], [0, 3.0, 2.5])); f.add(cone([0, 9, 2.6], [0, 22.4, 0.9], 4.2, 0.7), 2.4);
  f.add(ell([9.9, 14.6, 1.25], [0, 2.4, 1.15]), 1.2);
  f.warp([-13, -20, -0.6], [13, 25, 2.6], (x, y, z) => { const a = Math.atan2(x * 1.4, y - 3); const r = Math.hypot(x / 9.6, (y - 3) / 14.4); return 0.17 * Math.sin(a * 17 + 0.8 * Math.sin(a * 3)) * ss(0.75, 1, r) * ss(2.6, 1.0, z); });
  // the neck rising out of it, the big head, cheeks
  f.add(cone([0, -4.6, 5.0], [0, -7.8, 13], 7.1, 6.5), 2.2); f.add(ell([8.6, 7.9, 7.7], [0, -9.4, 17.0]), 1.4); f.add(ell([3.0, 2.2, 2.2], [4.7, -14.4, 15.4]), 1.8); f.add(ell([3.0, 2.2, 2.2], [-4.7, -14.4, 15.4]), 1.8);
  for (const s of ['L', 'R']) { const c = E[s]; f.add(cone(J.stalk[s], [c[0], c[1] + 0.8, c[2] - 2.6], 2.5, 2.05), 1.6); }
  f.sub({ lo: [-14, -21, -3], hi: [14, 26, 0.35], d: (x, y, z) => z - 0.02 }, 0.1);
  const front = ([x, y, z]) => { const w = 4.9 * Math.sqrt(Math.max(0, 1 - Math.max(0, (z - 6.6) / 5.6) ** 2)); return Math.max((Math.abs(x) - w) * 0.9, y + 6.4, z - 12.2); };
  const tone = (p, n, cav, ridge) => { const back = ss(-10, 6, p[1]); return 0.60 + 0.17 * n[2] - 0.42 * cav + 0.08 * (ridge - 0.25) - 0.09 * back - 0.16 * ss(0, -0.9, n[2]) + 0.035 * soft(...p, 1.1); };
  const freckle = (p) => ss(0.62, 0.8, Math.abs(soft(p[0] * 1.3 + 4, p[1] * 1.2, p[2] * 1.3, 1.15)));
  S.surface('body', f, { tris: 6400, crease: 1.2, ao: 0.4, whole: true, colour: 1.5, error: 0.025, skin: bodyW, paint: (p, n, { cav, ridge }) => {
    if (front(p) < 0.4 && n[1] < 0.2) return { m: 'sand', s: 0.5 };
    const hem = ss(1.9, 1.1, p[2]) * ss(0.86, 0.97, Math.hypot(p[0] / 9.9, (p[1] - 2.4) / 14.6));
    return { m: 'skin', s: tone(p, n, cav, ridge) + 0.16 * hem - 0.15 * freckle(p) * Math.max(ss(-9, -2, p[1] - 0.2 * p[2]), ss(19, 21.5, p[2]) * ss(-12, -9, p[1])) };
  } });
  // the sand-coloured front, a hair proud of the skin, with its ribs
  patch(S, 'front', f, [-6.4, -18.4, 0.2], [6.4, -6, 13], front, { h: 0.2, th: 0.24, tris: 1100, crease: 0.7, skin: bodyW, paint: (p, n, { cav }) => { const r = Math.sin((p[2] - 0.35 * Math.cos(p[0] * 0.5)) * 2.55); return { m: 'sand', s: 0.72 - 0.24 * ss(0.45, 0.95, r) + 0.08 * n[2] - 0.3 * cav - 0.14 * ss(4.0, 5.0, Math.abs(p[0])) }; } });
  const on = (x, z) => snap(f, [x, -19, z], 0.1);
  line(S, 'smile', 'smile', [[-2.7, 14.75], [-1.7, 14.0], [0, 13.6], [1.7, 14.0], [2.7, 14.75]].map(([x, z]) => on(x, z)), 0.3, 'ink', 0.2);
  for (const o of [1, -1]) line(S, `dimple ${o}`, 'smile', [[2.55, 14.35], [3.0, 14.95], [2.95, 15.5]].map(([x, z]) => on(o * x, z)), 0.2, 'ink', 0.25);
  if (!look) disk(S, 'mouth', f, { at: J.mouth.map((v, i) => v + [0, 0, -0.5][i]), r: [2.4, 2.3], n: 20, rows: 4, lift: 0.14, skin: () => [['mouth', 1]], bands: [[0.55, 'tongue', 0.6], [0.8, 'mouth', 0.3], [1, 'mouth', 0.05]] });
  for (const s of ['L', 'R']) ballEye(S, s, { at: E[s], r: ER, gaze: s === 'L' ? [0.10, -1, -0.02] : [0.40, -0.66, 0.74], iris: 47, pupil: 31, look, skinS: 0.6 });
}

function shell(S) {
  const sk = () => [['shell', 1]];
  // the mantle: a dark roll of skin between neck and shell
  const f = field([-12, -5, 1.2], [11, 17, 22], 0.36); f.add(ell([8.4, 3.0, 8.2], [-0.6, -0.8, 11.4], [[1, 0, 0], [0, 0.96, 0.28], [0, -0.28, 0.96]])); f.add(cone([-0.8, 0, 10.8], [-1.9, 5.4, 11.2], 7.2, 7.9), 1.6); f.warp(f.lo, f.hi, (x, y, z) => 0.26 * Math.sin(Math.atan2(x, z - 11.4) * 9) * ss(3, 0, y));
  S.surface('mantle', f, { tris: 700, crease: 0.9, ao: 0.4, whole: true, skin: (p) => { const k = 0.9 * ss(-3.6, 2.6, p[1]); return [['shell', k], ...bodyW(p).map(([j, w]) => [j, w * (1 - k)])]; }, paint: (p, n, { cav }) => ({ m: 'dark', s: 0.56 + 0.16 * n[2] - 0.4 * cav }) });
  shellSkin(S, 'shell', SHELL, { seg: 92, skin: sk, t: [0.004, 0.985], bands: [[-198, 12, 'shell', 0.74], [12, 62, 'red', 0.62], [62, 118, 'shell', 0.70]], rib: 0.03, wear: 0.07 });
  lip(S, 'lip', SHELL, { t: 0.008, skin: sk });
  lantern(S, 'lamp', { at: LAMP, A: UPRIGHT, k: 0.98, joint: 'lamp', fire: 'flame', tilt: 0.3 });
}

export default { build, J };
