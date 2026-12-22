// Vespera (legendary, the Mind of the trio): a slender violet cat that never touches what it moves. It has no arms: four
// gauntleted hands float round it, each through its own gold halo.
//
// From the sprite: a broad violet head on a thin neck, tall ears and a second pair of fins under them, both dipped in
// pink; slanted magenta eyes under heavy lids, a gold star-shaped sigil on the brow; a plum breastplate with two upswept
// shoulder flares, gold at the neckline, a pink diamond in the breastbone; a narrow waist; a plum loincloth plate; full
// thighs with a glowing pink mark, plum knee guards, gold anklets, long cat's feet; a short thick tail hooking up to its
// left. It hovers: the art's feet dangle, toes down (GROUND is a little under them).
import { DEG, across, add, both, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { chainW, pastBend } from './lib/parts.mjs';

const RAMPS = {
  skin: [[0, '#1a0f38'], [0.18, '#2c2060'], [0.38, '#493b8a'], [0.55, '#6259b0'], [0.72, '#7c78d2'], [0.88, '#a79ae6'], [1, '#d3c6ff']],
  plum: [[0, '#120a1e'], [0.25, '#2b1e3c'], [0.48, '#47345c'], [0.7, '#6c5482'], [0.88, '#9a78b0'], [1, '#caa6dc']],
  gold: [[0, '#4a2606'], [0.32, '#a0691a'], [0.62, '#e6ae30'], [0.86, '#fbd75c'], [1, '#fff0a8']],
  pink: [[0, '#4c0c62'], [0.35, '#a82cc8'], [0.68, '#ec62f0'], [1, '#ffd2ff']],
  ink: [[0, '#0a0518'], [1, '#241448']],
};
export const GROUND = -1.6;

const mir = (p) => [-p[0], p[1], p[2]];
const LR = (p) => ({ L: p, R: mir(p) });
export const J = {
  hip: LR([2.9, 0.4, 16.4]), knee: LR([4.1, -1.9, 10.6]), hock: LR([4.1, 1.7, 6.6]),
  body: [0, 0.6, 17.4], chest: [0, 0.4, 21.6], neck: [0, 0.4, 27.2], head: [0, 0.3, 29.6],
  core: [0, -3.7, 24.4],
};
export const HEAD = { at: [0, -0.5, 33.0], pitch: 0, k: 1.14 };
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
const headPlace = placeAt(HEAD.at, HB, HEAD.k);
J.eye = LR(headPlace.p([1.85, -2.85, -0.8]));
J.ear = LR(headPlace.p([2.8, 0.5, 2.4]));
J.fin = LR(headPlace.p([3.4, 0.6, -0.9]));
J.sigil = headPlace.p([0, -3.35, 1.6]);
export const TAIL = [[0, 1.6, 16.4], [0.6, 4.6, 14.2], [2.9, 6.6, 12.2], [5.6, 6.8, 12.8], [7.4, 6.2, 14.8], [7.6, 5.6, 17.0], [6.5, 5.2, 18.9]];
export const TAIL_JOINTS = 6;
J.tail = Array.from({ length: TAIL_JOINTS }, (_, i) => spline(TAIL, (i / TAIL_JOINTS) * 0.92));

/** The floating arms, left side: the halo's centre, the way the forearm points, the back of the hand. */
export const ARMS = {
  U: { c: [12.4, -1.2, 28.6], dir: unit([0.84, -0.42, 0.36]), bend: 24, up: [0, -0.75, 0.7] },
  L: { c: [12.4, -1.2, 16.8], dir: unit([0.84, -0.42, -0.38]), bend: 12, up: [0, -0.8, 0.6] },
};
/** An arm's own frame: x to the thumb, y out of the back of the hand, z along the forearm. */
export const armFrame = (w) => { const a = ARMS[w]; const z = a.dir; const y = across(a.up, z); return [cross(y, z), y, z]; };
const WRIST = 2.5;
for (const w of ['U', 'L']) {
  const [, , z] = armFrame(w);
  J[`halo${w}`] = LR(ARMS[w].c);
  J[`claw${w}`] = LR(add(ARMS[w].c, mul(z, WRIST + 2.5)));
}

const RIGHT = placeAt([0, 0, 0], [[-1, 0, 0], [0, 1, 0], [0, 0, 1]]);
const then = (A, B) => ({ p: (v) => B.p(A.p(v)), n: (v) => B.n(A.n(v)), mirrored: A.mirrored !== B.mirrored });
const swap = (s, w) => (s === 'R' ? w.map(([j, x]) => [j.replace(/L$/, 'R'), x]) : w);

// ---- weights ----------------------------------------------------------------------------------------------------------
const torsoW = (p) => { const c = ss(18.6, 22.6, p[2]); const h = ss(26.8, 29.6, p[2]); return [['body', 1 - c], ['chest', c * (1 - h)], ['head', c * h]]; };
function bodyW(p) {
  const s = p[0] >= 0 ? 'L' : 'R'; const o = s === 'L' ? 'R' : 'L';
  const th = sub(J.knee[s], J.hip[s]);
  const t = dot(sub(p, J.hip[s]), th) / dot(th, th);
  const leg = ss(-0.25, 0.4, t) * ss(18.4, 15.4, p[2]);
  if (leg <= 0) return torsoW(p);
  const sh = sub(J.hock[s], J.knee[s]);
  const shin = pastBend(p, J.knee[s], th, sh, 1.3);
  const foot = pastBend(p, J.hock[s], sh, [0, -0.3, -1], 0.9) * ss(8.6, 7.2, p[2]);
  const mid = 0.5 * ss(1.0, 0, Math.abs(p[0]));
  return [...torsoW(p).map(([j, w]) => [j, w * (1 - leg)]), [`leg${s}`, leg * (1 - shin) * (1 - mid)], [`leg${o}`, leg * (1 - shin) * mid], [`shin${s}`, leg * shin * (1 - foot)], [`foot${s}`, leg * shin * foot]];
}
const tailW = (u) => chainW('tail', TAIL_JOINTS, 'body', u);

export function build() {
  const S = sculpture(RAMPS);
  body(S); feet(S); armour(S); tail(S); head(S); ears(S); hands(S);
  return S.finish({ aoGain: 0.8, lift: 0.18, cull: 0.004 });
}

function body(S) {
  const f = field([-8, -6, 4.6], [8, 6.6, 31.4], 0.21);
  f.add(ell([3.5, 2.6, 3.6], [0, 0.4, 24.0]));
  f.add(cone([0, 0.5, 21.6], [0, 0.5, 18.2], 2.15, 2.3), 1.6);                         // the waist
  f.add(cone([0, 0.5, 26.4], [0, -0.1, 31.0], 1.5, 1.35), 0.9);                          // the neck
  f.add(both(cone([0.7, -0.9, 27.4], [1.1, -0.2, 31.0], 0.42, 0.4)), 0.35);              // its cords
  f.add(ell([3.4, 2.6, 2.8], [0, 0.6, 16.6]), 1.8);
  for (const s of ['L', 'R']) {
    const k = s === 'L' ? 1 : -1; const h = J.hip[s]; const n = J.knee[s]; const a = J.hock[s];
    f.add(cone(add(h, [k * 0.4, 0.1, -0.6]), lerp3(h, n, 0.82), 2.75, 1.6), 0.9);        // a full thigh
    f.add(ell([2.1, 2.3, 3.6], add(h, [k * 0.9, 0.3, -1.0])), 1.0);
    f.add(ell([1.5, 1.5, 3.0], add(lerp3(h, n, 0.5), [k * 0.2, -1.5, 0])), 0.9);
    f.add(cone(n, a, 1.45, 0.98), 0.7);
    f.add(ell([1.15, 1.25, 1.7], add(lerp3(n, a, 0.4), [0, 1.0, -0.2])), 0.7);           // the calf
    f.add(cone(a, add(a, [0, -0.15, -0.3]), 1.0, 0.95), 0.4);
  }
  f.add(cone([0, -1.9, 21.5], [0, -1.9, 18.6], 0.35, 0.45), 0.8);
  f.sub(cone([0, 3.35, 26], [0, 3.05, 17.5], 0.28, 0.34), 0.9);                          // the line of the spine
  f.sub(both(cone([1.5, -2.35, 20.8], [2.3, -2.2, 17.6], 0.2, 0.25)), 0.8);
  S.surface('body', f, {
    tris: 5800, crease: 1.1, ao: 0.5,
    paint: (p, n, { cav, ridge }) => {
      const x = Math.abs(p[0]);
      const lit = 0.14 * ss(-0.2, 0.8, n[2]) + 0.14 * ss(0, -0.9, n[1]) * ss(8, 13, p[2]) * ss(19, 17, p[2]);
      return { m: 'skin', s: 0.64 + lit - 0.8 * cav + 0.12 * ridge - 0.2 * ss(26.4, 28.4, p[2]) - 0.2 * ss(9.6, 7.0, p[2]) - 0.16 * ss(0.3, -0.7, n[2]) - 0.12 * ss(2.2, 0.6, x) * ss(18, 14, p[2]) };
    },
    skin: bodyW,
  });
  // the marks on the thighs: a lens of light let into the skin
  for (const s of ['L', 'R']) {
    const k = s === 'L' ? 1 : -1; const c = add(J.hip[s], [k * 2.95, -0.5, -1.3]); const out = unit([k * 1, -0.35, 0.12]); const up = across([k * -0.12, -0.25, 1], out);
    const g = field(sub(c, [2, 2.4, 3]), add(c, [2, 2.4, 3]), 0.15);
    g.add(ell([0.5, 0.95, 2.35], c, [out, cross(up, out), up]));
    S.surface(`mark ${s}`, g, { tris: 150, ao: 0.1, occludes: false, skin: () => [[`leg${s}`, 1]], paint: (p) => { const e = Math.hypot(dot(sub(p, c), cross(up, out)) / 0.95, dot(sub(p, c), up) / 2.35); return { m: 'pink', s: 0.96 - 0.7 * e, glow: 0.55 * (1 - 0.6 * e) }; } });
  }
}

function feet(S) {
  const f = field([-2.6, -3.8, -0.6], [2.6, 3.4, 7.8], 0.15);
  f.add(cone([0, 1.4, 6.4], [0, -0.1, 2.6], 0.98, 0.98));                                  // a long foot, toes down
  f.add(ell([0.8, 0.75, 0.9], [0, 2.0, 6.7]), 0.5);                                       // the hock
  f.add(ell([1.45, 1.0, 1.35], [0, -0.55, 2.2]), 0.7);
  for (const o of [-1, 0, 1]) {
    f.add(cone([o * 0.7, -0.75, 2.2], [o * 1.02, -1.35, 0.95], 0.5, 0.52), 0.12);
    f.add(cone([o * 1.02, -1.35, 0.95], [o * 1.12, -1.25, -0.05], 0.48, 0.12), 0.12);
  }
  for (const s of ['L', 'R']) {
    const c = J.hock[s]; const k = s === 'L' ? 1 : -1;
    S.surface(`foot ${s}`, f, {
      tris: 760, place: placeAt([c[0], c[1] - 1.7, 0], [[k, 0.12, 0], [-k * 0.12 * k, 1, 0], [0, 0, 1]]), crease: 0.6, ao: 0.4,
      paint: (p, n, { cav, ridge }) => ({ m: 'skin', s: 0.6 - 0.9 * cav + 0.15 * ridge + 0.2 * ss(0, -0.9, n[1]) + 0.25 * ss(0.9, 0.0, p[2]) - 0.1 * ss(4, 6.4, p[2]) }),
      skin: (p) => { const h = ss(7.4, 6.0, p[2]); return [[`shin${s}`, 1 - h], [`foot${s}`, h]]; },
    });
    ringOf(S, `anklet ${s}`, lerp3(J.knee[s], c, 0.62), unit(sub(c, J.knee[s])), 1.2, 0.28, () => [[`shin${s}`, 1]], 14, 5);
  }
}

/** The spline of a closed ring: a step over at both ends, so its seam does not show. */
const loop = (N, p, up) => { const a = (t) => ((t * (N + 2) - 1) / N) * 2 * Math.PI; return { pts: Array.from({ length: N + 3 }, (_, i) => p(((i - 1) / N) * 2 * Math.PI)), up: (t) => up(a(t)), ease: (u) => (1 + u * N) / (N + 2) }; };
/** A closed ring round `ax` at c. */
function ringOf(S, name, c, ax, R, r, skin, seg = 20, sides = 6, o = {}) {
  const z = unit(ax); const x = across(Math.abs(z[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], z); const y = cross(z, x);
  const at = (a) => add(mul(x, Math.cos(a)), mul(y, Math.sin(a)));
  const N = 24;
  S.sweep(name, {
    ...loop(N, (a) => add(c, mul(at(a), R)), at), seg, sides, width: () => r, caps: false, ao: 0.4,
    paint: ({ top }) => ({ m: 'gold', s: 0.62 + 0.25 * top }), skin, ...o,
  });
}

function armour(S) {
  // the breastplate: a shell over the ribs, cut to a point below and open round the neck
  const f = field([-6.4, -5.4, 18.8], [6.4, 5.4, 29.6], 0.17);
  f.add(ell([4.15, 3.35, 4.6], [0, 0.35, 24.4]));
  f.add(both(ell([2.0, 1.5, 1.9], [1.9, -1.75, 24.6])), 0.9);
  f.add(both(cone([2.4, 0.3, 25.6], [5.0, 0.4, 27.2], 1.9, 1.2)), 0.8);
  const slope = 1 / Math.hypot(1, 0.92);
  f.and({ d: (x, y, z) => ((y < 0.4 ? 20.0 : 20.9) + 0.92 * Math.abs(x) - z) * slope }, 0.12);
  f.sub(cone([0, 0.4, 30.6], [0, 0.1, 26.9], 2.9, 1.95), 0.15);
  f.sub(cone([0, -3.6, 29.2], [0, -2.9, 26.6], 1.5, 0.3), 0.3);
  f.sub(both(cone([1.3, -4.6, 22.0], [3.1, -3.3, 26.6], 0.12, 0.14)), 0.22);                // seams
  f.sub(cone([0, 4.0, 21.8], [0, 4.0, 27.4], 0.12, 0.12), 0.22);
  S.surface('breastplate', f, {
    tris: 1900, crease: 0.7, ao: 0.5,
    paint: (p, n, { cav, ridge }) => ({ m: 'plum', s: p[2] > 25.6 && Math.hypot(p[0], p[1]) < 3 ? 0.22 : 0.5 - 0.9 * cav + 0.75 * (ridge - 0.22) + 0.2 * n[2] - 0.08 * n[1] }), skin: (p) => torsoW([p[0], p[1], Math.min(p[2], 26.5)]),
  });
  for (const m of [1, -1]) {
    const X = (p) => (m > 0 ? p : mir(p)); const c = () => [['chest', 1]];
    // the shoulder flares: two stacked blades swept up and out
    const flare = (name, pts, w, t, up, seg, tone) => S.sweep(`${name} ${m}`, {
      pts: pts.map(X), seg, sides: 8, up: X(up), round: 0.35, ao: 0.45,
      width: (u) => w * (u < 0.38 ? mix(0.72, 1, ss(0, 0.38, u)) : 1 - ((u - 0.38) / 0.62) ** 1.35) + 0.03, thick: (u, sa) => t * (sa > 0 ? 1 : 0.7) * (1 - 0.8 * u ** 2),
      paint: ({ t: u, side, top }) => ({ m: 'plum', s: 0.42 + tone + 0.34 * ss(0.2, 1, u) + 0.26 * ss(0.55, 1, Math.abs(side)) - (top < -0.2 ? 0.22 : 0) }), skin: c,
    });
    flare('flare', [[1.6, -0.5, 24.0], [4.4, -1.1, 25.0], [7.0, -0.9, 27.0], [9.2, 0.0, 30.2]], 2.5, 1.35, [0.25, -1, -0.15], 11, 0);
    flare('flare low', [[1.6, 0.8, 23.4], [4.2, 1.2, 24.2], [6.4, 1.4, 25.8], [8.3, 1.2, 28.4]], 2.3, 1.1, [0.2, 1, -0.1], 9, -0.06);
    // gold: the neckline, and the line over the hip bone
    const line = (name, pts, up, skin, r = 0.24) => S.sweep(`${name} ${m}`, { pts: pts.map(X), seg: 9, sides: 5, up: X(up), width: () => r, ao: 0.3, caps: false, paint: ({ top }) => ({ m: 'gold', s: 0.62 + 0.24 * top }), skin });
    line('collar', [[0, -3.35, 25.75], [1.0, -2.95, 26.9], [2.0, -1.8, 27.75], [2.35, 0, 28.05], [1.8, 1.7, 27.7], [0, 2.75, 26.9]], [0.2, -0.3, 1], c, 0.27);
    line('hip line', [[2.2, -2.45, 16.0], [2.75, -2.1, 17.4], [2.75, -1.2, 18.7], [2.3, 0.2, 19.4]], [0.5, -0.8, 0.2], () => [['body', 1]]);
  }
  // the loin plate, front and back
  const plate = (name, pts, w, t, up) => S.sweep(name, {
    pts, seg: 12, sides: 8, up, round: 0.35, ao: 0.45, width: (u) => w * (u < 0.55 ? Math.sin((u / 0.55) * Math.PI / 2) ** 0.8 : Math.cos(((u - 0.55) / 0.45) * Math.PI / 2) ** 0.7) + 0.03, thick: t,
    paint: ({ side, top }) => ({ m: 'plum', s: 0.5 + 0.28 * ss(0.5, 1, Math.abs(side)) + 0.1 * ss(0.4, 0, Math.abs(side)) - (top < -0.2 ? 0.25 : 0) }), skin: () => [['body', 1]],
  });
  plate('loin front', [[0, -2.0, 19.6], [0, -3.0, 17.4], [0, -3.15, 15.0], [0, -2.0, 12.4], [0, -0.6, 11.2]], 2.45, 0.6, [0, -1, 0]);
  plate('loin back', [[0, 3.0, 18.8], [0, 3.6, 17.0], [0, 3.4, 15.0], [0, 2.2, 13.0]], 1.0, 0.5, [0, 1, 0]);
  for (const s of ['L', 'R']) {
    const n = J.knee[s]; const k = s === 'L' ? 1 : -1;
    S.sweep(`knee guard ${s}`, {
      pts: [add(n, [k * 0.1, -0.9, 2.6]), add(n, [k * 0.2, -1.65, 0.9]), add(n, [k * 0.1, -1.45, -0.8]), add(n, [0, -0.4, -2.0])], seg: 8, sides: 7, up: [k * 0.15, -1, 0], round: 0.4, ao: 0.4,
      width: (u) => 1.3 * Math.sin(Math.PI * (0.06 + 0.88 * u)) ** 0.8, thick: 0.5, paint: ({ side, top }) => ({ m: 'plum', s: 0.5 + 0.3 * ss(0.4, 1, Math.abs(side)) - (top < -0.2 ? 0.2 : 0) }),
      skin: (p) => { const b = pastBend(p, n, sub(n, J.hip[s]), sub(J.hock[s], n), 1.3); return [[`leg${s}`, 1 - 0.5 * b], [`shin${s}`, 0.5 * b]]; },
    });
  }
  // the diamond in the breastbone
  const c = J.core; const [w, d, h] = [1.35, 0.85, 2.15]; const nrm = 1 / Math.hypot(1 / w, 1 / d, 1 / h);
  const g = field([-2, -5.4, 21.8], [2, -2.2, 27], 0.12);
  g.add({ lo: sub(c, [w, d, h]), hi: add(c, [w, d, h]), d: (x, y, z) => (Math.abs(x - c[0]) / w + Math.abs(y - c[1]) / d + Math.abs(z - c[2]) / h - 1) * nrm });
  S.surface('core', g, {
    tris: 200, ao: 0, whole: true, colour: 1.4, skin: () => [['core', 1]],
    paint: (p) => { const x = p[0]; const z = p[2] - c[2]; const e = Math.abs(x) / w + Math.abs(z) / h; return { m: 'pink', s: e < 0.2 ? 0.95 : (x < 0 ? 0.62 : 0.4) + (z > 0 ? 0.12 : -0.06), glow: 0.45 }; },
  });
}

function tail(S) {
  const R = [1.9, 2.3, 2.35, 2.05, 1.45, 0.8, 0.12];
  S.sweep('tail', {
    pts: TAIL, seg: 22, sides: 12, up: [0, 0, 1], width: (t) => spline1(R, t), ao: 0.5,
    paint: ({ t, top }) => ({ m: 'skin', s: 0.6 + 0.18 * top - 0.15 * ss(0.2, 0, t) + 0.12 * ss(0.8, 1, t) }), skin: (p, { t }) => tailW(t),
  });
}

/** The eye's own axes: turned to the side of the head, the outer corner raised. */
function eyeB() { const x = unit([0.82, 0.42, 0.42]); const y = across([0.42, -0.9, -0.05], x); return [x, y, cross(x, y)]; }
const EYE = [1.86, -3.0, -0.78];

function head(S) {
  const f = field([-5.2, -5.4, -5], [5.2, 5, 5], 0.13);
  f.add(ell([4.05, 3.6, 3.2], [0, 0.4, 0.75]));
  f.add(cone([0, -0.7, -0.9], [0, -2.0, -2.75], 2.95, 1.15), 1.9);                         // the face: one smooth wedge down to a small chin
  f.add(ell([0.62, 0.5, 0.42], [0, -3.25, -2.1]), 0.9);                                    // hardly a nose
  f.add(both(ell([1.2, 1.4, 1.0], [2.7, -0.7, -1.1])), 1.2);                              // the cheek runs out into the fin
  f.add(both(cone([0.7, -3.3, -0.35], [3.2, -1.9, 0.75], 0.18, 0.3)), 1.0);                // the lid's slant, no more than that
  f.sub(both(ell([1.4, 0.75, 0.56], [1.9, -3.45, -0.84], eyeB())), 0.12);
  f.sub(both(cone([0.0, -3.45, -2.75], [0.95, -2.95, -2.85], 0.06, 0.06)), 0.12);            // the mouth: a thin line, a corner drawn up
  f.sub(both(cone([0.95, -2.95, -2.85], [1.35, -2.6, -2.62], 0.06, 0.03)), 0.12);
  S.surface('head', f, {
    place: headPlace, whole: true, tris: 2900, crease: 0.7, error: 0.025, colour: 1.1, ao: 0.4,
    skin: (p) => { const h = ss(28.6, 30.2, p[2]); return [['head', h], ['chest', 1 - h]]; },
    paint: (p, n, { cav, ridge }) => {
      const q = sub([Math.abs(p[0]), p[1], p[2]], [1.9, -3.1, -0.8]); const B = eyeB();
      const e = Math.hypot(dot(B[0], q) / 1.52, dot(B[2], q) / 0.66);
      if (e < 1 && p[1] < -1.4) return { m: 'ink', s: 0.3 };
      return { m: 'skin', s: 0.68 - 0.95 * cav + 0.14 * ridge + 0.14 * ss(-0.1, 0.9, n[2]) - 0.2 * ss(-0.1, -0.9, n[2]) - 0.16 * ss(1.4, 1.0, e) - 0.1 * ss(0, 3, p[1]) };
    },
  });
  for (const s of ['L', 'R']) {
    const e = field([0.2, -4.8, -2.2], [3.9, -1.2, 1.0], 0.08);
    e.add(ell([1.26, 0.46, 0.47], EYE, eyeB()));
    S.surface(`eye ${s}`, e, {
      place: s === 'L' ? headPlace : then(placeAt([0, 0, 0], [[-1, 0, 0], [0, 1, 0], [0, 0, 1]]), headPlace), whole: true, skin: () => [[`eye${s}`, 1]], tris: 130, ao: 0,
      paint: (p) => {
        const q = sub(p, EYE); const B = eyeB(); const a = dot(B[0], q); const b = dot(B[2], q);
        if (b > 0.3) return { m: 'ink', s: 0.8 };                                         // the lid's shadow
        if (Math.hypot((a - 0.5) / 0.34, (b - 0.02) / 0.24) < 1) return { m: 'pink', s: 1, glow: 0.45 };
        return { m: 'pink', s: (Math.hypot((a + 0.05) / 0.42, b / 0.6) < 1 ? 0.36 : 0.66) - 0.2 * b, glow: 0.3 };
      },
    });
  }
  // the sigil: a gold star with an eye in it, lying on the brow
  const c = [0, -3.05, 1.65]; const tip = 1 / 0.62;
  const D = (x, z) => (Math.abs(x) / 1.65) ** 0.78 + (Math.abs(z) / 2.35) ** 0.78 - 1;
  const g = field([-2, -4.6, -1], [2, -1.6, 4.4], 0.11);

  g.add({ lo: [-1.6, -4.4, -0.6], hi: [1.6, -1.8, 4.2], d: (x, y, z) => Math.max(D(x, z - c[2]) * 0.62 * tip * 0.7, f.at(x, y, z) - 0.17) });
  S.surface('sigil', g, {
    place: headPlace, whole: true, tris: 340, ao: 0, colour: 1.5, skin: () => [['sigil', 1]], keep: (p) => p[1] < -1.5,
    paint: (p) => {
      const r = Math.hypot(p[0] / 0.78, (p[2] - c[2]) / 1.0);
      if (r < 0.42) return { m: 'gold', s: 0.12 };
      if (r < 1.02) return { m: 'gold', s: 0.86, glow: 0.35 };
      return { m: 'gold', s: 0.36 };
    },
  });
}

function ears(S) {
  const blade = (name, pts, w, front, joint, share, m) => {
    const X = (p) => headPlace.p([p[0] * m, p[1], p[2]]); const N = (v) => headPlace.n([v[0] * m, v[1], v[2]]);
    S.sweep(name, {
      pts: pts.map(X), seg: 12, sides: 8, up: N(front), round: 0.45, ao: 0.4, caps: false,
      width: (t) => w * (t < 0.25 ? mix(0.8, 1, ss(0, 0.25, t)) : (1 - ((t - 0.25) / 0.75) ** 1.25)) + 0.02, thick: (t, sa) => w * (sa > 0 ? 0.16 : 0.42) * (1 - 0.9 * t ** 1.5) + 0.02,
      paint: ({ t, top, side }) => {
        const edge = ss(0.5, 1, Math.abs(side));
        const lit = t > 0.68 || (t > 0.3 && edge > 0.5);                                   // pink tips and rims
        if (lit) return { m: 'pink', s: 0.34 + 0.34 * t + 0.1 * edge };
        return top > -0.1 && t > 0.2 && t < 0.62 && Math.abs(side) < 0.55 ? { m: 'skin', s: 0.4 } : { m: 'skin', s: 0.66 + 0.12 * edge };
      },
      skin: (p, { t }) => { const k = share * ss(0.02, 0.3, t); return [['head', 1 - k], [joint, k]]; },
    });
  };
  for (const [s, m] of [['L', 1], ['R', -1]]) {
    blade(`ear ${s}`, [[2.0, 0.4, 1.2], [3.5, 0.5, 3.4], [5.0, 0.8, 5.6], [6.3, 1.4, 7.7]], 2.0, [0.4, -1, 0.1], `ear${s}`, 1, m);
    blade(`fin ${s}`, [[2.4, 0.2, 0.0], [4.4, 0.5, -0.6], [5.9, 0.9, -1.8], [7.0, 1.4, -3.3]], 1.6, [0.3, -1, 0.25], `fin${s}`, 1, m);
  }
}

function hands(S) {
  // one arm in its own frame (armFrame), z along the forearm, the halo round the origin
  const cuff = field([-2.8, -2.8, -3.6], [2.8, 2.8, 3.4], 0.17);
  cuff.add(cone([0, 0, -1.6], [0, 0, 1.6], 1.85, 1.2));
  cuff.sub(rbox([4, 4, 2], [0, 0, -4.2], 0.05), 0.12);
  cuff.sub(cone([0, 0, -4.2], [0, 0, -1.2], 1.65, 1.05), 0.1);                              // hollow, and lit inside
  cuff.sub([cone([1.95, 0.6, -2.4], [1.3, 0.3, 2.2], 0.12, 0.1), cone([-1.95, 0.6, -2.4], [-1.3, 0.3, 2.2], 0.12, 0.1), cone([0, -2.05, -2.4], [0, -1.3, 2.2], 0.12, 0.1)], 0.2);
  const f = field([-4.2, -3.4, 0.6], [5, 2.8, 10.4], 0.16);
  f.add(cone([0, 0, 1.8], [0, 0, 3.2], 0.95, 1.05));
  f.add(rbox([1.45, 0.75, 1.35], [0, 0, 4.3], 0.68), 0.6);
  // four hooked fingers, spread; the claws light
  const F = [[[1.15, 0.1, 3.4], [2.9, 0.0, 4.3], [3.7, -0.4, 5.6], [3.2, -1.1, 6.8]], [[1.0, 0.15, 5.0], [2.2, 0.7, 6.8], [2.7, 0.3, 8.3], [2.2, -0.7, 9.3]], [[0.0, 0.2, 5.2], [0.15, 0.95, 7.3], [0.15, 0.5, 9.0], [-0.1, -0.7, 9.8]], [[-1.0, 0.15, 4.9], [-2.1, 0.6, 6.5], [-2.8, 0.2, 7.8], [-2.6, -0.8, 8.8]]];
  for (const q of F) { const r = [0.72, 0.64, 0.58, 0.16]; for (let j = 0; j < 3; j++) f.add(cone(q[j], q[j + 1], r[j], r[j + 1]), j ? 0.12 : 0.3); }
  for (const w of ['U', 'L']) {
    const B = armFrame(w); const at = placeAt(ARMS[w].c, B);
    const a = ARMS[w].bend * DEG;
    // the hand cocked back at the wrist
    const bend = { p: (v) => { const q = v[2] - WRIST; return [v[0], v[1] * Math.cos(a) + q * Math.sin(a), WRIST + q * Math.cos(a) - v[1] * Math.sin(a)]; }, n: (v) => [v[0], v[1] * Math.cos(a) + v[2] * Math.sin(a), v[2] * Math.cos(a) - v[1] * Math.sin(a)], mirrored: false };
    for (const s of ['L', 'R']) {
      const P = s === 'L' ? at : then(at, RIGHT); const hand = () => [[`hand${w}${s}`, 1]];
      S.surface(`cuff ${w}${s}`, cuff, {
        tris: 420, place: P, skin: hand, ao: 0.5, crease: 0.6, whole: true,
        paint: (p, n, { cav, ridge }) => {
          const r = Math.hypot(p[0], p[1]);
          if (p[2] < -1.0 && (r < 1.5 - (p[2] + 2.2) * 0.1 && n[2] < 0.2)) return { m: 'pink', s: 0.35 + 0.35 * ss(1.0, 1.5, r), glow: 0.35 };
          if (p[2] < -1.95) return { m: 'gold', s: 0.5 };
          return { m: 'plum', s: 0.52 - 0.8 * cav + 0.5 * (ridge - 0.2) + 0.12 * n[1] };
        },
      });
      const c = P.p([0, 0, 2.35]); const z = P.n([0, 0, 1]);
      ringOf(S, `band ${w}${s}`, c, z, 1.32, 0.42, hand, 14, 6);
      S.surface(`hand ${w}${s}`, f, {
        tris: 1150, place: then(bend, P), crease: 0.6, ao: 0.45, error: 0.03,
        paint: (p, n, { cav, ridge }) => ({ m: 'skin', s: 0.62 - 0.9 * cav + 0.12 * ridge + 0.14 * n[1] + 0.22 * ss(7.4, 9.2, p[2]) - 0.15 * ss(3.2, 2.2, p[2]) }),
        skin: (p) => { const u = dot(sub(p, J[`claw${w}`][s]), P.n([0, Math.sin(a), Math.cos(a)])); const k = ss(-0.6, 0.9, u); return [[`hand${w}${s}`, 1 - k], [`claw${w}${s}`, k]]; },
      });
      // the halo: a flat gold band, its inner edge white hot
      const o = P.p([0, 0, 0]); const X = P.n([1, 0, 0]); const Y = P.n([0, 1, 0]); const at2 = (q) => add(mul(X, Math.cos(q)), mul(Y, Math.sin(q)));
      const N = 28; const R = 4.35;
      S.sweep(`halo ${w}${s}`, {
        ...loop(N, (q) => add(o, mul(at2(q), R)), at2), seg: 30, sides: 8, width: () => 0.5, thick: 0.85, ao: 0, caps: false, occludes: false,
        paint: ({ top }) => ({ m: 'gold', s: top > 0.9 ? 0.36 : top > 0.5 ? 0.6 : top > -0.5 ? 0.82 : 0.66, glow: top > 0.5 ? 0.04 : 0.16 }), skin: () => [[`halo${w}${s}`, 1]],
      });
    }
  }
}
