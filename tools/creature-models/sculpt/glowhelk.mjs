// Glowhelk (Water / Fire, middle of Beaconch's line): the snail grown lean and proud, carrying its light for others now. Sculpted, drawn from its own pixel art.
//
// From the sprite: a long body on a dark wavy skirt, the front of it reared up; a narrower head, chin up, mouth set; two shorter stalks with half-shut eyes under
// heavy lids; a tall whelk's spire, cream with one red stripe, that leans back and then hooks forward over the head like a shepherd's crook; from its tip, beside the face and never before it, hangs a big
// brass harbour lantern; three grey barnacles on the side of the lowest whorl. New here: two short feelers under the chin, which will be a moustache one day.
import { DEG, add, clamp, cone, ell, field, mix, mul, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { disk, line } from './glowtent.mjs';
import { snap } from './lib/kit.mjs';
import { patch } from './lib/skin.mjs';
import { RAMPS as BASE, ballEye, cap, core, lantern, lip, shellSkin, skirt, soft, whorls } from './lib/snail.mjs';

export const RAMPS = { ...BASE, rock: [[0, '#2a2422'], [0.3, '#544a46'], [0.6, '#8a7e76'], [0.85, '#b8aca0'], [1, '#dcd2c4']] };
/** The spire's own axis: up and back, over the top, and down in front of the face. */
const AXIS = [[-3.0, 7.0, 13.0], [-2.4, 13.6, 23.0], [-1.0, 16.4, 33.0], [1.2, 13.4, 42.0], [5.0, 5.6, 48.0], [8.4, -3.6, 50.0], [10.8, -11.6, 47.4]];   // given unmirrored
const bend = (t) => { const k = t ** 0.86; const p = spline(AXIS, k); return [p, unit(sub(spline(AXIS, Math.min(1, k + 0.01)), spline(AXIS, Math.max(0, k - 0.01))))]; };
const size = (t) => Math.max(0.09, (1 - t) ** 1.22 * 0.9 + 0.1 * (1 - t) ** 0.3);
export const SHELL = whorls({ centre: [0, 0, 0], turns: 6.2, R0: (t) => mix(3.4, 1.1, ss(0.1, 0.6, t)), r0: 10.6, start: 1.0 * Math.PI, along: bend, size, mirror: true });
export const TIP = SHELL.f(1).p; export const HOOK = add(TIP, [0, -0.5, -0.9]); const K = 1.12; export const LAMP = add(HOOK, [0, 0, -12.3 * K]);
export const E = { L: [5.0, -12.0, 27.6], R: [-5.0, -12.0, 27.6] }; export const ER = [4.1, 4.0, 4.1];
export const J = { glass: true, neck: [0, -3.5, 6], head: [0, -8.4, 15.4], stalk: { L: [3.2, -10.2, 22.4], R: [-3.2, -10.2, 22.4] }, shell: [0, 7.4, 7.0], spire: [1.6, 14.4, 32], lamp: HOOK, flame: add(LAMP, [0, 0, 1.6 * K]), mouth: [0, -18.6, 17.2], tail: [[0, 14, 2.6], [0, 21, 2.0]], foot: [[0, -9, 0], [0, 2, 0], [0, 13, 0]], feel: { L: [2.6, -17.0, 14.4], R: [-2.6, -17.0, 14.4] } };

export const bodyW = (p) => {
  const [x, y, z] = p; const o = x > 0 ? 'L' : 'R';
  const st = ss(21.4, 24.6, z) * ss(1.0, 2.4, Math.abs(x)); const h = ss(11.5, 18.5, z - 0.1 * (y + 8)); const nk = ss(2.6, 10, z) * ss(7, -1.5, y);
  const f1 = ss(0, -8, y); const f3 = ss(3, 11, y) * (1 - ss(13, 17, y)); const t1 = ss(13, 17, y) * (1 - ss(20, 24, y)); const t2 = ss(20, 24, y); const f2 = Math.max(0, 1 - f1 - ss(3, 11, y));
  const low = (1 - nk) * (1 - h); return [[`stalk${o}`, st], ['head', (1 - st) * h], ['neck', (1 - st) * (1 - h) * nk], ['foot1', low * f1], ['foot2', low * f2], ['foot3', low * f3], ['tail1', low * t1], ['tail2', low * t2]].filter((w) => w[1] > 0.001);
};
/** The spire bends in its own middle: the low whorls sit on the back, the crook nods. */
const shellW = (p, info) => { const t = info?.u ?? info?.t ?? 0; const k = ss(0.42, 0.72, t); return [['shell', 1 - k], ['spire', k]]; };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const look = !!process.env.LOOK;
  body(S, look); shell(S);
  return S.finish({ aoGain: 0.5, lift: 0.12, cull: 0.003 });
}

function body(S, look) {
  const f = field([-12, -21, 1.2], [12, 30, 27.6], 0.29);
  f.add(ell([7.4, 16, 4.8], [0, 5.4, 5.2])); f.add(cone([0, 15, 4.8], [0, 27.6, 2.4], 4.4, 0.8), 2.6);
  f.add(cone([0, -4.4, 6.2], [0, -8.6, 15.2], 6.7, 5.6), 2.4); f.add(ell([6.7, 6.6, 6.0], [0, -10.8, 19.4]), 1.6); f.add(ell([4.6, 3.6, 3.0], [0, -14.6, 17.6]), 2.0);
  for (const s of ['L', 'R']) { const c = E[s]; f.add(cone(J.stalk[s], [c[0], c[1] + 0.8, c[2] - 2.2], 2.3, 1.95), 1.6); }
  // folds round the neck, slanting forward, and one down each flank
  f.warp([-9, -16, 4], [9, 6, 17], (x, y, z) => { const q = z + 0.32 * y; return -0.2 * ss(0.55, 1, Math.sin(q * 1.9)) * ss(5, 8, z) * ss(16.4, 13.4, z) * ss(0.5, 3.5, Math.abs(x) + 0.6 * Math.max(0, y + 8)); });
  const front = ([x, y, z]) => { const w = 4.7 * Math.sqrt(Math.max(0, 1 - Math.max(0, (z - 8.6) / 6.4) ** 2)) * (1 - 0.12 * ss(8, 3, z)); return Math.max((Math.abs(x) - w) * 0.9, y + 6.8, z - 15); };
  const freckle = (p) => ss(0.6, 0.78, Math.abs(soft(p[0] * 1.2 + 9, p[1] * 1.05, p[2] * 1.2, 1.1)));
  S.surface('body', f, { tris: 6200, crease: 1.2, ao: 0.42, whole: true, colour: 1.5, error: 0.025, skin: bodyW, paint: (p, n, { cav, ridge }) => {
    if (front(p) < 0.4 && n[1] < 0.2) return { m: 'sand', s: 0.5 };
    return { m: 'skin', s: 0.55 + 0.17 * n[2] - 0.46 * cav + 0.08 * (ridge - 0.25) - 0.1 * ss(-10, 8, p[1]) - 0.15 * ss(0, -0.9, n[2]) + 0.035 * soft(...p, 1.1) - 0.15 * freckle(p) * Math.max(ss(-9, -3, p[1] - 0.2 * p[2]), ss(20, 22, p[2]) * ss(-14, -11, p[1])) };
  } });
  patch(S, 'front', f, [-6.2, -19, 1.8], [6.2, -6, 16], front, { h: 0.21, th: 0.24, tris: 1100, crease: 0.7, skin: bodyW, paint: (p, n, { cav }) => { const r = Math.sin((p[2] - 0.35 * Math.cos(p[0] * 0.5)) * 2.3); return { m: 'sand', s: 0.7 - 0.24 * ss(0.45, 0.95, r) + 0.08 * n[2] - 0.3 * cav - 0.14 * ss(3.8, 4.8, Math.abs(p[0])) }; } });
  // the skirt it creeps on: a dark hem in soft uneven waves, lighter along the edge
  skirt(S, 'skirt', { c: [0, 4.6], rx: 11.8, ry: 21.0, inner: 0.5, top: 4.6, amp: 1.25, out: 0.075, seed: 1.7, s: 0.46, edge: { m: 'dark', s: 0.56, r: 0.7 }, skin: (q) => bodyW([q[0], q[1], 1]) });
  const on = (x, z) => snap(f, [x, -21, z], 0.1);
  line(S, 'smile', 'smile', [[-3.3, 16.5], [-1.9, 17.0], [0, 17.1], [1.9, 17.0], [3.3, 16.5]].map(([x, z]) => on(x, z)), 0.3, 'ink', 0.2);
  if (!look) disk(S, 'mouth', f, { at: [0, -18.6, 16.8], r: [2.5, 2.1], n: 20, rows: 4, lift: 0.14, skin: () => [['mouth', 1]], bands: [[0.55, 'tongue', 0.6], [0.8, 'mouth', 0.3], [1, 'mouth', 0.05]] });
  for (const o of [1, -1]) S.sweep(`feeler ${o}`, { pts: [[o * 2.2, -15.6, 14.8], [o * 3.4, -17.6, 13.8], [o * 5.0, -18.6, 12.4], [o * 5.9, -18.6, 10.8]], seg: 7, sides: 7, up: [0, -1, 0.3], ao: 0.3, width: (t) => 0.95 - 0.62 * t ** 1.3, paint: ({ t, top }) => ({ m: 'skin', s: 0.6 + 0.12 * top + 0.2 * t }), skin: () => [[`feel${o > 0 ? 'L' : 'R'}`, 1]] });
  for (const s of ['L', 'R']) ballEye(S, s, { at: E[s], r: ER, gaze: [s === 'L' ? 0.10 : -0.10, -1, -0.06], iris: 46, pupil: 28, lid: -24, slant: -7, look, skinS: 0.55 });
}

function shell(S) {
  const mid = () => [['shell', 1]];
  const f = field([-13, -5, 1.6], [12, 17, 24], 0.38); f.add(ell([8.0, 3.0, 7.6], [-0.4, -0.6, 11.6], [[1, 0, 0], [0, 0.96, 0.28], [0, -0.28, 0.96]])); f.add(cone([-0.4, 0, 11.4], [-1.3, 5.6, 12.0], 7.0, 8.0), 1.6); f.warp(f.lo, f.hi, (x, y, z) => 0.3 * Math.sin(Math.atan2(x, z - 11.6) * 9) * ss(3, 0, y));
  S.surface('mantle', f, { tris: 700, crease: 0.9, ao: 0.4, whole: true, skin: (p) => { const k = 0.9 * ss(-3.6, 2.6, p[1]); return [['shell', k], ...bodyW(p).map(([j, w]) => [j, w * (1 - k)])]; }, paint: (p, n, { cav }) => ({ m: 'dark', s: 0.54 + 0.16 * n[2] - 0.4 * cav }) });
  shellSkin(S, 'shell', SHELL, { seg: 150, skin: shellW, t: [0.003, 0.995], step: 18, bands: [[-198, 10, 'shell', 0.74], [10, 66, 'red', 0.6], [66, 122, 'shell', 0.7]], rib: 0.03, wear: 0.07, seed: 11 });
  core(S, 'core', SHELL, { t: [0.3, 0.985], k: 0.9, s: 0.7, axis: (t) => { const [p] = bend(t); return [-p[0], p[1], p[2]]; }, skin: shellW });
  lip(S, 'lip', SHELL, { t: 0.005, skin: mid });
  // barnacles on the lowest whorl, on the side the camera sees
  for (const [i, [t, a, r]] of [[0.074, -24, 1.75], [0.092, -31, 1.4], [0.062, -36, 1.25], [0.083, -42, 1.0], [0.104, -40, 0.85]].entries()) {
    const c = SHELL.at(t, a * DEG, 0.97); const n = SHELL.way(t, a * DEG); const side = unit([n[1], -n[0], 0.2]); const up = unit([0, 0, 1]);
    S.sweep(`barnacle ${i}`, { pts: [sub(c, mul(n, 0.3)), add(c, mul(n, r * 0.35)), add(c, mul(n, r * 0.72))], seg: 4, sides: 10, up: side, ao: 0.4, caps: false, bump: (tt, q) => 0.09 * Math.sin(q * 5), width: (k) => r * (1.12 - 0.56 * k), paint: ({ a: q, t: k }) => ({ m: 'shell', s: 0.36 + 0.26 * k + 0.12 * Math.sin(q * 5) }), skin: mid });
    cap(S, `barnacle mouth ${i}`, { c: add(c, mul(n, r * 0.42)), r: [r * 0.52, r * 0.52, r * 0.52], d: n, alpha: 78, rows: 2, n: 9, up, ghost: false, ao: 0.2, paint: ({ k }) => ({ m: 'shell', s: k > 0.8 ? 0.7 : 0.16 }), skin: mid });
  }
  // the crook's tip and the ring the lantern hangs from
  const c = add(TIP, [0, -0.35, 0]); S.sweep('eyelet', { pts: Array.from({ length: 11 }, (_, i) => { const a = ((i - 1) / 8) * Math.PI * 2; return add(c, [Math.cos(a) * 1.15, 0, Math.sin(a) * 1.15 - 0.6]); }), seg: 12, sides: 5, up: [0, 1, 0], caps: false, ao: 0.2, whole: true, width: () => 0.32, paint: ({ top }) => ({ m: 'brass', s: 0.62 + 0.15 * top }), skin: () => [['spire', 1]] });
  lantern(S, 'lamp', { at: LAMP, A: [0, 0, 1], k: K, joint: 'lamp', fire: 'flame', tilt: 0.3, ring: false, bail: true });
}

export default { build, J };
