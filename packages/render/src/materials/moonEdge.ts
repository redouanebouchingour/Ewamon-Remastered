/**
 * Leaves against the moon (IMPLEMENTATION-NOTES "The painted sky"): at a grazing angle a standard material mirrors its light
 * completely, whatever its roughness, and a leaf's bent normal turns past that angle: a low moon behind a bush turned every
 * leaf white, as if frosted. By night foliage keeps a sliver of it: a silver rim, not a coat of ice. By day nothing changes.
 *
 * It moves with the shared `timeOfDay`, across the minutes in which neither sun nor moon gives light (§10.3.4, −4°), so the
 * switch is never seen.
 */
import type { MeshStandardNodeMaterial, Node, UniformNode } from 'three/webgpu';
import { float, fract, mix, oneMinus, smoothstep } from 'three/tsl';

/** The share of the mirrored light left by night, and the night in days since noon. */
export const MOON_EDGE = Object.freeze({ keep: 0.12, from: [0.337, 0.341] as const, to: [0.659, 0.663] as const });

/** 1 by day, `keep` by night. Pure mirror of the node. */
export function moonEdge(t: number): number {
  const n = t + 0.5 - Math.floor(t + 0.5);
  const s = (a: number, b: number): number => { const k = Math.min(1, Math.max(0, (n - a) / (b - a))); return k * k * (3 - 2 * k); };
  return 1 + (MOON_EDGE.keep - 1) * s(...MOON_EDGE.from) * (1 - s(...MOON_EDGE.to));
}

/** What a lighting model adds a light's mirrored part to (three's `reflectedLight`). */
interface Reflected { readonly directSpecular: { addAssign(n: Node): unknown } }
interface LightingModelLike { direct(input: { readonly reflectedLight: Reflected } & Record<string, unknown>, builder: unknown): void }

/**
 * Dims the direct lights' mirrored part of `m`. `specularF90` would be the natural handle, but three 0.186 passes a fixed
 * `f90: 1` to `BRDF_GGX` for direct light, so the sum itself is scaled on its way into `reflectedLight.directSpecular`.
 */
export function dimMoonEdge(m: MeshStandardNodeMaterial, timeOfDay: UniformNode<'float', number>): void {
  const host = m as unknown as { setupLightingModel(builder: unknown): LightingModelLike };
  const base = host.setupLightingModel;
  host.setupLightingModel = function dimmed(this: unknown, builder: unknown): LightingModelLike {
    const model = base.call(this, builder);
    const direct = model.direct.bind(model);
    const n = fract(timeOfDay.add(0.5));
    const night = smoothstep(...MOON_EDGE.from, n).mul(oneMinus(smoothstep(...MOON_EDGE.to, n)));
    const k = mix(float(1), float(MOON_EDGE.keep), night);
    model.direct = (input, b) => {
      const to = input.reflectedLight;
      const directSpecular = { addAssign: (v: Node): unknown => to.directSpecular.addAssign((v as Node<'vec3'>).mul(k)) };
      direct({ ...input, reflectedLight: { ...to, directSpecular } as Reflected }, b);
    };
    return model;
  };
}
