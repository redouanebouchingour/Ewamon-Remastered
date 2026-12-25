/**
 * The zone subsystem plugged into the renderer host (part-1 note M16: `RendererSubsystems.zones` + a frame hook).
 * `load` builds through `loadZone` with the host's library, light rig and scene, then applies the zone palette to
 * the lighting (sky / bounce / fog) and the post grade; the hook re-picks chunk tiers and building LODs against
 * the main camera once per frame (zero allocation).
 */
import type { Object3D, Group, Mesh } from 'three/webgpu';
import type { ZoneSpec } from '../contracts.js';
import type { HarvestLevel, LightSource } from '../descriptors.js';
import type { PunctualHandle } from '../lighting/rig.js';
import type { MaterialLibrary } from '../materials/library.js';
import type { SurfaceId } from '../materials/surfaces.js';
import { WaterMirror, showMirror } from '../materials/waterMirror.js';
import type { GraphicsQuality } from '../quality.js';
import type { FrameHook, HostContext } from '../renderer.js';
import { createSliceStats, nextFrame, nextSlice, type SliceStats } from '../steps.js';
import { loadZone, zoneSurfaces, type ZoneHandleImpl } from './builder.js';
import { TextureStream, firstSurfaces } from './textureStream.js';
import { VistaLight, stormFlash } from './vista.js';
import { vistaOf } from './vistaBuild.js';

/** The share of the environment's light the far land takes from the sky's colours. */
const VISTA_ENV = 0.5;
/** Surfaces that shine at night and only shimmer by day where a zone has a far land (crystals, lantern caps, their gills and spots). */
const BY_NIGHT: readonly SurfaceId[] = ['rift_shard', 'void_glass', 'candle_wax'];

/**
 * Handover II: the prepare's build runs one slice of this many ms per frame, right after the frame (steps.ts
 * `nextFrame`). A slice ends after the step that crosses it; the longest steps (a set-piece, a pond bank, a gym's walls)
 * take 15–35 ms on the dev iGPU, inside the main thread's idle time of a GPU-bound frame.
 */
export const PREPARE_SLICE_MS = 8;
/**
 * An eager prepare (a zone prepared during the renderer's boot compile, no game frames to protect): slices of this
 * many ms, each followed by a task (`nextSlice`), not a frame — the compile's own continuations still run in between.
 */
export const PREPARE_EAGER_SLICE_MS = 32;
import { gradeOf, lightingPaletteOf } from './palettes.js';

/** The stone each library wears in a zone's own tone now: the next zone gets it back as it was baked. */
const toned = new WeakMap<object, SurfaceId>();

/** The zone palette's sky / fog / grade, and its grass re-tone (M3 review fixes: `Palette.grassTone`). */
function applyPaletteLook(ctx: HostContext, handle: ZoneHandleImpl): void {
  ctx.setLightingPalette(lightingPaletteOf(handle.palette));
  ctx.setGrade(gradeOf(handle.palette));
  const g = handle.palette.grassTone;
  ctx.materials.setTone?.('tall_grass', g?.color ?? null, g?.amount ?? 0);
  const s = handle.palette.stoneTone; const before = toned.get(ctx.materials);
  if (before !== undefined && before !== s?.surface) { ctx.materials.setTone?.(before, null); toned.delete(ctx.materials); }
  if (s !== undefined) { ctx.materials.setTone?.(s.surface, s.color, s.amount); toned.set(ctx.materials, s.surface); }
}

export class ZoneSystem implements FrameHook {
  private current: ZoneHandleImpl | null = null;
  private culled = 0;
  private pendingKeep: readonly SurfaceId[] = [];
  /** Handover (b): the surfaces of a zone prepared off-scene; every dispose keeps them resident until it is adopted or dropped. */
  private preparedKeep: readonly SurfaceId[] = [];
  private loads = 0;
  /** The loaded zone's textures as its trainer walks (`textureStream.ts`), and what each zone had at its first picture. */
  private stream: { readonly of: ZoneHandleImpl; readonly s: TextureStream } | null = null;
  private glow = -1;
  private mirrorOf: ZoneHandleImpl | null = null;
  private readonly first = new WeakMap<ZoneHandleImpl, readonly SurfaceId[]>();

  constructor(private readonly ctx: HostContext, private readonly clock: (() => number) | null = null) {}

  async load(spec: ZoneSpec, opts: { readonly heroGate?: Promise<void>; readonly focus?: { readonly x: number; readonly z: number } | null } = {}): Promise<ZoneHandleImpl> {
    this.loads++;
    const first = firstSurfaces(spec, opts.focus ?? null);
    // a load that starts while the previous zone is still up is a handover pre-load: keep its sets on dispose
    if (this.current !== null && !this.current.disposed) this.pendingKeep = zoneSurfaces(spec);
    try {
      const ctx = this.ctx;
      const handle = await loadZone(spec, {
        materials: ctx.materials,
        lighting: ctx.lighting,
        scene: ctx.scene,
        stats: () => ctx.statsRecord,
        nextKeep: () => this.keep(),
        releaseGpu: (root) => releaseZoneAttributes(ctx, root),
        first, openFine: (h) => this.openStream(h),
        ...(opts.heroGate ? { heroGate: opts.heroGate } : {}),
      }, this.clock ?? undefined);
      this.first.set(handle, first);
      applyPaletteLook(ctx, handle);
      this.current = handle;
      return handle;
    } finally {
      this.loads--;
      if (this.loads === 0) this.pendingKeep = [];
    }
  }

  /**
   * Phase E3: the client is about to dispose the current zone and load `next` (a handover). The dispose's eviction then
   * keeps `next`'s texture sets resident — shared surfaces (most of a biome's set) are not fetched and transcoded
   * again. Cleared when the next load finishes.
   */
  prepareHandover(next: ZoneSpec): void {
    this.pendingKeep = zoneSurfaces(next);
  }

  private keep(): readonly SurfaceId[] {
    if (this.preparedKeep.length === 0) return this.pendingKeep;
    if (this.pendingKeep.length === 0) return this.preparedKeep;
    return [...new Set([...this.pendingKeep, ...this.preparedKeep])];
  }

  /**
   * Handover (b): builds `spec` OFF the scene while the current zone stays up — its root is not added, its lights are not
   * created (a light of the next zone would light this one: every zone is laid out around the origin), its hero tier
   * waits. `adopt` makes it the current zone; `drop` disposes it. Its surfaces stay resident through the current zone's
   * dispose. The renderer compiles it meanwhile (`Renderer.prepareZone`).
   *
   * Handover II: the build runs in `PREPARE_SLICE_MS` slices between frames (`opts.sliced`, default on), so preparing
   * never holds a frame for the whole build; `opts.cancelled` stops it between slices (the promise rejects with
   * `STEPS_CANCELLED`); once `opts.urgent` returns true the rest of the build runs without waits. `opts.stats` receives
   * the slice counts. `opts.eager` (load time, 2026-10-25): `PREPARE_EAGER_SLICE_MS` slices, each followed by a task
   * instead of a frame (the boot compile's prepare).
   */
  async prepare(spec: ZoneSpec, opts: { readonly focus?: { readonly x: number; readonly z: number } | null; readonly sliced?: boolean; readonly eager?: boolean; readonly cancelled?: () => boolean; readonly urgent?: () => boolean; readonly stats?: SliceStats; readonly wait?: () => Promise<void>; readonly growing?: (root: Group) => void } = {}): Promise<PreparedZone> {
    const ctx = this.ctx;
    const lights = deferredLights(ctx.lighting);
    let openHero!: () => void;
    const heroGate = new Promise<void>((res) => { openHero = res; });
    // this prepare's keep (a later prepare replaces it; clearing ours must not clear that one's)
    const keep = zoneSurfaces(spec);
    this.preparedKeep = keep;
    const clearKeep = (): void => { if (this.preparedKeep === keep) this.preparedKeep = []; };
    // First frame / handover (2026-12-10): the field textures load while the zone builds and compiles. A library
    // material is the same program with the placeholder set bound (a set binds by re-pointing its texture nodes), and
    // the build reads no texture, so neither waits for them; the adopting load does (`textures`).
    const first = firstSurfaces(spec, opts.focus ?? null);
    const textures = ctx.materials.preload(first);
    textures.catch(() => undefined);
    let handle: ZoneHandleImpl;
    let root: Group | null = null;
    try {
      handle = await loadZone(spec, {
        materials: texturesPending(ctx.materials),
        lighting: lights.deps,
        scene: null,
        stats: () => ctx.statsRecord,
        // dropped unadopted, it must not evict the CURRENT zone's sets (adopted, it is the current zone: disposed first)
        nextKeep: () => { const cur = this.zone(); return cur !== null && cur !== handle ? [...new Set([...this.keep(), ...cur.surfaces])] : this.keep(); },
        releaseGpu: (root) => releaseZoneAttributes(ctx, root),
        openFine: (h) => this.openStream(h),
        heroGate,
        ...(opts.sliced !== false
          ? opts.eager === true
            ? { sliceMs: PREPARE_EAGER_SLICE_MS, sliceWait: () => { if (root !== null) opts.growing?.(root); return (opts.wait ?? nextSlice)(); }, onRoot: (g: Group) => { root = g; }, sliceStats: opts.stats ?? createSliceStats() }
            : { sliceMs: PREPARE_SLICE_MS, sliceWait: () => nextFrame(), sliceStats: opts.stats ?? createSliceStats() }
          : {}),
        ...(opts.cancelled ? { cancelled: opts.cancelled } : {}),
        ...(opts.urgent ? { urgent: opts.urgent } : {}),
      }, this.clock ?? undefined);
    } catch (e) {
      clearKeep();
      throw e;
    }
    this.first.set(handle, first);
    let state: 'prepared' | 'adopted' | 'dropped' = 'prepared';
    return {
      spec,
      handle,
      textures,
      adopt: (): ZoneHandleImpl => {
        if (state !== 'prepared') throw new Error(`@ewa/render: prepared zone '${spec.id}' is ${state}`);
        state = 'adopted';
        clearKeep();
        this.pendingKeep = [];   // `prepareHandover`'s keep was for this zone: it is loaded now
        ctx.scene.add(handle.group);
        lights.activate();
        applyPaletteLook(ctx, handle);
        this.current = handle;
        return handle;
      },
      openHero: () => openHero(),
      drop: (): void => {
        if (state !== 'prepared') return;
        state = 'dropped';
        clearKeep();
        handle.dispose();
      },
    };
  }

  /** The loaded zone (null when none / disposed). */
  zone(): ZoneHandleImpl | null { return this.current !== null && !this.current.disposed ? this.current : null; }

  /** Scatter / static chunks at the impostor tier in the last frame (ZoneDump.culledChunks). */
  culledChunks(): number { return this.culled; }

  private thinAir = false;
  /** Air and glow as everywhere else. */
  private plainAir(): void {
    this.thinAir = false;
    this.ctx.day.setAirClear?.(0);
    if (this.glow !== -1) { this.glow = -1; for (const id of BY_NIGHT) this.ctx.materials.setGlow?.(id, 1); }
  }

  /** The far land's light, and how clear the air is for whoever looks at it: clearer the higher they are (`vista.ts`). */
  private farLand(z: ZoneHandleImpl, up: number, dtMs: number): void {
    const def = vistaOf(z.id); const day = this.ctx.day;
    if (this.mirrorOf !== z) { this.mirrorOf = z; showMirror((z.group.getObjectByName('ewa:vista') as Mesh | undefined)?.geometry.userData['ewaMirror'] as Parameters<typeof showMirror>[0] ?? null); }
    if (def === null) { this.plainAir(); return; }
    this.thinAir = true;
    const t = Math.min(1, Math.max(0, (up - 10) / 38)); const high = t * t * (3 - 2 * t); day.setAirClear?.(def.clear + (1 - def.clear) * 0.75 * high, high);
    const L = VistaLight; const sun = this.ctx.lighting.sun; const hemi = this.ctx.lighting.hemi; const sky = this.ctx.sky.dress; const lit = day.sample.daylight;
    const s = sun.intensity / Math.PI; const h = hemi.intensity / Math.PI;
    L.sun.value.set(sun.color.r * s, sun.color.g * s, sun.color.b * s); L.sunDir.value.copy(sky.keyDir.value);
    // the sky's own light on it, which the lit surfaces take from the environment map
    const e = VISTA_ENV * day.sample.env;
    L.sky.value.set(hemi.color.r * h + sky.mid.value.x * e, hemi.color.g * h + sky.mid.value.y * e, hemi.color.b * h + sky.mid.value.z * e);
    L.ground.value.set(hemi.groundColor.r * h + sky.horizon.value.x * e * 0.5, hemi.groundColor.g * h + sky.horizon.value.y * e * 0.5, hemi.groundColor.b * h + sky.horizon.value.z * e * 0.5);
    // what glows by itself is stone and skin by day; at night it glows, short of burning out to white
    const g = Math.round((0.22 + 0.2 * (1 - lit)) * 50) / 50;
    if (g !== this.glow) { this.glow = g; for (const id of BY_NIGHT) this.ctx.materials.setGlow?.(id, g); }
    L.low.value.copy(sky.horizon.value); L.high.value.copy(sky.mid.value); L.glow.value.copy(sky.glow.value); L.glowAmt.value = sky.glowAmt.value;
    const f = this.ctx.fog.uniforms; L.air.value = f.aerialDensity.value; L.airFrom.value = f.aerialStart.value;
    WaterMirror.light.value.set(L.sun.value.x * 0.55 + L.sky.value.x, L.sun.value.y * 0.55 + L.sky.value.y, L.sun.value.z * 0.55 + L.sky.value.z); WaterMirror.low.value.copy(sky.horizon.value);
    L.night.value = 1 - lit; L.clock.value = (L.clock.value + dtMs / 1000) % 3600; L.flash.value = stormFlash(L.clock.value);
  }

  /** The zone's textures load as somebody comes near them, from now on (after the first picture; idempotent). */
  openStream(handle: ZoneHandleImpl | null = this.zone()): void {
    if (handle === null || handle.disposed || this.stream?.of === handle) return;
    this.stream = { of: handle, s: new TextureStream(handle, this.ctx.materials, this.first.get(handle) ?? handle.surfaces) };
  }

  /** What the stream has asked for so far (the dev handle, tests). */
  streamed(): { readonly loaded: readonly SurfaceId[]; readonly fine: readonly SurfaceId[] } | null {
    return this.stream === null ? null : { loaded: this.stream.s.loaded, fine: this.stream.s.fine };
  }

  update(_dtMs = 0, dtRealMs = 16): void {
    const z = this.current;
    if (z === null || z.disposed) {   // an arena stands in no zone: a far land's air does not go with the player
      this.stream = null;
      if (this.thinAir) this.plainAir();
      return;
    }
    const cam = this.ctx.camera3;
    this.culled = z.updateLod(cam.position, cam);
    const up = cam.position.y - z.collider.sampleClamped(cam.position.x, cam.position.z);
    this.farLand(z, up, dtRealMs);
    const st = this.stream;
    if (st === null || st.of !== z) return;
    st.s.update(dtRealMs, cam.position.x, cam.position.z, up, (this.ctx as unknown as { readonly quality?: GraphicsQuality }).quality ?? 'high');
  }

  setHarvestLevel(_l: HarvestLevel): void { /* the harvested look is the library uniform (§10.2.6) */ }

  dispose(): void {
    if (this.current !== null) this.current.dispose();
    this.current = null;
  }
}

/** Handover (b): a zone built off the scene (`ZoneSystem.prepare`). */
export interface PreparedZone {
  readonly spec: ZoneSpec;
  readonly handle: ZoneHandleImpl;
  /** Resolves when the zone's field textures are resident (the build and its compile did not wait for them). */
  readonly textures: Promise<void>;
  /** Adds the root to the scene, creates its lights, applies its palette; it is the current zone from now on. */
  adopt(): ZoneHandleImpl;
  /** Lets its hero texture tier stream (after the adopting load's phase 1). */
  openHero(): void;
  /** Disposes it unless adopted (idempotent). */
  drop(): void;
}

/** `lib` with a `preload` that resolves at once: the caller started the real preload itself and awaits it elsewhere. */
function texturesPending(lib: MaterialLibrary): MaterialLibrary {
  return Object.create(lib, { preload: { value: (): Promise<void> => Promise.resolve() } }) as MaterialLibrary;
}

/**
 * The builder's light dependency for a prepared zone: `createPunctuals` only records the request and returns the array
 * the builder keeps (and releases on dispose); `activate` fills it with the real lights once the zone is adopted.
 */
function deferredLights(rig: HostContext['lighting']): { deps: { createPunctuals(s: readonly LightSource[], parent: Object3D): PunctualHandle[]; releasePunctuals(h: readonly PunctualHandle[]): void }; activate(): void } {
  let pending: { sources: readonly LightSource[]; parent: Object3D; out: PunctualHandle[] } | null = null;
  return {
    deps: {
      createPunctuals: (sources, parent) => { const out: PunctualHandle[] = []; pending = { sources, parent, out }; return out; },
      releasePunctuals: (h) => rig.releasePunctuals(h),
    },
    activate: () => {
      if (pending === null) return;
      const p = pending;
      pending = null;
      p.out.push(...rig.createPunctuals(p.sources, p.parent));
    },
  };
}

interface RenderObjectLike { readonly object: Object3D; getAttributes(): readonly object[] }
interface RendererInternals { readonly _objects?: { readonly _renderObjects?: Set<RenderObjectLike> }; readonly _attributes?: { delete(a: object): unknown } }

/**
 * C26 (IMPLEMENTATION-NOTES Part 2): three frees a geometry's node attributes (instance matrices, the velocity
 * pass's previous-matrix buffers, wrapped instance colours) only through the FIRST render object that initialised
 * the geometry, so attributes first bound by a later pass stay alive (measured: +141 attributes / 9.8 MB per
 * Mirevale reload). Before the zone is disposed its render objects' attribute lists are collected; after its
 * geometries and meshes are disposed each is deleted from the renderer's attribute map (a no-op when three already
 * released it). Reads three internals (`_objects`, `_attributes`); absent → nothing happens.
 */
function releaseZoneAttributes(ctx: HostContext, root: Object3D): () => void {
  const gpu = ctx.gpu as unknown as RendererInternals;
  const set = gpu._objects?._renderObjects;
  const attrs = gpu._attributes;
  if (!set || !attrs) return () => {};
  const inZone = new Set<Object3D>();
  root.traverse((o) => { inZone.add(o); });
  const collected = new Set<object>();
  for (const ro of set) if (inZone.has(ro.object)) for (const a of ro.getAttributes()) collected.add(a);
  return () => { for (const a of collected) attrs.delete(a); };
}

const SYSTEMS = new WeakMap<object, ZoneSystem>();

/** One zone system per host (the loader and the frame hook are the same object). */
export function zoneSystemFor(ctx: HostContext, clock: (() => number) | null = null): ZoneSystem {
  let s = SYSTEMS.get(ctx);
  if (s === undefined) { s = new ZoneSystem(ctx, clock); SYSTEMS.set(ctx, s); }
  return s;
}
