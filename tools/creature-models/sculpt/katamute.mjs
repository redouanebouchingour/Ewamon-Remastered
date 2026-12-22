// Katamute (Ravatar before its last evolution): a cream puppy of a brawler, all fists and attitude. Sculpted, not a scad.
//
// From the sprite: a big round head with folded ears (pink inside), a grey-brown arrow and tiger stripes on the brow and the
// cheeks, small mean eyes under hard brows, a short pale muzzle with a wide dark nose and a grin of clenched teeth on its left side, a
// billowing topknot in a brown tie that streams to its left and ends in curls, a ruff that comes to a point on the chest, both
// fists up beside the head with shaggy fur hanging off the forearms, armour of ochre bark on thighs and shins, orange-brown feet with
// cream claws, a stripe down the spine from a second arrow on the back of the head, and a bushy cream tail with a grey back and tip.
import {
  DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, rng, sculpture, spline, ss, sub, unit,
} from '../src/sculpt.mjs';
import { pastBend, scaleW } from './lib/parts.mjs';
import { curl, decal, lockOf, mouthOf, plate, settleOn, side, strand, stream, tailPivots, tailW, throat, wisp } from './ravatar.mjs';

const RAMPS = {
  fur: [[0, '#43251a'], [0.2, '#935a36'], [0.4, '#c88a50'], [0.58, '#e6ae66'], [0.74, '#f5c97e'], [0.88, '#fcdd98'], [1, '#ffedbc']],
  hair: [[0, '#1c1414'], [0.25, '#3d2e28'], [0.5, '#61503f'], [0.75, '#86745f'], [1, '#ac9a7e']],
  mark: [[0, '#352b26'], [0.5, '#66574a'], [1, '#8f7f6c']],
  bark: [[0, '#1b1210'], [0.25, '#3e2f24'], [0.5, '#66513a'], [0.75, '#987344'], [1, '#cf9d4e']],
  paw: [[0, '#2c140c'], [0.4, '#6e3f22'], [0.75, '#ab6c30'], [1, '#dc9c4c']],
  claw: [[0, '#8a7050'], [0.6, '#f0dfae'], [1, '#fffbe6']],
  ink: [[0, '#120a0c'], [1, '#3a2620']],
  nose: [[0, '#0c0a10'], [0.6, '#2a2630'], [1, '#8a8a94']],
  eye: [[0, '#b5aea0'], [1, '#ffffff']],
  iris: [[0, '#2c3038'], [0.6, '#5c6470'], [1, '#98a2ae']],
  mouth: [[0, '#2a0c10'], [1, '#8a3a3c']],
  tongue: [[0, '#7a2c36'], [1, '#e07c78']],
  pink: [[0, '#6a3238'], [0.6, '#cf7f80'], [1, '#f2aea6']],
  bone: [[0, '#b0a088'], [1, '#fffef4']],
  tie: [[0, '#2f190c'], [0.5, '#7d4e22'], [1, '#c98a42']],
};
const SIDES = ['L', 'R'];
const pair = (p, q = p) => ({ L: p, R: [-q[0], q[1], q[2]] });
const only = (j) => () => [[j, 1]];
export const J = {
  body: [0, 0.6, 12.2], chest: [0, 0.4, 15.8], head: [0, -0.4, 20.4],
  hip: pair([3.2, 0.7, 11.4]), knee: pair([7.0, -2.4, 7.5], [7.0, -2.9, 7.5]), ankle: pair([8.4, 0.6, 3.1], [8.4, -0.6, 3.1]),
  shoulder: pair([5.7, 0.3, 18.2]), elbow: pair([10.2, -1.2, 15.3]), wrist: pair([11.4, -3.3, 19.0]),
  plume: [[0.2, -1.4, 30.6], [4.0, 0.2, 35.4], [8.8, 0.8, 35.4]],
};
export const HEAD = { at: [0, -2.5, 24.7], pitch: -3, k: 1.2 };
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
const place = placeAt(HEAD.at, HB, HEAD.k); const placeR = placeAt(HEAD.at, [mul(HB[0], -1), HB[1], HB[2]], HEAD.k);
const EYE = [1.95, -3.45, -0.5];
const tiltEye = () => { const x = unit([0.9, 0.4, 0.42]); const y = across([0.38, -0.92, 0.05], x); return [x, y, cross(x, y)]; };
J.jaw = place.p([0, 0.2, -2.4]);
J.eye = { L: place.p(EYE), R: place.p([-EYE[0], EYE[1], EYE[2]]) };
J.ear = { L: place.p([3.2, 0.3, 3.5]), R: place.p([-3.2, 0.3, 3.5]) };
export const EYE_AXES = Object.fromEntries(SIDES.map((s) => { const [, y, z] = tiltEye().map((v) => place.n([side(s) * v[0], v[1], v[2]])); return [s, [cross(y, z), y, z]]; }));
export const TAIL = [[0.2, 3.2, 10.8], [2.6, 5.4, 8.2], [6.6, 6.6, 7.0], [11.0, 6.4, 8.4], [14.2, 5.8, 11.8], [14.8, 5.4, 15.6], [16.4, 5.2, 18.6]];
J.tail = tailPivots(TAIL);
const PLUME = [[0.2, -1.4, 30.2], [0.8, -0.8, 33.4], [3.0, 0.0, 35.4], [6.0, 0.5, 34.9], [8.8, 0.8, 34.8], [11.4, 0.9, 36.2], [12.6, 0.9, 38.6]];

// ---- skin weights ----------------------------------------------------------------------------------------------------

const torsoW = (p) => { const c = ss(12.8, 16.8, p[2]); return [['body', 1 - c], ['chest', c]]; };
const armCone = Object.fromEntries(SIDES.map((s) => [s, cone(J.shoulder[s], J.elbow[s], 2.2, 1.9)]));
const trunk = ell([5.0, 3.8, 5.0], [0, 0.4, 16.2]);
function armW(s, p) {
  const up = sub(J.wrist[s], J.elbow[s]); const f = pastBend(p, J.elbow[s], sub(J.elbow[s], J.shoulder[s]), up, 1.4); const h = ss(-0.9, 0.7, dot(sub(p, J.wrist[s]), unit(up)));
  return [[`arm${s}`, 1 - f], [`fore${s}`, f * (1 - h)], [`hand${s}`, f * h]];
}
function bodyW(p) {
  const s = p[0] > 0 ? 'L' : 'R'; const a = ss(-0.9, 1.4, trunk.d(...p) - Math.min(armCone[s].d(...p), Math.abs(p[0]) > 7.5 ? -2 : 9)) * Math.max(ss(4.2, 6.6, Math.abs(p[0])), ss(16.6, 15.4, p[2]) * ss(4.0, 5.2, Math.abs(p[0])));
  return [...scaleW(torsoW(p), 1 - a), ...scaleW(armW(s, p), a)];
}
function legW(p) {
  const s = p[0] >= 0 ? 'L' : 'R'; const o = s === 'L' ? 'R' : 'L'; const th = sub(J.knee[s], J.hip[s]); const t = dot(sub(p, J.hip[s]), th) / dot(th, th);
  const leg = ss(-0.15, 0.4, t) * ss(13.8, 11.4, p[2]); const shin = pastBend(p, J.knee[s], th, sub(J.ankle[s], J.knee[s]), 1.4); const foot = ss(4.0, 2.6, p[2]); const mid = 0.5 * ss(1.3, 0, Math.abs(p[0]));
  return [['body', 1 - leg], [`leg${s}`, leg * (1 - shin) * (1 - mid)], [`leg${o}`, leg * (1 - shin) * mid], [`shin${s}`, leg * shin * (1 - foot)], [`foot${s}`, leg * shin * foot]];
}
const shinW = (s) => (p) => { const f = ss(3.9, 2.5, p[2]); return [[`shin${s}`, 1 - f], [`foot${s}`, f]]; };
const plumeW = (u) => { const a = ss(0.02, 0.16, u); const b = ss(0.3, 0.55, u); const c = ss(0.6, 0.9, u); return [['head', 1 - a], ['pony1', a * (1 - b)], ['pony2', b * (1 - c)], ['pony3', c]]; };

// ---- the parts ---------------------------------------------------------------------------------------------------------

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS);
  const R = rng(733); const jit = (a) => (R() * 2 - 1) * a;
  const body = torso(S); arms(S, body, R, jit); fists(S); const lg = legs(S); armour(S, lg, jit); feet(S);
  const hd = head(S, R, jit); ears(S, R); ruff(S, body, hd, R, jit); plume(S, R, jit); tail(S, R, jit);
  return S.finish({ aoGain: 0.8, lift: 0.12, cull: 0.004 });
}

const THROAT = throat([3.3, 3.8, 3.2], place.p([0, -2.2, -2.9])); const THROAT_Z = place.p([0, -2, -4.0])[2];
function torso(S) {
  const f = field([-15, -7, 8.5], [15, 7.5, 24], 0.22);
  f.add(ell([4.9, 3.7, 3.7], [0, 0.3, 17.0])); f.add(ell([4.2, 3.5, 3.4], [0, 0.6, 12.4]), 2.4);
  f.add(both(ell([1.9, 2.3, 3.2], [3.7, 0.9, 16.6])), 1.2);
  f.add(cone([0, 0.6, 19.4], [0, -1.2, 22.4], 3.2, 3.0), 1.4);
  f.add(both(cone([1.2, 1.0, 20.2], [4.9, 0.6, 19.4], 1.8, 1.7)), 1.2);
  f.add(both(ell([2.4, 1.3, 1.7], [2.1, -2.3, 17.4])), 0.8);
  f.add(ell([3.2, 1.6, 2.8], [0, -1.9, 13.0]), 1.2);                                     // a soft puppy belly
  f.add(both(ell([1.9, 1.0, 1.9], [2.5, 3.2, 17.4])), 1.1);
  f.add(both(ell([2.3, 2.2, 2.2], [2.2, 1.9, 10.9])), 1.4);
  for (const s of SIDES) {
    const a = J.shoulder[s]; const b = J.elbow[s]; const w = J.wrist[s]; const k = side(s); const ax = unit(sub(b, a)); const fx = unit(sub(w, b)); const front = across([0, -0.4, 1], ax); const B = [front, cross(ax, front), ax];
    f.add(ell([2.5, 2.5, 2.6], add(a, [k * 0.3, -0.1, 0])), 0.2);
    f.add(cone(a, b, 2.1, 1.85), 0.7);
    f.add(ell([1.6, 1.7, 2.1], add(lerp3(a, b, 0.62), mul(front, 0.9)), B), 0.2);          // the biceps it is so proud of
    f.add(ell([1.5, 1.7, 2.3], add(lerp3(a, b, 0.55), mul(front, -0.8)), B), 0.3);
    f.add(cone(b, w, 2.1, 1.65), 0.5); f.add(ell([1.9, 1.9, 2.2], add(lerp3(b, w, 0.35), [k * 0.4, 0, 0])), 0.6);
  }
  f.sub(cone([0, 4.6, 11.5], [0, 4.6, 19.0], 0.35, 0.45), 1.1);
  f.sub(THROAT.prim, 0.4);                             // room behind the jaw, or the neck shows in the open mouth
  S.surface('torso', f, {
    tris: 3500, crease: 0.85, ao: 0.3,
    paint: (p, n, { cav, ridge }) => { if (THROAT.in(p) < 1.08) return { m: 'fur', s: 0.07 }; const belly = ss(3.4, 1.6, Math.abs(p[0])) * ss(0.2, -0.6, n[1]) * ss(17, 14.5, p[2]); return { m: 'fur', s: 0.76 - 0.95 * cav + 0.35 * (ridge - 0.3) + 0.14 * belly + 0.1 * Math.max(0, n[2]) - 0.08 * ss(0.1, 1, n[1]) - 0.24 * ss(0.1, -0.9, n[2]) }; },
    skin: bodyW,
  });
  // the stripe down the spine
  decal(S, 'spine stripe', f, { pts: Array.from({ length: 7 }, (_, i) => { const z = mix(19.4, 10.8, i / 6); return [0.35 * Math.sin((z - 11) * 0.8), 5, z]; }), w: 0.62, seg: 13, m: 'mark', s: 0.4, skin: torsoW, lift: 0.1 });
  for (const s of SIDES) [[14.6, 0], [13.6, 0.2]].forEach(([z, d], i) => decal(S, `flank ${s}${i}`, f, { pts: [[side(s) * 2.6, -3.4, z - 0.4], [side(s) * 3.6, -2.4, z + 0.2], [side(s) * (4.2 - d), -0.9, z + 0.6]], w: (t) => 0.2 * Math.sin(Math.PI * (0.1 + 0.8 * t)), seg: 6, m: 'mark', s: 0.7, skin: torsoW }));
  return f;
}

function arms(S, f, R, jit) {
  // shaggy fur hanging off the forearms and the backs of the upper arms
  const on = settleOn(f);
  for (const s of SIDES) {
    const e = J.elbow[s]; const w = J.wrist[s]; const a = J.shoulder[s]; const k = side(s); const fx = unit(sub(w, e)); const ax = unit(sub(e, a));
    const hang = (name, c, o, L, W, joint, down) => { const q = on(add(c, mul(o, 1.9))); const d1 = unit(add(across(down, q.n), mul(q.n, 0.35))); lockOf(S, name, { pts: [add(q.p, mul(q.n, -0.2)), add(q.p, mul(d1, L * 0.5)), add(add(q.p, mul(d1, L * 0.5)), mul(unit(add(down, mul(q.n, 0.1))), L * 0.55))], out: q.n, W, seg: 4, base: 0.72, tipS: 0.9, flank: 0.12, tone: jit(0.04), full: 0.25, spread: 1.1, skin: only(joint) }, R, 3); };
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) { const g = mix(-1.5, 1.5, i / 3) + (r % 2) * 0.25; const o1 = across([k, 0.35, -0.35], fx); const o2 = cross(fx, o1); hang(`shag ${s}${r}${i}`, lerp3(e, w, 0.0 + r * 0.32), add(mul(o1, Math.cos(g)), mul(o2, Math.sin(g))), 3.9 + jit(0.5) - 0.3 * r, 0.72, `fore${s}`, unit(add(mul(fx, -0.8), [k * 0.12, 0.05, -0.55]))); }
    for (let i = 0; i < 3; i++) hang(`arm shag ${s}${i}`, lerp3(a, e, 0.45 + 0.2 * i), across([0, 0.3 * (i - 1), -1], ax), 3.0 + jit(0.3), 0.75, `arm${s}`, unit([k * 0.35, 0.05, -1]));
    // tiger marks on the shoulders
    const n = unit([k * 0.7, -0.6, 0.55]); const c = add(a, mul(n, 2.6)); [-0.5, 0.5].forEach((d, i) => decal(S, `arm mark ${s}${i}`, f, { pts: [add(c, [k * 0.2, 0.6 + d, 0.5]), add(c, [k * 0.5, -0.1 + d, -0.2]), add(c, [k * 0.8, -0.6 + d, -1.0])], w: (t) => 0.22 * Math.sin(Math.PI * (0.1 + 0.8 * t)), seg: 5, m: 'mark', s: 0.75, skin: bodyW }));
  }
}

function fists(S) {
  // x to the thumb side (inwards, to the head), y along the forearm, z out of the back of the hand
  const fist = field([-3.4, -2.2, -3.0], [3.4, 5.2, 2.6], 0.14);
  fist.add(rbox([1.75, 1.5, 1.15], [0, 1.4, 0], 0.8)); fist.add(cone([0, -0.8, 0], [0, 0.6, 0], 1.6, 1.6), 0.5);
  for (let i = 0; i < 4; i++) {
    const x = 1.35 - i * 0.9; const y = 2.7 - Math.abs(i - 1.2) * 0.13;
    const q = [[x, y - 1.0, 0.75], [x, y, 0.8], [x, y + 0.85, -0.25], [x, y - 0.1, -1.45], [x, y - 1.2, -1.35]]; const r = [0.5, 0.66, 0.6, 0.56, 0.5];
    const g = field(fist.lo, fist.hi, fist.h); for (let j = 0; j < 4; j++) g.add(cone(q[j], q[j + 1], r[j], r[j + 1]), 0.12);
    for (let o = 0; o < fist.v.length; o++) { const a = fist.v[o]; const b = g.v[o]; const h = Math.max(0.14 - Math.abs(a - b), 0) / 0.14; fist.v[o] = Math.min(a, b) - h * h * 0.035; }
  }
  fist.add([cone([1.9, 0.7, -0.4], [2.0, 2.3, -1.3], 0.78, 0.68), cone([2.0, 2.3, -1.3], [0.55, 2.9, -2.0], 0.66, 0.52)], 0.2);
  for (const s of SIDES) {
    const y = unit(sub(J.wrist[s], J.elbow[s])); const z = across([side(s) * 0.62, 0.72, 0.1], y); const x = cross(y, z); const X = x[0] * side(s) < 0 ? x : mul(x, -1);
    S.surface(`fist ${s}`, fist, { tris: 820, place: placeAt(J.wrist[s], [X, y, z], 1.12), ao: 0.45, crease: 0.6, error: 0.03, skin: (p) => { const h = ss(-1.0, 0.4, dot(sub(p, J.wrist[s]), y)); return [[`fore${s}`, 1 - h], [`hand${s}`, h]]; }, paint: (p, n, { cav, ridge }) => ({ m: 'fur', s: 0.84 - 1.15 * cav + 0.15 * ridge - 0.1 * ss(0.3, -1, n[2]) }) });
  }
}

function legs(S) {
  const f = field([-13, -7, 1.8], [13, 6.5, 14], 0.23);
  f.add(ell([4.1, 3.4, 2.4], [0, 0.7, 11.6])); f.add(both(ell([2.2, 2.1, 2.1], [2.1, 2.0, 10.9])), 1.2);
  for (const s of SIDES) { const h = J.hip[s]; const k = J.knee[s]; const a = J.ankle[s]; f.add(cone(h, k, 2.9, 2.3), 1.0); f.add(cone(k, a, 2.15, 1.75), 0.8); f.add(ell([1.6, 1.6, 2.4], add(lerp3(h, k, 0.5), [side(s) * 0.3, -1.1, 0.5])), 0.6); }
  const under = (p) => { const s = p[0] > 0 ? 'L' : 'R'; const h = J.hip[s]; const k = J.knee[s]; const t = clamp((p[2] - k[2]) / (h[2] - k[2])); const c = lerp3(k, h, t); return p[2] < k[2] - 0.2 || (t < 0.8 && Math.abs(p[0]) - Math.abs(c[0]) > -0.4 + 1.4 * ss(0.5, 0.8, t)); };
  S.surface('legs', f, { tris: 900, ao: 0.4, skin: legW, paint: (p, n, { cav, ridge }) => (under(p) ? { m: 'bark', s: 0.28 } : { m: 'fur', s: 0.68 - 1.0 * cav + 0.3 * (ridge - 0.3) - 0.2 * ss(0.1, -0.9, n[2]) }) });
  return f;
}

/** Bark armour: chunky ochre plates stacked over the outside of the thigh, tips up, and slabs round the shin. */
function armour(S, f, jit) {
  const on = settleOn(f);
  for (const s of SIDES) {
    const h = J.hip[s]; const k = J.knee[s]; const a = J.ankle[s]; const m = side(s); const up = unit(sub(h, k)); const fwd = across([m * 0.15, -1, 0], up); const outw = across([m, 0, 0.5], up);
    const put = (i, u, g, L, W, liftK, spread, tone) => {
      const r = add(mul(fwd, Math.cos(g)), mul(outw, Math.sin(g))); const q = on(add(lerp3(k, h, u), mul(r, 3)));
      const dir = unit(add(add(across(up, q.n), mul(outw, spread)), mul(q.n, liftK)));
      plate(S, `thigh ${s}${i}`, { root: add(q.p, mul(q.n, 0.1)), dir, end: unit(add(dir, [0, 0, 0.35])), out: across(q.n, dir), L: L * (1 + jit(0.05)), W, T: 0.42, tone: tone + jit(0.07), lit: 0.64, flip: i % 2 ? 1 : -1, base: 0.85, waist: 0.4, tip: 1.9, seg: 5, skin: only(`leg${s}`) });
    };
    [[0.5, 0.3, 3.6, 1.35, 0.18, 0.05, 0.1], [0.46, 1.05, 4.2, 1.45, 0.2, 0.1, -0.02], [0.42, 1.85, 4.0, 1.4, 0.2, 0.1, 0.12], [0.36, 2.6, 3.4, 1.3, 0.2, 0.05, -0.06],
      [0.14, 0.0, 3.8, 1.4, 0.24, 0.12, -0.08], [0.12, 0.7, 4.6, 1.5, 0.28, 0.22, 0.12], [0.08, 1.45, 5.2, 1.55, 0.3, 0.3, -0.02], [0.05, 2.2, 4.4, 1.45, 0.26, 0.2, 0.1],
      [-0.14, 0.4, 3.6, 1.35, 0.3, 0.25, 0.04], [-0.16, 1.15, 4.6, 1.4, 0.34, 0.4, -0.08]].forEach((q, i) => put(i, ...q));
    const ax = unit(sub(k, a)); const c0 = add(a, [0, 0.1, -1.0]); const saw = (t) => { const x = t * 3.2; return x - Math.floor(x); };
    S.sweep(`greave ${s}`, { pts: [c0, lerp3(c0, k, 0.35), lerp3(c0, k, 0.7), lerp3(c0, k, 1.02)], seg: 12, sides: 14, up: [0, -1, 0], caps: false, ao: 0.6, width: (t) => 2.15 + 0.4 * t + 0.32 * (1 - saw(t)), paint: ({ t, a: g }) => ({ m: 'bark', s: 0.6 - 0.36 * saw(t) + 0.1 * Math.sin(g * 5 + t * 9) }), skin: shinW(s) });
    for (let i = 0; i < 7; i++) { const g = ((i + 0.5) / 7) * Math.PI * 2; const r = [Math.sin(g), -Math.cos(g), 0]; const out = across(r, ax); const dir = unit(add(ax, mul(out, 0.12))); plate(S, `shin ${s}${i}`, { root: add(lerp3(a, k, 0.1 + 0.2 * (i % 2)), mul(out, 2.3)), dir, out: across(out, dir), L: 3.4 + (i % 2) * 0.4, W: 1.35, T: 0.4, tone: (i % 2 ? 0.1 : -0.05) + jit(0.06), lit: 0.58, base: 0.85, tip: 2.4, flip: i % 2 ? 1 : -1, seg: 4, skin: only(`shin${s}`) }); }
  }
}

function feet(S) {
  const foot = field([-4.6, -7.4, -0.6], [4.6, 4, 4.4], 0.17);
  foot.add(cone([0, 0.3, 3.0], [0, 0.4, 2.0], 1.75, 1.9)); foot.add(ell([2.0, 1.9, 1.35], [0, 1.2, 1.25]), 0.7); foot.add(ell([2.7, 2.4, 1.45], [0, -1.6, 1.45]), 0.9);
  for (const x of [-1.75, 0, 1.75]) foot.add(cone([x * 0.8, -1.9, 1.7], [x * 1.05, -3.6 + 0.16 * x * x, 1.2], 1.0, 1.02), 0.14);
  foot.sub(rbox([6, 9, 3], [0, 0, -3], 0.05), 0.2);
  for (const s of SIDES) {
    const a = J.ankle[s]; const t = side(s) * 20 * DEG; const pl = placeAt([a[0], a[1] - 0.2, 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]);
    S.surface(`foot ${s}`, foot, { tris: 460, place: pl, crease: 0.7, ao: 0.55, skin: shinW(s), paint: (p, n, { cav, ridge }) => ({ m: 'paw', s: 0.66 - 0.9 * cav + 0.22 * ridge + 0.12 * n[2] }) });
    [-1.75, 0, 1.75].forEach((x, i) => { const y = -4.1 + 0.16 * x * x; S.sweep(`toe claw ${s}${i}`, { pts: [[x * 1.05, y + 0.3, 1.45], [x * 1.12, y - 0.9, 1.35], [x * 1.16, y - 1.9, 0.12]].map((p) => pl.p(p)), seg: 4, sides: 6, up: pl.n([0, 0, 1]), caps: false, ao: 0.3, width: (u) => 0.62 * (1 - u ** 1.9) + 0.03, paint: ({ t: u, top }) => ({ m: 'claw', s: 0.5 + 0.2 * u + 0.4 * Math.max(0, top) }), skin: only(`foot${s}`) }); });
  }
}

const mouthZ = (x) => -2.55 + 0.045 * x * x;
const gap = (x) => 0.62 * ss(-0.2, 0.9, x) * ss(2.75, 2.0, x);                // the lips part on its left side only
function head(S, R, jit) {
  const M = both; const f = field([-6, -7.5, -5], [6, 6, 6], 0.13);
  f.add(ell([3.85, 3.6, 3.4], [0, 0.6, 0.9])); f.add(cone([0, 0.2, 2.0], [0, 0.7, 3.6], 2.9, 2.0), 1.2);
  f.add(M(ell([1.85, 2.0, 1.8], [2.3, -1.0, -1.5])), 0.9);
  f.add(cone([0, -1.5, -1.45], [0, -3.75, -1.7], 1.9, 1.25), 1.1); f.add(M(ell([0.95, 0.95, 0.78], [0.82, -3.95, -1.95])), 0.35);
  f.add(M(cone([1.1, -3.8, -2.0], [2.8, -1.8, -1.75], 0.55, 0.75)), 0.5); f.add(cone([0, -1.8, 0.6], [0, -4.1, -0.85], 0.95, 0.75), 0.8);
  f.add(M(cone([0.42, -3.35, 0.02], [2.1, -2.95, 0.75], 0.46, 0.62)), 0.5); f.add(M(cone([2.1, -2.95, 0.75], [3.4, -1.6, 1.6], 0.62, 0.32)), 0.5);
  f.add(M(ell([1.0, 0.8, 0.5], [2.5, -2.3, -1.15])), 0.6);
  f.sub(M(ell([1.2, 0.9, 0.42], [1.95, -3.6, -0.5], tiltEye())), 0.16);
  f.add(M(cone([2.75, -1.1, -2.4], [3.0, 0.2, -2.3], 0.85, 0.95)), 0.4);
  const mouth = mouthOf(f, { lipZ: mouthZ, xc: 2.3, yc: -2.35, yb: -0.7, up: (x) => 0.32 * gap(x), down: (x) => 0.5 * gap(x), deep: 1.25 }); const whole = field(f.lo, f.hi, f.h); whole.v.set(f.v); mouth.carve();
  S.surface('head', f, {
    place, whole: true, skin: only('head'), tris: 2500, crease: 0.7, error: 0.03, colour: 1.1, ao: 0.5,
    paint: (p, n, { cav, ridge }) => {
      const x = Math.abs(p[0]); const T = tiltEye(); const q = [x - EYE[0], p[1] - EYE[1], p[2] - EYE[2]];
      const e = Math.hypot(dot(T[0], q) / 1.34, dot(T[1], q) / 1.5, (dot(T[2], q) - 0.04) / 0.5); if (e < 1) return { m: 'ink', s: 0.6 };
      const inner = mouth.inside(p, n); if (inner) return inner;
      const vee = ss(0.75, 0.2, Math.abs(p[2] - (0.75 + (x - 1.4) * 0.5))) * ss(4.2, 3.0, x) * ss(0.4, 0.9, x) * ss(-0.5, -1.4, p[1]); const muz = ss(-2.3, -3.4, p[1]);
      return { m: 'fur', s: 0.78 - 0.9 * cav + 0.2 * (ridge - 0.3) + 0.14 * vee + 0.12 * muz - 0.08 * ss(-0.5, 1.6, p[1]) - 0.24 * ss(1.35, 1.0, e) };
    },
  });
  const nf = field([-1.7, -6.4, -2.2], [1.7, -3.4, 0.4], 0.1); nf.add(ell([1.0, 0.62, 0.52], [0, -4.8, -1.0])); nf.add(ell([0.5, 0.5, 0.42], [0, -4.85, -1.3]), 0.3); nf.sub(both(ell([0.2, 0.35, 0.15], [0.48, -5.35, -1.1])), 0.08);
  S.surface('nose', nf, { place, skin: only('head'), tris: 150, ao: 0.2, crease: 0.4, paint: (p, n) => ({ m: 'nose', s: 0.25 + 0.75 * ss(0.35, 0.95, n[2]) }) });
  mouth.finish(S, { place, tris: 480, tone: 0.86, strips: true, chin: [[cone([0, 0.2, -3.0], [0, -3.0, -3.1], 1.5, 1.05), 0.3], [ell([1.2, 0.8, 0.7], [0, -3.55, -3.15]), 0.4]] });
  // clenched teeth along both lips, bared on its left where the lips part, and a fang at either corner
  const row = (name, joint, dz, h) => { const pts = Array.from({ length: 13 }, (_, i) => { const q = i / 12; const [x, y] = mouth.lipAt(mix(-70, 70, q) * DEG, mix(0.66, 0.3, ss(0.45, 0.6, q))); return place.p([x, y, mouthZ(x) + dz]); }); S.sweep(name, { pts, seg: 22, sides: 6, up: place.n([0, 0, 1]), whole: true, ao: 0.15, width: () => 0.17, thick: h * HEAD.k, paint: ({ t }) => ({ m: 'bone', s: 0.98 - 0.75 * ss(0.84, 1, Math.abs(((t * 11) % 1) * 2 - 1)) }), skin: only(joint) }); };
  row('teeth', 'head', 0.1, 0.27); row('lower teeth', 'jaw', -0.38, 0.25);
  for (const m of [1, -1]) for (const [top, th, L] of [[true, 38, 0.88], [false, 27, 0.5]]) { const bare = m > 0 && top; const [x, y] = mouth.lipAt(th * m * DEG, bare ? 0.2 : 0.7); const e = top ? -1 : 1; const z = mouthZ(x) + (top ? 0.05 : -0.35); S.sweep(`fang ${m}${top}`, { pts: [[x, y, z], [x, y - 0.04, z + e * L * 0.6], [x, y, z + e * L]].map((p) => place.p(p)), seg: 3, sides: 6, up: place.n([0, -1, 0]), caps: false, whole: true, ao: 0.1, width: (t) => 0.27 * (1 - t ** 1.5) + 0.02, paint: () => ({ m: 'bone', s: 0.98 }), skin: only(top ? 'head' : 'jaw') }); }
  for (const m of [1, -1]) decal(S, `smirk ${m}`, whole, { pts: [[2.05 * m, -3.0, mouthZ(2.05)], [2.65 * m, -2.7, mouthZ(2.65) + 0.05], [3.3 * m, -2.0, mouthZ(3.3) + 0.12]], w: (t) => 0.1 * (1 - 0.8 * t), seg: 6, m: 'ink', s: 0.6, place, skin: only('head'), ao: 0, lift: 0.05 });
  for (const s of SIDES) {
    const e = field([0.3, -5, -1.7], [3.6, -1.9, 0.8], 0.08); e.add(ell([1.06, 0.46, 0.4], EYE, tiltEye())); const T = tiltEye();
    S.surface(`eye ${s}`, e, { place: s === 'L' ? place : placeR, skin: only(`eye${s}`), tris: 150, ao: 0, paint: (p) => { const q = [p[0] - EYE[0], p[1] - EYE[1], p[2] - EYE[2]]; const u = dot(T[0], q); const v = dot(T[2], q); const d = Math.hypot(u + 0.25, v - 0.05); return d < 0.2 ? { m: 'ink', s: 0 } : d < 0.46 ? { m: 'iris', s: 0.85 - 0.6 * ss(-0.1, 0.35, v) } : { m: 'eye', s: 0.96 - 0.4 * ss(0.1, 0.4, v), glow: 0.1 }; } });
  }
  for (const m of [1, -1]) decal(S, `brow ${m}`, f, { pts: [[0.4 * m, -4.0, -0.42], [1.15 * m, -3.75, -0.06], [2.1 * m, -3.45, 0.38], [3.2 * m, -2.4, 1.0]], w: (t) => 0.33 * (1 - 0.72 * t ** 2) * (0.6 + 0.4 * ss(0, 0.2, t)), seg: 10, m: 'ink', s: 0.7, place, skin: only('head'), ao: 0, lift: 0.07 });
  // the arrow, the stripes beside it, the marks on the cheeks, and the second arrow behind
  const mk = { m: 'mark', place, skin: only('head'), ao: 0.3, lift: 0.08 };
  decal(S, 'arrow shaft', f, { ...mk, pts: [[0, -1.2, 4.6], [0, -2.0, 3.5], [0, -2.7, 2.4], [0, -2.8, 1.75]], w: (t) => 0.62 + 0.12 * t, seg: 7, s: 0.55 });
  decal(S, 'arrow head', f, { ...mk, across: 4, pts: [[0, -2.8, 2.0], [0, -3.2, 1.05], [0, -3.8, 0.1]], w: (t) => 1.65 * (1 - t) + 0.03, seg: 8, line: true, s: 0.5 });
  const dash = (name, pts, w) => decal(S, name, f, { ...mk, pts, w: (t) => w * Math.sin(Math.PI * (0.1 + 0.8 * t)), seg: 6, s: 0.6 });
  for (const m of [1, -1]) {
    dash(`stripe a ${m}`, [[1.35 * m, -1.4, 4.2], [1.7 * m, -2.0, 3.2], [1.9 * m, -2.4, 2.3]], 0.24); dash(`stripe b ${m}`, [[2.3 * m, -0.9, 3.6], [2.6 * m, -1.6, 2.7], [2.7 * m, -2.0, 2.0]], 0.22);
    dash(`cheek mark a ${m}`, [[3.5 * m, -1.7, 0.2], [3.7 * m, -1.8, -0.9], [3.2 * m, -2.4, -1.9]], 0.34); dash(`cheek mark b ${m}`, [[4.0 * m, -0.6, -1.5], [3.5 * m, -1.5, -2.2], [2.9 * m, -2.2, -2.6]], 0.24);
  }
  decal(S, 'back shaft', f, { ...mk, pts: [[0, 2.2, 4.2], [0, 3.6, 2.8], [0, 4.1, 1.5]], w: 0.6, seg: 6, s: 0.5 });
  decal(S, 'back arrow', f, { ...mk, across: 4, pts: [[0, 4.1, 1.7], [0, 4.3, 0.6], [0, 4.0, -0.5]], w: (t) => 1.6 * (1 - t) + 0.05, seg: 7, line: true, s: 0.5 });
  // cheek fur
  const H = (p) => place.p(p); const D = (v) => place.n(unit(v));
  for (const m of [1, -1]) [[3.6, -0.5, -0.2, 1, 0.5, -0.35, 2.4], [3.55, -0.7, -1.2, 1, 0.4, -0.55, 2.7], [3.35, -0.9, -2.2, 0.85, 0.35, -0.85, 2.6], [3.2, -0.9, -3.0, 0.6, 0.15, -1, 2.5], [1.3, -2.2, -4.0, 0.25, 0.3, -1, 2.0]].forEach(([x, y, z, dx, dy, dz, L], i) => { const l = L * (1 + jit(0.08)); const a = H([x * m, y, z]); const b = add(a, mul(D([dx * m, dy, dz]), l * 0.55)); lockOf(S, `cheek ${m}.${i}`, { pts: [a, b, add(b, mul(D([dx * m * 0.6, dy + 0.35, dz - 0.35]), l * 0.6))], out: D([m * 0.55, -1, 0.1]), W: 0.98, seg: 4, base: 0.68, tipS: 0.9, flank: 0.17, tone: -0.03 * (i % 2), full: 0.3, skin: only(i > 3 ? 'jaw' : 'head') }, R, 3); });
  return f;
}

/** Folded ears: a flap that rises off the crown, folds over and hangs beside the face, pink inside. */
function ears(S, R) {
  for (const s of SIDES) {
    const k = side(s); const P = [[1.9, 0.5, 3.0], [3.2, 0.2, 3.25], [4.35, -0.2, 2.2], [4.85, -0.7, 0.4], [4.9, -1.1, -1.9]].map(([x, y, z]) => place.p([x * k, y, z]));
    const up = (t) => place.n(unit([k * mix(0.1, 0.8, ss(0.1, 0.6, t)), mix(-0.25, -0.75, ss(0.2, 0.7, t)), mix(1, 0.15, ss(0.15, 0.65, t))]));
    S.sweep(`ear ${s}`, { pts: P, seg: 11, sides: 8, up, round: 0.5, ao: 0.4, width: (t) => 2.1 * (0.5 + 0.5 * ss(0.05, 0.5, t)) * (1 - 0.86 * ss(0.55, 1, t)), thick: (t, a) => (a > 0 ? 0.5 : 0.22) * (1 - 0.5 * t), paint: ({ top, side: x, t }) => (top < -0.2 && Math.abs(x) < 0.85 ? { m: 'pink', s: 0.6 } : { m: 'fur', s: 0.8 - 0.2 * Math.abs(x) - 0.12 * ss(0.4, 1, t) + 0.08 * Math.sin(x * 6 + t * 9) }), skin: (p, { t }) => { const w = ss(0.02, 0.3, t); return [['head', 1 - w], [`ear${s}`, w]]; } });
    for (let i = 0; i < 4; i++) { const u = 0.55 + 0.14 * i; const c = spline(P, u); const o = up(u); const d = unit([k * 0.15, (i % 2 ? -0.35 : 0.45), -1]); lockOf(S, `ear fur ${s}${i}`, { pts: [add(c, mul(o, 0.3)), add(c, add(mul(o, 0.5), mul(d, 1.2))), add(c, add(mul(o, 0.2), mul(d, 2.5)))], out: o, W: 0.72, seg: 3, base: 0.7, tipS: 0.88, flank: 0.15, skin: only(`ear${s}`) }, R, 2); }
  }
}

function ruff(S, f, hd, R, jit) {
  const on = settleOn(f);
  const tuft = (name, p, down, L, W, opt = {}, n = 3) => { const q = on(p); const flow = across(down, q.n); const l = L * (1 + jit(0.14)); const a = on(add(q.p, mul(flow, l * 0.45))); const b = on(add(a.p, mul(across(flow, a.n), l * 0.55))); lockOf(S, name, { pts: [add(q.p, mul(q.n, -0.15)), add(a.p, mul(a.n, 0.42)), add(b.p, mul(b.n, 0.5))], out: (t, c) => add(f.grad(...c, 0.8), [0, 0, 0.1]), W: W * (1 + jit(0.12)), seg: 4, base: 0.7, tipS: 0.92, flank: 0.16, tone: jit(0.05), full: 0.3, skin: bodyW, ...opt, dark: (v) => THROAT.in(v) < 1.2 && v[2] > THROAT_Z - (v[1] > THROAT.at[1] + 1.4 ? 1.8 : 0) }, R, n); };
  [[16.6, 2, 0.4, 2.7], [17.7, 3, 1.4, 2.9], [18.7, 5, 2.8, 3.0], [19.8, 6, 3.8, 3.0]].forEach(([z, n, half, L], r) => { for (let i = 0; i < n; i++) { const u = (i / (n - 1)) * 2 - 1; tuft(`vee ${r}.${i}`, [u * half, -4, z + 0.5 * Math.abs(u)], [-u * 0.45, -0.1, -1], L, 0.85, { tone: 0.08 + jit(0.04) - 0.03 * r }); } });
  [[18.4, 6, 4.2, 2.8], [19.6, 7, 4.6, 2.9], [20.8, 6, 3.6, 2.9]].forEach(([z, n, half, L], r) => { for (let i = 0; i < n; i++) { const u = (i / (n - 1)) * 2 - 1; const x = u * half; tuft(`mantle ${r}.${i}`, [x + jit(0.2), 4.6 - 0.12 * x * x, z - 0.5 * u * u], [u * 0.35, 0.2, -1], L, 0.92, { base: 0.62, tipS: 0.85 }, 2); } });
  for (const m of [1, -1]) for (let i = 0; i < 5; i++) { const a = mix(-62, 62, i / 4) * DEG; tuft(`collar ${m}.${i}`, [m * (3.6 + 0.6 * Math.cos(a)), 0.2 + Math.sin(a) * 2.8, 20.4], [m * 0.9, Math.sin(a) * 0.5, -0.75], 2.9, 0.9, { base: 0.64, tipS: 0.88 }, 2); }
  for (const [r, [z, n, half]] of [[-1.6, 5, 2.9], [0.0, 5, 3.4]].entries()) for (let i = 0; i < n; i++) { const u = (i / (n - 1)) * 2 - 1; const x = u * half; if (Math.abs(x) < 0.5 && r === 1) continue; const y = 0.6 + 3.55 * Math.sqrt(Math.max(0.05, 1 - (x / 3.95) ** 2 - ((z - 0.9) / 3.7) ** 2)); const p = place.p([x, y - 0.2, z]); const q = add(p, mul(unit([u * 0.25, 0.5, -1]), 1.9)); lockOf(S, `nape ${r}.${i}`, { pts: [p, q, add(q, mul(unit([u * 0.35, 0.28, -1]), 2.0))], out: place.n(unit([x * 0.3, 1, 0.1 * z])), W: 1.05, seg: 4, base: 0.64, tipS: 0.84, flank: 0.15, tone: jit(0.05), full: 0.3, skin: (v, { t }) => [['head', 1 - 0.5 * t], ['chest', 0.5 * t]] }, R, 2); }
  const rib = [[0, 4.15, 0.1], [0, 4.7, -1.4]].map((p) => place.p(p)).concat([21.4, 20.0, 18.6, 17.2].map((z) => { const q = on([0.35 * Math.sin((z - 11) * 0.8), 6, z]); return add(q.p, mul(q.n, mix(0.2, 0.95, ss(17.4, 19.6, z)))); }));
  strand(S, 'nape stripe', { pts: rib, out: [0, 1, 0.25], W: 0.76, seg: 11, base: 0.5, tipS: 0.42, flank: 0.08, full: 0.02, thick: 0.18, soft: 0.5, m: 'mark', skin: (p) => { const h = ss(20.0, 22.6, p[2]); return [['head', h], ...scaleW(torsoW(p), 1 - h)]; } });
  void hd;
}

function plume(S, R, jit) {
  const at = place.p([0, 0.6, 4.4]);
  S.sweep('tie', { pts: [add(at, [0, 0, -0.5]), add(at, [0.05, 0, 0.3]), add(at, [0.1, 0, 1.0])], seg: 4, sides: 12, up: [0, -1, 0], width: (t) => 1.75 + 0.25 * Math.sin(Math.PI * t), paint: ({ t, a }) => ({ m: 'tie', s: 0.6 + 0.25 * Math.sin(a * 9 + t * 8) }), skin: only('head'), ao: 0.5 });
  stream(S, 'plume', {
    path: PLUME, radii: [1.4, 4.0, 3.7, 2.8, 2.0, 1.4, 0.4], rows: 7, per: 9, flow: 0.38, W: 1.3, R, from: 0.0, to: 0.66, skin: (p, u) => plumeW(u), core: () => ({ m: 'hair', s: 0.34 }),
    style: (u, c, a, i) => ({ m: 'hair', base: 0.38 + 0.1 * (i % 2), tipS: 0.72 + 0.16 * (i % 3 === 0 ? 1 : 0), tone: (i % 2 ? 0.1 : -0.1) + jit(0.06), lift: 0.35 + 0.9 * R(), swirl: 0.9, flank: 0.36, thick: 0.5, W: 0.95 + 0.35 * R() }),
  });
  // the loose curls: one on the front of the billow, and tendrils that let go of it all round
  curl(S, 'curl b', { c: [3.6, -3.4, 33.8], x: [1, 0.1, 0], y: [0, -0.1, 1], r: 1.25, r1: 0.25, turns: 1.3, a0: 190, dir: -1, w: 0.46, w1: 0.2, seg: 14, m: 'hair', s: 0.62, skin: () => plumeW(0.42) });
  [[0.94, [[0.6, 0, 1.6], [1.6, 0, 3.0], [3.0, 0, 3.0], [3.5, 0, 1.9], [2.8, 0, 1.4]], 0.8], [0.8, [[1.6, 0, 0.4], [3.6, 0, 0.9], [5.4, 0, 0.4], [6.0, 0, -0.6]], 0.65], [0.7, [[1.2, 0, -1.6], [2.4, 0, -3.2], [2.0, 0, -4.8], [0.6, 0, -4.8], [0.6, 0, -3.8]], 0.7], [0.64, [[1.8, 0, -1.4], [3.6, 0, -2.4], [5.2, 0, -2.2], [5.8, 0, -1.4]], 0.5], [0.3, [[-1.8, 0, 2.6], [-1.6, 0, 4.6], [-0.4, 0, 5.4], [0.6, 0, 4.9]], 0.55], [0.14, [[-3.0, 0, 2.0], [-4.4, 0, 3.8], [-4.2, 0, 5.4], [-3.2, 0, 5.8]], 0.5], [0.5, [[0.4, 0, 2.6], [1.4, 0, 4.4], [2.8, 0, 4.6], [3.2, 0, 3.8]], 0.5]].forEach(([u, q, W], i) => {
    const c = spline(PLUME, u); wisp(S, `tendril ${i}`, { pts: [c, ...q.map((p) => add(c, [p[0], (i % 2 ? 0.6 : -0.6), p[2]]))], out: [0, -1, 0.2], W: W * 1.2, m: 'hair', base: 0.5, tipS: 0.62, flank: 0.2, thick: 0.9, seg: 10, full: 0.3, skin: () => plumeW(Math.min(1, u + 0.05)) });
  });
}

function tail(S, R, jit) {
  stream(S, 'tail', {
    path: TAIL, radii: [1.4, 2.6, 3.5, 3.6, 2.7, 1.5, 0.3], rows: 8, per: 8, flow: 0.3, W: 1.25, R, from: 0.02, to: 0.76, core: (t, a) => ({ m: t > 0.8 || Math.sin(a) > 0.4 ? 'mark' : 'fur', s: 0.5 }),
    style: (u, c) => { const grey = c > 0.5 || u > 0.7; return { m: grey ? 'mark' : 'fur', base: grey ? 0.5 : 0.58, tipS: grey ? 0.72 : 0.94, lift: grey ? 0.35 : 1.1, tone: jit(0.07) }; }, y: [0, 1, 0],
  });
  const c = spline(TAIL, 0.84); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; const o = [Math.cos(a), Math.sin(a), 0]; strand(S, `tail tip ${i}`, { pts: [add(c, mul(o, 1.2)), add(spline(TAIL, 0.94), mul(o, 0.8)), add(spline(TAIL, 1), mul(o, 0.3)), add(spline(TAIL, 1), [1.4, 0, 0.9])], out: o, W: 0.95, seg: 5, m: 'mark', base: 0.45, tipS: 0.2, full: 0.25, skin: () => tailW(1) }); }
}

export default { build, J, HEAD };
