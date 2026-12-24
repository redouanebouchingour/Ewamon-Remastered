/**
 * SPEC §10.2.4 triplanar sampling with world-constant tiling.
 *
 * Why not the stock `triplanarTexture` from `three/tsl`: its implementation reads `textureXNode.value`
 * at graph-build time and constructs fresh `texture(value, uv)` nodes, so the samples keep pointing at
 * the texture object that was bound when the graph was built. The library re-points maps in place
 * (placeholder → field → hero, §10.2.1) by assigning `baseNode.value`; only `texture(baseNode, uv)`
 * (which clones with `referenceNode = baseNode`) follows that re-point. Recorded in
 * IMPLEMENTATION-NOTES.md.
 */
import type { Node, TextureNode } from 'three/webgpu';
import { Fn, If, dFdx, dFdy, max, normalWorldGeometry, positionWorld, texture, vec3 } from 'three/tsl';

/**
 * A material map read at `at`. three also multiplies the uv by `Texture.matrix` for every map of every pixel; ours is always the
 * identity, so that is left out. (On the clone: three's `texture()` turns it on again for each.)
 */
export function mapAt(base: TextureNode, at: Node): Node<'vec4'> {
  const t = texture(base, at as never) as unknown as Node<'vec4'> & { setUpdateMatrix(on: boolean): unknown };
  t.setUpdateMatrix(false);
  return t;
}

/** A projection counts from this share of the normal on: ground up to about 14 degrees steep takes the one from above alone. */
export const TRIPLANAR_FROM = 0.24;
interface Graded { grad(x: Node, y: Node): Node<'vec4'> }

/**
 * Keijiro's StandardTriplanar blend over the world-space position, using the geometry's world normal
 * for the weights (so the blend does not depend on the normal-mapped normal being computed).
 *
 * 2026-12-24 (IMPLEMENTATION-NOTES "The ground comes alive"): most of the picture is ground, seen along the ground, where each
 * read is at its dearest (anisotropic). The projection from above is always read; the two from the sides only where the
 * surface leans enough to show them (`TRIPLANAR_FROM`), with explicit gradients so the branch is legal.
 *
 * @param base  the material's base texture node (re-pointable)
 * @param scale tiles per metre (`1 / metres`; 1/3 for the 3 m terrain tiles)
 */
export function triplanarSample(base: TextureNode, scale: Node<'float'>, position: Node<'vec3'> = positionWorld, normal: Node<'vec3'> = normalWorldGeometry): Node<'vec4'> {
  const pos = position;
  const n = normal.abs().normalize();
  const w = max(n.sub(TRIPLANAR_FROM), 0);
  const bf = w.div(w.dot(vec3(1.0)));
  const top = mapAt(base, pos.zx.mul(scale));
  return Fn(() => {
    const p = pos.mul(scale).toVar();
    const dx = dFdx(p).toVar(); const dy = dFdy(p).toVar();
    const b = bf.toVar();
    const c = top.mul(b.y).toVar();
    If(b.x.greaterThan(0), () => { c.addAssign((mapAt(base, p.yz) as unknown as Graded).grad(dx.yz, dy.yz).mul(b.x)); });
    If(b.z.greaterThan(0), () => { c.addAssign((mapAt(base, p.xy) as unknown as Graded).grad(dx.xy, dy.xy).mul(b.z)); });
    return c;
  })() as unknown as Node<'vec4'>;
}
