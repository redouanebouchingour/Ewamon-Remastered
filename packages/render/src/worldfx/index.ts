/**
 * World effects (SPEC §10.7.8): the overworld's small motion: what feet throw up, the prints they leave, the grass
 * an encounter shakes. One bundle per renderer, built with the part-3 subsystems (`stage/wiring.ts`) and driven from
 * their frame hook after the actor pool moved its rigs. It reads the zone through the handle (`onZone`) and the
 * actors through `CharacterPool.forEachWalker`; the client calls nothing per frame.
 *
 * Budget: one draw call and one program for the particles, one of each for the prints (both compiled in the warm-up
 * frame, `warmupObjects`). Reduced effects (§10.8.4) keep the footsteps and prints (they are small and slow) and drop
 * the encounter rustle's burst to a few blades.
 */
import type { Object3D, PerspectiveCamera, UniformNode, Vector3, Vector4 } from 'three/webgpu';
import { Group, InstancedMesh, Mesh, Sprite, Vector3 as V3 } from 'three/webgpu';
import type { EffectsFlags, WeatherKind } from '../descriptors.js';
import type { Biome, ZoneHandle, ZoneRegions } from '../contracts.js';
import type { ZoneHandleImpl } from '../zone/builder.js';
import { WORLD_BURSTS, WorldParticles } from './particles.js';
import { FootprintDecals } from './prints.js';
import { Footsteps, type WalkerSource } from './footsteps.js';
import { classify, type GroundSource } from './ground.js';
import { GrassPush } from './grass.js';
import { AmbientMotes } from './ambient.js';
import { REGION_AIR } from './regionAir.js';
import { SunShafts, shaftLevel } from './shafts.js';
import { FishShadows } from './fish.js';
import { LifeFx } from './life.js';
import { Meadow } from './meadow.js';
import type { SharedUniforms } from '../materials/harvest.js';
import { Braziers } from './braziers.js';
import { Tracks } from './tracks.js';
import { WindBells } from './windBells.js';
import { NightLineFx } from './nightLine.js';
import { HomewardFx } from './homeward.js';
import { MemoryLights } from './recolour.js';
import { RingForgeFx } from './ringForge.js';
import { ThrownOrbs } from './thrownOrb.js';
import { setClouds } from '../materials/clouds.js';
import { stepFrost } from '../materials/weatherSurface.js';
import { weatherParams } from '../lighting/weather.js';

export interface WorldFxDeps {
  readonly camera: PerspectiveCamera;
  /** the library's shared uniforms (the meadow sways, wets and drains with them); undefined = no meadow */
  readonly shared?: SharedUniforms;
  readonly harvestLevel: UniformNode<'float', number>;
  readonly walkers: WalkerSource;
  readonly focus: () => Vector3;
  /** weather wetness 0..1 (the shared uniform) */
  readonly wetness: () => number;
  /** the light lit particles take (linear rgb, written into `out`) */
  readonly light: (out: Vector3) => void;
  readonly effects: () => EffectsFlags;
  /** sun-elevation daylight 0..1 (the ambient motes: fireflies at night) */
  readonly daylight: () => number;
  /** the hour, 0..24 (chimney smoke) */
  readonly hour?: () => number;
  /** the sun: unit direction toward it into `dir`; returns its golden-hour weight and linear colour */
  readonly sun: (dir: Vector3) => { readonly golden: number; readonly color: readonly number[] };
  /** the shared cloud-shadow uniform (`SharedUniforms.clouds`); undefined = none */
  readonly clouds?: UniformNode<'vec4', Vector4>;
  /** the shared frost uniform (`SharedUniforms.frost`); undefined = none */
  readonly frost?: UniformNode<'float', number>;
  /** the post stack's heat-haze uniforms (amplitude, clock); undefined = none */
  readonly haze?: { readonly amount: UniformNode<'float', number>; readonly time: UniformNode<'float', number> };
  /** the shared grass pushers (`SharedUniforms.push`); null = no push field */
  readonly push: readonly UniformNode<'vec4', Vector4>[] | null;
  /** a wild zone's region air (SPEC §10.5.12): the fog of the region the focus stands in (null = the palette's) */
  readonly regionAir?: (air: { readonly fog: readonly [string, string]; readonly mix: number; readonly densityMul: number } | null) => void;
}

/** The ground a zone handle describes, or null when it carries no plan (a test zone, the arena). */
export function groundOf(z: ZoneHandle | null): GroundSource | null {
  const h = z as (ZoneHandleImpl & { readonly splat?: ZoneHandleImpl['splat'] }) | null;
  if (h === null || h.splat === undefined || h.palette === undefined) return null;
  const c = h.collider;
  return {
    splat: h.splat,
    layers: h.palette.terrainLayers,
    plaza: h.palette.plaza,
    water: (x, z2) => c.water(x, z2),
    onWater: (x, z2) => c.onWater(x, z2),
    surfaceY: (x, z2) => c.surfaceY(x, z2),
  };
}

/** Cloud shadows: the darkening at full strength, and how much each weather lets show (overcast skies cast no edges). */
export const CLOUD_STRENGTH = 0.38;
const CLOUD_SHADE: Readonly<Record<WeatherKind, number>> = { none: 1, sun: 0.6, rain: 0.2, sand: 0.5, hail: 0.2 };
/** Light shafts need a broken sky: how much each weather lets through. */
const SHAFT_CLEAR: Readonly<Record<WeatherKind, number>> = { none: 1, sun: 0.85, rain: 0, sand: 0.5, hail: 0 };
const _sunDir = new V3();

/** Heat haze: the shimmer's amplitude at full level (uv units, ≈ 2 px at 1440 wide). */
export const HAZE_UV = 0.0014;
/** How much the air shimmers over a biome by day, in a weather: lava country most, the forge and the canyons less. Pure. */
export function hazeLevel(biome: Biome | null, daylight: number, w: WeatherKind): number {
  const base = biome === 'cinder' ? 1 : biome === 'forge' ? 0.55 : biome === 'marrow' ? 0.4 : 0;
  const sky = w === 'sun' ? 1.25 : w === 'rain' || w === 'hail' ? 0 : w === 'sand' ? 0.8 : 1;
  const day = biome === 'cinder' ? 0.5 + 0.5 * Math.max(0, Math.min(1, daylight)) : Math.max(0, Math.min(1, (daylight - 0.3) / 0.5));
  return Math.min(1.25, base * sky * day);
}

/** What `WorldFx.field` can play (followers with field powers, §10.7.9). */
export type FieldFxKind = 'burn' | 'dig' | 'dive' | 'diveMark' | 'sense' | 'senseRing' | 'wanted' | 'wantedRing' | 'gust' | 'updraft' | 'updraftLift' | 'campfire' | 'warmth';
/** Ewa Utopia's orb and strike effects (`WorldFx.catchFx`). */
export type CatchFxKind = 'trail' | 'flash' | 'capture' | 'click' | 'caught' | 'burst' | 'thud' | 'aimRing' | 'strike' | 'wind';

/** Puffs round the feet of a body hit or fallen in a battle (`WorldFx.kick`). */
const KICK_PUFFS = 6;

export class WorldFx {
  readonly root = new Group();
  readonly particles: WorldParticles;
  readonly prints: FootprintDecals;
  readonly steps: Footsteps;
  readonly grass: GrassPush;
  readonly ambient: AmbientMotes;
  readonly shafts: SunShafts;
  readonly fish: FishShadows;
  /** chimney smoke, leaves in the wind, birds and butterflies */
  readonly life: LifeFx;
  /** the grass carpet and its flowers */
  readonly meadow: Meadow | null;
  /** Ewa Utopia: the thrown orbs and the aim's arc (posed by the client every frame) */
  readonly orbs: ThrownOrbs;
  /** the bells of Skyrend (set by the client; nothing in any other zone) */
  readonly bells: WindBells;
  /** the ring anvil of Cinderhold (likewise) */
  readonly ringForge: RingForgeFx;
  /** the night line of Stormrook (likewise) */
  readonly nightLine: NightLineFx;
  /** the walk home in Vesperveil (likewise) */
  readonly homeward: HomewardFx;
  /** bringing the colour back: a light over each spot (SPEC §10.7.18) */
  readonly memories: MemoryLights;
  /** the tracks of a roaming legendary (set by the client for its own player) */
  readonly tracks: Tracks;
  /** the flames over the bowls near the focus */
  readonly braziers: Braziers;
  private weather: WeatherKind = 'none';
  private biome: Biome | null = null;
  /** a wild zone's regions (null elsewhere) and the one the focus stood in at the last frame (-1 = none yet) */
  private regions: ZoneRegions | null = null;
  private zoneBiome: Biome | null = null;
  private regionNow = -1;
  private hazeNow = 0;
  private ground: GroundSource | null = null;
  private disposed = false;

  constructor(private readonly d: WorldFxDeps) {
    this.root.name = 'ewa:worldfx';
    this.particles = new WorldParticles();
    this.prints = new FootprintDecals(this.particles.clock, d.harvestLevel, d.shared);
    this.steps = new Footsteps(this.particles, this.prints);
    this.grass = new GrassPush(d.push);
    this.ambient = new AmbientMotes(this.particles.light);
    this.shafts = new SunShafts();
    this.fish = new FishShadows(this.particles.clock, d.harvestLevel, d.shared);
    this.life = new LifeFx(this.particles.light, d.camera, d.shared?.windDir ?? null);
    this.orbs = new ThrownOrbs();
    this.bells = new WindBells(this.orbs.material);
    this.ringForge = new RingForgeFx(this.orbs.material);
    this.nightLine = new NightLineFx(this.orbs.material, this.bells.air);
    this.homeward = new HomewardFx(this.orbs.material, this.bells.air);
    this.memories = new MemoryLights(this.bells.air);
    this.tracks = new Tracks(this.orbs.material);
    this.braziers = new Braziers(this.particles);
    this.meadow = d.shared === undefined ? null : new Meadow({ camera: d.camera, uniforms: d.shared });
    this.root.add(this.particles.object, this.prints.mesh, this.ambient.object, this.shafts.mesh, this.fish.mesh, this.orbs.object, this.bells.root, this.ringForge.root, this.nightLine.root, this.homeward.root, this.memories.root, this.tracks.root);
    this.root.add(this.life.root);
    if (this.meadow !== null) this.root.add(this.meadow.root);
  }

  /** The loaded zone (null while none is): the footsteps' ground, a clean slate of particles and prints. */
  onZone(z: ZoneHandle | null): void {
    const h = z as ZoneHandleImpl | null;
    this.ground = groundOf(z);
    this.steps.setGround(this.ground, h?.spec?.biome === 'cinder');
    this.biome = h?.spec?.biome ?? null;
    this.zoneBiome = this.biome;
    this.regions = h?.spec?.regions ?? null;
    this.regionNow = -1;
    this.ambient.setBiome(this.biome);
    this.ambient.setLook(null);
    this.d.regionAir?.(null);
    this.fish.setWater(this.ground);
    this.particles.clear();
    this.prints.clear();
    this.grass.clear();
    this.orbs.clear();
    this.bells.set([], null);
    this.ringForge.set(null);
    this.nightLine.set([], null);
    this.homeward.set([], null);
    this.tracks.clear();
    this.braziers.onZone(h?.group ?? null);
    this.meadow?.onZone(h);
    this.life.onZone(h, this.ground);
  }

  /** Per frame (the part-3 hook, after the actor pool): scaled ms. Zero allocation. */
  update(dtScaledMs: number): void {
    if (this.disposed) return;
    this.particles.update(dtScaledMs, this.d.camera);
    this.d.light(this.particles.light.value);
    const focus = this.d.focus();
    this.syncRegion(focus);
    this.steps.update(dtScaledMs / 1000, this.d.walkers, focus, this.d.wetness());
    this.grass.update(dtScaledMs / 1000, this.d.walkers, focus);
    const daylight = this.d.daylight();
    this.ambient.update(dtScaledMs, focus, daylight, this.d.camera);
    this.fish.update(dtScaledMs / 1000, focus, daylight);
    this.bells.update(dtScaledMs / 1000, this.d.camera, daylight);
    this.ringForge.update(dtScaledMs / 1000);
    this.nightLine.update(dtScaledMs / 1000, this.d.camera, daylight);
    this.homeward.update(dtScaledMs / 1000, this.d.camera, daylight);
    this.memories.update(dtScaledMs / 1000, this.d.camera, daylight);
    this.braziers.update(dtScaledMs, focus, !this.d.effects().shake);
    this.meadow?.update(dtScaledMs / 1000, focus, daylight);
    this.life.update(dtScaledMs / 1000, focus, daylight, this.d.hour?.() ?? 12, this.weather, this.biome, this.d.effects().shake);
    // cloud shadows by day, in the weather's coverage; shafts in the golden hours, thinned by cloud
    const w = weatherParams(this.weather);
    const clear = CLOUD_SHADE[this.weather];
    const day = Math.min(1, Math.max(0, (daylight - 0.15) / 0.45));
    setClouds(this.d.clouds, CLOUD_STRENGTH * day * clear, w.cloudCoverage);
    const sun = this.d.sun(_sunDir);
    this.shafts.update(dtScaledMs, focus, _sunDir, sun.color, shaftLevel(sun.golden, daylight, SHAFT_CLEAR[this.weather]));
    // frost settles under hail and melts after; the air over hot ground shimmers by day (not under reduced effects)
    const dtS = Math.max(0, dtScaledMs) / 1000;
    if (this.d.frost !== undefined) this.d.frost.value = stepFrost(this.d.frost.value, this.weather === 'hail' ? 1 : 0, dtS);
    const hz = this.d.haze;
    if (hz !== undefined) {
      const target = this.d.effects().shake ? hazeLevel(this.biome, daylight, this.weather) : 0;
      this.hazeNow += (target - this.hazeNow) * (1 - Math.exp(-dtS * 0.8));
      hz.amount.value = this.hazeNow * HAZE_UV;
      hz.time.value = (hz.time.value + dtS) % 3600;
    }
  }

  /**
   * A wild zone (SPEC §10.5.12): the region under the focus decides the motes (its biome's, or its look's) and the
   * heat haze, and a look's air its fog. Acts only when the focus crosses into another region (one raster read a frame).
   */
  private syncRegion(focus: Vector3): void {
    const rs = this.regions;
    if (rs === null) return;
    const i = rs.at(focus.x, focus.z);
    if (i === this.regionNow) return;
    this.regionNow = i;
    const r = i >= 0 ? rs.list[i] ?? null : null;
    this.biome = r?.biome ?? this.zoneBiome;
    this.ambient.setBiome(this.biome);
    const look = r?.look ?? null;
    this.ambient.setLook(look);
    this.d.regionAir?.(look === null ? null : REGION_AIR[look]);
  }

  /** The zone's weather, honor shadow and sky mood, and whether the air moves at all (off indoors): the motes. */
  setWeather(w: WeatherKind): void { this.weather = w; this.ambient.setWeather(w); }
  setShadow(level: number): void { this.ambient.setShadow(level); }
  setSkyMood(mood: 'majin' | 'tenjin' | null): void { this.ambient.setSkyMood(mood); }
  setAmbient(on: boolean): void { this.ambient.setOn(on); this.life.setOn(on); }

  /**
   * The encounter rustle: tall grass bursting round (x, y, z) as a wild encounter starts (the client calls it with the
   * battle's start). `strength` 0..1; reduced effects keep a few blades.
   */
  rustle(x: number, y: number, z: number, strength = 1): void {
    const s = Math.min(1.5, Math.max(0, strength)) * (this.d.effects().shake ? 1 : 0.3);
    this.particles.emit(WORLD_BURSTS.rustle, x, y, z, 0, 0, s);
    this.grass.rustle(x, z, s);
  }

  /**
   * A wild battle starts with the player at (x, y, z): in tall grass the grass bursts and shakes round them (`rustle`),
   * on the water a spray goes up; anywhere else nothing. Returns what played.
   */
  encounterAt(x: number, y: number, z: number): 'grass' | 'water' | null {
    const g = this.ground;
    if (g === null) return null;
    if (g.onWater(x, z)) {
      const s = this.d.effects().shake ? 1 : 0.3;
      this.particles.emit(WORLD_BURSTS.splash, x, y, z, 0, 0, 3 * s);
      this.particles.emit(WORLD_BURSTS.ripple, x, y, z, 0, 0, 1);
      return 'water';
    }
    if (classify(g, x, z) !== 'grass') return null;
    this.rustle(x, y, z, 1);
    return 'grass';
  }

  /** A battle's hits and falls (stage/battleStage.ts): dust and chips off the ring at (x, y, z), `k` of them, thrown along (dx, dz). */
  kick(x: number, y: number, z: number, k: number, dx = 0, dz = 0): void {
    const s = (this.d.effects().shake ? 1 : 0.4) * k;
    // puffs all round the feet, most of them the way the blow went, never one cloud before the body
    for (let i = 0; i < KICK_PUFFS; i++) {
      const a = (i / KICK_PUFFS) * Math.PI * 2 + 0.4; const c = Math.cos(a); const n = Math.sin(a); const r = 0.28 + 0.14 * k;
      const w = 0.5 + 0.5 * Math.max(0, c * dx + n * dz);
      this.particles.emit(WORLD_BURSTS.ringDust, x + c * r, y + 0.04, z + n * r, c + dx * 0.8, n + dz * 0.8, s * w);
    }
    this.particles.emit(WORLD_BURSTS.ringChips, x, y + 0.05, z, dx, dz, 0.8 * s);
  }

  /** The same without a ring (a wild battle): what lies there flies up, all round the feet and most of it the way the blow went; tall grass shakes. */
  scuff(x: number, y: number, z: number, k: number, dx = 0, dz = 0): void {
    const s = (this.d.effects().shake ? 1 : 0.4) * k;
    const kind = this.steps.scuff(x, y, z, dx, dz, s, this.d.wetness());
    if (kind === 'grass') this.grass.rustle(x, z, Math.min(1, s * 0.6));
  }

  /**
   * Followers with field powers (§10.7.9): the world's answer to a power at (x, y, z). `burn` flames and smoke off a
   * bramble, `dig` soil thrown up at a camp, `dive` a column of spray, `diveMark` a dark-water spot's slow ring and
   * bubbles, `sense` / `wanted` a mote on a ghost's haunt and `senseRing` / `wantedRing` where it walks now, `gust` a
   * glide's take-off along (dx, dz), `updraft` an Ewa Utopia updraft column's rising wisps and ring (emitted again and
   * again while the column is near), `updraftLift` the burst as a trainer rides one, `campfire` another trainer's fire (again and
   * again while it is near) and `warmth` somebody resting there. Reduced effects keep a few
   * particles.
   */
  field(kind: FieldFxKind, x: number, y: number, z: number, dx = 0, dz = 0): void {
    const s = this.d.effects().shake ? 1 : 0.4;
    const W = WORLD_BURSTS;
    const p = this.particles;
    switch (kind) {
      case 'burn': p.emit(W.flame, x, y, z, 0, 0, s * 1.4); p.emit(W.smoke, x, y, z, 0, 0, s); p.emit(W.ember, x, y + 0.4, z, 0, 0, 4 * s); break;
      case 'dig': p.emit(W.dig, x, y, z, 0, 0, 1.4 * s); p.emit(W.dust, x, y, z, 0, 0, 2 * s); break;
      case 'dive': p.emit(W.dive, x, y, z, 0, 0, 1.5 * s); p.emit(W.ripple, x, y, z, 0, 0, 1.6); p.emit(W.splash, x, y, z, 0, 0, 2 * s); break;
      case 'diveMark': p.emit(W.diveMark, x, y, z, 0, 0, 1); p.emit(W.bubble, x, y, z, 0, 0, s); break;
      case 'sense': p.emit(W.sense, x, y, z, 0, 0, 1); break;
      case 'senseRing': p.emit(W.senseRing, x, y, z, 0, 0, 1); p.emit(W.sense, x, y + 0.6, z, 0, 0, 2); break;
      case 'wanted': p.emit(W.wanted, x, y, z, 0, 0, 1); break;
      case 'wantedRing': p.emit(W.wantedRing, x, y, z, 0, 0, 1); p.emit(W.wanted, x, y + 0.6, z, 0, 0, 2); break;
      case 'campfire': p.emit(W.campFlame, x, y, z, 0, 0, s); break;
      case 'warmth': p.emit(W.campFlame, x, y, z, 0, 0, 4 * s); p.emit(W.ember, x, y + 0.3, z, 0, 0, 6 * s); break;
      case 'gust': p.emit(W.gust, x, y, z, dx, dz, s); break;
      case 'updraft': p.emit(W.updraft, x, y, z, 0, 0, s); p.emit(W.updraftRing, x, y, z, 0, 0, 1); break;
      case 'updraftLift': p.emit(W.updraftLift, x, y, z, 0, 0, s * 1.5); p.emit(W.gust, x, y, z, 0, 0, 2 * s); break;
    }
  }

  /**
   * Ewa Utopia's thrown orb and the lead's strike (§10.7.8): `trail` behind a flying orb, `flash` where it strikes,
   * `capture` round a creature pulled into it, `click` a wobble, `caught` the star burst, `burst` an orb breaking open,
   * `thud` a miss landing, `aimRing` the aimed creature's ring, `strike` a lead's hit, `wind` a flier's streaks.
   */
  catchFx(kind: CatchFxKind, x: number, y: number, z: number): void {
    const s = this.d.effects().shake ? 1 : 0.4;
    const W = WORLD_BURSTS;
    const p = this.particles;
    switch (kind) {
      case 'trail': p.emit(W.orbTrail, x, y, z, 0, 0, 1); break;
      case 'flash': p.emit(W.orbFlash, x, y, z, 0, 0, 1); p.emit(W.orbClick, x, y, z, 0, 0, s); break;
      case 'capture': p.emit(W.capture, x, y, z, 0, 0, s); break;
      case 'click': p.emit(W.orbClick, x, y, z, 0, 0, s); break;
      case 'caught': p.emit(W.catchStars, x, y, z, 0, 0, s); p.emit(W.catchRing, x, y, z, 0, 0, 1); break;
      case 'burst': p.emit(W.orbBurst, x, y, z, 0, 0, s); p.emit(W.orbFlash, x, y, z, 0, 0, 1); break;
      case 'thud': p.emit(W.dust, x, y, z, 0, 0, 2 * s); p.emit(W.orbClick, x, y, z, 0, 0, 0.5 * s); break;
      case 'aimRing': p.emit(W.aimRing, x, y, z, 0, 0, 1); break;
      case 'strike': p.emit(W.strike, x, y, z, 0, 0, s); p.emit(W.dust, x, y, z, 0, 0, 2 * s); break;
      case 'wind': p.emit(W.windStreak, x, y, z, 0, 0, s); break;
    }
  }

  /** The warm-up frame's objects (§10.1.2 step 8): the particle material and the print material. */
  warmupObjects(): Object3D[] {
    const fx = new Sprite(this.particles.material);
    fx.count = 1;
    const print = new InstancedMesh(this.prints.mesh.geometry, this.prints.material, 1);
    const motes = new Sprite(this.ambient.material);
    motes.count = 1;
    const shafts = new Mesh(this.shafts.mesh.geometry, this.shafts.material);
    const fish = new InstancedMesh(this.fish.mesh.geometry, this.fish.material, 1);
    return [fx, print, motes, shafts, fish, ...this.life.warmupObjects(), ...this.orbs.warmupObjects(), ...this.bells.warmupObjects(), ...this.ringForge.warmupObjects(), ...(this.meadow === null ? [] : [this.meadow.warmupObject()])];
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.particles.dispose();
    this.prints.dispose();
    this.ambient.dispose();
    this.shafts.dispose();
    this.fish.dispose();
    this.life.dispose();
    this.bells.dispose();
    this.ringForge.dispose();
    this.nightLine.dispose();
    this.homeward.dispose();
    this.memories.dispose();
    this.tracks.dispose();
    this.orbs.dispose();
    this.meadow?.dispose();
    this.root.removeFromParent();
  }
}
