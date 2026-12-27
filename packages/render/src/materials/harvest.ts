/**
 * SPEC §10.2.3 `SharedUniforms` and §10.2.6 — the harvested look is ONE uniform read by every library
 * material (and, later, every billboard). Writing it allocates nothing and compiles nothing.
 */
import { Vector2, Vector4 } from 'three/webgpu';
import type { Node, UniformNode } from 'three/webgpu';
import { distance, float, luminance, mix, positionWorld, smoothstep, vec2, vec3 } from 'three/tsl';
import type { HarvestLevel } from '../descriptors.js';
import { passUniform } from '../perPass.js';
import { createOcclusionUniforms, type OcclusionState } from './occlusion.js';
import { CLOUDS } from './clouds.js';
import { createWaterBackdrop, type WaterBackdrop } from './waterBackdrop.js';

/** SPEC §10.2.3, verbatim. */
export interface SharedUniforms {
  readonly harvestLevel: UniformNode<'float', number>;   // 0 | 1 | 2 written by setHarvestLevel; materials read it as 0..2 and clamp
  /**
   * Addition (§10.7.11): a change of the look on its way across the zone: (x, z, radius, level). Inside `radius` metres of
   * (x, z) the surfaces already read `level`, outside still `harvestLevel`; radius 0 = none.
   */
  readonly harvestWave?: UniformNode<'vec4', Vector4>;
  /**
   * Addition (§10.7.18): circles of colour that stay in a grey zone, each (x, z, radius, 0); radius 0 = none. Inside one the surfaces read
   * as intact whatever `harvestLevel` says. A wave passes over them.
   */
  readonly harvestCircles?: readonly UniformNode<'vec4', Vector4>[];
  readonly wetness: UniformNode<'float', number>;        // 0..1; 'rain' ramps to 1 over 4 s, back over 12 s
  readonly windTime: UniformNode<'float', number>;       // seconds × timeScale
  readonly windDir: UniformNode<'vec2', Vector2>;        // unit xz
  readonly timeOfDay: UniformNode<'float', number>;
  /** Addition (IMPLEMENTATION-NOTES Part 5, M2-spawn-noon-9): the diorama occluder fade (materials/occlusion.ts). */
  readonly occlusion?: OcclusionState;
  /**
   * Addition (§10.7.8 world effects): `PUSHERS` walkers the tall grass bends away from, each (x, z, radius, strength);
   * strength 0 = none. Written by the world effects' `GrassPush`.
   */
  readonly push?: readonly UniformNode<'vec4', Vector4>[];
  /** Addition (§10.7.8 world effects): cloud shadows (strength, coverage, scale, drift); strength 0 = none (`clouds.ts`). */
  readonly clouds?: UniformNode<'vec4', Vector4>;
  /** Addition (§10.7.8 world effects): frost 0..1, ramped up under hail and back after it (`weatherSurface.ts`). */
  readonly frost?: UniformNode<'float', number>;
  /** Addition (IMPLEMENTATION-NOTES "Water backdrop without transmission"): the water graph's shared backdrop copy. */
  readonly waterBackdrop?: WaterBackdrop;
}

/** Circles of colour a zone can hold (§10.7.18): the fourth one makes the place whole, and there are none any more. */
export const HARVEST_CIRCLES = 3;

/** Pushers the grass reads (§10.7.8). */
export const PUSHERS = 4;

export function createSharedUniforms(): SharedUniforms {
  return {
    harvestLevel: passUniform(0).setName('ewaHarvestLevel'),
    harvestWave: passUniform(new Vector4(0, 0, 0, 0)).setName('ewaHarvestWave'),
    harvestCircles: Array.from({ length: HARVEST_CIRCLES }, (_, i) => passUniform(new Vector4(0, 0, 0, 0)).setName(`ewaHarvestCircle${i}`)),
    wetness: passUniform(0).setName('ewaWetness'),
    windTime: passUniform(0).setName('ewaWindTime'),
    windDir: passUniform(new Vector2(0.8, 0.6)).setName('ewaWindDir'),
    timeOfDay: passUniform(0.5).setName('ewaTimeOfDay'),
    occlusion: createOcclusionUniforms(),
    push: Array.from({ length: PUSHERS }, (_, i) => passUniform(new Vector4(0, 0, 1, 0)).setName(`ewaPush${i}`)),
    clouds: passUniform(new Vector4(0, 0.35, CLOUDS.scale, CLOUDS.driftMps)).setName('ewaClouds'),
    frost: passUniform(0).setName('ewaFrost'),
    waterBackdrop: createWaterBackdrop(),
  };
}

/** How far behind the wave's front a surface has turned completely (m). */
export const HARVEST_WAVE_SOFT_M = 7;

/** How soft the edge of a circle of colour is (m). */
export const HARVEST_CIRCLE_SOFT_M = 6;

/** The share of colour the circles give the point (x, z): 1 inside one, 0 outside all (the same edge as the shader's). */
export function circleShare(circles: readonly { readonly x: number; readonly z: number; readonly r: number }[], x: number, z: number): number {
  let most = 0;
  for (const c of circles) {
    if (c.r <= 0) continue;
    const k = Math.min(1, Math.max(0, (c.r - Math.hypot(x - c.x, z - c.z)) / Math.min(HARVEST_CIRCLE_SOFT_M, c.r)));
    most = Math.max(most, k * k * (3 - 2 * k));
  }
  return most;
}

/** What is left of the grey at `at` once the circles of colour are taken out: 1 outside all, 0 inside one. */
function outsideCircles(u: SharedUniforms, at: Node<'vec2'>): Node<'float'> | null {
  if (u.harvestCircles === undefined) return null;
  let left: Node<'float'> = float(1) as unknown as Node<'float'>;
  for (const c of u.harvestCircles) {
    // radius 0 lies below its own soft edge everywhere, so an empty one leaves everything as it is
    left = left.mul(smoothstep(c.z.sub(HARVEST_CIRCLE_SOFT_M), c.z.add(0.001), distance(at, vec2(c.x, c.y)).add(c.z.lessThanEqual(0).select(float(1), float(0))))) as unknown as Node<'float'>;
  }
  return left;
}

/** The look of whatever only knew the zone's level so far (creatures, shadows, prints): `harvestBlend` when it has the shared uniforms, else the level alone. */
export function harvestLook(level: UniformNode<'float', number>, shared: SharedUniforms | undefined): Node<'float'> {
  return (shared === undefined ? level.clamp(0, 2).div(2) : harvestBlend(shared)) as Node<'float'>;
}

/** §10.2.4 `h`: 0 intact … 1 harvested, `harvestLevel` over two outside the circles of colour (§10.7.18), or the wave's level behind its front (§10.7.11) at the ground point `at`. */
export function harvestBlend(u: SharedUniforms, at: Node<'vec2'> = positionWorld.xz as Node<'vec2'>): Node {
  const left = outsideCircles(u, at);
  const zone = u.harvestLevel.clamp(0, 2).div(2);
  const h = (left === null ? zone : zone.mul(left)) as typeof zone;
  const w = u.harvestWave;
  if (w === undefined) return h;
  const behind = float(1).sub(smoothstep(w.z.sub(HARVEST_WAVE_SOFT_M), w.z, distance(at, vec2(w.x, w.y))));
  return mix(h, w.w.clamp(0, 2).div(2), behind.mul(w.z.greaterThan(0).select(float(1), float(0))));
}

/** What is left when colour drains: a grey a shade cooler than neutral, per unit of luminance. */
export const DRAIN_TINT = Object.freeze([0.95, 1.0, 1.07] as const);
/**
 * How the harvested look takes the colour out of a surface: `thin` of it at level 1, `gone` at level 2, and the grey that
 * stays moves `lift` of the way to `ash` (linear albedo), so black and white lose their edge but shapes still read.
 */
export const HARVEST_DRAIN = Object.freeze({ thin: 0.4, gone: 0.94, lift: 0.35, ash: 0.2 });

/** The share of the colour that is gone at the blend `h` (0..1): `thin` at 0.5, `gone` at 1. */
export function drainShare(h: number): number {
  const { thin, gone } = HARVEST_DRAIN;
  const k = Math.min(1, Math.max(0, h));
  return k * (4 * thin - gone + (2 * gone - 4 * thin) * k);
}

/** `drainShare` as a node, of a blend already in 0..1. */
function drainNode(h: Node<'float'>): Node<'float'> {
  const { thin, gone } = HARVEST_DRAIN;
  return h.mul(float(4 * thin - gone).add(h.mul(2 * gone - 4 * thin))) as Node<'float'>;
}

/** §10.2.4: a surface colour with its colour drained by the harvest blend `h` (0 = untouched). */
export function harvestDrain(rgb: Node<'vec3'>, h: Node<'float'>): Node<'vec3'> {
  const { lift, ash } = HARVEST_DRAIN;
  return mix(rgb, vec3(...DRAIN_TINT).mul(mix(luminance(rgb), float(ash), lift)), drainNode(h)) as Node<'vec3'>;
}

/** The same for a tint that is multiplied onto a surface: grey of its own lightness. */
export function drainTint(tint: Node<'vec3'>, h: Node<'float'>): Node<'vec3'> {
  return mix(tint, vec3(luminance(tint)), drainNode(h)) as Node<'vec3'>;
}

/** The same for light that hangs in the air (the fog's linear colour, in place): no lift, so a night stays dark. */
export function drainLight(rgb: [number, number, number], h: number): void {
  const k = drainShare(h);
  if (k <= 0) return;
  const l = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  for (let c = 0; c < 3; c++) rgb[c] = rgb[c]! + (l * DRAIN_TINT[c]! - rgb[c]!) * k;
}

/** Coerces any number to a valid `HarvestLevel` (rounds, clamps to 0..2; NaN → 0). */
export function toHarvestLevel(l: number): HarvestLevel {
  if (!Number.isFinite(l)) return 0;
  const r = Math.round(l);
  return (r <= 0 ? 0 : r >= 2 ? 2 : 1) as HarvestLevel;
}

/** §10.2.3 / §10.3.6: wetness ramps to 1 over 4 s under rain and back to 0 over 12 s. */
export const WETNESS_RISE_S = 4;
export const WETNESS_FALL_S = 12;

/** Linear wetness ramp toward `target` (0 or 1). Pure; the rig calls it once per frame. */
export function stepWetness(current: number, target: number, dtS: number): number {
  if (!(dtS > 0)) return current;
  if (current < target) return Math.min(target, current + dtS / WETNESS_RISE_S);
  if (current > target) return Math.max(target, current - dtS / WETNESS_FALL_S);
  return current;
}
