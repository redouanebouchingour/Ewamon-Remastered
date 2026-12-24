/**
 * Zone sculpts: the hand-authored macro shape of a zone (`data/sculpts.ts`), applied by `buildTerrainField` on top of
 * the biome noise and read again by the plan (`plan.ts`), so the server's walkable mask and the client's terrain see
 * the same cliffs, rivers and roads.
 *
 * A sculpt is a short list of shapes: lifts (plateaus, terraces, basins, mesas, spires) with cliff or slope edges,
 * hills, rivers and lakes (water bodies of any outline), and the roads that wind through them. A road is flattened to
 * a profile that never climbs steeper than `ROAD_GRADE`, so a road crossing a cliff cuts its own ramp; where it
 * crosses water the samples become a bridge deck (walkable and water, like a pond's boardwalk).
 *
 * Pure and deterministic: + − × ÷, Math.sqrt / floor / round / abs / min / max only (no transcendental functions), so
 * the heightfield digest stays identical in Node and in a browser.
 */
import type { ZoneKind } from './types';

export type SVec2 = readonly [number, number];

/** A raised (h > 0) or sunken (h < 0) region: plateau, terrace, basin, mesa or spire. */
export interface SculptLift {
  /** outline (closed polygon, any winding) … */
  readonly poly?: readonly SVec2[];
  /** … or a circle … */
  readonly circle?: { readonly x: number; readonly z: number; readonly r: number };
  /** … or a stroke along a Catmull-Rom centreline (ridges, ravines, embankments, walls) */
  readonly line?: { readonly points: readonly SVec2[]; readonly width: number };
  /**
   * Roads span it level instead of climbing in and out (a ravine a road bridges, a wall a road gates through): the
   * road profile is interpolated straight across its samples, and the road's bed then makes the crossing.
   */
  readonly bridged?: boolean;
  /** What render builds on it: a stone curtain wall or a stake palisade along a line, a round tower on a circle. */
  readonly dress?: 'wall' | 'palisade' | 'tower';
  /** metres added inside */
  readonly h: number;
  /**
   * Width of the edge falloff (m). The steepest slope is ≈ 1.5·|h|/edge: below ≈ 2.1·|h| the edge is a cliff
   * (not walkable, painted rock), above it a walkable bank.
   */
  readonly edge: number;
  /** Ragged outline: the edge wanders by up to this many metres (value noise, 9 m cells). Default 0. */
  readonly ragged?: number;
}

/** A smooth dome (no cliff): rolling hills, dunes, mounds. */
export interface SculptHill { readonly x: number; readonly z: number; readonly r: number; readonly h: number }

/** A river or stream: a channel carved to one flat level along a Catmull-Rom centreline. */
export interface SculptRiver {
  readonly points: readonly SVec2[];
  /** channel width at the waterline (m) */
  readonly width: number;
  /** bed depth under the surface at the centreline (m) */
  readonly depth: number;
  /** bank blend width (m); default 3 */
  readonly bank?: number;
}

/** A lake, mire or sea: the polygon is dug to one level, open water inside, a beach / shore blend outside. */
export interface SculptLake {
  readonly poly: readonly SVec2[];
  readonly depth: number;
  /** shore blend width outside the outline (m); default 6 */
  readonly shore?: number;
  /** Ragged outline (m). Default 0. */
  readonly ragged?: number;
}

export type SculptRoadKind = 'road' | 'lane' | 'path';

/** A road, lane or trail: control points (Catmull-Rom), drawn by render and flattened into the terrain. */
export interface SculptRoad {
  readonly id: string;
  readonly kind: SculptRoadKind;
  readonly width: number;
  readonly points: readonly SVec2[];
}

/** A tall-grass patch (an ellipse: centre, radii, yaw in radians). */
export interface SculptGrass { readonly x: number; readonly z: number; readonly rx: number; readonly rz: number; readonly yaw?: number }

/** A hand-placed prop (`PROP_SOLID_RADIUS` decides whether it blocks). */
export interface SculptProp { readonly kind: string; readonly x: number; readonly z: number; readonly yaw?: number; readonly scale?: number }

export interface ZoneSculpt {
  /** Biome noise amplitude multiplier (default 1). */
  readonly rough?: number;
  /** Random biome ponds to place (default: the biome's count). */
  readonly ponds?: number;
  readonly lifts?: readonly SculptLift[];
  readonly hills?: readonly SculptHill[];
  readonly rivers?: readonly SculptRiver[];
  readonly lakes?: readonly SculptLake[];
  /**
   * Roads. A route's `road_main` replaces the generated meander (it must run from the west edge (−120, 0) to the east
   * edge (120, 0)); a town's `road_<dir>` / `lane_s` replaces that generated road; anything else is an extra trail.
   */
  readonly roads?: readonly SculptRoad[];
  /** Route / story tall grass: replaces the generated patches. */
  readonly grass?: readonly SculptGrass[];
  /** Where the set-piece stands (default: on the main road nearest x = 0, along it). */
  readonly setPiece?: { readonly x: number; readonly z: number; readonly yaw: number };
  /** Fence runs (a picket every 3.7 m along each polyline). */
  readonly fences?: readonly (readonly SVec2[])[];
  readonly props?: readonly SculptProp[];
  /** Scattered outcrops: rocky knolls, mounds or spires, placed from `seed` clear of roads, water, points and each other. */
  readonly outcrops?: readonly SculptOutcrops[];
}

export interface SculptOutcrops {
  readonly n: number;
  readonly r: readonly [number, number];
  readonly h: readonly [number, number];
  /** edge width as a fraction of the height: < 1.4 cliffed (default 0.7), ≥ 2.2 a walkable mound */
  readonly edge?: number;
  readonly ragged?: number;
  readonly seed: number;
  /** where they may stand (default: the playable interior) */
  readonly area?: { readonly x0: number; readonly x1: number; readonly z0: number; readonly z1: number };
  /** and only this far from the zone centre (a town keeps its streets clear) */
  readonly ring?: readonly [number, number];
  /** keep this far off the x and z axes (a town's or story zone's generated roads run along them) */
  readonly axes?: number;
}

// ─── geometry ────────────────────────────────────────────────────────────────

const sqrt = Math.sqrt;

export function smooth01(t: number): number {
  const c = t < 0 ? 0 : t > 1 ? 1 : t;
  return c * c * (3 - 2 * c);
}

/** Uniform Catmull-Rom through `ctrl` (ends repeated), sampled so no step exceeds `step` metres. */
export function sampleSpline(ctrl: readonly SVec2[], step = 2): SVec2[] {
  if (ctrl.length < 2) return ctrl.map((p) => [p[0], p[1]] as SVec2);
  const out: SVec2[] = [[ctrl[0]![0], ctrl[0]![1]]];
  for (let i = 0; i + 1 < ctrl.length; i++) {
    const p0 = ctrl[Math.max(0, i - 1)]!; const p1 = ctrl[i]!; const p2 = ctrl[i + 1]!; const p3 = ctrl[Math.min(ctrl.length - 1, i + 2)]!;
    const dx = p2[0] - p1[0]; const dz = p2[1] - p1[1];
    const n = Math.max(1, Math.ceil(sqrt(dx * dx + dz * dz) / step));
    for (let k = 1; k <= n; k++) {
      const t = k / n; const t2 = t * t; const t3 = t2 * t;
      const a = -0.5 * t3 + t2 - 0.5 * t; const b = 1.5 * t3 - 2.5 * t2 + 1; const c = -1.5 * t3 + 2 * t2 + 0.5 * t; const d = 0.5 * t3 - 0.5 * t2;
      const x = a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0];
      const z = a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1];
      out.push([Math.round(x * 1000) / 1000, Math.round(z * 1000) / 1000]);
    }
  }
  return out;
}

/**
 * A polyline or a closed outline as flat arrays, one entry per segment from a to b: the inner loops below run over
 * hundreds of thousands of samples and must not allocate. `dx`, `dz` and `l2` are b − a and its squared length.
 */
export interface Segments {
  readonly n: number;
  readonly ax: Float64Array;
  readonly az: Float64Array;
  readonly bx: Float64Array;
  readonly bz: Float64Array;
  readonly dx: Float64Array;
  readonly dz: Float64Array;
  readonly l2: Float64Array;
}

function makeSegments(n: number, a: (i: number) => SVec2, b: (i: number) => SVec2): Segments {
  const s = {
    n, ax: new Float64Array(n), az: new Float64Array(n), bx: new Float64Array(n), bz: new Float64Array(n),
    dx: new Float64Array(n), dz: new Float64Array(n), l2: new Float64Array(n),
  };
  for (let i = 0; i < n; i++) {
    const p = a(i); const q = b(i);
    const dx = q[0] - p[0]; const dz = q[1] - p[1];
    s.ax[i] = p[0]; s.az[i] = p[1]; s.bx[i] = q[0]; s.bz[i] = q[1];
    s.dx[i] = dx; s.dz[i] = dz; s.l2[i] = dx * dx + dz * dz;
  }
  return s;
}

/** The segments of a polyline, first to last. */
export function lineSegments(pts: readonly SVec2[]): Segments {
  return makeSegments(Math.max(0, pts.length - 1), (i) => pts[i]!, (i) => pts[i + 1]!);
}

/** The edges of a closed polygon, each from a vertex back to the one before it (the direction decides the last bits). */
function outlineSegments(poly: readonly SVec2[]): Segments {
  return makeSegments(poly.length, (i) => poly[i]!, (i) => poly[i === 0 ? poly.length - 1 : i - 1]!);
}

/**
 * Squared distance from (x, z) to segment k. Nearest-segment loops compare these and take one square root at the end:
 * sqrt is monotone and correctly rounded, so the root of the smallest square is exactly the smallest root.
 */
export function segD2(s: Segments, k: number, x: number, z: number): number {
  const ax = s.ax[k]!; const az = s.az[k]!; const dx = s.dx[k]!; const dz = s.dz[k]!; const l2 = s.l2[k]!;
  let t = l2 > 0 ? ((x - ax) * dx + (z - az) * dz) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const qx = ax + dx * t - x; const qz = az + dz * t - z;
  return qx * qx + qz * qz;
}

/** Distance from (x, z) to the nearest of the segments (Infinity without any). */
function segmentsDistance(s: Segments, x: number, z: number): number {
  let best = Infinity;
  for (let k = 0; k < s.n; k++) {
    const d2 = segD2(s, k, x, z);
    if (d2 < best) best = d2;
  }
  return sqrt(best);
}

/** `polySignedDistance` over an outline's segments (the same arithmetic, for callers that ask many times). */
function outlineSignedDistance(s: Segments, x: number, z: number): number {
  let inside = false;
  for (let k = 0; k < s.n; k++) {
    const az = s.az[k]!;
    if ((az > z) !== (s.bz[k]! > z) && x < (s.dx[k]! * (z - az)) / s.dz[k]! + s.ax[k]!) inside = !inside;
  }
  const best = segmentsDistance(s, x, z);
  return inside ? -best : best;
}

/** Signed distance to a polygon outline: negative inside (even-odd), positive outside. */
export function polySignedDistance(poly: readonly SVec2[], x: number, z: number): number {
  let best = Infinity;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!; const b = poly[j]!;
    const dx = b[0] - a[0]; const dz = b[1] - a[1];
    const l2 = dx * dx + dz * dz;
    let t = l2 > 0 ? ((x - a[0]) * dx + (z - a[1]) * dz) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = a[0] + dx * t - x; const qz = a[1] + dz * t - z;
    const d2 = qx * qx + qz * qz;
    if (d2 < best) best = d2;
    if ((a[1] > z) !== (b[1] > z) && x < (dx * (z - a[1])) / dz + a[0]) inside = !inside;
  }
  return inside ? -sqrt(best) : sqrt(best);
}

/** What a lift's (or a lake's) distance is measured to: a closed outline, a stroke of half width `hw`, or a circle. */
interface Outline {
  readonly segs: Segments | null;
  readonly closed: boolean;
  readonly hw: number;
  readonly circle: { readonly x: number; readonly z: number; readonly r: number } | null;
}

function liftOutline(l: SculptLift, line: readonly SVec2[] | null): Outline {
  if (l.poly !== undefined) return { segs: outlineSegments(l.poly), closed: true, hw: 0, circle: null };
  if (line !== null) return { segs: lineSegments(line), closed: false, hw: l.line!.width / 2, circle: null };
  return { segs: null, closed: false, hw: 0, circle: l.circle! };
}

function signedDistance(o: Outline, x: number, z: number): number {
  if (o.segs !== null) return o.closed ? outlineSignedDistance(o.segs, x, z) : segmentsDistance(o.segs, x, z) - o.hw;
  const c = o.circle!;
  const dx = x - c.x; const dz = z - c.z;
  return sqrt(dx * dx + dz * dz) - c.r;
}

/** Axis-aligned bounds of a lift's outline. */
function liftBounds(l: SculptLift, line: readonly SVec2[] | null): { x0: number; x1: number; z0: number; z1: number } {
  if (line !== null) {
    let x0 = Infinity; let x1 = -Infinity; let z0 = Infinity; let z1 = -Infinity;
    for (const [x, z] of line) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    const w = l.line!.width / 2;
    return { x0: x0 - w, x1: x1 + w, z0: z0 - w, z1: z1 + w };
  }
  if (l.poly !== undefined) {
    let x0 = Infinity; let x1 = -Infinity; let z0 = Infinity; let z1 = -Infinity;
    for (const [x, z] of l.poly) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    return { x0, x1, z0, z1 };
  }
  const c = l.circle!;
  return { x0: c.x - c.r, x1: c.x + c.r, z0: c.z - c.r, z1: c.z + c.r };
}

// ─── the field pass ──────────────────────────────────────────────────────────

/** The steepest grade a road profile climbs (rise per metre). */
export const ROAD_GRADE = 0.3;
/** Width of the blend from a road's flat bed to the terrain beside it (m). */
const ROAD_SHOULDER: Readonly<Record<SculptRoadKind, number>> = { road: 4.5, lane: 3.5, path: 2.5 };

export interface FieldGrid {
  readonly res: number;
  readonly originX: number;
  readonly originZ: number;
  readonly step: number;
}

/** A bridge: the run of a road's centreline that crosses open water. */
export interface SculptBridge {
  readonly road: string;
  /** the centreline from bank to bank (≈ 2 m apart) … */
  readonly points: readonly SVec2[];
  /** … and the deck height at each (the road profile: the walkable samples under it) */
  readonly ys: readonly number[];
  readonly width: number;
}

export interface SculptResult {
  /** the roads as sampled polylines (what the plan and render draw) */
  readonly roads: readonly { readonly id: string; readonly kind: SculptRoadKind; readonly width: number; readonly points: readonly SVec2[] }[];
  readonly bridges: readonly SculptBridge[];
  /** Cliffed round lifts (authored spires and the scattered outcrops): render dresses each with a faceted rock. */
  readonly crags: readonly SculptCrag[];
  /** Dressed lifts: curtain walls, palisades (sampled crest lines) and towers (one point, width = diameter). */
  readonly structures: readonly SculptStructure[];
}

export interface SculptCrag { readonly x: number; readonly z: number; readonly r: number; readonly h: number }
export interface SculptStructure { readonly kind: 'wall' | 'palisade' | 'tower'; readonly points: readonly SVec2[]; readonly width: number; readonly h: number }

/** Runs a stepped build to its end (the synchronous face of every `…Steps` generator in this package). */
export function finish<T>(steps: Generator<void, T>): T {
  let r = steps.next();
  while (r.done !== true) r = steps.next();
  return r.value;
}

/** Samples per side of the blocks `distanceSteps` culls by. */
const BLOCK = 8;
/** Slack (m) on every culling bound: far above the rounding of these distances (about 1e-12 m), far below a sample. */
const SLACK = 1e-6;

/**
 * Fills `out` (row-major over the grid) with the signed distance to `o` for the samples in [c0, c1] × [r0, r1], but
 * only where the value matters: a sample surely above `hi` gets +Infinity and one surely below `lo` gets −Infinity.
 *
 * The skips are exact because a distance (signed too) changes by at most the length of the step taken: from the value
 * at a block's centre, every sample in the block is within the block's half diagonal `rad`. The same bound says which
 * segments can be the nearest one anywhere in the block (within 2·rad of the centre's nearest), so the rest of the
 * block's samples compare a handful of segments and still find the same minimum. Yields once per row of blocks.
 */
function* distanceSteps(g: FieldGrid, o: Outline, c0: number, c1: number, r0: number, r1: number, lo: number, hi: number, out: Float64Array): Generator<void, void> {
  const n = o.segs?.n ?? 0;
  const work: BlockScratch = { d2: new Float64Array(n), cand: new Int32Array(n), cross: new Float64Array(n * BLOCK), crossN: new Int32Array(BLOCK) };
  for (let row = r0; row <= r1; row += BLOCK) {
    distanceBlocks(g, o, c0, c1, row, Math.min(r1, row + BLOCK - 1), lo, hi, out, work);
    yield;
  }
}

interface BlockScratch { readonly d2: Float64Array; readonly cand: Int32Array; readonly cross: Float64Array; readonly crossN: Int32Array }

/** One row of `distanceSteps` blocks: rows ra … rb (at most `BLOCK` of them). */
function distanceBlocks(g: FieldGrid, o: Outline, c0: number, c1: number, ra: number, rb: number, lo: number, hi: number, out: Float64Array, w: BlockScratch): void {
  const { res, originX, originZ, step } = g;
  const { segs, circle } = o;
  if (segs === null) {
    const c = circle!;
    for (let row = ra; row <= rb; row++) {
      const dz = originZ + row * step - c.z;
      for (let col = c0; col <= c1; col++) {
        const dx = originX + col * step - c.x;
        out[row * res + col] = sqrt(dx * dx + dz * dz) - c.r;
      }
    }
    return;
  }
  const n = segs.n;
  // where each row crosses the outline: a sample is inside when an odd number of crossings lie right of it
  if (o.closed) {
    for (let row = ra; row <= rb; row++) {
      const z = originZ + row * step;
      let m = 0;
      for (let k = 0; k < n; k++) {
        const az = segs.az[k]!;
        if ((az > z) !== (segs.bz[k]! > z)) w.cross[(row - ra) * n + m++] = (segs.dx[k]! * (z - az)) / segs.dz[k]! + segs.ax[k]!;
      }
      w.crossN[row - ra] = m;
    }
  }
  const mid = ((BLOCK - 1) / 2) * step;
  const rad = mid * Math.SQRT2 + SLACK;
  const cz = originZ + ra * step + mid;
  for (let ca = c0; ca <= c1; ca += BLOCK) {
    const cb = Math.min(c1, ca + BLOCK - 1);
    const cx = originX + ca * step + mid;
    let best = Infinity;
    for (let k = 0; k < n; k++) {
      const d2 = segD2(segs, k, cx, cz);
      w.d2[k] = d2;
      if (d2 < best) best = d2;
    }
    const d = sqrt(best);
    // the sign at the centre only matters when no outline crosses the block: then it is any sample's sign
    let far = 0;
    if (!o.closed) far = d - rad > o.hw + hi ? Infinity : d + rad < o.hw + lo ? -Infinity : 0;
    else if (d > rad) {
      const inside = insideOf(w, n, 0, originX + ca * step);
      far = !inside && d - rad > hi ? Infinity : inside && rad - d < lo ? -Infinity : 0;
    }
    if (far !== 0) {
      for (let row = ra; row <= rb; row++) out.fill(far, row * res + ca, row * res + cb + 1);
      continue;
    }
    const reach = d + 2 * rad;
    const reach2 = reach * reach;
    let m = 0;
    for (let k = 0; k < n; k++) if (w.d2[k]! <= reach2) w.cand[m++] = k;
    for (let row = ra; row <= rb; row++) {
      const z = originZ + row * step;
      for (let col = ca; col <= cb; col++) {
        const x = originX + col * step;
        let b2 = Infinity;
        for (let j = 0; j < m; j++) {
          const d2 = segD2(segs, w.cand[j]!, x, z);
          if (d2 < b2) b2 = d2;
        }
        const s = sqrt(b2);
        out[row * res + col] = o.closed ? (insideOf(w, n, row - ra, x) ? -s : s) : s - o.hw;
      }
    }
  }
}

/** Even-odd: an odd number of the row's crossings right of x. */
function insideOf(w: BlockScratch, n: number, r: number, x: number): boolean {
  let inside = false;
  for (let k = 0, m = w.crossN[r]!; k < m; k++) if (x < w.cross[r * n + k]!) inside = !inside;
  return inside;
}

/**
 * The distance field round a stroke (a river's or a road's centreline): for every sample within `reach` of it the
 * smallest distance, and with `prof` the profile height at that nearest point. `touched` lists the samples set, so the
 * caller visits and resets only those.
 */
interface Stroke { readonly d: Float64Array; readonly y: Float64Array; readonly touched: number[] }

/** Segments between two yields of `strokeSteps`. */
const STROKE_SEGS = 48;

function* strokeSteps(g: FieldGrid, s: Segments, reach: number, prof: Float64Array | null, st: Stroke): Generator<void, void> {
  for (let k = 0; k < s.n; k++) {
    strokeSegment(g, s, k, reach, prof, st);
    if (k % STROKE_SEGS === STROKE_SEGS - 1) yield;
  }
}

function strokeSegment(g: FieldGrid, s: Segments, k: number, reach: number, prof: Float64Array | null, st: Stroke): void {
  const { res, originX, originZ, step } = g;
  const { d: near, y: nearY, touched } = st;
  const ax = s.ax[k]!; const az = s.az[k]!; const bx = s.bx[k]!; const bz = s.bz[k]!;
  const dx = s.dx[k]!; const dz = s.dz[k]!; const l2 = s.l2[k]!;
  const p0 = prof !== null ? prof[k]! : 0; const p1 = prof !== null ? prof[k + 1]! : 0;
  const clamp = (c: number): number => (c < 0 ? 0 : c > res - 1 ? res - 1 : c);
  const c0 = clamp(Math.round((Math.min(ax, bx) - reach - originX) / step)); const c1 = clamp(Math.round((Math.max(ax, bx) + reach - originX) / step));
  const r0 = clamp(Math.round((Math.min(az, bz) - reach - originZ) / step)); const r1 = clamp(Math.round((Math.max(az, bz) + reach - originZ) / step));
  for (let row = r0; row <= r1; row++) {
    const z = originZ + row * step;
    for (let col = c0; col <= c1; col++) {
      const x = originX + col * step;
      let t = l2 > 0 ? ((x - ax) * dx + (z - az) * dz) / l2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = ax + dx * t - x; const qz = az + dz * t - z;
      // the distances are compared, not their squares: two squares can round to one distance, and then the first
      // segment keeps the sample (its profile height differs)
      const d = sqrt(qx * qx + qz * qz);
      if (d >= reach) continue;
      const i = row * res + col;
      const prev = near[i]!;
      if (d >= prev) continue;
      if (prev === Infinity) touched.push(i);
      near[i] = d;
      nearY[i] = p0 + (p1 - p0) * t;
    }
  }
}

/** Rows between two yields of the passes that only add or blend. */
const APPLY_ROWS = 16;

/**
 * Applies the sculpt's lifts, hills, water and roads to `raw` (heights, float64, row-major) and marks `water` /
 * `boardwalk`. `jitter(x, z)` is the zone's value noise in [−1, 1] (for ragged outlines).
 * A generator: it yields between small pieces of the work, so a browser can spread it over frames.
 */
export function* applySculptSteps(
  g: FieldGrid,
  raw: Float64Array,
  water: Uint8Array,
  boardwalk: Uint8Array,
  s: ZoneSculpt,
  jitter: (x: number, z: number) => number,
  points: readonly SVec2[] = [],
): Generator<void, SculptResult> {
  const { res, originX, originZ, step } = g;
  const colOf = (x: number): number => Math.round((x - originX) / step);
  const rowOf = (z: number): number => Math.round((z - originZ) / step);
  const clampC = (c: number): number => (c < 0 ? 0 : c > res - 1 ? res - 1 : c);
  const heightAt = (x: number, z: number): number => {
    const c = clampC(colOf(x)); const r = clampC(rowOf(z));
    return raw[r * res + c]!;
  };

  // 1. lifts (additive): plateaus, terraces, basins, mesas, spires: the authored ones, then the scattered outcrops
  const allLifts = [...(s.lifts ?? []), ...placeOutcrops(s, -originX - 16, points)];
  const liftLines = allLifts.map((l) => (l.line !== undefined && l.poly === undefined ? sampleSpline(l.line.points, 2) : null));
  const liftOutlines = allLifts.map((l, li) => liftOutline(l, liftLines[li]!));
  const liftBoxes = allLifts.map((l, li) => liftBounds(l, liftLines[li]!));
  yield;
  /** signed distances of the lift or lake at hand, then the profile heights of the road at hand */
  const scratch = new Float64Array(res * res);
  for (let li = 0; li < allLifts.length; li++) {
    const l = allLifts[li]!;
    const b = liftBoxes[li]!;
    const ragged = l.ragged ?? 0;
    const reach = l.edge + ragged + 1;
    const c0 = clampC(colOf(b.x0 - reach)); const c1 = clampC(colOf(b.x1 + reach));
    const r0 = clampC(rowOf(b.z0 - reach)); const r1 = clampC(rowOf(b.z1 + reach));
    // full height from `edge / 2` inside the outline to nothing `edge / 2` outside: the distance itself only matters
    // in that band (grown by the raggedness, which moves it by at most `ragged`)
    const band = l.edge / 2 + ragged + SLACK;
    yield* distanceSteps(g, liftOutlines[li]!, c0, c1, r0, r1, -band, band, scratch);
    for (let row = r0; row <= r1; row++) {
      liftRow(g, raw, scratch, l, jitter, row, c0, c1);
      if (row % APPLY_ROWS === 0) yield;
    }
  }
  /** True inside a bridged lift's outline grown by its edge (where a road spans level). */
  const spanned = (x: number, z: number): boolean => {
    for (let li = 0; li < allLifts.length; li++) {
      const l = allLifts[li]!;
      if (l.bridged !== true) continue;
      // the outline is nowhere nearer than its box
      const b = liftBoxes[li]!; const pad = l.edge + (l.ragged ?? 0) + SLACK;
      if (x < b.x0 - pad || x > b.x1 + pad || z < b.z0 - pad || z > b.z1 + pad) continue;
      let sd = signedDistance(liftOutlines[li]!, x, z);
      if (l.ragged !== undefined) sd += jitter(x / 9, z / 9) * l.ragged;
      if (sd < l.edge) return true;
    }
    return false;
  };

  // 2. hills: smooth domes
  for (const hl of s.hills ?? []) {
    const c0 = clampC(colOf(hl.x - hl.r)); const c1 = clampC(colOf(hl.x + hl.r));
    const r0 = clampC(rowOf(hl.z - hl.r)); const r1 = clampC(rowOf(hl.z + hl.r));
    for (let row = r0; row <= r1; row++) {
      const z = originZ + row * step;
      for (let col = c0; col <= c1; col++) {
        const x = originX + col * step;
        const dx = x - hl.x; const dz = z - hl.z;
        const d = sqrt(dx * dx + dz * dz);
        if (d >= hl.r) continue;
        raw[row * res + col] = raw[row * res + col]! + hl.h * smooth01(1 - d / hl.r);
      }
      if (row % APPLY_ROWS === 0) yield;
    }
  }

  // 3. road profiles, from the dry terrain (before any water is dug): smoothed, then grade-limited both ways
  const roads = (s.roads ?? []).map((r) => ({ id: r.id, kind: r.kind, width: r.width, points: sampleSpline(r.points, 2) }));
  const profiles = roads.map((r) => {
    const n = r.points.length;
    const h0 = new Float64Array(n);
    const len = new Float64Array(n);
    const skip = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const p = r.points[i]!;
      h0[i] = heightAt(p[0], p[1]);
      if (spanned(p[0], p[1])) skip[i] = 1;
      if (i > 0) {
        const q = r.points[i - 1]!;
        const dx = p[0] - q[0]; const dz = p[1] - q[1];
        len[i] = len[i - 1]! + sqrt(dx * dx + dz * dz);
      }
    }
    // across a bridged lift the profile runs straight from bank to bank
    for (let i = 0; i < n; i++) {
      if (skip[i] === 0) continue;
      let j = i;
      while (j < n && skip[j] === 1) j++;
      const a = i > 0 ? i - 1 : -1; const b = j < n ? j : -1;
      for (let k = i; k < j; k++) {
        if (a >= 0 && b >= 0) h0[k] = h0[a]! + ((h0[b]! - h0[a]!) * (len[k]! - len[a]!)) / Math.max(1e-6, len[b]! - len[a]!);
        else if (a >= 0) h0[k] = h0[a]!;
        else if (b >= 0) h0[k] = h0[b]!;
      }
      i = j;
    }
    // a moving average over ±7 m of path
    const sm = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      let sum = 0; let k = 0;
      for (let j = i; j >= 0 && len[i]! - len[j]! <= 7; j--) { sum += h0[j]!; k++; }
      for (let j = i + 1; j < n && len[j]! - len[i]! <= 7; j++) { sum += h0[j]!; k++; }
      sm[i] = sum / k;
    }
    for (let i = 1; i < n; i++) {
      const lim = (len[i]! - len[i - 1]!) * ROAD_GRADE;
      if (sm[i]! > sm[i - 1]! + lim) sm[i] = sm[i - 1]! + lim;
      if (sm[i]! < sm[i - 1]! - lim) sm[i] = sm[i - 1]! - lim;
    }
    for (let i = n - 2; i >= 0; i--) {
      const lim = (len[i + 1]! - len[i]!) * ROAD_GRADE;
      if (sm[i]! > sm[i + 1]! + lim) sm[i] = sm[i + 1]! + lim;
      if (sm[i]! < sm[i + 1]! - lim) sm[i] = sm[i + 1]! - lim;
    }
    return sm;
  });
  yield;

  // 4. lakes: dug to one level (the lowest dry point of the outline), open water inside, a shore blend outside
  for (const lk of s.lakes ?? []) {
    let lvl = Infinity;
    for (let i = 0, j = lk.poly.length - 1; i < lk.poly.length; j = i++) {
      const a = lk.poly[i]!; const b = lk.poly[j]!;
      const dx = b[0] - a[0]; const dz = b[1] - a[1];
      const n = Math.max(1, Math.ceil(sqrt(dx * dx + dz * dz) / 2));
      for (let k = 0; k < n; k++) {
        const x = a[0] + (dx * k) / n; const z = a[1] + (dz * k) / n;
        if (Math.abs(x) > -originX || Math.abs(z) > -originZ) continue;
        const y = heightAt(x, z);
        if (y < lvl) lvl = y;
      }
    }
    if (lvl === Infinity) lvl = 0;
    lvl -= 0.25;
    const shore = lk.shore ?? 6;
    let x0 = Infinity; let x1 = -Infinity; let z0 = Infinity; let z1 = -Infinity;
    for (const [x, z] of lk.poly) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    const ragged = lk.ragged ?? 0;
    const reach = shore + ragged + 1;
    const c0 = clampC(colOf(x0 - reach)); const c1 = clampC(colOf(x1 + reach));
    const r0 = clampC(rowOf(z0 - reach)); const r1 = clampC(rowOf(z1 + reach));
    // the bed is level from 7 m inside the outline, and nothing changes past the shore
    yield* distanceSteps(g, { segs: outlineSegments(lk.poly), closed: true, hw: 0, circle: null }, c0, c1, r0, r1, -(7 + ragged + SLACK), shore + ragged + SLACK, scratch);
    for (let row = r0; row <= r1; row++) {
      lakeRow(g, raw, water, scratch, lk, lvl, shore, jitter, row, c0, c1);
      if (row % APPLY_ROWS === 0) yield;
    }
  }

  const stroke: Stroke = { d: new Float64Array(res * res).fill(Infinity), y: scratch, touched: [] };

  // 5. rivers: one flat level per river (the lowest point of its course), banks blended down to it
  for (const rv of s.rivers ?? []) {
    const pts = sampleSpline(rv.points, 2);
    let lvl = Infinity;
    for (const [x, z] of pts) {
      if (Math.abs(x) > -originX - 1 || Math.abs(z) > -originZ - 1) continue;
      const y = heightAt(x, z);
      if (y < lvl) lvl = y;
    }
    if (lvl === Infinity) lvl = 0;
    lvl -= 0.35;
    const hw = rv.width / 2;
    const bank = rv.bank ?? 3;
    const reach = hw + bank + 1;
    yield* strokeSteps(g, lineSegments(pts), reach, null, stroke);
    blendRiver(raw, water, stroke, rv, lvl, bank);
    yield;
  }

  // 6. roads: flatten to the profile; over water the road's own width becomes a bridge deck
  const bridges: SculptBridge[] = [];
  for (let ri = 0; ri < roads.length; ri++) {
    const r = roads[ri]!;
    const prof = profiles[ri]!;
    const hw = r.width / 2;
    const shoulder = ROAD_SHOULDER[r.kind];
    const reach = hw + 0.5 + shoulder;
    yield* strokeSteps(g, lineSegments(r.points), reach, prof, stroke);
    blendRoad(raw, water, boardwalk, stroke, hw, shoulder);
    // the bridges: runs of the centreline over water
    let start = -1;
    for (let k = 0; k <= r.points.length; k++) {
      const p = r.points[Math.min(k, r.points.length - 1)]!;
      const c = colOf(p[0]); const rr = rowOf(p[1]);
      const wet = k < r.points.length && c >= 0 && rr >= 0 && c < res && rr < res && water[rr * res + c] === 1;
      if (wet && start < 0) start = k;
      if (!wet && start >= 0) {
        const i0 = Math.max(0, start - 1); const i1 = Math.min(r.points.length - 1, k);
        const pts: SVec2[] = []; const ys: number[] = [];
        for (let j = i0; j <= i1; j++) { pts.push(r.points[j]!); ys.push(Math.round(prof[j]! * 64) / 64); }
        bridges.push({ road: r.id, points: pts, ys, width: r.width + 0.6 });
        start = -1;
      }
    }
    yield;
  }

  const crags: SculptCrag[] = [];
  const structures: SculptStructure[] = [];
  allLifts.forEach((l, li) => {
    if (l.dress === 'tower' && l.circle !== undefined) structures.push({ kind: 'tower', points: [[l.circle.x, l.circle.z]], width: l.circle.r * 2, h: l.h });
    else if ((l.dress === 'wall' || l.dress === 'palisade') && liftLines[li] !== null) structures.push({ kind: l.dress, points: sampleSpline(l.line!.points, 1.6), width: l.line!.width, h: l.h });
    else if (l.circle !== undefined && l.h > 0 && l.edge < 1.4 * l.h) crags.push({ x: l.circle.x, z: l.circle.z, r: l.circle.r, h: l.h });
  });
  return { roads, bridges, crags, structures };
}

/** One row of a lift: height added by the signed distances in `dist` (±Infinity = surely all or nothing of it). */
function liftRow(g: FieldGrid, raw: Float64Array, dist: Float64Array, l: SculptLift, jitter: (x: number, z: number) => number, row: number, c0: number, c1: number): void {
  const { res, originX, originZ, step } = g;
  const z = originZ + row * step;
  const half = l.edge / 2;
  const out = half + (l.ragged ?? 0) + SLACK;
  for (let i = row * res + c0, col = c0; col <= c1; i++, col++) {
    let sd = dist[i]!;
    if (sd > out) continue;
    if (l.ragged !== undefined && sd !== -Infinity) sd += jitter((originX + col * step) / 9, z / 9) * l.ragged;
    const t = smooth01((half - sd) / l.edge);
    if (t > 0) raw[i] = raw[i]! + l.h * t;
  }
}

/** A river's bed and banks, from its stroke (which is cleared again). Each sample is blended on its own: any order will do. */
function blendRiver(raw: Float64Array, water: Uint8Array, st: Stroke, rv: SculptRiver, lvl: number, bank: number): void {
  const hw = rv.width / 2;
  for (const i of st.touched) {
    const d = st.d[i]!;
    st.d[i] = Infinity;
    if (d < hw) {
      const u = d / hw;
      raw[i] = lvl + 0.3 - (rv.depth + 0.3) * (1 - u * u);
      if (u < 0.92) water[i] = 1;
    } else if (d < hw + bank) {
      const t = smooth01((d - hw) / bank);
      const beach = lvl + 0.3;
      raw[i] = beach + (raw[i]! - beach) * t;
    }
  }
  st.touched.length = 0;
}

/** A road's bed and shoulders, from its stroke (which is cleared again). */
function blendRoad(raw: Float64Array, water: Uint8Array, boardwalk: Uint8Array, st: Stroke, hw: number, shoulder: number): void {
  for (const i of st.touched) {
    const d = st.d[i]!; const y = st.y[i]!;
    st.d[i] = Infinity;
    if (water[i] === 1) {
      // open water beside a bridge keeps its bed; the deck itself is walkable water
      if (d <= hw + 0.25) { raw[i] = y; boardwalk[i] = 1; }
      continue;
    }
    const t = smooth01((d - hw - 0.5) / shoulder);
    raw[i] = y + (raw[i]! - y) * t;
  }
  st.touched.length = 0;
}

/** One row of a lake: the bed inside, the shore blend outside. */
function lakeRow(g: FieldGrid, raw: Float64Array, water: Uint8Array, dist: Float64Array, lk: SculptLake, lvl: number, shore: number, jitter: (x: number, z: number) => number, row: number, c0: number, c1: number): void {
  const { res, originX, originZ, step } = g;
  const z = originZ + row * step;
  for (let i = row * res + c0, col = c0; col <= c1; i++, col++) {
    let sd = dist[i]!;
    if (sd === Infinity) continue;
    if (lk.ragged !== undefined && sd !== -Infinity) sd += jitter((originX + col * step) / 9 + 31, z / 9 + 17) * lk.ragged;
    if (sd < 0) {
      // the bed falls over the first 7 m inside the outline
      raw[i] = lvl + 0.3 - (lk.depth + 0.3) * smooth01(-sd / 7);
      if (sd < -0.75) water[i] = 1;
    } else if (sd < shore) {
      const t = smooth01(sd / shore);
      const beach = lvl + 0.3;
      raw[i] = beach + (raw[i]! - beach) * t;
    }
  }
}

/** A small deterministic generator (xorshift32 over an integer seed): outcrop placement only. */
function xorshift(seed: number): () => number {
  let x = (seed | 0) || 0x9e3779b9;
  return () => {
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
    return (x >>> 0) / 4294967296;
  };
}

/** A centreline with its box: nothing farther from the box than `lim` is within `lim` of the line. */
function strokeLine(pts: readonly SVec2[], w: number): { readonly segs: Segments; readonly w: number; readonly x0: number; readonly x1: number; readonly z0: number; readonly z1: number } {
  let x0 = Infinity; let x1 = -Infinity; let z0 = Infinity; let z1 = -Infinity;
  for (const [x, z] of pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  return { segs: lineSegments(pts), w, x0, x1, z0, z1 };
}

/** The sculpt's outcrops as circle lifts, clear of its roads, rivers, lakes, the authored points and each other. */
export function placeOutcrops(s: ZoneSculpt, ih: number, points: readonly SVec2[]): SculptLift[] {
  const out: SculptLift[] = [];
  if (s.outcrops === undefined) return out;
  const lines = [...(s.roads ?? []).map((r) => strokeLine(sampleSpline(r.points, 3), r.width / 2)), ...(s.rivers ?? []).map((r) => strokeLine(sampleSpline(r.points, 3), r.width / 2))];
  const lakes = (s.lakes ?? []).map((lk) => outlineSegments(lk.poly));
  const placed: { x: number; z: number; r: number }[] = [];
  for (const o of s.outcrops) {
    const rnd = xorshift(o.seed);
    const a = o.area ?? { x0: -ih, x1: ih, z0: -ih, z1: ih };
    let made = 0;
    for (let attempt = 0; attempt < o.n * 40 && made < o.n; attempt++) {
      const r = o.r[0] + rnd() * (o.r[1] - o.r[0]);
      const h = o.h[0] + rnd() * (o.h[1] - o.h[0]);
      const x = Math.round((a.x0 + r + rnd() * (a.x1 - a.x0 - 2 * r)) * 4) / 4;
      const z = Math.round((a.z0 + r + rnd() * (a.z1 - a.z0 - 2 * r)) * 4) / 4;
      if (Math.abs(x) > ih - r - 2 || Math.abs(z) > ih - r - 2) continue;
      if (o.ring !== undefined) { const d = Math.sqrt(x * x + z * z); if (d < o.ring[0] + r || d > o.ring[1] - r) continue; }
      if (o.axes !== undefined && (Math.abs(x) < o.axes + r || Math.abs(z) < o.axes + r)) continue;
      let ok = true;
      for (const [px, pz] of points) if ((px - x) * (px - x) + (pz - z) * (pz - z) < (r + 10) * (r + 10)) { ok = false; break; }
      for (let k = 0; ok && k < lines.length; k++) {
        const ln = lines[k]!;
        const lim = r + ln.w + 6;
        if (x < ln.x0 - lim - SLACK || x > ln.x1 + lim + SLACK || z < ln.z0 - lim - SLACK || z > ln.z1 + lim + SLACK) continue;
        for (let i = 0; i < ln.segs.n; i++) if (sqrt(segD2(ln.segs, i, x, z)) < lim) { ok = false; break; }
      }
      for (const lk of lakes) if (ok && outlineSignedDistance(lk, x, z) < r + 6) ok = false;
      for (const l of s.lifts ?? []) if (ok && l.circle !== undefined && Math.sqrt((l.circle.x - x) ** 2 + (l.circle.z - z) ** 2) < l.circle.r + r + 6) ok = false;
      for (const q of placed) if (ok && (q.x - x) * (q.x - x) + (q.z - z) * (q.z - z) < (q.r + r + 6) * (q.r + r + 6)) ok = false;
      if (s.setPiece !== undefined && ok && (s.setPiece.x - x) ** 2 + (s.setPiece.z - z) ** 2 < (r + 18) * (r + 18)) ok = false;
      if (!ok) continue;
      placed.push({ x, z, r });
      out.push({ circle: { x, z, r }, h: Math.round(h * 64) / 64, edge: Math.max(0.6, h * (o.edge ?? 0.7)), ragged: o.ragged ?? Math.min(2, r * 0.35) });
      made++;
    }
  }
  return out;
}

/** Field extents by zone kind (the sculpt data's sanity checks). */
export function sculptHalf(kind: ZoneKind): number {
  return kind === 'town' ? 80 : kind === 'route' ? 120 : 100;
}
