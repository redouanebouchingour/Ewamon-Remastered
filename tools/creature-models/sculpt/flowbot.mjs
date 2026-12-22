// Flowbot (Electric / Steel): a friendly robot with a monitor for a head. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a chunky grey monitor with a deep bezel, on its screen a lavender chat bubble on orange with two dots and a smile for a face, a knob on its left side, a
// service panel with four bolts and an orange strip on the back; a short dark neck; a wedge of a chest with a Dutch roundel, a line of cyan light round the waist, a ribbed belly;
// round shoulders with cyan ports, thin dark upper arms with a cyan line, heavy forearms, cyan cuffs, dark hands with cyan claws; stout legs with cyan knees; yellow
// lightning in a fan off a coil between its shoulder blades, small sparks at its fingertips. The pedestal of the art is left out: a creature stands on the game's ground.
//
// Everything is hard and rides one joint each. The screen is drawn with flat meshes in the monitor's own frame (`headPlace`), each expression on a joint of its own.
import { DEG, add, cone, cross, ell, field, mix, mul, placeAt, rbox, sculpture, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, pushMesh, sideOf } from './lib/kit.mjs';
import { horn } from './grubolt.mjs';
import { ball, rivets } from './ironcarab.mjs';

const RAMPS = {
  metal: [[0, '#1c1c20'], [0.2, '#3e3e44'], [0.4, '#66666c'], [0.58, '#8e8d90'], [0.76, '#b4b2b2'], [0.9, '#d8d5d2'], [1, '#fafaf8']],
  dark: [[0, '#0c0c10'], [0.3, '#24242a'], [0.6, '#404048'], [0.85, '#64646e'], [1, '#90909a']],
  cyan: [[0, '#04505e'], [0.35, '#0a9cb0'], [0.65, '#1cd8ea'], [1, '#aefaff']],
  screen: [[0, '#b8341a'], [0.35, '#e2542a'], [0.7, '#fc7c3e'], [1, '#ffa866']],
  bubble: [[0, '#7c78e0'], [0.45, '#a09cf6'], [0.8, '#c4b6ff'], [1, '#ecd8ff']],
  bolt: [[0, '#f0a400'], [0.45, '#ffd200'], [0.8, '#ffea20'], [1, '#fff89a']],
  ink: [[0, '#0c0a18'], [1, '#2c2844']],
  flag: [[0, '#1c3c90'], [0.3, '#2c50b0'], [0.34, '#f4f4f8'], [0.66, '#ffffff'], [0.7, '#d02430'], [1, '#e03440']],
};
const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
/** The monitor's own frame: x to its left, y into the screen, z up; the screen tips back a little to look at the player. */
export const PITCH = -9; const HEAD_AT = [0, -0.4, 32.6]; const c = Math.cos(PITCH * DEG); const sn = Math.sin(PITCH * DEG);
export const headPlace = placeAt(HEAD_AT, [[1, 0, 0], [0, c, sn], [0, -sn, c]]);
const W = 9.6; const H = 6.7; const D = 3.9; const SCREEN = [8.0, 5.1]; const GLASS = -D + 0.42;
export const J = {
  pelvis: [0, 0, 12.0], torso: [0, 0, 16.4], head: [0, 0, 25.4], face: headPlace.p([0, GLASS, 0]), eyes: headPlace.p([0, GLASS, 0.9]), mouth: headPlace.p([0, GLASS, -0.5]),
  hip: lr([3.5, 0.2, 11.6]), knee: lr([4.7, -1.0, 7.4]), ankle: lr([4.9, 0.2, 2.6]), arm: lr([8.6, 0, 22.4]), fore: lr([10.8, -0.1, 16.8]), hand: lr([12.6, -1.3, 10.2]),
  coil: [0, 4.3, 20.4], spark: lr([13.4, -3.0, 6.0]),
};

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  monitor(S); screen(S); trunk(S); arms(S); legs(S); lightning(S);
  return S.finish({ aoGain: 0.6, lift: 0.12, cull: 0.003 });
}
/** The paint of machined metal: edges catch the light, seams go dark. */
const machined = (m = 'metal', s = 0.56) => (p, n, { cav, ridge }) => ({ m, s: s + (m === 'metal' ? 0.13 : 0) - 0.8 * cav + 0.34 * (ridge - 0.25) + 0.16 * n[2] });

function monitor(S) {
  const o = { place: headPlace, whole: true, skin: () => [['head', 1]], ao: 0.4 };
  const f = field([-W - 1, -D - 0.8, -H - 1], [W + 1, D + 0.8, H + 1], 0.26); f.add(rbox([W, D, H], [0, 0, 0], 1.5)); f.sub(rbox([SCREEN[0] + 0.55, 1.0, SCREEN[1] + 0.55], [0, -D - 0.1, 0], 0.8), 0.25); f.sub(rbox([W + 2, 0.2, H + 2], [0, 0.9, 0], 0.05), 0.12);
  S.surface('monitor', f, { ...o, tris: 1900, crease: 0.7, error: 0.02, paint: (p, n, { cav, ridge }) => { const q = machined('metal', 0.6)(p, n, { cav, ridge }); const in1 = p[1] < -D + 1.0 && Math.abs(p[0]) < SCREEN[0] + 0.5 && Math.abs(p[2]) < SCREEN[1] + 0.5; return in1 ? { m: 'dark', s: 0.24 } : { ...q, s: q.s - 0.06 + 0.12 * ss(0.5, -0.5, n[1]) * ss(-1, 1, p[2] / H - p[0] / W) }; } });
  // behind: the housing, the service panel with its bolts, the orange strip, a vent
  const b = field([-8, D - 1.2, -6], [8, D + 3.4, 6], 0.24); b.add(rbox([6.6, 1.6, 4.9], [0, D + 0.6, 0.2], 1.0)); b.add(rbox([3.4, 0.6, 2.1], [0, D + 2.2, 0.6], 0.45), 0.2);  { const ring = rbox([3.8, 0.3, 2.5], [0, D + 2.3, 0.6], 0.3); const lid = rbox([3.4, 2, 2.1], [0, D + 2.2, 0.6], 0.45); b.sub({ lo: ring.lo, hi: ring.hi, d: (x, y, z) => Math.max(ring.d(x, y, z), -lid.d(x, y, z)) }, 0.05); }
  S.surface('housing', b, { ...o, tris: 900, crease: 0.6, error: 0.02, paint: machined('metal', 0.52) });
  const P = (x, y, z) => headPlace.p([x, y, z]); const back = headPlace.n([0, 1, 0]);
  rivets(S, 'housing bolts', [[5.3, 3.6], [-5.3, 3.6], [5.3, -3.2], [-5.3, -3.2]].map(([x, z]) => ({ p: P(x, D + 2.2, z), n: back })), 0.55, { m: 'dark', s: 0.6, skin: () => [['head', 1]] });
  const bar = (nm, at, h, m, s, glow = 0) => { const g = field(sub(at, add(h, [0.6, 0.6, 0.6])), add(at, add(h, [0.6, 0.6, 0.6])), 0.16); g.add(rbox(h, at, Math.min(...h) * 0.8)); S.surface(nm, g, { ...o, tris: 90, ao: 0.15, paint: (p, n) => ({ m, s: s + 0.14 * n[2], glow }) }); };
  bar('strip', [0, D + 2.3, -3.4], [3.6, 0.3, 0.6], 'screen', 0.62, 0.15); bar('strip 2', [0, D + 2.7, -1.9], [1.3, 0.3, 0.35], 'screen', 0.55, 0.1); for (const x of [-1, 1]) for (const z of [0, 1, 2]) bar(`vent ${x}.${z}`, [x * 5.0, D + 2.25, 1.4 - z * 1.1], [0.9, 0.12, 0.22], 'dark', 0.2);
  // the knob on its left, two buttons and a status light on the bezel
  const k = field([W - 0.8, -2.6, -4.4], [W + 2.4, 3.4, 4.4], 0.22); k.add(rbox([1.0, 2.1, 3.3], [W + 0.6, 0.4, 0.4], 0.6)); k.sub(rbox([0.4, 2.6, 0.14], [W + 1.6, 0.4, 0.4], 0.05), 0.08); S.surface('knob', k, { ...o, tris: 260, crease: 0.5, paint: machined('metal', 0.46) });
  ball(S, 'light', P(6.9, -D - 0.05, -5.75), [0.42, 0.3, 0.42], { m: 'cyan', s: 0.7, glow: 0.5, n: 8, rows: 5, skin: () => [['head', 1]] }); for (const x of [4.9, 5.7]) ball(S, `button ${x}`, P(x, -D - 0.02, -5.75), [0.3, 0.22, 0.3], { m: 'dark', s: 0.5, n: 7, rows: 4, skin: () => [['head', 1]] });
}

/** Flat drawings on the glass, in the monitor's frame: polygons, discs and strokes at the depth `y`. */
export function drawer(S) {
  const n = headPlace.n([0, -1, 0]); const put = (nm, v, T) => { const from = S.M.idx.length; pushMesh(S, nm, v, T, 0); S.M.occ.push([from, S.M.idx.length]); S.M.keep.push([from, S.M.idx.length]); };
  return {
    fan(nm, pts, y, joint, col, mid = null) { const m = mid ?? mul(pts.reduce((a, b) => [a[0] + b[0], a[1] + b[1], 0], [0, 0, 0]), 1 / pts.length); const v = [m, ...pts].map((q) => ({ p: headPlace.p([q[0], y, q[1]]), n, ...col(q[0], q[1]), ao: 0, skin: [[joint, 1]] })); const T = []; for (let i = 0; i < pts.length; i++) T.push(0, 1 + i, 1 + ((i + 1) % pts.length)); put(nm, v, T); },
    grid(nm, [w, h], nu, nv, y, joint, col) { const v = []; const T = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const x = (i / nu * 2 - 1) * w; const z = (j / nv * 2 - 1) * h; const r = (Math.abs(x) / w) ** 6 + (Math.abs(z) / h) ** 6; v.push({ p: headPlace.p([x * (r > 1.6 ? 0.985 : 1), y + 0.14 * ((x / w) ** 2 + (z / h) ** 2), z * (r > 1.6 ? 0.98 : 1)]), n, ...col(x, z), ao: 0, skin: [[joint, 1]] }); if (i < nu && j < nv) { const a = j * (nu + 1) + i; T.push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1); } } put(nm, v, T); },
    stroke(nm, pts, w, y, joint, col = () => ({ m: 'ink', s: 0.2 })) { const v = []; const T = []; const cap = 5; const N = pts.length; for (let i = 0; i < N; i++) { const a = pts[Math.max(0, i - 1)]; const b = pts[Math.min(N - 1, i + 1)]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); const d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; for (const o of [-1, 1]) v.push([pts[i][0] - d[1] * w * o, pts[i][1] + d[0] * w * o]); if (i < N - 1) T.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2); } for (const e of [0, N - 1]) { const o0 = v.length; v.push(pts[e]); for (let i = 0; i < cap * 2; i++) { const a = (i / (cap * 2)) * Math.PI * 2; v.push([pts[e][0] + Math.cos(a) * w, pts[e][1] + Math.sin(a) * w]); T.push(o0, o0 + 1 + i, o0 + 1 + ((i + 1) % (cap * 2))); } } put(nm, v.map((q) => ({ p: headPlace.p([q[0], y, q[1]]), n, ...col(q[0], q[1]), ao: 0, skin: [[joint, 1]] })), T); },
  };
}
const discAt = (x, z, r, n = 14, k = 1) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [x + Math.cos(a) * r, z + Math.sin(a) * r * k]; });

function screen(S) {
  const K = drawer(S);
  // orange glass, lighter to the top left, one broad diagonal band darker
  K.grid('glass', SCREEN, 16, 10, GLASS, 'head', (x, z) => { const q = (z / SCREEN[1] - x / SCREEN[0]) / 2; const band = ss(0.12, 0.02, Math.abs(q + 0.34)) * 0.2; return { m: 'screen', s: 0.6 + 0.36 * q - band, glow: 0.3 }; });
  // the bubble, its tail under the middle
  const w = 5.4; const h = 3.1; const r = 1.3; const pts = []; for (const [cx, cz, a0] of [[w - r, h - r, 0], [-(w - r), h - r, 90], [-(w - r), -(h - r), 180]]) for (let i = 0; i <= 4; i++) { const a = (a0 + i * 22.5) * DEG; pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); }
  pts.push([-1.3, -h], [0.1, -h - 1.35], [1.0, -h]); for (let i = 0; i <= 4; i++) { const a = (270 + i * 22.5) * DEG; pts.push([w - r + Math.cos(a) * r, -(h - r) + Math.sin(a) * r]); }
  const lift = 0.35; const col = (x, z) => ({ m: 'bubble', s: 0.56 + 0.05 * x + 0.05 * z, glow: 0.24 }); K.fan('bubble', pts.map(([x, z]) => [x, z + lift]), GLASS - 0.18, 'face', col, [0, lift]);
  const y = GLASS - 0.3; for (const o of [1, -1]) {
    K.fan(`dot ${o}`, discAt(o * 2.35, 1.15, 0.92), y, 'eyes', () => ({ m: 'ink', s: 0.2 })); K.fan(`dot light ${o}`, discAt(o * 2.35 - 0.3, 1.5, 0.27, 8), y - 0.05, 'eyes', () => ({ m: 'bubble', s: 1, glow: 0.3 }));
    K.stroke(`happy ${o}`, Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI; return [o * 2.35 + Math.cos(a) * 1.0, 0.75 + Math.sin(a) * 0.95]; }), 0.32, y, 'eyesHappy');
    K.stroke(`dizzy ${o}a`, [[o * 2.35 - 0.8, 0.4], [o * 2.35 + 0.8, 1.9]], 0.32, y, 'eyesDizzy'); K.stroke(`dizzy ${o}b`, [[o * 2.35 - 0.8, 1.9], [o * 2.35 + 0.8, 0.4]], 0.32, y - 0.03, 'eyesDizzy');
  }
  K.stroke('smile', Array.from({ length: 11 }, (_, i) => { const a = (200 + i * 14) * DEG; return [Math.cos(a) * 1.75, 0.35 + Math.sin(a) * 1.35]; }), 0.3, y, 'mouth');
}

function trunk(S) {
  const T = () => [['torso', 1]]; const Pv = () => [['pelvis', 1]];
  // neck
  for (const [i, z] of [24.6, 25.5, 26.4].entries()) ball(S, `neck ${i}`, [0, 0, z], [2.3, 2.1, 0.75], { m: 'dark', s: 0.5, n: 12, rows: 5, skin: () => [[i > 1 ? 'head' : 'torso', 1]] });
  // the chest: a wedge, broad at the shoulders, a collar on top, a groove down either side
  const f = field([-9, -6, 14.6], [9, 6, 26], 0.24); f.add(rbox([6.6, 3.7, 2.7], [0, 0, 21.4], 1.4)); f.add(rbox([4.6, 3.1, 2.2], [0, 0, 18.2], 1.1), 2.0); f.add(rbox([3.2, 2.7, 0.7], [0, 0, 24.2], 0.5), 0.5); f.add(ell([4.6, 1.6, 2.8], [0, -2.6, 21.2]), 0.9);
  for (const o of [1, -1]) f.sub(cone([o * 4.7, -4.4, 23.4], [o * 2.9, -3.8, 17.0], 0.16), 0.14); f.sub(rbox([8, 5, 0.12], [0, 0, 19.0], 0.04), 0.1);
  S.surface('chest', f, { tris: 1700, crease: 0.7, ao: 0.4, error: 0.02, whole: true, skin: T, paint: machined('metal', 0.6) });
  // a line of light round the waist, dropping to a V in front
  horn(S, 'waist light', { pts: Array.from({ length: 23 }, (_, i) => { const a = ((i - 1) / 20) * Math.PI * 2; const fr = Math.max(0, -Math.cos(a - Math.PI)) ** 3; return [Math.sin(a) * 4.5, -Math.cos(a) * 3.1, 16.3 - 0.5 * fr]; }), R: () => 0.34, up: [0, 0, 1], seg: 44, sides: 6, m: 'cyan', glow: 0.45, col: () => 0.66, skin: T, ao: 0.1 });
  // the roundel: a dark ring, the three bars
  const at = [0, -4.35, 21.4]; const dir = unit([0, -1, 0.06]); const X = [1, 0, 0]; const Z = cross(X, mul(dir, -1)); const zz = Z[2] < 0 ? mul(Z, -1) : Z; const n = 22; const put = (nm, v, tr) => { const from = S.M.idx.length; pushMesh(S, nm, v, tr, 0.1); S.M.keep.push([from, S.M.idx.length]); };
  { const v = []; const tr = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; for (const [r, d] of [[2.05, -0.3], [1.95, 0.22], [1.6, 0.22]]) { const q = add(mul(X, Math.cos(a) * r), mul(zz, Math.sin(a) * r)); v.push({ p: add(add(at, q), mul(dir, d)), n: d < 0 ? unit(q) : dir, m: 'dark', s: 0.45, skin: T() }); } const p = i * 3; const q = ((i + 1) % n) * 3; tr.push(p, q, q + 1, p, q + 1, p + 1, p + 1, q + 1, q + 2, p + 1, q + 2, p + 2); } put('roundel', v, tr); }
  for (const [b, [z0, z1, s]] of [[-1, -0.34, 0.15], [-0.34, 0.34, 0.5], [0.34, 1, 0.9]].entries()) { const v = []; const tr = []; const m = 6; for (let i = 0; i <= m; i++) { const z = mix(z0, z1, i / m) * 1.62; const x = Math.sqrt(Math.max(0, 1.62 ** 2 - z * z)); for (const o of [-1, 1]) v.push({ p: add(add(at, add(mul(X, o * x), mul(zz, z))), mul(dir, 0.16)), n: dir, m: 'flag', s, glow: 0.06, skin: T() }); if (i < m) tr.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2); } put(`flag ${b}`, v, tr); }
  // the ribbed belly and the pelvis
  for (const [i, z] of [15.4, 14.3, 13.2].entries()) ball(S, `rib ${i}`, [0, 0, z], [3.0 + 0.25 * i, 2.4, 0.8], { m: 'dark', s: 0.56, n: 14, rows: 5, skin: () => [[i ? 'pelvis' : 'torso', 1]] });
  const p = field([-6, -4.4, 8.4], [6, 4.4, 14], 0.22); p.add(rbox([4.6, 2.6, 1.3], [0, 0, 11.9], 1.0)); p.add(cone([0, -0.2, 11.6], [0, -0.2, 9.9], 2.5, 1.7), 0.7); p.sub(rbox([6, 5, 0.1], [0, 0, 11.0], 0.04), 0.08); S.surface('pelvis', p, { tris: 700, crease: 0.6, ao: 0.4, whole: true, skin: Pv, paint: machined('metal', 0.55) });
}

/** A round tube of armour between two points: [[t, half width], …], dark seams at `seams`. */
const tube = (S, nm, a, b, list, skin, { m = 'metal', s = 0.52, seams = [], sides = 12, seg = 12, up = [0, -1, 0] } = {}) => horn(S, nm, { pts: [a, mul(add(a, b), 0.5), b], caps: true, seg, sides, up, m, skin, ao: 0.35, R: (t) => { let i = 1; while (i < list.length - 1 && t > list[i][0]) i++; return mix(list[i - 1][1], list[i][1], ss(list[i - 1][0], list[i][0], t)); }, col: (t, x, top) => s + 0.18 * ss(-0.4, 0.9, top) + 0.14 * ss(0.35, 0.05, Math.abs(x + 0.3)) * (top > 0 ? 1 : 0) - 0.34 * Math.max(0, ...seams.map((q) => ss(0.05, 0, Math.abs(t - q)))) });
const between = (a, b, t) => add(mul(a, 1 - t), mul(b, t));

function arms(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const [a, e, h] = [J.arm[s], J.fore[s], J.hand[s]]; const A = () => [[`arm${s}`, 1]]; const F = () => [[`fore${s}`, 1]]; const Hd = () => [[`hand${s}`, 1]];
    // shoulder: a ball in a housing, a cyan port in front
    const f = field([o * 8.6 - 3.4, -3.4, 19], [o * 8.6 + 3.4, 3.4, 26], 0.22); f.add(ell([2.7, 2.7, 2.7], a)); f.sub(rbox([4, 4, 0.12], [a[0], 0, a[2] - 1.0], 0.04), 0.1); f.sub(ell([1.1, 0.7, 1.1], [a[0] + o * 0.2, -2.7, a[2] + 0.3]), 0.12); S.surface(`shoulder ${s}`, f, { tris: 520, crease: 0.5, ao: 0.35, whole: true, skin: A, paint: machined('metal', 0.58) });
    ball(S, `port ${s}`, [a[0] + o * 0.2, -2.25, a[2] + 0.3], [0.78, 0.4, 0.78], { m: 'cyan', s: 0.66, glow: 0.45, n: 10, rows: 5, skin: A });
    tube(S, `upper arm ${s}`, between(a, e, 0.3), between(a, e, 0.98), [[0, 1.2], [0.5, 1.15], [1, 1.25]], A, { m: 'dark', s: 0.44 }); for (const k of [-0.5, 0.5]) horn(S, `arm light ${s}.${k}`, { pts: [add(between(a, e, 0.42), [k, -1.12, 0]), add(between(a, e, 0.86), [k, -1.12, 0])], R: () => 0.2, seg: 2, sides: 5, m: 'cyan', glow: 0.45, col: () => 0.66, skin: A, ao: 0 });
    ball(S, `elbow ${s}`, e, 1.6, { m: 'dark', s: 0.5, n: 11, rows: 7, skin: A });
    tube(S, `forearm ${s}`, between(e, h, 0.08), between(e, h, 0.8), [[0, 1.5], [0.12, 2.2], [0.7, 2.15], [0.92, 1.7], [1, 1.5]], F, { seams: [0.2, 0.84], s: 0.56, sides: 14 }); const g = unit(sub(h, e)); horn(S, `forearm light ${s}`, { pts: [add(between(e, h, 0.3), [o * 0.5, -2.12, 0]), add(between(e, h, 0.62), [o * 0.5, -2.12, 0])], R: () => 0.24, seg: 2, sides: 5, m: 'cyan', glow: 0.45, col: () => 0.66, skin: F, ao: 0 });
    tube(S, `cuff ${s}`, between(e, h, 0.8), between(e, h, 0.92), [[0, 1.62], [0.5, 1.75], [1, 1.62]], F, { m: 'cyan', s: 0.46, seg: 4 });
    // the hand: a dark palm, three claws and a thumb
    const p = add(h, mul(g, 0.9)); const q = field(sub(p, [3, 3, 3]), add(p, [3, 3, 3]), 0.2); q.add(ell([1.7, 1.45, 1.6], p)); q.add(rbox([1.75, 1.2, 0.9], add(p, mul(g, 0.8)), 0.5), 0.4); S.surface(`palm ${s}`, q, { tris: 320, crease: 0.5, ao: 0.35, whole: true, skin: Hd, paint: machined('dark', 0.5) });
    const claw = (i, root, way, L, R) => { const k1 = add(root, mul(way, L * 0.42)); const tip = add(k1, mul(unit(add(way, [0, -0.35, -0.1])), L * 0.62)); ball(S, `knuckle ${s}.${i}`, root, R * 1.12, { m: 'dark', s: 0.55, n: 8, rows: 5, skin: Hd }); horn(S, `finger ${s}.${i}`, { pts: [root, k1, tip], R: (t) => R * (t < 0.8 ? 1 - 0.12 * t : (1 - ((t - 0.8) / 0.2) ** 2 * 0.8) * 0.9), caps: true, seg: 9, sides: 8, up: [0, -1, 0], m: 'cyan', glow: 0.1, col: (t, x, top) => (Math.abs(t - 0.44) < 0.07 ? { m: 'dark', s: 0.5, glow: 0 } : 0.42 + 0.12 * top + 0.16 * t), skin: Hd, ao: 0.15 }); };
    for (const [i, k] of [-1, 0, 1].entries()) claw(i, add(p, add(mul(g, 1.6), [k * 1.15, -0.4 - 0.2 * (k === 0 ? 1 : 0), 0])), unit(add(g, [k * 0.22, -0.18, -0.15])), 4.4 - 0.4 * Math.abs(k), 0.62);
    claw(3, add(p, [-o * 1.5, -0.7, -0.2]), unit(add(mul(g, 0.8), [-o * 0.55, -0.45, 0])), 3.3, 0.58);
  }
}

function legs(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const [h, k, a] = [J.hip[s], J.knee[s], J.ankle[s]]; const L = () => [[`leg${s}`, 1]]; const Sh = () => [[`shin${s}`, 1]]; const Ft = () => [[`foot${s}`, 1]];
    ball(S, `hip ${s}`, h, 1.9, { m: 'dark', s: 0.5, n: 11, rows: 7, skin: () => [['pelvis', 0.5], [`leg${s}`, 0.5]] });
    tube(S, `thigh ${s}`, between(h, k, 0.1), between(h, k, 0.94), [[0, 1.9], [0.3, 2.35], [0.8, 2.1], [1, 1.7]], L, { seams: [0.24], s: 0.56 });
    ball(S, `knee ${s}`, k, 1.8, { m: 'dark', s: 0.52, n: 12, rows: 7, skin: L }); ball(S, `knee light ${s}`, add(k, [o * 0.15, -1.5, 0.1]), [0.72, 0.5, 0.86], { m: 'cyan', s: 0.66, glow: 0.45, n: 9, rows: 5, skin: L });
    tube(S, `shin ${s}`, between(k, a, 0.12), between(k, a, 0.98), [[0, 1.5], [0.25, 1.85], [0.8, 1.7], [1, 1.5]], Sh, { seams: [0.72], s: 0.54 });
    const f = field([a[0] - 3.4, -5.4, -0.4], [a[0] + 3.4, 3.4, 4], 0.2); f.add(rbox([2.15, 3.0, 0.95], [a[0], -0.9, 0.95], 0.7)); f.add(ell([1.7, 1.9, 1.5], [a[0], 0.1, 1.9]), 0.5); f.sub(rbox([3, 0.12, 2], [a[0], -2.2, 1.6], 0.04), 0.08); f.sub(rbox([3, 4, 0.1], [a[0], -0.9, 0.55], 0.03), 0.06); S.surface(`foot ${s}`, f, { tris: 420, crease: 0.5, ao: 0.35, whole: true, skin: Ft, paint: machined('metal', 0.5) });
  }
}

/** The fan of lightning: [degrees above level, length, half width at the root] on each side, one joint each (zap<side><n>), all from the coil on its back. */
export const FAN = [[50, 22, 1.25], [29, 21.5, 1.35], [9, 21, 1.35], [-13, 16.5, 1.15], [-40, 11.5, 0.95]];
/** One flat bolt: three long strokes and two short steps back, broad at the root and sharp at the end, in the plane of `x` (outwards) and `y`, both faces and an edge. */
function zigzag(S, name, at, x, y, L, w, skin, { flip = 1, thick = 0.5, glow = 0.32, y0 = 0 } = {}) {
  const P = [[y0, 0], [0.36, 0.085], [0.31, -0.03], [0.68, 0.05], [0.63, -0.045], [1, 0]]; const R = [0.42, 0.78, 0.82, 0.6, 0.52, 0.02]; const n = unit(cross(x, y)); const v = []; const T = [];
  const go = ([a, b], d) => add(add(at, mul(x, a * L)), add(mul(y, b * L * flip), mul(n, d)));
  for (let i = 0; i < 5; i++) {
    const a = P[i]; const b = P[i + 1]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); const d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; const e = 0.28 * w / L; const c = (q, r, o, k) => [q[0] - d[1] * r * w * o / L + d[0] * k, q[1] + d[0] * r * w * o / L + d[1] * k];
    const quad = [c(a, R[i], 1, i ? -e : 0), c(b, R[i + 1], 1, i < 4 ? e : 0), c(b, R[i + 1], -1, i < 4 ? e : 0), c(a, R[i], -1, i ? -e : 0)]; const h = (k) => (thick / 2) * (k === 1 || k === 2 ? R[i + 1] : R[i]) ** 0.5;
    const s = 0.72 - 0.06 * i; for (const f of [1, -1]) { const o = v.length; quad.forEach((q, k) => v.push({ p: go(q, f * h(k)), n: mul(n, f), m: 'bolt', s, glow, ao: 0, skin })); T.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    for (const [k, m] of [[0, 1], [2, 3]]) { const o = v.length; const N = unit(sub(go(c(a, 1, k ? -1 : 1, 0), 0), go(a, 0))); for (const [q, f] of [[k, 1], [m, 1], [m, -1], [k, -1]]) v.push({ p: go(quad[q], f * h(q)), n: N, m: 'bolt', s: 0.3, glow: glow * 0.6, ao: 0, skin }); T.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  }
  const from = S.M.idx.length; pushMesh(S, name, v, T, 0); S.M.occ.push([from, S.M.idx.length]); S.M.keep.push([from, S.M.idx.length]);
}

/** Lightning off its back: ten bolts from one coil, swept back a little so the fan clears the arms and shows from the side too. Small ones at the fingertips. */
function lightning(S) {
  const T = () => [['torso', 1]]; ball(S, 'coil', add(J.coil, [0, -0.35, 0]), [2.2, 1.1, 2.2], { m: 'dark', s: 0.45, n: 16, rows: 6, B: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], skin: T }); ball(S, 'coil heart', add(J.coil, [0, 0.45, 0]), [1.15, 0.6, 1.15], { m: 'bolt', s: 0.7, glow: 0.45, n: 12, rows: 5, skin: T });
  for (const s of SIDES) {
    const o = sideOf(s);
    for (const [i, [a, L, w]] of FAN.entries()) { const x = unit([o * Math.cos(a * DEG), 0.2, Math.sin(a * DEG)]); const y = unit(cross([0, 1, 0], x)); zigzag(S, `zap ${s}${i + 1}`, J.coil, x, mul(y, o), L, w, [[`zap${s}${i + 1}`, 1]], { flip: i % 2 ? -1 : 1, y0: 0.1 }); }
    const c = J.spark[s]; for (const [i, [dx, dy, dz, L]] of [[0.9, -0.3, 0.3, 3.0], [0.5, -0.2, -0.85, 2.6], [-0.75, -0.4, -0.5, 2.6]].entries()) { const x = unit([o * dx, dy, dz]); zigzag(S, `spark ${s}${i}`, add(c, mul([o * dx * 1.6, 0, dz * 1.2], 1)), x, unit(cross(x, [0, -1, 0])), L, 0.3, [[`spark${s}`, 1]], { flip: i % 2 ? -1 : 1, thick: 0.22 }); }
  }
}
