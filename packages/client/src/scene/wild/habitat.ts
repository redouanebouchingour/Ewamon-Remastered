/**
 * Where wild Ewamon can live in a zone (client IMPLEMENTATION-NOTES "Wild lives"): open ground a little off the road, where somebody on it sees
 * them; places to drink; trees to hide behind and to stand under. Read once from content's plan and the ground the player walks on, a few
 * rows of the map a frame (`HabitatScan`), so that nobody waits for it. Pure.
 */
import type { Passable } from '../folk/paths';

export interface HabitatPlan {
  readonly half: number;
  readonly roads: readonly { readonly width: number; readonly points: readonly (readonly [number, number])[] }[];
  readonly grassPatches: readonly { readonly x: number; readonly z: number; readonly rx: number; readonly rz: number; readonly yaw: number }[];
  readonly solids: readonly { readonly source: string; readonly shape: { readonly kind: 'rect' | 'circle'; readonly x: number; readonly z: number; readonly r?: number } }[];
}

export interface Meadow { readonly x: number; readonly z: number; /** metres to the nearest road's middle, and to the main road's */ readonly road: number; readonly main: number }
/** A place on the bank, and the way the water lies. */
export interface Shore { readonly x: number; readonly z: number; readonly yaw: number }
export interface Tree { readonly x: number; readonly z: number; readonly r: number; readonly road: number; readonly main: number }
/** A straight enough bit of road that a line of creatures can cross, or follow: its middle and its heading. */
export interface Stretch { readonly x: number; readonly z: number; readonly yaw: number; readonly width: number }

export interface Habitat { readonly meadows: readonly Meadow[]; readonly shores: readonly Shore[]; readonly trees: readonly Tree[]; readonly road: readonly Stretch[]; /** the main road's middle, point by point */ readonly line: readonly (readonly [number, number])[]; /** somebody small can walk straight from a to b */ clear(ax: number, az: number, bx: number, bz: number): boolean }

export const HABITAT = Object.freeze({
  /** grid (m), the open ring a meadow needs (m), its distance from the road (m), from people and things that stand there (m), from the zone's edge */
  gridM: 4, openM: [2.6, 5] as const, roadM: [5.6, 19] as const, clearM: 7, edgeM: 24,
  /** meadows and shores keep this far from each other (m) */
  meadowGapM: 9, shoreGapM: 6,
  /** read a frame: rows of the grid, then this many trees */
  rowsPerStep: 1, treesPerStep: 40,
});

export class HabitatScan {
  private row = 0;
  private readonly n: number;
  private readonly meadows: Meadow[] = [];
  private readonly shores: Shore[] = [];
  private readonly trees: Tree[] = []; private tree = 0;
  private readonly segs: number[] = [];
  /** how many of `segs` are the main road's */
  private mainSegs = 0;
  done: Habitat | null = null;

  constructor(private readonly plan: HabitatPlan, private readonly passable: Passable, private readonly onWater: Passable, private readonly standing: readonly { readonly x: number; readonly z: number }[]) {
    this.n = Math.floor((plan.half * 2 - HABITAT.edgeM * 2) / HABITAT.gridM) + 1;
    plan.roads.forEach((r, k) => { for (let i = 1; i < r.points.length; i++) { const a = r.points[i - 1]!; const b = r.points[i]!; this.segs.push(a[0], a[1], b[0], b[1]); } if (k === 0) this.mainSegs = this.segs.length; });
  }

  /** A few rows; true when all is read. */
  step(rows: number = HABITAT.rowsPerStep): boolean {
    if (this.done !== null) return true;
    const H = HABITAT; const lim = this.plan.half - H.edgeM;
    for (let k = 0; k < rows && this.row < this.n; k++, this.row++) {
      const z = -lim + this.row * H.gridM;
      for (let c = 0; c < this.n; c++) {
        const x = -lim + c * H.gridM;
        if (!this.passable(x, z)) continue;
        this.shore(x, z);
        const road = this.roadM(x, z);
        if (road < H.roadM[0] || road > H.roadM[1]) continue;
        if (!apart(this.meadows, x, z, H.meadowGapM) || !apart(this.standing, x, z, H.clearM) || this.inGrass(x, z, 1.5) || !this.open(x, z)) continue;
        this.meadows.push({ x, z, road, main: this.roadM(x, z, this.mainSegs) });
      }
    }
    if (this.row < this.n) return false;
    if (this.tree < this.plan.solids.length) { this.readTrees(rows * H.treesPerStep); return false; }
    this.done = { meadows: this.meadows, shores: this.shores, trees: this.trees, road: this.stretches(), line: this.plan.roads[0]?.points ?? [], clear: (ax, az, bx, bz) => clearWay(this.passable, this.onWater, ax, az, bx, bz) };
    return true;
  }

  private shore(x: number, z: number): void {
    if (!apart(this.shores, x, z, HABITAT.shoreGapM)) return;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      for (let d = 0.8; d <= HABITAT.gridM; d += 0.4) {
        const ax = x + Math.sin(a) * d; const az = z + Math.cos(a) * d;
        if (this.onWater(ax, az)) {
          const bx = x + Math.sin(a) * Math.max(0, d - 0.75); const bz = z + Math.cos(a) * Math.max(0, d - 0.75);
          // a bank wide enough for a few to stand beside each other
          const sx = Math.cos(a) * 1.1; const sz = -Math.sin(a) * 1.1;
          if (this.passable(bx, bz) && this.passable(bx + sx, bz + sz) && this.passable(bx - sx, bz - sz) && !this.inGrass(bx, bz, 0) && apart(this.standing, bx, bz, 4)) this.shores.push({ x: bx, z: bz, yaw: a });
          return;
        }
        if (!this.passable(ax, az)) break;
      }
    }
  }

  private open(x: number, z: number): boolean {
    let miss = 0;
    for (const r of HABITAT.openM) for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + (r > 3 ? 0.39 : 0);
      const px = x + Math.sin(a) * r; const pz = z + Math.cos(a) * r;
      if (!this.passable(px, pz) || this.onWater(px, pz)) { if (r < 3 || ++miss > 2) return false; }
    }
    return true;
  }

  private readTrees(count: number): void {
    for (let k = 0; k < count && this.tree < this.plan.solids.length; this.tree++) {
      const s = this.plan.solids[this.tree]!;
      if ((s.source !== 'tree' && s.source !== 'willow') || s.shape.kind !== 'circle') continue;
      k++;
      const { x, z } = s.shape; const r = s.shape.r ?? 0.4;
      const road = this.roadM(x, z);
      if (road > 26 || road < 3 || this.inGrass(x, z, 0)) continue;
      // room to stand on every side of it
      let free = 0;
      for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; if (this.passable(x + Math.sin(a) * (r + 0.9), z + Math.cos(a) * (r + 0.9))) free++; }
      if (free >= 5) this.trees.push({ x, z, r, road, main: this.roadM(x, z, this.mainSegs) });
    }
  }

  private stretches(): Stretch[] {
    const out: Stretch[] = []; const main = this.plan.roads[0];
    if (main === undefined) return out;
    const lim = this.plan.half - 34; const p = main.points; let since = 99;
    for (let i = 2; i < p.length - 2; i++) {
      since += Math.hypot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1]);
      if (since < 7 || Math.abs(p[i]![0]) > lim || Math.abs(p[i]![1]) > lim) continue;
      const yaw = Math.atan2(p[i + 2]![0] - p[i - 2]![0], p[i + 2]![1] - p[i - 2]![1]);
      const [x, z] = p[i]!; const sx = Math.cos(yaw); const sz = -Math.sin(yaw);
      // open on both sides, so that somebody can come out of one and go into the other
      let ok = apart(this.standing, x, z, 6);
      for (let d = -9; d <= 9 && ok; d += 1.5) ok = this.passable(x + sx * d, z + sz * d) && !this.onWater(x + sx * d, z + sz * d);
      if (!ok) continue;
      since = 0;
      out.push({ x, z, yaw, width: main.width });
    }
    return out;
  }

  private roadM(x: number, z: number, upTo = this.segs.length): number {
    let best = Infinity; const s = this.segs;
    for (let i = 0; i < upTo; i += 4) {
      const ax = s[i]!; const az = s[i + 1]!; const dx = s[i + 2]! - ax; const dz = s[i + 3]! - az; const l = dx * dx + dz * dz;
      const t = l < 1e-9 ? 0 : Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / l));
      const d = (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2; if (d < best) best = d;
    }
    return Math.sqrt(best);
  }

  private inGrass(x: number, z: number, pad: number): boolean {
    for (const e of this.plan.grassPatches) {
      const c = Math.cos(e.yaw); const s = Math.sin(e.yaw); const dx = x - e.x; const dz = z - e.z;
      const u = (c * dx - s * dz) / (e.rx + pad); const v = (s * dx + c * dz) / (e.rz + pad);
      if (u * u + v * v < 1) return true;
    }
    return false;
  }
}

function apart(l: readonly { readonly x: number; readonly z: number }[], x: number, z: number, m: number): boolean {
  for (let i = 0; i < l.length; i++) if ((l[i]!.x - x) ** 2 + (l[i]!.z - z) ** 2 < m * m) return false;
  return true;
}

/** Whether somebody small can walk straight from a to b. */
export function clearWay(passable: Passable, onWater: Passable, ax: number, az: number, bx: number, bz: number): boolean {
  const l = Math.hypot(bx - ax, bz - az); const n = Math.max(1, Math.ceil(l / 0.7));
  for (let i = 1; i <= n; i++) { const x = ax + ((bx - ax) * i) / n; const z = az + ((bz - az) * i) / n; if (!passable(x, z) || onWater(x, z)) return false; }
  return true;
}
