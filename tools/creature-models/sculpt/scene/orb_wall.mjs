// The holding: a length of curved wall, floor to ceiling, every orb of it in a brass holder with its number plate. The wall bends round the
// viewer (its front is the hollow side), so a camera in front of it has orbs to three sides; two or three segments make the ring. The gems
// glow in the colours of what is in them; seven holders are empty.
import { RAMPS, add, kit, mix, mul, rng, unit } from './_kit.mjs';

const U = 16; const RAD = 5.2;                      // the wall's radius (m), its centre in front of it
const WIDE = 5; const HIGH = 3.2;
const gem = (a, b, c, d) => [[0, a], [0.35, b], [0.75, c], [1, d]];
const ramps = {
  ...RAMPS,
  wall: [[0, '#1a1414'], [0.3, '#352a28'], [0.55, '#574640'], [0.8, '#80685a'], [1, '#b09880']],
  ink2: [[0, '#0b0a10'], [1, '#2b2530']],
  teal: gem('#0a4450', '#128c92', '#46cfc4', '#d8fff4'), amber: gem('#7a2c06', '#e8820f', '#ffc552', '#fff6d0'), rose: gem('#6c0f3c', '#dc2f78', '#ff8cb4', '#ffeef4'),
  violet: gem('#2c1a6a', '#6d4be0', '#b6a2ff', '#f6f0ff'), leaf: gem('#154a1c', '#3fa53a', '#a2e86a', '#f4ffd8'), pale: gem('#2c4a7c', '#5f8fd0', '#a8ccf4', '#eef6ff'),
};
const GEMS = ['teal', 'pale', 'teal', 'amber', 'teal', 'pale', 'leaf', 'violet', 'teal', 'rose', 'amber', 'pale'];

export function build() {
  const K = kit({ unit: U, ramps, gloss: { teal: 1, amber: 1, rose: 1, violet: 1, leaf: 1, pale: 1 } }); const R = rng(21); const half = WIDE / 2 / RAD;
  // (s, z, out): metres along the wall, up, and out of it towards the viewer; the wall's middle passes through the origin
  const at = (s, z, out = 0) => { const a = s / RAD; const r = RAD - out; return [Math.sin(a) * r * U, (Math.cos(a) * r - RAD) * U, z * U]; };
  const axes = (s) => { const a = s / RAD; return { X: [Math.cos(a), -Math.sin(a), 0], N: [-Math.sin(a), -Math.cos(a), 0] }; };
  /** A moulding along the curve: `sec` its section [[out, z], …] walked bottom to top on the outside. */
  const course = (name, sec, m, s, n = 10, from = -half * RAD, to = half * RAD, tone = 0) => {
    const v = []; const T = [];
    for (let k = 0; k < sec.length - 1; k++) { const [o0, z0, s0] = sec[k]; const [o1, z1, s1] = sec[k + 1]; const l = Math.hypot(o1 - o0, z1 - z0) || 1; const no = (z1 - z0) / l; const nz = -(o1 - o0) / l; const b = v.length;
      for (let i = 0; i <= n; i++) { const a = mix(from, to, i / n); const { N } = axes(a); const nn = [N[0] * no, N[1] * no, nz]; const w = tone * Math.sin(i * 2.6 + k); v.push({ p: at(a, z0, o0), n: nn, m, s: (s0 ?? s) + w }, { p: at(a, z1, o1), n: nn, m, s: (s1 ?? s) + w }); }
      for (let i = 0; i < n; i++) { const q = b + i * 2; T.push(q, q + 2, q + 3, q, q + 3, q + 1); } }
    K.mesh(name, v, T);
  };
  // ---- the wall: a plinth, five fields between rails, a cornice; pilasters at both ends and two between
  const rows = 5; const z0 = 0.34; const pitch = (HIGH - 0.3 - z0) / rows;
  course('plinth', [[0.2, 0, 0.3], [0.2, 0.2, 0.55], [0.17, 0.25, 0.8], [0.1, 0.27, 0.5], [0.06, z0, 0.4]], 'wall', 0.5, 12, undefined, undefined, 0.05);
  for (let r = 0; r < rows; r++) {
    const z = z0 + r * pitch;
    course(`field ${r}`, [[0.035, z + 0.03, 0.3], [0.035, z + pitch, 0.42]], 'wall', 0.4, 14, undefined, undefined, 0.05);
    course(`rail ${r}`, [[0.03, z - 0.012, 0.25], [0.1, z - 0.006, 0.4], [0.105, z + 0.022, 0.75], [0.03, z + 0.036, 0.6]], 'oak', 0.5, 12, undefined, undefined, 0.05);
  }
  course('cornice', [[0.035, HIGH - 0.3, 0.3], [0.12, HIGH - 0.26, 0.45], [0.13, HIGH - 0.14, 0.6], [0.2, HIGH - 0.09, 0.7], [0.21, HIGH, 0.85], [-0.16, HIGH, 0.6]], 'wall', 0.5, 12, undefined, undefined, 0.04);
  course('brass line', [[0.13, HIGH - 0.215, 0.5], [0.147, HIGH - 0.2, 0.85], [0.13, HIGH - 0.185, 0.7]], 'brass', 0.6, 12);
  course('back', [[-0.16, HIGH, 0.5], [-0.16, 0, 0.35]], 'wall', 0.4, 10);
  for (const s of [-WIDE / 2 + 0.07, -WIDE / 6, WIDE / 6, WIDE / 2 - 0.07]) { const { X, N } = axes(s); const end = Math.abs(s) > 1.5;
    K.box(`pilaster ${s.toFixed(1)}`, { at: at(s, (HIGH - 0.06) / 2, end ? 0 : 0.03), half: [0.07 * U, (end ? 0.16 : 0.1) * U, (HIGH - 0.24) / 2 * U], r: 0.25, basis: [X, mul(N, -1), [0, 0, 1]], m: 'wall', s: 0.52, edge: 0.22, div: [1, 1, 5] });
    for (const z of [z0 - 0.06, HIGH - 0.32]) K.box(`cap ${s.toFixed(1)}${z.toFixed(1)}`, { at: at(s, z, end ? 0 : 0.03), half: [0.085 * U, (end ? 0.18 : 0.12) * U, 0.03 * U], r: 0.12, basis: [X, mul(N, -1), [0, 0, 1]], m: 'brass', s: 0.55 }); }
  // ---- the orbs: a cup of brass, a dark throat, a cut gem, a plate with its line of the ledger
  const plates = []; let n = 0; const EMPTY = new Set([4, 13, 22, 31, 38, 47, 57]);
  for (let r = 0; r < rows; r++) for (let b = 0; b < 3; b++) for (let c = 0; c < 4; c++) {
    const s = (b - 1) * (WIDE / 3) + (b - 1) * -0.06 + (c - 1.5) * 0.355 + (r % 2 ? 0.03 : -0.03); const z = z0 + r * pitch + pitch * 0.56; const { X, N } = axes(s); const o = at(s, z, 0.035); const q = 0.118 * U; const id = n++; const empty = EMPTY.has(id);
    K.lathe(`ring ${id}`, { at: o, axis: N, fwd: X, n: 9, m: 'brass', s: 0.6, sheen: 0.12, prof: [[q * 1.14, 0, 0.36], [q * 1.1, 0.95, 0.72], [q * 0.84, 1.15, 0.98], [q * 0.78, 0.5, empty ? 0.3 : 0.45]] });
    if (empty) K.lathe(`hollow ${id}`, { at: o, axis: N, fwd: X, n: 8, m: 'ink2', s: 0.3, prof: [[q * 0.82, 0.55, 0.7], [0, 0.12, 0.1]] });
    else {                                                                                                                           // the pentagon cut of the game's own orbs
      const m = GEMS[Math.floor(R() * GEMS.length)]; const v = []; const T = []; const turn = Math.PI / 2; const P = (a, k, h) => add(add(o, mul(N, h)), add(mul(X, Math.cos(a) * k * q), [0, 0, Math.sin(a) * k * q])); const G = 0.3 + 0.2 * R(); const tone = (R() - 0.5) * 0.12;
      const face = (pts, s0, nn) => { const b0 = v.length; for (const p of pts) v.push({ p, n: nn, m, s: s0 + tone, ao: 0.12, glow: G }); for (let i = 1; i < pts.length - 1; i++) T.push(b0, b0 + i, b0 + i + 1); };
      const A = (i) => turn + (i * Math.PI * 2) / 5; const top = [0, 1, 2, 3, 4].map((i) => P(A(i), 0.42, 1.95)); face(top, 0.8, N);
      const tones = [0.62, 0.98, 0.7, 0.36, 0.28];                                                                                // light from the upper left
      for (let i = 0; i < 5; i++) { const a = A(i + 0.5); face([P(A(i), 0.42, 1.95), P(A(i), 0.8, 0.85), P(a, 0.8, 0.95), P(A(i + 1), 0.8, 0.85), P(A(i + 1), 0.42, 1.95)], tones[i], unit(add(N, mul(add(mul(X, Math.cos(a)), [0, 0, Math.sin(a)]), 1.1)))); }
      K.mesh(`gem ${id}`, v, T);
    }
    plates.push({ p: at(s, z0 + r * pitch + 0.105, 0.04), x: mul(X, 0.07 * U), y: [0, 0, 0.022 * U], n: N, m: 'brass', s: 0.72 }, { p: at(s - 0.012, z0 + r * pitch + 0.105, 0.0425), x: mul(X, 0.04 * U), y: [0, 0, 0.0045 * U], n: N, m: 'ink', s: 0.2 });
  }
  K.strokes('plates', plates, { m: 'brass' });
  return K.finish({ aoGain: 0.6, cull: 0.004 });
}
