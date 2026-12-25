// Gampire (Water / Flying, a line of its own): an umbrella that is a bat. Sculpted, drawn from its own pixel art.
//
// From the sprite: a small round bat in slate violet with a white dress shirt that comes to a point; a wide head, large amber eyes, a white muzzle with a rose nose, a
// polite little mouth and two fangs; tall pointed ears with rose linings; its arms go up behind the shoulders to one point, and from there eight long fingers spread a
// bright yellow skin: the canopy, darker underneath, hanging in bows between the finger tips; a wooden ferrule on top; two small feet that never touch anything; a tail
// of polished wood that ends in a crook, and on that crook it stands. New here: a brass collar where the fur meets the wood, drops of rain along the rim.
import { DEG, add, cone, cross, dot, ell, field, lerp3, mix, mul, sculpture, ss, sub, unit } from '../src/sculpt.mjs';
import { disk, line } from './glowtent.mjs';
import { snap } from './lib/kit.mjs';
import { foxEar } from './lib/kit2.mjs';
import { patch } from './lib/skin.mjs';
import { ballEye, cap, grid, lathe, soft } from './lib/snail.mjs';

export const RAMPS = {
  fur: [[0, '#120d28'], [0.2, '#241c46'], [0.42, '#3c3070'], [0.62, '#554692'], [0.82, '#7a69b4'], [1, '#a698d6']],
  bib: [[0, '#8a7690'], [0.3, '#c8b4c6'], [0.6, '#f0e4e4'], [1, '#fffaf6']],
  rose: [[0, '#6a2a48'], [0.3, '#b8556e'], [0.6, '#ec909a'], [1, '#ffc8c0']],
  canopy: [[0, '#8a4c08'], [0.25, '#d48010'], [0.5, '#f8b01c'], [0.75, '#ffcc3c'], [1, '#ffe688']],
  under: [[0, '#482408'], [0.3, '#80480e'], [0.6, '#b87418'], [1, '#e8a634']],
  wood: [[0, '#2c140a'], [0.25, '#5e2e14'], [0.5, '#964f24'], [0.75, '#c47a40'], [1, '#eeb47c']],
  brass: [[0, '#2e1808'], [0.25, '#6a3f18'], [0.5, '#b4781e'], [0.74, '#e4aa40'], [1, '#ffe08a']],
  white: [[0, '#a6a8c4'], [0.5, '#eae8f0'], [1, '#ffffff']],
  iris: [[0, '#170810'], [0.2, '#4c1c0c'], [0.5, '#c0540e'], [0.8, '#ff9a24'], [1, '#ffcc60']],
  ink: [[0, '#0a0814'], [0.6, '#1c1730'], [1, '#443a66']],
  drop: [[0, '#2a6ea8'], [0.5, '#6cbce4'], [1, '#e8faff']],
  mouth: [[0, '#2c0a14'], [0.5, '#84283a'], [1, '#d86a70']], tongue: [[0, '#8c3038'], [0.6, '#e07070'], [1, '#ffaca0']],
};
const Z0 = 9.5; const U = (x, y, z) => [x, y, z + Z0]; const Z = [0, 0, 1];

// ---- the canopy's own frame ----------------------------------------------------------------------------------------------
export const A = unit([0.06, 0.72, 0.70]); const EX = unit(cross(A, [0, 1, 0])); const EY = cross(A, EX);
const C = U(0.4, 5.0, 19.5); const R = 22.5; export const N = 8;
export const HUB = add(C, mul(A, R - 0.9)); const MID = 35;            // the fingers bend at their middle knuckle, `MID` degrees out
const ray = (th, ph, r) => { const d = add(mul(EX, Math.cos(ph)), mul(EY, Math.sin(ph))); return add(C, add(mul(A, r * Math.cos(th * DEG)), mul(d, r * Math.sin(th * DEG)))); };
const PHI = (i) => (i / N) * Math.PI * 2;
/** How far out the skin reaches at `ph`: to the finger tips, and in a bow between them; and how deep it hangs there. */
const bow = (ph) => Math.abs(Math.sin((ph * N) / 2)); const rim = (ph) => 66.5 - 12.5 * bow(ph) ** 0.75; const sag = (th, ph) => 1.0 * bow(ph) * ss(6, 60, th);
/** Each finger: its hinge at the hub, its knuckle, and the axis both turn about (folding towards the body is positive). */
export const FINGERS = Array.from({ length: N }, (_, i) => { const d = add(mul(EX, Math.cos(PHI(i))), mul(EY, Math.sin(PHI(i)))); return { hinge: HUB, knuckle: ray(MID, PHI(i), R - 0.8), axis: unit(cross(d, mul(A, -1))) }; });
const fingerW = (i, th) => { const k = ss(MID - 7, MID + 7, th); return [[`rib${i}`, 1 - k], [`tip${i}`, k]]; };
const skinW = (th, ph) => { const q = (((ph / (Math.PI * 2)) * N) % N + N) % N; const i = Math.floor(q) % N; const f = q - Math.floor(q); return [...fingerW(i, th).map(([j, w]) => [j, w * (1 - f)]), ...fingerW((i + 1) % N, th).map(([j, w]) => [j, w * f])]; };

export const E = { L: U(4.9, -7.0, 26.0), R: U(-4.9, -7.0, 26.0) }; export const ER = [3.9, 3.3, 4.3];
export const J = {
  tail: [0, -2.2, 1.5], body: U(0.2, 1.2, 7.0), chest: U(0, 1.0, 15.0), head: U(0, -0.6, 19.4), ear: { L: U(6.6, -2.4, 30.4), R: U(-6.6, -2.4, 30.4) }, foot: { L: U(3.6, -2.2, 7.6), R: U(-3.6, -2.2, 7.6) }, mouth: U(0, -11.2, 19.8),
  stalk: E, hub: HUB,
};
const bodyW = (p) => { const z = p[2] - Z0; const h = ss(17.0, 21.0, z); const c = ss(9, 15, z) * (1 - h); return [['head', h], ['chest', c], ['body', Math.max(0, 1 - h - c)]].filter((w) => w[1] > 0.001); };

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const look = !!process.env.LOOK;
  body(S, look); wings(S); handle(S);
  return S.finish({ aoGain: 0.5, lift: 0.12, cull: 0.003 });
}

function body(S, look) {
  const f = field([-13, -13, Z0 + 2.6], [13, 9, Z0 + 34], 0.3); const on = () => [['head', 1]];
  f.add(ell([6.4, 5.8, 7.2], U(0, 0.4, 13.0))); f.add(cone(U(0, 0.7, 8.5), U(0.1, 1.2, 4.6), 3.8, 2.1), 2.4);
  for (const o of [1, -1]) f.add(ell([4.0, 3.4, 3.2], U(o * 4.6, 1.6, 16.6)), 2.2);
  f.add(ell([9.9, 7.9, 7.6], U(0, -2.4, 25.0)), 2.0); for (const o of [1, -1]) { f.add(cone(U(o * 7.4, -3.4, 22.4), U(o * 11.0, -2.0, 19.6), 2.6, 0.5), 1.8); f.add(cone(U(o * 7.8, -2.0, 21.4), U(o * 9.8, -0.4, 17.8), 2.2, 0.4), 1.6); f.add(cone(U(o * 5.6, -1.4, 29.0), U(o * 7.0, -1.2, 31.6), 4.0, 3.6), 1.8); }
  // a widow's peak of tufts on the crown
  for (const [x, y, h, l] of [[0, -4.6, 31.6, 3.2], [2.0, -3.6, 31.8, 2.4], [-2.1, -3.4, 31.8, 2.6]]) f.add(cone(U(x, y, h - 0.6), U(x * 1.5, y + 1.6, h + l * 0.7), 1.25, 0.2), 1.0);
  const shirt = ([x, y, z0]) => { const z = z0 - Z0; const w = 5.0 * ss(6.6, 15.5, z) ** 0.85 + 0.35 * Math.sin(z * 2.3); return Math.max((Math.abs(x) - w) * 0.85, y + 1.6, z - 19.5, 7.0 - z); };
  const fleck = (p) => soft(p[0] * 1.5, p[1] * 1.5, p[2] * 0.8, 1.5);
  S.surface('body', f, { tris: 6400, crease: 1.2, ao: 0.42, whole: true, colour: 1.4, error: 0.025, skin: bodyW, paint: (p, n, { cav, ridge }) => {
    if (shirt(p) < 0.5 && n[1] < 0.3) return { m: 'bib', s: 0.6 };
    return { m: 'fur', s: 0.5 + 0.17 * n[2] - 0.42 * cav + 0.12 * (ridge - 0.25) - 0.08 * ss(-6, 5, p[1]) - 0.14 * ss(0, -0.9, n[2]) + 0.055 * fleck(p) };
  } });
  patch(S, 'shirt', f, U(-6.6, -9, 6), U(6.6, -1, 19.8), shirt, { h: 0.21, th: 0.26, tris: 900, crease: 0.8, skin: bodyW, paint: (p, n, { cav }) => ({ m: 'bib', s: 0.72 + 0.1 * n[2] - 0.3 * cav + 0.04 * fleck(p) }) });
  // three buttons
  for (const [i, h] of [15.6, 12.9, 10.4].entries()) { const c = U(0, -9.5, h); while (f.at(...c) > 0.02 && c[1] < 0) c[1] += Math.max(0.03, f.at(...c) * 0.6); cap(S, `button ${i}`, { c: [c[0], c[1] + 0.12, c[2]], r: [0.66, 0.66, 0.66], d: [0, -1, 0.1], alpha: 80, rows: 2, n: 9, paint: ({ q }) => ({ m: 'ink', s: 0.35 + 0.3 * q[2] }), skin: () => bodyW(c) }); }
  // the muzzle: two soft white cheeks, a nose, a polite mouth, two fangs that cannot help it
  const m = field(U(-6, -14.4, 16), U(6, -6, 26), 0.2); m.add(ell([2.9, 2.5, 2.3], U(1.7, -9.0, 21.2))); m.add(ell([2.9, 2.5, 2.3], U(-1.7, -9.0, 21.2)), 0.8); m.add(ell([1.8, 2.0, 1.5], U(0, -9.4, 22.9)), 1.0); m.add(ell([2.2, 1.7, 1.3], U(0, -8.6, 19.2)), 0.9);
  S.surface('muzzle', m, { tris: 900, crease: 0.8, ao: 0.3, whole: true, skin: on, paint: (p, n, { cav }) => ({ m: 'bib', s: 0.78 + 0.1 * n[2] - 0.4 * cav - 0.1 * ss(0.1, -0.9, n[2]) }) });
  const ns = field(U(-2.4, -13.2, 21.4), U(2.4, -9.8, 25), 0.14); ns.add(ell([1.45, 0.95, 0.85], U(0, -11.5, 23.5))); ns.add(ell([0.7, 0.8, 0.7], U(0, -11.4, 22.8)), 0.4); S.surface('nose', ns, { tris: 260, ao: 0.1, skin: on, paint: (p, n) => ({ m: 'rose', s: Math.hypot(p[0] + 0.45, p[2] - Z0 - 23.95) < 0.36 ? 0.98 : 0.5 + 0.2 * n[2] }) });
  const at = (x, z) => snap(m, U(x, -14, z), 0.1);
  for (const o of [1, -1]) line(S, `smile ${o}`, 'smile', [[0, 20.9], [0.9, 20.3], [2.0, 20.3], [3.1, 21.0]].map(([x, z]) => at(o * x, z)), 0.26, 'ink', 0.2); line(S, 'lip', 'smile', [[0, 22.2], [0, 21.5], [0, 20.9]].map(([x, z]) => at(x, z)), 0.2, 'ink', 0.25);
  for (const o of [1, -1]) { const c = at(o * 1.75, 20.35); S.sweep(`fang ${o}`, { pts: [add(c, [0, 0.35, 0.3]), add(c, [o * 0.05, -0.05, -0.9]), add(c, [o * 0.02, 0.25, -2.1])], seg: 5, sides: 7, up: [0, -1, 0], ao: 0.1, whole: true, width: (t) => 0.62 * (1 - t ** 1.7) + 0.03, paint: ({ top }) => ({ m: 'white', s: 0.86 + 0.12 * top }), skin: on }); }
  if (!look) disk(S, 'mouth', m, { at: U(0, -11.4, 19.7), r: [2.0, 1.75], n: 18, rows: 3, lift: 0.12, skin: () => [['mouth', 1]], bands: [[0.55, 'tongue', 0.6], [0.8, 'mouth', 0.3], [1, 'mouth', 0.05]] });
  for (const s of ['L', 'R']) { const o = s === 'L' ? 1 : -1; ballEye(S, s, { at: E[s], r: ER, gaze: [o * 0.10, -1, -0.02], iris: 52, pupil: 25, cup: 84, lid: -52, slant: 14, look, skinM: 'fur', skinS: 0.52 }); foxEar(S, `ear ${s}`, { root: J.ear[s], D: unit([o * 0.52, 0.10, 0.85]), F: [o * 0.30, -0.95, 0], o, w: 5.4, h: 15.4, lining: 'rose', m: 'fur', joint: `ear${s}`, tris: 900, back: 0.62 }); }
  // two small feet, three toes each, that hang there
  for (const o of [1, -1]) {
    const c = U(o * 3.9, -3.6, 5.6); const g = field(add(c, [-3.4, -4.2, -2.8]), add(c, [3.4, 4, 3.6]), 0.2); g.add(cone(U(o * 3.2, -1.6, 7.6), c, 1.7, 1.5)); for (const i of [-1, 0, 1]) g.add(cone(c, add(c, [i * 1.25 + o * 0.2, -2.1, -0.9]), 1.1, 0.72), 0.5); const sk = () => [[`foot${o > 0 ? 'L' : 'R'}`, 1]];
    S.surface(`foot ${o}`, g, { tris: 420, crease: 0.7, ao: 0.4, whole: true, skin: sk, paint: (p, n, { cav }) => ({ m: 'fur', s: 0.44 + 0.16 * n[2] - 0.4 * cav }) });
    for (const i of [-1, 0, 1]) { const t = add(c, [i * 1.3 + o * 0.2, -2.6, -1.0]); S.sweep(`claw ${o}${i}`, { pts: [t, add(t, [0, -0.7, -0.2]), add(t, [0, -1.2, -0.8])], seg: 3, sides: 5, up: Z, caps: false, ao: 0.1, width: (k) => 0.42 * (1 - k ** 1.6) + 0.02, paint: ({ t: k }) => ({ m: 'bib', s: 0.4 + 0.4 * k }), skin: sk }); }
  }
}

function wings(S) {
  // the arms: up behind the shoulders to the hub
  for (const o of [1, -1]) {
    const pts = [U(o * 4.6, 1.8, 16.0), U(o * 8.2, 5.4, 20.4), U(o * 9.6, 9.6, 25.6), U(o * 6.2, 15.4, 31.0), add(HUB, [o * 1.4, -1.0, -1.0])];
    S.sweep(`arm ${o}`, { pts, seg: 20, sides: 9, up: [o, 0, 0.3], ao: 0.45, whole: true, width: (t) => 2.5 - 1.5 * ss(0, 0.45, t) + 0.55 * Math.exp(-(((t - 0.5) / 0.07) ** 2)) - 0.1 * t, paint: ({ top, t }) => ({ m: 'fur', s: 0.46 + 0.14 * top - 0.05 * t }), skin: (p, { t }) => { const k = ss(0.62, 1, t); return [['chest', 1 - k], ['hub', k]]; } });
    const c = pts[2]; S.sweep(`thumb ${o}`, { pts: [c, add(c, [o * 1.2, -0.6, 1.6]), add(c, [o * 1.2, -1.8, 2.8])], seg: 5, sides: 6, up: [o, 0, 0], ao: 0.2, width: (k) => 0.62 * (1 - k ** 1.5) + 0.04, paint: ({ t }) => ({ m: 'bib', s: 0.35 + 0.45 * t }), skin: () => [['chest', 1]] });
  }
  // the skin, a sheet above and one below; every panel its own shade, a darker hem
  const TH = 12; const seg = N * 8; const f = (u, ph) => { const th = mix(1.2, rim(ph), u); return [th, ph]; };
  const panel = (ph) => Math.floor((((ph / (Math.PI * 2)) * N) % N + N) % N);
  const sheet = (name, off, m, side) => grid(S, name, (u, ph) => { const [th, q] = f(u, ph); return ray(th, q, R - sag(th, q) + off); }, { u: [0, 1, TH], v: [0, Math.PI * 2, seg], out: (u, ph, p) => mul(sub(p, C), side), ao: side > 0 ? 0.3 : 0.45, ghost: true, skin: (p, { u, v }) => { const [th] = f(u, v); return skinW(th, v); }, paint: ({ u, v, n }) => {
    const b = bow(v); const crease = ss(0.22, 0, b) * ss(0.06, 0.3, u); return side > 0 ? { m, s: 0.62 + 0.14 * n[2] + (panel(v + 1e-3) % 2 ? 0.045 : -0.02) - 0.14 * crease - 0.16 * ss(0.95, 1, u) + 0.05 * b * u } : { m, s: 0.52 - 0.16 * crease + 0.12 * b * u - 0.12 * ss(0.95, 1, u) + 0.1 * n[2] };
  } });
  sheet('canopy', 0.22, 'canopy', 1); sheet('lining', -0.22, 'under', -1);
  const hem = (v) => ray(rim(v), v, R - sag(rim(v), v)); S.sweep('hem', { pts: Array.from({ length: seg + 3 }, (_, i) => hem(((i - 1) / seg) * Math.PI * 2)), seg: seg + 2, sides: 5, up: A, caps: false, ao: 0.1, occludes: false, whole: true, width: () => 0.34, paint: () => ({ m: 'canopy', s: 0.4 }), skin: (p, { t }) => { const v = ((t * (seg + 2) - 1) / seg) * Math.PI * 2; return skinW(rim(v), v); } });
  // the fingers under it, with a knuckle in the middle and a claw at the tip; rain on some of them
  for (let i = 0; i < N; i++) {
    const ph = PHI(i); const L = 67.5; const pts = Array.from({ length: 9 }, (_, k) => ray(2 + (L - 2) * (k / 8), ph, R - 1.35));
    S.sweep(`finger ${i}`, { pts, seg: 16, sides: 7, up: (t) => sub(ray(2 + (L - 2) * t, ph, R), C), ao: 0.3, whole: true, width: (t) => 0.92 - 0.4 * t + 0.42 * Math.exp(-(((t - 0.505) / 0.045) ** 2)), paint: ({ top, t }) => ({ m: 'fur', s: 0.42 - 0.14 * top + 0.05 * t }), skin: (p, { t }) => fingerW(i, 2 + (L - 2) * t) });
    const c = ray(L, ph, R - 1.2); const d = unit(sub(ray(L + 1, ph, R - 0.9), ray(L - 1, ph, R - 0.8))); const tip = () => [[`tip${i}`, 1]];
    S.sweep(`claw tip ${i}`, { pts: [sub(c, mul(d, 0.7)), add(c, mul(d, 0.8)), add(c, add(mul(d, 2.0), mul(sub(C, c), 0.02)))], seg: 5, sides: 7, up: A, ao: 0.1, whole: true, width: (t) => 0.8 * (1 - t ** 1.8) + 0.04, paint: ({ t }) => ({ m: 'bib', s: 0.4 + 0.4 * t }), skin: tip });
    if ([1, 4, 6].includes(i)) { const q = add(c, [0, 0, -2.5]); S.sweep(`drop ${i}`, { pts: [add(q, [0, 0, 1.2]), q, add(q, [0, 0, -1.3])], seg: 7, sides: 8, up: [0, -1, 0], ao: 0, occludes: false, whole: true, width: (t) => 0.86 * Math.sin(Math.PI * Math.min(1, 0.06 + 0.9 * t ** 1.5)) ** 0.8 + 0.02, paint: ({ side, top }) => ({ m: 'drop', s: 0.55 + 0.3 * top - 0.25 * side }), skin: tip }); }
  }
  // the knot under it where both arms and all fingers meet: bare when the canopy blows inside out
  lathe(S, 'knot', { at: add(HUB, mul(A, 0.4)), A: mul(A, -1), sides: 12, seg: 9, skin: () => [['hub', 1]], ao: 0.35, paint: ({ n }) => ({ m: 'fur', s: 0.44 + 0.18 * n[2] }), prof: [[1.2, -0.4], [1.9, 0.6], [2.1, 1.7], [1.6, 2.9], [0.8, 3.6], [0, 3.8]] });
  // the wooden cap on top
  lathe(S, 'ferrule', { at: add(C, mul(A, R)), A, sides: 12, seg: 12, skin: () => [['hub', 1]], ao: 0.4, paint: ({ n, h }) => ({ m: h < 1.1 ? 'brass' : 'wood', s: 0.5 + 0.24 * n[2] + 0.05 * Math.sin(h * 5) }), prof: [[0, -0.6], [2.3, -0.4], [2.2, 0.4], [1.5, 1.1], [1.05, 1.6], [0.85, 3.4], [0.6, 5.0], [0.45, 5.8], [0, 6.1]] });
}

/** The tail: polished wood, bent into a crook, a brass collar at the top. */
function handle(S) {
  const pts = [U(0.1, 1.3, 5.4), U(0.1, 1.5, 1.6), U(0.0, 1.5, -2.6), U(-0.2, 0.6, -5.8), U(-0.5, -1.6, -7.7), U(-0.9, -4.4, -7.6), U(-1.3, -6.6, -5.8), U(-1.6, -7.5, -3.0)];
  S.sweep('tail', { pts, seg: 34, sides: 11, up: [1, 0, 0], ao: 0.4, whole: true, width: (t) => (1.62 + 0.10 * Math.sin(t * 26) + 0.24 * ss(0.9, 0.97, t)) * Math.sqrt(1 - ss(0.93, 1.02, t) ** 2 * 0.86), paint: ({ t, a, p }) => ({ m: 'wood', s: 0.55 + 0.07 * Math.sin(a * 4 + 2.2 * Math.sin(t * 9)) + 0.16 * ss(-0.2, 0.9, Math.cos(a - 2.4)) - 0.10 * ss(0.955, 0.99, t) - 0.05 * ss(0.5, 1, Math.sin(p[2] * 2.1)) }), skin: () => [['tail', 1]] });
  lathe(S, 'collar', { at: lerp3(pts[0], pts[1], 0.42), A: unit(sub(pts[0], pts[1])), sides: 14, seg: 8, skin: () => [['tail', 0.5], ['body', 0.5]], ao: 0.3, paint: ({ n }) => ({ m: 'brass', s: 0.52 + 0.28 * n[2] - 0.1 * n[1] }), prof: [[1.6, -1.5], [2.15, -1.2], [2.25, -0.4], [2.15, 0.4], [1.7, 0.8]] });
}

export default { build, J };
