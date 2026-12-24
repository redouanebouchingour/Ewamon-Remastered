/**
 * SPEC §10.3.7: analytic height fog (no raymarch), assigned to `scene.fogNode` (read by `NodeManager.getFogNode`). The sky has
 * `material.fog = false`.
 *
 * Two layers (IMPLEMENTATION-NOTES "The painted sky"): the ground haze of the SPEC, in the zone's fog colour, that lies low
 * (`fogFalloff`), and the air itself, past `aerialStart`, at every height, in the colour the sky has at the horizon in that
 * direction (`horizonToward`), so the last hills stand in front of the sky as its own shade, warm toward a low sun.
 */
import { Color } from 'three/webgpu';
import type { Node, UniformNode } from 'three/webgpu';
import { cameraPosition, exp, fog, luminance, max, mix, oneMinus, positionView, positionWorld, vec3 } from 'three/tsl';
import { passUniform } from '../perPass.js';
import { createHorizonUniforms, drained, horizonToward, type HorizonUniforms } from './skyDress.js';

export interface FogUniforms {
  readonly fogColor: UniformNode<'color', Color>;
  readonly fogDensity: UniformNode<'float', number>;   // per metre of view distance past `fogStart`
  /** m of view distance before the fog starts (amended 2026-10-06): the diorama's focus stays clear, the far land hazes. */
  readonly fogStart: UniformNode<'float', number>;
  readonly fogBase: UniformNode<'float', number>;      // m; full height factor at/below
  readonly fogFalloff: UniformNode<'float', number>;   // per metre above the base
  /** the air: per metre of view distance past `aerialStart`, at every height; 0 = none */
  readonly aerialDensity: UniformNode<'float', number>;
  readonly aerialStart: UniformNode<'float', number>;
}

export interface HeightFog {
  readonly uniforms: FogUniforms;
  /** Assign to `scene.fogNode`. */
  readonly node: Node;
}

/**
 * §10.3.7 as amended 2026-10-06 (the M2 re-light, audit M2-spawn-noon-2): the fog starts `FOG_START_M` of view depth
 * from the camera and the grove density is 0.00486 per metre past it (the reference 0.018 × the zone palettes'
 * FOG_SCALE 0.27), so the player's feet at the default 26 m stop are 5.2 % fogged (was 16 %) while the skirt hills at
 * 60–150 m still recede into the haze (20–48 %). It is the default of every view without a zone palette (boot, the
 * part-3 lineup / inspector, the first frames before `loadZone` applies the zone's).
 */
export const FOG_START_M = 15;
export const GROVE_FOG_DENSITY = 0.018 * 0.27;
/** The air between you and the far land: clear for the first 36 m (what the diorama looks at), 17 % at 80 m, 38 % at 150 m. */
export const AERIAL = Object.freeze({ startM: 36, density: 0.0042 });

/** Grove defaults (§10.3.7): density 0.00486 (`GROVE_FOG_DENSITY`) past 15 m, base 0 m, falloff 0.35 / m, noon colour #b9c7a8. */
export function createHeightFog(horizon: HorizonUniforms = createHorizonUniforms()): HeightFog {
  const u: FogUniforms = {
    fogColor: passUniform(new Color('#b9c7a8')),
    fogDensity: passUniform(GROVE_FOG_DENSITY),
    fogStart: passUniform(FOG_START_M),
    fogBase: passUniform(0),
    fogFalloff: passUniform(0.35),
    aerialDensity: passUniform(AERIAL.density),
    aerialStart: passUniform(AERIAL.startM),
  };
  const depth = positionView.z.abs();
  const dist = depth.sub(u.fogStart).max(0);
  const hFall = exp(positionWorld.y.sub(u.fogBase).max(0).mul(u.fogFalloff).negate());   // 1 at/below base height, decays upward
  const low = oneMinus(exp(dist.mul(u.fogDensity).negate())).mul(hFall);
  const air = oneMinus(exp(depth.sub(u.aerialStart).max(0).mul(u.aerialDensity).negate()));
  const factor = oneMinus(oneMinus(low).mul(oneMinus(air)));
  // half-way into the haze a surface must not turn bluer than the haze itself: the air it is seen through is part grey
  const far = drained(horizonToward(positionWorld.sub(cameraPosition) as Node<'vec3'>, horizon), horizon).toVar();
  const airColour = mix(vec3(luminance(far)), far, air.mul(0.55).add(0.45));
  const colour = mix(u.fogColor, airColour, air.div(max(factor, 1e-4)));
  return { uniforms: u, node: fog(colour as unknown as Node<'color'>, factor) };
}

/** CPU mirror of the ground haze's factor (tests, and the harness's fog readbacks). `start` defaults to 0 (no clear zone). */
export function heightFogFactor(viewDistance: number, worldY: number, density: number, base: number, falloff: number, start = 0): number {
  const hFall = Math.exp(-Math.max(0, worldY - base) * falloff);
  return (1 - Math.exp(-Math.max(0, Math.abs(viewDistance) - start) * density)) * hFall;
}

/** CPU mirror of the air's factor. */
export function aerialFactor(viewDistance: number, density: number = AERIAL.density, start: number = AERIAL.startM): number {
  return 1 - Math.exp(-Math.max(0, Math.abs(viewDistance) - start) * density);
}
