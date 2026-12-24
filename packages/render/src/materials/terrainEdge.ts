/**
 * Where one terrain layer gives way to the next (IMPLEMENTATION-NOTES "The ground comes alive"). The mesh cuts the layers on a
 * half-metre grid, so a rim was a polyline with corners. Now the layers overlap by `EDGE_BAND_M` and carry the signed
 * distances to the rims (`TERRAIN_EDGE_ATTRIBUTE`: metres into the path, metres into the worn earth, the layer); every pixel
 * of the band adds the same fine noise to them and keeps exactly one layer, so grit runs into grass grain by grain.
 * Geometry without the attribute (props of the same surface) keeps every pixel, and its program is what it was.
 */
import type { Node, NodeBuilder } from 'three/webgpu';
import { Fn, abs, attribute, bool, cameraPosition, distance, float, positionWorld, smoothstep, texture } from 'three/tsl';
import { CLOUD_TILE, cloudField } from './clouds.js';

export const TERRAIN_EDGE_ATTRIBUTE = 'ewaEdge';
/** How far each layer runs on past its rim (m): path, worn earth. More than the noise can move it. */
export const EDGE_BAND_M = Object.freeze({ path: 0.2, detail: 0.32 });
export const TERRAIN_EDGE = Object.freeze({
  /** how far the noise moves a rim (m), its two grain sizes (1 / m), and the distances over which it lies down (m) */
  path: 0.24, detail: 0.42, coarse: 1.5, fine: 5.2, near: 18, far: 50,
  /** the layers under a rim run on this far under it (m): a hair, so no seam opens */
  under: 0.012,
  /** the rim of a path lies in its own shade: how dark, how wide (m) */
  shade: 0.7, shadeM: 0.14,
});

type F = Node<'float'>;

/** The rims at this pixel: metres into the path and into the worn earth, noise added. */
function rims(): { path: F; detail: F; layer: F } {
  const e = attribute(TERRAIN_EDGE_ATTRIBUTE, 'vec3') as unknown as Node<'vec3'>;
  const E = TERRAIN_EDGE;
  const field = cloudField();
  const tap = (scale: number, shift: number): F => texture(field, positionWorld.xz.mul(scale / CLOUD_TILE).add(shift)).level(float(0)).x.sub(0.5).mul(2) as unknown as F;
  const n = tap(E.coarse, 0.13).mul(0.6).add(tap(E.fine, 0.41).mul(0.4)).mul(smoothstep(E.far, E.near, distance(positionWorld, cameraPosition))).toVar();
  return { path: e.x.add(n.mul(E.path)) as F, detail: e.y.add(n.mul(E.detail)) as F, layer: e.z as F };
}

const has = (b: NodeBuilder): boolean => (b as unknown as { hasGeometryAttribute(n: string): boolean }).hasGeometryAttribute(TERRAIN_EDGE_ATTRIBUTE);

/** Whether this pixel belongs to the layer being drawn (layers: 0 plaza, 1 path, 2 worn earth, 3 ground). */
export function terrainEdgeKeep(): Node<'bool'> {
  return Fn((_i: unknown, b: NodeBuilder) => {
    if (!has(b)) return bool(true);
    const r = rims();
    const u = TERRAIN_EDGE.under;
    const offPath = r.path.lessThan(u);
    const isPath = r.layer.lessThan(1.5).and(r.path.greaterThan(0));
    const isDetail = r.layer.greaterThan(1.5).and(r.layer.lessThan(2.5)).and(offPath).and(r.detail.greaterThan(0));
    const isGround = r.layer.greaterThan(2.5).and(offPath).and(r.detail.lessThan(u));
    return r.layer.lessThan(0.5).or(isPath).or(isDetail).or(isGround);
  }, 'bool')() as unknown as Node<'bool'>;
}

/** The colour multiplier along a path's rim (1 away from it, and on everything that is not terrain). */
export function terrainEdgeShade(): Node<'float'> {
  return Fn((_i: unknown, b: NodeBuilder) => {
    if (!has(b)) return float(1);
    const r = rims();
    return smoothstep(0, TERRAIN_EDGE.shadeM, abs(r.path)).mul(1 - TERRAIN_EDGE.shade).add(TERRAIN_EDGE.shade);
  }, 'float')() as unknown as Node<'float'>;
}
