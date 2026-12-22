// Lawlander: the badger who took the star. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a stout badger sheriff: an olive hat with a gold antlered skull on its band; a pale, broad face with a brown patch round each amber eye, a
// grey-brown neck, a half smile round a stalk of grass, jagged cheek fur; a red bandana worked with gold, knotted behind the left ear; a rust-brown poncho
// with a patterned hem and a long cape under it, its corner blowing out to its left; a blue shirt with rolls in the sleeves under a dark vest, a sheriff's star,
// two bandoliers with brass cartridges, one more across the back; leather bracers, big cream paws with dark fingers and long pale claws; a belt with a square
// buckle, two holstered revolvers, a coil of rope on the left hip; brown trousers, boots with silver spurs, a stub of a tail.
// Its Tenjin form (sculpt/lawlander_tenjin.mjs) has the same build; the head is the one Badlander grew up with, kinder.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { decal, drape, gem, lockOf, mesh, mouthOf, panel, pastBend, scaleW, settleOn, throat } from './lib/kit.mjs';

const RAMPS = {
  shirt: [[0, '#0f1722'], [0.28, '#24384c'], [0.52, '#3b5a74'], [0.76, '#5f8199'], [1, '#93b0be']],
  cape: [[0, '#26110b'], [0.28, '#542c1c'], [0.52, '#84492a'], [0.75, '#b06a3c'], [1, '#d8965c']],
  lining: [[0, '#1c0d0a'], [0.4, '#402218'], [0.75, '#66392a'], [1, '#8a5238']],
  thread: [[0, '#6e4218'], [0.5, '#c8924e'], [1, '#f0cc8a']],
  vest: [[0, '#1b120f'], [0.3, '#3c2c22'], [0.56, '#5f4a38'], [0.8, '#846a50'], [1, '#aa8d6c']],
  fur: [[0, '#41301f'], [0.25, '#876b4a'], [0.5, '#bd9f74'], [0.72, '#e2c79a'], [0.88, '#f6e3bc'], [1, '#fff4da']],
  mask: [[0, '#1f1410'], [0.3, '#4a3226'], [0.6, '#7a5842'], [1, '#ab8768']],
  neck: [[0, '#241c18'], [0.3, '#564840'], [0.6, '#877468'], [1, '#b8a493']],
  leather: [[0, '#1e100c'], [0.3, '#4e2b1a'], [0.55, '#814e2c'], [0.8, '#b17643'], [1, '#dca46a']],
  trouser: [[0, '#1c100b'], [0.3, '#472a1a'], [0.55, '#71462c'], [0.8, '#9a6942'], [1, '#c2905e']],
  boot: [[0, '#130c0a'], [0.35, '#38251c'], [0.65, '#5f412f'], [1, '#9c7150']],
  hat: [[0, '#15100c'], [0.25, '#35291d'], [0.55, '#5c4a34'], [0.82, '#836c4c'], [1, '#aa9068']],
  band: [[0, '#1a1512'], [0.5, '#40352c'], [1, '#6e6050']],
  gold: [[0, '#5a3710'], [0.3, '#a06c1e'], [0.58, '#dca636'], [0.8, '#fbd45e'], [1, '#fff4ae']],
  star: [[0, '#6a4a22'], [0.4, '#c49a56'], [0.7, '#f0d090'], [1, '#fff6dc']],
  silver: [[0, '#2c3038'], [0.4, '#6f7782'], [0.75, '#b4bcc6'], [1, '#f4f8fc']],
  red: [[0, '#350a0c'], [0.28, '#7a1a18'], [0.55, '#b93a22'], [0.8, '#dc5c30'], [1, '#f28a4c']],
  rope: [[0, '#2c2012'], [0.4, '#6a5230'], [0.75, '#a4875a'], [1, '#d4bc8c']],
  wheat: [[0, '#403a18'], [0.5, '#8a8240'], [1, '#cfc67a']],
  bone: [[0, '#6d5747'], [0.5, '#c2a68c'], [1, '#fff0dc']],
  nose: [[0, '#1c1210'], [0.5, '#544038'], [1, '#ac9486']],
  ink: [[0, '#0d0809'], [1, '#2c1d1a']],
  mouth: [[0, '#2a0a10'], [1, '#8e3438']],
  tongue: [[0, '#6b2430'], [1, '#cf6c62']],
  eye: [[0, '#7c3206'], [0.45, '#d87c14'], [0.8, '#ffb23a'], [1, '#ffdc88']],
};
const SIDES = ['L', 'R'];
const side = (s) => (s === 'L' ? 1 : -1);
const pair = (p, q = p) => ({ L: p, R: [-q[0], q[1], q[2]] });
const only = (j) => () => [[j, 1]];
export const J = {
  body: [0, 0.8, 13.4], chest: [0, 0.6, 18.6], head: [0, -1.4, 27.2],
  hip: pair([3.8, 0.8, 11.4]), knee: pair([6.6, -1.9, 7.4], [6.6, -2.5, 7.4]), ankle: pair([7.6, 0.8, 3.0], [7.6, -0.4, 3.0]),
  shoulder: pair([7.2, 0.4, 24.4]), elbow: pair([11.4, 0.4, 19.6], [11.9, 0.0, 19.3]), wrist: pair([10.9, -4.0, 15.8], [13.4, -3.4, 14.9]),
  cape: [[0, 4.6, 24.8], [1.2, 6.8, 19.0], [2.6, 8.2, 13.6]], capeL: [8.6, 5.0, 18.6], lasso: [9.4, 0.6, 12.4], knot: [5.0, 2.6, 29.6],
};
export const HEAD = { at: [0, -5.8, 30.0], pitch: 1, k: 1.3 };
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
const headPlace = placeAt(HEAD.at, HB, HEAD.k); const headPlaceR = placeAt(HEAD.at, [mul(HB[0], -1), HB[1], HB[2]], HEAD.k);
const H = (p) => headPlace.p(p);
const EYE = [1.9, -2.7, 0.24];
const eyeB = (() => { const x = unit([0.8, 0.58, 0.14]); const y = across([0.55, -0.83, 0.1], x); return [x, y, cross(x, y)]; })();
/** The eyes' own frames: z across the lids, so a flat scale shuts them. */
export const EYE_AXES = Object.fromEntries(SIDES.map((s) => { const [, y, z] = eyeB.map((v) => headPlace.n([side(s) * v[0], v[1], v[2]])); return [s, [cross(y, z), y, z]]; }));
J.jaw = H([0, 0.2, -2.2]); J.eye = pair(H(EYE)); J.ear = pair(H([3.5, 1.4, 1.5]));
// the hat's own frame: pushed back, so the brim does not hide the eyes from a camera that looks down
const hatPlace = (() => { const t = -14 * DEG; const X = HB[0]; const y = add(mul(HB[1], Math.cos(t)), mul(HB[2], Math.sin(t))); return placeAt(H([0, 1.0, 2.3]), [X, y, cross(X, y)], 1.2); })();
J.hat = hatPlace.p([0, 0, 0]);
const mouthZ = (x, y) => -2.05 + 0.05 * x * x - 0.08 * (y + 4);   // the corners tucked up
const THROAT = throat([2.7, 4.4, 2.8], H([0, -2.8, -2.25]));
J.wheat = H([-1.3, -5.2, -2.05]);
const handAxes = Object.fromEntries(SIDES.map((s) => { const y = unit(add(unit(sub(J.wrist[s], J.elbow[s])), [0, 0.1, -0.5])); const z = across([side(s), -0.4, 0.25], y); let x = cross(y, z); if (x[1] > 0) x = mul(x, -1); return [s, [x, y, z]]; }));
const handPlace = Object.fromEntries(SIDES.map((s) => [s, placeAt(J.wrist[s], handAxes[s], 1.05)]));
export const HAND_AXES = Object.fromEntries(SIDES.map((s) => [s, [cross(handAxes[s][1], handAxes[s][2]), handAxes[s][1], handAxes[s][2]]]));
J.fing = Object.fromEntries(SIDES.map((s) => [s, handPlace[s].p([0, 2.6, 0.1])]));

// ---- skin weights ----------------------------------------------------------------------------------------------------

const torsoW = (p) => { const c = ss(14.4, 19.4, p[2]); return [['body', 1 - c], ['chest', c]]; };
const armCone = Object.fromEntries(SIDES.map((s) => [s, cone(J.shoulder[s], J.elbow[s], 2.7, 2.5)]));
const trunk = ell([6.4, 5.0, 7.2], [0, 0.4, 19.5]);
function armW(s, p) { const d = sub(J.wrist[s], J.elbow[s]); const f = pastBend(p, J.elbow[s], sub(J.elbow[s], J.shoulder[s]), d, 1.5); const h = ss(-0.9, 0.7, dot(sub(p, J.wrist[s]), unit(d))); return [[`arm${s}`, 1 - f], [`fore${s}`, f * (1 - h)], [`hand${s}`, f * h]]; }
function bodyW(p) { const s = p[0] > 0 ? 'L' : 'R'; const a = ss(-1.0, 1.6, trunk.d(...p) - armCone[s].d(...p)) * Math.max(ss(5.6, 8.4, Math.abs(p[0])), ss(22.6, 20.6, p[2]) * ss(5.8, 7.2, Math.abs(p[0]))); return [...scaleW(torsoW(p), 1 - a), ...scaleW(armW(s, p), a)]; }
function legW(p) {
  const s = p[0] >= 0 ? 'L' : 'R'; const o = s === 'L' ? 'R' : 'L'; const th = sub(J.knee[s], J.hip[s]); const t = dot(sub(p, J.hip[s]), th) / dot(th, th);
  const leg = ss(-0.15, 0.4, t) * ss(14.0, 11.4, p[2]); const shin = pastBend(p, J.knee[s], th, sub(J.ankle[s], J.knee[s]), 1.4); const mid = 0.5 * ss(1.4, 0, Math.abs(p[0]));
  return [['body', 1 - leg], [`leg${s}`, leg * (1 - shin) * (1 - mid)], [`leg${o}`, leg * (1 - shin) * mid], [`shin${s}`, leg * shin]];
}

const cloth = (m, base = 0.7) => (p, n, { cav, ridge }) => ({ m, s: base - 0.95 * cav + 0.55 * (ridge - 0.3) + 0.14 * n[2] - 0.1 * ss(0.2, -0.9, n[2]) });

/** A shag of coarse, soft hair: strands off one root that melt into their neighbours, leaving along `dir` and falling to `end`. */
function shag(S, name, { at, dir, end = dir, out, L, W, m = 'fur', tone = 0, seg = 4, base = 0.4, tipS = 0.72, skin }, R, n = 3) {
  const d = unit(dir); const e = unit(end); const p1 = add(at, mul(d, L * 0.45));
  lockOf(S, name, { pts: [sub(at, mul(unit(out), 0.35)), p1, add(p1, mul(e, L * 0.55))], out: unit(out), W, seg, m, base, tipS, tone, flank: 0.13, full: 0.35, spread: 0.95, skin, ao: 0.5 }, R, n);
}

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(41); const jit = (a) => (R() * 2 - 1) * a;
  const b = body(S); vest(S, b); legs(S); boots(S); bracers(S, b); paws(S, R, jit); belt(S); guns(S); lasso(S); capelet(S, b); cape(S); straps(S, b); star(S, b);
  head(S, R); hat(S); bandana(S); wheat(S); tailStub(S, R);
  return S.finish({ aoGain: 0.8, lift: 0.12, cull: 0.004 });
}

function body(S) {
  // the shirt: a barrel of a chest over a belly, sleeves that bag over the bracers
  const f = field([-17, -7.5, 11], [17, 8, 29], 0.25);
  f.add(ell([6.4, 4.8, 5.0], [0, 0.4, 21.6])); f.add(ell([5.9, 5.0, 4.0], [0, 0.0, 16.4]), 2.0); f.add(cone([0, 0.4, 24.0], [0, -2.2, 29.0], 4.3, 3.9), 1.6); f.add(both(cone([1.6, 0.8, 26.2], [6.4, 0.6, 25.2], 2.3, 2.2)), 1.4);
  for (const s of SIDES) {
    const a = J.shoulder[s]; const e = J.elbow[s]; const w = J.wrist[s]; const k = side(s);
    f.add(ell([3.1, 3.1, 3.2], add(a, [k * 0.3, 0, 0])), 0.5); f.add(cone(a, e, 2.75, 2.75), 0.8); f.add(ell([2.95, 2.95, 2.3], add(e, [0, 0, 0.2])), 0.8); f.add(cone(e, w, 2.35, 1.75), 0.5);
    f.warp([Math.min(a[0], e[0]) - 4, -5, 16], [Math.max(a[0], e[0]) + 4, 5, 26], (x, y, z) => { const q = sub([x, y, z], e); const u = dot(q, unit(sub(a, e))); const g = Math.atan2(y, (x - e[0]) * k); if (Math.abs(x) < 6.6) return 0; return 0.3 * Math.sin(u * 2.6 + 0.9 * Math.sin(g * 2 + k) + g * 0.6) * ss(5.2, 1.5, Math.abs(u)); });
  }
  f.warp([-6.6, -7, 12], [6.6, -1, 20], (x, y, z) => 0.2 * Math.sin(Math.atan2(z - 12.5, x + (x > 0 ? 3 : -3)) * 9) * ss(18.5, 14.5, z) - 0.22 * ss(0.22, 0.05, Math.abs(x - 0.25)));
  f.sub(THROAT.prim, 0.3);
  S.surface('shirt', f, { tris: 2900, crease: 0.95, ao: 0.4, skin: bodyW, paint: (p, n, q) => { if (THROAT.in(p) < 1.1) return { m: 'leather', s: 0.08 }; const s = p[0] > 0 ? 'L' : 'R'; const d = unit(sub(J.wrist[s], J.elbow[s])); const h = dot(sub(p, J.wrist[s]), d); if (h > -1.2 && Math.abs(p[0]) > 7.5 && p[2] < 19) return { m: 'neck', s: 0.6 }; return cloth('shirt', 0.6)(p, n, q); } });
  for (const [i, z] of [19.0, 17.4, 15.8].entries()) gem(S, `button ${i}`, { at: [-0.35, -5.05 + (z > 18 ? 0.35 : 0), z], out: [0, -1, 0], w: 0.3, h: 0.3, t: 0.16, m: 'silver', glow: 0, skin: torsoW });
  return f;
}

/** The vest: dark hide over the shirt, open in a V at the bottom, where the shirt and its buttons show. */
function vest(S, b) {
  drape(S, 'vest', b, { lo: [-7.4, -6.6, 13], hi: [7.4, 7.2, 25.4], th: 0.42, h: 0.22, tris: 900, skin: torsoW, paint: cloth('vest', 0.66), cut: (x, y, z) => Math.max(13.6 - z, z - 25, Math.abs(x) - 6.5, y < 0 ? 0.35 + 0.42 * Math.max(0, 19.2 - z) - Math.abs(x) : -9), folds: (x, y, z) => 0.1 * Math.sin(z * 1.7 + x) });
}

function legs(S) {
  const f = field([-11.5, -6.5, 4], [11.5, 7, 15], 0.24);
  f.add(ell([5.7, 4.7, 3.0], [0, 0.4, 12.0]));
  for (const s of SIDES) {
    const h = J.hip[s]; const k = J.knee[s]; const a = J.ankle[s]; const m = side(s); f.add(cone(h, k, 3.4, 3.0), 1.0); f.add(cone(k, add(a, [0, 0, 2.6]), 2.95, 2.6), 0.8);
    f.warp([Math.min(0.4 * m, 11 * m), -6.5, 4], [Math.max(0.4 * m, 11 * m), 7, 14], (x, y, z) => { const g = Math.atan2(y - k[1], (x - k[0]) * m); return 0.26 * Math.sin(z * 2.3 + 0.8 * Math.sin(g * 2) + g * 0.5) * ss(9.6, 6.4, z) + 0.18 * Math.sin(Math.atan2(z - 13.5, x * m) * 10) * ss(9, 12.5, z) * ss(0, -3, y); });
  }
  S.surface('trousers', f, { tris: 1700, crease: 1.0, ao: 0.45, skin: legW, paint: cloth('trouser', 0.7) });
  return f;
}

function boots(S) {
  const f = field([-3.8, -7.2, -0.4], [3.8, 4.4, 8], 0.19);
  f.add(cone([0, 0.2, 6.6], [0, 0.4, 3.0], 2.5, 2.05)); f.add(ell([2.0, 2.1, 1.7], [0, 0.6, 2.2]), 0.6); f.add(ell([2.05, 3.0, 1.45], [0, -2.2, 1.75]), 0.9); f.add(ell([1.65, 1.6, 1.15], [0, -4.5, 1.45]), 0.9);
  f.sub({ d: (x, y, z) => z - 0.62, lo: [-3.8, -1.4, -0.4], hi: [3.8, 0.3, 0.8] }, 0.1); f.sub(rbox([6, 9, 3], [0, 0, -3], 0.05), 0.1);
  f.sub({ d: (x, y, z) => 6.6 + 0.5 * Math.abs(x) - 0.75 * ss(0.6, 0, Math.abs(x)) * (y < 0 ? 1 : 0.4) - z, lo: [-3.8, -4, 5.4], hi: [3.8, 4.4, 8] }, 0.05);
  f.warp([-3.8, -4, 2.2], [3.8, 4, 6], (x, y, z) => 0.14 * Math.sin(z * 3.2 + 1.2 * Math.sin(x)) * ss(2.2, 3, z));
  for (const s of SIDES) {
    const a = J.ankle[s]; const t = side(s) * 20 * DEG; const pl = placeAt([a[0], a[1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]); const skin = (p) => { const q = ss(4.0, 2.6, p[2]); return [[`shin${s}`, 1 - q], [`foot${s}`, q]]; }; const ft = only(`foot${s}`);
    S.surface(`boot ${s}`, f, { tris: 700, place: pl, crease: 0.7, ao: 0.5, skin, paint: (p, n, { cav, ridge }) => ({ m: 'boot', s: (p[2] < 0.75 ? 0.25 : 0.66) - 0.8 * cav + 0.4 * (ridge - 0.3) + 0.2 * n[2] }) });
    S.sweep(`boot strap ${s}`, { pts: Array.from({ length: 17 }, (_, i) => { const g = (i / 16) * Math.PI * 2; return pl.p([Math.sin(g) * 2.24, 0.35 + Math.cos(g) * 2.5, 2.55 - 0.25 * Math.cos(g)]); }), seg: 16, sides: 4, up: pl.n([0, 0, 1]), caps: false, ao: 0.3, width: () => 0.16, thick: 0.36, paint: () => ({ m: 'silver', s: 0.62 }), skin: ft });
    S.sweep(`spur ${s}`, { pts: [[0, 2.6, 2.4], [0, 3.6, 2.6], [0, 4.4, 2.7]].map((p) => pl.p(p)), seg: 2, sides: 5, up: pl.n([0, 0, 1]), caps: false, ao: 0.2, width: () => 0.24, paint: ({ top }) => ({ m: 'silver', s: 0.7 + 0.2 * top }), skin: ft });
    starPlate(S, `rowel ${s}`, pl.p([0, 4.9, 2.75]), pl.n([1, 0, 0]), pl.n([0, 0, 1]), 1.0, 0.5, 8, 'silver', 0, ft, 0.12);
  }
}

/** A star of `n` points in the plane across `out`, both faces, ridged from its centre. */
function starPlate(S, name, at, out, up, r, r2, n, m, glow, skin, t = 0.25) {
  const Z = unit(out); const Y = across(up, Z); const X = cross(Y, Z); const v = []; const T = [];
  for (const f of [1, -1]) { const base = v.length; v.push({ p: add(at, mul(Z, t * f)), n: mul(Z, f), m, s: 1, glow, ao: 0, skin: skin(at) }); for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2; const q = i % 2 ? r2 : r; const d = add(mul(X, Math.sin(a) * q), mul(Y, Math.cos(a) * q)); v.push({ p: add(at, d), n: unit(add(mul(Z, f), mul(unit(d), 0.5))), m, s: i % 2 ? 0.55 : 0.8, glow: glow * 0.8, ao: 0, skin: skin(at) }); } for (let i = 0; i < n * 2; i++) { const a = base + 1 + i; const b = base + 1 + ((i + 1) % (n * 2)); T.push(...(dot(cross(sub(v[a].p, v[base].p), sub(v[b].p, v[base].p)), mul(Z, f)) > 0 ? [base, a, b] : [base, b, a])); } }
  mesh(S, name, v, T, { ghost: true });
}

function bracers(S, b) {
  for (const s of SIDES) {
    const e = J.elbow[s]; const w = J.wrist[s]; const d = unit(sub(w, e)); const k = side(s); const skin = (p) => armW(s, p).map(([j, x]) => [j === `arm${s}` ? `fore${s}` : j, x]); const L = dot(sub(w, e), d);
    const u = (x, y, z) => dot(sub([x, y, z], e), d);
    drape(S, `bracer ${s}`, b, { lo: add(lerp3(e, w, 0.55), [-4.2, -4.2, -4.2]), hi: add(lerp3(e, w, 0.55), [4.2, 4.2, 4.2]), th: 0.5, h: 0.2, tris: 520, skin, cut: (x, y, z) => { const t = u(x, y, z); return Math.max(1.1 - t, t - (L - 0.2), Math.abs(x) < 6.6 ? 1 : -1); }, folds: (x, y, z) => { const t = u(x, y, z); return 0.16 * ss(0.45, 0, Math.abs(t - 1.45)) + 0.16 * ss(0.45, 0, Math.abs(t - (L - 0.6))); }, paint: (p, n, q) => cloth('leather', 0.68)(p, n, q) });
    const o1 = across([k, -0.5, 0.2], d);
    // two short belts with buckles hold it shut
    for (const t of [1.5, L - 0.65]) S.sweep(`bracer belt ${s}${t.toFixed(1)}`, { pts: [-0.3, 0, 0.3].map((q) => add(e, mul(d, t + q))), seg: 2, sides: 14, up: o1, caps: false, ao: 0.3, width: () => (t < 2 ? 3.0 : 2.45), paint: ({ t: q }) => ({ m: 'leather', s: 0.3 + 0.1 * q }), skin });
  }
}

function paws(S, R, jit) {
  const palm = field([-3.6, -2.4, -3], [3.6, 4.6, 2.8], 0.16); palm.add(cone([0, -1.6, 0], [0, 0.6, 0], 1.6, 1.7)); palm.add(rbox([1.95, 1.6, 1.15], [0, 1.4, 0], 0.9), 0.5); for (let i = 0; i < 4; i++) palm.add(ell([0.66, 0.8, 0.66], [1.5 - i, 2.8 - Math.abs(i - 1.4) * 0.16, 0.5]), 0.25);
  const fing = field([-4, 1.4, -3.4], [4, 6.4, 2.2], 0.15); const tips = [];
  for (let i = 0; i < 4; i++) { const x = 1.5 - i; const y = 2.7 - Math.abs(i - 1.4) * 0.16; const a = [x, y, 0.3]; const m = [x * 1.12, y + 1.25, 0.3]; const z = [x * 1.16, y + 2.0, -0.45]; fing.add(cone(a, m, 0.72, 0.66), 0.05); fing.add(cone(m, z, 0.66, 0.55), 0.05); tips.push([z, [x * 1.2, y + 3.4, -1.2], [x * 1.18, y + 4.5, -2.8]]); }
  fing.add(cone([1.9, 1.3, -0.8], [2.5, 2.6, -1.4], 0.8, 0.62), 0.05); tips.push([[2.5, 2.6, -1.4], [2.7, 3.8, -2.2], [2.2, 4.6, -3.4]]);
  for (const s of SIDES) {
    const pl = handPlace[s]; const ax = handAxes[s]; const hand = only(`hand${s}`);
    S.surface(`palm ${s}`, palm, { tris: 360, place: pl, crease: 0.7, ao: 0.45, skin: hand, paint: (p, n, { cav, ridge }) => ({ m: p[1] > 1.9 ? 'mask' : 'fur', s: 0.66 - 0.8 * cav + 0.3 * ridge + 0.1 * n[2] }) });
    S.surface(`fingers ${s}`, fing, { tris: 520, place: pl, crease: 0.55, ao: 0.4, skin: (p) => { const w = ss(-0.5, 0.7, dot(sub(p, J.fing[s]), ax[1])); return [[`hand${s}`, 1 - w], [`fing${s}`, w]]; }, paint: (p, n, { cav, ridge }) => ({ m: 'mask', s: 0.62 - 0.8 * cav + 0.3 * ridge }) });
    tips.forEach((q, i) => S.sweep(`claw ${s}${i}`, { pts: q.map((p) => pl.p(p)), seg: 5, sides: 6, up: pl.n([0, 0.4, 1]), caps: false, ao: 0.2, width: (u) => 0.5 * (1 - u ** 1.9) + 0.02, paint: ({ t, top }) => ({ m: 'bone', s: 0.42 + 0.3 * t + 0.35 * Math.max(0, top) }), skin: only(`fing${s}`) }));
    // tufts over the back of the paw, out from under the bracer
    for (let i = 0; i < 6; i++) { const a = mix(-1.5, 1.5, i / 5); const o = [Math.sin(a), 0, Math.cos(a)]; const r = pl.p([o[0] * 1.6, -0.7 + 0.3 * (i % 2), o[2] * 1.45]); lockOf(S, `paw fur ${s}${i}`, { pts: [r, add(r, pl.n([o[0] * 0.35, 1.3, o[2] * 0.35])), add(r, pl.n([o[0] * 0.3, 2.7 + jit(0.2), o[2] * 0.25]))], out: pl.n(o), W: 0.62, seg: 4, base: 0.55, tipS: 0.86, flank: 0.16, full: 0.3, skin: hand }, R, 2); }
  }
}

function belt(S) {
  const W = 6.15; const D = 5.2;
  S.sweep('belt', { pts: [[0, 0.3, 13.0], [0, 0.3, 13.8], [0, 0.3, 14.6]], seg: 5, sides: 30, up: [0, -1, 0], caps: false, ao: 0.35, width: (t) => W + 0.18 * Math.sin(Math.PI * t), thick: (t) => D + 0.18 * Math.sin(Math.PI * t), paint: ({ t, a }) => ({ m: 'leather', s: t < 0.15 || t > 0.85 ? 0.28 : 0.5 + 0.06 * Math.sin(a * 6) }), skin: only('body') });
  const f = field([-2.2, -6.6, 12], [2.2, -4.2, 15.6], 0.12); f.add(rbox([1.35, 0.32, 1.15], [0, -5.4, 13.8], 0.2)); f.sub(rbox([0.82, 1, 0.66], [0, -5.6, 13.8], 0.12), 0.05); f.add(rbox([0.85, 0.16, 0.16], [0.3, -5.6, 13.8], 0.08));
  S.surface('buckle', f, { tris: 220, crease: 0.4, ao: 0.2, skin: only('body'), paint: (p, n, { ridge }) => ({ m: 'star', s: 0.56 + 0.3 * ridge + 0.15 * n[2] }) });
  for (let i = 0; i < 5; i++) for (const k of [1, -1]) { const a = k * (0.42 + i * 0.2); gem(S, `stud ${k}${i}`, { at: [Math.sin(a) * (W + 0.14), 0.3 - Math.cos(a) * (D + 0.14), 13.8], out: [Math.sin(a), -Math.cos(a), 0], w: 0.18, h: 0.18, t: 0.12, m: 'star', glow: 0, sides: 5, skin: only('body') }); }
  // two flaps of hide hang under it
  for (const [i, k, x, L] of [[0, 1, 3.4, 4.0], [1, -1, 3.8, 3.4]]) panel(S, `shirt tail ${i}`, { pts: [[k * x, -4.1, 13.2], [k * (x + 0.3), -4.7, 13.2 - L * 0.55], [k * (x + 0.5), -4.6, 13.2 - L]], out: [k * 0.45, -1, 0.1], W: 1.9, m: 'vest', edge: { m: 'leather', s: 0.7 }, folds: 1, point: 0.82, seg: 6, skin: (p) => { const w = 0.6 * ss(13, 10, p[2]); return [['body', 1 - w], [`leg${k > 0 ? 'L' : 'R'}`, w]]; } });
}

function guns(S) {
  for (const s of SIDES) {
    const k = side(s); const at = [k * 7.3, -0.9, 12.6]; const z = unit([k * 0.12, -0.16, 1]); const x = across([k * 0.25, -1, 0], z); const pl = placeAt(at, [cross(z, x), x, z]); const skin = (p) => { const w = 0.65 * ss(13.4, 10, p[2]); return [['body', 1 - w], [`leg${s}`, w]]; };
    // its own frame: x out from the hip, y forwards along the barrel's top, z up the holster
    const o = dot(pl.n([1, 0, 0]), [k, 0, 0]) > 0 ? 1 : -1;
    const f = field([-2, -2.4, -5.8], [2, 2.6, 1.6], 0.17); f.add(rbox([0.72, 1.25, 2.6], [0, 0, -2.4], 0.5)); f.add(rbox([0.9, 1.5, 0.4], [0, 0, -0.6], 0.25), 0.1); f.add(rbox([0.86, 1.36, 0.22], [0, 0, -3.0], 0.15), 0.08); f.and({ d: (a, b, c) => Math.max(Math.abs(b) - 1.0 - 0.13 * (c + 5), -5.2 - c), lo: f.lo, hi: f.hi }, 0.2);
    S.surface(`holster ${s}`, f, { tris: 320, place: pl, crease: 0.6, ao: 0.4, skin, paint: (p, n, { cav, ridge }) => ({ m: 'leather', s: 0.56 - 0.8 * cav + 0.5 * (ridge - 0.3) + (Math.abs(p[2] + 3.0) < 0.3 || p[2] > -1 ? -0.2 : 0) }) });
    const g = field([-1.4, -2.6, -1], [1.4, 4.0, 4.2], 0.13); g.add(cone([0, 0.1, -0.4], [0, 0.0, 1.0], 0.85, 0.85)); g.add(rbox([0.42, 1.15, 0.5], [0, -0.4, 1.35], 0.2), 0.1); g.sub([cone([0.9, 0.5, -0.4], [0.9, 0.5, 1.0], 0.22, 0.22), cone([-0.9, 0.5, -0.4], [-0.9, 0.5, 1.0], 0.22, 0.22)], 0.05); g.add(cone([0, -1.4, 1.6], [0, -1.7, 2.2], 0.22, 0.14), 0.05);
    S.surface(`revolver ${s}`, g, { tris: 220, place: pl, crease: 0.4, ao: 0.3, skin, paint: (p, n, { cav, ridge }) => ({ m: 'silver', s: 0.6 - 0.6 * cav + 0.35 * ridge + 0.15 * n[2] }) });
    S.sweep(`grip ${s}`, { pts: [[0, -0.6, 1.3], [0, 0.6, 2.2], [0, 2.0, 2.7], [0, 2.9, 2.2]].map((p) => pl.p(p)), seg: 6, sides: 7, up: pl.n([1, 0, 0]), ao: 0.3, width: (t) => 0.55 + 0.18 * t, thick: () => 0.42, paint: ({ t, side: q }) => ({ m: 'leather', s: 0.62 + 0.16 * q + 0.1 * Math.sin(t * 12) }), skin });
    void o;
  }
}

function lasso(S) {
  const c = J.lasso; const skin = only('lasso');
  const loop = (name, rx, rz, off, tilt, r) => { const pts = Array.from({ length: 21 }, (_, i) => { const a = (i / 20) * Math.PI * 2; return add(c, [off[0] + Math.sin(a) * rx * Math.cos(tilt), off[1] + Math.sin(a) * rx * Math.sin(tilt), off[2] + (Math.cos(a) - 1) * rz]); }); S.sweep(name, { pts, seg: 20, sides: 5, up: [0, -1, 0.2], caps: false, ao: 0.3, width: () => r, paint: ({ top, t }) => ({ m: 'rope', s: 0.5 + 0.2 * top + 0.22 * Math.sin(t * 130) }), skin }); };
  loop('lasso a', 1.9, 3.4, [0.6, 0, 0.6], 0.5, 0.24); loop('lasso b', 2.4, 3.8, [1.0, 0.5, 0.3], 0.25, 0.24); loop('lasso c', 1.6, 3.0, [0.4, -0.4, 0.4], 0.8, 0.22);
  S.sweep('lasso end', { pts: [add(c, [1.8, 0.2, -6.0]), add(c, [2.8, 0.2, -7.2]), add(c, [3.2, 0.2, -8.6]), add(c, [4.2, 0.2, -9.4])], seg: 7, sides: 5, up: [0, -1, 0], ao: 0.3, width: (t) => 0.24 + 0.16 * ss(0.8, 1, t), paint: ({ top }) => ({ m: 'rope', s: 0.5 + 0.35 * top }), skin });
}

/** Where the poncho's hem runs: a point down the middle of the back, up over the arms, two long corners in front. */
const hemZ = (x, y) => (y > 0 ? 18.4 + 0.52 * Math.abs(x) : 20.9 + 0.2 * Math.abs(Math.abs(x) - 5.4) + 0.24 * Math.max(0, Math.abs(x) - 6));
function capelet(S, b) {
  const cut = (x, y, z) => { const h = y > -1.5 && y < 1.5 ? mix(hemZ(x, -2), hemZ(x, 2), (y + 1.5) / 3) : hemZ(x, y); return Math.max((h - z) * 0.85, z - 28.4, y < 0 ? (2.6 + 0.16 * (27 - z) - Math.abs(x)) * 0.9 : -9); };
  const folds = (x, y, z) => { const g = Math.atan2(x, y); return 0.24 * Math.sin(g * 9 + z * 0.35) * ss(27, 21, z) + 0.2 * Math.sin((z - 0.1 * x * x * 0.3) * 2.2) * ss(24, 26.5, z) * (y > 0 ? 1 : 0.3); };
  const g = drape(S, 'capelet', b, { lo: [-14, -7.5, 17.4], hi: [14, 8.5, 28.8], h: 0.24, th: 0.72, tris: 2300, cut, folds, skin: bodyW, paint: (p, n, q) => { const e = p[2] - (p[1] > -1.5 && p[1] < 1.5 ? mix(hemZ(p[0], -2), hemZ(p[0], 2), (p[1] + 1.5) / 3) : hemZ(p[0], p[1])); if (e < 0.4 && p[2] < 26) return { m: 'cape', s: 0.92 - 0.5 * q.cav + 0.14 * n[2] + 0.12 * Math.sin(p[0] * 2) }; return cloth('cape', 0.68)(p, n, q); } });
  // the embroidery: a zigzag above the hem and scrolls in the point of the back
  const at = (x, y, up) => [x, y, hemZ(x, y) + up];
  const line = (name, pts, w = 0.12) => decal(S, name, g, { pts, w, seg: pts.length * 2, line: true, m: 'thread', s: 0.6, skin: bodyW, lift: 0.08 });
  line('stitch back', Array.from({ length: 23 }, (_, i) => at((i - 11) * 0.74, 6, 1.5 + (i % 2 ? 0.7 : 0)))); for (const k of [1, -1]) { line(`stitch front ${k}`, Array.from({ length: 10 }, (_, i) => at(k * (3.9 + i * 0.62), -6, 1.4 + (i % 2 ? 0.5 : 0)))); line(`scroll a ${k}`, [[k * 0.4, 6, 20.6], [k * 1.3, 6, 21.4], [k * 1.2, 6, 22.4], [k * 0.5, 6, 22.3], [k * 0.6, 6, 21.7]], 0.16); line(`scroll b ${k}`, [[k * 1.9, 6, 21.4], [k * 3.0, 6, 21.6], [k * 3.3, 6, 22.6], [k * 2.4, 6, 22.9]], 0.14); line(`scroll c ${k}`, [[k * 4.2, 5, 22.6], [k * 5.2, 5, 22.9], [k * 5.6, 5, 23.8]], 0.14); }
  line('scroll stem', [[0, 6, 20.0], [0, 6, 21.6], [0, 6, 23.4]], 0.16);
}

function cape(S) {
  // a sheet from the shoulders to the calves: u across (−1 its right, 1 its left), v down; the wind lifts its left corner
  const NU = 30; const VS = [0, 0.1, 0.21, 0.32, 0.43, 0.54, 0.64, 0.73, 0.77, 0.775, 0.8, 0.805, 0.86, 0.915, 0.92, 1]; const NV = VS.length - 1;
  const P = (u, v) => {
    const a = mix(-68, 88, (u + 1) / 2) * DEG; const flare = v ** 1.15; const wind = ss(0.05, 1, u) * v ** 1.5; const rx = mix(6.7, 8.8, flare); const ry = mix(4.6, 8.0, flare); const fold = Math.sin(u * 10.5 + 0.7 + v * 0.8) * 0.85 * ss(0.08, 0.7, v);
    const r = 1 + (fold * 0.9) / 8; const hem = 24.9 - (15.6 - 2.6 * Math.cos(u * 6.2) * 0.35) * v;
    return [Math.sin(a) * rx * r + 0.9 * v + 10.6 * wind, 0.4 + Math.cos(a) * ry * r - 0.4 * wind, hem + 7.4 * wind - 5.4 * ss(0.86, 1, u) * ss(0.6, 1, v) + 0.35 * Math.sin(u * 10.5) * v];
  };
  const skin = (u, v) => { const l = ss(0.35, 0.95, u) * ss(0.25, 0.7, v); const a = ss(0.02, 0.28, v); const b = ss(0.3, 0.6, v); const c = ss(0.62, 0.95, v); return [['chest', 1 - a], ['cape1', a * (1 - b) * (1 - l)], ['cape2', a * b * (1 - c) * (1 - l)], ['cape3', a * b * c * (1 - l)], ['capeL', a * l]].filter((x) => x[1] > 0); };
  for (const f of [1, -1]) {
    const v = []; const T = [];
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
      const u = (i / NU) * 2 - 1; const w = VS[j]; const p = P(u, w); const du = sub(P(Math.min(1, u + 0.02), w), P(Math.max(-1, u - 0.02), w)); const dv = sub(P(u, Math.min(1, w + 0.02)), P(u, Math.max(0, w - 0.02))); let n = unit(cross(dv, du)); if (dot(n, [p[0] * 0.2, 1, 0]) < 0) n = mul(n, -1);
      const crest = Math.sin(u * 10.5 + 0.7 + w * 0.8); const hem = w > 0.917 || u > 0.985; const stitch = w > 0.772 && w < 0.803;
      v.push({ p: add(p, mul(n, 0.16 * f)), n: mul(n, f), m: f > 0 ? (stitch ? 'thread' : 'cape') : 'lining', s: (f > 0 ? (hem ? 0.72 : 0.5) : 0.42) + 0.24 * crest * f * ss(0.05, 0.5, w), ao: 0.35, skin: skin(u, w) });
    }
    const k = NU + 1; for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * k + i; T.push(a, a + 1, a + k, a + 1, a + k + 1, a + k); }
    if (dot(cross(sub(v[T[1]].p, v[T[0]].p), sub(v[T[2]].p, v[T[0]].p)), v[T[0]].n) < 0) for (let i = 0; i < T.length; i += 3) [T[i + 1], T[i + 2]] = [T[i + 2], T[i + 1]];
    mesh(S, f > 0 ? 'cape' : 'cape lining', v, T);
  }
  // embroidery along the hem
  for (let i = 0; i < 9; i++) { const u0 = -0.9 + i * 0.21; const q = [[0, 0.87], [0.035, 0.83], [0.08, 0.85], [0.07, 0.885], [0.13, 0.86], [0.17, 0.875]].map(([du, w]) => { const p = P(Math.min(0.97, u0 + du), w); return add(p, mul(unit([p[0] * 0.25, 1, 0]), 0.3)); }); S.sweep(`cape stitch ${i}`, { pts: q, seg: 9, sides: 3, up: [0, 1, 0], caps: false, ao: 0, width: () => 0.13, paint: () => ({ m: 'thread', s: 0.62 }), skin: () => skin(Math.min(1, u0 + 0.08), 0.86) }); }
}

function straps(S, b) {
  const on = settleOn(b);
  const run = (name, path, lift, bullets) => {
    const pts = path.map((p, i) => { const q = on(p); return add(q.p, mul(q.n, Array.isArray(lift) ? lift[i] : lift)); }); const up = (t) => { const x = t * (path.length - 1); const i = Math.min(path.length - 2, Math.floor(x)); return unit(lerp3(on(path[i]).n, on(path[i + 1]).n, x - i)); };
    const at = (t) => { const x = t * (pts.length - 1); const i = Math.min(pts.length - 2, Math.floor(x)); return lerp3(pts[i], pts[i + 1], x - i); };
    S.sweep(name, { pts, seg: 22, sides: 6, up, round: 0.9, caps: false, ao: 0.35, width: () => 0.95, thick: 0.24, paint: ({ side: q }) => ({ m: 'leather', s: 0.5 + (Math.abs(q) > 0.8 ? -0.2 : 0.08) }), skin: bodyW });
    for (const t of bullets) { const c = at(t); const n = up(t); const d = unit(sub(at(Math.min(1, t + 0.02)), at(Math.max(0, t - 0.02)))); const x = cross(d, n); const o = add(c, mul(n, 0.34)); S.sweep(`${name} round ${t.toFixed(2)}`, { pts: [add(o, mul(x, -0.95)), o, add(o, mul(x, 0.72)), add(o, mul(x, 1.2))], seg: 4, sides: 5, up: n, ao: 0.2, width: (q) => 0.3 * (1 - 0.75 * ss(0.72, 1, q)), paint: ({ top, t: q }) => ({ m: 'gold', s: 0.5 + 0.3 * top + 0.1 * q }), skin: bodyW }); }
  };
  const seq = (a, b1, n) => Array.from({ length: n }, (_, i) => mix(a, b1, i / (n - 1)));
  run('bandolier a', [[5.0, -4, 25.4], [3.6, -5, 23.4], [1.6, -6, 21.0], [-1.0, -6, 18.8], [-3.6, -5.4, 16.8], [-5.8, -3.4, 15.0]], [1.1, 0.95, 0.85, 0.85, 0.8, 0.75], seq(0.3, 0.94, 11));
  run('bandolier b', [[-5.0, -4, 25.4], [-3.6, -5, 23.4], [-1.6, -6, 21.0], [1.0, -6, 18.8], [3.6, -5.4, 16.8], [5.8, -3.4, 15.0]], [1.1, 0.95, 1.15, 0.85, 0.8, 0.75], [0.12, 0.24, 0.64, 0.78, 0.9]);
  run('bandolier back', [[-5.2, 1.0, 27.0], [-3.6, 4.4, 24.8], [-1.2, 6, 22.6], [1.6, 6, 20.0], [4.2, 5, 17.6], [6.0, 2.6, 15.6]], [1.3, 1.35, 1.35, 1.25, 1.9, 0.6], seq(0.16, 0.74, 9));
}

function star(S, b) { const q = settleOn(b)([3.9, -6, 20.4]); starPlate(S, 'star', add(q.p, mul(q.n, 0.5)), add(q.n, [0, 0, 0.1]), [0.05, 0, 1], 1.9, 0.86, 5, 'star', 0, bodyW, 0.45); }

function head(S, R) {
  const M = both; const f = field([-5.6, -8, -5], [5.6, 6, 5], 0.14);
  f.add(ell([3.75, 3.8, 3.3], [0, 1.0, 0.2])); f.add(M(ell([1.8, 2.1, 1.75], [2.4, -0.6, -1.1])), 1.0); f.add(cone([0, -1.4, -0.7], [0, -4.8, -1.15], 2.3, 1.5), 1.2); f.add(M(ell([1.0, 1.15, 0.85], [0.75, -4.95, -1.4])), 0.5); f.add(cone([0, -1.6, 0.9], [0, -5.0, -0.25], 1.15, 0.85), 0.9);
  f.add(M(cone([0.75, -3.45, 0.85], [3.0, -1.85, 1.5], 0.4, 0.5)), 0.6); f.add(cone([0, 1.4, -1.6], [0, 3.2, -4.0], 3.2, 3.6), 1.2); f.sub(M(ell([0.98, 0.85, 0.4], [1.98, -2.9, 0.3], eyeB)), 0.14);
  f.add(M(cone([2.45, -1.5, -2.3], [2.9, 0.4, -2.3], 0.9, 1.05)), 0.4);
  const mouth = mouthOf(f, { lipZ: mouthZ, xc: 1.85, yc: -3.0, yb: -0.9, deep: 1.3 }); const whole = field(f.lo, f.hi, f.h); whole.v.set(f.v); mouth.carve();
  // a brown patch round each eye that runs back to the ear, a pale blaze between; the neck and the crown grey-brown
  const coat = (p) => { const x = Math.abs(p[0]); const jag = 0.16 * Math.sin(p[1] * 5 + p[2] * 3) + 0.1 * Math.sin(p[1] * 11 + x * 4); if (p[1] > 1.3 + 2 * jag || p[2] < -3.1 + jag) return 'neck'; const t = p[1] + 2.4; return p[2] > -0.62 + 0.36 * Math.max(0, t) - 0.25 * Math.min(0, t) + jag && x > 0.95 + 0.1 * Math.max(0, p[2]) + jag * 0.5 && p[1] > -3.6 + jag ? 'mask' : 'fur'; };
  S.surface('head', f, { place: headPlace, whole: true, skin: only('head'), tris: 2500, error: 0.028, crease: 0.7, colour: 1.3, ao: 0.4, paint: (p, n, { cav, ridge }) => {
    const d = [Math.abs(p[0]) - EYE[0], p[1] - EYE[1], p[2] - EYE[2]]; if (Math.hypot(dot(eyeB[0], d) / 1.18, dot(eyeB[1], d) / 1.2, dot(eyeB[2], d) / 0.5) < 1) return { m: 'ink', s: 0.4 };
    const inner = mouth.inside(p, n); if (inner) return inner;
    const s = 0.8 - 0.9 * cav + 0.25 * (ridge - 0.3) + 0.06 * Math.sin(p[1] * 5 + p[2] * 3); const c = coat(p); return c === 'fur' ? { m: c, s: s - 0.22 * ss(-0.1, -0.9, n[2]) } : { m: c, s: s - 0.24 + 0.12 * n[2] };
  } });
  const nf = field([-1.9, -7.8, -2.2], [1.9, -4.4, 0.8], 0.11); nf.add(ell([1.2, 0.82, 0.8], [0, -6.0, -0.45])); nf.sub(M(ell([0.26, 0.4, 0.22], [0.56, -6.76, -0.56])), 0.08); S.surface('nose', nf, { place: headPlace, skin: only('head'), tris: 200, ao: 0.2, crease: 0.4, paint: (p, n) => ({ m: 'nose', s: 0.36 + 0.6 * ss(0.4, 0.95, n[2]) }) });
  mouth.finish(S, { place: headPlace, tris: 460, fur: 'fur', tone: 0.76, tongue: 'tongue', bone: 'bone', teeth: 1.1, chin: [[cone([0, 0.0, -2.8], [0, -4.2, -2.5], 1.5, 0.95), 0.3]] });
  for (const m of [1, -1]) {
    decal(S, `lip ${m}`, whole, { pts: [[0.9 * m, -4.6, mouthZ(0.9, -4.6)], [1.7 * m, -3.6, mouthZ(1.7, -3.6)], [2.4 * m, -2.8, mouthZ(2.4, -2.8) + 0.05], [3.0 * m, -2.1, mouthZ(3.0, -2.1) + 0.2]], w: (t) => 0.11 * (1 - 0.6 * t), seg: 8, m: 'ink', s: 0.6, place: headPlace, skin: only('head'), ao: 0, lift: 0.05 });
  }
  for (const s of SIDES) {
    const m = side(s);
    const e = field([0.5, -4.1, -0.7], [3.3, -1.2, 1.3], 0.08); e.add(ell([0.95, 0.42, 0.37], EYE, eyeB));
    S.surface(`eye ${s}`, e, { place: m > 0 ? headPlace : headPlaceR, skin: only(`eye${s}`), tris: 170, ao: 0, colour: 1.6, paint: (p) => { const d = sub(p, EYE); const a = dot(eyeB[0], d) + 0.12; const b = dot(eyeB[2], d); return Math.hypot(a / 0.17, b / 0.3) < 1 ? { m: 'ink', s: 0 } : { m: 'eye', s: 1 - 0.75 * Math.hypot(a / 0.95, b / 0.42), glow: 0.4 }; } });
    const g = field([-2, -1.6, -1.6], [2, 1.6, 2], 0.13); g.add(ell([1.25, 0.6, 1.25], [0, 0, 0.4])); g.sub(ell([0.82, 0.5, 0.82], [0, -0.6, 0.45]), 0.12); const n = unit([m * 0.6, -0.8, 0.1]); const x = across([m, 0, 0.2], n); const z = cross(x, n);
    S.surface(`ear ${s}`, g, { place: placeAt(H([m * 3.75, 0.9, 1.35]), [x, mul(n, -1), z[2] > 0 ? z : mul(z, -1)], HEAD.k), skin: only(`ear${s}`), tris: 200, ao: 0.35, crease: 0.5, paint: (p, q, { cav }) => (p[1] < -0.02 ? (Math.hypot(p[0], p[2] - 0.45) < 0.8 ? { m: 'mask', s: 0.16 } : { m: 'fur', s: 0.72 - 0.4 * cav }) : { m: 'mask', s: 0.5 }) });
    // the ragged cheeks: rows of cream running out over the dark neck, and a beard of it under the jaw
    const at = (z0, y) => { let q = 6; while (whole.at(q, y, z0) > 0.02 && q > 0) q -= 0.04; return q; };
    for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) {
      const z0 = 0.35 - i * 0.6 - r * 0.25; const y = (r ? 1.1 : 0.2) - 0.24 * i; const c = [at(z0, y), y, z0]; const nn = whole.grad(...c, 0.4); const dd = unit([0.05 - 0.05 * i, 1, -0.35 - 0.15 * i]); const L = 3.0 + 0.9 * R();
      const N = headPlace.n([nn[0] * m, nn[1], nn[2]]); const D = headPlace.n([dd[0] * m, dd[1], dd[2]]); shag(S, `cheek ${s}.${r}${i}`, { at: H([c[0] * m, c[1], c[2]]), dir: add(D, mul(N, 0.42)), end: D, out: N, L, W: 0.8, m: 'fur', base: 0.72, tipS: r ? 0.72 : 0.86, tone: (R() - 0.5) * 0.06, skin: only('head') }, R, 2);
    }
  }
}

function hat(S) {
  const skin = only('hat'); const f = field([-8.6, -7.8, -2.2], [8.6, 8, 7], 0.17);
  const brimZ = (x, y) => 0.044 * x * x - 0.02 * y * y * (y < 0 ? 0.6 : 0.8) + 0.12 * Math.sin(y * 1.2 + x * 0.8);
  f.add({ lo: f.lo, hi: [8.6, 8, 4.4], d: (x, y, z) => { const a = Math.atan2(y, x); const R0 = 1 + 0.025 * Math.sin(a * 5 + 1) + 0.02 * Math.sin(a * 13); const rho = Math.hypot(x / 7.5, y / (y < 0 ? 6.4 : 6.8)) / R0; return Math.max(Math.abs(z - brimZ(x, y)) * 0.93 - 0.36, (rho - 1) * 6.2); } });
  f.add({ lo: [-5, -5.2, -0.6], hi: [5, 5.2, 6.8], d: (x, y, z) => { const k = 1 - 0.03 * z; const a = (Math.hypot(x / (3.75 * k), y / (4.05 * k)) - 1) * 3.6 + 1.1; const b = z - 5.3 + 0.05 * y + 1.1; return Math.max(Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - 1.1, -0.4 - z); } }, 0.6);
  f.sub(ell([1.0, 3.4, 1.7], [0, 0.2, 5.9]), 0.9); f.sub(both(ell([1.1, 1.8, 1.4], [3.7, -2.0, 4.2])), 1.0);
  S.surface('hat', f, { place: hatPlace, whole: true, tris: 1900, error: 0.03, crease: 0.9, ao: 0.4, skin, paint: (p, n, { cav, ridge }) => ({ m: 'hat', s: (n[2] < -0.4 && Math.hypot(p[0], p[1]) > 3.6 ? 0.24 : Math.hypot(p[0] / 7.5, p[1] / 6.5) > 0.93 ? 0.72 : 0.54) - 0.9 * cav + 0.45 * (ridge - 0.3) + 0.14 * n[2] + 0.06 * Math.sin(p[0] * 1.7 + p[1] * 1.1) }) });
  const ring = Array.from({ length: 27 }, (_, i) => { const a = ((i - 1) / 24) * Math.PI * 2; return hatPlace.p([Math.sin(a) * 3.76, -Math.cos(a) * 4.06, 1.15]); });
  S.sweep('hat band', { pts: ring, ease: (u) => (1 + u * 24) / 26, seg: 28, sides: 6, up: hatPlace.n([0, 0, 1]), caps: false, ao: 0.25, width: () => 0.24, thick: 0.78, paint: ({ top, t }) => ({ m: 'band', s: 0.5 + 0.14 * top + 0.1 * Math.sin(((t * 26 - 1) / 24) * Math.PI * 8) }), skin });
  // the badge on the band: a little gold skull with antlers
  const P = (x, y, z) => hatPlace.p([x, -4.12 + y + 0.05 * x * x, z]); const g = field([-1.6, -5.4, 0], [1.6, -3.4, 3], 0.1); g.add(ell([0.5, 0.36, 0.42], [0, -4.3, 1.75])); g.add(cone([0, -4.3, 1.6], [0, -4.32, 0.62], 0.36, 0.2), 0.15); g.sub(both(ell([0.13, 0.3, 0.12], [0.22, -4.65, 1.7])), 0.04);
  S.surface('badge', g, { place: hatPlace, tris: 150, ao: 0.1, crease: 0.3, skin, paint: (p, n, { cav }) => ({ m: 'gold', s: 0.74 - 0.7 * cav + 0.2 * n[2] }) });
  for (const m of [1, -1]) for (const [i, q] of [[[0.35, 0, 1.95], [0.95, 0, 2.05], [1.25, 0.05, 2.9]], [[0.8, 0, 2.0], [0.75, -0.02, 2.4], [0.66, -0.02, 2.75]]].entries()) S.sweep(`badge horn ${m}${i}`, { pts: q.map(([x, y, z]) => P(x * m, y - 0.1, z)), seg: 4, sides: 5, up: hatPlace.n([0, -1, 0]), caps: false, ao: 0, width: (t) => 0.17 * (1 - 0.7 * t), paint: () => ({ m: 'gold', s: 0.75 }), skin });
}

function bandana(S) {
  const skin = (p) => { const h = 0.5 * ss(25.0, 28.6, p[2]); return [['chest', 1 - h], ['head', h]]; };
  const zc = (y) => 26.5 + 0.5 * (y + 1.2); const f = field([-8.4, -9.8, 16.6], [8.4, 6.4, 33.0], 0.23);
  f.add({ lo: f.lo, hi: f.hi, d: (x, y, z) => { const r = Math.hypot(x / 1.12, y + 1.2); return Math.hypot((r - 5.0) * 0.95, (z - zc(y)) * 0.72) - 1.05; } });
  f.add({ lo: f.lo, hi: [8.4, -2, 25.8], d: (x, y, z) => { const t = clamp((25.2 - z) / 7.6); const half = mix(6.2, 0.25, t ** 0.95); const yc = -6.9 - 0.5 * Math.sin(Math.PI * 0.6 * t) + 0.06 * x * x; return Math.max(Math.abs(y - yc) - 0.62 * (1 - 0.4 * t), (Math.abs(x) - half) * 0.8, z - 25.6, 17.6 - z); } }, 0.9);
  f.warp(f.lo, f.hi, (x, y, z) => 0.32 * Math.sin((z - 0.13 * x * x + 0.3 * Math.sin(x)) * 1.9) * ss(0.5, -3, y) * ss(18, 20.4, z) + 0.22 * Math.sin((z - 0.5 * y) * 2.9) * ss(-3, 0, y));
  f.sub(THROAT.prim, 0.25);
  S.surface('bandana', f, { tris: 1300, crease: 0.9, ao: 0.35, whole: true, skin, paint: (p, n, { cav, ridge }) => (THROAT.in(p) < 1.08 ? { m: 'red', s: 0.12 } : { m: 'red', s: 0.62 - 0.9 * cav + 0.7 * (ridge - 0.3) + 0.16 * n[2] }) });
  const k = J.knot; const g = field(sub(k, [2.6, 2.6, 2.6]), add(k, [2.6, 2.6, 2.6]), 0.18); g.add(ell([1.35, 1.25, 1.3], k)); g.sub(cone(add(k, [0.4, -1.3, 1]), add(k, [0.9, -1.1, -1.2]), 0.13), 0.3);
  S.surface('knot', g, { tris: 180, ao: 0.3, skin, paint: (p, n, { cav }) => ({ m: 'red', s: 0.56 - 0.6 * cav + 0.2 * n[2] }) });
  [[[1.8, 1.0, 2.6], [3.2, 1.6, 5.4], 1.25], [[2.8, 1.0, 0.6], [5.8, 1.8, 1.6], 1.2]].forEach(([m, e, w], i) => S.sweep(`knot tail ${i}`, {
    pts: [add(k, [0.3, 0.2, 0]), add(k, mul(m, 0.62)), add(k, m), add(k, lerp3(m, e, 0.6)), add(k, e)], seg: 9, sides: 8, up: [0.1, -1, 0.3], round: 0.45, caps: false, ao: 0.25, width: (t) => w * Math.sin(Math.PI * (0.13 + 0.83 * t ** 0.9)) + 0.03, thick: (t) => 0.3 * (1 - 0.5 * t), bump: (t, a) => 0.1 * Math.sin(Math.cos(a) * 4 + t * 5),
    skin: (p, { t }) => { const q = ss(0, 0.35, t); return [['chest', 0.5 * (1 - q)], ['head', 0.5 * (1 - q)], [`knot${i}`, q]]; }, paint: ({ side: x, t, top }) => ({ m: 'red', s: 0.52 + 0.2 * Math.sin(x * 4 + t * 6 + i) - (top < -0.2 ? 0.14 : 0) }),
  }));
  // gold thread: two dashed lines that follow the hem, a row of little strokes between
  const at = (t, up) => { const x = mix(-1, 1, t); const z = 24.8 - 7.0 * (1 - Math.abs(x)) ** 1.05 + up; return [x * 5.4 * (1 - 0.1 * up), -9, z]; };
  const on = (p) => { let y = -9.6; while (f.at(p[0], y, p[2]) > 0.04 && y < -1) y += 0.06; return y < -1.1 ? [p[0], y, p[2]] : null; };
  const run = (name, up, n, len, w) => { for (let i = 0; i < n; i++) { const t0 = (i + 0.2) / n; const q = [on(at(t0, up)), on(at(t0 + len / n, up))]; if (q[0] && q[1]) decal(S, `${name} ${i}`, f, { pts: q, w, seg: 2, across: 1, line: true, m: 'thread', s: 0.7, skin, ao: 0.1, lift: 0.07 }); } };
  run('thread a', 1.0, 16, 0.62, 0.11); run('thread b', 2.6, 14, 0.62, 0.1); run('thread c', 4.4, 10, 0.5, 0.1);
}

function wheat(S) {
  const a = J.wheat; const P = [add(a, [0.5, 0.9, 0.1]), a, add(a, [-1.6, -1.6, -0.1]), add(a, [-3.4, -2.8, -0.7]), add(a, [-5.0, -3.8, -1.8])]; const skin = only('wheat');
  S.sweep('stalk', { pts: P, seg: 9, sides: 5, up: [0, 0, 1], ao: 0.1, width: () => 0.17, paint: () => ({ m: 'wheat', s: 0.72 }), skin });
  for (let i = 0; i < 7; i++) { const u = 0.64 + i * 0.055; const c = spline(P, Math.min(1, u)); const k = i % 2 ? 1 : -1; const d = unit([-1, -0.4, i === 6 ? -0.6 : -0.45 + k * 0.6]); S.sweep(`grain ${i}`, { pts: [c, add(c, mul(d, 0.7)), add(c, mul(d, 1.4))], seg: 4, sides: 5, up: [0, -1, 0], caps: false, ao: 0, width: (t) => 0.36 * Math.sin(Math.PI * (0.12 + 0.84 * t)), paint: ({ t, top }) => ({ m: 'wheat', s: 0.66 + 0.2 * t + 0.1 * top }), skin }); }
}

function tailStub(S, R) { for (let i = 0; i < 6; i++) { const a = (i / 5 - 0.5) * 2; const p = [a * 0.9, 4.8, 11.2]; lockOf(S, `tail ${i}`, { pts: [p, add(p, [a * 0.7, 1.4, -1.3]), add(p, [a * 1.1, 2.0, -3.4 + 0.4 * Math.abs(a)])], out: [a * 0.4, 1, 0.3], W: 0.8, seg: 4, m: 'mask', base: 0.45, tipS: 0.85, full: 0.35, skin: only('body') }, R, 2); } }
