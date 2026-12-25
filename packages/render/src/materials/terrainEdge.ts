/**
 * Where one terrain layer gives way to the next (IMPLEMENTATION-NOTES "The ground comes alive"). The mesh cuts the layers on a
 * half-metre grid, so a rim was a polyline with corners. Now the layers overlap by `EDGE_BAND_M` and carry the signed
 * distances to the rims (`TERRAIN_EDGE_ATTRIBUTE`: metres into the path, metres into the worn earth, the layer); every pixel
 * of the band adds the same fine noise to them and keeps exactly one layer, so grit runs into grass grain by grain.
 * The fourth number is how damp the ground is (the beds of the tall grass; a coast's shore and verges): a soft, darker shade.
 * Geometry without the attribute (props of the same surface) keeps every pixel of itself, and gives way before the player as any other
 * prop does; scattered pieces, and `snow` wherever it lies on boughs, give way at the lens with the leaves under them.
 */
import type { Node, NodeBuilder } from 'three/webgpu';
import { Fn, abs, attribute, clamp, bool, cameraPosition, distance, float, positionWorld, mix, smoothstep, texture, vec3 } from 'three/tsl';
import { CLOUD_TILE, cloudField } from './clouds.js';
import { keepFor, type OcclusionUniforms } from './occlusion.js';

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
  /** colour multiplier of wholly damp ground */
  damp: [0.54, 0.54, 0.54] as const,
});

type F = Node<'float'>;

/** The rims at this pixel: metres into the path and into the worn earth, noise added. */
function rims(): { path: F; detail: F; layer: F; damp: F } {
  const e = attribute(TERRAIN_EDGE_ATTRIBUTE, 'vec4') as unknown as Node<'vec4'>;
  const E = TERRAIN_EDGE;
  const field = cloudField();
  const tap = (scale: number, shift: number): F => texture(field, positionWorld.xz.mul(scale / CLOUD_TILE).add(shift)).level(float(0)).x.sub(0.5).mul(2) as unknown as F;
  const n = tap(E.coarse, 0.13).mul(0.6).add(tap(E.fine, 0.41).mul(0.4)).mul(smoothstep(E.far, E.near, distance(positionWorld, cameraPosition))).toVar();
  return { path: e.x.add(n.mul(E.path)) as F, detail: e.y.add(n.mul(E.detail)) as F, layer: e.z as F, damp: clamp(e.w.mul(n.mul(0.9).add(1)), 0, 1) as F };
}

const has = (b: NodeBuilder, name: string = TERRAIN_EDGE_ATTRIBUTE): boolean => (b as unknown as { hasGeometryAttribute(n: string): boolean }).hasGeometryAttribute(name);
/** A scatter draw's first matrix row (zone/instancing.ts `SCATTER_MATRIX_ROWS`; not imported: that file reads this library). */
const SCATTERED = 'ewaInstM0';

/** Whether this pixel belongs to the layer being drawn (layers: 0 plaza, 1 path, 2 worn earth, 3 ground). */
export function terrainEdgeKeep(occ?: OcclusionUniforms, snow = false): Node<'bool'> {
  return Fn((_i: unknown, b: NodeBuilder) => {
    if (!has(b)) return occ !== undefined ? keepFor(occ, snow || has(b, SCATTERED) ? 'leaf' : false, b) : bool(true);
    const r = rims();
    const u = TERRAIN_EDGE.under;
    const offPath = r.path.lessThan(u);
    const isPath = r.layer.lessThan(1.5).and(r.path.greaterThan(0));
    const isDetail = r.layer.greaterThan(1.5).and(r.layer.lessThan(2.5)).and(offPath).and(r.detail.greaterThan(0));
    const isGround = r.layer.greaterThan(2.5).and(offPath).and(r.detail.lessThan(u));
    return r.layer.lessThan(0.5).or(isPath).or(isDetail).or(isGround);
  }, 'bool')() as unknown as Node<'bool'>;
}

/** The colour multiplier along a path's rim and over damp ground (1 elsewhere, and on everything that is not terrain). */
export function terrainEdgeShade(): Node<'vec3'> {
  return Fn((_i: unknown, b: NodeBuilder) => {
    if (!has(b)) return vec3(1, 1, 1);
    const r = rims();
    const rim = smoothstep(0, TERRAIN_EDGE.shadeM, abs(r.path)).mul(1 - TERRAIN_EDGE.shade).add(TERRAIN_EDGE.shade);
    const damp = r.damp.mul(smoothstep(0.1, -0.05, r.path));   // a road stays dry
    return mix(vec3(1, 1, 1), vec3(...TERRAIN_EDGE.damp), damp).mul(rim);
  }, 'vec3')() as unknown as Node<'vec3'>;
}
