/**
 * World effects: the small life of a place (IMPLEMENTATION-NOTES "Towns that live"): chimney smoke (`smoke.ts`), what the wind carries
 * (`leaves.ts`), what flies (`flyers.ts`). Three draws and three programs for every zone, all compiled in the warm-up
 * frame. The smoke is part of the houses and stays with "reduced effects"; leaves and flyers are motion for its own sake and go.
 */
import { Group, Vector3 } from 'three/webgpu';
import type { Mesh, Object3D, PerspectiveCamera, UniformNode, Vector2 } from 'three/webgpu';
import type { Biome } from '../contracts.js';
import type { WeatherKind } from '../descriptors.js';
import type { ZoneHandleImpl } from '../zone/builder.js';
import { Flyers } from './flyers.js';
import type { GroundSource } from './ground.js';
import { WindLeaves } from './leaves.js';
import { ChimneySmoke } from './smoke.js';

/** Props butterflies come to. */
const FLOWERS: ReadonlySet<string> = new Set(['flower_patch', 'garden', 'planter']);
const _p = new Vector3();

/**
 * The tops of a built zone's chimneys (world m, and how many times a house's smoke each gives): the house generator notes each on its
 * geometry (`userData.chimney`), and so does a landmark with a stack of its own.
 */
export function chimneyTops(z: ZoneHandleImpl): readonly (readonly [number, number, number, number])[] {
  const out: [number, number, number, number][] = [];
  for (const g of z.geometries) {
    const c = g.userData['chimney'] as { readonly building?: string; readonly setPiece?: string; readonly at: readonly [number, number, number]; readonly size?: number } | undefined;
    if (c === undefined) continue;
    const o = z.group.getObjectByName(c.setPiece !== undefined ? `ewa:setpiece:${c.setPiece}` : `ewa:building:${c.building}`);
    if (o === undefined) continue;
    o.updateMatrixWorld(true);
    _p.set(c.at[0], c.at[1], c.at[2]).applyMatrix4(o.matrixWorld);
    out.push([_p.x, _p.y, _p.z, c.size ?? 1]);
  }
  return out;
}

export class LifeFx {
  readonly root = new Group();
  readonly smoke: ChimneySmoke;
  readonly leaves: WindLeaves;
  readonly flyers: Flyers;
  private zone: ZoneHandleImpl | null = null;
  private biome: Biome | null = null;
  private share = 1;
  private on = true;
  private readonly fwd = new Vector3();

  constructor(light: UniformNode<'vec3', Vector3>, private readonly camera: PerspectiveCamera, private readonly wind: UniformNode<'vec2', Vector2> | null) {
    this.root.name = 'ewa:life';
    this.smoke = new ChimneySmoke(light);
    this.leaves = new WindLeaves(light);
    this.flyers = new Flyers(light);
    this.root.add(this.smoke.mesh, this.leaves.mesh, this.flyers.mesh);
  }

  onZone(z: ZoneHandleImpl | null, ground: GroundSource | null): void {
    this.zone = z; this.biome = z?.spec?.biome ?? null;
    this.smoke.setChimneys(z === null || z.geometries === undefined ? [] : chimneyTops(z), this.biome);
    this.leaves.setBiome(this.biome);
    this.flyers.onZone(ground, this.biome, (z?.spec?.props ?? []).filter((p) => FLOWERS.has(p.kind)).map((p) => [p.x, p.z] as const));
  }

  /** The preset's share of leaves and flyers (1 = all). */
  setShare(k: number): void { this.share = Number.isFinite(k) ? Math.min(1, Math.max(0, k)) : 1; }
  /** Off indoors, as the motes. */
  setOn(on: boolean): void { this.on = on; }

  /**
   * Per frame, zero allocation. `biome` = the one under the focus (a wild zone's region), `lively` = motion for its own sake is wanted (off
   * with reduced effects).
   */
  update(dtRaw: number, focus: Vector3, daylight: number, hour: number, weather: WeatherKind, biome: Biome | null, lively: boolean): void {
    const dtS = Number.isFinite(dtRaw) ? Math.max(0, dtRaw) : 0;
    const z = this.zone;
    if (z !== null && biome !== this.biome) { this.biome = biome; this.leaves.setBiome(biome); }
    const on = this.on && z !== null && !z.disposed;
    const wx = this.wind?.value.x ?? 0.8; const wz = this.wind?.value.y ?? 0.6;
    this.smoke.update(dtS, hour, weather, wx, wz, on);
    this.leaves.update(dtS, focus, weather, wx, wz, this.share, on && lively);
    const e = this.camera.matrixWorld.elements; const l = Math.hypot(e[8]!, e[10]!);
    this.fwd.set(e[12]!, e[13]!, e[14]!);
    this.flyers.update(dtS, focus, this.fwd, l > 1e-3 ? -e[8]! / l : 0, l > 1e-3 ? -e[10]! / l : 1, daylight, weather, on && lively ? this.share : 0);
  }

  /** The three draws themselves: plain meshes, whose build a stand-in could share, kept with the scene (`persistent`). */
  get objects(): readonly Mesh[] { return [this.smoke.mesh, this.leaves.mesh, this.flyers.mesh]; }
  /** Stand-ins for the warm-up frame. */
  warmupObjects(): Object3D[] {
    return this.objects.map((m) => { const c = m.clone(); c.visible = true; return c; });
  }

  dispose(): void {
    this.smoke.dispose(); this.leaves.dispose(); this.flyers.dispose();
    this.root.removeFromParent();
  }
}
