// Glimmereen (the pearl fairy, grown from Glimp, before its ascension): sculpted (src/sculpt.mjs), not a scad.
//
// The ball of a body, the bow, the paddles and the set of its wings are Glimmereen Tenjin's (sculpt/glimmereen_tenjin.mjs), without the gold. From
// the sprite: a pearl, cream on the crown, rosy round the mouth, lavender and then sky blue underneath; two pointed little legs and two
// oval paddles, white with a blue shade; tall violet eyes, each with a big round glint, wide apart; a small smile between round blushes; a
// plump pink bow on the crown and out of its knot a lavender feeler with a golden bead, leaning to its right; two pairs of wings, pale
// blue and dusted with stars, cream along the upper edge, rimmed in lavender.
// The stance is the game's: facing -Y, everything but the feeler and the stars mirrored.
import { DEG, across, add, both, clamp, cone, dot, ell, field, lerp3, mix, mul, placeAt, rbox, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { disc, kit, onto, sky, skyRamps } from './lib/kit.mjs';

const RAMPS = {
  bow: [[0, '#6c2850'], [0.25, '#b04c78'], [0.5, '#e87c98'], [0.75, '#ff9eae'], [1, '#ffd0d4']],
  stalk: [[0, '#5c58a0'], [0.5, '#9c9ce4'], [1, '#d4d4fc']],
  bead: [[0, '#9c5c0c'], [0.4, '#e09c20'], [0.7, '#ffcc3c'], [1, '#fff8c8']],
  ink: [[0, '#1e0e40'], [0.6, '#3e2068'], [1, '#6c4c98']],
  eye: [[0, '#1c0c44'], [0.4, '#3e2078'], [0.75, '#7c54b4'], [1, '#c49ce8']],
  white: [[0, '#a8b0e0'], [0.5, '#ece8fa'], [1, '#ffffff']],
  blush: [[0, '#f0707c'], [1, '#ffaaa4']],
  mouth: [[0, '#5a1c4c'], [1, '#e88ca8']],
  rim: [[0, '#8c6cac'], [0.5, '#cca4e0'], [1, '#f2dcfa']],
  light: [[0, '#d8e4fc'], [0.6, '#f4f8ff'], [1, '#ffffff']],
  // the wings: sky blue, mint, cream
  ...skyRamps([[0, [[0, '#5c90c4'], [0.5, '#a4d0f4'], [1, '#e2f4ff']]], [0.55, [[0, '#5c9cb0'], [0.5, '#a4e4ec'], [1, '#e4fcfc']]], [1, [[0, '#b0a078'], [0.5, '#fcecc0'], [1, '#fffcec']]]], 12, 'w'),
  // the pearl: cream, rose, lavender, sky
  ...skyRamps([
    [0, [[0, '#a08070'], [0.35, '#f0c494'], [0.7, '#ffe2bc'], [1, '#fff8ea']]], [1 / 3, [[0, '#a06480'], [0.35, '#f08ca6'], [0.7, '#ffb0be'], [1, '#ffe6e4']]],
    [2 / 3, [[0, '#7058a0'], [0.35, '#b094d8'], [0.7, '#d4bcf2'], [1, '#f2e6fc']]], [1, [[0, '#4460a4'], [0.35, '#7094dc'], [0.7, '#98baf4'], [1, '#d8e6fe']]],
  ], 12, 'b'),
};

// ---- the skeleton's numbers ---------------------------------------------------------------------------------------------------------

const SIDES = ['L', 'R']; const o = (s) => (s === 'L' ? 1 : -1);
const LR = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
const BC = [0, 0, 17.6]; const BR = [11.0, 10.0, 10.2];
export const STALK = [[0, -1.0, 28.2], [-0.5, -0.9, 30.8], [-1.6, -0.9, 33.4], [-3.4, -0.9, 35.6], [-5.0, -1.0, 36.8]];
export const J = {
  body: [0, 0, 8.4], leg: LR([4.2, -0.3, 8.6]), arm: LR([9.6, -1.0, 14.0]),
  bow: [0, -1.4, 26.9], loop: LR([1.1, -1.6, 27.8]), ant: [STALK[0], spline(STALK, 0.45)], bead: [-6.6, -1.0, 38.0],
  wing: LR([2.6, 7.6, 18.8]), tip: LR([12.6, 10.6, 28.4]), low: LR([2.6, 7.8, 14.0]), mouth: [0, -9.6, 14.6],
};

const Fb = field([-16.4, -12, -0.4], [16.4, 12, 29], 0.25);
Fb.add(ell(BR, BC)); Fb.add(ell([9.2, 8.4, 6.4], [0, 0, 12.4]), 3);
Fb.add(both(cone([4.2, -0.3, 9.6], [4.3, -0.5, 4.4], 2.9, 2.4)), 1.1); Fb.add(both(cone([4.3, -0.5, 4.4], [4.35, -0.7, 1.35], 2.35, 1.35)), 0.8);
const Fa = field([-18.4, -7, 5], [18.4, 5, 19.4], 0.22);
{ const t = -40 * DEG; const A = [[Math.cos(t), 0, Math.sin(t)], [0, 1, 0], [-Math.sin(t), 0, Math.cos(t)]]; Fa.add(both(ell([4.0, 2.3, 2.75], [13.0, -1.4, 12.0], A))); Fa.add(both(cone([9.4, -0.8, 14.8], [12.6, -1.3, 12.4], 1.7, 2.0)), 0.8); }
/** A point on the body, straight back from in front of it. */
const front = (x, z, k = 0) => onto(Fb, [x, -11.8, z], [0, 1, 0], k);
const EYE = [4.75, 18.9]; const ER = [1.75, 2.85];
export const EYES = Object.fromEntries(SIDES.map((s) => { const p = front(o(s) * EYE[0], EYE[1], -0.1); const g = Fb.grad(...p, 1.6); const y = mul(unit([g[0] * 0.9, g[1], g[2] * 0.4]), -1); const z = across([0, 0, 1], y); return [s, { at: p, axes: [[y[1] * z[2] - y[2] * z[1], y[2] * z[0] - y[0] * z[2], y[0] * z[1] - y[1] * z[0]], y, z], yaw: Math.atan2(-y[0], y[1]) / DEG, pitch: Math.asin(z[1]) / DEG }]; }));
J.eye = { L: EYES.L.at, R: EYES.R.at };
const one = (j) => () => [[j, 1]];
const bodyW = (p) => { const l = ss(10.4, 6.2, p[2]) * ss(0.4, 2.6, Math.abs(p[0]));   // the belly between them stays with the ball
  return [['body', 1 - l], [`leg${p[0] >= 0 ? 'L' : 'R'}`, l]]; };

export function build() {
  const S = sculpture(RAMPS); const K = kit(S, RAMPS); const c = { S, K };
  body(c); face(c); bow(c); feeler(c); wings(c);
  return S.finish({ aoGain: 0.42, lift: 0.1, cull: 0.004 });
}

function body({ S }) {
  // a cream crown, a rosy face, lavender and sky blue underneath; on each stub a pale patch in the blue
  S.surface('body', Fb, {
    tris: 3800, crease: 1.0, ao: 0.4, error: 0.01, colour: 1.8, whole: true, skin: bodyW,
    paint: (p, n, { cav }) => {
      const [x, y, z] = p; const w = z + 0.1 * x + 0.5 * Math.sin(x * 0.45) + 1.6 * ss(-2, 5, y);
      let h = mix(0, 1 / 3, ss(19.5, 15.4, w)) + mix(0, 1 / 3, ss(13.8, 11.2, w)) + mix(0, 1 / 3, ss(11.0, 8.6, w)); let s = 0.8;
      if (z < 8) { const g = Math.hypot((Math.abs(x) - 4.5) / 1.7, (z - 4.4) / 2.5); const k = ss(1.15, 0.7, g) * ss(0.4, -0.3, n[1] * (y < 0 ? 1 : -1)); h = mix(h, 0.05, k); s = mix(0.76, 0.9, k); }
      const glint = Math.exp(-(((x + 3.4) / 2.4) ** 2) - ((z - 24.6) / 1.2) ** 2) * (y < 0 ? 1 : 0);
      return { m: sky(h * (1 - 0.7 * glint), 12, 'b'), s: s + 0.12 * glint + 0.06 * n[2] - 0.6 * cav, glow: 0.03 };
    },
  });
  S.surface('paddles', Fa, {
    tris: 1300, crease: 0.9, ao: 0.35, error: 0.012, colour: 1.8, whole: true, skin: (p) => [[p[0] > 0 ? 'armL' : 'armR', 1]],
    paint: (p, n) => { const g = Math.hypot((Math.abs(p[0]) - 13.0) / 3.4, (p[2] - 12.6) / 2.6); return { m: sky(mix(0.02, mix(0.66, 0.95, ss(12.4, 8.8, p[2])), ss(0.7, 1.2, g + 0.25 * ss(0.2, 1, n[1]))), 12, 'b'), s: 0.84 + 0.08 * n[2] - 0.1 * ss(0.8, 1.3, g), glow: 0.03 }; },
  });
}

function face({ S, K }) {
  const look = !!process.env.LOOK;
  const line = (name, joint, pts, w) => S.sweep(name, { pts, seg: 14, sides: 6, up: [0, -1, 0], width: (t) => w * (0.45 + 0.55 * Math.sin(Math.PI * t) ** 0.6), thick: w * 0.7, ao: 0, occludes: false, paint: () => ({ m: 'ink', s: 0.4 }), skin: one(joint) });
  for (const s of SIDES) {
    const E = EYES[s]; const pl = placeAt(E.at, E.axes); const k = o(s);
    const e = field([-2.2, -1.1, -3.3], [2.2, 1.1, 3.3], 0.1); e.add(ell([ER[0], 0.6, ER[1]], [0, 0, 0]));
    S.surface(`eye ${s}`, e, {
      tris: 760, place: pl, ao: 0, occludes: false, colour: 3, error: 0.012, skin: one(`eye${s}`),
      paint: (p) => { const [x, , z] = p; if (Math.hypot(x / ER[0], z / ER[1]) > 0.89) return { m: 'eye', s: 0.02 }; if (Math.hypot(x / 0.86, (z - 0.95) / 1.12) < 1) return { m: 'white', s: 1, glow: 0.32 }; if (Math.hypot((x - 0.5) / 0.3, (z + 1.5) / 0.32) < 1) return { m: 'white', s: 0.95, glow: 0.2 }; return { m: 'eye', s: 0.3 + 0.68 * ss(-0.2, -2.4, z), glow: 0.08 * ss(0, -2, z) }; },
    });
    K.sheet(`blush ${s}`, { nu: 22, nv: 4, back: false, out: [0, -1, 0], tris: 9999, error: 0, ao: 0, skin: one('body'), at: (u, v) => { const a = u * Math.PI * 2; return front((7.1 + Math.cos(a) * v * 1.55) * k, 14.9 + Math.sin(a) * v * 1.2, 0.08); }, thick: () => 0, paint: ({ u, v }) => ({ m: 'blush', s: 0.6 + 0.3 * v ** 2 + (v > 0.2 && v < 0.8 && Math.abs(u - 0.36) < 0.09 ? 0.3 : 0), glow: 0.05 }) });
    if (look) continue;
    const at = (x, z) => pl.p([x, -0.58 + 0.06 * x * x + 0.02 * z * z, z]);
    line(`shut ${s}`, `shut${s}`, [[-1.8, 0], [-1.0, -0.8], [0, -1.1], [1.0, -0.8], [1.8, 0]].map(([x, z]) => at(x, z)), 0.28); line(`happy ${s}`, `happy${s}`, [[-1.8, -0.9], [-1.0, 0.45], [0, 0.95], [1.0, 0.45], [1.8, -0.9]].map(([x, z]) => at(x, z)), 0.32);
    line(`wince ${s}`, `wince${s}`, [[1.6 * k, 1.4], [0.2 * k, 0.6], [-1.4 * k, 0], [0.2 * k, -0.6], [1.6 * k, -1.4]].map(([x, z]) => at(x, z)), 0.3);
  }
  line('smile', 'smile', [[-1.6, 15.2], [-0.95, 14.55], [0, 14.3], [0.95, 14.55], [1.6, 15.2]].map(([x, z]) => front(x, z, 0.06)), 0.23);
  const c = front(0, 14.2); const m = field(add(c, [-2, -1.2, -2]), add(c, [2, 1.6, 2]), 0.1); m.add(ell([1.3, 0.5, 1.25], add(c, [0, 0.12, 0]))); m.sub(rbox([3, 2, 1], add(c, [0, 0, 1.6]), 0.1), 0.2);
  if (!look) S.surface('mouth', m, { tris: 280, ao: 0, occludes: false, colour: 2, skin: one('mouth'), paint: (p) => { const x = p[0] - c[0]; const z = p[2] - c[2]; return Math.hypot(x / 1.12, z / 1.08) > 1 || z > 0.44 ? { m: 'ink', s: 0.3 } : Math.hypot(x / 0.8, (z + 0.8) / 0.55) < 1 ? { m: 'mouth', s: 0.95 } : { m: 'mouth', s: 0.2 }; } });
}

function bow({ S }) {
  const f = field([-1.2, -3, -3.4], [7.6, 3, 5.4], 0.17);
  // one loop: a plump leaf gathered into the knot, dented where the folds run in
  f.add(ell([3.3, 1.45, 2.3], [3.5, 0, 0.9], [[0.93, 0, 0.36], [0, 1, 0], [-0.36, 0, 0.93]])); f.add(cone([0.4, 0, -0.1], [2.6, 0, 0.6], 0.8, 1.5), 0.8); f.add(ell([1.8, 1.2, 1.3], [4.6, 0, 2.2]), 0.8); f.add(ell([2.2, 1.15, 1.15], [3.4, 0, -1.0], [[0.95, 0, -0.3], [0, 1, 0], [0.3, 0, 0.95]]), 0.45);
  f.sub(cone([0.9, -1.35, 0.3], [3.4, -1.75, 1.2], 0.16, 0.06), 0.35); f.sub(cone([0.9, -1.3, -0.3], [3.0, -1.6, -0.5], 0.14, 0.05), 0.3); f.sub(cone([0.9, 1.35, 0.3], [3.4, 1.75, 1.2], 0.16, 0.06), 0.35);
  for (const [k, m] of [['L', 1], ['R', -1]]) S.surface(`loop ${k}`, f, { tris: 620, crease: 0.7, ao: 0.35, error: 0.02, colour: 1.2, place: placeAt(add(J.bow, [0.5 * m, -0.2, 0.9]), [[m, 0.12, 0], [-0.12 * m, 1, 0], [0, 0, 1]]), skin: () => [[`loop${k}`, 1]], paint: (p, n, { cav }) => ({ m: 'bow', s: 0.36 + 0.5 * ss(-1.6, 1.6, p[2] + 0.15 * p[0]) - 0.9 * cav + 0.1 * n[2] }) });
  const k = field([-2, -2.4, -2], [2, 2.4, 2], 0.15); k.add(rbox([1.05, 1.25, 1.1], [0, 0, 0], 0.7)); k.sub(cone([-0.3, -1.4, -1.1], [-0.2, -1.4, 1.1], 0.06, 0.06), 0.2); k.sub(cone([0.4, -1.4, -1.1], [0.35, -1.4, 0.6], 0.05, 0.05), 0.2);
  S.surface('knot', k, { tris: 260, crease: 0.5, ao: 0.35, place: placeAt(add(J.bow, [0, -0.3, 0.9]), [[1, 0, 0], [0, 1, 0], [0, 0, 1]]), skin: () => [['bow', 1]], paint: (p, n, { cav }) => ({ m: 'bow', s: 0.5 + 0.28 * ss(-1, 1, p[2]) - 0.7 * cav }) });
}

function feeler({ S }) {
  S.sweep('feeler', { pts: STALK, seg: 20, sides: 9, up: [0, -1, 0], width: (t) => 0.86 - 0.12 * Math.sin(t * Math.PI) + 0.05 * Math.sin(t * 30), ao: 0.3, whole: true, paint: ({ side: x, top }) => ({ m: 'stalk', s: 0.58 + 0.26 * top + 0.1 * x }), skin: (p, { t }) => { const k = ss(0.3, 0.65, t); return [['ant1', 1 - k], ['ant2', k]]; } });
  const c = J.bead; const f = field(sub(c, [3, 3, 3]), add(c, [3, 3, 3]), 0.2); f.add(ell([2.35, 2.35, 2.35], c));
  S.surface('bead', f, { tris: 460, ao: 0, whole: true, colour: 1.6, error: 0.01, skin: one('ant2'), paint: (p, n) => { const g = dot(n, unit([-0.3, -0.72, 0.62])); return { m: 'bead', s: g > 0.88 ? 1 : 0.34 + 0.4 * clamp(g + 0.15), glow: g > 0.88 ? 0.25 : 0.1 }; } });
}

/** Two pairs of wings: a pale skin inside a lavender rim, dusted with stars on both faces. */
const UP = { c: [10.4, 25.0], o: [[3.4, 18.2], [2.8, 21.4], [5.4, 26.2], [9.8, 30.2], [14.6, 33.4], [18.8, 35.6], [21.2, 35.6], [21.8, 33.4], [20.4, 28.8], [18.2, 25.0], [15.8, 22.8], [16.8, 20.8], [15.4, 18.2], [10.6, 17.0], [6.2, 17.0], [3.4, 18.2]] };
const LOW = { c: [9.6, 11.8], o: [[3.4, 16.2], [7.8, 16.2], [12.0, 14.8], [15.6, 12.2], [17.6, 8.8], [17.2, 6.6], [14.2, 6.0], [10.0, 6.8], [6.0, 8.8], [3.4, 12.0], [3.4, 16.2]] };
function wings({ S, K }) {
  for (const [k, m] of [['L', 1], ['R', -1]]) for (const [name, w, root] of [['wing', UP, J.wing.L], ['low', LOW, J.low.L]]) {
    const y = (x, z) => 6.6 + 0.34 * (x - 2.6) + (name === 'low' ? 0.5 : 0) - 0.5 * Math.sin(clamp((x - 2) / 17) * Math.PI) + 0.02 * (z - 18);
    const P = (x, z, o = 0) => [x * m, y(x, z) + o, z];
    const edge = (u) => spline(w.o, u); // the wing is star-shaped about `c`: the unit square goes onto the disc, and each ray of that out to the rim
    const polar = (u, v) => { const [a, b] = disc(u, v); return [((Math.atan2(b, a) / (Math.PI * 2)) % 1 + 1) % 1, Math.min(1, Math.hypot(a, b))]; };
    const at = (u, v) => { const [t, r] = polar(u, v); const [x, z] = lerp3([...w.c, 0], [...edge(t), 0], r); return P(x, z); };
    const skin = name === 'low' ? () => [[`low${k}`, 1]] : (p) => { const f = ss(8.5, 15.5, Math.abs(p[0]) * 0.8 + p[2] * 0.2 - 0.6); return [[`wing${k}`, 1 - f], [`tip${k}`, f]]; };
    K.sheet(`${name} ${k}`, {
      nu: 40, nv: 40, at, thick: () => 0.22, rim: 0, out: [0, -1, 0], tris: 900, error: 0.01, colour: 1.4, ao: 0.25, skin,
      paint: ({ u, v: v0, p }) => {   // cream along the upper edge and the tip, blue at heart, faint veins
        const v = polar(u, v0)[1]; const X = Math.abs(p[0]) - root[0]; const Zw = p[2] - root[2]; const d = Math.hypot(X, Zw) / (name === 'wing' ? 25 : 18); const lead = name === 'wing' ? ss(0.55, 0.95, Math.atan2(Zw, X)) * ss(0.4, 0.95, v) : 0;
        const h = clamp(0.95 * ss(0.5, 1.0, d) * ss(0.2, 0.7, v) + 0.9 * lead); const vein = 0.07 * Math.cos(Math.atan2(Zw, X) * 20) * ss(0.1, 0.3, d);
        return { m: sky(h, 12, 'w'), s: 0.6 + 0.12 * ss(0.5, 0.95, v) + vein + 0.03 * Math.sin(d * 24), glow: 0.05 };
      },
    });
    S.sweep(`${name} rim ${k}`, { pts: Array.from({ length: 49 }, (_, i) => { const [x, z] = edge(i / 48); return P(x, z); }), seg: 52, sides: 5, caps: false, up: [0, -1, 0], width: () => 0.6, thick: 0.42, ao: 0.2, paint: ({ top }) => ({ m: 'rim', s: 0.66 + 0.2 * Math.abs(top) }), skin });
    const list = name === 'wing' ? [[9.8, 25.4, 1.7], [14.8, 27.4, 0.6], [7.0, 20.6, 0.55], [18.6, 32.2, 0.95], [12.4, 20.4, 0.7], [12.4, 30.2, 0.45], [16.0, 24.8, 0.4]] : [[10.6, 11.0, 1.2], [7.0, 13.2, 0.5], [14.4, 9.6, 0.6], [12.8, 13.0, 0.4]];
    list.forEach(([x, z, r], i) => { for (const sd of [1, -1]) K.star(`glint ${name} ${k}${i}${sd}`, { at: P(x, z, -0.17 * sd), out: [0, -sd, 0], up: [0, 0, 1], r, inner: 0.22, points: 4, h: 0.04, m: 'light', s: 1, glow: 0.35, back: false, skin }); });
  }
}
