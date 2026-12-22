// Raikitsune (Electric / Ghost, legendary): a nine-tailed thunder fox. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: nine huge bushy tails fanned in a ring behind it, orange with black teal-sheened tips (the lowest one on
// its left is cream-tipped), pale lightning crawling over them; a lean fox crouched upright on black-socked legs with steel
// greaves and white claws; a narrow scowling face, cream below and orange above, slanted cyan eyes, tall black-tipped ears;
// a cyan scarf wound round the neck with a loop and two long ribbons off its left side, a cyan medallion with a white
// swirl on the chest; the right paw holds up a crackling blue orb, the left forearm wears a spiked silver bracer.
// The stance is the game's: facing -Y, the fan upright behind it with the tips swept back.
import {
  DEG, across, add, both, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rng, sculpture, spline, spline1, ss, sub, unit,
} from '../src/sculpt.mjs';
import { SIDES, flameClump, flameLock, sideOf, skinBy } from './sunjaw.mjs';

const RAMPS = {
  fur: [[0, '#2c0c06'], [0.2, '#7a1e08'], [0.4, '#c23606'], [0.6, '#ec5a06'], [0.78, '#ff7c0c'], [0.92, '#ff9a26'], [1, '#ffc058']],
  black: [[0, '#07080b'], [0.35, '#191c23'], [0.65, '#30404a'], [0.85, '#4c6e78'], [1, '#7cb0b6']],
  cream: [[0, '#5a3420'], [0.35, '#b88a56'], [0.65, '#ecca8e'], [0.88, '#ffe8bc'], [1, '#fff8e4']],
  scarf: [[0, '#062c40'], [0.3, '#0c5c74'], [0.55, '#129cb2'], [0.8, '#2ed4e0'], [1, '#a4f8f4']],
  steel: [[0, '#1c242a'], [0.3, '#4a5a62'], [0.6, '#92a4ac'], [0.85, '#d4e2e6'], [1, '#ffffff']],
  bolt: [[0, '#1590a8'], [0.5, '#3ce0e8'], [1, '#dcfffc']],
  orb: [[0, '#0a4a9a'], [0.4, '#1c98e0'], [0.75, '#5ce0fa'], [1, '#eaffff']],
  ink: [[0, '#050508'], [1, '#1c1c28']],
  mouth: [[0, '#1c0408'], [1, '#8a2830']],
  eye: [[0, '#053a7a'], [0.5, '#12a4dc'], [1, '#b8fbff']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const STEP = { L: -1.0, R: 0.8 };
const legAt = (p, k) => ({ L: [p[0], p[1] + STEP.L * k, p[2]], R: [-p[0], p[1] + STEP.R * k, p[2]] });
export const J = {
  body: [0, 0.8, 13.0], chest: [0, 0.4, 17.4], head: [0, -0.4, 24.4],
  hip: legAt([3.0, 1.0, 12.4], 0), knee: legAt([6.7, -2.6, 8.4], 0.7), ankle: legAt([7.6, 1.5, 3.7], 1),
  shoulder: { L: [4.3, 0.4, 20.6], R: [-4.3, 0.4, 20.6] }, elbow: { L: [8.0, 1.4, 16.4], R: [-8.4, -0.2, 17.2] }, wrist: { L: [8.4, -2.9, 13.2], R: [-11.4, -4.0, 16.8] },
};
export const HEAD = { at: [0, -1.7, 27.2], pitch: 3, k: 1.2 };
const HB = [[1, 0, 0], [0, Math.cos(HEAD.pitch * DEG), Math.sin(HEAD.pitch * DEG)], [0, -Math.sin(HEAD.pitch * DEG), Math.cos(HEAD.pitch * DEG)]];
const headPlace = placeAt(HEAD.at, HB, HEAD.k);
const EYE = [1.42, -2.72, 0.28];
J.jaw = headPlace.p([0, -0.3, -1.3]);
J.eye = { L: headPlace.p(EYE), R: headPlace.p([-EYE[0], EYE[1], EYE[2]]) };
J.ear = { L: headPlace.p([1.7, 0.3, 2.0]), R: headPlace.p([-1.7, 0.3, 2.0]) };
export const ORB = { at: [-12.6, -6.4, 21.0], r: 2.7 };

/** The nine tails: the angle from straight up (towards +X), the length, how far the tip sweeps back, the bend, cream tip. */
export const TAILS = [
  [-103, 24.0, 5.0, 1.6], [-77, 25.0, 7.0, 1.8], [-51, 26.0, 8.0, 1.5], [-25, 27.0, 8.6, 1.2], [1, 27.6, 9.6, 0.6],
  [27, 27.0, 8.6, -1.2], [53, 26.0, 8.0, -1.5], [79, 25.0, 7.0, -1.8], [109, 21.5, 4.4, -1.6, true],
].map(([deg, L, back, bend, cream]) => {
  const d = [Math.sin(deg * DEG), 0, Math.cos(deg * DEG)]; const s = [d[2], 0, -d[0]]; const b0 = [d[0] * 0.9, 3.2, 12.8 + d[2] * 0.9];
  // out of the rump, round, and hooked up at the tip
  const at = (u, y, k) => add(add(b0, mul(d, L * u)), add(mul(s, -bend * k), [0, y, 0]));
  return { pts: [at(0, 0, 0), at(0.2, 2.2, 0.6), at(0.42, 0.55 * back, 1.3), at(0.64, 0.8 * back, 1.4), at(0.86, 0.95 * back, 0.1), add(at(1, back, -2.6), [0, 0, 1.0])], L, cream: !!cream, deg };
});
J.tail = TAILS.map((t) => [t.pts[0], spline(t.pts, 0.46)]);

export const RIBBON = [
  [[3.6, -1.4, 22.6], [6.2, 0.6, 23.4], [9.4, 1.6, 22.2], [12.6, 1.0, 22.4], [15.4, 0.6, 20.6], [17.8, 0.4, 20.0]],
  [[3.4, -1.2, 23.4], [5.4, 0.4, 26.0], [8.0, 1.4, 27.8], [10.8, 1.4, 27.0], [12.2, 1.2, 25.0], [14.0, 1.4, 24.6]],
];

// ---- skin weights ---------------------------------------------------------------------------------------------------

const BONES = [
  ['body', ell([3.2, 2.7, 3.2], [0, 0.8, 12.8])], ['chest', ell([3.8, 3.0, 4.0], [0, 0.4, 19.6])],
  ...SIDES.flatMap((s) => [
    [`arm${s}`, cone(J.shoulder[s], J.elbow[s], 1.6, 1.3)], [`fore${s}`, cone(J.elbow[s], J.wrist[s], 1.3, 1.3)],
    [`leg${s}`, cone(J.hip[s], J.knee[s], 2.6, 2.0)], [`shin${s}`, cone(J.knee[s], J.ankle[s], 1.8, 1.3)], [`foot${s}`, cone(J.ankle[s], add(J.ankle[s], [0, -3, -2.6]), 1.4, 1.4)],
  ]),
];
const bodyW = skinBy(BONES, 1.4);
const limbW = (keep) => (p) => { const w = bodyW(p).filter(([j]) => keep.test(j)); return w.length ? w : [['body', 1]]; };
const headW = () => [['head', 1]];

export function build() {
  const S = sculpture(RAMPS);
  const R = rng(9119);
  const jit = (a) => (R() * 2 - 1) * a;
  torso(S, R); legs(S); feet(S); arms(S, R); head(S); headFur(S, R, jit); ears(S); scarf(S); tails(S, R, jit); orb(S, R);
  return S.finish({ aoGain: 0.8, lift: 0.14, cull: 0.004 });
}

/** A crackle of lightning: thin straight bars from point to point, thinning to the end. */
function bolt(S, name, pts, w, skin, { up = [0, -1, 0.2], s = 0.75, glow = 0.7 } = {}) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i]; const b = pts[i + 1]; const k = 1 - 0.75 * (i / (pts.length - 1)); const k2 = 1 - 0.75 * ((i + 1) / (pts.length - 1)); const d = mul(unit(sub(b, a)), w * 0.45);
    S.sweep(`${name}.${i}`, { pts: [sub(a, d), add(b, d)], seg: 1, sides: 4, up, width: (t) => w * mix(k, k2, t), thick: (t) => w * 0.55 * mix(k, k2, t), occludes: false, ao: 0, caps: i === pts.length - 2, paint: () => ({ m: 'bolt', s, glow }), skin: (p) => skin(p) });
  }
}

const belly = (p, n) => ss(0.35, -0.25, n[1] + 0.1) * ss(2.3 - 0.5 * ss(18, 13, p[2]) + 0.1 * Math.sin(p[2] * 3.2), 1.5 - 0.5 * ss(18, 13, p[2]) + 0.1 * Math.sin(p[2] * 3.2), Math.abs(p[0]));

function torso(S, R) {
  const f = field([-10.5, -5.5, 9.4], [10.5, 5.6, 26], 0.22);
  f.add(ell([3.9, 3.0, 3.9], [0, 0.4, 19.4]));
  f.add(ell([2.9, 2.5, 3.4], [0, 0.5, 14.8]), 1.8);
  f.add(ell([3.5, 2.9, 2.5], [0, 0.9, 12.4]), 1.2);
  f.add(cone([0, 0.4, 21], [0, -0.6, 25.2], 2.4, 1.9), 1.4);
  f.add(both(ell([1.9, 1.1, 1.6], [1.6, -1.9, 20.0])), 0.8);
  f.add(both(ell([1.1, 1.4, 2.4], [2.6, -0.2, 16.6])), 0.9);
  for (const s of SIDES) {
    const a = J.shoulder[s]; const b = J.elbow[s];
    f.add(ell([1.9, 1.9, 2.1], a), 0.35); f.add(cone(a, b, 1.55, 1.2), 0.5);
    f.add(ell([1.25, 1.35, 1.9], lerp3(a, b, 0.55)), 0.4);
    f.add(cone(b, lerp3(b, J.wrist[s], 0.4), 1.25, 1.2), 0.4);
  }
  S.surface('torso', f, {
    tris: 2300, crease: 0.8, ao: 0.45, whole: true,
    paint: (p, n, { cav, ridge }) => {
      const s = p[0] > 0 ? 'L' : 'R'; const ax = sub(J.elbow[s], J.shoulder[s]); const t = dot(sub(p, J.shoulder[s]), ax) / dot(ax, ax);
      if (Math.abs(p[0]) > 4 && t > 0.66 + 0.04 * Math.sin(p[1] * 6 + p[2] * 3)) return { m: 'black', s: 0.55 - 0.9 * cav + 0.2 * n[2] };
      const b = belly(p, n);
      if (b > 0.5) return { m: 'cream', s: 0.88 - 1.0 * cav + 0.1 * ridge - 0.12 * ss(16, 12, p[2]) };
      return { m: 'fur', s: 0.72 - 1.2 * cav + 0.3 * (ridge - 0.2) - 0.18 * ss(0.1, 1, n[1]) + 0.1 * n[2] + 0.05 * Math.sin(p[2] * 6 + p[0] * 5) };
    },
    skin: limbW(/^(body|chest|arm|fore)/),
  });
  // the chest's ruff under the scarf and tufts at the hips
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 0.95; const dir = unit([x * 0.12, -0.7, -1]);
    flameClump(S, `ruff ${i}`, { root: [x, -2.9 + Math.abs(x) * 0.25, 21.5], dir, end: unit([x * 0.05, 0.1, -1]), out: across([x * 0.2, -1, 0.2], dir), hook: [0, -0.3, 0.1], L: 3.6 - Math.abs(x) * 0.4, W: 0.72, seg: 5, base: 0.5, m: Math.abs(i - 2) < 2 ? 'cream' : 'fur', skin: () => [['chest', 1]] }, R, 2);
  }
  for (const s of SIDES) for (let i = 0; i < 3; i++) {
    const o = sideOf(s); const dir = unit([o * 0.7, 0.25 + 0.3 * i, -0.75]);
    flameClump(S, `hip ${s}.${i}`, { root: [o * (3.0 - i * 0.3), 0.2 + i * 1.0, 13.6], dir, end: unit(add(dir, [0, 0.2, -0.5])), out: across([o, 0.4 * i, 0.3], dir), hook: [o * 0.4, 0, 0.1], L: 3.6, W: 0.95, seg: 5, base: 0.35, skin: () => [['body', 0.6], [`leg${s}`, 0.4]] }, R, 2);
  }
}

function legs(S) {
  for (const s of SIDES) {
    const h = J.hip[s]; const k = J.knee[s]; const a = J.ankle[s]; const o = sideOf(s);
    const f = field([Math.min(o * 0.4, o * 10.6), -6.6, 1.6], [Math.max(o * 0.4, o * 10.6), 5.4, 15.4], 0.2);
    f.add(cone(h, k, 2.75, 1.75)); f.add(ell([1.9, 1.7, 2.7], add(lerp3(h, k, 0.5), [o * 0.5, -0.9, 0.3])), 0.6);
    f.add(ell([1.15, 0.9, 1.1], add(k, [0, -1.0, 0])), 0.4);
    f.add(cone(k, a, 1.6, 1.0), 0.6); f.add(ell([1.15, 1.2, 1.8], add(lerp3(k, a, 0.32), [0, 0.8, 0])), 0.5);
    f.add(cone(a, add(a, [0, -0.7, -2.0]), 1.15, 1.25), 0.6);
    const th = sub(k, h);
    S.surface(`leg ${s}`, f, {
      tris: 900, crease: 0.8, ao: 0.6,
      paint: (p, n, { cav, ridge }) => {
        const t = dot(sub(p, h), th) / dot(th, th); const edge = 0.7 + 0.1 * Math.sin(Math.atan2(p[0] - h[0], p[1] - h[1]) * 5 + 1);
        return t > edge || p[2] < 6.5 ? { m: 'black', s: 0.52 - 0.9 * cav + 0.35 * (ridge - 0.2) + 0.14 * ss(0.2, -0.9, n[1]) } : { m: 'fur', s: 0.74 - 1.1 * cav + 0.3 * (ridge - 0.2) + 0.1 * ss(0.2, -0.9, n[1]) - 0.2 * ss(edge - 0.3, edge, t) };
      },
      skin: limbW(new RegExp(`^(body|leg${s}|shin${s}|foot${s})`)),
    });
    // steel greaves: three plates lapping down the shin
    const ax = unit(sub(a, k)); const front = across([o * 0.12, -1, 0], ax);
    for (let i = 0; i < 3; i++) {
      const c = add(lerp3(k, a, 0.22 + i * 0.25), mul(front, 0.72 - i * 0.12)); const g = field([-1.8, -1.2, -1.6], [1.8, 1.4, 1.6], 0.14);
      g.add(ell([1.05 - i * 0.08, 0.5, 0.95], [0, 0, 0])); g.add(cone([0, 0.35, 0.6], [0, 0.42, -1.2], 0.3, 0.08), 0.25);
      S.surface(`greave ${s}.${i}`, g, { tris: 90, place: placeAt(c, [cross(front, mul(ax, -1)), front, mul(ax, -1)]), skin: () => [[`shin${s}`, 1]], ao: 0.4, paint: (p, n, { ridge }) => ({ m: 'steel', s: 0.55 + 0.3 * n[2] + 0.4 * (ridge - 0.2) }) });
    }
  }
}

function feet(S) {
  const foot = field([-3.6, -6.4, -0.5], [3.6, 3.4, 4.6], 0.17);
  foot.add(cone([0, 0.2, 3.7], [0, 0, 1.6], 1.15, 1.35)); foot.add(ell([1.75, 2.3, 1.25], [0, -1.4, 1.2]), 0.8);
  const T = [-1.45, 0, 1.45];
  for (const o of T) foot.add(ell([0.82, 1.5, 0.92], [o, -3.3 + Math.abs(o) * 0.25, 0.95]), 0.12);
  foot.sub(cone([-9, 0, -3], [9, 0, -3], 3, 3), 0.1);
  const claws = field([-2.6, -6.6, -0.3], [2.6, -3.4, 1.9], 0.12);
  for (const o of T) { const y = -4.2 + Math.abs(o) * 0.25; claws.add(cone([o, y, 1.1], [o * 1.04, y - 0.9, 0.85], 0.4, 0.3), 0.1); claws.add(cone([o * 1.04, y - 0.9, 0.85], [o * 1.07, y - 1.7, 0.12], 0.3, 0.05), 0.1); }
  for (const s of SIDES) {
    const a = J.ankle[s]; const t = sideOf(s) * 20 * DEG; const place = placeAt([a[0], a[1], 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]], 1.08);
    const skin = (p) => { const w = ss(4.8, 3.0, p[2]); return [[`shin${s}`, 1 - w], [`foot${s}`, w]]; };
    S.surface(`foot ${s}`, foot, { tris: 420, place, skin, crease: 0.7, ao: 0.5, paint: (p, n, { cav }) => ({ m: 'black', s: 0.5 - 0.8 * cav + 0.25 * n[2] }) });
    S.surface(`claws ${s}`, claws, { tris: 170, place, skin, ao: 0.3, paint: (p) => ({ m: 'steel', s: mix(0.55, 1, ss(-4.2, -5.2, p[1])) }) });
  }
}

function arms(S, R) {
  // an open paw: y along the forearm, z out of the back of the hand, four curved fingers and a thumb
  const paw = field([-3, -2.4, -3.4], [3, 5, 2], 0.14); const claws = field([-3, 1.4, -4.4], [3.2, 6, 1.6], 0.11);
  paw.add(cone([0, -1.4, 0], [0, 0.4, 0], 1.05, 1.1)); paw.add(ell([1.45, 1.5, 0.95], [0, 1.2, -0.1]), 0.5);
  const finger = (x, y0, curl, L = 1) => {
    const a = [x, y0, 0.05]; const b = [x * 1.25, y0 + 1.3 * L, 0.0 - curl * 0.3]; const c = [x * 1.32, y0 + 2.2 * L, -0.5 - curl]; const e = [x * 1.3, y0 + 2.7 * L, -1.35 - curl * 1.3];
    paw.add(cone(a, b, 0.62, 0.55), 0.18); paw.add(cone(b, c, 0.55, 0.46), 0.08);
    claws.add(cone(add(c, mul(sub(e, c), -0.1)), e, 0.42, 0.06), 0.05);
  };
  finger(-1.15, 1.5, 0.4, 0.88); finger(-0.4, 1.9, 0.35); finger(0.4, 1.9, 0.35); finger(1.15, 1.5, 0.4, 0.9);
  paw.add(cone([1.2, 0.4, -0.4], [2.3, 1.3, -1.0], 0.55, 0.45), 0.2); claws.add(cone([2.2, 1.25, -0.95], [2.6, 2.1, -1.7], 0.38, 0.05));
  for (const s of SIDES) {
    const e = J.elbow[s]; const w = J.wrist[s]; const y = unit(sub(w, e)); const o = sideOf(s);
    // the right palm is up under the orb; the left hangs, knuckles out
    const z = across(s === 'R' ? [0.15, -0.35, -1] : [0.7, -0.8, 0.15], y); const x = mul(cross(y, z), s === 'R' ? 1 : 1);
    const X = dot(x, s === 'R' ? [0.6, -1, 0] : [-1, -0.4, 0]) > 0 ? x : mul(x, -1);
    const dirH = s === 'R' ? unit(add(y, [-0.1, -0.35, 0.12])) : unit(add(y, [0, -0.1, -0.35])); const zH = across(z, dirH); const XH = dot(cross(dirH, zH), X) > 0 ? cross(dirH, zH) : mul(cross(dirH, zH), -1);
    const place = placeAt(w, [XH, dirH, zH], 1.12); const hand = () => [[`hand${s}`, 1]];
    S.surface(`paw ${s}`, paw, { tris: 640, place, skin: hand, crease: 0.6, ao: 0.5, error: 0.03, paint: (p, n, { cav, ridge }) => ({ m: 'black', s: 0.55 - 0.9 * cav + 0.4 * (ridge - 0.2) + 0.12 * n[2] }) });
    S.surface(`paw claws ${s}`, claws, { tris: 200, place, skin: hand, ao: 0.2, paint: () => ({ m: 'steel', s: 0.92 }) });
    S.sweep(`forearm ${s}`, {
      pts: [sub(e, mul(y, 0.4)), lerp3(e, w, 0.35), lerp3(e, w, 0.7), w], seg: 8, sides: 10, up: z, width: (t) => spline1([1.35, 1.6, 1.35, 1.1], t), ao: 0.6, whole: true,
      paint: ({ a, t }) => ({ m: 'black', s: 0.48 + 0.12 * Math.sin(a) + 0.05 * Math.sin(t * 20) }), skin: limbW(new RegExp(`^(arm|fore)${s}`)),
    });
    const tuft = (i, n) => { const a = (i / n) * 2.4 - 1.2; const out = unit(add(mul(z, Math.cos(a)), mul(X, Math.sin(a)))); const d = unit(add(mul(y, -1), mul(out, 0.45))); flameLock(S, `elbow ${s}.${i}`, { root: add(add(e, mul(y, 0.6)), mul(out, 0.9)), dir: d, end: unit(add(d, [0, 0, 0.3])), out: across(out, d), L: 2.8, W: 0.7, seg: 5, m: 'black', base: 0.4, tone: -0.35, skin: () => [[`fore${s}`, 1]] }); };
    for (let i = 0; i < 3; i++) tuft(i, 2);
  }
  // the bracer on the left forearm: three silver bands, each with a row of spikes, the topmost long
  const e = J.elbow.L; const w = J.wrist.L; const y = unit(sub(w, e)); const z = across([0.85, -0.5, 0.15], y); const x = cross(y, z);
  for (let i = 0; i < 3; i++) {
    const c = lerp3(e, w, 0.2 + i * 0.28); const r = 1.72 - i * 0.12;
    S.sweep(`bracer ${i}`, { pts: [add(c, mul(y, -0.62)), c, add(c, mul(y, 0.62))], seg: 4, sides: 12, up: z, width: (t) => r + 0.18 * Math.sin(Math.PI * t), ao: 0.4, paint: ({ t, a }) => ({ m: 'steel', s: 0.5 + 0.35 * Math.sin(Math.PI * t) + 0.12 * Math.sin(a) }), skin: () => [['foreL', 1]] });
    for (const [k, a, L] of [[0, 0, 3.6 - i * 0.9], [1, 0.9, 1.9 - i * 0.3], [2, -0.9, 1.9 - i * 0.3]]) {
      const out = unit(add(mul(z, Math.cos(a)), mul(x, Math.sin(a)))); const d = unit(add(out, mul(y, -0.9 + 0.2 * k)));
      S.sweep(`spike ${i}.${k}`, { pts: [add(c, mul(out, r * 0.8)), add(add(c, mul(out, r)), mul(d, L * 0.5)), add(add(c, mul(out, r * 0.9)), mul(unit(add(d, mul(y, -0.35))), L))], seg: 4, sides: 5, up: out, width: (t) => 0.52 * (1 - t) + 0.02, ao: 0.3, caps: false, paint: ({ t, top }) => ({ m: 'steel', s: 0.62 + 0.3 * t + 0.12 * top }), skin: () => [['foreL', 1]] });
    }
  }
}

/** The eye's own axes: turned out to the side of the head, its outer corner raised. */
function tiltEye() { const x = unit([0.84, 0.44, 0.42]); const y = across([0.45, -0.88, 0], x); return [x, y, cross(x, y)]; }

function head(S) {
  const at = { place: headPlace, whole: true, skin: headW }; const M = both;
  const f = field([-4.6, -7.6, -3.6], [4.6, 4.4, 4.2], 0.12);
  f.add(ell([2.75, 2.9, 2.45], [0, 0.3, 0.3]));
  f.add(cone([0, -1.6, -0.35], [0, -5.5, -0.95], 1.6, 0.6), 1.2);                          // the narrow snout
  f.add(cone([0, -1.8, 1.0], [0, -5.4, -0.45], 0.75, 0.42), 0.7);
  f.add(M(cone([1.0, -3.4, -0.95], [3.0, 0.2, -0.75], 0.75, 1.1)), 0.7);                    // cheeks
  f.add(M(cone([0.45, -3.3, 0.75], [1.9, -2.3, 1.3], 0.32, 0.46)), 0.4);
  f.add(M(cone([1.9, -2.3, 1.3], [3.0, -0.6, 2.0], 0.46, 0.22)), 0.35);                      // the scowl
  f.sub(M(ell([1.05, 0.8, 0.36], [1.48, -3.1, 0.28], tiltEye())), 0.16);
  f.sub(M(cone([0.3, -4.0, 0.95], [0.25, -3.0, 1.55], 0.07, 0.07)), 0.25);
  f.sub(cone([-6, -4.5, -2.55], [6, -4.5, -2.55], 1.02, 1.02), 0.12); f.sub(cone([-6, -2.8, -2.6], [6, -2.8, -2.6], 1.02, 1.02), 0.12);   // the mouth's roof
  f.add(ell([0.52, 0.42, 0.36], [0, -6.0, -0.62]), 0.12);
  S.surface('head', f, {
    ...at, tris: 2500, crease: 0.6, error: 0.025, colour: 1.15,
    paint: (p, n, { cav, ridge }) => {
      const ax = Math.abs(p[0]); const T = tiltEye(); const q = [ax - 1.48, p[1] + 2.85, p[2] - 0.28];
      const e = Math.hypot(dot(T[0], q) / 1.15, dot(T[1], q) / 1.5, dot(T[2], q) / 0.42);
      if (p[1] < -5.55 && p[2] > -1.02) return { m: 'ink', s: 0.75 * ss(-0.9, -0.3, p[2]) };
      if (e < 1) return { m: 'ink', s: 0.4 };
      if (p[2] < -1.4 && n[2] < -0.75 && p[1] < -1.8) return { m: 'mouth', s: 0.4 };
      // cyan marks: a flick off the outer corner up to the ear, a drop on the inner one
      const m1 = Math.abs((p[2] - 1.55) - (ax - 2.45) * 1.5) / 0.32; if (m1 < 1 && ax > 2.3 && ax < 2.95 && p[1] < 0.8) return { m: 'bolt', s: 0.55, glow: 0.25 };
      const line = -0.72 + 0.32 * ss(-5.5, -1.5, p[1]) + 0.1 * Math.sin(ax * 9); // where the cream begins
      if (p[2] < line) return { m: 'cream', s: 0.95 - 0.8 * cav + 0.08 * ridge };
      return { m: 'fur', s: 0.8 - 1.0 * cav + 0.3 * (ridge - 0.2) - 0.4 * ss(1.45, 1.0, e) + 0.1 * ss(1.0, 0, ax) };
    },
  });
  const j = field([-3.4, -7, -3.8], [3.4, 2, -0.6], 0.12);
  j.add(cone([0, 0, -1.95], [0, -4.9, -1.95], 1.15, 0.42)); j.add(M(cone([1.9, -0.2, -1.5], [0.4, -4.7, -1.75], 0.6, 0.3)), 0.35);
  j.sub(cone([-6, -5.0, -0.62], [6, -5.0, -0.62], 0.95, 0.95), 0.08); j.sub(cone([-6, -3.2, -0.62], [6, -3.2, -0.62], 0.95, 0.95), 0.08); j.sub(cone([-6, -1.6, -0.62], [6, -1.6, -0.62], 0.95, 0.95), 0.08);
  S.surface('jaw', j, { place: headPlace, whole: true, skin: () => [['jaw', 1]], tris: 420, crease: 0.5, paint: (p, n, { cav }) => (n[2] > 0.5 && Math.abs(p[0]) < 0.75 * ss(-5.4, -2, p[1]) + 0.12 && p[1] < 0.4 ? { m: 'mouth', s: 0.6 } : { m: 'cream', s: 0.8 - 0.7 * cav }) });
  const t = field([-1.6, -6.4, -2.6], [1.6, -2.2, -0.8], 0.08);
  for (const [x, y, L, r] of [[0.52, -5.1, 0.85, 0.17], [0.9, -3.9, 0.45, 0.14], [1.15, -3.1, 0.42, 0.14]]) t.add(both(cone([x, y, -1.45], [x, y - 0.05, -1.45 - L], r, 0.03)));
  S.surface('fangs', t, { place: headPlace, whole: true, skin: headW, tris: 150, ao: 0.2, paint: () => ({ m: 'steel', s: 1 }) });
  for (const s of SIDES) {
    const e = field([0.2, -4.4, -0.7], [2.9, -1.6, 1.3], 0.07);
    e.add(ell([0.9, 0.5, 0.26], [1.46, -2.76, 0.28], tiltEye()));
    S.surface(`eye ${s}`, e, {
      place: s === 'L' ? headPlace : placeAt(HEAD.at, [mul(HB[0], -1), HB[1], HB[2]], HEAD.k), skin: () => [[`eye${s}`, 1]], tris: 130, ao: 0,
      paint: (p) => { const d = Math.hypot((p[0] - 1.3) / 0.42, (p[2] - 0.22) / 0.42); return Math.hypot((p[0] - 1.27) / 0.1, (p[2] - 0.22) / 0.26) < 1 ? { m: 'ink', s: 0 } : { m: 'eye', s: d < 1 ? 0.62 : 1, glow: d < 1 ? 0.6 : 0.35 }; },
    });
  }
}

function headFur(S, R, jit) {
  const H = (p) => headPlace.p(p); const D = (v) => headPlace.n(unit(v));
  const tuft = (name, p, d, e, o, L, W, m = 'fur', n = 2, seg = 6) => flameClump(S, name, { root: H(p), dir: D(d), end: D(e), out: across(D(o), D(d)), hook: mul(D([d[0], 0.4, 0.3]), 0.12 * L), L, W, T: 0.28, seg, depth: 0.4, m, base: m === 'cream' ? 0.5 : 0.3, streak: 0.36, tone: jit(0.05), skin: headW }, R, n);
  for (const m of [1, -1]) {
    tuft(`cheek 1 ${m}`, [2.5 * m, -0.7, 0.4], [1 * m, 0.35, 0.05], [0.9 * m, 0.8, -0.1], [0.3 * m, -1, 0.4], 3.6, 0.95);
    tuft(`cheek 2 ${m}`, [2.7 * m, -0.7, -0.6], [1 * m, 0.25, -0.3], [0.9 * m, 0.7, -0.35], [0.4 * m, -1, 0.2], 4.0, 1.0);
    tuft(`cheek 3 ${m}`, [2.4 * m, -0.9, -1.5], [0.9 * m, 0.2, -0.6], [0.8 * m, 0.6, -0.6], [0.4 * m, -1, 0.1], 3.5, 0.95, 'cream');
    tuft(`cheek 4 ${m}`, [1.4 * m, -0.7, -2.2], [0.5 * m, 0.0, -0.9], [0.4 * m, 0.4, -1], [0.3 * m, -1, 0], 2.8, 0.85, 'cream');
    tuft(`nape ${m}`, [1.2 * m, 2.1, 1.0], [0.4 * m, 1, 0.2], [0.3 * m, 0.7, -0.9], [0.3 * m, 1, 0.6], 4.6, 1.15, 'fur', 3);
    tuft(`nape low ${m}`, [1.4 * m, 2.1, -0.6], [0.4 * m, 1, -0.4], [0.2 * m, 0.4, -1], [0.3 * m, 1, 0.3], 4.2, 1.1, 'fur', 2);
  }
  tuft('brow', [0, -1.0, 2.35], [0, 0.6, 1], [0, 1.2, 0.5], [0, -1, 0.7], 3.2, 0.9, 'fur', 3);
  tuft('crown', [0, 0.8, 2.6], [0, 1, 0.8], [0, 1, -0.1], [0, 0, 1], 3.8, 1.1, 'fur', 3);
}

function ears(S) {
  for (const s of SIDES) {
    const o = sideOf(s); const f = field([-1.9, -1.5, -0.8], [1.9, 1.5, 6.6], 0.14);
    f.add(cone([0, 0.1, 0], [0, 0.1, 2.0], 1.25, 1.2)); f.add(cone([0, 0.1, 2.0], [0.1, 0.2, 5.8], 1.2, 0.08), 0.4);
    f.and({ d: (x, y, z) => Math.abs(y - 0.12 * (x * x)) - 0.5 + 0.03 * z }, 0.2);
    f.sub(cone([0, -0.75, 0.2], [0.05, -0.55, 4.0], 0.92, 0.22), 0.16);
    const z = unit([o * 0.42, 0.1, 1]); const y = across([-o * 0.35, 1, 0], z);
    S.surface(`ear ${s}`, f, {
      place: placeAt(headPlace.p([o * 1.75, -0.1, 1.75]), [cross(y, z), y, z], 1.22), tris: 420, crease: 0.5, ao: 0.4, whole: true, skin: () => [[`ear${s}`, 1]],
      paint: (p, n, { cav }) => {
        if (n[1] < -0.2 && Math.abs(p[0]) < 0.86 * (1 - p[2] / 4.9) && p[2] > 0.1) return { m: 'cream', s: 0.8 - 0.6 * cav - 0.25 * ss(1.4, 0, p[2]) };
        return p[2] > 3.0 + 0.4 * Math.sin(p[0] * 6) ? { m: 'black', s: 0.5 + 0.2 * n[2] } : { m: 'fur', s: 0.68 + 0.12 * n[0] * o };
      },
    });
  }
}

function scarf(S) {
  const chest = () => [['chest', 0.8], ['head', 0.2]]; const fold = (t, a) => Math.sin(a * 3 + Math.sin(t * 9) * 1.6) * 0.5 + 0.5;
  // two rolls of cloth round the neck, lower at the front
  for (const [i, r, z, w, dy] of [[0, 3.05, 22.6, 1.15, 0], [1, 2.8, 24.1, 0.95, -0.1]]) {
    const pts = Array.from({ length: 17 }, (_, k) => { const a = (k / 16) * Math.PI * 2 + 0.6; return [Math.cos(a) * r * 1.12, -0.2 + dy + Math.sin(a) * r * 0.98, z + 0.8 * Math.sin(a) + 0.25 * Math.sin(a * 2 + i)]; });
    S.sweep(`scarf roll ${i}`, { pts, seg: 26, sides: 8, up: (t) => { const c = spline(pts, t); return unit([c[0], c[1], 0.4]); }, caps: false, ao: 0.6, width: (t) => w * (1 + 0.12 * Math.sin(t * 25)), thick: 0.72, bump: (t, a) => 0.14 * Math.sin(a * 3 + Math.sin(t * 9) * 1.6), paint: ({ t, a }) => ({ m: 'scarf', s: 0.36 + 0.56 * fold(t, a) + 0.06 * Math.sin(t * 40) }), skin: chest });
  }
  // the knot on its left shoulder, the short flap, the loop and the ribbons
  const k = field([1.6, -4, 20.8], [6, 1.4, 25.4], 0.16); k.add(ell([1.15, 1.05, 1.15], [3.7, -1.3, 23.2])); k.sub(cone([3.0, -2.6, 22.4], [3.9, -2.4, 24.2], 0.13, 0.13), 0.25);
  S.surface('scarf knot', k, { tris: 180, crease: 0.5, paint: (p, n, { cav }) => ({ m: 'scarf', s: 0.8 - 0.7 * cav }), skin: chest });
  RIBBON.forEach((pts, i) => S.sweep(`ribbon ${i}`, {
    pts, seg: 22, sides: 6, up: (t) => unit([0.15 * Math.sin(t * 7), -0.8, 0.75 + 0.5 * Math.sin(t * 6 + i)]), round: 0.35, width: (t) => mix(0.6, 1.35, ss(0, 0.3, t)) * (1 - 0.55 * ss(0.85, 1, t)) + 0.14 * Math.sin(t * 13 + i), thick: 0.2,
    paint: ({ t, side: x, top }) => ({ m: 'scarf', s: 0.72 + 0.2 * Math.sin(t * 12 + x * 2 + i) - 0.2 * Math.abs(x) ** 3 - (top < -0.1 ? 0.3 : 0) }),
    skin: (p, { t }) => { const w = ss(0.02, 0.3, t); const b = ss(0.4, 0.8, t); return [['chest', 1 - w], [`rib${i + 1}a`, w * (1 - b)], [`rib${i + 1}b`, w * b]]; },
  }));
  const loop = [[3.6, -1.2, 23.6], [5.6, -0.6, 26.4], [8.2, 0.0, 27.6], [8.8, 0.0, 25.8], [6.6, -0.6, 23.9], [3.8, -1.2, 23.2]];
  S.sweep('scarf loop', { pts: loop, seg: 18, sides: 6, up: [0, -1, 0.1], round: 0.35, width: (t) => 0.55 + 0.35 * Math.sin(Math.PI * t), thick: 0.2, paint: ({ t, side: x }) => ({ m: 'scarf', s: 0.7 + 0.25 * Math.sin(t * 8 + x) }), skin: (p, { t }) => { const w = 0.8 * Math.sin(Math.PI * t); return [['chest', 1 - w], ['rib2a', w]]; } });
  // the medallion: a disc with a swirl
  const d = field([-2.4, -0.8, -2.4], [2.4, 0.8, 2.4], 0.14); d.add(ell([1.75, 0.42, 1.75], [0, 0, 0])); d.sub(ell([1.3, 0.3, 1.3], [0, -0.5, 0]), 0.12);
  S.surface('medallion', d, {
    tris: 420, place: placeAt([0, -3.55, 19.7], [[1, 0, 0], unit([0, 1, 0.22]), unit([0, -0.22, 1])]), skin: () => [['chest', 1]], ao: 0.2, colour: 1.4,
    paint: (p) => { const r = Math.hypot(p[0], p[2]); const a = Math.atan2(p[2], p[0]); if (r > 1.35) return { m: 'steel', s: 0.8 }; const w = Math.sin(a - r * 5.4); return w > 0.1 || r < 0.22 ? { m: 'bolt', s: 1, glow: 0.35 } : { m: 'scarf', s: 0.3, glow: 0.05 }; },
  });
}

function tails(S, R, jit) {
  TAILS.forEach((T, i) => {
    const at = (u) => spline(T.pts, u); const tan = (u) => unit(sub(at(Math.min(1, u + 0.02)), at(Math.max(0, u - 0.02))));
    const face = [0, -1, 0.05]; const ph = i * 1.7;
    const skin = (u) => { const w = ss(0.28, 0.62, u); const r = ss(0.0, 0.12, u); return [['body', 1 - r], [`tail${i + 1}a`, r * (1 - w)], [`tail${i + 1}b`, r * w]]; };
    const W = (t) => spline1([0.75, 1.7, 2.9, 3.5, 3.35, 2.45, 1.25, 0.04], t);
    const tip = (T.cream ? 0.7 : 0.71);
    const col = (u, side, front, k = 0) => {
      const e = u + 0.07 * Math.sin(side * 10 + ph) + k;
      if (e > tip) return { m: T.cream ? 'cream' : 'black', s: T.cream ? 0.9 - 0.25 * Math.abs(side) : 0.42 + 0.3 * ss(0.9, 0, Math.abs(side + 0.25)) + 0.12 * Math.sin(side * 13) };
      return { m: 'fur', s: 0.12 + 0.56 * ss(0.04, 0.42, u) + 0.16 * front * ss(0.9, 0.1, Math.abs(side)) - 0.12 * ss(tip - 0.16, tip, e) };
    };
    S.sweep(`tail ${i + 1} body`, {
      pts: T.pts, seg: 21, sides: 18, up: face, width: (t) => W(t), thick: (t) => 0.72 * W(t), caps: false, ao: 0.55, 
      bump: (t, a) => (0.13 * Math.abs(Math.sin(a * 4.5 + 1.1 * Math.sin(t * 7 + ph))) - 0.05) * ss(0.08, 0.35, t), paint: ({ t, a, side, top }) => { const c = col(t, side, top); const r = Math.abs(Math.sin(a * 4.5 + 1.1 * Math.sin(t * 7 + ph))); return { ...c, s: c.s + (c.m === 'black' ? 0.2 : 0.34) * (r - 0.62) * ss(0.05, 0.3, t) }; }, skin: (p, { t }) => skin(t),
    });
    // locks breaking out of its edges and lying along its front and back, then the split tip
    const B = (u) => cross(tan(u), across(face, tan(u)));
    const add1 = (n, u, a, L, w, splay, tone = 0) => {
      const t = tan(u); const b = B(u); const f = across(face, t); const out = unit(add(mul(b, Math.cos(a)), mul(f, Math.sin(a))));
      const root = add(at(u), add(mul(b, Math.cos(a) * W(u) * 0.92), mul(f, Math.sin(a) * W(u) * 0.7)));
      const dir = unit(add(t, mul(out, splay))); const c = col(u + 0.1, Math.cos(a) * 0.4, 0.5);
      flameLock(S, `tail ${i + 1} ${n}`, { root, dir, end: unit(add(tan(Math.min(1, u + 0.2)), mul(out, -0.12))), out: across(out, dir), L, W: w, hook: mul(out, 0.1 * L), seg: 6, depth: 0.5, m: c.m, base: c.m === 'black' ? 0.3 : 0.5, tone: (c.m === 'black' ? -0.36 : c.m === 'cream' ? 0 : -0.2) + tone + jit(0.05), streak: 0.26, skin: () => skin(u + 0.1) });
    };
    for (const [k, u] of [0.4, 0.54, 0.67].entries()) for (const a of [0, Math.PI]) add1(`edge ${k}.${a > 1 ? 1 : 0}`, u + jit(0.03), a + jit(0.25), 6.2 - k * 0.5, 1.4, 0.3 - 0.06 * k);
    add1('tip', 0.8, -Math.PI / 2 + 0.6, 4.6, 1.0, 0.12); add1('tip front', 0.78, Math.PI / 2 - 0.5, 4.4, 1.0, 0.1);
    // lightning crawling over the front of most of them
    if (i !== 4) {
      const pts = []; const n = 6; const u0 = 0.36 + 0.1 * (i % 2); const y0 = i % 2 ? 0.4 : -0.35;
      for (let k = 0; k <= n; k++) { const u = u0 + (k / n) * 0.5; const s = y0 + (k % 2 ? 0.26 : -0.22) + jit(0.08); const f = across(face, tan(u)); pts.push(add(add(at(u), mul(B(u), s * W(u))), mul(f, 0.76 * W(u) * Math.sqrt(Math.max(0.1, 1 - s * s)) + 0.65))); }
      const last = pts.at(-1); pts.push(add(last, [T.deg > 0 ? 1.4 : -1.4, -0.6, 1.3]), add(last, [T.deg > 0 ? 1.0 : -1.0, -0.8, 2.9]));
      bolt(S, `bolt ${i}`, pts, 0.38, () => skin(u0 + 0.25));
      // and one round the back
      const q = []; for (let k = 0; k <= n; k++) { const u = 0.3 + (k / n) * 0.5; const s = (k % 2 ? 0.45 : -0.3) + jit(0.1); const f = across(face, tan(u)); q.push(add(add(at(u), mul(B(u), s * W(u))), mul(f, -0.76 * W(u) * Math.sqrt(Math.max(0.1, 1 - s * s)) - 0.65))); }
      if (i % 2 === 0) bolt(S, `bolt back ${i}`, q, 0.38, () => skin(0.55), { up: [0, 1, 0.2], s: 0.5 });
    }
  });
}

function orb(S, R) {
  const orbW = () => [['orb', 1]]; const c = ORB.at; const r = ORB.r;
  const f = field([-3.4, -3.4, -3.4], [3.4, 3.4, 3.4], 0.24); f.add(ell([r, r, r], [0, 0, 0]));
  S.surface('orb', f, {
    tris: 700, place: placeAt(c, [[1, 0, 0], [0, 1, 0], [0, 0, 1]]), ao: 0, occludes: false, skin: orbW, colour: 1.2,
    paint: (p, n) => { const a = Math.atan2(p[2], p[0]); const w = Math.sin(a * 2 + n[1] * 7 + Math.sin(a * 3) * 0.8); const k = 0.5 + 0.5 * w; const core = ss(0.55, 0.95, -n[1] * 0.8 + n[2] * 0.35); return { m: 'orb', s: 0.3 + 0.5 * k + 0.5 * core, glow: 0.25 + 0.35 * core }; },
  });
  for (let i = 0; i < 7; i++) {
    const a = i * 0.95 + 0.3; const u = unit([Math.cos(a), -0.35 + 0.5 * R(), Math.sin(a)]); const v = across([R() - 0.5, R() - 0.5, R() - 0.5], u);
    const p = (k, s) => add(c, add(mul(u, r * k), mul(v, s))); bolt(S, `spark ${i}`, [p(0.95, 0), p(1.15, 0.5), p(1.3, -0.2), p(1.55, 0.45), p(1.75, 0.0)], 0.2, orbW, { s: 0.8 });
  }
}
