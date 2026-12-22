// Snowlet (Ice / Flying, the chick that becomes Hoarfrowl): sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: one round ball of snow with nothing but a face: two enormous golden eyes in navy rims, amber in the middle, lemon at the rim, a
// square glint in each; between them, low, a little blue drop of a beak; pure white above, its lower third dipped in pale blue with a torn edge; a tuft of
// down blown to one side on the crown; two stub wings held out and up, white over blue. No feet: it sits, rolls and hops. The back is plain snow over the dip.
//
// `lockDown` (the coat) and `faceOn` (points on a round face) are Hoarfrowl's too.
import { DEG, across, add, clamp, cone, cross, dot, ell, field, len, mix, mul, placeAt, rng, sculpture, ss, sub, unit } from '../src/sculpt.mjs';
import { SIDES, sideOf, strand } from './lib/kit.mjs';
import { glassEye } from './lib/kit2.mjs';
import { eyeOn, skinOf } from './lib/skin.mjs';
import { hair, inkLine, ragged } from './shiveruff.mjs';

const RAMPS = {
  snow: [[0, '#5c94bc'], [0.25, '#9cc8de'], [0.5, '#d2e8f2'], [0.75, '#f6fbfc'], [1, '#ffffff']],
  dip: [[0, '#4a84ac'], [0.3, '#7cb2d0'], [0.6, '#a8d4e8'], [0.85, '#c4e4f0'], [1, '#e2f4fa']],
  gold: [[0, '#7c3a02'], [0.3, '#c86c06'], [0.55, '#f08c0c'], [0.75, '#ffaa1c'], [1, '#ffcc4c']],
  beak: [[0, '#101a38'], [0.4, '#2c4474'], [0.75, '#4c6ca4'], [1, '#90b0dc']],
  ink: [[0, '#0a1430'], [0.6, '#1c2c54'], [1, '#4a6498']],
  white: [[0, '#c8dcec'], [1, '#ffffff']],
  mouth: [[0, '#5a1c34'], [0.5, '#b44c60'], [1, '#f0909a']],
};

// ---- the skeleton's numbers -------------------------------------------------------------------------------------------

const lr = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const C = [0, 0, 16.4]; const R0 = [15.4, 14.4, 15.0];
const BALL = skinOf([[ell(R0, C), 0]]);
const EYE_AT = [6.5, 18.6]; const ER = [4.0, 4.7];
export const EYES = Object.fromEntries(SIDES.map((s) => { const o = sideOf(s); return [s, eyeOn(BALL.front(o * EYE_AT[0], EYE_AT[1], 0.3), o, 0, 0.45)]; }));
export const J = { body: [0, 0, 1.2], jaw: [0, -13.4, 13.4], beak: BALL.front(0, 14.2, 0).p, eye: { L: EYES.L.at, R: EYES.R.at }, wing: lr([14.2, 0.6, 16.4]), wing2: lr([18.0, 0.6, 18.4]), crest: [[0, -0.4, 30.0], [0.6, 0, 33.6]] };

const on = (j) => () => [[j, 1]];
const bodyW = (p) => { const a = ss(30.6, 32.6, p[2]); const b = ss(33.4, 36.4, p[2]); return [['body', 1 - a], ['crest1', a * (1 - b)], ['crest2', a * b]]; };
/** The torn edge between the snow and the dip: its height at the azimuth of (x, y). Lowest in front, where the face is. */
const edge = (x, y) => { const a = Math.atan2(x, -y); return 9.2 - 1.8 * Math.cos(a) + 4.0 * ragged(a, 13, 1.2) ** 1.3 + 1.8 * ragged(a, 31, 0.5); };

/** Below 1 on the smooth face. */
const offFace = (p) => (p[1] > -4 ? 9 : Math.hypot(p[0] / 13.4, (p[2] - 17.4) / 9.8));

export function build() {
  const S = sculpture(RAMPS); S.names = Object.keys(RAMPS); const R = rng(515);
  const f = ball(S, R); face(S, f); wings(S);
  return S.finish({ aoGain: 0.4, lift: 0.12, cull: 0.003 });
}

/** One lock of down lying on a body: rooted at `r` with the way out `n`, along `flow`, its tip lifted by `stand`; in the body's own colour. */
export function lockDown(S, name, { r, n, flow, L, W, stand = 0.2, skin, m = 'snow', s = 0.92, tone = 0, ...o }) {
  const g = across(flow, n); const d = unit(add(g, mul(n, stand)));
  strand(S, name, { pts: [add(r, mul(n, -0.15)), add(add(r, mul(d, L * 0.45)), mul(n, 0.08 * L)), add(add(r, mul(d, L)), mul(g, 0.12 * L))], out: n, W, seg: 4, m, base: s - 0.05, tipS: s + 0.03, flank: 0.03, tone, thick: 0.14, full: 0.4, ao: 0.12, soft: 0.25 + 0.4 * stand, head: 0.14, skin, ...o });
}

function ball(S, R) {
  const f = field([-17, -16, -0.2], [17, 16, 41], 0.27); const j = (a) => (R() * 2 - 1) * a;
  f.add(ell(R0, C));
  // the tuft on the crown, blown over to its left: it grows out of the same skin
  for (const [x, y, dx, dy, L, w] of [[-0.2, -1.0, 0.42, 0.1, 8.4, 2.2], [2.8, -0.4, 0.8, 0.15, 7.6, 2.0], [-3.2, -0.4, 0.05, 0.15, 6.2, 1.8], [5.8, 0.2, 1.15, 0.2, 6.2, 1.8], [1.2, 2.2, 0.6, 0.6, 7.0, 2.0], [-5.8, 0.4, -0.35, 0.2, 4.8, 1.6], [-2.0, 2.6, 0.1, 0.7, 5.6, 1.8]]) {
    const z = 16.4 + 15 * Math.sqrt(1 - (x / 15.4) ** 2 - (y / 14.4) ** 2) - 0.8; const a = [x, y, z]; f.add(hair([a, add(a, [dx * L * 0.14, dy * L * 0.2, L * 0.42]), add(a, [dx * L * 0.52, dy * L * 0.6, L * 0.78]), add(a, [dx * L * 1.05, dy * L, L * 0.92])], w, [0.1, -1, 0.3], 1.8, 0.75), 1.5);
  }
  S.surface('ball', f, { tris: 1700, crease: 1.6, ao: 0.2, colour: 0.8, error: 0.04, whole: true, skin: bodyW, paint: (p, n, { cav }) => (p[2] < edge(p[0], p[1]) + 0.6 ? { m: 'dip', s: 0.72 - 0.2 * cav - 0.3 * ss(7, 1.5, p[2]) + 0.06 * Math.sin(Math.atan2(p[0], p[1]) * 21 + p[2]) } : { m: 'snow', s: 0.9 }) });
  // the snow: a skin of its own over the dip, so the torn edge stays clean
  const g = field([-17, -16, 5], [17, 16, 41], 0.27); let i = 0; for (let z = 0; z < g.n[2]; z++) for (let y = 0; y < g.n[1]; y++) for (let x = 0; x < g.n[0]; x++, i++) g.v[i] = f.at(g.lo[0] + x * g.h, g.lo[1] + y * g.h, g.lo[2] + z * g.h) - 0.3;
  g.and({ d: (x, y, z) => (edge(x, y) - z) * 0.6 }, 0.1);
  S.surface('snow', g, { tris: 4400, crease: 0.9, ao: 0.25, colour: 0.9, error: 0.03, whole: true, keep: (p) => f.at(...p) > 0.1, skin: bodyW, paint: (p, n, { cav }) => ({ m: 'snow', s: 0.94 - 0.55 * cav + 0.06 * n[2] - 0.2 * ss(31.5, 34, p[2]) * ss(0.1, 0.9, n[0]) - 0.2 * ss(3.5, 0, p[2] - edge(p[0], p[1])) - 0.1 * ss(0.4, 1, Math.abs(n[0])) }) });
  // the down: flat locks off the face, longer and standing out on the outline, denser at the torn edge
  const put = []; let tries = 0; while (put.length < 270 && tries++ < 8000) {
    const z = 2 * R() - 1; const a = R() * Math.PI * 2; const q = Math.sqrt(1 - z * z); const n = [q * Math.cos(a), q * Math.sin(a), z]; if (z < -0.9) continue;
    const p = [0, 1, 2].map((k) => C[k] + n[k] * R0[k]); const side = ss(0.5, 0.2, Math.abs(n[1])); if (offFace(p) < 1 || R() > 0.45 + 0.55 * side || p[2] > 30.4) continue;   // the face stays smooth, the back nearly so
    if (put.some((v) => len(sub(v, n)) < mix(0.2, 0.15, side))) continue; put.push(n);
    const e = edge(p[0], p[1]); const low = p[2] < e; const N = unit([n[0] / R0[0], n[1] / R0[1], n[2] / R0[2]]); const crown = ss(0.55, 0.9, z);
    lockDown(S, `down ${put.length}`, { r: add(p, mul(N, low ? 0 : 0.25)), n: N, flow: [n[0] * 0.6 + j(0.3) + 0.5 * crown, mix(0.15, 0.7, crown) + j(0.2), -1 + 1.0 * crown], L: (low ? 3.6 : 4.8) * (0.7 + 0.7 * R()), W: 0.56 * (0.8 + 0.4 * R()) * (1 + 0.7 * side), stand: 0.1 + 0.45 * side * R(), m: low ? 'dip' : 'snow', s: low ? 0.7 - 0.25 * ss(7, 1.5, p[2]) : 0.93, tone: j(0.04), skin: on('body') });
  }
  // the fringe the ball sits on
  for (let k = 0; k < 26; k++) { const a = (k / 26) * Math.PI * 2 + j(0.1); const e = -0.86 + j(0.07); const q = Math.sqrt(1 - e * e); const n = [q * Math.sin(a), -q * Math.cos(a), e]; const p = [0, 1, 2].map((u) => C[u] + n[u] * R0[u]); lockDown(S, `fringe ${k}`, { r: p, n, flow: [n[0], n[1], 0.05], L: 3.4 * (0.8 + 0.4 * R()), W: 1.0, stand: 0.12, m: 'dip', s: 0.52, tone: j(0.05), skin: on('body') }); }
  return f;
}

/** Lays everything pushed since vertex `v0` on the ball like a decal: what stood `y` before the eye's own plane now stands that far out of the curved skin. */
function layOn(S, v0, E, k = 0.31) {
  const { pos, nrm } = S.M;
  for (let i = v0 * 3; i < pos.length; i += 3) {
    const q = sub([pos[i], pos[i + 1], pos[i + 2]], E.at); const out = -dot(q, E.axes[1]); let p = add(add(add(E.at, mul(E.axes[0], dot(q, E.axes[0]))), mul(E.axes[2], dot(q, E.axes[2]))), mul(E.axes[1], -3)); for (let n = 0; n < 60 && BALL.d(p) > 0.004; n++) p = add(p, mul(E.axes[1], clamp(BALL.d(p) * 0.8, 0.004, 0.5)));
    const g = BALL.grad(p); p = add(p, mul(g, k + out)); const m = unit(add(mul(g, 0.75), mul([nrm[i], nrm[i + 1], nrm[i + 2]], 0.5))); for (let a = 0; a < 3; a++) { pos[i + a] = p[a]; nrm[i + a] = m[a]; }
  }
}

/** The great golden eyes; the little beak, its lower half on the jaw. */
function face(S, f) {
  const look = process.argv[1]?.endsWith('look.mjs');
  for (const s of SIDES) {
    const E = EYES[s]; const o = sideOf(s);
    const v0 = S.M.pos.length / 3;
    glassEye(S, `eye ${s}`, E, o, { r: ER, depth: 0.42, k: 0.87, joint: `eye${s}`, layers: [
      { at: [0, 0], r: [ER[0] * 0.98, ER[1] * 0.98], m: 'gold', s: (x, z) => 0.92 - 0.12 * ss(0, 3.6, z), glow: 0.1, rings: 4 }, { at: [0.1 * o, 0.35], r: [2.55, 3.1], m: 'gold', s: (x, z) => mix(0.2, 0.62, ss(1.8, -2.6, z)), glow: 0.04, rings: 4 },
      { at: [0.1 * o, 0.45], r: [1.35, 1.75], m: 'gold', s: 0.05 }, { at: [-1.2, 1.75], r: [1.05, 1.15], m: 'white', s: 1, glow: 0.3 }, { at: [1.35, -1.7], r: [0.45, 0.5], m: 'white', s: 1, glow: 0.2 },
    ] });
    layOn(S, v0, E);
    if (look) continue;
    const at = (x, z) => { const y0 = add(add(E.at, mul(E.axes[0], x)), mul(E.axes[2], z)); let q = add(y0, mul(E.axes[1], -2)); for (let i = 0; i < 60 && f.at(...q) > 0.02; i++) q = add(q, mul(E.axes[1], clamp(f.at(...q) * 0.8, 0.01, 0.3))); return add(q, mul(E.axes[1], -0.34)); };
    inkLine(S, `shut ${s}`, `shut${s}`, [[-2.7, -0.2], [-1.4, -0.85], [0, -1.05], [1.4, -0.95], [2.8, -0.5]].map(([x, z]) => at(x * o, z)), 0.42); inkLine(S, `happy ${s}`, `happy${s}`, [[-2.7, -1.1], [-1.5, 0.75], [0, 1.4], [1.5, 0.75], [2.7, -1.1]].map(([x, z]) => at(x * o, z)), 0.46);
  }
  const B = J.beak; const u = field(add(B, [-2.8, -3.8, -2.6]), add(B, [2.8, 2, 3]), 0.12); u.add(ell([1.75, 1.5, 1.6], add(B, [0, -0.4, 0.5]))); u.add(cone(add(B, [0, -1.0, 0.2]), add(B, [0, -2.0, -1.7]), 1.25, 0.25), 0.7);
  S.surface('beak', u, { tris: 420, crease: 0.5, ao: 0.1, whole: true, skin: on('body'), paint: (p, n) => (n[2] < -0.75 && n[1] > -0.3 ? { m: 'mouth', s: 0.3 } : { m: 'beak', s: 0.5 + 0.3 * n[2] - 0.14 * n[0] + (Math.hypot((p[0] + 0.5) / 0.55, (p[2] - B[2] - 1.1) / 0.45) < 1 && p[1] < B[1] - 0.8 ? 0.35 : 0) }) });
  const l = field(add(B, [-2.4, -2.6, -3]), add(B, [2.4, 2.4, 1.4]), 0.12); l.add(ell([1.15, 1.2, 0.75], add(B, [0, -0.35, -0.75]))); l.sub(ell([0.8, 0.95, 0.4], add(B, [0, -0.5, -0.2])), 0.1);
  S.surface('beak low', l, { tris: 200, crease: 0.4, ao: 0.1, whole: true, skin: on('jaw'), paint: (p, n) => (n[2] > 0.3 ? { m: 'mouth', s: 0.7 } : { m: 'beak', s: 0.34 }) });
}

/** Stub wings, held out: a white hand of three feathers over a shorter blue one. */
function wings(S) {
  const fan = (list, r0) => { const f = field([-3, -2.6, -6.5], [14, 2.6, 9.5], 0.19); f.add(ell([3.0, 1.5, 2.9], [0.4, 0, 0])); for (const [a, L, r] of list) { const c = Math.cos(a * DEG); const s = Math.sin(a * DEG); f.add(cone([0.6 + c, 0, s], [L * 0.62 * c, -0.1, L * 0.62 * s], r0, r), 0.35); f.add(cone([L * 0.62 * c, -0.1, L * 0.62 * s], [L * c, 0, L * s + 0.4], r, 0.34), 0.25); } f.warp(f.lo, f.hi, (x, y) => -0.55 * Math.abs(y) * ss(2, 7, x)); return f; };
  const top = fan([[34, 12.4, 1.75], [13, 11.0, 1.7], [-9, 8.6, 1.6]], 1.9); const under = fan([[4, 10.6, 1.5], [-15, 9.8, 1.5], [-34, 7.6, 1.5]], 1.7);
  for (const s of SIDES) {
    const o = sideOf(s); const X = unit([o, 0.12, 0.06]); const Y = across([0, 1, 0], X); const Z = mul(cross(X, Y), o); const at = J.wing[s];
    const skin = (p) => { const d = dot(sub(p, at), X); const a = ss(-1.6, 0.8, d); const b = ss(2.4, 5.6, d); return [['body', 1 - a], [`wing${s}`, a * (1 - b)], [`wing2${s}`, a * b]]; };
    S.surface(`wing ${s}`, top, { place: placeAt(at, [X, Y, Z]), tris: 1000, crease: 0.7, ao: 0.3, whole: true, skin, paint: (p, n, { cav }) => ({ m: 'snow', s: 0.94 - 0.8 * cav + 0.06 * n[2] - 0.2 * ss(0, -0.9, n[2]) }) });
    S.surface(`wing under ${s}`, under, { place: placeAt(add(at, [0, 0.95, -0.7]), [X, Y, Z]), tris: 700, crease: 0.7, ao: 0.3, whole: true, skin, paint: (p, n, { cav }) => ({ m: 'dip', s: 0.7 - 0.7 * cav + 0.12 * n[2] }) });
  }
}

