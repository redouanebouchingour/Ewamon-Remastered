// Castlemaw (Rage), a form of Castlemaw (whose own model is still a scad): the siege badger at boiling point. Sculpted.
//
// From the sprite: a hulking honey badger hunched under a huge shaggy cloak of its own fur, charcoal in front and lit from
// within behind: rust-red tips, embers, bone horns breaking through. A roaring badger's head (cream crown and cheeks, a dark
// band through burning red eyes that trail red smoke, small round ears, a red maw), a bone skull on the breast with fire in its
// sockets and long dripping teeth, a belt of cartridges, banded steel down both arms with bone spikes on the shoulders, and
// forearms that are cannons: steel bands glowing at the joints, a bone plate, a barrel with a burning muzzle over a clawed fist.
import {
  DEG, across, add, both, clamp, cone, cross, dot, ell, field, len, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, ss, sub, unit,
} from '../src/sculpt.mjs';
import { clump, pastBend, scaleW } from './lib/parts.mjs';
import { pushMesh, shard } from './hyoryu.mjs';
import { fire } from './kelvyre.mjs';

const RAMPS = {
  fur: [[0, '#080608'], [0.25, '#211d1f'], [0.5, '#3a3537'], [0.75, '#5a5557'], [1, '#867f80']],
  cloak: [[0, '#0a0506'], [0.3, '#221412'], [0.54, '#40201a'], [0.74, '#6e2c20'], [0.9, '#a83c22'], [1, '#e05c28']],   // rust at the tips
  shade: [[0, '#080608'], [0.3, '#1e1a1c'], [0.6, '#383335'], [0.85, '#565052'], [1, '#7a7375']],                    // charcoal to the tips
  cream: [[0, '#5a3020'], [0.3, '#ac7a54'], [0.6, '#dcb88c'], [0.85, '#f4d8ae'], [1, '#ffeed0']],
  bone: [[0, '#6c160a'], [0.25, '#c84a26'], [0.5, '#e89c68'], [0.75, '#f2ce9c'], [1, '#ffeac8']],                    // its shadows are firelight
  steel: [[0, '#160d0c'], [0.3, '#42342e'], [0.6, '#78645a'], [0.85, '#b09c90'], [1, '#ecdccc']],
  brass: [[0, '#2c201c'], [0.35, '#6e5c52'], [0.65, '#a89484'], [0.88, '#dccab4'], [1, '#fff2e0']],
  hot: [[0, '#8c1408'], [0.4, '#e83a14'], [0.75, '#ff8a2c'], [1, '#ffe08a']],
  flame: [[0, '#ffe684'], [0.28, '#ffb034'], [0.52, '#ff7414'], [0.78, '#e23a10'], [1, '#7a1410']],
  smoke: [[0, '#ff5a30'], [0.4, '#d81c20'], [1, '#6a0c18']],
  ink: [[0, '#040304'], [1, '#2a2224']],
  mouth: [[0, '#2c0408'], [0.6, '#a02c34'], [1, '#dc6a6c']],
  tooth: [[0, '#b88a6a'], [1, '#fffaee']],
  eye: [[0, '#d80c0c'], [0.55, '#ff3a1c'], [1, '#ffd070']],
};

// ---- the skeleton's numbers ---------------------------------------------------------------------------------------------------

const pair = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
export const HEAD = { at: [0, -9.4, 33.2], pitch: 5, k: 1.26 };
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
const headPlace = placeAt(HEAD.at, HB, HEAD.k);
const H = (p) => headPlace.p(p);
const EYE = [2.7, -3.75, 1.15];
const eyeAxes = (() => { const x = unit([0.8, 0.5, 0.42]); const y = across([0.52, -0.85, 0.05], x); return [x, y, cross(x, y)]; })();
export const eyeFrame = (s) => eyeAxes.map((a, i) => { const n = headPlace.n(a); return s === 'L' ? n : mul([-n[0], n[1], n[2]], i === 0 ? -1 : 1); });
export const J = {
  body: [0, 0.4, 13.5], chest: [0, 0, 19.5], head: [0, -4.4, 30.6], jaw: H([0, 0.2, -1.2]),
  eye: { L: H(EYE), R: H([-EYE[0], EYE[1], EYE[2]]) }, ear: { L: H([4.1, 0.6, 2.4]), R: H([-4.1, 0.6, 2.4]) },
  hip: { L: [5.4, 0.4, 13.2], R: [-5.4, 0.0, 13.2] }, knee: { L: [8.4, -2.0, 8.4], R: [-8.4, -3.2, 8.4] }, ankle: { L: [9.2, 1.4, 3.7], R: [-9.2, -0.2, 3.7] },
  shoulder: pair([12.0, -1.8, 28.0]), elbow: { L: [17.4, -1.4, 19.8], R: [-17.0, -2.4, 19.8] }, wrist: { L: [18.4, -7.4, 13.4], R: [-17.4, -8.8, 13.6] },
  cloak: [[0, 5.4, 34], [0, 7.6, 26], [0, 8.4, 18]], cloakSide: { L: [11.5, 4.0, 28], R: [-11.5, 4.0, 28] }, lapel: pair([6.6, -5.2, 27]), ember: [0, 4, 24],
};
/** Each cannon in its own frame: y down the forearm, z up and out of it; the barrel lies over the fist. */
const GUN = Object.fromEntries(['L', 'R'].map((s) => {
  const k = s === 'L' ? 1 : -1; const y = unit(sub(J.wrist[s], J.elbow[s])); const z = across([k * 0.55, -0.25, 1], y); const x0 = cross(y, z);
  return [s, { X: x0, y, z, place: placeAt(J.elbow[s], [x0, y, z]) }];
}));
const LG = len(sub(J.wrist.L, J.elbow.L));
J.barrel = Object.fromEntries(['L', 'R'].map((s) => [s, GUN[s].place.p([0, LG * 0.5, 2.2])]));
J.muzzle = Object.fromEntries(['L', 'R'].map((s) => [s, GUN[s].place.p([0, LG + 4.2, 2.2])]));

// ---- skin weights ---------------------------------------------------------------------------------------------------------------

const torsoW = (p) => { const c = ss(15.5, 21.5, p[2]); return [['body', 1 - c], ['chest', c]]; };
function legW(p) {
  const s = p[0] >= 0 ? 'L' : 'R'; const o = s === 'L' ? 'R' : 'L'; const th = sub(J.knee[s], J.hip[s]); const sh = sub(J.ankle[s], J.knee[s]);
  const t = dot(sub(p, J.hip[s]), th) / dot(th, th); const leg = ss(-0.25, 0.5, t) * ss(15.5, 12.0, p[2]);
  const shin = pastBend(p, J.knee[s], th, sh, 1.8); const foot = ss(4.6, 2.9, p[2]); const mid = 0.5 * ss(2.0, 0, Math.abs(p[0]));
  return [['body', 1 - leg], [`leg${s}`, leg * (1 - shin) * (1 - mid)], [`leg${o}`, leg * (1 - shin) * mid], [`shin${s}`, leg * shin * (1 - foot)], [`foot${s}`, leg * shin * foot]];
}
function armW(s, p) { const f = pastBend(p, J.elbow[s], sub(J.elbow[s], J.shoulder[s]), sub(J.wrist[s], J.elbow[s]), 1.6); return [[`arm${s}`, 1 - f], [`fore${s}`, f]]; }
const armBone = { L: cone(J.shoulder.L, J.elbow.L, 3.0, 2.6), R: cone(J.shoulder.R, J.elbow.R, 3.0, 2.6) };
const trunk = ell([9.4, 6.8, 9.6], [0, -0.6, 21.5]);
function bodyW(p) {
  if (p[2] < 15.5 && Math.abs(p[0]) < 13) return legW(p);
  const s = p[0] >= 0 ? 'L' : 'R'; const a = ss(-1.2, 1.8, trunk.d(...p) - armBone[s].d(...p)) * ss(7.5, 11.5, Math.abs(p[0]));
  return [...scaleW(torsoW(p), 1 - a), ...scaleW(armW(s, p), a)];
}
const headSkin = () => [['head', 1]];
/** The cloak hangs off the chest: three links down the back, one either side; `t` along a lock lets the tips trail. */
function cloakW(p, t = 0) {
  const a = ss(31, 25.5, p[2]); const b = ss(23, 17, p[2]); const side = ss(6.5, 12, Math.abs(p[0])) * ss(33, 26, p[2]); const s = p[0] > 0 ? 'cloakL' : 'cloakR'; const loose = 0.45 + 0.55 * Math.max(t, a);
  return [['chest', 1 - loose], ['cloak1', loose * (1 - side) * (1 - a)], ['cloak2', loose * (1 - side) * a * (1 - b)], ['cloak3', loose * (1 - side) * b], [s, loose * side]];
}

// ---- the creature -------------------------------------------------------------------------------------------------------------------

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  const R = rng(9051); const o = { R, jit: (a) => (R() * 2 - 1) * a };
  body(S, o); skull(S, o); belt(S, o); feet(S, o); for (const s of ['L', 'R']) { shoulder(S, s, o); cannon(S, s, o); }
  head(S, o); cloak(S, o); embers(S, o);
  return S.finish({ aoGain: 0.75, lift: 0.14, cull: 0.004 });
}

function basisOn(d, front) { const z = unit(d); const y = across(front, z); return [cross(y, z), y, z]; }

function body(S) {
  const f = field([-20.5, -10, 2.6], [20.5, 8.5, 33.5], 0.3);
  f.add(ell([8.8, 6.6, 6.8], [0, -0.6, 21.6])); f.add(ell([8.4, 6.8, 5.2], [0, -0.8, 15.4]), 2.2); f.add(ell([7.2, 5.6, 3.8], [0, 0, 12]), 1.6);
  f.add(both(cone([4.6, 0, 26.4], [11.2, -1.4, 28.0], 3.6, 3.3)), 2.2); f.add(cone([0, -2, 26], [0, -6.6, 32.0], 4.8, 4.0), 2.2);
  f.add(both(ell([3.6, 1.6, 2.6], [4.0, -5.6, 24.6])), 1.0);
  for (const s of ['L', 'R']) {
    const [h, k, a, sh, e] = [J.hip[s], J.knee[s], J.ankle[s], J.shoulder[s], J.elbow[s]];
    f.add(cone(h, k, 4.3, 3.5), 1.6); f.add(cone(k, a, 3.4, 2.5), 1.0); f.add(ell([2.5, 2.7, 1.9], add(a, [0, 0, 0.2])), 0.8);
    f.add(ell([3.3, 3.4, 3.4], sh), 1.2); f.add(cone(sh, e, 2.9, 2.5), 1.0); f.add(ell([2.7, 2.8, 2.7], e), 0.8);
  }
  S.surface('body', f, {
    tris: 1400, crease: 1.4, ao: 0.55, skin: bodyW,
    // the grain of the coat runs down it
    paint: (p, n, { cav, ridge }) => ({ m: 'fur', s: 0.5 + 0.3 * n[2] - 0.12 * n[1] - 0.55 * cav + 0.2 * (ridge - 0.3) + 0.08 * Math.sin(p[0] * 3.1 + Math.sin(p[2] * 1.3) * 2) }),
  });
}

/** The skull on its breast: bone in relief, fire behind the eyes, teeth running down like wax. */
function skull(S) {
  const f = field([-6.8, -11, 12.5], [6.8, -3.5, 28.5], 0.17); const M = (q) => both(q);
  f.add(ell([5.3, 2.2, 3.3], [0, -6.5, 24.4])); f.add(M(ell([1.9, 1.6, 1.7], [3.9, -6.7, 21.4])), 0.7); f.add(ell([3.1, 1.8, 2.3], [0, -7.2, 20.7]), 0.7);
  f.add(M(cone([0.9, -8.4, 23.1], [4.9, -7.4, 25.3], 0.5, 0.75)), 0.4);                            // the brow bones, scowling
  for (const [x, z, r] of [[0, 14.3, 0.72], [1.35, 15.2, 0.68], [2.65, 16.6, 0.6]]) f.add(x ? M(cone([x, -7.6, 19.8], [x * 0.78, -7.7, z], r, 0.24)) : cone([0, -7.8, 19.8], [0, -7.8, z], r, 0.26), 0.12);
  f.sub(M(cone([1.35, -9.2, 21.9], [3.7, -8.6, 23.3], 0.72, 0.95)), 0.15); f.sub(M(cone([0.42, -9.4, 20.0], [0.36, -9.2, 21.2], 0.42, 0.14)), 0.12);
  f.sub(cone([2.6, -9.2, 27.6], [1.9, -9, 25.6], 0.16, 0.06), 0.1); f.sub(cone([1.9, -9, 25.6], [2.5, -8.8, 24.7], 0.12, 0.05), 0.1);
  const socket = (p) => Math.min(...[1, -1].map((m) => cone([1.35 * m, -9.0, 21.9], [3.7 * m, -8.3, 23.3], 0.86, 1.08).d(...p)));
  S.surface('skull', f, {
    tris: 1300, crease: 0.9, error: 0.04, ao: 0.35, colour: 1.0, skin: torsoW,
    paint: (p, n, { cav, ridge }) => {
      const e = socket(p); if (e < 0 && p[1] > -8.35) return { m: 'hot', s: clamp(0.35 - 0.75 * e), glow: 0.75 * ss(0, -0.5, e) };
      const rim = ss(-6.6, -4.8, p[1]);
      return { m: 'bone', s: 0.9 - 1.1 * cav + 0.12 * ridge - 0.45 * ss(1.1, 0, e) - 0.85 * rim - 0.42 * ss(18.2, 14.6, p[2]) };
    },
  });
}

function belt(S) {
  const c = [0, -0.7, 13.9]; const rx = 9.0; const ry = 7.2; const at = (a, r = 0) => [c[0] + Math.sin(a) * (rx + r), c[1] - Math.cos(a) * (ry + r), c[2]]; const skin = () => [['body', 1]];
  S.sweep('belt', { pts: Array.from({ length: 25 }, (_, i) => at((i / 24) * Math.PI * 2)), seg: 36, sides: 6, caps: false, up: (t) => { const a = t * Math.PI * 2; return [Math.sin(a), -Math.cos(a), 0]; }, width: () => 1.15, thick: () => 0.55, skin, paint: ({ top }) => ({ m: 'ink', s: 0.6 + 0.4 * top }) });
  for (let i = 0; i < 11; i++) {
    const a = mix(-1.36, 1.36, i / 10); const p = at(a, 0.8); const L = 2.25 - 0.07 * Math.abs(i - 5);
    S.sweep(`cartridge ${i}`, { pts: [add(p, [0, 0, L]), add(p, [0, 0, 0]), add(p, [0, 0, -L])], seg: 7, sides: 6, up: [Math.sin(a), -Math.cos(a), 0], skin, ao: 0.4, width: (t) => 0.9 * (t < 0.12 ? 0.92 : t < 0.2 ? 0.74 : t < 0.62 ? 1 : 1 - 0.78 * ((t - 0.62) / 0.38) ** 1.7), paint: ({ t, top }) => ({ m: 'brass', s: (t > 0.6 ? 0.78 : 0.62) + 0.2 * top - (t > 0.12 && t < 0.22 ? 0.4 : 0) }) });
  }
}

function feet(S) {
  const f = field([-4.6, -7.6, -0.6], [4.6, 4.6, 5.0], 0.22);
  f.add(cone([0, 0.4, 3.4], [0, -0.6, 1.9], 2.4, 2.4)); f.add(ell([3.3, 3.8, 1.9], [0, -1.6, 1.7]), 1.2); for (const x of [-2.1, 0, 2.1]) f.add(ell([1.25, 1.9, 1.15], [x, -4.6, 1.15]), 0.2); f.sub(rbox([6, 9, 3], [0, 0, -3], 0.05), 0.2);
  for (const s of ['L', 'R']) {
    const a = J.ankle[s]; const t = (s === 'L' ? 1 : -1) * 20 * DEG; const pl = placeAt([a[0], a[1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]); const skin = () => [[`foot${s}`, 1]];
    S.surface(`foot ${s}`, f, { place: pl, tris: 340, skin, ao: 0.5, paint: (p, n, { cav }) => ({ m: 'fur', s: 0.52 + 0.26 * n[2] - 0.6 * cav }) });
    for (const x of [-2.1, 0, 2.1]) S.sweep(`toe claw ${s}${x}`, { pts: [[x, -5.7, 1.5], [x * 1.05, -7.4, 1.45], [x * 1.08, -8.6, 0.25]].map(pl.p), seg: 5, sides: 6, up: [0, 0, 1], width: (u) => 0.72 * (1 - 0.94 * u ** 1.3), skin, ao: 0.4, paint: ({ t: u, top }) => ({ m: 'cream', s: 0.5 + 0.4 * u + 0.12 * top }) });
  }
}

const horn = (S, name, pts, r, skin, o = {}) => S.sweep(name, { pts, seg: 7, sides: 7, up: [0, -1, 0.3], width: (t) => r * (1 - 0.95 * t ** 1.2), skin, ao: 0.4, paint: ({ t, a }) => ({ m: 'bone', s: 0.3 + 0.75 * ss(0, 0.7, t) + 0.08 * Math.sin(a * 2) }), ...o });

/** Steel over the shoulder, bone spikes on it, and bands down the upper arm. */
function shoulder(S, s) {
  const k = s === 'L' ? 1 : -1; const a = J.shoulder[s]; const e = J.elbow[s]; const d = unit(sub(e, a)); const B = basisOn(d, [k * 0.7, -0.2, 0.8]); const arm = () => [[`arm${s}`, 0.85], ['chest', 0.15]];
  const cap = (name, c, r, h, tris, skin, dome = false) => {
    const f = field(sub(c, [7, 7, 7]), add(c, [7, 7, 7]), 0.27);
    if (dome) f.add(ell([r, r, h], c, B)); else { f.add(cone(sub(c, mul(d, 0.4)), add(c, mul(d, 0.4)), r, r * 0.95)); f.and(rbox([9, 9, h], c, 0.3, B), 0.15); }
    if (!dome) f.sub(cone(sub(c, mul(d, 6)), add(c, mul(d, 6)), r - 0.8), 0.1); f.sub(rbox([8, 8, 9], add(c, mul(B[1], -9.2)), 0.2, B), 0.2);
    S.surface(name, f, { tris, error: 0.14, crease: 0.8, ao: 0.5, skin, paint: (p, n, { cav, ridge }) => { const x = dot(B[2], sub(p, c)) / h; const seam_ = dome ? ss(0.09, 0.03, Math.abs(x - 0.18)) + ss(0.09, 0.03, Math.abs(x + 0.4)) : 0; return Math.abs(x) > (dome ? 0.8 : 0.72) || seam_ > 0.6 ? { m: 'hot', s: 0.12 + 0.3 * ridge, glow: 0.12 } : { m: 'steel', s: 0.56 + 0.3 * n[2] - 0.6 * cav + 0.25 * (ridge - 0.3) + 0.07 * Math.sin(dot(B[0], p) * 5) }; } });
    // rivets
    for (const x of [-0.5, 0.5]) { const q = add(c, add(mul(B[0], Math.sin(x) * r), mul(B[1], Math.cos(x) * r))); const n = unit(add(mul(B[0], Math.sin(x)), mul(B[1], Math.cos(x)))); S.sweep(`${name} rivet ${x}`, { pts: [sub(q, mul(n, 0.2)), add(q, mul(n, 0.1)), add(q, mul(n, 0.3))], seg: 2, sides: 7, up: B[2], width: (t) => 0.52 * (1 - 0.3 * t), skin, paint: ({ t }) => ({ m: t > 0.6 ? 'hot' : 'steel', s: t > 0.6 ? 0.3 : 0.3 }) }); }
  };
  cap(`pauldron ${s}`, add(a, add(mul(d, -0.3), mul(B[1], 0.8))), 5.2, 4.4, 330, arm, true);
  for (let i = 0; i < 3; i++) cap(`band ${s}.${i}`, add(lerp3(a, e, 0.5 + i * 0.22), mul(B[1], 0.3)), 4.0 - i * 0.24, 1.0, 120, (p) => armW(s, p));
  // the bone plate and its spikes
  const f = field(sub(a, [6.5, 6.5, 6]), add(a, [6.5, 6.5, 7]), 0.24); const top = add(a, mul(B[1], 5.7));
  f.add(ell([2.6, 1.0, 2.4], add(top, mul(d, 0.2)), B)); f.add(cone(top, add(top, add(mul(d, 4.2), mul(B[1], -0.7))), 1.0, 0.45), 0.6); f.add(cone(top, add(top, add(mul(B[0], 2.8), mul(d, 1.6))), 0.9, 0.4), 0.6); f.add(cone(top, add(top, add(mul(B[0], -2.8), mul(d, 1.6))), 0.9, 0.4), 0.6);
  S.surface(`bone plate ${s}`, f, { tris: 260, crease: 0.7, ao: 0.4, skin: arm, paint: (p, n, { cav, ridge }) => ({ m: 'bone', s: 0.78 - 0.6 * cav + 0.2 * ridge + 0.1 * n[2] }) });
  [[0, -1.2, 4.6, 1.15], [1.9, 0.2, 3.4, 0.9], [-1.9, 0.0, 3.6, 0.9]].forEach(([x, y, L, r], i) => { const p = add(add(top, mul(B[0], x)), add(mul(d, y), mul(B[1], -0.2))); const n = unit(add(add(mul(B[1], 1), mul(B[0], x * 0.16)), [k * 0.12, 0.05, 0.5])); horn(S, `spike ${s}.${i}`, [p, add(add(p, mul(n, L * 0.5)), [k * 0.1, 0.1, 0]), add(add(p, mul(n, L)), [-k * 0.35, -0.1, 0.55])], r, arm); });
}

/** The forearm: banded steel with fire in the joints, a bone plate, the barrel over it, and a clawed fist beneath. */
function cannon(S, s, { R }) {
  const G = GUN[s]; const P = (p) => G.place.p(p); const N = (v) => G.place.n(v); const fore = () => [[`fore${s}`, 1]]; const bar = () => [[`barrel${s}`, 1]]; const hand = () => [[`hand${s}`, 1]];
  const bands = [[-1.2, 3.3], [1.4, 3.65], [4.0, 3.5], [6.5, 3.1]];
  bands.forEach(([y, r], i) => {
    const y1 = y + 2.5;
    S.sweep(`gauntlet ${s}.${i}`, { pts: [P([0, y, 0]), P([0, (y + y1) / 2, 0]), P([0, y1, 0])], seg: 4, sides: 14, up: G.z, width: (t) => r * (0.94 + 0.1 * Math.sin(Math.PI * clamp(t * 0.9 + 0.05))) * (t < 0.02 || t > 0.98 ? 0.9 : 1), thick: (t) => r * 0.94 * (0.94 + 0.1 * Math.sin(Math.PI * clamp(t * 0.9 + 0.05))) * (t < 0.02 || t > 0.98 ? 0.9 : 1), ao: 0.5, skin: i === 0 ? (p) => { const f = ss(-1.4, 0.6, dot(sub(p, J.elbow[s]), G.y)); return [[`arm${s}`, (1 - f) * 0.5], [`fore${s}`, 0.5 + f * 0.5]]; } : fore,
      paint: ({ t, n, a }) => (t < 0.1 || t > 0.9 ? { m: 'hot', s: 0.3 + 0.2 * Math.sin(a * 3), glow: 0.25 } : { m: 'steel', s: 0.46 + 0.32 * n[2] + 0.12 * Math.sin(a * 2 + 1) + 0.1 * Math.sin(Math.PI * t) }) });
  });
  // the barrel: a stepped tube, open at the muzzle, lit from inside
  const z0 = 2.4; const y0 = 0.4; const yM = LG + 4.4; const prof = [[0, 1.6], [0.08, 2.15], [0.3, 2.15], [0.32, 1.85], [0.62, 1.85], [0.64, 2.2], [0.74, 2.2], [0.76, 1.9], [0.88, 1.9], [0.9, 2.35], [1, 2.35]];
  const rad = (t) => { for (let i = 1; i < prof.length; i++) if (t <= prof[i][0]) return mix(prof[i - 1][1], prof[i][1], (t - prof[i - 1][0]) / (prof[i][0] - prof[i - 1][0])); return 2.35; };
  S.sweep(`barrel ${s}`, { pts: [P([0, y0, z0]), P([0, (y0 + yM) / 2, z0]), P([0, yM, z0])], seg: 22, sides: 12, up: G.z, caps: false, whole: true, width: rad, skin: bar, ao: 0.4, paint: ({ t, a, n }) => { const ring = (t > 0.3 && t < 0.35) || (t > 0.6 && t < 0.65) || (t > 0.86 && t < 0.91); return ring ? { m: 'hot', s: 0.3, glow: 0.3 } : { m: 'steel', s: 0.54 + 0.3 * n[2] + 0.08 * Math.sin(a * 2) + 0.18 * ss(0.9, 1, t) }; } });
  S.sweep(`breech ${s}`, { pts: [P([0, y0 - 1.2, z0]), P([0, y0 - 0.4, z0]), P([0, y0 + 0.2, z0])], seg: 4, sides: 12, up: G.z, width: (t) => 1.75 * Math.sqrt(clamp(1 - (1 - t) ** 2 * 0.9)), skin: bar, paint: ({ n }) => ({ m: 'steel', s: 0.5 + 0.3 * n[2] }) });
  // the muzzle's lip and the glow down the bore: a shallow cup that faces out of the barrel
  const cup = [[2.35, 0, 'steel', 0.9, 0], [1.85, 0.12, 'steel', 0.7, 0], [1.75, -0.1, 'hot', 0.15, 0.1], [1.15, -0.7, 'hot', 0.5, 0.6], [0, -0.9, 'hot', 1, 0.9]];
  const v = []; const T = []; const m = 14;
  cup.forEach(([r, y, c, tone, glow], i) => { for (let q = 0; q < m; q++) { const a = (q / m) * Math.PI * 2; v.push({ p: P([Math.cos(a) * r, yM + y, z0 + Math.sin(a) * r]), n: N(unit([-Math.cos(a) * (i > 1 ? 0.6 : 0), 1, -Math.sin(a) * (i > 1 ? 0.6 : 0)])), m: c, s: tone, glow, ao: 0, skin: bar() }); if (i) { const b = (i - 1) * m + q; const b2 = (i - 1) * m + ((q + 1) % m); T.push(b, b2, b2 + m, b, b2 + m, b + m); } } });
  const start = S.M.idx.length; pushMesh(S, `muzzle ${s}`, v, T, 0); S.M.keep.push([start, S.M.idx.length]);
  // the bone plate over the joint of barrel and arm
  const f = field([-4.6, -3, 0], [4.6, 8.6, 6.4], 0.24);
  f.add(ell([2.7, 2.2, 0.9], [0, 0.2, 4.2])); f.add(cone([0, 1.2, 4.6], [0, 6.4, 4.45], 1.05, 0.5), 0.8); f.add(both(cone([1.6, 0.4, 4.0], [3.5, 3.4, 2.0], 0.95, 0.5)), 0.7); f.sub(ell([0.62, 0.62, 1.2], [0, 0, 5.2]), 0.12);
  S.surface(`gun bone ${s}`, f, { place: G.place, tris: 270, crease: 0.7, ao: 0.35, skin: bar, paint: (p, n, { cav, ridge }) => (Math.hypot(p[0], p[1]) < 0.62 ? { m: 'hot', s: 0.35, glow: 0.3 } : { m: 'bone', s: 0.8 - 0.6 * cav + 0.2 * ridge }) });
  // the fist under the barrel: a dark paw, three long claws and a thumb
  const h = field([-4.2, -1.6, -5.4], [4.2, 6.6, 1.6], 0.2); h.add(ell([2.7, 2.4, 1.9], [0, 0.9, -1.3])); for (const x of [-1.8, 0, 1.8]) h.add(cone([x, 1.8, -1.4], [x * 1.12, 3.8, -2.2], 1.05, 0.85), 0.3);
  const pl = placeAt(J.wrist[s], [G.X, G.y, G.z]);
  S.surface(`fist ${s}`, h, { place: pl, tris: 250, skin: hand, ao: 0.5, paint: (p, n, { cav }) => ({ m: 'fur', s: 0.52 + 0.2 * n[2] - 0.6 * cav }) });
  const claw = (name, pts, r) => S.sweep(name, { pts: pts.map(pl.p), seg: 6, sides: 6, up: G.z, width: (t) => r * (1 - 0.95 * t ** 1.4), skin: hand, ao: 0.35, paint: ({ t, top }) => ({ m: 'bone', s: 0.4 + 0.5 * ss(0, 0.5, t) + 0.12 * top }) });
  for (const x of [-1.95, 0, 1.95]) claw(`claw ${s}${x}`, [[x * 1.05, 3.6, -2.0], [x * 1.18, 5.6, -2.9], [x * 1.22, 6.8, -5.0]], 0.85);
  claw(`thumb ${s}`, [[-Math.sign(G.X[0]) * 2.4, 0.8, -1.6], [-Math.sign(G.X[0]) * 3.6, 2.4, -2.6], [-Math.sign(G.X[0]) * 3.5, 3.4, -4.4]], 0.75);
  fire(S, `muzzle flame ${s}`, { at: P([0, yM + 0.2, z0]), up: add(mul(G.y, 0.5), [0, 0, 0.9]), H: 4.6, W: 1.25, n: 3, spread: 0.45, joint: `blast${s}`, R, glow: 0.4 });
}

function head(S, { R, jit }) {
  const M = (q) => both(q); const at = { place: headPlace, whole: true };
  const f = field([-6.6, -8.6, -4.8], [6.6, 6.2, 5.4], 0.15);
  f.add(ell([4.9, 4.2, 3.4], [0, 1.0, 0.9])); f.add(cone([0, -1.5, 0.3], [0, -5.2, 0.25], 3.0, 1.95), 1.2); f.add(ell([1.95, 1.05, 1.25], [0, -5.9, 0.35]), 0.5);
  f.add(M(ell([2.2, 2.6, 2.2], [3.3, -0.1, -0.8])), 0.9); f.add(M(cone([1.35, -5.8, -0.75], [3.8, -0.8, -1.0], 0.82, 1.15)), 0.4); f.add(M(cone([1.0, -4.5, 1.7], [4.5, -1.2, 2.45], 0.62, 1.0)), 0.5);
  for (let i = 0; i < 3; i++) f.sub(M(cone([0.7, -4.6 - i * 0.55, 1.5 - i * 0.2], [2.0, -4.1 - i * 0.55, 0.45 - i * 0.12], 0.11, 0.09)), 0.25);
  f.sub(M(ell([1.55, 0.95, 0.62], EYE, eyeAxes)), 0.2); f.sub(rbox([5.4, 5, 1.6], [0, -4.8, -3.0], 0.2), 0.12); f.sub(cone([0, -0.6, -1.35], [0, -5.0, -1.25], 2.0, 1.25), 0.3);
  // the badger's mask: cream crown and cheeks, a dark band from the nose through the eye to the ear
  const cream = (p) => { const x = Math.abs(p[0]); const jag = 0.28 * Math.sin(p[1] * 4.2 + x * 2.2); const crown = p[2] > 0.35 && x < 1.35 + 0.14 * clamp(p[1] + 5.5, 0, 7) + jag; const cheek = p[2] < 0.15 + 0.5 * jag - 0.22 * clamp(x - 2.6, 0, 3) + (p[1] < -4.6 ? -0.4 : 0) && p[1] < 2.6 + 2 * jag; return crown || cheek; };
  S.surface('head', f, {
    ...at, tris: 2550, crease: 0.7, error: 0.03, colour: 1.3, ao: 0.5, skin: headSkin,
    paint: (p, n, { cav, ridge }) => {
      const q = [Math.abs(p[0]) - EYE[0], p[1] - EYE[1], p[2] - EYE[2]]; if (Math.hypot(dot(eyeAxes[0], q) / 1.65, dot(eyeAxes[1], q) / 1.5, dot(eyeAxes[2], q) / 0.7) < 1) return { m: 'ink', s: 0.1 };
      if (p[2] < -0.95 && n[2] < -0.35 && Math.abs(p[0]) < 3.2 && p[1] < 0.6) return { m: 'mouth', s: 0.4 + 0.2 * Math.sin(p[1] * 6) };
      if (cream(p)) return { m: 'cream', s: Math.max(0.3, 0.88 - 0.75 * cav + 0.12 * ridge + 0.06 * Math.sin(p[0] * 7 + p[1] * 2)) };
      return { m: 'fur', s: Math.max(0.12, 0.42 + 0.26 * n[2] - 0.5 * cav + 0.25 * (ridge - 0.3)) };
    },
  });
  const nose = field([-2.2, -8.4, -0.8], [2.2, -5.6, 2.6], 0.11); nose.add(ell([1.4, 0.8, 0.9], [0, -6.8, 0.95])); nose.sub(M(ell([0.28, 0.4, 0.22], [0.66, -7.5, 0.8])), 0.1);
  S.surface('nose', nose, { ...at, tris: 180, crease: 0.4, ao: 0.2, skin: headSkin, paint: (p, n, { cav }) => ({ m: 'ink', s: 0.3 + 0.7 * ss(0.4, 1, n[2]) - 0.5 * cav }) });
  const j = field([-5, -8, -5.4], [5, 3.6, -0.4], 0.17);
  j.add(cone([0, 0.8, -2.6], [0, -4.6, -2.7], 2.3, 1.45)); j.add(M(cone([3.1, 0.5, -1.9], [1.25, -5.2, -2.2], 1.0, 0.7)), 0.5); j.add(ell([1.4, 0.95, 0.95], [0, -5.2, -2.7]), 0.5); j.sub(rbox([5.4, 7, 1.0], [0, -3.2, -0.5], 0.1), 0.1); j.sub(cone([0, -0.4, -1.55], [0, -4.8, -1.7], 1.75, 1.0), 0.25);
  S.surface('jaw', j, { ...at, skin: () => [['jaw', 1]], tris: 500, crease: 0.6, ao: 0.4, paint: (p, n, { cav }) => (n[2] > 0.15 && Math.hypot(p[0] / 2.0, (p[1] + 2.4) / 3.3) < 1 ? { m: 'mouth', s: 0.35 } : { m: p[2] < -3.5 + 0.4 * Math.sin(p[0] * 4) ? 'fur' : 'cream', s: (p[2] < -3.5 ? 0.45 : 0.84) - 0.5 * cav + 0.12 * n[2] }) });
  S.sweep('tongue', { pts: [[0, 0, -1.9], [0, -2.2, -1.4], [0, -4.0, -1.5], [0, -5.2, -1.95]].map(H), seg: 8, sides: 8, up: headPlace.n([0, 0, 1]), whole: true, ao: 0.2, width: (t) => 1.35 * Math.sqrt(1 - 0.9 * t ** 3), thick: 0.36, paint: ({ side: x, top }) => ({ m: 'mouth', s: 0.66 + 0.26 * Math.abs(x) + 0.08 * top }), skin: () => [['jaw', 1]] });
  const teeth = (name, list, joint, n) => { const t = field([-3.6, -8, -4.4], [3.6, 0.2, 0.4], 0.1); for (const [a, b, r] of list) t.add(both(cone(a, b, r, 0.03))); S.surface(name, t, { ...at, skin: () => [[joint, 1]], tris: n, ao: 0.2, paint: (p) => ({ m: 'tooth', s: joint === 'head' ? ss(-0.9, -1.8, p[2]) * 0.5 + 0.6 : ss(-2.0, -1.4, p[2]) * 0.5 + 0.6 }) }); };
  teeth('upper teeth', [[[1.35, -6.1, -1.1], [1.38, -6.3, -3.3], 0.44], [[0.3, -6.55, -0.95], [0.3, -6.7, -1.75], 0.22], [[0.75, -6.45, -0.95], [0.75, -6.6, -1.8], 0.22], [[2.2, -4.8, -1.2], [2.25, -4.85, -2.2], 0.3], [[2.75, -3.5, -1.25], [2.8, -3.5, -2.1], 0.3], [[3.1, -2.2, -1.25], [3.15, -2.2, -1.95], 0.28]], 'head', 360);
  teeth('lower teeth', [[[1.15, -5.5, -1.95], [1.2, -5.8, -0.15], 0.36], [[0.35, -5.75, -1.9], [0.35, -5.9, -1.25], 0.2], [[1.8, -4.2, -1.8], [1.85, -4.25, -0.95], 0.25], [[2.3, -2.9, -1.75], [2.35, -2.95, -1.05], 0.25]], 'jaw', 260);
  for (const s of ['L', 'R']) {
    const k = s === 'L' ? 1 : -1;
    const e = field([0.6, -6, -0.6], [5, -1.4, 3.0], 0.09); e.add(ell([1.34, 0.55, 0.47], sub(EYE, mul(eyeAxes[1], -0.16)), eyeAxes));
    S.surface(`eye ${s}`, e, { place: s === 'L' ? headPlace : placeAt(HEAD.at, [mul(HB[0], -1), HB[1], HB[2]], HEAD.k), skin: () => [[`eye${s}`, 1]], tris: 120, ao: 0, paint: (p) => { const q = sub(p, EYE); return { m: 'eye', s: 1 - 0.85 * Math.hypot((dot(eyeAxes[0], q) + 0.2) / 1.0, dot(eyeAxes[2], q) / 0.5) ** 1.5, glow: 0.95 }; } });
    // red smoke trailing off the corner of the eye
    [[[3.9, -3.2, 1.7], [5.3, -2.4, 2.5], [6.2, -1.6, 3.9], [7.8, -0.6, 4.7], [8.4, 0.2, 6.3]], [[3.8, -3.4, 1.3], [5.0, -2.8, 1.7], [6.4, -1.8, 2.3], [7.2, -1.0, 3.4]]].forEach((l, i) => S.sweep(`eye smoke ${s}.${i}`, { pts: l.map(([x, y, z]) => H([x * k, y, z])), seg: 12 - 3 * i, sides: 4, caps: false, occludes: false, ao: 0, up: headPlace.n([0, -1, 0.3]), width: (t) => 0.36 * (1 - t) ** 0.7 * (0.75 + 0.4 * Math.sin(t * 14)) + 0.01, thick: 0.12, skin: (p, { t }) => [['head', 1 - ss(0, 0.5, t)], [`wisp${s}`, ss(0, 0.5, t)]], paint: ({ t }) => ({ m: 'smoke', s: t, glow: 0.7 * (1 - 0.6 * t) }) }));
    const ec = [4.35 * k, 0.9, 3.15]; const EB = basisOn([k * 0.45, 0.1, 1], [k * 0.45, -1, 0.05]); const ear = field(sub(ec, [2.6, 2.6, 2.6]), add(ec, [2.6, 2.6, 2.6]), 0.15);
    ear.add(ell([1.45, 0.8, 1.4], ec, EB)); ear.sub(ell([0.95, 0.75, 0.95], add(ec, mul(EB[1], 0.78)), EB), 0.2);
    S.surface(`ear ${s}`, ear, { ...at, tris: 300, crease: 0.6, ao: 0.4, skin: () => [[`ear${s}`, 1]], paint: (p) => { const q = sub(p, ec); const r = Math.hypot(dot(EB[0], q) / 1.0, dot(EB[2], q) / 1.0); return dot(EB[1], q) > -0.1 && r < 0.98 ? { m: 'ink', s: 0.3 } : dot(EB[1], q) > -0.05 ? { m: 'cream', s: 0.72 } : { m: 'fur', s: 0.42 }; } });
    // ragged cheeks
    const tuft = (name, p, d, L, W, m, tone) => { const dd = headPlace.n(unit([d[0] * k, d[1], d[2]])); clump(S, name, { root: H([p[0] * k, p[1], p[2]]), dir: dd, end: headPlace.n(unit([d[0] * k * 0.6, d[1] + 0.8, d[2] - 0.4])), out: across([k * 0.4, -1, 0.2], dd), L, W, seg: 5, base: 0.5, depth: 0.4, m, tone, skin: headSkin }, R, 2); };
    [[[4.6, -0.6, 0.1], [1, 0.4, 0.1], 3.4], [[4.8, -0.6, -1.0], [1, 0.3, -0.35], 3.8], [[4.3, -0.9, -2.1], [0.8, 0.2, -0.9], 3.6], [[3.2, -1.2, -2.9], [0.5, 0.1, -1], 3.0]].forEach(([p, d, L], i) => tuft(`cheek ${s}.${i}`, p, d, L, 0.95, 'cream', -0.12 + jit(0.03)));
    [[[4.9, 1.0, 1.4], [0.9, 0.9, 0.3], 3.6], [[4.9, 1.6, 0], [0.9, 1, -0.3], 3.8], [[4.4, 1.6, -1.8], [0.7, 0.8, -0.9], 4.0]].forEach(([p, d, L], i) => tuft(`ruff ${s}.${i}`, p, d, L, 1.1, 'shade', -0.2));
  }
}

// the cloak's shape: at each height [z, half width, half depth, middle y]
const COAT = [[37.6, 9.6, 5.4, 1.0], [36.0, 11.8, 6.2, 1.2], [32, 14.4, 7.2, 1.7], [27, 14.8, 7.8, 1.8], [21, 13.6, 8.0, 1.8], [14, 12.6, 8.0, 1.6], [8, 12.2, 7.6, 1.4]];
/** The hump over the shoulders, and the crown of hair on it. */
const HUMP = { c: [0, 1.6, 32.8], r: [11.6, 6.6, 8.8] };
function coatAt(z, a) {
  let i = 0; while (i < COAT.length - 2 && z < COAT[i + 1][0]) i++; const [p, q] = [COAT[i], COAT[i + 1]]; const t = clamp((p[0] - z) / (p[0] - q[0])); const [, rx, ry, cy] = p.map((v, k) => mix(v, q[k], t));
  return { p: [Math.sin(a) * rx, cy + Math.cos(a) * ry, z], n: unit([Math.sin(a) / rx, Math.cos(a) / ry, 0]) };
}

function cloak(S, { R, jit }) {
  const f = field([-16, -8, 7.5], [16, 10.5, 42], 0.42);
  for (let i = 0; i < COAT.length - 1; i++) { const [a, b] = [COAT[i], COAT[i + 1]]; for (const t of [0, 0.5]) { const q = a.map((v, k) => mix(v, b[k], t)); f.add(ell([q[1] * 0.88, q[2] * 0.86, 3.0], [0, q[3], q[0] - 1.5]), 1.5); } }
  f.add(ell(HUMP.r, HUMP.c), 1.5); f.sub(rbox([9.4, 8, 18], [0, -6.6, 11], 0.8), 0.8);                                                   // open down the front
  S.surface('cloak mass', f, { tris: 520, error: 0.4, ao: 0.5, paint: (p, n) => ({ m: 'shade', s: 0.5 + 0.1 * n[2] }), skin: (p) => cloakW(p, 0) });
  // rows of shag from the hump down to the hem; the back is lit from within, the front stays charcoal
  const rows = [[36.8, 11, 112, 9.4, 1.5], [31.4, 10, 110, 9.8, 1.7], [26.8, 9, 98, 9.8, 1.75], [22.0, 9, 94, 9.6, 1.75], [17.2, 9, 90, 9.0, 1.7], [12.6, 9, 88, 7.6, 1.6]];
  // the crown first: from behind the brow up over the hump, combed back
  [[-74, 7, 0.62, 6.0], [-48, 8, 0.8, 6.8], [-20, 9, 0.92, 7.4], [10, 9, 0.98, 7.8], [38, 9, 1, 8.4], [62, 9, 1, 8.6]].forEach(([th, n, wide, L], r) => {
    for (let i = 0; i < n; i++) {
      const x = (((i + (r % 2 ? 0.25 : 0)) / (n - 1)) * 2 - 1 + jit(0.06)) * wide; const t = (th + jit(5)) * DEG; const w = Math.sqrt(clamp(1 - x * x * 0.8));
      const root = [HUMP.c[0] + x * HUMP.r[0], HUMP.c[1] + Math.sin(t) * w * HUMP.r[1], HUMP.c[2] + Math.cos(t) * w * HUMP.r[2]]; const nn = unit(sub(root, HUMP.c).map((v, k) => v / HUMP.r[k] ** 2)); const flow = unit([x * 0.35, Math.cos(t), -Math.sin(t) * 1.1]);
      const dir = unit(add(add(flow, mul(nn, 0.62)), [jit(0.2), 0, jit(0.1)])); const end = unit(add(add(mul(flow, 0.9), mul(nn, 0.12)), [jit(0.25), 0, -0.25])); const lit = R() < 0.1 + 0.1 * r;
      clump(S, `crown ${r}.${i}`, { root: add(root, mul(nn, -0.4)), dir, end, out: across(nn, dir), L: L * (1 + jit(0.2)), W: 1.45 * (1 + jit(0.15)), T: 0.5, tip: [jit(0.8), 0.3, 0.3], seg: 4, m: lit ? 'cloak' : 'shade', tone: jit(0.08) - 0.02, base: 0.34, depth: 0.5, skin: (p, { t: u }) => cloakW(p, u * 0.8) }, R, 2);
    }
  });
  rows.forEach(([z, n, spread, L, W], r) => {
    for (let i = 0; i < n; i++) {
      const a = (((i + (r % 2 ? 0.5 : 0)) / (n - (r % 2 ? 0 : 1))) * 2 - 1) * spread * DEG + jit(0.05); const q = coatAt(z + jit(0.5), a); const back = ss(-0.1, 0.7, Math.cos(a));
      const top = false; const dir = unit(add(mul(q.n, top ? 0.8 : 0.42), [jit(0.22), top ? 0.55 : 0.1, top ? 0.42 : -0.95])); const end = unit(add(mul(q.n, top ? 0.4 : 0.16), [jit(0.26), top ? 0.75 : 0.08, top ? -0.55 : -1]));
      const lit = R() < 0.12 + 0.72 * back; const m = lit ? 'cloak' : 'shade';
      clump(S, `coat ${r}.${i}`, { root: add(q.p, mul(q.n, -0.5)), dir, end, out: across(add(q.n, [0, 0, 0.25]), dir), L: L * (1 + jit(0.24)), W: W * (1 + jit(0.2)), T: 0.5, tip: [jit(0.9), 0.4, 0.15], seg: 4, m, tone: jit(0.08) - (lit ? 0.1 : 0.02), base: 0.3, depth: 0.6, skin: (p, { t }) => cloakW(p, t) }, R, 2);
    }
  });
  // the collar, thrown forward over the shoulders on either side of the head
  for (const k of [1, -1]) for (let i = 0; i < 5; i++) { const d = unit([k * (0.35 + 0.12 * i), -0.55 + 0.12 * i, -0.75]); clump(S, `collar ${k}.${i}`, { root: [k * (5.2 + i * 1.15), -4.6 + i * 1.0, 32.6 - i * 0.55], dir: d, end: unit([k * 0.25, -0.1, -1]), out: across([k * 0.3, -1, 0.4], d), L: 7.4 + jit(0.8), W: 1.25, seg: 4, m: 'shade', tone: jit(0.04), base: 0.3, skin: () => [['chest', 1]] }, R, 2); }
  // the coat's two front edges, trimmed in dull red, hanging to the knees
  for (const s of ['L', 'R']) {
    const k = s === 'L' ? 1 : -1; const pts = [[6.4, -6.0, 30.5], [8.6, -7.6, 25], [10.0, -7.2, 19], [10.8, -5.8, 13], [12.2, -4.4, 7.4]].map(([x, y, z]) => [x * k, y, z]);
    const skin = (p, { t }) => { const w = ss(0.05, 0.7, t); return [['chest', 1 - w], [`lapel${s}`, w]]; };
    S.sweep(`lapel ${s}`, { pts, seg: 16, sides: 8, up: [k * 0.35, -1, 0.1], round: 0.5, skin, ao: 0.5, width: (t) => 2.5 + 1.5 * t + 0.3 * Math.sin(t * 9), thick: (t, sa) => 0.34 + 0.2 * Math.abs(sa), bump: (t, a) => 0.12 * Math.sin(a * 4 + t * 7), paint: ({ t, side: x, top }) => (Math.abs(x) > 0.92 ? { m: 'cloak', s: 0.92 } : { m: 'shade', s: 0.66 + 0.24 * Math.sin(x * 6 + t * 5) + (top < 0 ? -0.2 : 0.1) }) });
    for (let i = 0; i < 3; i++) { const p = spline(pts, 0.97); clump(S, `hem ${s}.${i}`, { root: add(p, [k * (i - 1) * 2.4, 0.2, 1.2]), dir: unit([k * 0.12 * (i - 1), -0.1, -1]), out: [k * 0.3, -1, 0], L: 4.6 + jit(0.9), W: 1.2, seg: 4, m: 'shade', tone: jit(0.05), skin: () => [[`lapel${s}`, 1]] }, R, 2); }
  }
  // horns of bone breaking through the back, still hot
  [[34.6, 34, 7.6, 1.75], [34.0, -30, 8.2, 1.85], [30.6, -46, 5.6, 1.4], [30.2, 54, 5.6, 1.4], [29.6, 8, 5.2, 1.3]].forEach(([z, deg, L, r], i) => { const q = coatAt(z, deg * DEG); const d = unit(add(q.n, [0, 0.1, 0.55])); const p = add(q.p, mul(q.n, 0.9)); horn(S, `back horn ${i}`, [p, add(add(p, mul(d, L * 0.5)), [0, 0.3, 0]), add(add(p, mul(d, L)), [0, -0.2, 1.1])], r, (v) => cloakW(v, 0), { paint: ({ t, a }) => ({ m: 'bone', s: 0.12 + 0.7 * ss(0, 0.8, t) + 0.08 * Math.sin(a * 2), glow: 0.12 * (1 - t) }) }); });
}

/** Embers caught in the coat, tongues of fire off its shoulders, and sparks in the air. */
function embers(S, { R, jit }) {
  for (let i = 0; i < 17; i++) { const z = mix(12, 36, R()); const a = jit(1.5); const q = coatAt(z, a); shard(S, `ember ${i}`, { at: add(q.p, mul(q.n, 1.5 + R() * 0.5)), dir: [jit(0.5), jit(0.2), -1], out: q.n, L: 1.5 + R() * 0.9, W: 0.26, n: 3, flat: 0.5, m: 'hot', tone: 0.25, ao: 0, glow: 0.8, skin: () => cloakW(q.p, 0.5) }, R); }
  [[36.4, 64, 5.2], [36.6, -64, 4.8], [33.4, 84, 4.6], [33.2, -86, 5.0], [29.0, 96, 3.8], [28.6, -98, 3.8]].forEach(([z, deg, L], i) => { const q = coatAt(z, deg * DEG); fire(S, `coat fire ${i}`, { at: add(q.p, mul(q.n, 0.9)), up: add(mul(q.n, 0.8), [0, 0.25, 1]), H: L, W: 0.72, n: 3, spread: 0.5, joint: (p, { t }) => (t < 0.2 ? cloakW(q.p, 0.2) : [...scaleW(cloakW(q.p, 0.2), 0.5), ['ember', 0.5]]), R, glow: 0.35 }); });
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; shard(S, `spark ${i}`, { at: [Math.sin(a) * (17 + jit(2.5)), Math.cos(a) * 9 + jit(2), 24 + jit(11)], dir: [jit(1), jit(1), 1], out: [0, -1, 0], L: 1.4, W: 0.3, n: 3, m: 'hot', tone: 0.2, ao: 0, glow: 0.8, skin: () => [['ember', 1]] }, R); }
}
