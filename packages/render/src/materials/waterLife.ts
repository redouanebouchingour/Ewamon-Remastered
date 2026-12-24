/**
 * World effects (SPEC §10.7.8): water that lives. Two terms of the §10.5.6 water graph, from its build-time
 * `depthBelow` attribute (level − terrain height):
 * - shore foam: a broken white band where the water meets the bank, breathing in and out with the clock;
 * - caustics: a moving net of light over the shallow bed, seen through the water (in the albedo, so the sun lights it
 *   and night hides it).
 * Each surface sets its own strengths (`SurfaceExtras.foam` / `.caustics`: the sea most, a pond less, the bog almost
 * none) as per-material uniforms: no program is added.
 */
import type { Node, UniformNode } from 'three/webgpu';
import { Fn, If, abs, cameraPosition, distance, float, max, mx_noise_float, oneMinus, positionWorld, pow, sin, smoothstep, vec3 } from 'three/tsl';

export const WATER_LIFE = Object.freeze({
  /** foam: band depth (m), breathing amplitude (m) and rate, noise scale, colour (linear) */
  foamDepthM: 0.17, foamBreathM: 0.035, foamHz: 0.2, foamScale: 3.4, foamColor: [0.72, 0.79, 0.81] as const,
  /** foam lines washing in parallel to the shore: spacing in depth (m), speed (m of depth / s) */
  lineDepthM: 0.07, lineSpeed: 0.04,
  /** caustics: shallow band (m), net scale, sharpness, brightness */
  causticsDeepM: 1.8, causticsScale: 1.25, causticsPower: 9, causticsGain: 0.12,
  /** the net is seen through the surface close by only (m): along the water the sky covers it */
  causticsNear: [5, 15] as const,
});

export interface WaterLife {
  /** 0..1 foam cover at this fragment */
  readonly foam: Node<'float'>;
  readonly foamColor: Node<'vec3'>;
  /** albedo added by the caustics */
  readonly caustics: Node<'float'>;
}

export function waterLife(depth: Node<'float'>, t: Node<'float'>, foamK: UniformNode<'float', number>, causticsK: UniformNode<'float', number>, h: Node<'float'>): WaterLife {
  const W = WATER_LIFE;
  const p = positionWorld.xz;
  // both noises only where they can show (the foam band; the shallows close by): open water runs none of them
  const n = Fn(() => {
    const v = float(0).toVar();
    If(depth.lessThan(W.foamDepthM + W.foamBreathM), () => { v.assign(mx_noise_float(vec3(p.mul(W.foamScale), t.mul(0.35))).mul(0.5).add(0.5)); });
    return v;
  })();
  const breathe = sin(t.mul(W.foamHz * 6.2832).add(n.mul(6))).mul(W.foamBreathM);
  const band = smoothstep(W.foamDepthM, 0, depth.add(breathe));
  // the lip at the bank, then thin lines washing in, all broken by the noise
  const lines = smoothstep(0.55, 0.95, sin(depth.div(W.lineDepthM).sub(t.mul(W.lineSpeed / W.lineDepthM)).mul(6.2832)).mul(0.5).add(0.5));
  const lip = smoothstep(0.6, 0.9, band);
  const foam = max(lip, lines.mul(band)).mul(smoothstep(0.42, 0.72, n.add(lip.mul(0.16)))).mul(foamK).mul(oneMinus(h));
  // two drifting ridge nets, the brighter wins: the classic caustic web
  const away = distance(positionWorld, cameraPosition);
  const net = Fn(() => {
    const v = float(0).toVar();
    If(depth.lessThan(W.causticsDeepM).and(away.lessThan(W.causticsNear[1])), () => {
      const q = p.mul(W.causticsScale);
      const r1 = pow(oneMinus(abs(mx_noise_float(vec3(q, t.mul(0.4))))), float(W.causticsPower));
      const r2 = pow(oneMinus(abs(mx_noise_float(vec3(q.mul(1.37).add(3.1), t.mul(0.31).add(7))))), float(W.causticsPower));
      v.assign(max(r1, r2));
    });
    return v;
  })();
  const shallow = smoothstep(W.causticsDeepM, 0.3, depth).mul(smoothstep(0, 0.2, depth));
  const caustics = net.mul(shallow).mul(causticsK).mul(W.causticsGain).mul(smoothstep(W.causticsNear[1], W.causticsNear[0], away)).mul(oneMinus(h)).mul(oneMinus(foam));
  return { foam: foam as Node<'float'>, foamColor: vec3(...W.foamColor), caustics: caustics as Node<'float'> };
}
