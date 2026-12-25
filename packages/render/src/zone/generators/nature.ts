/**
 * §10.5.4 natural generators shared by every biome set: trees (tapered lathed trunks with 5 root lobes and root
 * arms, lathed branches, alpha-card canopies with volume normals), fractured rocks (lathed 10-point profile, planar
 * cuts, fBm, unwelded), tall-grass tufts, ground tufts, bushes, flower heads, stumps and logs.
 */
import { Matrix4, Quaternion, Vector3 } from 'three/webgpu';
import type { SurfaceId } from '../../materials/surfaces.js';
import { Parts, card, lathe, propGeo, trs } from '../geo.js';
import { createPrng, valueNoise, type Prng } from '../prng.js';
import type { GeoLod, PropGeo } from '../types.js';

const TAU = Math.PI * 2;

export interface TreeShape {
  /** Height multiplier on the spec's 6 m·s reference. */
  readonly height: number;
  /** Trunk radius multiplier. */
  readonly girth: number;
  readonly lean: number;
  readonly branches: readonly [number, number];
  readonly branchHeight: readonly [number, number];
  readonly branchPitch: readonly [number, number];
  readonly branchLength: readonly [number, number];
  readonly clumpRadius: readonly [number, number];
  /** Extra clumps around the crown besides one per branch. */
  readonly crownClumps: number;
  /** Clumps round the trunk under the crown, from `midFrom` of the height up. */
  readonly midClumps: number;
  readonly midFrom: number;
  /** Cards per tier (lod0, lod1, lod2). */
  readonly cards: readonly [number, number, number];
  readonly cardSize: readonly [number, number];
  /** Willow-style hanging cards. */
  readonly droop: boolean;
  /** Conifer: stacked whorls of cards around the trunk instead of clumps. */
  readonly conifer: boolean;
  /** Snow lies on the boughs (a conifer of the heights; binds the `snow` surface). */
  readonly snow?: boolean;
  /** Root arms at the base. */
  readonly roots: number;
}

export const TREE_SHAPES = {
  oak: { height: 0.86, girth: 1.0, lean: 0.35, branches: [3, 4], branchHeight: [0.55, 0.7], branchPitch: [0.75, 1.05], branchLength: [1.5, 2.4], clumpRadius: [1.35, 1.9], crownClumps: 2, midClumps: 2, midFrom: 0.56, cards: [62, 24, 12], cardSize: [1.6, 2.4], droop: false, conifer: false, roots: 5 },
  birch: { height: 1.0, girth: 0.62, lean: 0.25, branches: [2, 3], branchHeight: [0.58, 0.72], branchPitch: [0.45, 0.7], branchLength: [0.9, 1.5], clumpRadius: [0.95, 1.35], crownClumps: 2, midClumps: 3, midFrom: 0.5, cards: [48, 19, 10], cardSize: [1.3, 1.9], droop: false, conifer: false, roots: 4 },
  willow: { height: 1.0, girth: 1.12, lean: 0.55, branches: [3, 4], branchHeight: [0.55, 0.68], branchPitch: [0.9, 1.2], branchLength: [1.8, 2.6], clumpRadius: [1.5, 2.0], crownClumps: 1, midClumps: 1, midFrom: 0.55, cards: [54, 20, 10], cardSize: [1.4, 2.2], droop: true, conifer: false, roots: 6 },
  pine: { height: 1.35, girth: 0.8, lean: 0.12, branches: [0, 0], branchHeight: [0.5, 0.6], branchPitch: [1.2, 1.4], branchLength: [1, 1.2], clumpRadius: [1.2, 1.6], crownClumps: 0, midClumps: 0, midFrom: 0.5, cards: [48, 24, 13], cardSize: [1.4, 2.0], droop: false, conifer: true, roots: 4 },
  dead: { height: 0.9, girth: 0.9, lean: 0.5, branches: [3, 5], branchHeight: [0.45, 0.75], branchPitch: [0.6, 1.0], branchLength: [1.2, 2.2], clumpRadius: [0, 0], crownClumps: 0, midClumps: 0, midFrom: 0.5, cards: [0, 0, 0], cardSize: [1, 1], droop: false, conifer: false, roots: 5 },
} as const satisfies Readonly<Record<string, TreeShape>>;

export type TreeShapeName = keyof typeof TREE_SHAPES;

const _v = new Vector3();
const _up = new Vector3(0, 1, 0);
const _q = new Quaternion();
const _s = new Vector3(1, 1, 1);

/**
 * A curved root arm: leaves the trunk at `origin` heading outward along `angle` (radians about +Y), dips `drop`
 * metres over its `length` into the ground (quadratic bend), tapering from `r` to a point.
 */
export function rootArm(parts: Parts, bark: SurfaceId, origin: readonly [number, number, number], angle: number, length: number, r: number, drop: number, seg = 7): void {
  const dir = new Vector3(Math.cos(angle), -0.08, Math.sin(angle)).normalize();
  const down = new Vector3(0, -1, 0).addScaledVector(dir, dir.y).normalize();
  const z = new Vector3().crossVectors(down, dir).normalize();
  const m = new Matrix4().makeBasis(down, dir, z).setPosition(origin[0], origin[1], origin[2]);
  const prof: [number, number][] = [[r, 0], [r * 0.78, length * 0.22], [r * 0.52, length * 0.5], [r * 0.28, length * 0.78], [r * 0.08, length * 0.95], [0.01, length]];
  lathe(parts, bark, prof, { segments: seg, axis: (y) => [drop * (y / length) * (y / length), 0], radial: (a) => 1 + 0.12 * Math.cos(2 * a) }, m);
}

/** Places a +Y-built part at `origin` pointing along `dir`. */
function orient(origin: readonly [number, number, number], dir: Vector3): Matrix4 {
  _q.setFromUnitVectors(_up, _v.copy(dir).normalize());
  return new Matrix4().compose(new Vector3(origin[0], origin[1], origin[2]), _q, _s);
}

/**
 * A conifer's crown: whorls of boughs, each a card bent out and down from the axis and fanning to its tip, so the crown is a
 * layered cone from every side. The needle card's branches run along its u, so u runs from the trunk to the tip (across the
 * slope, as the cards used to lie, every bough was a pile of planks). `snow`: a ragged shoulder of snow on every whorl.
 */
function boughs(parts: Parts, leaf: SurfaceId, cp: Prng, o: { readonly y0: number; readonly y1: number; readonly r0: number; readonly r1: number; readonly whorls: number; readonly per: number; readonly overlap: number; readonly snow: boolean; readonly axis: (y: number) => readonly [number, number] }): void {
  for (let wv = 0; wv < o.whorls; wv++) {
    const f = wv / (o.whorls - 1);
    const y = o.y0 + (o.y1 - o.y0) * f;
    const rad = (o.r0 + (o.r1 - o.r0) * f) * (0.9 + 0.2 * cp.next());
    const drop = ((o.y1 - o.y0) / (o.whorls - 1)) * o.overlap + rad * 0.22;
    const [cx, cz] = o.axis(y);
    const turn = wv * 1.1;
    for (let k = 0; k < o.per; k++) {
      const a = (k / o.per) * TAU + turn + cp.next() * 0.35;
      const dx = Math.sin(a); const dz = Math.cos(a);
      const jig = 0.84 + cp.next() * 0.3; const sag = 0.9 + cp.next() * 0.25;
      const half = ((TAU * rad) / o.per) * 0.68;
      // trunk, elbow, tip: (radius, fall, half width, u)
      const row = ([[0.04, 0, 0.3, 0.02], [0.55, 0.36, 0.8, 0.5], [1, 1, 1, 0.97]] as const).map(([r, d, w, u]) => {
        const rr = r * rad * jig; const yy = y - d * drop * sag; const hw = w * half;
        return { l: [cx + dx * rr - dz * hw, yy - hw * 0.18, cz + dz * rr + dx * hw], r: [cx + dx * rr + dz * hw, yy - hw * 0.18, cz + dz * rr - dx * hw], n: [dx * (0.35 + r * 0.4), 0.85, dz * (0.35 + r * 0.4)], u };
      });
      for (let i = 0; i < 2; i++) {
        const p0 = row[i]!; const p1 = row[i + 1]!;
        parts.tri(leaf, [...p0.r, ...p0.l, ...p1.l], [...p0.n, ...p0.n, ...p1.n], [p0.u, 1, p0.u, 0, p1.u, 0]);
        parts.tri(leaf, [...p0.r, ...p1.l, ...p1.r], [...p0.n, ...p1.n, ...p1.n], [p0.u, 1, p1.u, 0, p1.u, 1]);
      }
    }
    if (o.snow) {
      const n = o.per * 2; const at = (r: number): number => y - drop * 0.95 * (r < 0.55 ? (r / 0.55) * 0.36 : 0.36 + ((r - 0.55) / 0.45) * 0.64);
      const ph = turn + cp.next();
      // tongues of snow run out along the boughs, the rim tucked in under the needles between them (never a hat's brim)
      const tongue = Array.from({ length: n + 1 }, (_, i) => (i % 2 === 0 ? 1.1 + 0.35 * cp.next() : 0.5 + 0.2 * cp.next()));
      tongue[n] = tongue[0]!;
      let col = 0;
      lathe(parts, 'snow', [[rad * 0.58, at(0.66) - 0.05], [rad * 0.42, at(0.42) + 0.05], [rad * 0.18, at(0.18) + 0.06], [0.01, y + 0.08]],
        { segments: n, phase: ph, smooth: true, radial: (_a, j) => { const i = col++ % (n + 1); return j === 0 ? tongue[i]! : j === 1 ? 0.55 + 0.45 * tongue[i]! : 1; } }, new Matrix4().makeTranslation(cx, 0, cz));
    }
  }
}

/**
 * SPEC §10.5.4 `makeTree`: trunk lathe 12 radial, radius 0.32·s flaring to 0.50·s over 5 root lobes in the first
 * 0.6 m, tapering to 0.14·s at 6·s m; 2–4 lathed branches (8 radial) at 55–70 % height; canopy alpha cards
 * 1.6–2.4 m (lod0 / lod1 / lod2 counts from the shape); s = 0.8 + prng · 0.6.
 */
export function buildTree(bark: SurfaceId, leaf: SurfaceId, shape: TreeShape, seed: number): PropGeo {
  const p = createPrng(seed);
  const s = 0.8 + p.next() * 0.6;
  const H = 6 * s * shape.height;
  const g = shape.girth;
  const leanA = p.next() * TAU; const leanAmt = shape.lean * (0.5 + p.next());
  const lobePhase = p.next() * TAU;
  const axis = (y: number): readonly [number, number] => {
    const t = y / H;
    return [Math.cos(leanA) * leanAmt * t * t + Math.sin(t * 5 + leanA) * 0.06 * t, Math.sin(leanA) * leanAmt * t * t + Math.cos(t * 4 + leanA) * 0.06 * t];
  };
  const rAt = (y: number): number => {
    const r0 = 0.32 * s * g; const rTop = 0.14 * s * g;
    const t = Math.min(1, y / (6 * s));
    return r0 + (rTop - r0) * Math.pow(t, 0.8);
  };
  const trunkTop = shape.conifer ? H * 0.9 : H * 0.8;   // a conifer's top whorl hides the end of the trunk
  const rows = [0, 0.08, 0.2, 0.36, 0.6, 1.1, 1.9, 2.8, 3.8, 4.9, 6.0].map((f) => (f / 6) * trunkTop).filter((y, i, a) => i === 0 || y > a[i - 1]! + 0.02);
  const profile = rows.map((y) => [rAt(y), y] as const);
  const lobes = (a: number, _j: number, y: number): number => {
    const noise = 1 + 0.05 * Math.sin(a * 3 + y * 2.1 + lobePhase);
    if (y >= 0.6) return noise;
    const lobe = Math.pow(Math.max(0, Math.cos(5 * (a - lobePhase))), 2);
    const f = Math.pow(1 - y / 0.6, 1.6);
    return noise * (1 + (0.5 / 0.32 - 1) * f * (0.25 + 0.75 * lobe));
  };

  const tiers: Parts[] = [new Parts(), new Parts(), new Parts()];
  const radialByTier = [12, 8, 6];
  for (let t = 0; t < 3; t++) {
    const prof = t === 0 ? profile : profile.filter((_, i) => i % (t === 1 ? 2 : 3) === 0 || i === profile.length - 1);
    lathe(tiers[t]!, bark, prof, { segments: radialByTier[t]!, radial: lobes, axis, capTop: true, phase: lobePhase });
  }

  // root arms (lod0 only): curved, tapering, diving into the ground between the lobes' peaks
  for (let k = 0; k < shape.roots; k++) {
    const a = lobePhase + (k * TAU) / shape.roots + (p.next() - 0.5) * 0.3;
    const len = (0.8 + p.next() * 0.6) * s * g;
    rootArm(tiers[0]!, bark, [Math.cos(a) * 0.2 * s * g, 0.28 * s, Math.sin(a) * 0.2 * s * g], a, len, 0.15 * s * g, 0.3 * s, 6);
  }

  // branches + clump centres
  const clumps: [number, number, number, number][] = [];
  const nb = shape.branches[0] + Math.floor(p.next() * (shape.branches[1] - shape.branches[0] + 1));
  const ba = p.next() * TAU;
  for (let k = 0; k < nb; k++) {
    const hb = H * (shape.branchHeight[0] + p.next() * (shape.branchHeight[1] - shape.branchHeight[0]));
    const yaw = ba + (k * TAU) / nb + (p.next() - 0.5) * 0.7;
    const pitch = shape.branchPitch[0] + p.next() * (shape.branchPitch[1] - shape.branchPitch[0]);   // from vertical
    const len = s * (shape.branchLength[0] + p.next() * (shape.branchLength[1] - shape.branchLength[0]));
    const dir = new Vector3(Math.sin(pitch) * Math.cos(yaw), Math.cos(pitch), Math.sin(pitch) * Math.sin(yaw));
    const [ax, az] = axis(hb);
    const o: [number, number, number] = [ax, hb, az];
    const br = rAt(hb) * 0.55;
    const bprof: [number, number][] = [[br, 0], [br * 0.7, len * 0.45], [br * 0.4, len * 0.85], [0.015, len]];
    lathe(tiers[0]!, bark, bprof, { segments: 8, phase: yaw }, orient(o, dir));
    const bare = shape.cards[0] === 0;   // no leaves to hide it: a dead tree keeps its arms at every tier
    if (k < 2 || bare) lathe(tiers[1]!, bark, [[br, 0], [0.02, len]], { segments: 5, phase: yaw }, orient(o, dir));
    if (bare && k < 3) lathe(tiers[2]!, bark, [[br * 1.2, 0], [0.03, len]], { segments: 3, phase: yaw }, orient(o, dir));
    const tip: [number, number, number] = [o[0] + dir.x * len, o[1] + dir.y * len + 0.25, o[2] + dir.z * len];
    clumps.push([tip[0], tip[1], tip[2], s * (shape.clumpRadius[0] + p.next() * (shape.clumpRadius[1] - shape.clumpRadius[0]))]);
  }
  const [tx, tz] = axis(trunkTop);
  for (let k = 0; k < shape.crownClumps; k++) {
    const a = p.next() * TAU; const d = k === 0 ? 0 : 0.9 * s;
    clumps.push([tx + Math.cos(a) * d, trunkTop + (k === 0 ? 0.55 : 0.05) * s, tz + Math.sin(a) * d, s * (shape.clumpRadius[0] + p.next() * (shape.clumpRadius[1] - shape.clumpRadius[0])) * (k === 0 ? 1.15 : 1)]);
  }

  // the crown's lower storey: clumps round the trunk between the lowest branch and the top, so a tree is not a ball on a pole
  for (let k = 0; k < shape.midClumps; k++) {
    const f = shape.midFrom + ((k + 0.5) / shape.midClumps) * (0.78 - shape.midFrom);
    const y = H * f; const [ax, az] = axis(y);
    const a = ba + 1.3 + k * 2.399963; const d = s * (0.35 + 0.55 * p.next());   // over the heads and the lens of the adventure view
    clumps.push([ax + Math.cos(a) * d, y, az + Math.sin(a) * d, s * (shape.clumpRadius[0] + p.next() * (shape.clumpRadius[1] - shape.clumpRadius[0])) * (0.72 + 0.2 * Math.sin(Math.PI * (k + 1) / (shape.midClumps + 1)))]);
  }

  // canopy cards per tier
  const cardTier = (t: number, count: number, sizeMul: number): void => {
    if (count === 0) return;
    const cp = createPrng(seed ^ (0x9e37 + t * 7919));
    if (shape.conifer) {
      const whorls = t === 0 ? 8 : t === 1 ? 6 : 4;
      boughs(tiers[t]!, leaf, cp, { y0: H * 0.36, y1: H, r0: s * 1.65, r1: s * 0.3, whorls, per: Math.max(4, Math.round(count / whorls)), overlap: t === 2 ? 1.15 : 0.95, snow: shape.snow === true, axis: (y) => axis(Math.min(y, trunkTop)) });
      return;
    }
    if (clumps.length === 0) return;
    for (let k = 0; k < count; k++) {
      const c = clumps[k % clumps.length]!;
      // direction biased upward and outward from the trunk
      const u = cp.next(); const v = cp.next();
      const theta = u * TAU; const y = -0.35 + v * 1.25;
      const rr = Math.sqrt(Math.max(0, 1 - Math.min(1, y) * Math.min(1, y)));
      const dx = Math.cos(theta) * rr; const dz = Math.sin(theta) * rr; const dy = Math.min(1, y);
      const dist = c[3] * (0.45 + 0.55 * Math.sqrt(cp.next()));
      const px = c[0] + dx * dist; const py = c[1] + dy * dist * 0.8; const pz = c[2] + dz * dist;
      const size = (shape.cardSize[0] + cp.next() * (shape.cardSize[1] - shape.cardSize[0])) * Math.sqrt(s) * sizeMul;
      if (shape.droop && dy < 0.35) {
        const w = size * 0.7; const h = size * 1.35;
        card(tiers[t]!, leaf, px, py - h * 0.95, pz, w, h, theta + Math.PI / 2 + (cp.next() - 0.5) * 0.6, 0.12, [c[0], c[1] + 1, c[2]], 0.5, [0, 1, 1, 0]);
      } else {
        const yawOut = Math.atan2(dx, dz) + (cp.next() - 0.5) * 0.9;
        const tilt = -(0.25 + 0.75 * Math.max(0, dy)) - cp.next() * 0.25;
        card(tiers[t]!, leaf, px, py - size * 0.45, pz, size, size, yawOut, tilt, [c[0], c[1] - c[3] * 0.3, c[2]], 0.7);
      }
    }
  };
  cardTier(0, shape.cards[0], 1);
  // fewer, larger cards farther off; enough of them that a far crown stays round (six read as a flat plate on a bare pole)
  cardTier(1, shape.cards[1], shape.conifer ? 1.45 : 1.3);
  cardTier(2, shape.cards[2], shape.conifer ? 2.1 : 1.6);
  return propGeo(tiers[0]!, tiers[1]!, tiers[2]!, shape.cards[0] > 0 ? 'tree_card' : null, shape.snow === true ? [bark, leaf, 'snow'] : [bark, leaf]);
}

// ---- rocks -------------------------------------------------------------------------------------------------

export interface RockShape { readonly size: number; readonly squash: number; readonly elongate: number; readonly cuts: readonly [number, number] }

/**
 * SPEC §10.5.4 `makeRock`: lathed 10-point profile (16 radial), 3–5 planar cuts with prng normals (vertices beyond a
 * cut plane are projected onto it), fBm displacement ±0.06 r; unwelded (flat facets). lod1 = 8 radial, lod2 = 6
 * radial without cuts. Bottom sunk 18 % below y = 0.
 */
export function buildRock(surface: SurfaceId, seed: number, shape: RockShape = { size: 1, squash: 0.62, elongate: 1.25, cuts: [3, 5] }): PropGeo {
  const p = createPrng(seed);
  const R = shape.size * (0.8 + p.next() * 0.4);
  const squash = shape.squash * (0.85 + p.next() * 0.3);
  const elong = 1 + (shape.elongate - 1) * p.next();
  const rot = p.next() * TAU;
  const prof: [number, number][] = [];
  for (let j = 0; j < 10; j++) {
    const t = j / 9;
    const a = -0.28 * Math.PI + t * 0.78 * Math.PI;      // from below the equator over the top
    prof.push([Math.max(0.02, Math.cos(a)) * R, Math.sin(a) * R * squash + R * squash * 0.1]);
  }
  prof[9] = [0.001, prof[9]![1]];
  const nc = shape.cuts[0] + Math.floor(p.next() * (shape.cuts[1] - shape.cuts[0] + 1));
  const cuts: [number, number, number, number][] = [];
  for (let k = 0; k < nc; k++) {
    const az = p.next() * TAU; const el = 0.1 + p.next() * 1.1;
    const nx = Math.cos(el) * Math.cos(az); const ny = Math.sin(el); const nz = Math.cos(el) * Math.sin(az);
    cuts.push([nx, ny, nz, R * (0.5 + p.next() * 0.3)]);
  }
  const salt = seed & 0xffff;
  const c = Math.cos(rot); const sn = Math.sin(rot);
  const tier = (seg: number, doCuts: boolean): Parts => {
    const rows = prof.length; const cols = seg + 1;
    const pos = new Float32Array(rows * cols * 3);
    const y0 = R * squash * 0.3;
    for (let i = 0; i < cols; i++) {
      const a = ((i % seg) / seg) * TAU; const ca = Math.cos(a); const sa = Math.sin(a);
      for (let j = 0; j < rows; j++) {
        const r = prof[j]![0]; const y = prof[j]![1];
        const x1 = ca * r * elong; const z1 = sa * r;
        let x = c * x1 - sn * z1; let z = sn * x1 + c * z1; let yy = y;
        const n = valueNoise(x * 2.1 + 3, z * 2.1 + yy * 1.7, salt) * 0.6 + valueNoise(x * 4.3, z * 4.3 + yy * 3.1, salt + 5) * 0.4;
        const len = Math.hypot(x, yy - y0, z) || 1;
        const d = n * 0.06 * R * 1.6;
        x += (x / len) * d; yy += ((yy - y0) / len) * d; z += (z / len) * d;
        if (doCuts) {
          for (let k = 0; k < cuts.length; k++) {
            const cut = cuts[k]!;
            const q = x * cut[0] + (yy - y0) * cut[1] + z * cut[2] - cut[3];
            if (q > 0) { x -= cut[0] * q; yy -= cut[1] * q; z -= cut[2] * q; }
          }
        }
        const k = (j * cols + i) * 3;
        pos[k] = x; pos[k + 1] = yy - R * squash * 0.18; pos[k + 2] = z;
      }
    }
    const index: number[] = [];
    for (let j = 0; j + 1 < rows; j++) for (let i = 0; i < seg; i++) {
      const a = j * cols + i; const b = a + 1; const c = a + cols; const d = c + 1;
      index.push(a, c, b, b, c, d);
    }
    const uv = new Float32Array(rows * cols * 2);
    for (let k = 0; k < rows * cols; k++) { uv[k * 2] = pos[k * 3]! + pos[k * 3 + 2]! * 0.5; uv[k * 2 + 1] = pos[k * 3 + 1]!; }
    return new Parts().addMesh(surface, pos, uv, index, null);
  };
  return propGeo(tier(16, true), tier(8, true), tier(6, false), null, [surface]);
}

// ---- small flora -------------------------------------------------------------------------------------------

/**
 * The shape of a biome's grass (M2-sprite-edge-2 / M2-link-east-5 / M3-all-4): blade count per clump at each tier,
 * height and width ranges, how far the blades splay out from the root and how much they bend over. The surface (and
 * so the colour, `Palette.grassTone`) stays the biome's `tall_grass`; the shape is what tells a dune grass from a
 * snow tussock or a cinder wire-grass.
 */
export interface GrassShape {
  /** Blades per tall-grass clump (lod0, lod1); lod2 is the first four of them, broad (`FAR_BLADES`). */
  readonly blades: readonly [number, number];
  /** Tall-grass blade height (m). */
  readonly height: readonly [number, number];
  /** Blade width at the root (m). */
  readonly width: readonly [number, number];
  /** Splay: the root lean off vertical (rad) range. */
  readonly splay: readonly [number, number];
  /** Bend: extra lean gained toward the tip (rad). */
  readonly bend: readonly [number, number];
  /** One shared wind lean added to every blade (rad; dune grass combed by the sea wind). */
  readonly comb: number;
  /** Ground-tuft blades (lod0) and height scale on the tall blade. */
  readonly tuftBlades: number;
  readonly tuftScale: number;
}

/** Per biome. `grove` is the reference lawn grass of Mirevale. */
export const GRASS_SHAPES: Readonly<Record<string, GrassShape>> = {
  grove: { blades: [22, 9], height: [0.69, 1.13], width: [0.05, 0.075], splay: [0.08, 0.42], bend: [0.15, 0.55], comb: 0, tuftBlades: 11, tuftScale: 0.36 },
  capital: { blades: [20, 8], height: [0.62, 0.97], width: [0.05, 0.07], splay: [0.06, 0.34], bend: [0.1, 0.4], comb: 0, tuftBlades: 10, tuftScale: 0.33 },
  // dune grass: tall, thin, all combed one way by the sea wind
  salt: { blades: [16, 7], height: [0.83, 1.35], width: [0.03, 0.045], splay: [0.05, 0.25], bend: [0.3, 0.75], comb: 0.35, tuftBlades: 8, tuftScale: 0.36 },
  // moor sedge: upright, dense, stiff
  storm: { blades: [24, 9], height: [0.66, 1.02], width: [0.035, 0.05], splay: [0.03, 0.22], bend: [0.05, 0.25], comb: 0.12, tuftBlades: 10, tuftScale: 0.36 },
  // marsh reeds: tall and drooping
  vesper: { blades: [18, 8], height: [0.86, 1.31], width: [0.045, 0.065], splay: [0.05, 0.3], bend: [0.45, 0.95], comb: 0, tuftBlades: 9, tuftScale: 0.33 },
  // wire-grass on ash: sparse, short, stiff spikes
  cinder: { blades: [12, 6], height: [0.44, 0.76], width: [0.025, 0.04], splay: [0.15, 0.6], bend: [0.0, 0.15], comb: 0, tuftBlades: 7, tuftScale: 0.43 },
  // dry bunch grass: splayed out from the root
  marrow: { blades: [15, 7], height: [0.52, 0.83], width: [0.03, 0.045], splay: [0.3, 0.8], bend: [0.1, 0.35], comb: 0, tuftBlades: 8, tuftScale: 0.4 },
  forge: { blades: [18, 8], height: [0.58, 0.91], width: [0.04, 0.06], splay: [0.1, 0.45], bend: [0.15, 0.45], comb: 0, tuftBlades: 9, tuftScale: 0.36 },
  // alpine tussock: short, round, bent over
  sky: { blades: [20, 8], height: [0.39, 0.63], width: [0.03, 0.045], splay: [0.35, 0.85], bend: [0.35, 0.8], comb: 0, tuftBlades: 10, tuftScale: 0.51 },
  // star-sedge and void grass: few, narrow, straight
  shrine: { blades: [11, 6], height: [0.62, 1.08], width: [0.02, 0.032], splay: [0.02, 0.18], bend: [0.0, 0.08], comb: 0, tuftBlades: 6, tuftScale: 0.36 },
  rift: { blades: [11, 6], height: [0.55, 0.99], width: [0.02, 0.034], splay: [0.1, 0.4], bend: [-0.2, 0.1], comb: 0, tuftBlades: 6, tuftScale: 0.36 },
};

export function grassShapeOf(biome: string): GrassShape {
  return GRASS_SHAPES[biome] ?? GRASS_SHAPES.grove!;
}

/**
 * The part of the `tall_grass` card a blade samples: one column's dense lower band (the painted blades overlap there,
 * so the alpha test keeps the strip whole and its tapered geometry is the silhouette). `v` runs root → tip, so the
 * card's root-to-tip ramp (darker, occluded roots) and the wind / push weight (`uv.y`) still apply.
 */
const BLADE_V = [0.02, 0.62] as const;
const BLADE_U = 0.05;

/**
 * One tapered blade: `segs` quads narrowing to a point, rooted at (x, y, z), leaning `lean0` rad off vertical toward
 * `yaw` and curling `bend` rad more by the tip. Two-sided (a 5 mm twin with reversed winding, as `card`), normals bent
 * toward up so a clump lights like the lawn under it.
 */
export function blade(parts: Parts, surface: SurfaceId, x: number, y: number, z: number, yaw: number, h: number, w: number, lean0: number, bend: number, segs: number, u0: number): void {
  const dx = Math.sin(yaw); const dz = Math.cos(yaw);              // lean direction
  const rx = Math.cos(yaw); const rz = -Math.sin(yaw);             // blade right axis
  const pts: [number, number, number][] = [];
  const half: number[] = [];
  let px = x; let py = y; let pz = z;
  const step = h / segs;
  for (let s = 0; s <= segs; s++) {
    const t = s / segs;
    pts.push([px, py, pz]);
    half.push((w / 2) * (1 - t) * (1 - t * 0.15));
    const a = lean0 + bend * (t + 0.5 / segs);
    px += dx * Math.sin(a) * step; py += Math.cos(a) * step; pz += dz * Math.sin(a) * step;
  }
  const row = (s: number): { l: [number, number, number]; r: [number, number, number]; n: [number, number, number]; v: number } => {
    const [cx, cy, cz] = pts[s]!;
    const hw = half[s]!;
    const a = lean0 + bend * (s / segs);
    // face normal: the blade's forward (lean) axis tipped back by the lean, bent 55 % toward up
    let nx = dx * Math.cos(a) * 0.45; let ny = 0.55 + Math.sin(a) * 0.45; let nz = dz * Math.cos(a) * 0.45;
    const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    return { l: [cx - rx * hw, cy, cz - rz * hw], r: [cx + rx * hw, cy, cz + rz * hw], n: [nx, ny, nz], v: BLADE_V[0] + (BLADE_V[1] - BLADE_V[0]) * (s / segs) };
  };
  const uL = u0 - BLADE_U / 2; const uR = u0 + BLADE_U / 2;
  const emit = (P: readonly (readonly number[])[], N: readonly (readonly number[])[], UV: readonly (readonly number[])[], off: readonly number[]): void => {
    const q = P.map((p) => [p[0]! + off[0]!, p[1]! + off[1]!, p[2]! + off[2]!]);
    parts.tri(surface, [...q[0]!, ...q[1]!, ...q[2]!], [...N[0]!, ...N[1]!, ...N[2]!], [...UV[0]!, ...UV[1]!, ...UV[2]!]);
  };
  const back = [-dx * 0.005, 0, -dz * 0.005];
  for (let s = 0; s < segs; s++) {
    const a = row(s); const b = row(s + 1);
    const tip = s === segs - 1;
    const tris: [readonly number[][], readonly number[][], readonly number[][]][] = tip
      ? [[[a.l, a.r, b.l], [a.n, a.n, b.n], [[uL, a.v], [uR, a.v], [u0, b.v]]]]
      : [[[a.l, a.r, b.r], [a.n, a.n, b.n], [[uL, a.v], [uR, a.v], [uR, b.v]]], [[a.l, b.r, b.l], [a.n, b.n, b.n], [[uL, a.v], [uR, b.v], [uL, b.v]]]];
    for (const [P, N, UV] of tris) {
      emit(P, N, UV, [0, 0, 0]);
      emit([P[0]!, P[2]!, P[1]!], [N[0]!, N[2]!, N[1]!], [UV[0]!, UV[2]!, UV[1]!], back);
    }
  }
}

/** The blades of one clump: roots scattered in a small disc, yaw spread round it, lean outward. */
function bladeClump(parts: Parts, surface: SurfaceId, p: Prng, shape: GrassShape, n: number, hScale: number, segs: number, rootR: number, combYaw: number): void {
  const a0 = p.next() * TAU;
  for (let k = 0; k < n; k++) {
    const a = a0 + (k * TAU * 0.618034) + (p.next() - 0.5) * 0.6;
    const r = rootR * Math.sqrt(p.next());
    const h = (shape.height[0] + p.next() * (shape.height[1] - shape.height[0])) * hScale;
    const w = shape.width[0] + p.next() * (shape.width[1] - shape.width[0]);
    const splay = shape.splay[0] + p.next() * (shape.splay[1] - shape.splay[0]);
    const bend = shape.bend[0] + p.next() * (shape.bend[1] - shape.bend[0]);
    // combed grass: every blade leans toward the comb yaw a little, on top of its own outward splay
    const yaw = shape.comb > 0 ? Math.atan2(Math.sin(a) * splay + Math.sin(combYaw) * shape.comb, Math.cos(a) * splay + Math.cos(combYaw) * shape.comb) : a;
    const lean = shape.comb > 0 ? Math.hypot(Math.sin(a) * splay + Math.sin(combYaw) * shape.comb, Math.cos(a) * splay + Math.cos(combYaw) * shape.comb) : splay;
    const u0 = (Math.floor(p.next() * 3) + 0.2 + p.next() * 0.6) / 3;
    blade(parts, surface, Math.sin(a) * r, -0.03, Math.cos(a) * r, yaw, h, w, lean, bend, segs, u0);
  }
}

/** A far clump: four points for the eight triangles of two two-sided cards; a triangle covers less than the strip it stands for. */
const FAR_BLADES = 4;
const FAR_COVER = 1.35;

/**
 * SPEC §10.5.4 `makeTallGrass`, as amended (M3 review M2-sprite-edge-2 / M3-all-4): one clump = `shape.blades[0]`
 * tapered two-sided blade strips of 3 segments (lod0), `shape.blades[1]` of 2 (lod1), and the first four of those again as one
 * broad point each (lod2). The blades' pointed tips and gaps replace the old three flat cards whose fused painted blades read as
 * paper fins from the −52° camera; the far tier kept two of them until 2026-12-25, and from behind the trainer a field ended in green rectangles.
 */
export function buildTallGrass(surface: SurfaceId, seed: number, shape: GrassShape = GRASS_SHAPES.grove!): GeoLod {
  const p = createPrng(seed);
  const tiers = [new Parts(), new Parts(), new Parts()];
  const comb = p.next() * TAU;
  const lodSeed = seed >>> 0;
  bladeClump(tiers[0]!, surface, createPrng(lodSeed ^ 0x51), shape, shape.blades[0], 1, 3, 0.09, comb);
  bladeClump(tiers[1]!, surface, createPrng(lodSeed ^ 0x51), shape, shape.blades[1], 1, 2, 0.09, comb);
  // the same seed: they stand where four of the nearer tier's blades stood, and cover as much as all of those
  const broad = (shape.blades[1] / FAR_BLADES) * FAR_COVER;
  bladeClump(tiers[2]!, surface, createPrng(lodSeed ^ 0x51), { ...shape, width: [shape.width[0] * broad, shape.width[1] * broad] }, FAR_BLADES, 1, 1, 0.09, comb);
  const g = propGeo(tiers[0]!, tiers[1]!, tiers[2]!, null, [surface]);
  return { lod0: g.lod0, lod1: g.lod1, lod2: g.lod2, impostorKind: null };
}

/**
 * The bush of a biome whose bush leaf is grass (salt, cinder, marrow): a tussock of long blades out of three roots. Leaf cards
 * cut from the grass texture are square sheaves, a hay bale from the adventure view.
 */
export function buildTussock(surface: SurfaceId, seed: number, shape: GrassShape = GRASS_SHAPES.grove!): PropGeo {
  const p = createPrng(seed);
  const tiers = [new Parts(), new Parts(), new Parts()];
  const wide: GrassShape = { ...shape, width: [shape.width[0] * 1.5, shape.width[1] * 1.7], splay: [Math.max(0.1, shape.splay[0]), Math.max(0.75, shape.splay[1])], bend: [Math.max(0.25, shape.bend[0]), Math.max(0.8, shape.bend[1])], comb: 0 };
  const h = 0.95 / shape.height[1];
  const n = [52, 26, 14];
  for (let t = 0; t < 3; t++) bladeClump(tiers[t]!, surface, createPrng((seed >>> 0) ^ 0x3c1), t === 0 ? wide : { ...wide, width: [wide.width[0] * (1 + t * 0.6), wide.width[1] * (1 + t * 0.6)] }, n[t]!, h * (0.9 + p.next() * 0.2), t === 0 ? 3 : 2, 0.34, 0);
  return propGeo(tiers[0]!, tiers[1]!, tiers[2]!, null, [surface]);
}

/**
 * A ground clump (M2-link-east-5: the five fanned cards read as an X from the −52° camera): `shape.tuftBlades`
 * short blades of 2 segments splayed wide from one root (lod0), half of them (lod1), and two low crossed cards
 * leaning back 30° (lod2).
 */
export function buildGroundTuft(surface: SurfaceId, seed: number, shape: GrassShape = GRASS_SHAPES.grove!): PropGeo {
  const p = createPrng(seed);
  const tiers = [new Parts(), new Parts(), new Parts()];
  const low: GrassShape = { ...shape, splay: [Math.max(shape.splay[0], 0.35), Math.max(shape.splay[1], 0.9)], comb: 0 };
  bladeClump(tiers[0]!, surface, createPrng((seed >>> 0) ^ 0x7f), low, shape.tuftBlades, shape.tuftScale, 2, 0.06, 0);
  bladeClump(tiers[1]!, surface, createPrng((seed >>> 0) ^ 0x7f), low, Math.max(4, Math.ceil(shape.tuftBlades / 2)), shape.tuftScale, 1, 0.06, 0);
  const a0 = p.next() * Math.PI;
  for (let k = 0; k < 2; k++) card(tiers[2]!, surface, 0, -0.03, 0, 0.7, 0.32, a0 + (k * Math.PI) / 2, -0.5, [0, -1.0, 0], 0.8, [0, 0, 1, 0.7], true);
  return propGeo(tiers[0]!, tiers[1]!, tiers[2]!, null, [surface]);
}

/**
 * A leafy bush: two or three lobes of leaf cards, the inner ones lying on the lobe (its body), the outer ones standing out
 * of it edge-first (its outline, which used to be a smooth ball), lit from a point under the ground so the foot is dark and
 * the crown bright. Cards per tier 34 / 14 / 5.
 */
export function buildBush(leaf: SurfaceId, seed: number, size = 1, snow = false): PropGeo {
  const p = createPrng(seed);
  const R = size * (0.75 + p.next() * 0.45);
  if (leaf === 'pine_needle') {   // a needle card is a whole bough: a mountain pine, two low cones grown together
    const cones = [new Parts(), new Parts(), new Parts()];
    const a = p.next() * TAU;
    for (let t = 0; t < 3; t++) {
      const cp = createPrng(seed ^ (t * 104729 + 17));
      const at = (x: number, z: number, r: number, h: number): void => boughs(cones[t]!, leaf, cp, { y0: h * 0.34, y1: h, r0: r, r1: r * 0.22, whorls: [4, 3, 3][t]!, per: [7, 6, 5][t]!, overlap: 0.95, snow, axis: () => [x, z] });
      at(0, 0, R * 1.05, R * 1.35);
      if (t < 2) at(Math.cos(a) * R * 0.75, Math.sin(a) * R * 0.75, R * 0.7, R * 0.85);
    }
    return propGeo(cones[0]!, cones[1]!, cones[2]!, null, snow ? [leaf, 'snow'] : [leaf]);
  }
  const lobes: [number, number, number, number][] = [[0, R * 0.42, 0, R]];
  const la = p.next() * TAU;
  for (let k = 0; k < 2; k++) { const a = la + k * (2 + p.next()); const d = R * (0.55 + p.next() * 0.25); lobes.push([Math.cos(a) * d, R * (0.28 + p.next() * 0.1), Math.sin(a) * d, R * (0.6 + p.next() * 0.2)]); }
  const tiers = [new Parts(), new Parts(), new Parts()];
  const body = [16, 8, 4]; const spray = [18, 6, 1];
  for (let t = 0; t < 3; t++) {
    const cp = createPrng(seed ^ (t * 104729 + 17));
    const grow = [1, 1.3, 1.8][t]!;
    const at = (k: number): { c: [number, number, number, number]; dx: number; dy: number; dz: number } => {
      const c = lobes[t === 2 ? k % 2 : k % 4 === 0 ? 1 : k % 4 === 2 ? 2 : 0]!;
      const a = k * TAU * 0.618034 + cp.next() * 0.5; const e = 0.05 + cp.next() * 1.3;
      return { c, dx: Math.cos(a) * Math.cos(e), dy: Math.sin(e), dz: Math.sin(a) * Math.cos(e) };
    };
    for (let k = 0; k < body[t]!; k++) {
      const { c, dx, dy, dz } = at(k);
      const d = c[3] * (0.35 + 0.35 * cp.next());
      const sz = (0.85 + cp.next() * 0.4) * c[3] * grow;
      card(tiers[t]!, leaf, c[0] + dx * d, c[1] + dy * d * 0.7 - sz * 0.5, c[2] + dz * d, sz, sz, Math.atan2(dx, dz), -(0.3 + dy * 0.6), [c[0], -R * 0.35, c[2]], 0.72, [0, 0, 1, 1], true);
    }
    for (let k = 0; k < spray[t]!; k++) {
      const { c, dx, dy, dz } = at(k + 3);
      const d = c[3] * (0.5 + 0.3 * cp.next());
      const sz = (0.6 + cp.next() * 0.35) * c[3] * grow;
      // the card's plane holds the outward direction: seen from the side its leaves break the outline
      const yaw = Math.atan2(dx, dz) + Math.PI / 2 + (cp.next() - 0.5) * 0.7;
      card(tiers[t]!, leaf, c[0] + dx * d, c[1] + dy * d * 0.75 - sz * 0.35, c[2] + dz * d, sz, sz, yaw, (cp.next() - 0.5) * 0.7, [c[0], -R * 0.35, c[2]], 0.8, [0, 0, 1, 1], true);
    }
  }
  return propGeo(tiers[0]!, tiers[1]!, tiers[2]!, null, [leaf]);
}

/** A patch of 5-petal flower heads (lod0 22 / lod1 9); tinted per instance. */
export function buildFlowers(petal: SurfaceId, seed: number): PropGeo {
  const p = createPrng(seed);
  const tiers = [new Parts(), new Parts(), new Parts()];
  const heads: [number, number, number, number, number][] = [];
  for (let k = 0; k < 30; k++) {
    const a = p.next() * TAU; const d = Math.sqrt(p.next()) * 0.95;
    heads.push([Math.cos(a) * d, 0.12 + p.next() * 0.26, Math.sin(a) * d, 0.085 + p.next() * 0.06, p.next() * TAU]);
  }
  const head = (parts: Parts, [x, y, z, r, rot]: [number, number, number, number, number]): void => {
    const tilt = 0.25;
    for (let k = 0; k < 5; k++) {
      const a0 = rot + (k * TAU) / 5; const a1 = a0 + TAU / 10; const a2 = a0 + TAU / 5;
      const P = (a: number, rr: number): [number, number, number] => [x + Math.cos(a) * rr, y + Math.sin(a) * rr * tilt, z + Math.sin(a) * rr];
      const c: [number, number, number] = [x, y + 0.012, z];
      const tip = P(a1, r); const l = P(a0, r * 0.35); const rr = P(a2, r * 0.35);
      parts.tri(petal, [...c, ...tip, ...l], [0, 1, 0], [0.5, 0.5, 0.5, 1, 0.3, 0.6]);
      parts.tri(petal, [...c, ...rr, ...tip], [0, 1, 0], [0.5, 0.5, 0.7, 0.6, 0.5, 1]);
    }
  };
  heads.forEach((h, k) => { head(tiers[0]!, h); if (k % 2 === 0) head(tiers[1]!, [h[0], h[1], h[2], h[3] * 1.4, h[4]]); });
  return propGeo(tiers[0]!, tiers[1]!, tiers[2]!, null, [petal]);
}

/** A cut stump: flared lathe with a cap. */
export function buildStump(bark: SurfaceId, top: SurfaceId, seed: number): PropGeo {
  const p = createPrng(seed);
  const r = 0.3 + p.next() * 0.2; const h = 0.35 + p.next() * 0.35;
  const phase = p.next() * TAU;
  const prof: [number, number][] = [[r * 1.5, -0.05], [r * 1.25, 0.08], [r * 1.05, 0.2], [r, h * 0.6], [r * 0.97, h]];
  const lobes = (a: number, _j: number, y: number): number => 1 + (y < 0.2 ? 0.25 * Math.pow(Math.max(0, Math.cos(5 * (a - phase))), 2) : 0) + 0.04 * Math.sin(a * 3 + y * 5);
  const tiers = [new Parts(), new Parts(), new Parts()];
  for (let t = 0; t < 3; t++) {
    lathe(tiers[t]!, bark, t === 0 ? prof : [prof[0]!, prof[2]!, prof[4]!], { segments: [12, 8, 6][t]!, radial: lobes, phase });
    lathe(tiers[t]!, top, [[r * 0.97, h], [0.001, h + 0.02]], { segments: [12, 8, 6][t]!, radial: lobes, phase, smooth: false });
  }
  return propGeo(tiers[0]!, tiers[1]!, tiers[2]!, null, [bark, top]);
}

/** A fallen log: lathe along X with cut ends. */
export function buildLog(bark: SurfaceId, top: SurfaceId, seed: number): PropGeo {
  const p = createPrng(seed);
  const r = 0.22 + p.next() * 0.14; const len = 2.4 + p.next() * 1.6;
  const tiers = [new Parts(), new Parts(), new Parts()];
  const m = new Matrix4().makeRotationZ(-Math.PI / 2).premultiply(new Matrix4().makeTranslation(-len / 2, r * 0.8, 0));
  for (let t = 0; t < 3; t++) {
    const seg = [12, 8, 6][t]!;
    const prof: [number, number][] = [[0.001, 0], [r * 0.96, 0.001], [r, 0.08], [r * 0.98, len * 0.5], [r * 0.92, len - 0.08], [r * 0.9, len - 0.001], [0.001, len]];
    lathe(tiers[t]!, bark, prof.slice(1, 6), { segments: seg, radial: (a, _j, y) => 1 + 0.05 * Math.sin(a * 4 + y * 3) }, m);
    lathe(tiers[t]!, top, [prof[0]!, prof[1]!], { segments: seg, smooth: false }, m);
    lathe(tiers[t]!, top, [prof[5]!, prof[6]!], { segments: seg, smooth: false, radial: () => 1 }, m);
  }
  return propGeo(tiers[0]!, tiers[1]!, tiers[2]!, null, [bark, top]);
}

/** Two crossed cards spanning a bounding box — the > 160 m impostor tier of a scatter kind (IMPLEMENTATION-NOTES). */
export function buildImpostorCards(leaf: SurfaceId, width: number, height: number, base: number): Parts {
  const parts = new Parts();
  for (const a of [0.3, 0.3 + Math.PI / 2]) card(parts, leaf, 0, base, 0, width, height - base, a, 0, [0, base + (height - base) / 2, 0], 0.6);
  return parts;
}

export function rngPick<T>(p: Prng, a: readonly T[]): T { return a[Math.floor(p.next() * a.length)]!; }

export { trs };
