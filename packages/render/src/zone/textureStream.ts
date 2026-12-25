/**
 * Which of a zone's textures load, and when (IMPLEMENTATION-NOTES "What a visit downloads", 2026-12-25). A zone used to ask for every surface its
 * biomes can bind, in both sizes: 52 MB for Ewa Utopia, a fifth of it for surfaces nothing there wears.
 *
 * - The normal size (`field`, 512) of what stands near the arrival comes before the first frame (`firstSurfaces`); a wild zone's other regions
 *   follow when somebody is near enough to see them. Every other zone is small: all of it is near.
 * - The fine size (`hero`, 1024) only for what is close to the lens: from the adventure view the two cannot be told apart, not even on the
 *   ground at the trainer's feet; the low battle camera shows it on the ground. So `low` takes it for the ground underfoot, `medium` a little
 *   farther, `high` for everything around.
 *
 * A few at a time, nearest first, leaves before the rest. Nothing is unloaded before the zone is.
 */
import { Box3 } from 'three/webgpu';
import type { Mesh } from 'three/webgpu';
import type { ZoneRegion, ZoneSpec } from '../contracts.js';
import type { MaterialLibrary } from '../materials/library.js';
import { surfaceDef, type SurfaceId } from '../materials/surfaces.js';
import type { GraphicsQuality } from '../quality.js';
import { zoneSurfaces, type ZoneHandleImpl } from './builder.js';

export const TEXTURE_STREAM = Object.freeze({
  /** A region this near (m) the arrival is loaded before the first frame; ... */
  firstM: 60,
  /** ... one this near the trainer as soon as the picture stands (the camera's far plane is 220 m, so before anything of it is drawn). Leaves come with
   *  the first picture from as far: a leaf without its picture is a solid board. */
  regionM: 235,
  /** The fine size: how near (m) the ground and what stands on it must be. */
  fine: Object.freeze({
    low: { ground: 3, solid: 0 }, medium: { ground: 14, solid: 8 }, high: { ground: 60, solid: 60 },
  }) as Readonly<Record<GraphicsQuality, { readonly ground: number; readonly solid: number }>>,
  /** A lens higher than this (m) over the ground is not close to anything on it, except at `high`. */
  highM: 9,
  /** Surfaces on their way at once (three pictures each). */
  atOnce: 3,
  /** Looked at this often (ms). */
  everyMs: 400,
  /** A picture that did not come (the connection dropped) is asked for again after this long, twice as long each time, at most so long (ms). */
  againMs: 3000, againMostMs: 60_000,
  /** Scatter (trees, rocks) is asked per square of this size (m). */
  cellM: 16,
});

/** Surfaces a zone's biomes can bind and nothing in it wears (`texture-stream.test.ts` builds the zone and compares). */
export const UNDRAWN: Readonly<Record<string, readonly SurfaceId[]>> = Object.freeze({
  ewa_utopia: ['banner_cloth', 'coal_glow', 'cobble', 'coil_brass', 'copper_oxide', 'dragon_scale_tile', 'forge_brick', 'forge_steel_plate', 'frost_glass', 'gold_leaf',
    'gypsum_crystal', 'insulator_glass', 'iron_grate', 'lightning_glass', 'mist_glass', 'ore_vein', 'prayer_silk', 'rail_iron', 'ring_light', 'rivet_iron', 'rope',
    'sailcloth', 'sky_marble', 'slate_roof', 'tower_stone', 'void_floor', 'wrought_iron'],
});

type Box = ZoneRegion['box'];
const _box = new Box3();
const boxDistance = (b: Box, x: number, z: number): number => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1));

/** The surfaces of the zone's own set and of the regions within `m` of (x, z): what must be there. `null` focus = all of them. */
export function surfacesNear(spec: ZoneSpec, focus: { readonly x: number; readonly z: number } | null, m: number): SurfaceId[] {
  const drop = new Set(UNDRAWN[spec.id] ?? []);
  const list = spec.regions?.list;
  const near = list === undefined || focus === null ? spec
    : { ...spec, regions: { ...spec.regions!, list: list.filter((r) => boxDistance(r.box, focus.x, focus.z) <= m) } };
  return zoneSurfaces(near).filter((s) => !drop.has(s));
}

export function firstSurfaces(spec: ZoneSpec, focus: { readonly x: number; readonly z: number } | null): SurfaceId[] {
  const near = surfacesNear(spec, focus, TEXTURE_STREAM.firstM);
  return [...near, ...surfacesNear(spec, focus, TEXTURE_STREAM.regionM).filter((s) => surfaceDef(s).cls === 'card' && !near.includes(s))];
}

/** A surface and the squares (`cellM`, x0 and z0 in metres, two numbers each) in which something wears it; ground and what stands on it apart. */
export interface Worn { readonly surface: SurfaceId; readonly ground: boolean; readonly cells: Float32Array }

/** Where in the zone each surface is worn: the squares its meshes reach, and for scatter those its instances stand in. */
export function wornIn(handle: ZoneHandleImpl): Worn[] {
  const c = TEXTURE_STREAM.cellM; const key = (cx: number, cz: number): number => (cx + 2048) * 4096 + cz + 2048;
  const out = new Map<string, { surface: SurfaceId; ground: boolean; at: Set<number> }>();
  const kinds = new Map<string, Set<number>>();
  for (const f of handle.scatterInstances()) {
    const at = new Set<number>();
    for (let i = 12; i < f.matrices.length; i += 16) at.add(key(Math.floor(f.matrices[i]! / c), Math.floor(f.matrices[i + 2]! / c)));
    kinds.set(f.kind, at);
  }
  handle.group.updateMatrixWorld(true);
  handle.group.traverse((o) => {
    const m = o as Mesh;
    if (m.isMesh !== true) return;
    const kind = (m.userData as { ewaScatterKind?: string }).ewaScatterKind;
    let at = kind !== undefined ? kinds.get(kind) : undefined;
    if (kind === undefined) {
      if (m.geometry.boundingBox === null) m.geometry.computeBoundingBox();
      _box.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld);
      at = new Set<number>();
      for (let x = Math.floor(_box.min.x / c); x <= Math.floor(_box.max.x / c); x++) for (let z = Math.floor(_box.min.z / c); z <= Math.floor(_box.max.z / c); z++) at.add(key(x, z));
    }
    if (at === undefined) return;
    const ground = m.name.startsWith('ewa:terrain:');
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
      const id = (mat?.userData as { ewaSurface?: SurfaceId } | undefined)?.ewaSurface;
      if (id === undefined) continue;
      const k = `${id}${ground ? ':ground' : ''}`; let w = out.get(k);
      if (w === undefined) { w = { surface: id, ground, at: new Set() }; out.set(k, w); }
      for (const q of at) w.at.add(q);
    }
  });
  return [...out.values()].map((w) => {
    const cells = new Float32Array(w.at.size * 2); let i = 0;
    for (const q of w.at) { cells[i++] = (Math.floor(q / 4096) - 2048) * c; cells[i++] = ((q % 4096) - 2048) * c; }
    return { surface: w.surface, ground: w.ground, cells };
  });
}

/** How far (m) the nearest square of `w` is; anything past `max` is just past it. */
function nearest(w: Worn, x: number, z: number, max: number): number {
  const c = TEXTURE_STREAM.cellM; let d2 = max * max * 1.0001 + 1e-6;
  for (let i = 0; i < w.cells.length; i += 2) {
    const dx = Math.max(w.cells[i]! - x, 0, x - w.cells[i]! - c); if (dx * dx >= d2) continue;
    const dz = Math.max(w.cells[i + 1]! - z, 0, z - w.cells[i + 1]! - c); const q = dx * dx + dz * dz;
    if (q < d2) { d2 = q; if (q === 0) return 0; }
  }
  return Math.sqrt(d2);
}

export class TextureStream {
  private readonly worn: readonly Worn[];
  private readonly asked = new Set<SurfaceId>();
  private readonly fineAsked = new Set<SurfaceId>();
  private left = 0;
  private busy = 0;
  private now = 0;
  /** what did not come: when to ask again, and how long to wait after that */
  private readonly again = new Map<string, { at: number; wait: number }>();

  constructor(private readonly handle: ZoneHandleImpl, private readonly lib: Pick<MaterialLibrary, 'preload' | 'preloadHero' | 'boundTier'>, first: readonly SurfaceId[]) {
    for (const s of first) if (this.came(s, false)) this.asked.add(s);
    this.worn = wornIn(handle);
  }

  /** The fine sizes asked for so far (tests, the dev handle). */
  get fine(): readonly SurfaceId[] { return [...this.fineAsked]; }
  get loaded(): readonly SurfaceId[] { return [...this.asked]; }

  /** Whether a surface shows what was asked for. A library that cannot say is believed. */
  private came(s: SurfaceId, fine: boolean): boolean {
    const tier = this.lib.boundTier?.(s);
    return tier === undefined || (fine ? tier === 'hero' || !surfaceDef(s).hero : tier !== 'placeholder');
  }

  /** What a lens at (x, z), `up` m over the ground, needs next at that quality, or null: a region's normal size before any fine one, the nearest first. */
  next(x: number, z: number, up: number, quality: GraphicsQuality): { readonly surface: SurfaceId; readonly fine: boolean } | null {
    const reach = quality !== 'high' && up > TEXTURE_STREAM.highM ? { ground: 0, solid: 0 } : TEXTURE_STREAM.fine[quality];
    let best: { surface: SurfaceId; fine: boolean } | null = null; let bd = Number.POSITIVE_INFINITY;
    for (const w of this.worn) {
      const plain = !this.asked.has(w.surface); const max = plain ? TEXTURE_STREAM.regionM : w.ground ? reach.ground : reach.solid;
      if ((!plain && this.fineAsked.has(w.surface)) || max <= 0 || (this.again.size > 0 && (this.again.get(plain ? w.surface : `${w.surface}:fine`)?.at ?? 0) > this.now)) continue;
      const d = nearest(w, x, z, max);
      if (d > max) continue;
      const rank = plain ? d - (surfaceDef(w.surface).cls === 'card' ? 2e4 : 1e4) : d;
      if (rank < bd) { bd = rank; best = { surface: w.surface, fine: !plain }; }
    }
    return best;
  }

  /** Per frame: `dtMs` real time, the lens' place and its height over the ground (m). */
  update(dtMs: number, x: number, z: number, up: number, quality: GraphicsQuality): void {
    this.left -= dtMs; this.now += dtMs;
    if (this.busy >= TEXTURE_STREAM.atOnce || this.left > 0 || this.handle.disposed) return;
    const n = this.next(x, z, up, quality);
    if (n === null) { this.left = TEXTURE_STREAM.everyMs; return; }
    const asked = n.fine ? this.fineAsked : this.asked; const key = n.fine ? `${n.surface}:fine` : n.surface;
    asked.add(n.surface);
    this.busy++;
    void (n.fine ? this.lib.preloadHero([n.surface]) : this.lib.preload([n.surface])).catch(() => undefined).then(() => {
      this.busy--; this.left = 0;
      if (this.came(n.surface, n.fine)) { this.again.delete(key); return; }
      const wait = this.again.get(key)?.wait ?? TEXTURE_STREAM.againMs;
      asked.delete(n.surface); this.again.set(key, { at: this.now + wait, wait: Math.min(TEXTURE_STREAM.againMostMs, wait * 2) });
    });
  }
}
