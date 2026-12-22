// Nettlewisp (Grass / Ghost, first of Briarvaunt's line): a smug little forest cat dressed in everything that grows. Sculpted, not a scad.
//
// From the sprite: a broad cat's head in moss green, half as big as all of it; a pale face, its brows light flames over two heavy-lidded
// green eyes, a teal wedge of a nose and a w of a mouth; pointed ears, pale inside; two brown antlers of three tines with pale leaves at their tips; a
// shaggy cloak of moss and leaves down to the knees, dark below, a four-dot clover of light on its left breast, one at the back of the head and one low on the back;
// short dark legs and mossy arms with pale claws; vines with leaves trailing from the elbows and the left hip; a brown twig of a tail swinging out to its left,
// ending in a torch of pale leaves. Loose leaves drift about it.
// The stance is the game's: facing -Y on two feet, arms hanging. The face swaps parts: eyes, their shut and happy lines, the w and the open mouth.
import { DEG, across, add, cone, cross, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, chainW, leaf, lockOf, sideOf, skinBy, snap } from './lib/kit.mjs';
import { eyeOn, patch, skinOf } from './lib/skin.mjs';

const RAMPS = {
  moss: [[0, '#10200e'], [0.22, '#26441a'], [0.45, '#447024'], [0.65, '#64962e'], [0.85, '#8cba3e'], [1, '#b8d85e']],
  dark: [[0, '#08140e'], [0.3, '#14281c'], [0.6, '#22422a'], [1, '#44703c']],
  leaf: [[0, '#243c14'], [0.3, '#4a7820'], [0.6, '#76a82e'], [0.85, '#a4ce44'], [1, '#d4ea70']],
  pale: [[0, '#586a28'], [0.3, '#96a444'], [0.6, '#c4cc64'], [0.85, '#e4e68a'], [1, '#fcf8b8']],
  face: [[0, '#7a7830'], [0.3, '#b8b454'], [0.6, '#e4dc7c'], [0.85, '#fcf09c'], [1, '#fffcc8']],
  bark: [[0, '#341c0a'], [0.3, '#6c4220'], [0.55, '#a06c38'], [0.8, '#c89458'], [1, '#e8bc80']],
  ink: [[0, '#040e08'], [0.6, '#12281a'], [1, '#2e5034']],
  iris: [[0, '#0e3a1c'], [0.35, '#227038'], [0.6, '#46a24a'], [0.85, '#8cd86c'], [1, '#d4ffb0']],
  nose: [[0, '#02301e'], [0.6, '#0a6a50'], [1, '#48b898']],
  mouth: [[0, '#1c0c10'], [0.5, '#8a3440'], [1, '#e88a88']],
  glow: [[0, '#7aa020'], [0.5, '#c8e048'], [1, '#fcffb8']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const on = (j) => () => [[j, 1]];
/** A drawn line: a lash, a lip. */
const line = (S, name, joint, pts, w, m = 'ink', s = 0.2) => S.sweep(name, { pts, seg: 14, sides: 6, up: [0, -1, 0], width: (t) => w * (0.4 + 0.6 * Math.sin(Math.PI * t) ** 0.6), thick: w * 0.7, ao: 0, occludes: false, paint: () => ({ m, s }), skin: on(joint) });
export const LEG = { L: { hip: [3.6, 0.2, 7.4], knee: [4.6, -0.8, 4.4], ankle: [4.8, 0.4, 1.9] }, R: { hip: [-3.6, 0.4, 7.4], knee: [-4.6, -0.6, 4.4], ankle: [-4.8, 0.8, 1.9] } };
const SKULL = [[ell([8.6, 7.2, 6.8], [0, -1.0, 24.8]), 0], [ell([6.6, 5.4, 4.2], [0, -2.6, 22.0]), 2.0], [ell([3.0, 2.2, 1.8], [0, -7.2, 21.0]), 1.6]]; const skull = skinOf(SKULL);
export const EYES = Object.fromEntries(SIDES.map((s) => [s, eyeOn(skull.front(sideOf(s) * 3.7, 23.7, -0.05), sideOf(s), 9, 0.4)]));
export const TAIL = [[1.0, 3.6, 7.6], [4.6, 7.4, 6.4], [9.6, 8.4, 8.0], [13.2, 7.6, 12.2], [14.6, 6.6, 17.6], [14.4, 6.2, 20.6]];
export const TAIL_JOINTS = 4;
export const J = {
  body: [0, 0.2, 7.6], chest: [0, 0, 12.6], head: [0, 0, 18.4], eye: { L: EYES.L.at, R: EYES.R.at }, mouth: skull.front(0, 20.0).p, ear: lr([6.0, -0.6, 28.6]),
  shoulder: lr([5.2, -0.6, 15.6]), elbow: { L: [9.2, -1.0, 12.0], R: [-9.2, -1.0, 12.0] }, wrist: { L: [10.6, -3.4, 8.4], R: [-10.6, -3.4, 8.4] },
  tail: Array.from({ length: TAIL_JOINTS }, (_, i) => spline(TAIL, 0.04 + (i / TAIL_JOINTS) * 0.86)), tuft: spline(TAIL, 1), vine: { L: [9.4, 0.4, 11.4], R: [-9.4, 0.4, 11.4] }, trail: [6.4, 2.4, 8.0],
  cloakF: [0, -4.4, 11.4], cloakB: [0, 5.0, 11.4], cloakL: [6.0, 0.4, 11.4], cloakR: [-6.0, 0.4, 11.4], glow: [3.2, -6.4, 14.8], drift: [0, 0, 16],
};
const BONES = [
  ['body', ell([5.4, 4.8, 3.6], [0, 0.4, 8.4])], ['chest', ell([5.2, 4.6, 4.4], [0, 0, 14.6])],
  ...SIDES.flatMap((s) => [[`arm${s}`, cone(J.shoulder[s], J.elbow[s], 2.0, 1.8)], [`fore${s}`, cone(J.elbow[s], J.wrist[s], 1.8, 1.4)], [`leg${s}`, cone(LEG[s].hip, LEG[s].knee, 2.6, 2.3)], [`shin${s}`, cone(LEG[s].knee, LEG[s].ankle, 2.2, 1.9)]]),
];
const bodyW = skinBy(BONES, 1.8); const only = (re) => (p) => { const w = bodyW(p).filter(([j]) => re.test(j)); const t = w.reduce((a, x) => a + x[1], 0); return t > 0.01 ? w.map(([j, x]) => [j, x / t]) : [['body', 1]]; };
const trunkW = only(/^(body|chest)/);
/** The hem swings in four parts. */
const cloakW = (p, k) => { const a = Math.atan2(p[0], -p[1]); const c = [['cloakF', Math.max(0, Math.cos(a))], ['cloakB', Math.max(0, -Math.cos(a))], ['cloakL', Math.max(0, Math.sin(a))], ['cloakR', Math.max(0, -Math.sin(a))]]; const t = c.reduce((q, x) => q + x[1], 0); return [...trunkW(p).map(([j, w]) => [j, w * (1 - k)]), ...c.map(([j, w]) => [j, (w / t) * k])]; };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(77); const jit = (a) => (R() * 2 - 1) * a;
  const b = trunk(S); limbs(S, R, jit); cloak(S, b, R, jit); const h = head(S); face(S, h); ruff(S, h, R, jit); ears(S); antlers(S, jit); tail(S, R, jit); vines(S, jit); lights(S, b, h); drift(S, jit);
  return S.finish({ aoGain: 0.6, lift: 0.16, cull: 0.003 });
}

function trunk(S) {
  const f = field([-8.4, -7.2, 3.6], [8.4, 7.6, 20.6], 0.26); f.add(ell([5.4, 4.7, 4.6], [0, 0, 14.2])); f.add(ell([5.6, 4.9, 4.0], [0, 0.4, 8.8]), 2.4); f.add(cone([0, 0, 17], [0, 0, 20], 4.0, 3.8), 1.6);
  f.warp(f.lo, f.hi, (x, y, z) => 0.2 * Math.sin(Math.atan2(x, -y) * 14 + Math.sin(z * 0.9) * 1.6));
  S.surface('trunk', f, { tris: 1500, crease: 0.9, ao: 0.4, skin: trunkW, paint: (p, n, { cav }) => ({ m: 'dark', s: 0.52 - 0.4 * cav + 0.1 * Math.sin(Math.atan2(p[0], -p[1]) * 14 + Math.sin(p[2] * 0.9) * 1.6) }) });
  return f;
}

/** A lock of moss grown out of a field: along `d`, `L` long, standing off by `lift`. */
function moss(S, name, f, at, d, L, W, R, o) {
  const q = snap(f, at, -0.15); const n = f.grad(...q); const t = unit(across(d, n)); const lift = o.lift ?? 0.22;
  lockOf(S, name, { seg: 4, base: 0.3, tipS: 0.72, flank: 0.2, full: 0.4, thick: 0.34, ao: 0.5, spread: 1.1, ...o, W, out: n, pts: [q, add(q, add(mul(t, L * 0.36), mul(n, L * lift * 0.8))), add(q, add(mul(t, L * 0.72), mul(n, L * lift))), add(q, add(mul(t, L), add(mul(n, L * lift * (o.curl ?? 0.7)), o.tip ?? [0, 0, 0])))] }, R, o.n ?? 2);
}

function cloak(S, f, R, jit) {
  // from the hem up: each row's tips over the next one's roots, no two locks alike
  const rows = [[6.6, 15, 4.6, 1.25, 'dark', 0.04], [9.0, 15, 5.0, 1.3, 'dark', 0.12], [11.4, 15, 5.2, 1.3, 'moss', -0.08], [13.8, 14, 5.0, 1.25, 'moss', 0], [16.0, 13, 4.6, 1.2, 'moss', 0.04], [18.0, 11, 4.0, 1.1, 'moss', 0.1]];
  rows.forEach(([z, n, L, W, m, tone], r) => { for (let i = 0; i < n; i++) {
    const a = ((i + 0.5 * (r % 2)) / n) * Math.PI * 2 + jit(0.12); const at = [Math.sin(a) * 7, -Math.cos(a) * 7, z + jit(0.8)]; const lite = R() < 0.24 && r > 1; const len = L * (1 + jit(0.32));
    moss(S, `moss ${r}.${i}`, f, at, [Math.sin(a) * 0.15 + jit(0.35), -Math.cos(a) * 0.15 + jit(0.1), -1], len, W * (1 + jit(0.15)), R, { m: lite ? 'leaf' : m, tone: tone + jit(0.07), lift: 0.16 + 0.12 * R(), curl: 0.6 + 0.8 * R(), n: R() < 0.55 ? 2 : 1, skin: (p, { t }) => cloakW(p, 0.85 * ss(13.4, 8, z) * ss(0, 0.8, t)) });
  } });
  // leaves caught in it
  for (let i = 0; i < 24; i++) { const a = i * 2.399 + 0.5; const z = 7.6 + 9.6 * ((i * 0.618) % 1); const q = add(snap(f, [Math.sin(a) * 7, -Math.cos(a) * 7, z], 0), mul([Math.sin(a), -Math.cos(a), 0], 0.9)); const d = unit([Math.sin(a) * 0.4 + jit(0.5), -Math.cos(a) * 0.4, -1 + jit(0.3)]); leaf(S, `caught ${i}`, { root: q, tip: add(q, mul(d, 2.3 + jit(0.5))), W: 0.7 + jit(0.1), bow: [Math.sin(a) * 0.4, -Math.cos(a) * 0.4, 0], face: [Math.sin(a), -Math.cos(a), 0.4], m: i % 5 === 0 ? 'pale' : 'leaf', seg: 4, tone: jit(0.08), skin: (p) => cloakW(p, 0.6 * ss(13.4, 8, z)) }); }
}

function limbs(S, R, jit) {
  for (const s of SIDES) {
    const o = sideOf(s); const { hip, knee, ankle } = LEG[s];
    const f = field([Math.min(o * 0.8, o * 8.6), -5, -0.4], [Math.max(o * 0.8, o * 8.6), 4.6, 9], 0.2); f.add(cone(hip, knee, 2.7, 2.35)); f.add(cone(knee, ankle, 2.3, 2.0), 0.5); f.add(ell([2.3, 2.8, 1.5], [ankle[0] + o * 0.1, ankle[1] - 0.9, 1.35]), 0.8); f.sub(rbox([12, 9, 3], [0, 0, -3], 0.05), 0.3);
    const w = (p) => { const k = ss(4.6, 1.6, p[2]); const h = ss(7.2, 4.2, p[2]); return [[`leg${s}`, 1 - h], [`shin${s}`, h * (1 - k)], [`foot${s}`, h * k]]; };
    S.surface(`leg ${s}`, f, { tris: 520, crease: 0.9, ao: 0.4, whole: true, skin: w, paint: (p, n, { cav }) => ({ m: p[2] < 1.9 && n[2] > 0.2 ? 'moss' : 'dark', s: 0.5 + 0.2 * n[2] - 0.5 * cav + 0.08 * Math.sin(p[2] * 5 + p[0] * 3) }) });
    const claws = field([-3, -6.4, -0.3], [3, -2, 2.4], 0.14); for (const x of [-1.3, 0, 1.3]) claws.add(cone([x, -3.2 + Math.abs(x) * 0.3, 1.0], [x * 1.12, -4.7 + Math.abs(x) * 0.35, 0.65], 0.72, 0.42), 0.1);
    S.surface(`toes ${s}`, claws, { tris: 220, place: placeAt([ankle[0] + o * 0.1, ankle[1] + 0.3, 0], [[Math.cos(o * 0.2), Math.sin(o * 0.2), 0], [-Math.sin(o * 0.2), Math.cos(o * 0.2), 0], [0, 0, 1]]), ao: 0.2, skin: on(`foot${s}`), paint: (p, n) => ({ m: 'pale', s: 0.72 + 0.16 * n[2] }) });
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2 + 0.3; moss(S, `leg moss ${s}${i}`, f, add(lerp3(hip, knee, 0.7), [Math.sin(a) * 3.4, -Math.cos(a) * 3.4, 0.3]), [Math.sin(a) * 0.3, -Math.cos(a) * 0.3, -1], 2.8 + jit(0.8), 1.0, R, { m: i % 3 ? 'dark' : 'moss', tone: 0.05, n: 1, skin: (p) => w(p) }); }
    // the arm, a sleeve of moss, a twig wound about the wrist
    const { [s]: sh } = J.shoulder; const e = J.elbow[s]; const wr = J.wrist[s]; const g = field([Math.min(o * 2, o * 14), -8, 4], [Math.max(o * 2, o * 14), 3.6, 19], 0.2); g.add(cone(sh, e, 2.1, 1.7)); g.add(cone(e, wr, 1.65, 1.15), 0.5);
    const aw = only(new RegExp(`^(chest|arm${s}|fore${s})`)); S.surface(`arm ${s}`, g, { tris: 420, ao: 0.4, whole: true, skin: aw, paint: (p, n, { cav }) => ({ m: 'dark', s: 0.6 - 0.4 * cav + 0.14 * n[2] }) });
    const down = unit(sub(wr, sh)); for (let i = 0; i < 19; i++) { const t = (i + 0.4) / 19; const a = i * 2.4 + o; const c = t < 0.5 ? lerp3(sh, e, t * 2) : lerp3(e, wr, t * 2 - 1); const u = across([0, -1, 0], down); const v = cross(down, u); moss(S, `sleeve ${s}${i}`, g, add(c, add(mul(u, Math.cos(a) * 2.6), mul(v, Math.sin(a) * 2.6))), add(down, [o * 0.15 + jit(0.25), 0, -0.45]), 3.2 + jit(0.9), 1.0 + jit(0.15), R, { m: i % 4 === 1 ? 'leaf' : 'moss', tone: -0.02 + jit(0.08), lift: 0.24, n: i % 2 ? 1 : 2, skin: (p, q) => { const m = aw(p); return q.t > 0.5 ? m : m; } }); }
    S.sweep(`twig ${s}`, { pts: Array.from({ length: 12 }, (_, k) => { const t = k / 11; const a = t * 11 + 1; const c = lerp3(lerp3(e, wr, 0.45), wr, t); const d = unit(sub(wr, e)); const u = across([0, -1, 0], d); const v = cross(d, u); return add(c, add(mul(u, Math.cos(a) * 1.62), mul(v, Math.sin(a) * 1.62))); }), seg: 26, sides: 5, up: [0, -1, 0], caps: false, ao: 0.3, width: (t) => 0.3 * (1 - 0.5 * t), paint: ({ top }) => ({ m: 'bark', s: 0.55 + 0.2 * top }), skin: aw });
    // the paw, its frame y down the hand, z out of its back
    const y = unit([o * 0.12, -0.45, -0.9]); const z = across([o * 0.8, -0.6, 0.2], y); const h = field([-2.4, -1.8, -1.9], [2.4, 4.6, 1.8], 0.15); h.add(ell([1.55, 1.7, 1.15], [0, 0.6, 0])); const c = field([-2.8, 0.8, -2.2], [2.8, 5, 1.6], 0.13);
    for (const x of [-1.05, 0, 1.05]) { h.add(ell([0.62, 0.95, 0.68], [x, 2.0 - Math.abs(x) * 0.2, 0]), 0.2); c.add(cone([x * 1.05, 2.5 - Math.abs(x) * 0.2, 0], [x * 1.2, 4.1 - Math.abs(x) * 0.3, -0.75], 0.52, 0.12), 0.05); }
    const place = placeAt(wr, [mul(cross(y, z), o), y, z], 1.12); S.surface(`paw ${s}`, h, { tris: 320, place, ao: 0.4, whole: true, skin: on(`hand${s}`), paint: (p, n, { cav }) => ({ m: 'moss', s: 0.56 - 0.5 * cav + 0.12 * n[2] }) }); S.surface(`claws ${s}`, c, { tris: 240, place, ao: 0.2, whole: true, skin: on(`hand${s}`), paint: (p) => ({ m: 'pale', s: 0.66 + 0.08 * p[1] }) });
  }
}

function head(S) {
  const f = field([-9.8, -10.8, 16.4], [9.8, 7.6, 33], 0.22); for (const [q, k] of SKULL) f.add(q, k);
  for (const s of SIDES) { f.add(ell([2.7, 0.7, 2.1], EYES[s].at, EYES[s].axes), 0.7); f.add(cone(skull.front(sideOf(s) * 1.7, 25.1, -0.3).p, skull.front(sideOf(s) * 5.6, 26.9, -0.4).p, 0.6, 0.7), 0.8); }
  S.surface('head', f, { tris: 2100, crease: 1.2, ao: 0.4, whole: true, skin: on('head'), paint: (p, n, { cav }) => ({ m: 'moss', s: 0.5 - 0.5 * cav + 0.12 * n[2] + 0.06 * Math.sin(p[2] * 2.4 + Math.sin(p[0] * 1.7) * 2) - 0.1 * ss(0, 6, p[1]) }) });
  // the pale mask: round-jawed, its top edge torn into the fringe
  const mask = ([x, y, z]) => Math.max((Math.hypot(x / 6.9, (z - 23.0) / (z > 23 ? 5.0 : 5.6)) - 1) * 5.2, z - 27.4 + 0.5 * Math.abs(Math.sin(x * 1.9)) + 0.05 * x * x * 0.4, y + 3.4 + (Math.abs(x) > 5 ? 0.6 : 0));
  patch(S, 'mask', f, [-7.8, -10.8, 16.6], [7.8, -2.4, 28.2], mask, { tris: 1900, h: 0.19, ao: 0.3, skin: on('head'), paint: (p, n, { cav }) => { const ax = Math.abs(p[0]); const brow = Math.hypot((ax - 3.9) / 3.0, (p[2] - 26.2 - 0.12 * (ax - 3)) / 1.1); const fore = ss(24.2, 25.2, p[2]) * ss(1.0, 1.25, brow); return { m: fore > 0.5 ? 'pale' : 'face', s: fore > 0.5 ? 0.56 : 0.82 + 0.06 * n[2] - 0.5 * cav - 0.14 * ss(19.4, 17.8, p[2]) }; } });
  return f;
}

function face(S, f) {
  const look = !!process.env.LOOK;   // a still look shows the open eyes and the w only
  for (const s of SIDES) {
    const E = EYES[s]; const place = placeAt(E.at, E.axes); const o = sideOf(s);
    // big, half-lidded: an almond cut off above by a heavy dark lid that rises outwards
    const e = field([-3.2, -1.4, -2.6], [3.2, 1.4, 2.6], 0.1); e.add(ell([2.6, 1.0, 2.05], [0, 0, 0])); e.add(cone([o * 1.4, 0, 0.7], [o * 2.95, 0.25, 1.35], 0.7, 0.12), 0.5); e.and({ d: (x, y, z) => (z - 1.6 - 0.12 * o * x) * 0.95 }, 0.3);
    S.surface(`eye ${s}`, e, {
      tris: 900, place, ao: 0, occludes: false, colour: 2.4, error: 0.02, skin: on(`eye${s}`),
      paint: ([x, , z]) => {
        const lid = z - 1.0 - 0.14 * o * x; if (lid > 0 || Math.hypot(x / 2.6, z / 2.05) > 0.85) return { m: 'ink', s: 0.25 };
        if (Math.hypot((x + 0.72) / 0.42, (z - 0.35) / 0.46) < 1) return { m: 'iris', s: 1, glow: 0.3 }; if (Math.hypot((x - 0.72) / 0.24, (z + 0.7) / 0.24) < 1) return { m: 'iris', s: 0.95, glow: 0.15 };
        if (Math.hypot((x + o * 0.1) / 0.66, (z + 0.1) / 1.1) < 1) return { m: 'ink', s: 0.12 }; if (Math.hypot((x + o * 0.1) / 1.75, (z + 0.05) / 1.6) > 1) return { m: 'iris', s: 0.24 }; return { m: 'iris', s: mix(0.44, 0.84, ss(0.6, -1.5, z)), glow: 0.1 * ss(0.2, -1.4, z) };
      },
    });
    if (look) continue;
    const at = (x, z) => snap(f, place.p([x * o, -0.8, z]), 0.2);
    line(S, `shut ${s}`, `shut${s}`, [[-2.3, -0.5], [-1.2, -1.0], [0, -1.05], [1.3, -0.6], [2.6, 0.5]].map(([x, z]) => at(x, z)), 0.32); line(S, `happy ${s}`, `happy${s}`, [[-2.2, -0.9], [-1.2, 0.35], [0, 0.85], [1.2, 0.5], [2.4, -0.5]].map(([x, z]) => at(x, z)), 0.36);
  }
  const y = skull.front(0, 21.8).p[1]; const n = field([-1.7, y - 1.2, 20.8], [1.7, y + 1.6, 23.2], 0.1); n.add(rbox([1.05, 0.7, 0.3], [0, y + 0.1, 22.35], 0.28)); n.add(cone([0, y, 22.1], [0, y + 0.05, 21.45], 0.55, 0.2), 0.35);
  S.surface('nose', n, { tris: 200, ao: 0, skin: on('head'), paint: (p) => ({ m: 'nose', s: 0.4 + 0.5 * ss(22.3, 22.6, p[2]) }) });
  const at = (x, z) => snap(f, [x, -9.8, z], 0.17); line(S, 'w', 'w', [[-1.9, 20.3], [-1.3, 19.85], [-0.6, 19.95], [0, 20.65], [0.6, 19.95], [1.3, 19.85], [1.9, 20.3]].map(([x, z]) => at(x, z)), 0.17);
  if (look) return;
  const m = J.mouth; const g = field([-2.4, m[1] - 1.2, 17], [2.4, m[1] + 1.6, 21.6], 0.11); g.add(ell([1.7, 0.7, 1.5], [0, m[1] + 0.12, 19.6])); g.sub(rbox([4, 3, 1], [0, m[1], 21.45], 0.2), 0.2);
  S.surface('mouth', g, { tris: 300, ao: 0, occludes: false, colour: 2, skin: on('mouth'), paint: (p) => { const x = p[0] / 1.7; const z = (p[2] - 19.6) / 1.5; return Math.hypot(x, z) > 0.88 || z > 0.5 ? { m: 'ink', s: 0.15 } : Math.abs(Math.abs(x) - 0.5) < 0.14 - 0.4 * (0.45 - z) && z > 0.05 ? { m: 'face', s: 1 } : Math.hypot(x / 0.62, (z + 0.5) / 0.42) < 1 ? { m: 'mouth', s: 0.9 } : { m: 'mouth', s: 0.25 }; } });
}

/** The moss on the head: a fringe over the brow, whiskers of it round the jaw, shingles down the back. */
function ruff(S, f, R, jit) {
  const W = on('head');
  for (let i = 0; i < 11; i++) { const x = mix(-5.4, 5.4, i / 10); moss(S, `fringe ${i}`, f, [x + jit(0.2), -8, 30.3 - 0.06 * x * x + jit(0.3)], [x * 0.12, -0.5, -1], 2.5 + jit(0.6), 0.95, R, { m: 'leaf', tone: 0.06 + jit(0.06), lift: 0.12, n: 1, base: 0.4, skin: W }); }
  for (const o of [1, -1]) for (let i = 0; i < 9; i++) { const t = i / 8; const a = mix(0.5, 2.5, t); moss(S, `cheek ${o}${i}`, f, [o * Math.sin(a) * 8.2, -3.4 + jit(0.4), 23.2 + Math.cos(a) * 6], [o * Math.sin(a), 0.7, Math.cos(a) * 0.7 - 0.45], 3.4 + jit(0.8), 1.1, R, { m: i % 3 === 1 ? 'leaf' : 'moss', tone: jit(0.06), lift: 0.35, n: 2, skin: W }); }
  for (let r = 0; r < 4; r++) for (let i = 0; i < 9 - (r === 3 ? 2 : 0); i++) { const a = mix(-1.9, 1.9, (i + (r % 2) * 0.5) / 8.5) + Math.PI; moss(S, `back ${r}.${i}`, f, [Math.sin(a) * 8, -Math.cos(a) * 7 - 1, 30.0 - r * 3.4 + jit(0.4)], [Math.sin(a) * 0.35 + jit(0.25), -Math.cos(a) * 0.2, -1], 4.2 + jit(1.1), 1.25, R, { m: R() < 0.2 ? 'leaf' : 'moss', tone: -0.04 + jit(0.07), lift: 0.14, n: R() < 0.5 ? 2 : 1, skin: W }); }
  for (const [i, [x, dx, L]] of [[0, 0.1, 3.8], [1.1, 0.5, 2.8], [-1.0, -0.5, 3.0], [0.4, -0.25, 2.2]].entries()) leaf(S, `sprig ${i}`, { root: [x, -2.2 + i * 0.5, 30.6], tip: [x + dx * L, -3.0 + i * 0.7, 30.6 + L], W: 0.75, bow: [dx, -0.3, 0], face: [0, -1, 0.3], m: 'leaf', seg: 5, tone: 0.04, skin: W });
}

function ears(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const X = (l) => l.map((p) => [o * p[0], p[1], p[2]]); const W = (p, { t }) => { const k = ss(0.05, 0.35, t); return [['head', 1 - k], [`ear${s}`, k]]; };
    S.sweep(`ear ${s}`, { pts: X([[5.4, -0.8, 27.6], [7.0, -1.0, 30.0], [8.4, -1.0, 32.2], [9.4, -0.9, 34.4]]), seg: 12, sides: 12, up: [o * 0.25, -1, 0.1], round: 0.7, whole: true, ao: 0.4, width: (t) => spline1([2.9, 2.75, 1.7, 0.1], t), thick: (t) => spline1([1.5, 1.2, 0.8, 0.1], t), paint: ({ top, side: x, t }) => ({ m: 'moss', s: 0.56 + 0.2 * t - 0.1 * Math.abs(x) + (top < 0 ? -0.08 : 0) }), skin: W });
    S.sweep(`ear in ${s}`, { pts: X([[6.0, -2.1, 28.8], [7.2, -2.25, 30.6], [8.6, -1.75, 33.0]]), seg: 7, sides: 8, up: [o * 0.25, -1, 0.1], round: 0.5, whole: true, ao: 0.2, width: (t) => spline1([0.9, 1.5, 0.08], t), thick: 0.22, paint: ({ side: x, t }) => ({ m: 'pale', s: 0.52 - 0.2 * Math.abs(x) + 0.1 * t }), skin: W });
  }
}

function antlers(S, jit) {
  for (const s of SIDES) {
    const o = sideOf(s); const X = (p) => [o * p[0], p[1], p[2]]; const f = field([Math.min(o * 0.8, o * 11), -4.4, 28], [Math.max(o * 0.8, o * 11), 3.4, 41], 0.17);
    const T = [[[2.9, -0.8, 29.4], [4.0, -0.7, 32.2], [4.6, -0.6, 35.4], [4.9, -0.8, 39.2], 1.35, 0.55], [[3.9, -0.7, 32.0], [6.2, -0.9, 33.6], [8.0, -1.2, 34.2], [9.2, -1.4, 35.6], 0.85, 0.42], [[4.6, -0.6, 35.0], [6.0, -0.4, 36.2], [6.9, -0.4, 37.0], [7.3, -0.5, 38.4], 0.75, 0.42], [[4.4, -0.6, 34.2], [3.2, -0.9, 35.4], [2.4, -1.1, 36.2], [2.2, -1.3, 37.2], 0.7, 0.4]];
    for (const [a, b, c, d, r0, r1] of T) for (let i = 0; i < 8; i++) { const P = [a, b, c, d].map(X); f.add(cone(spline(P, i / 8), spline(P, (i + 1) / 8), mix(r0, r1, i / 8), mix(r0, r1, (i + 1) / 8)), 0.35); }
    f.warp(f.lo, f.hi, (x, y, z) => 0.07 * Math.sin(5 * Math.atan2(y + 0.7, x - o * 4.5) + z * 1.4));
    S.surface(`antler ${s}`, f, { tris: 900, crease: 0.6, ao: 0.4, whole: true, skin: on('head'), paint: (p, n, { cav, ridge }) => { const tip = Math.min(...T.map(([, , , d]) => { const q = X(d); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); })); return { m: 'bark', s: 0.6 - 0.6 * cav + 0.2 * (ridge - 0.3) + 0.08 * Math.sin(p[2] * 3.6) - 0.34 * ss(1.3, 0.6, tip) + 0.1 * n[2] }; } });
    for (const [i, [a, d, L]] of [[[8.8, -1.4, 35.0], [0.7, -0.2, 0.75], 3.0], [[8.4, -1.3, 34.4], [1, -0.1, -0.1], 2.6], [[7.2, -0.5, 38.0], [0.6, 0.1, 0.8], 2.4], [[7.6, -1.1, 34.0], [0.5, -0.4, 0.9], 2.2]].entries()) { const r = X(a); leaf(S, `antler leaf ${s}${i}`, { root: r, tip: add(r, mul(unit(X(d)), L + jit(0.3))), W: 0.85, bow: [0, -0.3, 0.3], face: [0, -1, 0.5], m: 'pale', seg: 5, tone: jit(0.06), skin: on('head') }); }
  }
}

function tail(S, R, jit) {
  const w = (t) => chainW('tail', TAIL_JOINTS, 'body', t); S.sweep('tail', { pts: TAIL, seg: 26, sides: 8, up: [0, 0, 1], ao: 0.4, whole: true, width: (t) => spline1([1.5, 1.05, 0.85, 0.75, 0.7, 0.75], t), bump: (t, a) => 0.1 * Math.sin(3 * a + t * 40), paint: ({ t, a, n }) => ({ m: t < 0.16 ? 'moss' : 'bark', s: 0.5 + 0.14 * Math.sin(3 * a + t * 40) + 0.14 * n[2] }), skin: (p, { t }) => w(t) });
  for (let i = 0; i < 9; i++) { const t = 0.12 + i * 0.085; const c = spline(TAIL, t); const a = i * 2.2; const d = unit([Math.cos(a) * 0.5 + 0.3, Math.sin(a) * 0.5, 0.4 - (i % 3) * 0.6]); leaf(S, `tail leaf ${i}`, { root: c, tip: add(c, mul(d, 2.5 + jit(0.6))), W: 0.7, bow: [0, 0, 0.3], face: across([0, -1, 0.6], d), m: i % 4 === 0 ? 'moss' : 'leaf', seg: 4, tone: jit(0.1), skin: () => w(t) }); }
  // the torch: a ragged collar of green, and pale leaves of every length standing up out of it
  const c = J.tuft; const T = (p, { t }) => { const k = ss(0, 0.3, t); return [[`tail${TAIL_JOINTS}`, 1 - k], ['tuft', k]]; };
  for (let i = 0; i < 11; i++) { const a = i * 2.399; const u = i % 2; const d = unit([Math.cos(a), Math.sin(a), u ? 0.15 : -0.45]); leaf(S, `collar ${i}`, { root: add(c, [0, 0, 0.6 * u]), tip: add(c, add(mul(d, 3.4 + jit(0.8)), [0, 0, u ? 1.2 : -0.6])), W: 1.0, bow: [0, 0, 0.8], face: [0, -0.3, 1], m: i % 3 ? 'leaf' : 'moss', seg: 5, tone: jit(0.08), skin: T }); }
  for (let i = 0; i < 19; i++) { const a = i * 2.399 + 1; const h = i / 18; const r = mix(1.25, 0.15, h); const L = mix(3.4, 4.6, (i * 0.618) % 1) + jit(0.5); const d = unit([Math.cos(a) * mix(0.95, 0.25, h) + jit(0.25), Math.sin(a) * mix(0.95, 0.25, h) + jit(0.2), 1]); const b = add(c, [Math.cos(a) * r, Math.sin(a) * r, 0.2 + h * 4.4]); leaf(S, `torch ${i}`, { root: b, tip: add(b, mul(d, L)), W: 0.82 + jit(0.14), bow: mul(d, 0.2 + jit(0.3)), face: unit([Math.cos(a), Math.sin(a) - 0.5, 0.35]), m: h < 0.2 ? 'leaf' : 'pale', seg: 5, tone: -0.02 + jit(0.13), skin: T }); }
}

/** Trailing vines, leaves down both sides. */
function vines(S, jit) {
  const vine = (name, joint, pts, n, L, from) => {
    S.sweep(name, { pts, seg: 16, sides: 5, up: [0, -1, 0], caps: false, ao: 0.3, whole: true, width: (t) => 0.34 * (1 - 0.6 * t), paint: ({ top }) => ({ m: 'moss', s: 0.44 + 0.16 * top }), skin: (p, { t }) => { const k = ss(0, 0.3, t); return [[from, 1 - k], [joint, k]]; } });
    for (let i = 0; i < n; i++) { const t = 0.16 + (0.84 * (i + 0.5)) / n; const c = spline(pts, t); const o = i % 2 ? 1 : -1; const tan = unit(sub(spline(pts, Math.min(1, t + 0.02)), spline(pts, t - 0.02))); const sd = unit(cross(tan, [0, -1, 0])); const d = unit(add(mul(tan, 0.75), add(mul(sd, o * 0.8), [0, -0.2, -0.3]))); leaf(S, `${name} leaf ${i}`, { root: c, tip: add(c, mul(d, L * (1 - 0.25 * t) + jit(0.4))), W: 0.72, bow: [0, -0.3, 0.2], face: [0, -1, 0.35], m: t > 0.72 ? 'pale' : 'leaf', seg: 4, tone: jit(0.08), skin: () => [[joint, 1]] }); }
  };
  vine('vine L', 'vineL', [[9.4, 0.4, 11.4], [12.0, 0.4, 10.6], [14.0, 0.2, 7.6], [14.4, 0, 4.0]], 8, 2.6, 'foreL'); vine('vine R', 'vineR', [[-9.4, 0.4, 11.6], [-12.6, 0.2, 12.2], [-15.6, -0.2, 9.8], [-16.8, -0.4, 5.6]], 9, 2.7, 'foreR');
  vine('trail', 'trail', [[5.6, 3.0, 8.4], [8.6, 3.4, 6.4], [11.4, 3.2, 3.6], [15.2, 2.8, 1.6]], 9, 2.6, 'body'); vine('trail b', 'trail', [[5.4, 2.2, 7.4], [8.0, 2.0, 4.2], [9.4, 1.6, 1.4]], 5, 2.2, 'body');
}

/** The lights that grow in it: four petals round a dark heart, on the breast, at the back of the head and low on the back. */
function lights(S, b, h) {
  const petal = (name, joint, f, c, up, k, m = 4, turn = 0, lift = 1.45) => { const q = snap(f, c, 0); const n = f.grad(...q); const y = across(up, n); const x = cross(y, n); const g = field([-1, -0.6, -1], [1, 0.6, 1], 0.12); g.add(ell([0.78, 0.36, 0.78], [0, 0, 0])); for (let i = 0; i < m; i++) { const a = (i / 4) * Math.PI * 2 + turn; S.surface(`${name} ${i}`, g, { tris: 90, ao: 0, occludes: false, skin: on(joint), place: placeAt(add(add(q, mul(n, lift)), add(mul(x, Math.cos(a) * 1.35 * k), mul(y, Math.sin(a) * 1.35 * k))), [x, mul(n, -1), y], k), paint: (p) => { const r = Math.hypot(p[0], p[2]) / 0.78; return { m: 'glow', s: 1.05 - 0.6 * r, glow: 0.45 - 0.2 * r }; } }); } };
  petal('clover', 'glow', b, [3.3, -6, 14.6], [0, 0, 1], 1.05); petal('clover head', 'head', h, [2.0, 6.0, 26.6], [0, 0, 1], 1.2, 4, Math.PI / 4, 1.2); petal('clover back', 'cloakB', b, [-2.8, 4.6, 14.2], [0, 0, 1], 0.95, 3, 0.4, 1.6);
}

function drift(S, jit) {
  for (const [i, [x, y, z, a]] of [[-14.6, -1, 27.0, 40], [15.4, 0, 27.4, 30], [10.6, -5, 21.0, -30], [-17.4, -2, 17.0, -50], [18.0, 2, 10.4, 60], [-12.0, 5, 33.0, 20]].entries()) { const c = [x, y, z]; const d = [Math.cos(a * DEG), 0.2, Math.sin(a * DEG)]; leaf(S, `drift ${i}`, { root: sub(c, mul(d, 1.0)), tip: add(c, mul(d, 1.2)), W: 0.6, bow: [0, 0, 0.35], face: [0, -1, 0.5], m: i % 2 ? 'pale' : 'leaf', seg: 4, tone: jit(0.08), skin: on('drift') }); }
}

export default { build, J };
