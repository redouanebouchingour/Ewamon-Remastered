// Glimfin (first stage of Voltide and Abysspark): a round anglerfish pup. Sculpted (src/sculpt.mjs), not a scad.
//
// From the sprite: a ball of a body, a cyan mask of a face under a navy cap that dips between the eyes, a darker teal belly; huge
// eyes, dark and shining with a pale crescent on the outer side; a wide open laugh with an orange tongue; a yellow plus on the brow and
// yellow splashes on the cheeks; chubby pectoral fins, a cyan lobe over a yellow one over navy; two fat navy lobes on the back; a navy
// tail with a three-lobed fan; flipper feet; a navy stalk arching out of the crown to a big yellow lamp with gold sparks round it. Its
// back wears a pale blue heart and two yellow spots, and its fins are yellow behind.
// The stance is the game's: facing -Y on both feet, the lamp held out to its right so that it never hides the face.
import { DEG, across, add, clamp, cone, cross, dot, ell, field, mix, mul, placeAt, rbox, sculpture, spline, ss, sub, unit } from '../src/sculpt.mjs';
import { kit, onto } from './lib/kit.mjs';

const RAMPS = {
  navy: [[0, '#04102c'], [0.28, '#0c2c5c'], [0.52, '#15498a'], [0.76, '#2470b4'], [1, '#58a8dc']],
  cyan: [[0, '#07405a'], [0.25, '#0f7690'], [0.45, '#1a9cb2'], [0.7, '#3ccede'], [0.88, '#6ae6ee'], [1, '#c4fbfa']],
  heart: [[0, '#1c5c98'], [0.4, '#2f98c8'], [0.75, '#48d2ee'], [1, '#a8f4fc']],
  gold: [[0, '#8a4c10'], [0.35, '#dc9420'], [0.65, '#ffc640'], [0.88, '#ffe07c'], [1, '#fffbe0']],
  lamp: [[0, '#b06c14'], [0.35, '#f0ac28'], [0.65, '#ffd650'], [0.88, '#ffee94'], [1, '#ffffff']],
  ink: [[0, '#010616'], [0.5, '#06163a'], [1, '#1c4478']],
  eye: [[0, '#01061a'], [0.4, '#0a2450'], [0.75, '#1c5a9c'], [1, '#48a8dc']],
  white: [[0, '#58b4cc'], [0.5, '#b4eef0'], [1, '#ffffff']],
  mouth: [[0, '#2a0408'], [0.4, '#5c0e10'], [0.7, '#d8743c'], [1, '#ffb070']],
};

const SIDES = ['L', 'R'];
const o = (s) => (s === 'L' ? 1 : -1);
const LR = (p) => ({ L: p, R: [-p[0], p[1], p[2]] });
export const TAIL = [[0.6, 8.6, 15.6], [2.8, 14.0, 14.8], [6.0, 18.0, 15.4]];
export const STALK = [[0, -3.0, 28.0], [-0.3, -3.2, 32.4], [-2.6, -5.4, 37.0], [-6.8, -9.6, 38.6], [-10.6, -13.6, 36.8], [-12.4, -15.6, 33.4]];
export const LAMP = [-12.8, -16.2, 29.4];
export const J = {
  body: [0, 0, 4.4], jaw: [0, -9, 13.4], tongue: [0, -10, 8.6], leg: LR([6.2, -4.2, 5.4]), fin: LR([11.0, -2.0, 13.6]), tip: LR([16.0, 0.6, 14.6]),
  dorsal: [[0, 1.6, 27.4], [0, 9.0, 23.0]], tail: TAIL, lure: [STALK[0], spline(STALK, 0.45), spline(STALK, 0.98)], lamp: LAMP,
};

// the body is made first: the face and every mark lie on its skin
const F = field([-14.6, -15.4, 1.4], [14.6, 20.4, 30.6], 0.24);
F.add(ell([12.6, 11.6, 12.6], [0, -2, 16.4])); F.add(ell([12.5, 10.8, 8.6], [0, -2.4, 11.0]), 3.0); F.add(ell([9.8, 9.0, 9.8], [0.3, 5.0, 16.4]), 3.0);
F.add(cone([0.6, 7.6, 15.8], TAIL[1], 7.0, 3.5), 2.6); F.add(cone(TAIL[1], TAIL[2], 3.4, 2.2), 1.4);
/** The front of the ball at (x, z), pushed out by `k`. */
const front = (x, z, k = 0) => onto(F, [x, -15.2, z], [0, 1, 0], k);

const EYE = [5.7, 19.3]; const ER = [3.15, 4.3];
export const EYES = Object.fromEntries(SIDES.map((s) => { const p = front(o(s) * EYE[0], EYE[1], -0.12); const g = F.grad(...p, 1.6); const y = mul(unit([g[0] * 0.9, g[1], g[2] * 0.5]), -1); const z = across([0, 0, 1], y); return [s, { at: p, axes: [cross(y, z), y, z], yaw: Math.atan2(-y[0], y[1]) / DEG, pitch: Math.asin(z[1]) / DEG }]; }));
J.eye = { L: EYES.L.at, R: EYES.R.at };

// the laugh: a D lying on its back, its corners pulled up into the cheeks
const MW = 4.5; const lipTop = (x) => 14.5 + 1.2 * (x / MW) ** 2; const lipLow = (x) => 15.6 - 6.0 * Math.sqrt(Math.max(0, 1 - (x / MW) ** 2));
const ball = field(F.lo, F.hi, F.h); ball.v.set(F.v);   // the ball before the mouth is cut
F.sub({ lo: [-MW - 0.5, -16, 8.6], hi: [MW + 0.5, -8.4, 16.6], d: (x, y, z) => Math.max((z - lipTop(x)) * 0.94, (15.6 - (z > 15.6 ? 15.6 : z)) / 6.0 > 0 ? (Math.hypot(x / MW, Math.min(0, z - 15.6) / 6.0) - 1) * 4.4 : Math.abs(x) - MW, y + 9.4) }, 0.35);

// ---- weights --------------------------------------------------------------------------------------------------------------

/** The lower lip hangs on the jaw, each point by the gap above it, so lifting the jaw by GAP closes the mouth from corner to corner. */
export const GAP = lipTop(0) - lipLow(0);
const jawW = (p) => {
  const x = Math.abs(p[0]); if (p[1] > -6 || x > 6.6) return 0; const e = Math.min(x, MW - 0.02); const top = lipTop(e); const low = lipLow(e);
  const w = ((top - low) / GAP) * ss(6.6, 3.6, x); return w * (p[2] >= low ? clamp((top - p[2]) / Math.max(0.3, top - low)) : ss(3.4, low - 0.6, p[2]) ** 1.3) * ss(-6, -9, p[1]);
};
const tailW = (y) => { const a = ss(8.0, 12.4, y); const b = ss(12.6, 16.8, y); return [['body', 1 - a], ['tail1', a * (1 - b)], ['tail2', a * b]]; };
const bodyW = (p) => { const j = jawW(p); return j > 0 ? [['jaw', j], ['body', 1 - j]] : tailW(p[1]); };
const one = (j) => () => [[j, 1]];

export function build() {
  const S = sculpture(RAMPS); const K = kit(S, RAMPS);
  body(S); face(S); marks(K); for (const s of SIDES) { fin(S, s); foot(S, s); }
  back(S); lure(S, K);
  return S.finish({ aoGain: 0.55, lift: 0.12, cull: 0.003 });
}

/** Degrees round the ball from the nose. */
const round = (p) => Math.atan2(Math.abs(p[0]), -(p[1] + 1)) / DEG;
const along = (list, x) => { for (let i = 1; i < list.length; i++) if (x <= list[i][0]) return mix(list[i - 1][1], list[i][1], ss(list[i - 1][0], list[i][0], x)); return list[list.length - 1][1]; };
/** The lower edge of the navy cap by degrees round, and the upper edge of the dark belly. */
const CAP = [[0, 24.0], [12, 24.5], [36, 26.8], [58, 24.6], [78, 18.6], [96, 12.6], [116, 8.4], [180, 6.6]];
const BELLY = [[0, 8.4], [40, 9.2], [70, 12.0], [90, 13.4], [180, 13]];

function body(S) {
  S.surface('body', F, {
    tris: 5200, crease: 1.2, ao: 0.42, error: 0.02, colour: 2.6, whole: true, skin: bodyW,
    paint: (p, n, { cav, ridge }) => {
      if (p[1] < -8 && Math.abs(p[0]) < MW + 0.4 && p[2] > 8.8 && p[2] < 16.6 && ball.at(...p) < -0.32) return { m: 'mouth', s: 0.12 + 0.2 * ss(-9.6, -12, p[1]) };
      const a = round(p); if (p[2] > along(CAP, a) + 0.7) return { m: 'navy', s: 0.44 };   // under the cap
      const b = along(BELLY, a) + 0.3 * Math.sin(p[0] * 0.9);
      const lit = 0.76 + 0.1 * ss(16, 23, p[2]) - 0.24 * ss(b + 0.7, b - 0.7, p[2]);
      return { m: 'cyan', s: lit - 0.6 * cav + 0.08 * (ridge - 0.3) - 0.05 * ss(-0.4, -1, n[2]) };
    },
  });
  // the cap and the heart are skins of their own, a hair above the ball: their edges stay clean lines
  const over = (name, by, keep, tris, paint) => { const c = field(F.lo, F.hi, F.h); for (let i = 0; i < c.v.length; i++) c.v[i] = F.v[i] - by; c.and({ d: keep }, 0.12); S.surface(name, c, { tris, crease: 1.2, ao: 0.42, error: 0.02, skin: bodyW, paint }); };
  over('cap', 0.2, (x, y, z) => (along(CAP, round([x, y, z])) - z) * 0.75, 2300, (p, n, { cav }) => ({ m: 'navy', s: 0.46 + 0.3 * n[2] - 0.5 * cav + 0.12 * ss(-0.2, -1, n[1]) }));
  over('heart', 0.36, (x, y, z) => { const hx = Math.abs(x - 0.2); const hz = z - 20.6; const e = (Math.hypot((hx - 3.7) / 4.9, (hz - 1.6) / 4.6) - 1) * 4.6; const v = Math.max(hz - 1.6, hx * 0.78 - (hz + 6.0) * 0.66, -hz - 6); return Math.max(Math.min(e, v), 1.5 - y, y - 12.4) * 0.9; }, 700, (p, n, { cav }) => ({ m: 'heart', s: 0.7 + 0.3 * n[2] - 0.4 * cav }));
  // the tongue, a plump cushion rising with the jaw
  const t = field([-4, -14, 7.4], [4, -8.6, 14], 0.2); t.add(ell([2.7, 2.6, 2.3], [0.2, -10.9, 10.4])); t.sub(cone([0.2, -14, 12.6], [0.2, -9, 13.0], 0.2, 0.2), 0.7);
  S.surface('tongue', t, { tris: 220, whole: true, ao: 0.15, skin: one('tongue'), paint: (p, n, { cav }) => ({ m: 'mouth', s: 0.84 + 0.14 * n[2] - 0.5 * cav }) });
}

function face(S) {
  const look = !!process.env.LOOK;
  for (const s of SIDES) {
    const E = EYES[s]; const pl = placeAt(E.at, E.axes); const k = o(s);
    const e = field([-3.6, -1.3, -4.7], [3.6, 1.3, 4.7], 0.13); e.add(ell([ER[0], 0.8, ER[1]], [0, 0, 0]));
    S.surface(`eye ${s}`, e, {
      tris: 1000, place: pl, ao: 0, occludes: false, colour: 3, error: 0.012, skin: one(`eye${s}`),
      paint: (p) => {
        const x = p[0] * k; const z = p[2]; const r = Math.hypot(x / ER[0], z / ER[1]);   // x: outwards
        if (r > 0.95 || (Math.hypot(x / 2.95, (z + 0.45) / 4.15) > 0.93 && z > 0.6)) return { m: 'ink', s: 0.2 };
        const ix = x + 0.72; const iz = z - 0.1; const i = Math.hypot(ix / 2.15, iz / 3.7);
        if (Math.hypot((p[0] + 0.55 + (k > 0 ? 0.5 : -0.3)) / 0.86, (iz - 1.6) / 1.05) < 1) return { m: 'white', s: 1, glow: 0.3 };
        if (Math.hypot((p[0] - 0.55 + (k > 0 ? 0.5 : -0.5)) / 0.42, (iz + 0.9) / 0.5) < 1) return { m: 'white', s: 1, glow: 0.2 };
        if (i < 1) return { m: 'eye', s: i > 0.9 ? 0 : 0.08 + 0.78 * ss(-0.5, -3.2, iz), glow: 0.1 * ss(-0.8, -3, iz) };
        return { m: 'white', s: 0.76 - 0.4 * ss(1.4, 3.4, z) + 0.2 * ss(0, -3, z) };
      },
    });
    if (look) continue;
    const line = (name, l, w) => S.sweep(name, { pts: l.map(([x, z]) => pl.p([x, -0.78 + 0.055 * x * x + 0.02 * z * z, z])), seg: 14, sides: 6, up: mul(E.axes[1], -1), width: (t) => w * (0.4 + 0.6 * Math.sin(Math.PI * t) ** 0.6), thick: w * 0.7, ao: 0, occludes: false, paint: () => ({ m: 'ink', s: 0.25 }), skin: one(name.replace(' ', '')) });
    line(`shut ${s}`, [[-2.8, 0.1], [-1.6, -1.1], [0, -1.6], [1.6, -1.1], [2.8, 0.1]], 0.44);
    line(`happy ${s}`, [[-2.8, -1.3], [-1.6, 0.7], [0, 1.5], [1.6, 0.7], [2.8, -1.3]], 0.5);
    line(`wince ${s}`, [[2.5 * k, 2.0], [0.4 * k, 0.9], [-2.0 * k, 0], [0.4 * k, -0.9], [2.5 * k, -2.0]], 0.46);
  }
}

/** A flat mark on the skin: an outline r(angle) round (x, z), seen from the front (side -1) or the back (1). */
function mark(K, name, [x, z], r, { side = -1, m = 'gold', s = 0.8, n = 28, by = 0.08 }) {
  const at = (px, pz) => { const p = onto(F, [px, side < 0 ? -15.2 : 20, pz], [0, -side, 0]); const g = F.grad(...p, 0.8); return { p: add(p, mul(g, by)), n: g, m, s, glow: 0.14, ao: 0.1, skin: bodyW(p) }; };
  const v = [{ ...at(x, z), s: s + 0.08 }]; const T = [];
  for (const q of [0.55, 1]) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; v.push(at(x + Math.cos(a) * r(a) * q, z + Math.sin(a) * r(a) * q)); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; T.push(0, 1 + i, 1 + j, 1 + i, 1 + n + i, 1 + n + j, 1 + i, 1 + n + j, 1 + j); }
  if (side > 0) for (let t = 0; t < T.length; t += 3) [T[t + 1], T[t + 2]] = [T[t + 2], T[t + 1]];
  K.push(name, v, T, { ao: 0.1, whole: true });
}
const plus = (R, w = 0.42) => (a) => { const c = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); const q = Math.min(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); return Math.min(R / c, (R * w) / Math.max(q, 1e-3)); };
function marks(K) {
  mark(K, 'brow plus', [-1.8, 26.0], plus(1.25), { s: 0.66, n: 40, by: 0.28 });
  for (const s of SIDES) { const k = o(s); mark(K, `cheek ${s}`, [8.7 * k, 14.0], (a) => { const b = k > 0 ? a : Math.PI - a; return 1.7 + 0.5 * Math.cos(2 * b - 1.0) + 0.26 * Math.sin(3 * b + 0.8) + 0.22 * Math.cos(7 * b); }, { s: 0.84, n: 34 }); }
  mark(K, 'back plus', [-4.6, 13.4], plus(1.3), { side: 1, s: 0.7, n: 40, by: 0.28 }); mark(K, 'back spot', [-3.0, 10.0], () => 0.85, { side: 1, s: 0.6, n: 16, by: 0.28 });
}

/** A prim flattened across its own z, for fat leaf-shaped lobes. */
const flat = (q, k) => ({ lo: [q.lo[0], q.lo[1], q.lo[2] / k], hi: [q.hi[0], q.hi[1], q.hi[2] / k], d: (x, y, z) => q.d(x, y, z * k) / (1 + (k - 1) * Math.min(1, Math.abs(z) * 0.8)) });
/** A fan of plump lobes in its own frame (y along it, x across, z out of its face): [degrees, length, width]. */
function lobes(list, { k = 2.2, h = 0.2, blend = 0.5, root = 1.6, from = 0 }) {
  const X = Math.max(...list.map(([a, L]) => Math.abs(Math.sin(a * DEG)) * L)) + 3.4; const Y = Math.max(...list.map(([, L]) => L)) + 2.4;
  const f = field([-X, -3, -3.2], [X, Y, 3.2], h);
  f.add(ell([root * 1.15, root * 1.3, root * 0.72], [0, 0, 0]));
  for (const [a, L, w] of list) { const d = [Math.sin(a * DEG), Math.cos(a * DEG), 0]; const g = [flat(cone(mul(d, from), mul(d, L * 0.5), w * 0.62, w), k), flat(cone(mul(d, L * 0.5), mul(d, L * 0.68), w, w * 0.97), k), flat(cone(mul(d, L * 0.68), mul(d, L - w * 0.58), w * 0.97, w * 0.58), k)]; f.add({ lo: [0, 1, 2].map((i) => Math.min(...g.map((q) => q.lo[i]))), hi: [0, 1, 2].map((i) => Math.max(...g.map((q) => q.hi[i]))), d: (x, y, z) => Math.min(...g.map((q) => q.d(x, y, z))) }, blend); }
  return f;
}
/** Which lobe a point of the fan belongs to, and how far out it lies. */
const lobeAt = (list, p) => { const a = Math.atan2(p[0], p[1]) / DEG; let b = 0; for (let i = 1; i < list.length; i++) if (Math.abs(list[i][0] - a) < Math.abs(list[b][0] - a)) b = i; return [b, Math.hypot(p[0], p[1]) / list[b][1]]; };

function fin(S, s) {
  const k = o(s); const L = [[38, 12.6, 2.3], [9, 12.8, 2.4], [-19, 11.0, 2.2], [-47, 8.0, 1.9]];
  const y = unit([k * 1, 0.42, 0.2]); const z = across([k * 0.25, -1, 0.15], y); let x = cross(y, z); if (x[2] < 0) x = mul(x, -1);
  const pl = placeAt(J.fin[s], [x, y, z]);
  S.surface(`fin ${s}`, lobes(L, { root: 2.3, h: 0.22 }), {
    tris: 1500, place: pl, crease: 0.7, ao: 0.4, colour: 2.6, error: 0.02, whole: true,
    skin: (p) => { const t = dot(sub(p, J.fin[s]), y); const a = ss(-1.4, 1.2, t); const b = ss(4, 9, t); return [['body', 1 - a], [`fin${s}`, a * (1 - b)], [`tip${s}`, a * b]]; },
    paint: (p, n, { cav }) => {
      const [i, r] = lobeAt(L, p); const rear = n[2] < -0.1; const c = -0.5 * cav + 0.1 * n[0];
      if (i === 0) return r > 0.32 || rear ? { m: 'cyan', s: 0.74 + 0.2 * ss(0.5, 0.95, r) + c } : { m: 'cyan', s: 0.66 + c };
      if (rear ? r > 0.24 : i === 1 && r > 0.42 + 0.05 * Math.sin(p[0] * 5)) return { m: 'gold', s: 0.68 + 0.22 * ss(0.4, 0.9, r) - 0.1 * i * (rear ? 1 : 0) + c };
      if (i === 1 || r < 0.24) return { m: 'cyan', s: 0.6 + c };
      return { m: 'navy', s: 0.5 + 0.16 * r + c };
    },
  });
}

function foot(S, s) {
  const k = o(s); const t = k * 33 * DEG; const pl = placeAt([6.6 * k, -5.0, 0], [[Math.cos(t), Math.sin(t), 0], [-Math.sin(t), Math.cos(t), 0], [0, 0, 1]]);
  const f = field([-4.4, -7.4, -0.4], [4.4, 4.4, 7], 0.2);
  f.add(cone([-k * 0.6, 1.4, 5.6], [0, 0.4, 2.0], 3.1, 2.1)); f.add(ell([2.7, 3.6, 1.6], [0, -1.8, 1.4]), 1.4);
  for (const [x, y] of [[-1.75, -4.3], [0.1, -5.3], [1.9, -4.5]]) f.add(cone([x * 0.7, -1.6, 1.2], [x * 1.12, y, 0.95], 1.0, 1.0), 0.5);
  f.sub(rbox([8, 9, 3], [0, 0, -3], 0.05), 0.2);
  S.surface(`foot ${s}`, f, { tris: 520, place: pl, crease: 0.8, ao: 0.4, whole: true, skin: one(`leg${s}`), paint: (p, n, { cav }) => (p[1] > 0.6 && p[2] < 3.6 && n[1] > 0.2 ? { m: 'gold', s: 0.72 } : { m: 'cyan', s: 0.6 + 0.2 * n[2] - 0.8 * cav + 0.12 * ss(-2, -5, p[1]) }) });
}

/** The two lobes on its back and the fan of its tail. */
function back(S) {
  const lobe = (name, at, dir, list, skin, opt) => {
    const y = unit(dir); const x = across(opt.across, y); const z = cross(x, y);
    S.surface(name, lobes(list, opt), { tris: opt.tris, place: placeAt(at, [x, y, z]), crease: 0.8, ao: 0.4, whole: true, error: 0.02, skin, paint: (p, n, { cav }) => { const [i, r] = lobeAt(list, p); return opt.paint?.(p, i, r, cav) ?? { m: 'navy', s: 0.46 + 0.2 * ss(0.2, 0.9, r) + 0.1 * Math.abs(n[2]) - 0.4 * cav }; } });
  };
  lobe('dorsal a', J.dorsal[0], [0.12, 0.66, 0.78], [[0, 12.6, 3.3]], (p) => { const t = ss(27.4, 30.4, p[2]); return [['body', 1 - t], ['dorsal1', t]]; }, { across: [0, -1, 0.6], tris: 420, root: 2.3, k: 1.9, from: 1 });
  lobe('dorsal b', J.dorsal[1], [0.12, 0.86, 0.5], [[0, 9.6, 2.7]], (p) => { const t = ss(22.6, 25.4, p[2]); return [['body', 1 - t], ['dorsal2', t]]; }, { across: [0, -0.5, 0.9], tris: 320, root: 2.0, k: 1.8, from: 1 });
  const L = [[54, 13.4, 2.6], [5, 13.2, 2.7], [-46, 10.0, 2.3]]; const y = unit([0.74, 0.66, 0.1]);
  lobe('fan', TAIL[2], y, L, (p) => { const t = dot(sub(p, TAIL[2]), y); const a = ss(-1, 2.2, t); return [['tail2', 1 - a], ['fan', a]]; }, { across: [0, 0, 1], tris: 1000, root: 2.3, blend: 0.6, k: 2, paint: (p, i, r, cav) => (i === 0 && r > 0.46 ? { m: 'heart', s: 0.34 + 0.3 * ss(0.46, 0.95, r) - 0.6 * cav } : null) });
}

function lure(S, K) {
  const w = (t) => { const a = ss(0, 0.12, t); const b = ss(0.32, 0.58, t); return [['body', 1 - a], ['lure1', a * (1 - b)], ['lure2', a * b]]; };
  S.sweep('stalk', { pts: STALK, seg: 24, sides: 9, up: [0, -1, 0.2], width: (t) => mix(1.7, 1.02, ss(0, 0.25, t)), ao: 0.35, whole: true, paint: ({ top, t, side }) => ({ m: 'navy', s: 0.46 + 0.22 * top + 0.08 * side + 0.08 * Math.sin(t * 26) }), skin: (p, { t }) => w(t) });
  const c = LAMP; const sk = one('lure3');
  const f = field(sub(c, [5.2, 5.2, 5.2]), add(c, [5.2, 5.2, 5.6]), 0.26); f.add(ell([4.35, 4.35, 4.35], c)); f.add(cone(add(c, [0.2, 0.3, 3.4]), add(c, [0.4, 0.5, 4.8]), 1.7, 1.2), 0.5);
  const key = unit([-0.3, -0.72, 0.62]);
  S.surface('lamp', f, { tris: 720, ao: 0, whole: true, error: 0.01, colour: 1.6, skin: sk, paint: (p, n) => { if (p[2] > c[2] + 4.25) return { m: 'navy', s: 0.6 }; const g = dot(n, key); const band = Math.sin(p[0] * 1.1) * 0.05; return { m: 'lamp', s: g > 0.86 ? 1 : 0.42 + 0.36 * clamp(g + band + 0.2) - 0.1 * ss(-0.5, -1, n[2]), glow: 0.16 }; } });
  // sparks twinkling round it, and a few by the tail
  [[[-19.4, -14.6, 33.4], 1.5, 'sparkA'], [[-18.8, -19.0, 25.2], 1.05, 'sparkB'], [[-8.2, -21.0, 24.0], 0.85, 'sparkA'], [[17.2, 19.4, 24.6], 1.3, 'sparkC'], [[19.8, 16.6, 9.6], 1.0, 'sparkC']].forEach(([at, r, j], i) => K.star(`spark ${i}`, { at, out: [-0.35, -1, 0.15], up: [0, 0, 1], r, inner: 0.42, points: 4, h: r * 0.4, m: 'gold', s: 0.62, lo: 0.25, glow: 0.35, skin: one(j) }));
}
J.spark = { A: LAMP, B: LAMP, C: [18.2, 18, 17] };
