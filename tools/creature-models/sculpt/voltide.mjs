// Voltide (second stage, between Glimfin and Abysspark): a sleek electric anglerfish. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a long wedge of a body, royal blue above, deep teal along the flanks, pale blue under the belly; a bright cyan
// mask over the snout and the smooth dome of the head; narrow slanted golden eyes in ink-dark streaks; a yellow
// flash on each cheek and a torn one on the flank; two great ribbed pectoral fins swept up and back, blue with cyan edges and cream and
// yellow tips, mint behind; a tall blue sail with a second prong; pelvic fins it stands on, cyan over blue; ragged navy fins under the
// tail; a three-pronged tail fin going from blue to white; gold spikes where the fins leave the body; a stalk to a yellow lamp with a white
// heart and sparks cracking off it.
// The stance is the game's: facing -Y, propped on its pelvic fins, the tail swung out to its left, the lamp out to its right.
import { DEG, across, add, both, clamp, cone, cross, dot, ell, field, lerp3, mix, mul, placeAt, sculpture, spline, spline1, ss, sub, unit } from '../src/sculpt.mjs';
import { chainW, kit, snap } from './lib/kit.mjs';

const RAMPS = {
  blue: [[0, '#040c2c'], [0.25, '#082668'], [0.5, '#0c46a4'], [0.75, '#1a6cd6'], [1, '#6cb8f8']],
  teal: [[0, '#04283c'], [0.25, '#0a5470'], [0.5, '#1088a4'], [0.72, '#16c4cc'], [0.9, '#24ece0'], [1, '#b0fff0']],
  mint: [[0, '#0e5a78'], [0.35, '#2ea4bc'], [0.65, '#6ce4d8'], [0.88, '#a4f8e4'], [1, '#f4fffa']],
  sky: [[0, '#0e3c7c'], [0.4, '#2c80cc'], [0.75, '#58b0ec'], [1, '#b8e4fc']],
  gold: [[0, '#7a4408'], [0.35, '#d08c14'], [0.62, '#ffc62c'], [0.85, '#ffe26c'], [1, '#fff8d0']],
  lamp: [[0, '#c07808'], [0.4, '#ffbe14'], [0.7, '#ffdc3c'], [0.9, '#fff29c'], [1, '#ffffff']],
  ink: [[0, '#02051a'], [0.6, '#081848'], [1, '#143078']],
  mouth: [[0, '#1c0820'], [0.5, '#5c1838'], [1, '#d85c74']],
  bone: [[0, '#8cb0c0'], [1, '#ffffff']],
};

const SIDES = ['L', 'R']; const o = (s) => (s === 'L' ? 1 : -1);
const LR = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
export const TAIL = [[0, 8.0, 15.4], [0.8, 14.0, 14.6], [3.2, 19.6, 14.6], [6.8, 24.0, 16.0]];
export const TAIL_JOINTS = 3;
export const STALK = [[0, -6.4, 23.0], [-0.4, -6.6, 28.6], [-2.6, -9.2, 32.6], [-7.0, -14.2, 33.2], [-10.4, -18.2, 30.6], [-11.6, -19.8, 27.0]];
export const LAMP = [-12.0, -20.4, 23.0];
export const J = {
  body: [0, 0, 13], head: [0, -4.6, 14.4], jaw: [0, -5.6, 9.6], leg: LR([4.2, -3.0, 7.6]), sail: [0, 2.4, 24.0],
  fin: LR([7.2, -1.6, 14.2]), tip: LR([14.6, 5.0, 22.0]), tail: Array.from({ length: TAIL_JOINTS }, (_, i) => spline(TAIL, i / TAIL_JOINTS)), fork: TAIL[3],
  lure: [STALK[0], spline(STALK, 0.42), spline(STALK, 0.98)], lamp: LAMP,
};

// ---- the body's field, cut along the lips into a head and a jaw -----------------------------------------------------------------

const F = field([-10.2, -21.6, 3.6], [11.4, 26.6, 27.4], 0.24);
F.add(ell([7.8, 11.5, 9.4], [0, -2.0, 15.6])); F.add(ell([6.3, 7.4, 7.2], [0, -7.8, 16.2]), 2.5);   // one smooth dome, running into the back
F.add(ell([7.1, 7.2, 4.8], [0, -8.2, 11.9]), 2.5); F.add(ell([4.9, 4.6, 3.7], [0, -13.4, 11.7]), 3.0);       // cheeks wider than the skull, a short blunt snout
F.add(cone([0, 4, 15.8], TAIL[1], 7.0, 4.0), 3); F.add(cone(TAIL[1], TAIL[2], 3.9, 2.5), 1.6); F.add(cone(TAIL[2], TAIL[3], 2.4, 1.6), 1);
/** The eye's own axes: turned to the front, the side and a little up, for the game looks down on it; its outer corner pulled up. */
const eyeB = (() => { const y = unit([-0.62, 0.72, -0.3]); const z = across([0.12, 0.3, 1], y); return [cross(y, z), y, z]; })();
const EYE = (() => { let p = [9.2, -18.4, 18.2]; for (let i = 0; i < 400 && F.at(...p) > 0.01; i++) p = add(p, mul(eyeB[1], clamp(F.at(...p) * 0.6, 0.01, 0.2))); return p; })(); J.eye = LR(EYE);
export const eyeFrame = (s) => (s === 'L' ? eyeB : [[eyeB[0][0], -eyeB[0][1], -eyeB[0][2]], [-eyeB[1][0], eyeB[1][1], eyeB[1][2]], [-eyeB[2][0], eyeB[2][1], eyeB[2][2]]]);
F.sub(both(ell([2.0, 1.5, 2.6], add(EYE, mul(eyeB[1], -0.75)), eyeB)), 0.4);
const lip = (x, y) => 9.5 + 0.13 * Math.max(0, y + 17.4) + 0.012 * x * x; const YB = -6.2;
const G = field(F.lo, F.hi, F.h); G.v.set(F.v);
const maw = [ell([4.4, 6.6, 1.9], [0, -9.4, 10.2])];
F.sub({ lo: [-9, -21.6, 3.6], hi: [9, YB, 14], d: (x, y, z) => Math.max(z - lip(x, y), y - YB) * 0.96 }, 0.12); F.sub(maw, 0.2);

// ---- weights --------------------------------------------------------------------------------------------------------------------

/** The brow cuts the eye off along a slant: high outside, low towards the nose. */
const BROW = (x) => 1.25 + 0.85 * x;
const headShare = (y) => ss(-1.5, -7.0, y);
const bodyW = (p) => { const h = headShare(p[1]); if (h > 0) return [['head', h], ['body', 1 - h]]; const t = ss(6.0, 10.5, p[1]); return t > 0 ? [['body', 1 - t], ...chainW('tail', TAIL_JOINTS, 'body', clamp((p[1] - 8) / 16), 1).map(([j, w]) => [j, w * t])] : [['body', 1]]; };
const one = (j) => () => [[j, 1]];

export function build() {
  const S = sculpture(RAMPS); const K = kit(S, RAMPS); const c = { S, K };
  body(c); jaw(c); eyes(c); flashes(c); for (const s of SIDES) { pectoral(c, s); pelvic(c, s); }
  crest(c); tail(c); spikes(c); lure(c);
  return S.finish({ aoGain: 0.6, lift: 0.14, cull: 0.003 });
}

const table = (list, x) => { for (let i = 1; i < list.length; i++) if (x <= list[i][0]) return mix(list[i - 1][1], list[i][1], clamp((x - list[i - 1][0]) / (list[i][0] - list[i - 1][0]))); return list[list.length - 1][1]; };
/** The lower edge of the mask, of the blue mantle, and the top of the pale belly, by length. */
const MASK = [[-20, 8.8], [-17, 9.2], [-15, 11.0], [-13.4, 14.0], [-12.2, 17.8], [-10, 18.9], [-6, 19.0], [-1, 19.8], [5, 21.6], [30, 30]];
const MANTLE = [[-20, 40], [-9, 20.4], [-4, 18.4], [0, 17.4], [8, 16.6], [16, 14.8], [30, 13]];
const BELLY = [[-20, 4], [-8, 7.0], [-2, 7.6], [4, 8.4], [10, 9.4], [16, 8]];
const eyeR = (x, y, z) => { const q = [Math.abs(x) - EYE[0], y - EYE[1], z - EYE[2]]; return Math.hypot(dot(eyeB[0], q) / 2.0, dot(eyeB[2], q) / 2.6); };
/** Negative inside the mask: one cap over the dome, above its lower edge, rounded off behind, and clear of the eyes. */
const maskAt = (x, y, z) => Math.max((table(MASK, y) - z) * 0.72, (Math.hypot(x / 6.8, Math.max(0, y + 7) / 12.5) - 1) * 5, 9.2 - z, y < -8 ? (1.2 - eyeR(x, y, z)) * 1.8 : -3);

function body({ S }) {
  S.surface('body', F, {
    tris: 3400, crease: 1.1, ao: 0.45, error: 0.02, colour: 1.6, whole: true, skin: bodyW,
    paint: (p, n, { cav, ridge }) => {
      const e = eyeR(...p);
      if (e < 1.12 && p[1] < -8) return e > 0.9 ? { m: 'ink', s: 0.25 } : { m: 'teal', s: 0.5 };   // the lid in its dark rim: it shows over the slant of the eye, and when that shuts
      if (p[1] < YB + 0.4 && G.at(...p) < -0.3 && p[2] < 13 && Math.abs(p[0]) < 5.6) return { m: 'mouth', s: 0.3 + 0.16 * Math.sin(p[1] * 4) };
      // the streak of ink running back and up from the eye
      const st = Math.abs(p[2] - (16.4 + 0.42 * (p[1] + 10.4))) - 1.6 * ss(-1.6, -8.4, p[1]); if (p[1] > -13 && p[1] < -1.6 && st < 0 && Math.abs(p[0]) > 3) return { m: 'ink', s: 0.7 };
      if (maskAt(...p) < -0.5) return { m: 'teal', s: 0.7 };   // under the mask
      if (p[2] > table(MANTLE, p[1]) + 0.6 && p[1] > -8) return { m: 'blue', s: 0.4 };
      return { m: 'teal', s: 0.42 + 0.14 * n[2] - 0.7 * cav + 0.3 * (ridge - 0.25) + 0.05 * Math.sin(p[1] * 1.7 + p[2] * 0.9) };
    },
  });
  // mantle, mask and belly are skins of their own, a hair above the flank: their edges stay clean lines
  const over = (name, by, keep, tris, paint) => { const c = field(F.lo, F.hi, F.h); for (let i = 0; i < c.v.length; i++) c.v[i] = F.v[i] - by; c.and({ d: keep }, 0.14); S.surface(name, c, { tris, crease: 1.0, ao: 0.45, error: 0.02, skin: bodyW, paint }); };
  over('mantle', 0.16, (x, y, z) => Math.max((table(MANTLE, y) + 0.35 * Math.sin(y * 1.1) - z) * 0.8, -9 - y, -0.8 - maskAt(x, y, z)), 1700, (p, n, { cav, ridge }) => ({ m: 'blue', s: 0.42 + 0.26 * n[2] - 0.6 * cav + 0.3 * (ridge - 0.25) }));
  over('mask', 0.3, maskAt, 1700, (p, n, { cav, ridge }) => ({ m: 'teal', s: 0.72 + 0.18 * n[2] - 0.35 * cav + 0.2 * (ridge - 0.25) + 0.16 * Math.exp(-(((p[1] + 9.5) / 2.6) ** 2) - ((Math.abs(p[0]) - 2.4) / 1.5) ** 2) }));
  over('belly', 0.18, (x, y, z) => Math.max((z - table(BELLY, y)) * 0.9, YB + 0.5 - y, y - 15), 420, (p, n, { cav }) => ({ m: 'sky', s: 0.66 + 0.16 * n[2] - 0.4 * cav }));
}

function jaw({ S }) {
  const j = field([-8.4, -21.6, 3.6], [8.4, -3.8, 13.6], 0.22);
  for (let z = 0, i = 0; z < j.n[2]; z++) for (let y = 0; y < j.n[1]; y++) for (let x = 0; x < j.n[0]; x++, i++) j.v[i] = G.at(j.lo[0] + x * j.h, j.lo[1] + y * j.h, j.lo[2] + z * j.h) + 0.03;
  j.and({ d: (x, y, z) => Math.max(z - lip(x, y) + 0.05, y - YB - 1.2) }, 0.2); j.sub(maw, 0.2);
  S.surface('jaw', j, {
    tris: 900, crease: 0.8, ao: 0.4, whole: true, colour: 1.4, skin: one('jaw'),
    paint: (p, n, { cav }) => (G.at(...p) < -0.35 ? { m: 'mouth', s: 0.34 } : p[2] < 7.4 + 0.1 * p[1] + 1.2 ? { m: 'sky', s: 0.66 + 0.1 * n[2] - 0.3 * cav } : { m: 'teal', s: 0.5 - 0.6 * cav + 0.1 * n[2] }),
  });
  S.sweep('tongue', { pts: [[0, -6.6, 8.6], [0, -10.4, 9.0], [0, -14.6, 8.9]], seg: 6, sides: 8, up: [0, 0, 1], whole: true, ao: 0.2, width: (t) => 2.5 * Math.sqrt(1 - 0.9 * t ** 3), thick: 0.5, paint: ({ side }) => ({ m: 'mouth', s: 0.8 + 0.15 * Math.abs(side) }), skin: one('jaw') });
  // small needle teeth, rooted behind either lip
  const outline = (a) => { let r = 1; const d = [Math.sin(a), -Math.cos(a)]; for (; r < 14; r += 0.08) if (G.at(d[0] * r, -8 + d[1] * r, lip(0, -8 + d[1] * r)) > -0.55) break; return [d[0] * r, -8 + d[1] * r]; };
  for (const k of [1, -1]) for (let i = 0; i < 6; i++) for (const up of [true, false]) {
    const [x, y] = outline((up ? 7 + i * 13.5 : 13 + i * 13) * DEG); const L = (up ? [1.5, 1.05, 1.3, 0.95, 1.1, 0.8] : [1.0, 1.35, 0.95, 1.1, 0.8, 0.7])[i]; const e = up ? -1 : 1; const z = lip(x, y) - e * 0.35;
    S.sweep(`tooth ${k}${i}${up}`, { pts: [[x * k, y, z], [x * k, y, z + e * L * 0.6], [x * k * 0.98, y + 0.1, z + e * L * 1.15]], seg: 2, sides: 5, up: [0, -1, 0], caps: false, whole: true, ao: 0.1, width: (t) => 0.3 * (1 - t ** 1.4) + 0.02, paint: () => ({ m: 'bone', s: 1 }), skin: one(up ? 'head' : 'jaw') });
  }
}

function eyes({ S }) {
  for (const s of SIDES) {
    const e = field([-2.2, -1.2, -3], [2.2, 1.2, 3], 0.11); e.add(ell([1.75, 0.66, 2.25], [0, 0, 0])); e.and({ d: (x, y, z) => (z - BROW(x * o(s))) * 0.85 }, 0.15);
    S.surface(`eye ${s}`, e, {
      tris: 420, place: placeAt(J.eye[s], eyeFrame(s)), ao: 0, whole: true, colour: 2.4, error: 0.01, skin: one(`eye${s}`),
      paint: (p) => { const x = p[0] * o(s); const r = Math.hypot(p[0] / 1.75, p[2] / 2.25); if (p[2] > BROW(x) - 0.34) return { m: 'ink', s: 0.15 }; if (r > 0.92) return { m: 'gold', s: 0.2 }; if (Math.hypot((x + 0.1) / 0.42, (p[2] + 0.45) / 1.35) < 1) return { m: 'ink', s: 0.1 }; if (Math.hypot((x + 0.95) / 0.32, (p[2] + 0.35) / 0.42) < 1) return { m: 'bone', s: 1, glow: 0.4 }; return { m: 'gold', s: 0.62 + 0.34 * ss(1.4, -1.6, p[2]), glow: 0.3 }; },
    });
  }
}

/** A flat mark on the skin: `pts` its outline, star-shaped round (0, 0), in the plane of `u` and `v` through `c`. */
function mark(K, name, c, u, v, pts, { m = 'gold', s = 0.72, by = 0.1, glow = 0.18, skin = bodyW }) {
  const at = (a, b) => { const p = snap(F, add(c, add(mul(u, a), mul(v, b)))); const n = F.grad(...p, 0.7); return { p: add(p, mul(n, by)), n, m, s, glow, ao: 0.1, skin: skin(p) }; };
  const ring = pts.flatMap((p, i) => { const q = pts[(i + 1) % pts.length]; return [p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]]; }); const n = ring.length;
  const V = [{ ...at(0, 0), s: s + 0.1 }, ...ring.map(([a, b]) => at(a * 0.55, b * 0.55)), ...ring.map(([a, b]) => at(a, b))]; const T = [];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; T.push(0, 1 + i, 1 + j, 1 + i, 1 + n + i, 1 + n + j, 1 + i, 1 + n + j, 1 + j); }
  const g = dot(cross(sub(V[1].p, V[0].p), sub(V[2].p, V[0].p)), V[0].n); if (g < 0) for (let t = 0; t < T.length; t += 3) [T[t + 1], T[t + 2]] = [T[t + 2], T[t + 1]];
  K.push(name, V, T, { ao: 0.1, whole: true });
}
function flashes({ K }) {
  for (const s of SIDES) {
    const k = o(s); const u = [0, 1, 0]; const v = [0, 0, 1];
    mark(K, `cheek flash ${s}`, [7.6 * k, -4.0, 12.2], u, v, [[-1.9, -3.4], [-0.1, -1.3], [0.9, -1.5], [1.0, 0.4], [2.6, 3.0], [0.5, 1.4], [-0.9, 1.5], [-0.8, -0.4]], { by: 0.24 });
    mark(K, `flank flash ${s}`, [6.4 * k, 6.6, 13.0], u, v, [[-3.0, -1.0], [-0.8, -0.8], [0.6, -1.4], [3.2, -0.2], [1.6, 0.4], [2.2, 1.4], [0, 0.9], [-1.0, 1.7], [-1.0, 0.4]], { by: 0.24 });
  }
}

/**
 * A ribbed fin: rays from root(u) to tip(u), the web between them cut back by `cut`, thick along the rays. `bow(u, v)` bends it, `paint`
 * gets { u, v, rib 0..1, back }.
 */
function ribbed(K, name, { root, tip, rays, cut = 0.24, bow = () => [0, 0, 0], out, thick = 0.9, paint, skin, tris = 900, nv = 16 }) {
  const rib = (u) => Math.abs(Math.cos(Math.PI * u * rays)); const reach = (u) => 1 - cut * Math.sin(Math.PI * ((u * rays) % 1)) ** 0.75;
  K.sheet(name, {
    nu: rays * 10, nv, out, tris, error: 0.006, colour: 1.0, ao: 0.4, rim: 0, whole: true,
    at: (u, v) => { const w = v * reach(u); return add(lerp3(root(u), tip(u), w), bow(u, w)); },
    thick: (u, v) => thick * (0.2 + 0.8 * rib(u) ** 5) * (1 - 0.86 * v) + 0.14,
    paint: ({ u, v, n, back }) => paint({ u, v: v * reach(u), rib: rib(u) ** 3, n, back }), skin: (p, q) => skin(p, q),
  });
}

function pectoral({ K }, s) {
  const k = o(s); const X = (p) => [p[0] * k, p[1], p[2]];
  const tips = [[15.8, 13.6, 34.6], [20.4, 12.6, 29.6], [22.6, 10.6, 24.0], [21.6, 7.8, 18.2], [17.6, 5.0, 13.2]]; const roots = [[6.4, 2.0, 18.4], [7.0, 0.8, 17.0], [7.3, -0.6, 15.2], [7.1, -2.0, 13.4], [6.6, -3.0, 11.6]];
  ribbed(K, `pectoral ${s}`, {
    rays: 4, root: (u) => X(spline(roots, u)), tip: (u) => X(spline(tips, u)), out: X([0.4, -1, 0]), cut: 0.3, tris: 1500, thick: 1.5,
    bow: (u, v) => X([1.4 * Math.sin(Math.PI * v), -2.4 * Math.sin(Math.PI * v * 0.9), 1.6 * Math.sin(Math.PI * v) * (0.6 - u)]),
    skin: (p) => { const t = Math.abs(p[0]); const a = ss(6.4, 9.2, t); const b = ss(11.5, 18, t); return [['body', 1 - a], [`fin${s}`, a * (1 - b)], [`tip${s}`, a * b]]; },
    paint: ({ u, v, rib, back }) => {
      if (back) return { m: 'mint', s: 0.3 + 0.52 * ss(0.15, 0.7, v) + 0.16 * rib };
      const e = u * 4; const r = Math.round(e);
      if (r === 0) return v > 0.52 ? { m: 'teal', s: 0.72 + 0.26 * ss(0.55, 0.95, v) } : { m: 'blue', s: 0.6 + 0.3 * rib * ss(0, 0.4, v) };
      if (r <= 2 && v > 0.52 + 0.05 * r) return { m: 'gold', s: (r === 1 ? 0.96 : 0.74) + 0.1 * rib, glow: 0.12 };
      if (r === 3 && v > 0.62) return { m: 'teal', s: 0.62 + 0.2 * rib };
      return { m: 'blue', s: 0.24 + 0.34 * rib + 0.12 * v };
    },
  });
}

/** The fins it stands on: thick at the root, two webbed rays, the tips flat on the ground. */
function pelvic({ S }, s) {
  const k = o(s); const X = (p) => [p[0] * k, p[1], p[2]]; const sk = (p) => { const a = ss(8.4, 5.6, p[2]); return [['body', 1 - a], [`leg${s}`, a]]; };
  // two blades off one root: a broad one, cyan along its leading edge, and a narrow one trailing
  [[[[3.4, -3.0, 9.6], [6.6, -4.4, 5.6], [10.2, -4.4, 2.0], [13.6, -2.2, 0.5]], 2.9, true], [[[3.6, -1.6, 9.0], [6.0, -0.8, 5.2], [8.6, 1.6, 2.2], [10.6, 4.8, 0.45]], 1.9, false]].forEach(([pts, W, lead], i) => S.sweep(`pelvic ${s}${i}`, {
    pts: pts.map(X), seg: 14, sides: 12, round: 0.55, up: X([0.62, -0.25, 0.72]), caps: false, ao: 0.4, whole: true, width: (t) => W * spline1([0.8, 1, 0.86, 0.04], t), thick: (t) => mix(1.15, 0.28, t),
    paint: ({ t, side, top }) => { const f = side * -k; return lead && f > 0.05 ? { m: 'teal', s: 0.78 + 0.18 * f - 0.1 * (top < 0 ? 1 : 0) } : { m: 'blue', s: 0.5 + 0.18 * t + 0.12 * Math.abs(side) - 0.12 * (top < 0 ? 1 : 0) }; }, skin: sk,
  }));
}

function crest({ K }) {
  // the sail, swept back off the brow, and a second prong behind it
  const w = (p) => { const a = ss(23.4, 27, p[2]); return [['body', 1 - a], ['sail', a]]; };
  const lean = (u, v) => [0.5 * Math.sin(Math.PI * v), 1.6 * Math.sin(Math.PI * v), 1.2 * Math.sin(Math.PI * v)];
  ribbed(K, 'sail', { rays: 3, cut: 0.26, thick: 2.2, out: [1, 0, 0], tris: 760, bow: lean, skin: w, root: (u) => [0, mix(-12.0, 4.8, u), spline1([17.6, 22.6, 23.8], u)], tip: (u) => spline([[0.8, 8.4, 40.0], [0.9, 11.0, 35.4], [0.9, 12.0, 31.2], [0.8, 11.4, 27.4]], u), paint: ({ u, v, rib }) => ({ m: 'blue', s: (u < 0.12 ? 0.86 : 0.36 + 0.26 * rib) + 0.12 * v - 0.14 * ss(0.3, 0, v) }) });
  // ragged fins under the root of the tail
  for (const [i, [y, z, L]] of [[5.0, 7.4, 4.6], [8.6, 9.0, 4.2], [12.0, 10.6, 3.6]].entries()) ribbed(K, `vent ${i}`, { rays: 2, cut: 0.35, thick: 0.9, out: [1, 0, 0], tris: 120, nv: 6, skin: bodyW, root: (u) => [0.3 + i * 0.25, y + mix(-1.2, 2.2, u), z + 1.6], tip: (u) => [0.4 + i * 0.3, y + mix(1.4, 4.8, u), z - L * mix(1, 0.45, u)], paint: ({ rib, v }) => ({ m: 'blue', s: 0.2 + 0.16 * rib + 0.1 * v }) });
}

function tail({ K }) {
  const E = TAIL[3]; const d = unit([0.62, 0.76, 0.1]); const side = cross(d, [0, 0, 1]);
  const at = (a, b, c = 0) => add(E, add(add(mul(d, a), [0, 0, b]), mul(side, c)));
  const sk = (p) => { const a = ss(-0.6, 2.4, dot(sub(p, E), d)); return [['tail3', 1 - a], ['fork', a]]; };
  const P = [['up', [0.2, 1.5], [-0.8, -0.6], [[15.6, 17.0], [15.4, 12.0], [13.0, 6.6]], 1.5], ['mid', [0.2, 0.4], [-0.6, -1.0], [[15.6, 3.2], [13.4, 0.6], [10.8, -2.4]], 1.0], ['low', [0.0, -0.4], [-0.9, -1.4], [[7.0, -4.2], [10.4, -7.4], [12.4, -9.8]], 1.1]];
  P.forEach(([name, a, b, tips, th], i) => ribbed(K, `tail ${name}`, {
    rays: 2, cut: 0.24, thick: th * 1.3, out: mul(side, 1), tris: 460, nv: 14, skin: sk, root: (u) => at(mix(a[0], b[0], u), mix(a[1], b[1], u), 0), tip: (u) => { const q = spline(tips, u); return at(q[0], q[1], (i - 1) * 0.6); },
    bow: (u, v) => mul([0, 0, 1], (i === 0 ? -2.0 : i === 2 ? 1.2 : -0.4) * Math.sin(Math.PI * v)),
    paint: ({ u, v, rib }) => { const lead = i === 2 ? u > 0.75 : u < 0.25; if (lead && v > 0.42 && i === 0) return { m: 'mint', s: 0.98 }; if (v > 0.5 + 0.12 * (i === 0 ? 1 - u : 0)) return { m: 'mint', s: 0.42 + 0.4 * v + 0.12 * rib }; return { m: 'blue', s: 0.3 + 0.34 * rib + 0.3 * v }; },
  }));
}

/** Gold spikes in clusters where the fins leave the body. */
function spikes({ S }) {
  const spike = (name, at, dir, L, r, skin) => { const p = snap(F, at); const d = unit(dir); S.sweep(name, { pts: [add(p, mul(d, -0.8)), add(p, mul(d, L * 0.5)), add(add(p, mul(d, L)), [0, L * 0.16, -L * 0.05])], seg: 5, sides: 6, up: across([0, 0, 1], d), caps: false, width: (t) => r * (1 - t ** 1.3) + 0.03, ao: 0.3, paint: ({ t, a }) => ({ m: 'gold', s: 0.5 + 0.26 * t + 0.16 * Math.sin(a + 0.6) }), skin }); };
  for (const s of SIDES) {
    const k = o(s); const w = () => [['body', 1]];
    [[3.0, 3.0, 24, [0.5, 0.7, 0.75], 4.0, 1.0], [4.2, 5.0, 22, [0.8, 0.75, 0.5], 3.4, 0.9], [2.4, 6.2, 23.4, [0.35, 0.9, 0.5], 3.0, 0.8]].forEach(([x, y, z, d, L, r], i) => spike(`crest spike ${s}${i}`, [x * k, y, z], [d[0] * k, d[1], d[2]], L, r, w));
    [[6.6, 4.0, 16.4, [0.9, 0.7, 0.25], 3.2, 0.95], [6.6, 4.6, 13.8, [0.95, 0.7, -0.15], 3.0, 0.85], [6.0, 5.8, 15.2, [0.7, 1, 0.05], 2.6, 0.75]].forEach(([x, y, z, d, L, r], i) => spike(`fin spike ${s}${i}`, [x * k, y, z], [d[0] * k, d[1], d[2]], L, r, w));
  }
}

function lure({ S, K }) {
  const w = (t) => { const a = ss(0, 0.1, t); const b = ss(0.3, 0.55, t); return [['head', 1 - a], ['lure1', a * (1 - b)], ['lure2', a * b]]; };
  const band = (t) => t > 0.16 && t < 0.4 && Math.floor(t * 34) % 2 === 0;
  S.sweep('stalk', { pts: STALK, seg: 34, sides: 9, up: [0, -1, 0.2], width: (t) => mix(1.5, 0.82, ss(0, 0.3, t)) * (band(t) ? 1.12 : 1), ao: 0.35, whole: true, paint: ({ top, t, side }) => (band(t) ? { m: 'gold', s: 0.56 + 0.16 * top } : { m: 'blue', s: 0.42 + 0.24 * top + 0.08 * side }), skin: (p, { t }) => w(t) });
  const c = LAMP; const f = field(sub(c, [4.8, 4.8, 4.8]), add(c, [4.8, 4.8, 5.4]), 0.24); f.add(ell([3.8, 3.8, 3.8], c)); f.add(cone(add(c, [0.1, 0.2, 3.0]), add(c, [0.3, 0.5, 4.3]), 1.5, 1.0), 0.4);
  const key = unit([-0.2, -0.8, 0.45]);
  S.surface('lamp', f, { tris: 700, ao: 0, whole: true, error: 0.01, colour: 1.8, skin: one('lure3'), paint: (p, n) => { if (p[2] > c[2] + 3.8) return { m: 'blue', s: 0.5 }; const g = dot(n, key) + 0.04 * Math.sin(p[0] * 3 + p[2] * 2); return { m: 'lamp', s: g > 0.84 ? 1 : 0.46 + 0.3 * clamp(g + 0.2), glow: g > 0.84 ? 0.4 : 0.22 }; } });
  // sparks: little torn bolts flying off the lamp
  const view = unit([0.3, -1, 0.1]); const U = across([0, 0, 1], view); const V = cross(U, view);
  const Z = [[-0.5, 0], [0.55, 0.15], [0.2, 0.42], [0.62, 0.45], [0, 1], [0.02, 0.6], [-0.36, 0.55]];
  [[88, 5.4, 3.2], [36, 5.6, 2.6], [-12, 5.4, 2.5], [-62, 5.3, 2.6], [-108, 5.2, 2.4], [-158, 5.4, 2.4], [150, 5.4, 2.8]].forEach(([a, r, L], i) => {
    const d = add(mul(V, Math.cos(a * DEG)), mul(U, Math.sin(a * DEG))); const e = cross(d, view); const v = []; const T = []; const q0 = add(c, mul(d, r));
    for (const sd of [1, -1]) { const b = v.length; v.push({ p: add(add(q0, mul(d, L * 0.42)), mul(view, 0.24 * sd)), n: mul(view, sd), m: 'gold', s: 0.86, glow: 0.45, skin: [[i % 2 ? 'sparkA' : 'sparkB', 1]] }); for (const [x, y] of Z) v.push({ p: add(q0, add(mul(e, x * L * 0.62), mul(d, y * L))), n: mul(view, sd), m: 'gold', s: 0.62, glow: 0.35, skin: [[i % 2 ? 'sparkA' : 'sparkB', 1]] }); for (let j = 0; j < Z.length; j++) { const t = [b, b + 1 + j, b + 1 + ((j + 1) % Z.length)]; const g = dot(cross(sub(v[t[1]].p, v[t[0]].p), sub(v[t[2]].p, v[t[0]].p)), v[t[0]].n); T.push(...(g < 0 ? [t[0], t[2], t[1]] : t)); } }
    K.push(`spark ${i}`, v, T, { ao: 0, occludes: false });
  });
}
