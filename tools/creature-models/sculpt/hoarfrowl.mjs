// Hoarfrowl (Ice / Flying, Snowlet grown): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a tall snow owl standing upright on feathered white legs with navy talons; a round white head, two brows of long feathers that rise from the
// bill into horned tufts, white over ice blue; stern half-shut golden eyes under dark lids, a broken ring of ice round each; a small blue V on the
// forehead, a hooked navy bill; a deep, full breast in two layers of ragged feathers, a scalloped ruff over ice blue and a second one that hangs lowest in the
// middle, then a plain belly that narrows to the hips and two feathered thighs apart from each other; a plain back; folded wings like a
// mantle, white with three blue lozenges, ending in long pointed quills of ice; a short fan of a tail; a curl of frost off the bill.
// The art looks to its right: the model looks ahead. The coat, the gold of the eyes and the bill are Snowlet's.
import { DEG, add, clamp, cone, ell, field, lerp3, mix, mul, rbox, rng, sculpture, spline, ss, unit } from '../src/sculpt.mjs';
import { SIDES, decal, sideOf, skinBy, snap, strand } from './lib/kit.mjs';
import { glassEye } from './lib/kit2.mjs';
import { eyeOn, skinOf } from './lib/skin.mjs';
import { hair, inkLine, ragged } from './shiveruff.mjs';
import { lockDown } from './snowlet.mjs';

const RAMPS = {
  snow: [[0, '#5c94bc'], [0.25, '#9cc8de'], [0.5, '#d2e8f2'], [0.75, '#f6fbfc'], [1, '#ffffff']],
  dip: [[0, '#1f5c90'], [0.3, '#4a9ccc'], [0.55, '#74c0e6'], [0.8, '#a4dcf6'], [1, '#d6f2fe']],
  gold: [[0, '#7c3a02'], [0.3, '#c86c06'], [0.55, '#f08c0c'], [0.75, '#ffaa1c'], [1, '#ffcc4c']],
  beak: [[0, '#101a38'], [0.4, '#2c3c68'], [0.75, '#48588c'], [1, '#8a9cc8']],
  ink: [[0, '#080e20'], [0.6, '#18243e'], [1, '#44587c']],
  white: [[0, '#c8dcec'], [1, '#ffffff']],
  mouth: [[0, '#5a1c34'], [0.5, '#b44c60'], [1, '#f0909a']],
  frost: [[0, '#6cb0dc'], [0.5, '#a8daf4'], [1, '#eafaff']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const HEAD = skinOf([[ell([8.3, 7.4, 7.0], [0, -0.6, 27.6]), 0], [ell([7.5, 7.2, 4.0], [0, 0, 23.6]), 2.4], [cone([0, -5.4, 27.6], [0, -7.4, 26.4], 2.4, 1.3), 1.6]]);
export const EYES = Object.fromEntries(SIDES.map((s) => { const o = sideOf(s); return [s, eyeOn(HEAD.front(o * 3.5, 28.0, 0.1), o, 8, 0.35)]; }));
export const J = {
  body: [0, 0.6, 9.0], chest: [0, 0.4, 16.0], head: [0, 0, 21.4], hip: lr([3.7, 0.4, 8.8]), knee: lr([4.3, -0.9, 5.8]), ankle: lr([4.4, 0.2, 2.8]),
  wing: lr([7.8, 0.4, 21.8]), wing2: lr([10.0, 0.6, 13.0]), ear: lr([6.4, -3.6, 32.8]), ear2: lr([8.4, -2.2, 34.8]), jaw: [0, -7.0, 26.2], tail: [0, 5.6, 10.6], breath: [-1.2, -9.0, 25.2], eye: { L: EYES.L.at, R: EYES.R.at },
};

const on = (j) => () => [[j, 1]];
const bodyW = skinBy([['body', ell([5.0, 4.8, 3.6], [0, 1.0, 11.0])], ['chest', ell([7.2, 6.0, 5.0], [0, -0.2, 18.8])], ...SIDES.flatMap((s) => [[`leg${s}`, cone(add(J.hip[s], [0, 0, -1.6]), J.knee[s], 2.6, 2.4)], [`shin${s}`, cone(J.knee[s], add(J.ankle[s], [0, 0, 1.2]), 2.3, 2.0)], [`foot${s}`, ell([2.2, 3.4, 1.6], add(J.ankle[s], [0, -1.0, -1.6]))]])], 2.0);

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(829);
  body(S, R); const h = head(S, R); face(S, h); brows(S); wings(S, R); tail(S); frost(S);
  return S.finish({ aoGain: 0.45, lift: 0.12, cull: 0.003 });
}

const ang = (p) => Math.atan2(p[0], -p[1]) / DEG;
/** The lower edge of a layer of feathers: the lowest of its locks at each azimuth. `locks`: [where (degrees), how low its tip hangs, half its width]; past the last one it climbs out of sight under the wings. */
const locksEdge = (locks, h = 3.0) => (a) => { let m = 26; for (const [c, z, w] of locks) m = Math.min(m, z + h * (Math.abs(a - c) / w) ** 1.35); return m; };
const ruff = locksEdge([[-101, 20.0, 13], [-80, 18.2, 14], [-57, 18.6, 15], [-36, 16.6, 13], [-15, 17.2, 12], [3, 15.4, 13], [22, 17.0, 11], [40, 16.4, 13], [61, 18.4, 14], [82, 17.6, 14], [102, 20.0, 13]]);
const under = locksEdge([[-98, 17.5, 14], [-70, 15.3, 13], [-49, 15.5, 11], [-27, 13.5, 13], [-7, 13.1, 11], [10, 11.6, 12], [30, 13.9, 11], [50, 13.5, 13], [71, 15.7, 12], [96, 16.3, 14]], 2.3);
const second = locksEdge([[-92, 15.7, 15], [-66, 12.9, 14], [-43, 12.3, 13], [-22, 10.3, 13], [-3, 8.7, 12], [15, 9.7, 11], [35, 11.7, 13], [58, 11.9, 13], [84, 14.7, 15]], 3.4);

function body(S, R) {
  const j = (a) => (R() * 2 - 1) * a; const f = field([-10, -10, -0.4], [10, 11, 25.4], 0.23);
  // the first mass takes a blend too: it also says how far its distance reaches, and without it a crease rings the waist
  f.add(ell([8.5, 7.2, 6.4], [0, -0.3, 18.2]), 6); f.add(ell([5.5, 5.3, 4.6], [0, 1.1, 11.0]), 4.4); f.add(cone([0, 0.2, 18], [0, 0, 24.4], 6.4, 5.6), 2.4);
  for (const s of SIDES) {
    const o = sideOf(s); f.add(ell([2.7, 3.2, 3.6], [o * 4.1, 0.2, 7.0]), 1.0); f.add(cone(J.knee[s], J.ankle[s], 2.4, 1.8), 0.8);
    // the thigh's feathers, long and uneven, hang over the foot
    for (const [deg, z, L] of [[0, 5.8, 4.0], [48, 6.4, 4.8], [96, 6.0, 4.2], [140, 6.8, 5.0], [185, 6.0, 4.4], [232, 6.6, 4.6], [282, 6.2, 4.0], [322, 5.4, 3.4]]) { const a = o * deg * DEG; const c = [J.knee[s][0] + Math.sin(a) * 1.9, 0.1 - Math.cos(a) * 2.2, z]; const d = [Math.sin(a), -Math.cos(a), 0]; f.add(hair([c, add(c, [d[0] * 0.55, d[1] * 0.55, -0.5 * L]), add(c, [d[0] * 0.7, d[1] * 0.7, -L])], 1.35, d, 1.7, 0.85), 0.45); } const [ax, ay] = J.ankle[s]; const t = o * 12 * DEG; const q = (x, y, z) => [ax + x * Math.cos(t) - y * Math.sin(t), ay + x * Math.sin(t) + y * Math.cos(t), z];
    f.add(ell([2.4, 2.6, 1.6], q(0, -0.7, 1.5)), 0.8); for (const [x, y] of [[-2.0, -3.0], [0, -3.8], [2.0, -3.0]]) f.add(cone(q(x * 0.4, -1, 1.4), q(x, y, 1.05), 1.05, 0.95), 0.25); f.add(cone(q(0, 0.6, 1.3), q(0, 2.6, 1.0), 0.95, 0.85), 0.3); f.add(cone(J.ankle[s], q(0, -0.4, 1.4), 1.8, 1.7), 0.6);
    for (const [i, [x, y]] of [[-2.0, -3.0], [0, -3.8], [2.0, -3.0], [0, 2.6]].entries()) { const d = unit([x, y, 0]); const a = add([x, y, 1.15], mul(d, 0.45)); const w = (p) => q(...p); S.sweep(`talon ${s}${i}`, { pts: [a, add(a, [d[0] * 1.1, d[1] * 1.1, 0.1]), add(a, [d[0] * 1.95, d[1] * 1.95, -0.98])].map(w), seg: 4, sides: 7, up: [0, 0, 1], caps: false, ao: 0.1, whole: true, width: (u) => 0.72 * (1 - u ** 1.7) + 0.02, paint: ({ top, t: u }) => ({ m: 'beak', s: 0.42 + 0.3 * top + 0.1 * u }), skin: on(`foot${s}`) }); }
  }
  f.sub(rbox([30, 40, 3], [0, 0, -3], 0.05), 0.2);
  S.surface('body', f, { tris: 3600, crease: 1.0, ao: 0.4, error: 0.03, colour: 0.9, whole: true, skin: bodyW, paint: (p, n, { cav }) => ({ m: 'snow', s: 0.93 - 0.55 * cav + 0.05 * n[2] - 0.22 * ss(0, -0.9, n[2]) - 0.42 * ss(2.2, 0, second(ang(p)) - p[2]) * ss(-0.4, 0.3, second(ang(p)) - p[2]) }) });
  // the breast in layers, each a skin of its own with an edge of uneven locks cut into it; they end under the wings
  const tier = (name, th, m, edge, s0, tris, lo) => {
    const g = field([-9.4, -9.4, lo], [9.4, 9.4, 24.6], 0.23); let i = 0; for (let z = 0; z < g.n[2]; z++) for (let y = 0; y < g.n[1]; y++) for (let x = 0; x < g.n[0]; x++, i++) g.v[i] = f.at(g.lo[0] + x * g.h, g.lo[1] + y * g.h, g.lo[2] + z * g.h) - th;
    const e = (x, y) => edge(ang([x, y])); g.and({ d: (x, y, z) => Math.max((e(x, y) - z) * 0.55, z - 23.8) }, 0.08);
    S.surface(name, g, { tris, crease: 0.9, ao: 0.3, error: 0.02, colour: 1.0, whole: true, keep: (p) => f.at(...p) > 0.06, skin: bodyW, paint: (p, n, { cav }) => ({ m, s: s0 - 0.5 * cav + 0.06 * n[2] - (m === 'dip' ? 0.22 * ss(3, 0, p[2] - e(p[0], p[1])) : 0) }) });
  };
  tier('second', 0.8, 'snow', second, 0.95, 2300, 7); tier('ruff blue', 1.05, 'dip', under, 0.74, 1300, 11); tier('ruff', 1.5, 'snow', ruff, 0.96, 1900, 13);
  // the back: plain, only the tips of soft feathers lying down it
  for (const [i, [x, z, L]] of [[0.8, 19.6, 4.4], [-2.6, 19.0, 4.0], [4.2, 18.4, 4.2], [-5.4, 17.6, 3.8], [2.4, 16.4, 4.4], [-1.2, 15.8, 4.2], [-4.0, 14.6, 4.0], [5.4, 14.8, 3.8], [0.6, 13.0, 3.8], [3.4, 12.6, 3.6], [-2.4, 12.2, 3.6]].entries()) { const p = snap(f, [x, 6.4, z], 0.03); const n = f.grad(...p, 1.4); lockDown(S, `back down ${i}`, { r: p, n, flow: [n[0] * 0.2 + j(0.1), n[1] * 0.2, -1], L, W: 0.95, stand: 0.1, s: 0.93, tone: j(0.04), skin: bodyW }); }
  return f;
}

function head(S, R) {
  const f = field([-10, -10.6, 18.6], [10, 9, 36.4], 0.19); const j = (a) => (R() * 2 - 1) * a;
  f.add(ell([8.3, 7.4, 7.0], [0, -0.6, 27.6])); f.add(ell([7.5, 7.2, 4.0], [0, 0, 23.6]), 2.4); f.add(cone([0, -5.4, 27.6], [0, -7.4, 26.4], 2.4, 1.3), 1.6);
  // the discs of the face, shallow bowls with a soft rim, and the brow over them
  for (const s of SIDES) { const E = EYES[s]; f.add(ell([2.05, 0.6, 1.75], E.at, E.axes), 0.6); }
  // cheeks and the lower edge of the head in short points
  for (const [a, z, L, w] of [[34, 22.8, 4.2, 1.5], [62, 23.2, 4.6, 1.6], [90, 23.4, 4.6, 1.6], [120, 23.2, 4.4, 1.6], [150, 22.8, 4.4, 1.6], [178, 22.6, 4.4, 1.6], [96, 26.4, 4.0, 1.4], [10, 22.0, 4.4, 1.5], [22, 22.6, 3.4, 1.3], [48, 22.8, 4.6, 1.5]]) for (const o of [1, -1]) { const q = a * DEG; const out = 1 + 0.24 * ss(80, 30, a); const r = [o * Math.sin(q) * 7.0 * out, -0.2 - Math.cos(q) * 6.7 * out, z + 0.6 * ss(80, 30, a)]; const d = unit([o * Math.sin(q) * 0.55, -Math.cos(q) * 0.55, -1]); f.add(hair([r, add(r, mul(d, L * 0.5)), add(r, add(mul(d, L), [o * Math.sin(q) * 0.3, 0, 0]))], w, [o * Math.sin(q), -Math.cos(q), 0.1], 1.9, 0.85), 0.55); }
  S.surface('head', f, { tris: 4200, crease: 0.9, ao: 0.32, error: 0.025, colour: 1.1, whole: true, skin: on('head'), paint: (p, n, { cav }) => ({ m: 'snow', s: 0.95 - 0.5 * cav + 0.05 * n[2] - 0.26 * ss(0.05, -0.8, n[2]) }) });
  // flat strokes of down over the crown and the nape
  for (let i = 0; i < 44; i++) { const a = mix(0.35, 1.65, ((i * 0.618) % 1)) * Math.PI; const e = mix(1.25, -0.25, (i + 0.5) / 44); const c = Math.cos(e); const p = snap(f, [Math.sin(a) * c * 8, -0.6 - Math.cos(a) * c * 7.2, 27.6 + Math.sin(e) * 6.8], 0.02); if (p[1] < -4) continue; const n = f.grad(...p, 1); lockDown(S, `down ${i}`, { r: p, n, flow: [n[0] * 0.4 + j(0.3), 0.7 * ss(0.6, 1.2, e), -1], L: 3.4 * (1 + j(0.25)), W: 0.62, stand: 0.12, s: 0.93, tone: j(0.03), skin: on('head') }); }
  return f;
}

/** The face: rings of ice, golden eyes under dark lids, the V, the hooked bill. */
function face(S, f) {
  const look = process.argv[1]?.endsWith('look.mjs'); const hd = on('head');
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s); const at = (x, z) => add(add(E.at, mul(E.axes[0], x)), mul(E.axes[2], z)); const ray = (x, z, k = 0.04) => { let q = add(at(x, z), mul(E.axes[1], -3)); for (let i = 0; i < 90 && f.at(...q) > 0.01; i++) q = add(q, mul(E.axes[1], clamp(f.at(...q) * 0.8, 0.01, 0.3))); return add(q, mul(E.axes[1], -k)); };
    const arc = (nm, r, a0, a1, w, tone, m = 'dip') => { const n = Math.max(4, Math.round((a1 - a0) / 24)); decal(S, `${nm} ${s}`, f, { pts: Array.from({ length: n + 1 }, (_, i) => { const a = mix(a0, a1, i / n) * DEG; return ray(o * Math.sin(a) * r[0], Math.cos(a) * r[1]); }), w: (t) => w * (0.35 + 0.65 * Math.sin(Math.PI * clamp(t, 0.02, 0.98)) ** 0.5), seg: n * 2, across: 1, m, s: tone, lift: 0.05, ao: 0.1, skin: hd }); };
    // a pale disc with broken rings of ice in it, open towards the bill
    arc('ring a', [2.95, 2.6], -70, 70, 0.42, 0.62); arc('ring b', [2.95, 2.6], 82, 176, 0.42, 0.56); arc('ring c', [2.95, 2.6], 188, 250, 0.36, 0.56); arc('ring d', [3.75, 3.35], 6, 62, 0.28, 0.74); arc('ring e', [3.75, 3.35], 74, 122, 0.3, 0.68); arc('ring f', [3.75, 3.35], 134, 172, 0.28, 0.74);
    glassEye(S, `eye ${s}`, E, o, { r: [2.15, 1.85], depth: 0.95, k: 0.9, joint: `eye${s}`, lid: (x) => 0.85 + 0.16 * x, layers: [
      { at: [0, 0], r: [2.05, 1.8], m: 'gold', s: (x, z) => 0.95 - 0.4 * ss(-0.4, 0.9, z), glow: 0.14, rings: 4 }, { at: [-0.25 * o, 0.1], r: [0.78, 0.92], m: 'ink', s: 0.05 }, { at: [-0.75, 0.35], r: [0.4, 0.36], m: 'white', s: 1, glow: 0.35 },
    ] });
    inkLine(S, `lash ${s}`, `eye${s}`, [[-2.2, 0.3], [-1.2, 0.72], [0, 0.95], [1.2, 1.15], [2.55, 1.2]].map(([x, z]) => add(at(x * o, z), mul(E.axes[1], -1.05 * Math.sqrt(Math.max(0.06, 1 - (x / 2.7) ** 2 - (z / 2.4) ** 2))))), 0.34);
    if (look) continue;
    inkLine(S, `shut ${s}`, `shut${s}`, [[-1.8, -0.1], [-0.9, -0.5], [0, -0.6], [0.9, -0.5], [1.9, -0.15]].map(([x, z]) => ray(x * o, z, 0.08)), 0.27); inkLine(S, `happy ${s}`, `happy${s}`, [[-1.7, -0.6], [-0.9, 0.35], [0, 0.7], [0.9, 0.4], [1.8, -0.5]].map(([x, z]) => ray(x * o, z, 0.08)), 0.3);
  }
  const front = (x, z) => HEAD.front(x, z, 0.02, -12).p;
  for (const o of [1, -1]) decal(S, `mark ${o}`, f, { pts: [front(0, 31.4), front(o * 1.1, 32.3), front(o * 2.7, 33.3)], w: (t) => 0.75 * (1 - 0.86 * t), seg: 6, across: 2, m: 'dip', s: 0.64, lift: 0.07, ao: 0.1, skin: hd });
  const B = front(0, 26.6); const b = field(add(B, [-2, -3.4, -4]), add(B, [2, 2.4, 2.6]), 0.11);
  b.add(cone(add(B, [0, 0.5, 0.9]), add(B, [0, -1.0, 0.1]), 1.0, 1.0)); b.add(cone(add(B, [0, -1.0, 0.1]), add(B, [0, -1.6, -1.3]), 1.0, 0.55), 0.35); b.add(cone(add(B, [0, -1.6, -1.3]), add(B, [0, -1.25, -2.6]), 0.55, 0.08), 0.3);
  S.surface('bill', b, { tris: 460, crease: 0.5, ao: 0.15, whole: true, skin: hd, paint: (p, n) => ({ m: 'beak', s: 0.44 + 0.3 * n[2] - 0.16 * n[0] * (n[0] > 0 ? 1 : 0.4) + 0.12 * ss(0.4, 0.1, Math.abs(p[0])) }) });
  const l = field(add(B, [-1.6, -2.4, -3]), add(B, [1.6, 2.2, 1]), 0.11); l.add(cone(add(B, [0, 0.4, -0.9]), add(B, [0, -0.7, -1.35]), 0.85, 0.42)); l.sub(ell([0.55, 1.0, 0.35], add(B, [0, -0.2, -0.4])), 0.1);
  S.surface('bill low', l, { tris: 160, crease: 0.4, ao: 0.1, whole: true, skin: on('jaw'), paint: (p, n) => (n[2] > 0.4 ? { m: 'mouth', s: 0.6 } : { m: 'beak', s: 0.3 }) });
}

/** The brows: long feathers rising from the bill over each eye into a horned tuft, white above and ice blue below. */
function brows(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const X = ([x, y, z]) => [o * x, y, z]; const skin = (p) => { const q = Math.abs(p[0]) * 0.6 + (p[2] - 30) * 0.8; const a = ss(4.6, 6.8, q); const b = ss(7.6, 10.4, q); return [['head', 1 - a], [`ear${s}`, a * (1 - b)], [`ear2${s}`, a * b]]; };
    const grow = (nm, list, m, s0, tris) => { const f = field(o > 0 ? [-0.6, -10.6, 27.6] : [-13, -10.6, 27.6], o > 0 ? [13, 5, 41.6] : [0.6, 5, 41.6], 0.17); for (const [pts, w] of list) f.add(hair(pts.map(X), w, unit([o * 0.3, -0.9, 0.35]), 2.4, 0.8), 0.25); S.surface(`${nm} ${s}`, f, { tris, crease: 0.7, ao: 0.25, error: 0.025, whole: true, skin, paint: (p, n, { cav }) => ({ m, s: s0 - 0.6 * cav + 0.08 * n[2] - 0.12 * ss(0, 1, n[1]) }) }); };
    grow('brow', [[[[1.3, -7.6, 29.9], [3.4, -6.4, 31.2], [5.8, -4.2, 32.8], [7.2, -2.8, 34.0]], 1.15], [[[4.9, -4.9, 31.9], [6.7, -3.4, 33.3], [8.4, -2.1, 35.2], [10.2, -1.2, 37.4]], 1.6], [[[5.8, -4.0, 31.6], [7.8, -2.6, 32.7], [9.6, -1.5, 34.1], [11.4, -0.6, 35.6]], 1.35]], 'snow', 0.98, 720);
    grow('brow blue', [[[[2.6, -7.0, 29.9], [5.4, -4.9, 31.0], [8.2, -2.6, 32.0], [10.7, -0.7, 33.6]], 1.4], [[[4.8, -5.4, 30.2], [6.8, -3.6, 30.7], [8.8, -1.9, 31.3], [10.2, -0.4, 32.2]], 1.2]], 'dip', 0.6, 480);
  }
}

/** One quill: a flat blade with a ridge, `root` to `tip`, bowed by `bow`, facing `face`. */
export function quill(S, name, { root, tip, W, bow = [0, 0, 0], face, skin, m = 'dip', col, seg = 7, T = 0.26, sharp = 1.6, tone = 0, ao = 0.4 }) {
  const at = (t, k) => add(lerp3(root, tip, t), mul(bow, k));
  S.sweep(name, { pts: [root, at(0.25, 0.75), at(0.5, 1), at(0.76, 0.7), tip], seg, sides: 6, up: face, round: 0.25, caps: false, ease: (u) => 1 - (1 - u) ** 1.2, ao, whole: true, width: (t) => W * (0.4 + 0.6 * ss(0, 0.4, t)) * ((1 - t ** (sharp * 1.6)) ** 0.7 + 0.01), thick: (t) => T * (1.4 - 0.9 * t) * (1 - t ** 6 + 0.05), paint: ({ t, side: x, top }) => ({ m, s: col(t, x) + tone - 0.2 * Math.abs(x) ** 3 + 0.1 * ss(0.3, 0, Math.abs(x)) - (top < 0 ? 0.05 : 0) }), skin });
}

/** The folded wings: a mantle of white over each flank, a torn edge, and the long quills of ice under it. */
function wings(S, R) {
  const j = (a) => (R() * 2 - 1) * a;
  for (const s of SIDES) {
    const o = sideOf(s); const X = ([x, y, z]) => [o * x, y, z]; const skin = (p) => { const a = ss(23.4, 21.0, p[2]) * ss(5.8, 7.8, Math.abs(p[0]) + 0.25 * Math.max(0, 21 - p[2])); const b = ss(14.6, 10.6, p[2]); return [['chest', 1 - a], [`wing${s}`, a * (1 - b)], [`wing2${s}`, a * b]]; };
    // the wing's own frame: `out` its broad face, turned well to the front; `wide` from its leading edge back; the mantle is thin, its lower edge in points
    const out = unit([o * 0.8, -0.6, 0.12]); const wide = unit([o * 0.6, 0.8, 0]); const down = unit([o * 0.1, 0, -1]); const C = [o * 8.9, 0.4, 22.2]; const at = (w, d, h) => add(add(add(C, mul(wide, w)), mul(down, d)), mul(out, h));
    const f = field(o > 0 ? [2.6, -9, 5] : [-17, -9, 5], o > 0 ? [17, 9.6, 25.6] : [-2.6, 9.6, 25.6], 0.21); const B = [out, wide, mul(down, -1)];
    f.add(ell([1.8, 4.6, 5.0], at(0, 3.6, 0.1), B)); f.add(ell([1.45, 5.5, 5.4], at(0.4, 7.6, 0.6), B), 2.0);
    for (const [w, d, L, r] of [[-3.6, 9.4, 4.6, 1.5], [-1.7, 10.2, 5.4, 1.7], [0.4, 10.6, 5.6, 1.8], [2.5, 10.2, 5.4, 1.7], [4.2, 9.2, 4.8, 1.5]]) f.add(hair([at(w, d, 1.0), at(w * 1.08, d + L * 0.5, 1.2), at(w * 1.2, d + L, 1.0)], r, out, 1.8, 0.8), 0.45);
    S.surface(`mantle ${s}`, f, { tris: 1500, crease: 0.9, ao: 0.35, error: 0.025, whole: true, skin, paint: (p, n, { cav }) => ({ m: 'snow', s: 0.95 - 0.55 * cav + 0.05 * n[2] - 0.2 * ss(0.3, 0.95, n[1]) - 0.1 * ss(11, 8, p[2]) }) });
    for (const [i, [w, d]] of [[-2.7, 7.0], [0.1, 7.6], [2.9, 7.0]].entries()) { const c = snap(f, at(w, d, 3), 0); decal(S, `lozenge ${s}${i}`, f, { pts: [add(c, mul(down, -1.6)), c, add(c, mul(down, 1.6))], w: (t) => 1.0 * (1 - Math.abs(2 * t - 1)) + 0.03, seg: 6, across: 2, line: true, m: 'dip', s: 0.56, lift: 0.07, ao: 0.1, skin }); }
    // the quills: a short row over a long one, fanned from front to back, their roots under the mantle
    const N = 6; for (let i = 0; i < N; i++) { const v = i / (N - 1); const q = mix(-3.6, 4.8, v); quill(S, `quill ${s}${i}`, { root: at(q, 9.4, 0.2), tip: at(mix(-6.0, 8.6, v), [17.4, 19.0, 19.6, 19.2, 17.8, 15.2][i], 0.5 + j(0.15)), W: 1.75, bow: mul(out, 0.6), face: unit(add(out, mul(wide, 0.12 * (i % 2 ? 1 : -1)))), col: (t) => mix(0.82, 0.4, ss(0.3, 1, t)), tone: i % 2 ? -0.06 : 0.04, skin }); }
    for (let i = 0; i < 5; i++) { const v = i / 4; const q = mix(-3.0, 3.6, v); quill(S, `quill top ${s}${i}`, { root: at(q, 9.6, 0.6), tip: at(mix(-4.6, 5.6, v), [14.2, 15.6, 16.0, 15.4, 14.0][i], 1.0), W: 1.4, bow: mul(out, 0.5), face: out, col: (t) => mix(0.98, 0.64, ss(0.25, 1, t)), tone: j(0.05), skin }); }
  }
}

/** The tail: a short fan, white over blue. */
function tail(S) {
  for (const [row, n, half, L, m, W, y] of [['low', 5, 34, 8.4, 'dip', 1.7, 0.3], ['top', 4, 24, 6.4, 'snow', 1.6, 0.9]]) for (let i = 0; i < n; i++) { const a = mix(-half, half, i / (n - 1)) * DEG; const r = [Math.sin(a) * 2.4, 5.0, 11.0 + (row === 'top' ? 0.6 : 0)]; const d = unit([Math.sin(a) * 0.95, 0.85, -0.46]); quill(S, `tail ${row}${i}`, { root: r, tip: add(r, mul(d, L)), W, bow: [0, 0.25, 0.5], face: unit([0, 0.62, 0.72 + y * 0.1]), m, col: (t) => (m === 'dip' ? mix(0.8, 0.5, t) : 0.95 - 0.1 * t), skin: () => [['tail', 1]] }); }
}

/** The curl of frost off the bill, on its own joint: a ribbon that thickens and hooks over, two flecks above it. */
function frost(S) {
  const a = J.breath; const P = (x, y, z) => add(a, [x, y, z]); const skin = on('breath');
  const main = [P(0, 0, 0), P(-2.6, -1.6, -1.2), P(-5.8, -1.8, -1.2), P(-8.6, -1.4, 0.4), P(-9.6, -1.0, 2.8), P(-8.6, -0.8, 4.6), P(-7.4, -0.8, 4.0)];
  for (const [i, [dx, dz, cut, W]] of [[0, 0, 1, 1.25], [0.3, 1.1, 0.8, 0.8], [-0.4, -1.0, 0.72, 0.75], [1.3, 1.2, 0.6, 0.55]].entries()) strand(S, `frost ${i}`, { pts: Array.from({ length: 7 }, (_, k) => { const u = k / 6; const q = spline(main, u * cut); const w = Math.sin(Math.PI * Math.min(1, u * 1.1)) ** 0.8; return add(q, [dx * w, 0.25 * i, dz * w + 0.35 * Math.sin(u * 7 + i * 2)]); }), out: [0.1, -1, 0.25], W, seg: 14, m: 'frost', base: 0.62, tipS: 0.98, tone: -0.08 * i, head: 0.08, full: 0.5, flank: 0.24, ao: 0, thick: 0.5, glow: () => 0.06, skin, ghost: true });
  for (const [i, pts] of [[P(-10.2, -0.9, 6.2), P(-9.2, -0.9, 7.3), P(-7.8, -0.8, 7.0)], [P(-12.0, -1.0, 4.6), P(-12.3, -1.0, 5.3), P(-11.9, -1.0, 6.0)]].entries()) strand(S, `fleck ${i}`, { pts, out: [0, -1, 0], W: i ? 0.4 : 0.55, seg: 6, m: 'frost', base: 0.8, tipS: 0.95, head: 0.1, full: 0.5, ao: 0, thick: 0.5, skin, ghost: true });
}
