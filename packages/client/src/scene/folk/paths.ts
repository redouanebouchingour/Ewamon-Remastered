/**
 * Where townsfolk can go (client IMPLEMENTATION-NOTES "Towns that live"): a small walking graph of one zone, made once when the zone loads
 * from content's zone plan (its roads, its square, the paths to the doors) and checked against the ground the player walks on
 * (`passable`, the prediction collider): no node and no way between two nodes crosses a wall, a prop, water, a gate or somebody who stands there.
 * A route is a Dijkstra over about a hundred nodes on arrays of this map's own: no allocation.
 *
 * Pure: no three, no renderer.
 */

export interface PlanLike {
  readonly half: number;
  readonly plaza: { readonly x: number; readonly z: number; readonly r: number } | null;
  readonly roads: readonly { readonly width: number; readonly points: readonly (readonly [number, number])[] }[];
  readonly doorPaths: readonly { readonly width: number; readonly points: readonly (readonly [number, number])[] }[];
  readonly doors: readonly { readonly building: string; readonly door: { readonly x: number; readonly z: number; readonly nx: number; readonly nz: number } }[];
  readonly buildings: readonly { readonly id: string; readonly kind: string }[];
  readonly props: readonly { readonly kind: string; readonly x: number; readonly z: number; readonly yaw: number }[];
  readonly grassPatches: readonly { readonly x: number; readonly z: number; readonly rx: number; readonly rz: number; readonly yaw: number }[];
  readonly setPiece: { readonly x: number; readonly z: number };
}
export type Passable = (x: number, z: number) => boolean;

/** A door somebody lives behind. */
export interface FolkDoor { readonly node: number; readonly x: number; readonly z: number; /** past the threshold, out of sight */ readonly ix: number; readonly iz: number; /** facing out */ readonly yaw: number }
/** One place on a bench: where one stands before it, and where the feet's root is when seated. */
export interface FolkSeat { readonly node: number; readonly fx: number; readonly fz: number; readonly x: number; readonly z: number; readonly yaw: number }
/** A spot worth standing at, and what it looks at. */
export interface FolkSpot { readonly node: number; readonly yaw: number }

export const FOLK_PATHS = Object.freeze({
  /** between road nodes (m), a way's longest leg (m), at most this many ways per node */
  stepM: 3.4, reachM: 7.5, ways: 7,
  /** nodes keep this far from people who stand about, doors to other places and the like (m); a way between two nodes a little less */
  clearM: 1.7, clearWayM: 1.05,
  /** … and this far from the playable edge, where the next zone begins (m) */
  edgeM: 26,
  /** a bench: how far before its middle one stands, and sits (m), and how far each sits from its middle */
  benchFrontM: 1.25, benchRootM: 0.36, benchSideM: 0.42,
  maxNodes: 170, maxRoute: 48,
});

export interface FolkMap {
  readonly n: number;
  readonly x: Float32Array;
  readonly z: Float32Array;
  /** `ways` slots per node: the neighbour (−1 none) and what the way costs */
  readonly to: Int16Array;
  readonly cost: Float32Array;
  readonly doors: readonly FolkDoor[];
  readonly seats: readonly FolkSeat[];
  readonly looks: readonly FolkSpot[];
  /** where a broom is wanted: before the doors and on the square */
  readonly sweeps: readonly FolkSpot[];
  /** nodes with room for two to talk */
  readonly meets: readonly number[];
}

/** Props people stop to look at. */
const SIGHTS: ReadonlySet<string> = new Set(['stall', 'well', 'planter', 'flower_patch', 'garden', 'sign', 'cart', 'campfire', 'tent']);

export function buildFolkMap(plan: PlanLike, passable: Passable, standing: readonly { readonly x: number; readonly z: number }[]): FolkMap | null {
  const P = FOLK_PATHS;
  const xs: number[] = []; const zs: number[] = [];
  const lim = plan.half - P.edgeM;
  const inGrass = (x: number, z: number): boolean => plan.grassPatches.some((e) => {
    const c = Math.cos(e.yaw); const s = Math.sin(e.yaw); const dx = x - e.x; const dz = z - e.z;
    const u = (c * dx - s * dz) / (e.rx + 0.4); const v = (s * dx + c * dz) / (e.rz + 0.4);
    return u * u + v * v < 1;
  });
  const free = (x: number, z: number): boolean => passable(x, z) && passable(x + 0.3, z) && passable(x - 0.3, z) && passable(x, z + 0.3) && passable(x, z - 0.3);
  const crowded = (x: number, z: number, r: number): boolean => standing.some((s) => (s.x - x) ** 2 + (s.z - z) ** 2 < r * r);
  const add = (x: number, z: number, near = 1.5): number => {
    if (Math.abs(x) > lim || Math.abs(z) > lim || xs.length >= P.maxNodes) return -1;
    for (let i = 0; i < xs.length; i++) if ((xs[i]! - x) ** 2 + (zs[i]! - z) ** 2 < near * near) return i;
    if (!free(x, z) || crowded(x, z, P.clearM) || inGrass(x, z)) return -1;
    xs.push(x); zs.push(z);
    return xs.length - 1;
  };

  // the doors first (they must be there), then the square, then the roads, now left and now right of their middle
  const lived = new Set(plan.buildings.filter((b) => b.kind === 'house' || b.kind === 'shop').map((b) => b.id));
  const doors: FolkDoor[] = [];
  for (const d of plan.doors) {
    if (!lived.has(d.building)) continue;
    const { x, z, nx, nz } = d.door;
    for (const out of [1.3, 1.7, 2.2]) {
      const node = add(x + nx * out, z + nz * out, 0.4);
      if (node < 0) continue;
      doors.push({ node, x, z, ix: x - nx * 0.8, iz: z - nz * 0.8, yaw: Math.atan2(nx, nz) });
      break;
    }
  }
  if (plan.plaza !== null) {
    const { x, z, r } = plan.plaza;
    for (const [k, count] of [[0.32, 6], [0.62, 10], [0.88, 14]] as const) for (let i = 0; i < count; i++) {
      const a = ((i + (k > 0.5 ? 0.5 : 0)) / count) * Math.PI * 2;
      add(x + Math.sin(a) * r * k, z + Math.cos(a) * r * k);
    }
  }
  for (const [list, wide] of [[plan.doorPaths, false], [plan.roads, true]] as const) for (const road of list) {
    let left = 0; let side = 1;
    for (let i = 1; i < road.points.length; i++) {
      const [ax, az] = road.points[i - 1]!; const [bx, bz] = road.points[i]!;
      const l = Math.hypot(bx - ax, bz - az); if (l < 1e-6) continue;
      for (let at = left; at < l; at += P.stepM) {
        const off = wide ? side * Math.min(1.1, road.width * 0.26) : 0; side = -side;
        const x = ax + ((bx - ax) * at) / l - ((bz - az) / l) * off; const z = az + ((bz - az) * at) / l + ((bx - ax) / l) * off;
        if (add(x, z) < 0 && off !== 0) add(x + ((bz - az) / l) * off, z - ((bx - ax) / l) * off);
      }
      left = (((left - l) % P.stepM) + P.stepM) % P.stepM;
    }
  }
  if (xs.length < 4) return null;

  // the ways: straight lines over free ground, the nearest few of each node, dearer off the paved
  const paved = (x: number, z: number): boolean => {
    if (plan.plaza !== null && (x - plan.plaza.x) ** 2 + (z - plan.plaza.z) ** 2 < plan.plaza.r ** 2) return true;
    for (const list of [plan.roads, plan.doorPaths]) for (const r of list) for (let i = 1; i < r.points.length; i++) if (segDist(r.points[i - 1]!, r.points[i]!, x, z) < r.width / 2 + 0.3) return true;
    return false;
  };
  const clear = (ax: number, az: number, bx: number, bz: number): boolean => {
    const l = Math.hypot(bx - ax, bz - az); const k = Math.max(1, Math.ceil(l / 0.3)); const w = 0.2 / l; const sx = (az - bz) * w; const sz = (bx - ax) * w;
    for (let i = 0; i <= k; i++) {
      const x = ax + ((bx - ax) * i) / k; const z = az + ((bz - az) * i) / k;
      if (!passable(x + sx, z + sz) || !passable(x - sx, z - sz)) return false;
    }
    for (const s of standing) if (segDist([ax, az], [bx, bz], s.x, s.z) < P.clearWayM) return false;
    return true;
  };
  const n = xs.length;
  const links: Map<number, number>[] = Array.from({ length: n }, () => new Map<number, number>());
  for (let i = 0; i < n; i++) {
    const near: [number, number][] = [];
    for (let j = 0; j < n; j++) { const d = Math.hypot(xs[j]! - xs[i]!, zs[j]! - zs[i]!); if (j !== i && d <= P.reachM) near.push([d, j]); }
    near.sort((a, b) => a[0] - b[0]);
    let got = 0;
    for (const [d, j] of near) {
      if (got >= 5) break;
      if (links[i]!.has(j)) { got++; continue; }
      if (!clear(xs[i]!, zs[i]!, xs[j]!, zs[j]!)) continue;
      const c = d * (paved((xs[i]! + xs[j]!) / 2, (zs[i]! + zs[j]!) / 2) ? 1 : 1.9);
      links[i]!.set(j, c); links[j]!.set(i, c); got++;
    }
  }
  // the largest connected piece; whoever stands outside it is left out
  const piece = new Int16Array(n).fill(-1); let best = 0; let bestN = 0; let pieces = 0;
  for (let i = 0; i < n; i++) {
    if (piece[i]! >= 0) continue;
    const q = [i]; piece[i] = pieces; let c = 0;
    while (q.length > 0) { const a = q.pop()!; c++; for (const b of links[a]!.keys()) if (piece[b]! < 0) { piece[b] = pieces; q.push(b); } }
    if (c > bestN) { bestN = c; best = pieces; }
    pieces++;
  }
  if (bestN < 4) return null;
  const place = new Int16Array(n).fill(-1); let m = 0;
  for (let i = 0; i < n; i++) if (piece[i] === best) place[i] = m++;
  const x = new Float32Array(m); const z = new Float32Array(m); const to = new Int16Array(m * P.ways).fill(-1); const cost = new Float32Array(m * P.ways);
  for (let i = 0; i < n; i++) {
    const a = place[i]!; if (a < 0) continue;
    x[a] = xs[i]!; z[a] = zs[i]!;
  }
  // both ends keep a way or neither does
  const deg = new Int16Array(m);
  const pairs: [number, number, number][] = [];
  for (let i = 0; i < n; i++) for (const [j, c] of links[i]!) if (j > i && place[i]! >= 0) pairs.push([c, place[i]!, place[j]!]);
  pairs.sort((a, b) => a[0] - b[0]);
  for (const [c, a, b] of pairs) {
    if (deg[a]! >= P.ways || deg[b]! >= P.ways) continue;
    to[a * P.ways + deg[a]!] = b; cost[a * P.ways + deg[a]!++] = c; to[b * P.ways + deg[b]!] = a; cost[b * P.ways + deg[b]!++] = c;
  }

  const nearest = (px: number, pz: number, r: number): number => { let k = -1; let d2 = r * r; for (let i = 0; i < m; i++) { const d = (x[i]! - px) ** 2 + (z[i]! - pz) ** 2; if (d < d2) { d2 = d; k = i; } } return k; };
  const homes = doors.filter((d) => place[d.node]! >= 0).map((d) => ({ ...d, node: place[d.node]! }));
  const seats: FolkSeat[] = [];
  for (const b of plan.props) {
    if (b.kind !== 'bench') continue;
    // its front is its own +z
    const fx = Math.sin(b.yaw); const fz = Math.cos(b.yaw);
    for (const s of [1, -1]) {
      const sx = b.x + fz * s * P.benchSideM; const sz = b.z - fx * s * P.benchSideM;
      const gx = sx + fx * P.benchFrontM; const gz = sz + fz * P.benchFrontM;
      if (!passable(gx, gz) || crowded(gx, gz, 0.8)) continue;
      let node = -1;
      for (let i = 0; i < m; i++) { const d = Math.hypot(x[i]! - gx, z[i]! - gz); if (d < 6 && (node < 0 || d < Math.hypot(x[node]! - gx, z[node]! - gz)) && clear(x[i]!, z[i]!, gx, gz)) node = i; }
      if (node >= 0) seats.push({ node, fx: gx, fz: gz, x: sx + fx * P.benchRootM, z: sz + fz * P.benchRootM, yaw: Math.atan2(fx, fz) });
    }
  }
  const looks: FolkSpot[] = [];
  for (const q of [...plan.props.filter((s) => SIGHTS.has(s.kind)), plan.setPiece]) {
    const node = nearest(q.x, q.z, 'kind' in q ? 4.5 : 14);
    if (node >= 0 && !looks.some((l) => l.node === node)) looks.push({ node, yaw: Math.atan2(q.x - x[node]!, q.z - z[node]!) });
  }
  const sweeps: FolkSpot[] = homes.map((d) => ({ node: d.node, yaw: d.yaw + 1.2 }));
  if (plan.plaza !== null) for (let i = 0; i < m; i++) if ((x[i]! - plan.plaza.x) ** 2 + (z[i]! - plan.plaza.z) ** 2 < (plan.plaza.r * 0.7) ** 2 && i % 3 === 0) sweeps.push({ node: i, yaw: i });
  const meets: number[] = [];
  for (let i = 0; i < m; i++) if (deg[i]! >= 3 && free(x[i]! + 0.62, z[i]!) && free(x[i]! - 0.62, z[i]!) && !homes.some((d) => d.node === i)) meets.push(i);
  return { n: m, x, z, to, cost, doors: homes, seats, looks, sweeps, meets };
}

function segDist(a: readonly [number, number], b: readonly [number, number], x: number, z: number): number {
  const dx = b[0] - a[0]; const dz = b[1] - a[1]; const l2 = dx * dx + dz * dz;
  const t = l2 < 1e-9 ? 0 : Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
  return Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z);
}

const _d = new Float32Array(FOLK_PATHS.maxNodes);
const _from = new Int16Array(FOLK_PATHS.maxNodes);
const _done = new Uint8Array(FOLK_PATHS.maxNodes);

/** The nodes from `a` (left out) to `b` into `out`; returns how many, −1 when there is no way or it is too long. No allocation. */
export function route(m: FolkMap, a: number, b: number, out: Int16Array): number {
  if (a === b) return 0;
  _d.fill(Number.POSITIVE_INFINITY, 0, m.n); _from.fill(-1, 0, m.n); _done.fill(0, 0, m.n);
  _d[b] = 0;
  // from the goal back, so the list comes out in walking order
  for (let k = 0; k < m.n; k++) {
    let i = -1;
    for (let q = 0; q < m.n; q++) if (_done[q] === 0 && _d[q]! < (i < 0 ? Number.POSITIVE_INFINITY : _d[i]!)) i = q;
    if (i < 0 || i === a) break;
    _done[i] = 1;
    for (let s = i * FOLK_PATHS.ways; s < (i + 1) * FOLK_PATHS.ways; s++) {
      const j = m.to[s]!; if (j < 0) break;
      const c = _d[i]! + m.cost[s]!;
      if (c < _d[j]!) { _d[j] = c; _from[j] = i; }
    }
  }
  if (_from[a]! < 0) return -1;
  let c = 0;
  for (let i = _from[a]!; i >= 0; i = _from[i]!) { if (c >= out.length) return -1; out[c++] = i; if (i === b) break; }
  return c;
}

/** The node nearest (x, z); −1 for an empty map. */
export function nearestNode(m: FolkMap, x: number, z: number): number {
  let k = -1; let d2 = Number.POSITIVE_INFINITY;
  for (let i = 0; i < m.n; i++) { const d = (m.x[i]! - x) ** 2 + (m.z[i]! - z) ** 2; if (d < d2) { d2 = d; k = i; } }
  return k;
}
