/**
 * World effects (SPEC §10.7.8): cloud shadows. Every library surface (terrain, props, buildings, scatter, water) is
 * darkened under a slow noise field that drifts with the wind, so shadows of clouds sweep over the sculpted ground and
 * the cliffs and terraces read by their light. One shared uniform (`SharedUniforms.clouds`: strength, coverage,
 * scale, drift); strength 0 leaves the colour exactly as it was (night, the harvested look, an interior).
 * 2026-10-25 (performance): the two noise octaves run only while the strength is above 0 (`If` on the uniform), so a
 * night, an overcast sky or an interior pays nothing for them.
 */
import type { Node, UniformNode, Vector4 } from 'three/webgpu';
import { DataTexture, LinearFilter, RedFormat, RepeatWrapping, UnsignedByteType } from 'three/webgpu';
import { Fn, If, float, oneMinus, positionWorld, smoothstep, texture, vec2 } from 'three/tsl';
import { hash2 } from '../zone/prng.js';
import type { SharedUniforms } from './harvest.js';

/** The field's tile: noise periods along one edge, and texels a period. */
export const CLOUD_TILE = 16; const CLOUD_TEXELS = 16;
let field: DataTexture | null = null;

/**
 * The noise the cloud shadows are cut from: one tiling octave of gradient noise in a byte texture (256²), read twice. Every
 * lit pixel of the game asks for it, and two 3D Perlin noises there cost more than the light on most of them (2026-12-24).
 */
export function cloudField(): DataTexture {
  if (field !== null) return field;
  const n = CLOUD_TILE * CLOUD_TEXELS;
  const data = new Uint8Array(n * n);
  const grad = (ix: number, iz: number, dx: number, dz: number): number => {
    const a = hash2(((ix % CLOUD_TILE) + CLOUD_TILE) % CLOUD_TILE, ((iz % CLOUD_TILE) + CLOUD_TILE) % CLOUD_TILE, 77) * Math.PI * 2;
    return Math.cos(a) * dx + Math.sin(a) * dz;
  };
  const ease = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const x = c / CLOUD_TEXELS; const z = r / CLOUD_TEXELS;
    const ix = Math.floor(x); const iz = Math.floor(z); const fx = x - ix; const fz = z - iz;
    const u = ease(fx); const v = ease(fz);
    const a = grad(ix, iz, fx, fz) * (1 - u) + grad(ix + 1, iz, fx - 1, fz) * u;
    const b = grad(ix, iz + 1, fx, fz - 1) * (1 - u) + grad(ix + 1, iz + 1, fx - 1, fz - 1) * u;
    data[r * n + c] = Math.round(255 * Math.min(1, Math.max(0, (a * (1 - v) + b * v) * 0.6 + 0.5)));
  }
  field = new DataTexture(data, n, n, RedFormat, UnsignedByteType);
  field.name = 'ewa:cloud-field';
  field.wrapS = RepeatWrapping; field.wrapT = RepeatWrapping;
  field.minFilter = LinearFilter; field.magFilter = LinearFilter; field.generateMipmaps = false;
  field.needsUpdate = true;
  return field;
}

/** Cloud field defaults: a 1 / scale m feature size, the drift speed (m/s) along the wind. */
export const CLOUDS = Object.freeze({ scale: 0.024, driftMps: 2.2, edge: 0.12 });

/**
 * The colour multiplier under the clouds at this fragment: 1 − strength × cover, where cover eases from 0 to 1
 * around the coverage threshold of a two-octave noise drifting along `windDir`. `h` is the harvest blend (level 2
 * draws no cloud shadow). `at`: the ground point asked about (the meadow asks once a blade, in its vertex stage).
 */
export function cloudShade(u: SharedUniforms, h: Node<'float'>, at: Node<'vec2'> = positionWorld.xz as Node<'vec2'>): Node<'float'> {
  const c = u.clouds;
  if (c === undefined) return float(1);
  const cv = c as unknown as Node<'vec4'>;
  const drift = vec2(u.windDir.x, u.windDir.y).mul(u.windTime.mul(cv.w));
  const p = at.sub(drift).mul(cv.z);
  const cover = Fn(() => {
    const v = float(0).toVar();
    If(cv.x.greaterThan(0), () => {
      const field = cloudField();
      const n = texture(field, p.div(CLOUD_TILE)).level(float(0)).x.mul(0.65)
        .add(texture(field, p.mul(2.7 / CLOUD_TILE).add(vec2(u.windTime.mul(0.0011), 0.37))).level(float(0)).x.mul(0.35));
      // coverage 0.35 (the clear default) shades about a third of the ground
      const t = oneMinus(cv.y);
      v.assign(smoothstep(t.sub(CLOUDS.edge), t.add(CLOUDS.edge), n));
    });
    return v;
  })();
  return float(1).sub(cv.x.mul(cover).mul(oneMinus(h)));
}

/** Writes the cloud uniform: strength 0..1 (0 = none), coverage 0..1, the field's scale and drift. */
export function setClouds(u: UniformNode<'vec4', Vector4> | undefined, strength: number, coverage: number): void {
  if (u === undefined) return;
  u.value.set(Math.max(0, Math.min(1, strength)), Math.max(0, Math.min(1, coverage)), CLOUDS.scale, CLOUDS.driftMps);
}
