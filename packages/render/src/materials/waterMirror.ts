/**
 * What stands on a zone's horizon, mirrored in its water (SPEC §10.5.14, 2026-12-25). The far land is too far for a second render of it and always the
 * same seen from a lake, so it is drawn once, while the zone is built, into a strip that goes round the compass (`bakeMirror`), and the water
 * looks up what its reflection meets: a wall `r` metres off, so that a peak moves in the water as it does over it. Where the strip is empty the
 * water shows the sky as before. One texture and a few uniforms for all water; a zone without a strip has its share at 0 and never samples it.
 */
import { ClampToEdgeWrapping, DataTexture, LinearFilter, RGBAFormat, RepeatWrapping, Vector3, Vector4 } from 'three/webgpu';
import type { BufferGeometry, Node, UniformNode } from 'three/webgpu';
import { Fn, If, abs, cameraPosition, dot, float, length, max, mix, normalize, oneMinus, positionWorld, pow, sqrt, texture, varying, vec2, vec4 } from 'three/tsl';
import { passUniform } from '../perPass.js';

export const MIRROR = Object.freeze({
  w: 768, h: 96,
  /** the strip reaches this high over the horizon (tangent of the angle) */
  top: 0.95,
  /** the water's own ripple in the picture (0 = a mirror), its reflectance looked at straight, and the haze over what it shows */
  ripple: 0.7, f0: 0.074, haze: 0.28,
  /** under this reflectance it is not looked up at all */
  least: 0.13,
});

const blank = (): Uint8Array<ArrayBuffer> => new Uint8Array(MIRROR.w * MIRROR.h * 4);
const strip = new DataTexture(blank(), MIRROR.w, MIRROR.h, RGBAFormat);
strip.wrapS = RepeatWrapping; strip.wrapT = ClampToEdgeWrapping; strip.magFilter = LinearFilter; strip.minFilter = LinearFilter; strip.generateMipmaps = false; strip.needsUpdate = true;

const v3 = (): UniformNode<'vec3', Vector3> => passUniform(new Vector3()) as unknown as UniformNode<'vec3', Vector3>;
export const WaterMirror = {
  /** x, z: the middle the strip was drawn from; y: the water's height there; w: how far the wall stands (0 = no strip) */
  at: passUniform(new Vector4()) as unknown as UniformNode<'vec4', Vector4>,
  /** the light on what it shows, and the haze over it, as the far land has them */
  light: v3(), low: v3(),
};

/** The strip of the zone that is shown, or none. */
export function showMirror(m: { readonly data: Uint8Array<ArrayBuffer>; readonly x: number; readonly y: number; readonly z: number; readonly r: number } | null): void {
  if (m === null) { WaterMirror.at.value.set(0, 0, 0, 0); return; }
  strip.image = { data: m.data, width: MIRROR.w, height: MIRROR.h }; strip.needsUpdate = true;
  WaterMirror.at.value.set(m.x, m.y, m.z, m.r);
}

/** Round the compass in 0..1 without an angle: the way round a square, the same in the strip and in the shader. */
const round = (x: number, z: number): number => { const a = x / (Math.abs(x) + Math.abs(z) || 1); return (z >= 0 ? 1 - a : 3 + a) / 4; };

/**
 * Where the water's reflection meets the horizon: its light (rgb), and how much of the sky's own reflection it stands before (a). Where the ray goes is
 * worked out at the corners of the water; a pixel looks it up. `tilt`: the ripple's slope there, which only shakes the picture.
 */
export function mirrorLight(tilt: Node<'vec2'>): Node<'vec4'> {
  const M = WaterMirror;
  /** x, z: where on the wall (1 = its radius), y: how high in the strip, w: the water's reflectance */
  const ray = varying(Fn(() => {
    const toEye = normalize(cameraPosition.sub(positionWorld)).toVar(); const flat = max(length(toEye.xz), 1e-3).toVar(); const dir = toEye.xz.div(flat).negate().toVar();
    const from = positionWorld.xz.sub(M.at.xz).toVar(); const b = dot(from, dir); const r = max(M.at.w, 1);
    const go = b.negate().add(sqrt(max(b.mul(b).sub(dot(from, from).sub(r.mul(r))), 0))).toVar(); const hit = from.add(dir.mul(go)).div(r);
    return vec4(hit.x, toEye.y.div(flat).mul(go).add(positionWorld.y.sub(M.at.y)).div(r).div(MIRROR.top), hit.y, float(MIRROR.f0).add(pow(oneMinus(max(toEye.y, 0)), 5).mul(1 - MIRROR.f0)));
  })()) as unknown as Node<'vec4'>;
  return Fn(() => {
    const out = vec4(0).toVar();
    // looked at steeply water mirrors next to nothing: no look-up under one's feet, nor from the air
    If(M.at.w.greaterThan(1).and(ray.y.lessThan(1)).and(ray.w.greaterThan(MIRROR.least)), () => {
      const a = ray.x.div(abs(ray.x).add(abs(ray.z))); const at = ray.z.greaterThanEqual(0).select(oneMinus(a), a.add(3)).mul(0.25);
      const seen = texture(strip, vec2(at.add(tilt.x.mul(MIRROR.ripple * 0.2)), ray.y.add(tilt.y.mul(MIRROR.ripple)))).level(float(0)).toVar();
      const there = seen.a.mul(ray.w.sub(MIRROR.least).mul(12).min(1)).toVar();
      out.assign(vec4(mix(seen.rgb.mul(seen.rgb).mul(M.light), M.low, MIRROR.haze).mul(ray.w).mul(there), there));
    });
    return out;
  })() as unknown as Node<'vec4'>;
}

/** The strip: `g` as it is seen from (x, y, z), nearest in front. Colours as square roots, so that the dark ones keep their steps. */
export function bakeMirror(g: BufferGeometry, x: number, y: number, z: number): Uint8Array<ArrayBuffer> {
  const { w: W, h: H, top } = MIRROR; const out = blank(); const depth = new Float32Array(W * H).fill(Number.POSITIVE_INFINITY);
  const P = g.getAttribute('position').array; const C = g.getAttribute('color').array; const N = g.getAttribute('normal').array;
  const px = [0, 0, 0]; const py = [0, 0, 0]; const pd = [0, 0, 0];
  for (let t = 0; t < P.length; t += 9) {
    for (let k = 0; k < 3; k++) { const dx = P[t + k * 3]! - x; const dz = P[t + k * 3 + 2]! - z; const d = Math.hypot(dx, dz) || 1; pd[k] = d; px[k] = round(dx, dz) * W; py[k] = ((P[t + k * 3 + 1]! - y) / d / top) * H; }
    // over the seam of the strip: both ends of it
    const wrap = Math.max(px[0]!, px[1]!, px[2]!) - Math.min(px[0]!, px[1]!, px[2]!) > W / 2;
    if (wrap) for (let k = 0; k < 3; k++) if (px[k]! < W / 2) px[k] = px[k]! + W;
    for (const shift of wrap ? [0, -W] : [0]) {
      const ax = px[0]! + shift; const bx = px[1]! + shift; const cx = px[2]! + shift; const [ay, by, cy] = py as [number, number, number];
      const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(area) < 1e-6) continue;
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))); const x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx))); const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))); const y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy)));
      for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
        const u = i + 0.5; const v = j + 0.5;
        const c = ((bx - ax) * (v - ay) - (u - ax) * (by - ay)) / area; const b = ((u - ax) * (cy - ay) - (cx - ax) * (v - ay)) / area; const a = 1 - b - c;
        if (a < -0.001 || b < -0.001 || c < -0.001) continue;
        const d = a * pd[0]! + b * pd[1]! + c * pd[2]!; const o = j * W + i; if (d >= depth[o]!) continue; depth[o] = d;
        const lit = 0.72 + 0.28 * (a * N[t + 1]! + b * N[t + 4]! + c * N[t + 7]!);
        for (let q = 0; q < 3; q++) out[o * 4 + q] = Math.round(255 * Math.sqrt(Math.min(1, Math.max(0, (a * C[t + q]! + b * C[t + 3 + q]! + c * C[t + 6 + q]!) * lit))));
        out[o * 4 + 3] = 255;
      }
    }
  }
  return out;
}
