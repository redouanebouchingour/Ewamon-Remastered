// Zenryu (Dragon / Fighting, legendary): a white lion-maned dragon martial artist. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: the huge swept-back white mane with blue depths, gold antlers over a scowling short-muzzled dragon
// face with red eyes, a bare muscled torso, orange forearm and ankle wraps, an orange sash with two loose ends, baggy
// blue gi trousers, white-toed navy feet, a thick scaled tail curling up into a drooping plume, and four cyan wind
// rings. The stance is the game's: facing -Y, feet planted wide, the right fist up by the chin and the left forearm
// across the chest (its guard in the art), so the rig can throw both.
//
// Everything the rig needs (pivots, joint names) is exported from here; the skin weights are written per vertex.
import {
  DEG, across, add, both, clamp, cone, cross, dot, ell, field, flip, len, lerp3, mirrorX, mix, mul, placeAt, rbox, rng, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { chainW, clump, lock, pastBend, scaleW, wrap } from './lib/parts.mjs';

const RAMPS = {
  fur: [[0, '#0a2550'], [0.2, '#1c4f8a'], [0.4, '#4a80b6'], [0.58, '#8db2d3'], [0.76, '#d3e4f0'], [0.9, '#f8fbfe'], [1, '#ffffff']],
  gi: [[0, '#08204a'], [0.22, '#12427c'], [0.45, '#2a6ba6'], [0.7, '#4a92cc'], [1, '#8cc4ec']],
  navy: [[0, '#050d2a'], [0.4, '#0c2a5a'], [0.75, '#1f4f86'], [1, '#4a80b4']],
  orange: [[0, '#5a1c06'], [0.35, '#a83a0a'], [0.65, '#e2690f'], [0.88, '#ff942a'], [1, '#ffbe6a']],
  gold: [[0, '#3d1c0c'], [0.3, '#7a4416'], [0.58, '#c98a22'], [0.82, '#f6d14a'], [1, '#fff3a6']],
  ink: [[0, '#04050f'], [1, '#141a34']],
  mouth: [[0, '#2a0610'], [1, '#8c2034']],
  eye: [[0, '#8c0508'], [0.5, '#f01a12'], [1, '#ff7a4a']],
  wind: [[0, '#03596a'], [0.35, '#0c93a2'], [0.7, '#22cfd8'], [1, '#5ff4f4']],
};

/**
 * The creature with what a form changes (sculpt/zenryu_majin.mjs): `ramps` over the base's colours, `hair` / `horn` ramp names, `arms`
 * { elbow, wrist, out (the back of the fist), thumb } for the left side, `wind: false` for no rings, `crown` flames, `mark` on the
 * forehead, `sparks`, and `q` to scale the triangle counts.
 */
export function make(opts = {}) {
  const O = { hair: 'fur', horn: 'gold', wind: true, crown: false, mark: false, sparks: [], q: 1, up: 0, ...opts };
  const SPARKS = O.sparks;
  const tris = (n) => Math.round(n * O.q);

  // ---- the skeleton's numbers (left side; the right mirrors, one step forward) ---------------------------------------

  const STEP = { L: 0.7, R: -1.7 };
  const side = (S) => (S === 'L' ? 1 : -1);
  const legAt = (S, p) => [side(S) * p[0], p[1] + STEP[S] * p[3], p[2]];
  const J = {
    body: [0, 0.6, 17.6], chest: [0, 0.4, 22.6], head: [0, -1.4, 30.2],
    hip: { L: legAt('L', [3.5, 0.8, 16.2, 0]), R: legAt('R', [3.5, 0.8, 16.2, 0]) },
    knee: { L: legAt('L', [8.0, -2.6, 10.9, 0.7]), R: legAt('R', [8.0, -2.6, 10.9, 0.7]) },
    ankle: { L: legAt('L', [8.7, 0.6, 5.2, 1]), R: legAt('R', [8.7, 0.6, 5.2, 1]) },
    shoulder: { L: [7.5, 0.3, 26.9], R: [-7.5, 0.3, 26.9] },
    elbow: O.arms ? { L: O.arms.elbow, R: mirrorX(O.arms.elbow) } : { L: [9.6, -4.9, 21.3], R: [-10.6, -4.3, 21.9] },
    wrist: O.arms ? { L: O.arms.wrist, R: mirrorX(O.arms.wrist) } : { L: [2.9, -9.3, 22.3], R: [-7.2, -9.2, 25.7] },
    mane: [[0, 4.4, 31], [0, 6.2, 26.6], [0, 6.6, 22.8]],
    crest: [0, 0.6, 36], maneSide: { L: [5.2, 0.4, 31.4], R: [-5.2, 0.4, 31.4] },
  };
  const HEAD = { at: [0, -4.3, 32.0], pitch: 7 };
  const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
  const headPlace = placeAt(HEAD.at, HB);
  J.jaw = headPlace.p([0, -0.6, -1.7]);
  J.eye = { L: headPlace.p([1.95, -3.0, 0.5]), R: headPlace.p([-1.95, -3.0, 0.5]) };

  const TAIL = [[0, 3.2, 15.4], [1.2, 7.4, 10.2], [5.6, 10.6, 6.6], [11.6, 10.4, 7.0], [15.6, 8.4, 11.0], [15.8, 6.8, 16.2], [13.9, 6.2, 20.4], [13.4, 6.0, 23.6], [15.0, 6.0, 25.8], [17.5, 6.0, 25.4], [19.2, 6.0, 22.6]];
  const TAIL_R = [3.0, 3.35, 3.5, 3.25, 2.75, 2.2, 1.8, 1.7, 1.6, 1.3, 0.4];
  const TAIL_JOINTS = 8;
  const tailAt = (u) => spline(TAIL, u);
  J.tail = Array.from({ length: TAIL_JOINTS }, (_, i) => tailAt((i / TAIL_JOINTS) * 0.92));

  const RINGS = [
    { at: [0.6, 1.2, 29.6], R: 14.2, tilt: [4, -5, 0], a0: -28 },
    { at: [-0.4, 1.2, 21.6], R: 15.6, tilt: [-4, 4, 0], a0: -36 },
    { at: [-0.6, 1.2, 15.2], R: 16.0, tilt: [3, 5, 0], a0: -20 },
    { at: [-0.8, 1.2, 9.2], R: 15.2, tilt: [-3, -4, 0], a0: -40 },
  ];
  const SASH = [
    [[-2.7, -4.75, 18.4], [-3.5, -5.5, 16.2], [-3.9, -6.2, 13.6], [-4.5, -6.7, 11.0]],
    [[-2.1, -4.85, 18.4], [-1.2, -5.5, 16.0], [-0.7, -5.6, 13.2], [0.3, -6.0, 10.2]],
  ];

  // ---- skin weights ---------------------------------------------------------------------------------------------------

  const torsoW = (p) => { const c = ss(19.2, 24.5, p[2]); return [['body', 1 - c], ['chest', c]]; };
  function armW(S, p) {
    const f = pastBend(p, J.elbow[S], sub(J.elbow[S], J.shoulder[S]), sub(J.wrist[S], J.elbow[S]), 1.3);
    return [[`arm${S}`, 1 - f], [`fore${S}`, f]];
  }
  const wristW = (S, p) => { const d = unit(sub(J.wrist[S], J.elbow[S])); const h = ss(-0.9, 0.5, dot(sub(p, J.wrist[S]), d)); return [[`fore${S}`, 1 - h], [`hand${S}`, h]]; };
  /** The head's hair: the crest and the sides trail the head a little towards the tips (t 0..1 along the lock). */
  function headHairW(p, t) {
    const k = 0.75 * ss(0.15, 0.9, t);
    const up = ss(32.5, 36.5, p[2]);
    const s = p[0] > 0 ? 'maneL' : 'maneR';
    const c = ss(0.5, 3.5, Math.abs(p[0]));
    return [['head', 1 - k], ['crest', k * (up + (1 - up) * (1 - c))], [s, k * (1 - up) * c]];
  }
  function backHairW(p) {
    const a = ss(28.6, 25.6, p[2]); const b = ss(24.6, 20.6, p[2]); const top = ss(28.5, 32, p[2]);
    return [['chest', 0.45 * (1 - a)], ['mane1', (1 - a) * 0.55 + a * (1 - b) * 0.35], ['mane2', a * (1 - b) * 0.65 + b * 0.3], ['mane3', b * 0.7]].map(([j, w]) => [j, w * (1 - 0.6 * top)]).concat([['head', 0.6 * top]]);
  }
  const tailW = (u) => chainW('tail', TAIL_JOINTS, 'body', u);
  function legW(p) {
    const S = p[0] >= 0 ? 'L' : 'R';
    const o = S === 'L' ? 'R' : 'L';
    const th = sub(J.knee[S], J.hip[S]);
    const t = dot(sub(p, J.hip[S]), th) / dot(th, th);
    const leg = ss(-0.12, 0.42, t) * ss(19.4, 16.6, p[2]);
    const shin = pastBend(p, J.knee[S], th, sub(J.ankle[S], J.knee[S]), 2.0);
    const mid = 0.5 * ss(1.6, 0, Math.abs(p[0]));   // the crotch belongs to both legs
    return [['body', 1 - leg], [`leg${S}`, leg * (1 - shin) * (1 - mid)], [`leg${o}`, leg * (1 - shin) * mid], [`shin${S}`, leg * shin]];
  }

  // ---- the parts ------------------------------------------------------------------------------------------------------

  function build() {
    const S = sculpture({ ...RAMPS, ...O.ramps });
    const R = rng(1129);
    const jit = (a) => (R() * 2 - 1) * a;
    torso(S); trousers(S); sash(S); feet(S); arms(S); elbows(S, R); head(S); antlers(S); mane(S, R, jit); tail(S, R, jit);
    if (O.wind) wind(S);
    if (O.crown) crown(S, R, jit);
    if (O.mark) mark(S);
    sparks(S);
    return S.finish({ aoGain: 0.85, lift: 0.14, cull: 0.004 });
  }

  function torso(S) {
    const f = field([-13.5, -8, 17], [13.5, 7.5, 33], 0.23);
    f.add(ell([6.2, 4.0, 5.0], [0, 0.4, 25.2]));
    f.add(ell([4.8, 3.6, 4.2], [0, 0.4, 20.2]), 2.2);
    f.add(both(ell([2.3, 2.6, 4.4], [5.0, 1.0, 24.6])), 1.4);                              // lats
    f.add(cone([0, 0.6, 28], [0, -2.4, 31.6], 3.2, 2.9), 1.6);                              // neck
    f.add(both(cone([1.6, 1.0, 30.2], [6.4, 0.8, 28.4], 1.9, 1.7)), 1.4);                   // traps
    f.add(both(ell([3.0, 1.5, 2.1], [2.75, -2.75, 26.4])), 0.7);                            // pecs
    f.add(both(ell([1.4, 2.2, 2.4], [3.4, -0.9, 22.0])), 1.3);                             // obliques
    for (const [i, z] of [23.3, 21.6, 19.9].entries()) f.add(both(ell([1.22 - i * 0.04, 0.8, 0.86], [1.24, -3.02 + i * 0.06, z])), 0.22);   // abs
    for (let i = 0; i < 3; i++) f.add(both(ell([0.75, 1.3, 0.55], [4.9 - i * 0.25, -1.9 + i * 0.1, 24.1 - i * 1.15])), 0.75);                // serratus
    for (const s of ['L', 'R']) {
      const a = J.shoulder[s]; const b = J.elbow[s]; const k = side(s);
      const ax = unit(sub(b, a));
      const front = across(sub(J.wrist[s], b), ax);
      const B = [front, cross(ax, front), ax];
      f.add(ell([2.75, 2.9, 3.1], add(a, [k * 0.35, 0, 0.1])), 0.1);                       // delt
      f.add(cone(a, b, 2.1, 1.75), 0.7);
      f.add(ell([1.55, 1.75, 2.7], add(lerp3(a, b, 0.6), mul(front, 1.0)), B), 0.1);       // biceps
      f.add(ell([1.5, 1.8, 3.0], add(lerp3(a, b, 0.52), mul(front, -1.0)), B), 0.12);      // triceps
      f.add(cone(b, lerp3(b, J.wrist[s], 0.3), 1.95, 1.9), 0.5);
    }
    f.sub(cone([0, -4.4, 24.6], [0, -4.2, 28.0], 0.32, 0.5), 0.7);                          // the line between the pecs
    const arm = Object.fromEntries(['L', 'R'].map((s) => [s, cone(J.shoulder[s], J.elbow[s], 2.2, 1.9)]));
    const trunk = ell([6.0, 4.2, 6.4], [0, 0.4, 25]);
    S.surface('torso', f, {
      tris: tris(4000), crease: 0.85, ao: 0.42,
      paint: (p, n, { cav, ridge }) => ({ m: 'fur', s: 0.99 - 1.5 * cav + 0.12 * ridge - 0.14 * ss(0.1, 1, n[1]) - 0.26 * ss(0.1, -0.9, n[2]) }),
      skin: (p) => {
        const s = p[0] > 0 ? 'L' : 'R';
        const a = ss(-1.0, 1.5, trunk.d(...p) - arm[s].d(...p)) * Math.max(ss(5.4, 8.2, Math.abs(p[0])), ss(25.2, 23.6, p[2]) * ss(4, 5.5, Math.abs(p[0])));   // below the armpit the arm hangs free
        return [...scaleW(torsoW(p), 1 - a), ...scaleW(armW(s, p), a)];
      },
    });
  }

  function trousers(S) {
    const f = field([-14.5, -9, 4.6], [14.5, 7, 20.6], 0.25);
    f.add(ell([5.6, 4.4, 3.4], [0, 0.5, 17.0]));
    for (const s of ['L', 'R']) {
      const h = J.hip[s]; const k = J.knee[s]; const a = J.ankle[s];
      f.add(cone(add(h, [side(s) * 0.5, 0, 0]), k, 4.3, 4.05), 1.4);
      const cuff = add(a, [0, 0, 2.1]);
      f.add(cone(k, cuff, 3.95, 3.3), 0.9);
      f.add(ell([3.75, 3.6, 1.7], add(a, [side(s) * -0.05, -0.1, 2.9])), 0.6);              // the cloth bagging over the wrap
      // folds: rolls stacking up over the ankle, and creases fanning out of the bent knee and the crotch
      f.warp([h[0] < 0 ? -14 : 0.4, -9, 4.6], [h[0] < 0 ? -0.4 : 14, 7, 18], (x, y, z) => {
        const ang = Math.atan2(y - a[1], (x - a[0]) * side(s));
        const roll = Math.sin(z * 2.55 + 0.9 * Math.sin(ang * 2 + side(s)) + ang * 0.5) * ss(11.4, 8.2, z) * ss(5.0, 6.6, z);
        const q = [(x - k[0]) * side(s), y - k[1], z - k[2]];
        const fan = Math.sin(Math.atan2(q[2] - 1, q[1] + q[0] * 0.55 + 5) * 15 + q[0] * 0.35) * ss(7.5, 3, len(q)) * ss(-1.5, 2.5, y - k[1] + 1);
        const c = [(x) * side(s), y + 1.5, z - 15.4];
        const crotch = Math.sin(Math.atan2(c[2], c[0]) * 9 + 0.6) * ss(8.5, 4, len(c)) * ss(0.8, 2.4, len(c)) * ss(-0.5, -3, y);
        const drape = Math.sin(q[2] * 1.25 + q[0] * 0.9 + 0.8) * ss(7, 2, len(q)) * ss(2, -2, y - k[1]);   // slack over the thigh and the knee
        return 0.42 * roll + 0.36 * fan + 0.26 * crotch + 0.16 * drape;
      });
    }
    S.surface('trousers', f, {
      tris: tris(3350), crease: 1.1,
      paint: (p, n, { cav, ridge }) => ({ m: 'gi', s: 0.74 - 1.25 * cav + 0.6 * (ridge - 0.25) + 0.16 * ss(-0.1, -0.9, n[1]) * ss(6, 13, p[2]) - 0.12 * ss(9, 6, p[2]) }),
      skin: legW,
    });
  }

  function sash(S) {
    const fold = (t, a) => Math.sin(t * 13 + Math.sin(a * 2) * 1.8 + a) * 0.5 + 0.5;
    S.sweep('sash', {
      pts: [[0, 0.35, 17.5], [0, 0.35, 19.1], [0, 0.35, 20.7]], seg: 8, sides: 30, up: [0, -1, 0],
      width: (t) => 5.55 + 0.5 * Math.sin(Math.PI * t) ** 0.5, thick: (t) => 4.3 + 0.5 * Math.sin(Math.PI * t) ** 0.5,
      bump: (t, a) => 0.035 * fold(t, a),
      paint: ({ t, a }) => ({ m: 'orange', s: 0.42 + 0.42 * fold(t, a) }),
      skin: () => [['body', 1]],
    });
    const k = field([-5.6, -7, 16.4], [0.8, -2.6, 21], 0.17);
    k.add(ell([1.25, 0.95, 1.05], [-2.4, -4.75, 18.9]));
    k.add(cone([-3.0, -4.7, 19.2], [-4.4, -4.55, 19.7], 0.62, 0.85), 0.25);
    k.add(cone([-1.8, -4.8, 19.1], [-0.4, -4.75, 19.6], 0.62, 0.85), 0.25);
    k.sub(cone([-2.75, -5.9, 18.0], [-2.1, -5.9, 19.9], 0.14, 0.14), 0.3);
    S.surface('knot', k, { tris: tris(420), crease: 0.6, paint: (p, n, { cav, ridge }) => ({ m: 'orange', s: 0.82 - 0.7 * cav + 0.15 * ridge }), skin: () => [['body', 1]] });
    SASH.forEach((pts, i) => S.sweep(`sash end ${i + 1}`, {
      pts, seg: 12, sides: 6, up: [0, -1, 0.2], round: 0.3,
      width: (t) => mix(0.55, 1.25, ss(0, 0.35, t)) + 0.14 * Math.sin(t * 9 + i * 2), thick: 0.24,
      paint: ({ t, side: x, top }) => ({ m: 'orange', s: 0.74 + 0.2 * Math.sin(x * 5 + t * 5 + i) - (top < -0.1 ? 0.35 : 0) }),
      skin: (p, { t }) => { const w = ss(0.02, 0.3, t); const b = ss(0.35, 0.8, t); return [['body', 1 - w], [`sash${i + 1}a`, w * (1 - b)], [`sash${i + 1}b`, w * b]]; },
    }));
  }

  function feet(S) {
    const foot = field([-5, -8.5, -0.6], [5, 4.6, 6.4], 0.19);
    foot.add(cone([0, 0.2, 5.8], [0, 0.3, 2.6], 1.95, 2.0));
    foot.add(ell([2.0, 1.9, 1.7], [0, 1.4, 1.5]), 0.8);
    foot.add(ell([2.7, 2.9, 1.65], [0, -1.6, 1.6]), 1.0);
    foot.sub(rbox([6, 9, 3], [0, 0, -3], 0.05), 0.25);
    const toes = field([-5, -8.6, -0.6], [5, 1, 4.2], 0.16);
    for (const o of [-1.8, 0, 1.8]) {
      toes.add(cone([o * 0.8, -1.7, 2.35], [o * 1.1, -4.3, 1.55], 0.95, 1.05), 0.02);
      toes.add(cone([o * 1.1, -4.3, 1.55], [o * 1.28, -6.9, 0.35], 1.0, 0.16), 0.35);
    }
    toes.sub(rbox([6, 9, 3], [0, 0, -3], 0.05), 0.12);
    for (const s of ['L', 'R']) {
      const a = J.ankle[s]; const t = side(s) * 24 * DEG;
      const place = placeAt([a[0], a[1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]);
      const skin = (p) => { const w = ss(5.6, 4.0, p[2]); return [[`shin${s}`, 1 - w], [`foot${s}`, w]]; };
      S.surface(`foot ${s}`, foot, { tris: tris(440), place, skin, paint: (p, n, { cav }) => ({ m: 'navy', s: 0.62 - 0.6 * cav + 0.25 * n[2] }) });
      S.surface(`toes ${s}`, toes, { tris: tris(480), place, skin, ao: 0.35, crease: 0.7, paint: (p, n, { cav }) => ({ m: 'fur', s: 0.97 - 0.75 * cav - 0.4 * ss(-2.8, -1.4, p[1]) }) });
      S.sweep(`ankle wrap ${s}`, {
        ...wrap(3, 0.055), pts: [[a[0], a[1] + 0.05, 4.1], [a[0], a[1], 5.8], [a[0], a[1] - 0.05, 7.6]], seg: 12, up: [0, -1, 0],
        width: (t) => 2.35 + 0.2 * t, skin: (p) => { const w = ss(5.4, 4.0, p[2]); return [[`shin${s}`, 1 - 0.7 * w], [`foot${s}`, 0.7 * w]]; },
      });
    }
  }

  function arms(S) {
    // a fist in its own frame: x to the thumb side, y along the forearm, z out of the back of the hand
    const fist = field([-3.6, -2.4, -3.2], [3.6, 5.8, 2.8], 0.15);
    fist.add(rbox([1.75, 1.6, 1.15], [0, 1.9, 0], 0.8));
    for (let i = 0; i < 4; i++) {
      const x = 1.38 - i * 0.92; const y = 3.15 - Math.abs(i - 1.2) * 0.13;
      const q = [[x, y - 1.0, 0.75], [x, y, 0.8], [x, y + 0.95, -0.25], [x, y - 0.1, -1.5], [x, y - 1.2, -1.35]];
      const r = [0.5, 0.66, 0.6, 0.56, 0.5];
      const g = field(fist.lo, fist.hi, fist.h);
      for (let j = 0; j < 4; j++) g.add(cone(q[j], q[j + 1], r[j], r[j + 1]), 0.12);
      for (let o = 0; o < fist.v.length; o++) { const a = fist.v[o]; const b = g.v[o]; const h = Math.max(0.14 - Math.abs(a - b), 0) / 0.14; fist.v[o] = Math.min(a, b) - h * h * 0.035; }
    }
    fist.add([cone([1.95, 1.0, -0.4], [2.05, 2.7, -1.35], 0.78, 0.68), cone([2.05, 2.7, -1.35], [0.55, 3.35, -2.05], 0.66, 0.52)], 0.2);
    const cuff = field([-3, -2.6, -3], [3, 2.4, 3], 0.18);
    cuff.add(cone([0, -1.6, 0], [0, 1.1, 0], 1.75, 1.6));
    for (const s of ['L', 'R']) {
      const e = J.elbow[s]; const w = J.wrist[s];
      const y = unit(sub(w, e));
      const own = (v) => (s === 'L' ? v : mirrorX(v));
      const z = across(O.arms ? own(O.arms.out) : s === 'R' ? [-0.75, -0.6, 0.35] : [0.05, -1, 0.35], y);
      // the thumb side: up for the arm lying across the chest, inwards for the raised one
      const x = s === 'R' ? cross(y, z) : mul(cross(y, z), -1);
      const inner = O.arms ? own(O.arms.thumb) : s === 'R' ? [1, 0, 0] : [0, 0, 1];
      const X = dot(x, inner) > 0 ? x : mul(x, -1);
      const place = placeAt(w, [X, y, z], 1.06);
      const hand = () => [[`hand${s}`, 1]];
      S.surface(`fist ${s}`, fist, { tris: tris(880), place, skin: hand, ao: 0.5, crease: 0.6, error: 0.03, paint: (p, n, { cav, ridge }) => ({ m: 'fur', s: 1 - 1.0 * cav + 0.08 * ridge - 0.45 * ss(1.4, 0.4, p[1]) }) });
      S.surface(`cuff ${s}`, cuff, { tris: tris(140), place, skin: (p) => wristW(s, p), paint: (p, n) => ({ m: 'navy', s: 0.55 + 0.25 * n[2] }) });
      S.sweep(`forearm wrap ${s}`, {
        ...wrap(5, 0.075), pts: [sub(e, mul(y, 0.5)), lerp3(e, w, 0.3), lerp3(e, w, 0.65), sub(w, mul(y, 0.35))], seg: 26, up: z,
        width: (t) => spline1([2.15, 2.5, 2.2, 1.85], t),
        skin: (p) => { const u = armW(s, p); return u; },
      });
    }
  }

  /** Tufts off the points of the elbows, trailing back. */
  function elbows(S, R) {
    for (const s of ['L', 'R']) {
      const e = J.elbow[s]; const back = unit(add(unit(sub(e, J.shoulder[s])), unit(sub(e, J.wrist[s]))));
      for (let i = 0; i < 2; i++) {
        const dir = unit(add(back, [side(s) * (0.25 * i - 0.1), 0.6, 0.7 - i * 0.5]));
        clump(S, `elbow ${s}.${i}`, { root: add(add(e, mul(back, 0.9)), mul(unit(sub(J.shoulder[s], e)), 0.9)), dir, end: unit(add(dir, [0, 0.4, 0.1])), out: across([side(s), 0, 0.5], dir), L: 2.3 - i * 0.3, W: 0.62, seg: 5, skin: () => [[`arm${s}`, 1]] }, R, 2);
      }
    }
  }

  function head(S) {
    const at = { place: headPlace, whole: true, skin: () => [['head', 1]] };
    const M = (q) => both(q);
    const f = field([-6, -9.5, -5], [6, 5.5, 6], 0.14);
    f.add(ell([3.3, 3.5, 2.7], [0, 0.9, 0.5]));
    f.add(cone([0, -1.6, -0.7], [0, -5.4, -0.95], 2.25, 1.3), 1.3);                                 // a broad, blunt dragon's snout
    f.add(ell([1.62, 1.35, 0.98], [0, -5.8, -0.82]), 0.7);
    f.add(cone([0, -2.0, 1.25], [0, -5.9, 0.15], 0.85, 0.6), 0.9);                              // the bridge of the nose
    f.add(M(ell([0.55, 0.8, 0.45], [0.82, -6.35, -0.1])), 0.4);                                // flared nostrils
    f.add(M(cone([0.95, -6.0, -1.5], [3.1, -1.2, -1.45], 0.48, 0.85)), 0.5);                    // the lip, running back into the cheek
    f.add(M(cone([2.2, -2.9, -0.45], [4.1, 0.8, 0.35], 0.7, 0.95)), 0.6);                       // cheekbones
    f.add(M(cone([0.62, -4.3, 0.85], [2.5, -2.75, 1.95], 0.34, 0.52)), 0.6);
    f.add(M(cone([2.5, -2.75, 1.95], [4.0, -1.0, 2.75], 0.52, 0.14)), 0.45);                     // the brows, up and out: a scowl
    f.add(M(cone([0.5, -2.8, 1.7], [2.6, -0.8, 2.7], 0.6, 0.9)), 0.8);                          // filled in up to the horns
    for (let i = 0; i < 3; i++) f.add(ell([0.5 - i * 0.05, 0.42, 0.3], [0, -3.4 - i * 0.95, 1.28 - i * 0.33]), 0.2);   // scale plates down the nose
    f.sub(M(ell([1.3, 1.0, 0.4], [2.15, -3.65, 0.6], tiltEye())), 0.22);
    f.sub(M(ell([0.24, 0.4, 0.13], [0.95, -6.95, -0.02], [[0.8, 0, 0.6], [0, 1, 0], [-0.6, 0, 0.8]])), 0.12);
    for (let i = 0; i < 3; i++) f.sub(M(cone([0.75, -3.9 - i * 0.8, 0.75 - i * 0.24], [1.55, -3.9 - i * 0.7, -0.15 - i * 0.2], 0.06, 0.05)), 0.24);   // the snarl's wrinkles
    f.sub(rbox([4.6, 5, 1.4], [0, -4.8, -3.45], 0.2), 0.12);                                    // the mouth's roof
    const eyeP = [2.15, -3.4, 0.6];
    S.surface('head', f, {
      ...at, tris: tris(3650), crease: 0.7, error: 0.03, colour: 1.1,
      paint: (p, n, { cav, ridge }) => {
        const q = [Math.abs(p[0]) - eyeP[0], p[1] - eyeP[1], p[2] - eyeP[2]];
        const T = tiltEye();
        const e = Math.hypot(dot(T[0], q) / 1.42, dot(T[1], q) / 1.6, (dot(T[2], q) - 0.04) / 0.56);
        if (e < 1) return { m: 'ink', s: 0.4 };
        if (p[2] < -1.95 && n[2] < -0.6) return { m: 'mouth', s: 0.5 };
        if (Math.hypot((Math.abs(p[0]) - 0.95) / 0.32, (p[1] + 6.95) / 0.5, (p[2] + 0.02) / 0.17) < 1) return { m: 'navy', s: 0.3 };
        const lash = ss(1.5, 1.0, e) * 0.3;
        return { m: 'fur', s: 0.99 - 0.95 * cav + 0.12 * ridge - lash - 0.25 * ss(-1.0, 0.8, p[1]) };
      },
    });
    // the jaw: its own joint, so it can roar
    const j = field([-4, -8, -5.4], [4, 3, -0.6], 0.15);
    j.add(cone([0, 0.6, -2.7], [0, -4.4, -2.75], 1.7, 1.2));
    j.add(M(cone([2.5, 0.8, -2.1], [0.85, -4.9, -2.5], 0.8, 0.62)), 0.5);
    j.add(ell([1.2, 0.95, 0.75], [0, -5.0, -2.85]), 0.5);
    j.sub(rbox([4.2, 6, 1.0], [0, -3, -1.02], 0.1), 0.1);
    j.sub(cone([0, -0.5, -1.75], [0, -4.8, -1.9], 0.95, 0.6), 0.25);
    S.surface('jaw', j, {
      place: headPlace, whole: true, skin: () => [['jaw', 1]], tris: tris(560), crease: 0.6,
      paint: (p, n, { cav }) => (n[2] > 0.45 && Math.hypot(p[0] / 1.25, (p[1] + 2.6) / 3.0) < 1 ? { m: 'mouth', s: 0.7 } : { m: 'fur', s: 0.86 - 0.7 * cav }),
    });
    for (const [i, [x, y, z, L]] of [[0, -5.2, -3.3, 2.5], [0.8, -4.4, -3.3, 2.2], [-0.8, -4.4, -3.3, 2.2], [1.5, -3.0, -3.2, 2.4], [-1.5, -3.0, -3.2, 2.4], [0, -3.4, -3.8, 2.6]].entries()) {
      const d = headPlace.n(unit([x * 0.25, 0.45, -1]));
      lock(S, `beard ${i}`, { root: headPlace.p([x, y, z]), dir: d, end: headPlace.n(unit([x * 0.2, 1.1, -1])), out: across(headPlace.n([x * 0.6, -1, -0.2]), d), L, W: 0.8, seg: 5, depth: 0.5, skin: () => [['jaw', 1]] });
    }
    S.sweep('tongue', {
      pts: [[0, -0.8, -2.2], [0, -2.6, -1.98], [0, -4.0, -2.05], [0, -5.0, -2.2]].map((p) => headPlace.p(p)), seg: 5, sides: 6, up: [0, 0, 1], whole: true, ao: 0.3,
      width: (t) => 0.85 * Math.sqrt(1 - 0.92 * t ** 3), thick: 0.22, paint: ({ side: x }) => ({ m: 'mouth', s: 0.75 + 0.25 * Math.abs(x) }), skin: () => [['jaw', 1]],
    });
    const teeth = (name, list, joint) => {
      const t = field([-2.4, -7, -3.4], [2.4, -1.5, -0.6], 0.09);
      for (const [a, b, r] of list) t.add(both(cone(a, b, r, 0.05)));
      S.surface(name, t, { place: headPlace, whole: true, skin: () => [[joint, 1]], tris: 40 * list.length * 2, paint: () => ({ m: 'fur', s: 1 }), ao: 0.4 });
    };
    teeth('fangs', [[[1.2, -5.6, -1.6], [1.18, -5.75, -2.7], 0.27], [[0.5, -6.45, -1.5], [0.48, -6.5, -2.15], 0.17], [[1.7, -4.4, -1.65], [1.68, -4.45, -2.25], 0.18]], 'head');
    teeth('lower teeth', [[[0.95, -5.2, -2.25], [0.98, -5.35, -1.55], 0.17], [[1.25, -4.2, -2.2], [1.3, -4.25, -1.7], 0.14]], 'jaw');
    for (const s of ['L', 'R']) {
      const e = field([0.6, -5, -0.6], [3.7, -1.8, 1.8], 0.08);
      e.add(ell([1.12, 0.62, 0.4], [2.12, -3.12, 0.6], tiltEye()));
      S.surface(`eye ${s}`, e, {
        place: s === 'L' ? headPlace : placeAt(HEAD.at, [mul(HB[0], -1), HB[1], HB[2]]), skin: () => [[`eye${s}`, 1]], tris: tris(120), ao: 0,
        paint: (p) => {
          const d = Math.hypot((p[0] - 2.05) / 0.8, (p[2] - 0.6) / 0.4);
          const slit = Math.hypot((p[0] - 2.05) / 0.13, (p[2] - 0.6) / 0.42);
          return slit < 1 ? { m: 'ink', s: 0 } : { m: 'eye', s: 1 - 0.75 * d, glow: 1 };
        },
      });
    }
  }
  /** The eye's own axes: turned out to the side of the head, its outer corner raised. */
  function tiltEye() {
    const x = unit([0.86, 0.46, 0.36]);
    const y = across([0.42, -0.9, 0], x);
    return [x, y, cross(x, y)];
  }

  function antlers(S) {
    const H = (p) => headPlace.p(p);
    const paint = ({ t, a }) => ({ m: O.horn, s: 0.2 + 0.72 * ss(0, 0.45, t) + 0.1 * Math.sin(a * 3 + t * 16) });
    const skin = () => [['head', 1]];
    for (const m of [1, -1]) {
      const X = (p) => H([p[0] * m, p[1], p[2]]);
      const beam = [[1.75, -2.0, 2.5], [2.6, -1.9, 4.4], [4.1, -0.7, 5.9], [5.1, 1.1, 7.2], [5.3, 2.4, 9.2]];
      const horn = (name, pts, r0, r1, seg, sides) => S.sweep(name, {
        pts: pts.map(X), seg, sides, up: [0, -1, 0.3], width: (t) => mix(r0, r1, t ** 0.85), paint, skin, bump: (t, a) => 0.07 * Math.sin(t * 40 + a),
      });
      horn(`antler ${m}`, beam, 0.98, 0.1, 18, 8);
      horn(`tine a ${m}`, [[2.55, -1.9, 4.3], [2.6, -3.0, 5.2], [2.4, -3.3, 6.6]], 0.64, 0.07, 7, 6);
      horn(`tine b ${m}`, [[4.0, -0.8, 5.8], [4.1, -1.6, 7.0], [3.7, -1.5, 8.5]], 0.6, 0.07, 7, 6);
      horn(`tine c ${m}`, [[4.9, 0.8, 7.0], [6.1, 0.9, 7.7], [6.9, 1.6, 8.8]], 0.52, 0.07, 7, 6);
    }
  }

  function mane(S, R, jit) {
    // the mass the locks grow from, in the shade between them
    const C = [0, 0.9, 31.6]; const E = [5.6, 4.6, 5.2];
    const f = field([-8.5, -5, 17.5], [8.5, 9, 38.5], 0.32);
    f.add(ell(E, C));
    f.add(ell([6.4, 3.0, 5.4], [0, 3.4, 27.0]), 2);
    f.add(ell([5.0, 1.9, 4.0], [0, 4.1, 22.8]), 2);
    S.surface('mane mass', f, { tris: tris(900), error: 0.2, paint: (p) => ({ m: O.hair, s: p[1] > 1 ? 0.62 : 0.34 }), skin: (p) => (p[2] > 30.5 || p[1] < 0 ? headHairW(p, 0) : backHairW(p)) });

    // rows round the face, front to back: [angle from straight ahead, how many, splay, length, width, first angle]
    const rows = [
      [44, 16, 1.0, 4.6, 1.0, 0], [62, 17, 0.95, 6.2, 1.2, 9], [82, 16, 0.8, 7.6, 1.35, 0], [104, 13, 0.62, 8.2, 1.45, 10], [128, 12, 0.36, 8.0, 1.5, 0], [150, 9, 0.2, 7.6, 1.55, 20],
    ];
    rows.forEach(([th, n, splay, L0, W0, off], r) => {
      for (let i = 0; i < n; i++) {
        const phi = (i / n) * 360 + off + jit(5);
        const a = phi * DEG; const t = (th + jit(5)) * DEG;
        const sn = Math.sin(a); const cs = Math.cos(a);
        const below = sn < -0.66 && r < 4;
        if (r > 3 && sn < -0.3) continue;
        if (below && r > 0) continue;   // the throat and the chest stay bare; the back has its own rows
        const root = [C[0] + E[0] * Math.sin(t) * cs, C[1] - E[1] * Math.cos(t), C[2] + E[2] * Math.sin(t) * sn];
        const nrm = unit([(root[0] - C[0]) / E[0] ** 2, (root[1] - C[1]) / E[1] ** 2, (root[2] - C[2]) / E[2] ** 2]);
        const flow = unit([E[0] * Math.cos(t) * cs, E[1] * Math.sin(t), E[2] * Math.cos(t) * sn]);
        const low = ss(0.35, -0.45, sn); const high = ss(0.35, 0.95, sn);
        // it leaves the skin outwards, then the wind takes it: back, up over the crown, down past the shoulders
        const dir = unit(add(add(flow, mul(nrm, splay)), [cs * 0.1 + jit(0.1), 0, sn * 0.1 + jit(0.1)]));
        const end = unit(add(mul(dir, 0.55), [cs * 0.25 + jit(0.18), 0.6 + 0.12 * r, (0.5 + O.up - 0.27 * r) * high - 0.85 * low + 0.12 - 0.12 * r + jit(0.14)]));
        const L = L0 * (below ? 0.6 : 1) * (1 + 0.12 * high) * (1 + jit(0.17));
        clump(S, `mane ${r}.${i}`, {
          m: O.hair,
          root, dir, end, out: across(add(nrm, [0, -0.25, 0]), dir), L, W: W0 * (1 + jit(0.14)), base: r > 2 ? 0.58 : 0.22, tone: jit(0.05) - 0.03 * (i % 2),
          seg: (r < 1 ? 6 : 7) - (O.q < 1 ? 1 : 0), skin: (p, { t: u }) => headHairW(p, u),
        }, R, r === 0 ? 2 : 3);
      }
    });
    // hair on the head itself: the forelock between the horns, tufts beside them, whiskers of fur off the cheekbones and jaw
    const H = (p) => headPlace.p(p); const D = (v) => headPlace.n(unit(v));
    const tuft = (name, p, d, e, o, L, W, seg = 6, n = 2) => clump(S, name, { m: O.hair, root: H(p), dir: D(d), end: D(e), out: across(D(o), D(d)), L, W, seg, depth: 0.45, tone: jit(0.03), skin: (q, { t }) => headHairW(q, t * 0.6) }, R, n);
    tuft('forelock 0', [0, -1.9, 2.5], [0, -0.35, 1], [0, 0.55, 1], [0, -1, 0.3], 6.8, 1.35, 9, 3);
    // the scalp behind the horns: only seen when it bows its head
    [[0, 0.1, 3.0, 5.4, 1.5], [1.7, 0.2, 2.8, 5.2, 1.35], [-1.7, 0.2, 2.8, 5.2, 1.35], [0.9, 1.6, 3.1, 5.2, 1.5], [-0.9, 1.6, 3.1, 5.2, 1.5]]
      .forEach(([x, y, z, L, W], i) => tuft(`scalp ${i}`, [x, y, z], [x * 0.12, 0.35, 1], [x * 0.14, 1.2, 0.55], [x * 0.1, -1, 0.4], L, W, 6));
    for (const m of [1, -1]) {
      tuft(`forelock 1 ${m}`, [0.85 * m, -1.5, 2.6], [0.35 * m, -0.2, 1], [0.35 * m, 0.7, 0.9], [0.3 * m, -1, 0.3], 5.2, 1.15, 8);
      if (O.mark) {
        tuft(`forelock 2 ${m}`, [1.15 * m, -2.3, 2.5], [0.5 * m, -0.35, 0.9], [0.5 * m, 0.4, 1], [0.1 * m, -1, 0.2], 3.4, 0.8);
        // the two long locks that hang over the chest
        clump(S, `chest lock ${m}`, { m: O.hair, root: [4.2 * m, -3.6, 29.4], dir: unit([0.55 * m, -0.75, -0.6]), end: unit([-0.12 * m, -0.05, -1]), out: across([0.3 * m, -1, 0.1], unit([0.55 * m, -0.75, -0.6])), L: 7.4, W: 1.3, seg: 7, skin: (p) => headHairW(p, 0.5) }, R, 3);
      } else tuft(`forelock 2 ${m}`, [0.5 * m, -2.9, 2.0], [0.25 * m, -0.5, 0.9], [0.2 * m, 0.4, 1], [0.1 * m, -1, 0.2], 2.9, 0.8);
      tuft(`temple 1 ${m}`, [2.9 * m, -0.9, 2.5], [0.7 * m, 0, 0.8], [0.6 * m, 0.9, 0.5], [0.5 * m, -1, 0.4], 4.8, 1.2, 7);
      tuft(`temple 2 ${m}`, [3.5 * m, -0.7, 1.7], [1 * m, 0.1, 0.35], [0.7 * m, 1, 0.15], [0.4 * m, -1, 0.4], 4.6, 1.15, 7);
      tuft(`cheek 1 ${m}`, [3.6 * m, -0.9, 0.5], [1 * m, 0.25, 0.02], [0.7 * m, 1, -0.2], [0.4 * m, -1, 0.3], 4.4, 1.15);
      tuft(`cheek 2 ${m}`, [3.4 * m, -1.0, -0.7], [1 * m, 0.25, -0.35], [0.6 * m, 1, -0.6], [0.5 * m, -1, 0.2], 4.2, 1.15);
      tuft(`cheek 3 ${m}`, [2.8 * m, -1.0, -2.0], [0.8 * m, 0.3, -0.7], [0.45 * m, 0.8, -1], [0.5 * m, -1, 0], 3.8, 1.1);
    }
    // down the back to the sash: long overlapping rows, the lower ones first
    const back = [[36.0, 5, 3.6, 6.4], [35.0, 7, 4.8, 7.4], [31.2, 6, 5.9, 7.4], [27.6, 7, 6.4, 7.0], [24.6, 6, 5.4, 6.4], [22.2, 5, 4.0, 5.0], ...(O.mark ? [[29.2, 6, 5.4, 6.6]] : [])];
    back.forEach(([z, n, half, L0], r) => {
      for (let i = 0; i < n; i++) {
        const u = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
        const x = u * half + jit(0.35);
        const y = (z > 35 ? 3.2 : z > 31 ? 5.0 : 6.2) - 0.1 * x * x;
        const nrm = unit([x * 0.16, 1, 0.12]);
        const dir = unit([u * 0.34 + jit(0.08), (z > 35 ? 0.85 : z > 32 ? 0.5 : 0.3) - 0.12 * Math.abs(u), z > 35 ? -0.75 : -1]);
        clump(S, `back ${r}.${i}`, {
          m: O.hair,
          root: [x, y - 0.5 + (r < 2 ? 0.5 : 0), z + jit(0.4)], dir, end: unit(add(dir, [u * 0.12 + jit(0.12), z > 32 ? -0.12 : 0.25, z > 32 ? -0.6 : 0])), out: across(nrm, dir), L: L0 * (1 - 0.14 * Math.abs(u) + jit(0.1)), W: 1.4 + jit(0.12), base: r < 2 ? 0.72 : 0.5, depth: r < 2 ? 0.1 : 0.6,
          tone: jit(0.05) - 0.02 * r, seg: O.q < 1 ? 5 : 6, skin: (p) => backHairW(p),
        }, R);
      }
    });
    // over the shoulders
    for (const m of [1, -1]) for (let i = 0; i < 4; i++) {
      const nrm = unit([m, 0.25 + i * 0.25, 0.25]);
      const dir = unit([m * (0.5 - i * 0.08), 0.42, -0.85]);
      clump(S, `shoulder ${m}.${i}`, {
        m: O.hair,
        root: [m * (5.6 - i * 0.2), 1.0 + i * 1.25, 29.8 - i * 1.0], dir, out: across(nrm, dir), end: unit(add(dir, [m * 0.15, 0.25, -0.1])), L: 6.8 + jit(0.7), W: 1.3, seg: 7,
        tone: jit(0.05), skin: (p) => backHairW(p),
      }, R);
    }
  }

  function tail(S, R, jit) {
    const seg = 44; const sides = 14;
    S.sweep('tail', {
      pts: TAIL, seg, sides, weave: true, up: [0, 0.5, 1], width: (t) => spline1(TAIL_R, t),
      bump: (t, a) => 0.018 * Math.sin(t * seg * Math.PI) * Math.cos(a * sides * 0.5),
      paint: ({ t, a, n }) => {
        const i = Math.round(t * seg); const j = Math.round((a / (Math.PI * 2)) * sides);
        const scale = (i + j) % 2 ? 0.04 : -0.1;
        return { m: t > 0.6 ? O.hair : 'fur', s: 0.93 + scale - 0.22 * ss(0.1, -0.8, n[2]) };
      },
      skin: (p, { t }) => tailW(t),
    });
    // the plume: a brush of long strands that rides over the top of the curl with the tail and falls off its far side
    const N = 24;
    for (let i = 0; i < N; i++) {
      const u = mix(0.6, 0.97, i / (N - 1));
      const c = tailAt(u); const tan = unit(sub(tailAt(Math.min(1, u + 0.01)), tailAt(u - 0.01)));
      const a = i * 2.4 + 0.6;
      const e1 = across([0, 1, 0], tan); const e2 = cross(tan, e1);
      const s = unit(add(mul(e1, Math.cos(a)), mul(e2, Math.sin(a))));
      const q = ss(0.6, 0.86, u);
      const on = tailAt(Math.min(1, u + 0.16)); const ahead = unit(sub(on, c));
      const dir = unit(add(tan, mul(s, mix(0.55, 0.62, q))));
      clump(S, `plume ${i}`, {
        m: O.hair,
        root: add(c, mul(s, spline1(TAIL_R, u) * 0.7)), dir, end: unit(add(add(ahead, mul(s, 0.3)), [0.12, 0, -0.75 * q])), out: across(s, dir),
        L: mix(4.0, 7.0, q) * (1 + jit(0.12)), W: mix(1.0, 1.25, q), depth: 0.4, tone: jit(0.05), seg: 6,
        skin: (p, { t }) => tailW(Math.min(0.92, u + 0.06 * t)),
      }, R, i % 2 ? 2 : 3);
    }
  }

  function wind(S) {
    RINGS.forEach((r, i) => {
      const [tx, ty] = [r.tilt[0] * DEG, r.tilt[1] * DEG];
      const pt = (a, rad, z) => {
        let [x, y, w] = [Math.cos(a) * rad, Math.sin(a) * rad, z];
        [y, w] = [y * Math.cos(tx) - w * Math.sin(tx), y * Math.sin(tx) + w * Math.cos(tx)];
        [x, w] = [x * Math.cos(ty) + w * Math.sin(ty), -x * Math.sin(ty) + w * Math.cos(ty)];
        return add(r.at, [x, y, w]);
      };
      // each gust: a flat crescent that starts and ends in a point, drifting inwards and up as it goes round
      const gust = (name, a0, a1, rad, drift, w, z, glow, seg) => {
        const pts = Array.from({ length: 17 }, (_, k) => { const u = k / 16; return pt(mix(a0, a1, u) * DEG, rad + drift * u, z + 0.9 * (u - 0.5)); });
        S.sweep(name, {
          pts, seg, sides: 4, up: (t) => { const c = pts[Math.round(t * 16)]; return unit([c[0] - r.at[0], c[1] - r.at[1], 11]); }, round: 0.2, caps: false, occludes: false, ao: 0,
          width: (t) => w * Math.sin(Math.PI * clamp(t, 0.003, 0.997)) ** 0.85, thick: 0.13,
          paint: ({ t, side: x }) => {
            const core = 1 - Math.abs(x + 0.15);
            const s = 0.18 + 0.72 * ss(0.1, 0.95, core) + 0.1 * Math.sin(t * 24 + i);
            return { m: 'wind', s, glow: glow * 0.8 * ss(0.55, 1, core) };
          },
          skin: () => [[`ring${i + 1}`, 1]],
        });
      };
      gust(`ring ${i + 1}`, r.a0, r.a0 + 262, r.R, -0.8, 0.86, 0, 1, 34);
      gust(`ring ${i + 1} inner`, r.a0 + 62, r.a0 + 236, r.R - 2.1, -0.6, 0.42, 0.45, 0.7, 24);
      gust(`ring ${i + 1} wisp`, r.a0 + 12, r.a0 + 150, r.R + 1.5, -0.5, 0.32, -0.5, 0.3, 18);
    });
  }

  /** Flames standing off the crown: tall upright tongues behind the mane's own spikes, on a joint that flickers. */
  function crown(S, R, jit) {
    const N = 9;
    for (let i = 0; i < N; i++) {
      const a = mix(-78, 78, i / (N - 1)) * DEG;
      const root = [Math.sin(a) * 6.6, 3.0, 33.0 + Math.cos(a) * 4.8];
      const dir = unit([Math.sin(a) * 0.95, 0.12, Math.cos(a) * 0.8 + 0.45]);
      const L = (10.2 - 3.2 * Math.abs(Math.sin(a))) * (i % 2 ? 0.76 : 1) * (1 + jit(0.08));
      clump(S, `flame ${i}`, {
        m: 'flame', root, dir, end: unit(add(dir, [jit(0.3) + 0.25 * Math.sin(a), 0.2, 0.9])), out: across([0, -1, 0.2], dir), L, W: 1.7, T: 0.22, seg: 7, base: 0.5, glow: 0.3,
        skin: (p, { t }) => { const k = ss(0.05, 0.5, t); return [['crest', 1 - k], ['flame', k]]; },
      }, R, 2);
    }
  }

  /** The ringed white eye on the forehead. */
  function mark(S) {
    const c = [0, -3.0, 2.2]; const n = unit([0, -0.72, 0.7]); const x = [1, 0, 0]; const y = cross(n, x);
    const f = field([-1.4, -4.4, 0.8], [1.4, -1.6, 3.6], 0.11);
    f.add(ell([0.95, 0.95, 0.42], c, [x, y, n]));
    S.surface('mark', f, { tris: 260, place: headPlace, whole: true, ao: 0.2, colour: 1.6, skin: () => [['head', 1]], paint: (p) => {
      const q = sub(p, c); const r = Math.hypot(dot(q, x), dot(q, y));
      return r > 0.4 && r < 0.72 ? { m: 'mark', s: 0.6 } : { m: 'fur', s: 1 };
    } });
  }

  /** Lightning crackling off the body: [centre, size, turn] each, on its own joint. */
  function sparks(S) {
    SPARKS.forEach(([c, k, turn], i) => {
      const zig = [[0.2, 2.6], [1.1, 1.5], [-0.7, 0.9], [0.5, -0.4], [-0.5, -1.2], [0.1, -2.6]].map(([x, z]) => [c[0] + (x * Math.cos(turn) - z * Math.sin(turn)) * k, c[1], c[2] + (x * Math.sin(turn) + z * Math.cos(turn)) * k]);
      const pts = zig.slice(1).flatMap((q, j) => [0, 1 / 3, 2 / 3].map((t) => lerp3(zig[j], q, t))).concat([zig[zig.length - 1]]);
      S.sweep(`spark ${i}`, {
        pts, seg: 15, sides: 4, up: [0, -1, 0], caps: false, occludes: false, ao: 0, width: (t) => 0.3 * k * Math.sin(Math.PI * clamp(t, 0.02, 0.98)) ** 0.5, thick: 0.12,
        paint: ({ side: x }) => ({ m: 'wind', s: 0.95 - 0.4 * Math.abs(x), glow: 0.9 }), skin: () => [[`spark${i + 1}`, 1]],
      });
    });
  }

  return { J, HEAD, TAIL, TAIL_JOINTS, tailAt, RINGS, SASH, SPARKS, build };
}

const Z = make();
export const build = Z.build;
export default Z;
