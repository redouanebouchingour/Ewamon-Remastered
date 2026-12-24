/**
 * Photo mode's looks: a grade on top of the zone's own (`gradeNode`), on the finished, display-referred picture. One set of
 * uniforms, read behind a branch on `amount`: at 0 (always, outside photo mode) the picture passes through untouched and
 * nothing of this runs; choosing a look compiles nothing. TSL builder + CPU mirror for tests.
 *
 * In order, on a gamma 2 value (contrast and tints belong where the eye judges them): saturation, an S-curve, a tint for the
 * shadows and one for the lights, lifted blacks; then `amount` between the untouched picture and that.
 */
import { Fn, If, dot, mix, oneMinus, uniform, vec3 } from 'three/tsl';
import { Vector3 } from 'three/webgpu';
import type { Node, UniformNode } from 'three/webgpu';
import type { Rgb3 } from './grade.js';

export interface PhotoLook {
  /** 0 = black and white, 1 = as it is, up to 2 */
  readonly saturation: number;
  /** 0 = none .. 1 = a full S-curve; negative flattens */
  readonly contrast: number;
  /** how far black is lifted (0..1 of the gamma 2 range) */
  readonly fade: number;
  /** added to the darks / to the lights (gamma 2 values, may be negative) */
  readonly shadow: Rgb3;
  readonly light: Rgb3;
  /** added to the vignette at full strength */
  readonly vignette: number;
}

export const PHOTO_LOOK_IDS = ['postcard', 'newsprint', 'harbour', 'faded', 'floodlight', 'sepia'] as const;
export type PhotoLookId = (typeof PHOTO_LOOK_IDS)[number];

export const PHOTO_LOOKS: Readonly<Record<PhotoLookId, PhotoLook>> = Object.freeze({
  // a printed holiday card: full colours, warm lights
  postcard: { saturation: 1.22, contrast: 0.28, fade: 0, shadow: [0, 0, 0.015], light: [0.05, 0.025, -0.045], vignette: 0.08 },
  // the front page: black and white with ink in it
  newsprint: { saturation: 0, contrast: 0.9, fade: 0.03, shadow: [0, 0, 0], light: [0.012, 0.008, 0], vignette: 0.2 },
  // an overcast quay: cool and quiet
  harbour: { saturation: 0.62, contrast: 0.25, fade: 0.02, shadow: [-0.01, 0.018, 0.05], light: [-0.03, 0.004, 0.03], vignette: 0.12 },
  // a print that hung in the sun
  faded: { saturation: 0.72, contrast: -0.2, fade: 0.13, shadow: [0.035, 0.008, 0.03], light: [0.025, 0.012, -0.03], vignette: 0 },
  // a match under the lamps: teal darks, amber lights
  floodlight: { saturation: 1.1, contrast: 0.7, fade: 0, shadow: [-0.045, 0.022, 0.06], light: [0.075, 0.022, -0.075], vignette: 0.24 },
  // the first photograph of the Grove
  sepia: { saturation: 0.12, contrast: 0.35, fade: 0.05, shadow: [0.045, 0.012, -0.025], light: [0.055, 0.018, -0.07], vignette: 0.26 },
});

export interface LookUniforms {
  readonly amount: UniformNode<'float', number>;
  readonly saturation: UniformNode<'float', number>;
  readonly contrast: UniformNode<'float', number>;
  readonly fade: UniformNode<'float', number>;
  readonly shadow: UniformNode<'vec3', Vector3>;
  readonly light: UniformNode<'vec3', Vector3>;
}

export function createLookUniforms(): LookUniforms {
  return { amount: uniform(0), saturation: uniform(1), contrast: uniform(0), fade: uniform(0), shadow: uniform(new Vector3()), light: uniform(new Vector3()) };
}

/** Writes a look and its strength (0..1); null = none. */
export function setLook(u: LookUniforms, l: PhotoLook | null, amount: number): void {
  u.amount.value = l === null || !Number.isFinite(amount) ? 0 : Math.min(1, Math.max(0, amount));
  if (l === null) return;
  u.saturation.value = l.saturation;
  u.contrast.value = l.contrast;
  u.fade.value = l.fade;
  u.shadow.value.set(...l.shadow);
  u.light.value.set(...l.light);
}

/** Rec. 709 luma. */
const LUMA: Rgb3 = [0.2126, 0.7152, 0.0722];

/** TSL: the look over the graded picture `c` (display-linear 0..1). */
export function lookNode(c: Node<'vec3'>, u: LookUniforms): Node<'vec3'> {
  // the picture goes in as an argument: a closure would hide the whole post graph behind it from `collectOwnedNodes`
  const look = Fn(([picture]: [Node<'vec3'>]) => {
    const out = picture.toVar();
    If(u.amount.greaterThan(0), () => {
      const x = out.max(0).sqrt().toVar();
      const l = dot(x, vec3(...LUMA)).toVar();
      x.assign(mix(vec3(l), x, u.saturation).clamp(0, 1));
      x.assign(mix(x, x.mul(x).mul(x.mul(-2).add(3)), u.contrast));
      x.addAssign(mix(u.shadow, u.light, l));
      x.assign(x.mul(oneMinus(u.fade)).add(u.fade).clamp(0, 1));
      out.assign(mix(out, x.mul(x), u.amount));
    });
    return out;
  });
  return look(c) as unknown as Node<'vec3'>;
}

/** CPU mirror of `lookNode`. */
export function lookColor(c: Rgb3, l: PhotoLook, amount: number): [number, number, number] {
  const x = c.map((v) => Math.sqrt(Math.max(0, v)));
  const luma = x[0]! * LUMA[0] + x[1]! * LUMA[1] + x[2]! * LUMA[2];
  const clamp = (v: number): number => Math.min(1, Math.max(0, v));
  return x.map((v, i) => {
    let y = clamp(luma + (v - luma) * l.saturation);
    y += (y * y * (3 - 2 * y) - y) * l.contrast;
    y += l.shadow[i]! + (l.light[i]! - l.shadow[i]!) * luma;
    y = clamp(y * (1 - l.fade) + l.fade);
    return c[i]! + (y * y - c[i]!) * amount;
  }) as [number, number, number];
}
