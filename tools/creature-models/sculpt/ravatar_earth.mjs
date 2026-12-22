// Ravatar, earth relic: Ravatar's body (sculpt/ravatar.mjs) in mossy stone. From the sprite: a glowing green arrow and
// green eyes in dark sockets, shoulder boulders that each end in a stone horn and carry green crystals, a stone gorget over
// two pec slabs with glowing swirls and a big crystal between them, green lines on the belly, a shell of rounded boulders on
// the back with three crystals, huge stone gauntlets with block fists, the bark of the base form on hips and legs, twigs and
// pebbles caught in the tail, loose rocks hovering round its feet and arcs of green energy on the ground.
import { across, add, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, rbox, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { J as BJ, TAIL, arc, armW, bodyW, decal, gem, make, plate, rock, shell, side, spiral, tailW, wisp } from './ravatar.mjs';

const RAMPS = {
  stone: [[0, '#231e17'], [0.25, '#51493a'], [0.5, '#807560'], [0.75, '#ada283'], [1, '#d9cfae']],
  moss: [[0, '#2a2f1a'], [0.4, '#58603a'], [0.75, '#858c52'], [1, '#aeb374']],
  rock: [[0, '#231a16'], [0.35, '#4c3a2e'], [0.65, '#7c6047'], [1, '#b39269']],
  verd: [[0, '#0f6a24'], [0.5, '#3fdc4c'], [1, '#b8ff8f']],
  verdEye: [[0, '#0d7a22'], [0.6, '#2fc83c'], [1, '#86f45e']],
  crystal: [[0, '#075a22'], [0.5, '#17b83c'], [0.85, '#4cf05e'], [1, '#a8ffa0']],
  twig: [[0, '#2a1a10'], [0.5, '#5f4027'], [1, '#98704a']],
};
const SIDES = ['L', 'R'];
const only = (j) => () => [[j, 1]];

/** Six stones that hover round the feet: where they rest, how big. */
export const STONES = [
  { at: [-16.6, -2.6, 3.8], r: [2.5, 2.1, 2.3] }, { at: [17.4, -5.0, 4.6], r: [2.2, 1.9, 1.9] }, { at: [-18.4, -0.6, 10.2], r: [1.1, 0.9, 1.4] },
  { at: [-2.6, -9.4, 1.1], r: [1.05, 0.9, 0.8] }, { at: [2.8, -8.0, 1.0], r: [1.0, 0.85, 0.75] }, { at: [15.4, -9.0, 1.9], r: [1.5, 1.3, 1.6] },
];

/** Lumps and cracks over a stone: low noise from a few sines, and paint that lays moss on what faces up. */
const lumps = (k = 0.16) => (x, y, z) => {
  const c1 = Math.abs(Math.sin(x * 0.85 + 1.3 * Math.sin(z * 0.9 + 0.5) + y * 0.55 + 0.4)); const c2 = Math.abs(Math.sin(z * 1.0 + 1.1 * Math.sin(x * 0.8 + y * 0.7) - 0.3));
  return k * (0.7 * Math.sin(x * 1.6 + z * 1.1) * Math.sin(y * 1.5 - z * 1.3 + 1.1) - 1.7 * ss(0.17, 0.02, c1) - 1.7 * ss(0.15, 0.02, c2));
};
const mossy = (amount = 0.45) => (p, n, { cav, ridge }) => {
  const patch = Math.sin(p[0] * 1.7 + 1.3) * Math.sin(p[1] * 1.9 - p[2] * 0.8) + 0.5 * Math.sin(p[2] * 2.6 + p[0]);
  const up = n[2] * 0.8 + patch * 0.6;
  return up > 1 - amount ? { m: 'moss', s: 0.55 + 0.3 * patch * 0.5 - 0.5 * cav + 0.2 * ridge } : { m: 'stone', s: 0.62 - 1.05 * cav + 0.7 * (ridge - 0.25) + 0.16 * n[2] + 0.06 * patch };
};

function extra(S, kit) {
  const { body, R, jit } = kit; const lit = { m: 'verd', glow: 0.75, s: 0.7, ao: 0 };
  // the back: boulders grown together
  const b = field([-8, -1, 14.5], [8, 9, 28], 0.24);
  b.add(ell([3.5, 2.2, 3.6], [3.3, 3.5, 22.6])); b.add(ell([3.7, 2.4, 3.8], [-3.2, 3.5, 22.4]), 0.1); b.add(ell([2.3, 2.0, 2.3], [0, 4.3, 25.0]), 0.1);
  b.add(ell([2.0, 1.9, 1.9], [0.2, 4.6, 19.2]), 0.1); b.add(ell([2.0, 1.6, 1.5], [3.6, 3.6, 18.6]), 0.1); b.add(ell([2.1, 1.6, 1.4], [-3.6, 3.6, 18.5]), 0.1);
  b.warp([-8, -1, 14.5], [8, 9, 28], lumps(0.17));
  S.surface('back stone', b, { tris: 1250, crease: 0.9, ao: 0.5, skin: bodyW, paint: mossy(0.22) });
  for (const [i, [x, y, z, w]] of [[-3.5, 5.75, 21.9, 0.95], [3.7, 5.55, 22.2, 0.95], [0.2, 6.45, 19.3, 0.85]].entries()) gem(S, `back crystal ${i}`, { at: [x, y, z], out: [x * 0.06, 1, 0.1], w, h: w * 1.35, t: 0.6, m: 'crystal', glow: 0.22, skin: bodyW });
  // the gorget and the pec slabs
  const g = field([-7.5, -7, 16.5], [7.5, 3, 27], 0.22);
  for (const k of [1, -1]) {
    g.add(ell([3.3, 1.8, 2.4], [k * 3.1, -3.0, 21.3]), 0.05);
    g.add(cone([k * 0.9, -3.7, 23.0], [k * 5.0, -1.7, 24.9], 1.35, 1.35), 0.08);
    g.add(cone([k * 1.4, -3.5, 18.6], [k * 5.0, -1.9, 19.0], 0.95, 0.9), 0.08);
  }
  g.warp([-7.5, -7, 16.5], [7.5, 3, 27], lumps(0.13));
  S.surface('chest stone', g, { tris: 1000, crease: 0.8, ao: 0.4, skin: bodyW, paint: mossy(0.1) });
  gem(S, 'chest crystal', { at: [0, -4.75, 21.0], out: [0, -1, 0.12], w: 1.2, h: 2.0, t: 0.8, m: 'crystal', glow: 0.22, skin: bodyW });
  for (const s of SIDES) {
    const k = side(s); const aw = only(`arm${s}`);
    decal(S, `pec sign ${s}`, g, { pts: spiral([k * 3.3, -4.9, 21.0], [k, 0.2, 0.3], [0, 0, 1], { r: 1.45, r1: 0.25, turns: 1.3, a0: 190, squash: 0.72 }), w: 0.3, seg: 20, ...lit, skin: bodyW });
    // the shoulder boulder, its horn, its crystals
    const c = add(BJ.shoulder[s], [k * 0.9, -0.1, 0.8]);
    const p = field(add(c, [-5, -5, -4.6]), add(c, [5, 5, 7]), 0.24);
    p.add(ell([3.7, 3.7, 3.0], c)); p.add(ell([3.4, 3.4, 1.0], add(c, [k * 0.2, 0, -2.2])), 0.08);
    p.add(cone(add(c, [k * 1.0, 0.5, 1.6]), add(c, [k * 2.0, 0.9, 5.9]), 1.9, 0.25), 0.5); p.add(cone(add(c, [-k * 1.2, 0.8, 1.6]), add(c, [-k * 1.1, 1.0, 3.8]), 1.2, 0.3), 0.3);
    p.sub(cone([BJ.elbow[s][0], BJ.elbow[s][1], BJ.elbow[s][2]], add(c, [0, 0, -1.8]), 2.6, 2.6), 0.2);
    p.warp(add(c, [-5, -5, -4.6]), add(c, [5, 5, 7]), lumps(0.17));
    S.surface(`shoulder stone ${s}`, p, { tris: 720, crease: 0.9, ao: 0.4, skin: aw, paint: mossy(0.3) });
    const o1 = unit([k * 0.55, -1, 0.1]); const o2 = unit([k * 1, 0.35, 0.05]);
    gem(S, `shoulder crystal ${s}`, { at: add(c, mul(o1, 3.45)), out: o1, w: 0.85, h: 1.15, t: 0.55, m: 'crystal', glow: 0.22, skin: aw });
    gem(S, `shoulder crystal b ${s}`, { at: add(c, mul(o2, 3.55)), out: o2, w: 0.7, h: 0.95, t: 0.5, m: 'crystal', glow: 0.22, skin: aw });
    gauntlet(S, kit, s);
  }
  // green lines over the belly and the small of the back
  [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([k, f], i) => [[17.6, 0.2], [16.6, -0.1]].forEach(([z, d], j) => decal(S, `belly line ${i}${j}`, body, { pts: f > 0 ? [[k * 0.9, -3.4, z], [k * 2.2, -3.2, z + 0.5 + d], [k * 3.4, -2.4, z - 0.1], [k * 4.4, -1.0, z + 0.7]] : [[k * 0.7, 4.2, z], [k * 2.0, 4.2, z - 0.5 + d], [k * 3.2, 3.6, z + 0.2], [k * 4.4, 2.2, z - 0.5]], w: (t) => 0.24 * Math.sin(Math.PI * (0.1 + 0.8 * t)), seg: 9, ...lit, skin: bodyW })));
  // twigs and pebbles caught in the tail
  const at = (u) => spline(TAIL, u);
  for (let i = 0; i < 13; i++) {
    const u = mix(0.34, 0.9, i / 12); const c = at(u); const out = unit([c[0] - 7.5, 0, c[2] - 17]); const tan = unit(sub(at(u + 0.02), at(u - 0.02)));
    const o = unit(add(add(mul(out, 1), mul([0, 1, 0], jit(1.1))), mul(tan, 0.75))); const r = add(c, mul(o, 1.6)); const L = 4.0 + 1.6 * R(); const e = add(r, mul(o, L)); const m = add(add(r, mul(o, L * 0.55)), [jit(0.4), jit(0.4), jit(0.4)]);
    const skin = () => tailW(u);
    S.sweep(`twig ${i}`, { pts: [r, m, e], seg: 4, sides: 5, up: [0, 1, 0], caps: false, ao: 0.4, width: (t) => 0.36 * (1 - 0.8 * t), paint: ({ a, t }) => ({ m: 'twig', s: 0.45 + 0.2 * Math.sin(a * 2) + 0.2 * t }), skin });
    if (i % 2) S.sweep(`twig fork ${i}`, { pts: [m, add(m, mul(unit(add(o, mul(tan, 0.9))), 1.7))], seg: 2, sides: 4, up: [0, 1, 0], caps: false, ao: 0.3, width: (t) => 0.22 * (1 - 0.8 * t), paint: () => ({ m: 'twig', s: 0.6 }), skin });
    if (i % 3 === 0) rock(S, `tail pebble ${i}`, { at: add(c, add(mul(out, 3.4), [0, i % 2 ? 1.4 : -1.4, 0])), r: 0.62, R, m: 'rock', skin });
  }
  // the loose stones, each on its own joint, and two pebbles that ride with it
  STONES.forEach((q, i) => {
    const skin = only(`stone${i + 1}`);
    rock(S, `stone ${i + 1}`, { at: q.at, r: q.r, R, split: i < 2 ? 1 : 0, m: 'rock', knock: i < 2 ? 0.1 : 0.14, skin });
    rock(S, `stone chip ${i + 1}`, { at: add(q.at, [jit(1) + (q.at[0] > 0 ? 2.2 : -2.0), -0.6, 1.8 + R()]), r: 0.42, R, m: 'rock', skin });
  });
  // energy on the ground
  for (const s of SIDES) {
    const k = side(s); const a = BJ.ankle[s]; const c = [a[0], a[1] - 1, 0.8];
    [[5.2, 6.4, 200, 330, 0.7, 0.5], [6.6, 5.2, -20, 80, 0.55, 0.35], [4.8, 5.4, 110, 190, 0.45, 0.4]].forEach(([r0, r1, a0, a1, W, rise], i) => {
      const pts = arc(c, [k, 0, 0], [0, 1, 0], { r0, r1, a0, a1, rise });
      wisp(S, `dust ${s}${i}`, { pts: pts.map((p) => add(p, [0, 0, -0.18])), out: [0, 0, 1], W: W * 1.7, m: 'rock', tone: 0.1, seg: 8, skin: only(`surge${s}`) });
      wisp(S, `surge ${s}${i}`, { pts, out: [0, 0, 1], W, m: 'verd', glow: (t, x) => 0.6 * (1 - Math.abs(x)), seg: 8, skin: only(`surge${s}`) });
    });
  }
}

/** A gauntlet of stone: slabs round the forearm, moss on top, a ridge of blocks behind, and a fist of blocks. */
function gauntlet(S, { R, jit }, s) {
  const k = side(s); const e = BJ.elbow[s]; const w = BJ.wrist[s]; const y = unit(sub(w, e)); const fw = (p) => armW(s, p);
  const out = across([k, -0.15, 0.4], y); const x = cross(y, out);
  const f = field(add(lerp3(e, w, 0.55), [-5.6, -5.6, -5.6]), add(lerp3(e, w, 0.55), [5.6, 5.6, 5.6]), 0.24);
  const P = (u, a, r) => add(lerp3(e, w, u), add(mul(out, Math.cos(a) * r), mul(x, Math.sin(a) * r)));
  f.add(cone(lerp3(e, w, 0.12), lerp3(e, w, 0.95), 2.75, 2.35));
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.4; f.add(ell([1.45, 1.45, 2.3], P(0.4, a, 1.75), [out, x, y]), 0.08); f.add(ell([1.3, 1.3, 1.2], P(0.98, a + 0.6, 1.5), [out, x, y]), 0.08); }
  f.add(cone(P(0.45, 0.1, 2.4), add(P(-0.05, 0.1, 3.6), [0, 0, 0.6]), 1.25, 0.35), 0.2); f.add(cone(P(0.6, 0.9, 2.2), P(0.15, 0.9, 3.8), 1.0, 0.3), 0.2);
  f.warp(f.lo, f.hi, lumps(0.14));
  S.surface(`gauntlet ${s}`, f, { tris: 820, crease: 0.9, ao: 0.4, skin: (p) => { const q = fw(p); return q.map(([j, v]) => [j === `arm${s}` ? `fore${s}` : j, v]); }, paint: mossy(0.3) });
  // the fist: a block of a palm, four square fingers, a thumb
  const place = placeAt(add(w, mul(y, 1.3)), [across([0, -1, 0.1], y), y, cross(across([0, -1, 0.1], y), y)], 1.42);
  const zout = place.n([0, 0, 1]); const fl = dot(zout, out) > 0 ? 1 : -1;
  const q = field([-3.2, -2, -3], [3.2, 4.6, 3], 0.16);
  q.add(rbox([1.75, 1.45, 1.15], [0, 1.1, 0], 0.5));
  for (let i = 0; i < 4; i++) { const X = 1.4 - i * 0.93; q.add(rbox([0.45, 0.75, 0.7], [X, 2.5, 0.25 * fl], 0.22), 0.02); q.add(rbox([0.45, 0.6, 0.85], [X, 2.35, -0.95 * fl], 0.22), 0.02); }
  q.add(rbox([0.55, 1.0, 0.6], [1.95, 1.4, -0.9 * fl], 0.25, [[0.9, 0.4, 0], [-0.4, 0.9, 0], [0, 0, 1]]), 0.03);
  q.warp(q.lo, q.hi, (a, b, c) => 0.05 * Math.sin(a * 5 + c * 3) * Math.sin(b * 4));
  S.surface(`stone fist ${s}`, q, { place, tris: 760, crease: 0.6, ao: 0.4, skin: only(`hand${s}`), paint: (p, n, { cav, ridge }) => ({ m: 'stone', s: 0.62 - 0.85 * cav + 0.5 * (ridge - 0.25) + 0.1 * ss(0, 1, n[1]) }) });
  void R; void jit; void plate;
}

export const model = make({
  ramps: RAMPS, marks: { m: 'verd', glow: 0.6, shade: (t) => 0.55 + 0.35 * t }, tats: null, eyes: 'verdEye', eyeGlow: 0.5, bracers: true, fists: true, mantle: 'nape', chestV: false, spine: 30, torsoTris: 1900, tailRows: 7, extra,
});
export const J = model.J;
export const build = model.build;
export default model;
