/**
 * M3 review (M2-sprite-edge-2, M2-link-east-5, M3-all-4): tall grass and ground tufts are tapered blade strips with a
 * per-biome shape, not flat cards; and the DOF node's tap weight (render Part 4 Open 6, the speckle).
 */
import { describe, expect, it } from 'vitest';
import type { BufferGeometry } from 'three/webgpu';
import { GRASS_SHAPES, buildGroundTuft, buildTallGrass, grassShapeOf } from '../src/zone/generators/nature.js';
import { TAP_FLOOR, dofTapWeight } from '../src/post/dof.js';

const tris = (g: BufferGeometry): number => (g.index ? g.index.count : g.getAttribute('position').count) / 3;

function topY(g: BufferGeometry): number {
  const p = g.getAttribute('position');
  let y = -Infinity;
  for (let i = 0; i < p.count; i++) y = Math.max(y, p.getY(i));
  return y;
}

/** Vertices within 1 mm of the highest point: a pointed blade tip has its two-sided pair (2), a card top edge 4+. */
function verticesAtTop(g: BufferGeometry): number {
  const p = g.getAttribute('position');
  const top = topY(g);
  const seen = new Set<string>();
  for (let i = 0; i < p.count; i++) if (top - p.getY(i) < 1e-3) seen.add(`${p.getX(i).toFixed(3)},${p.getZ(i).toFixed(3)}`);
  return seen.size;
}

describe('tall grass blades', () => {
  it.each(Object.keys(GRASS_SHAPES))('%s: lod0 is ≥ 60 triangles of tapered blades, lod1 fewer, lod2 four broad points and no flat edge', (biome) => {
    const g = buildTallGrass('tall_grass', 1234, grassShapeOf(biome));
    expect(tris(g.lod0)).toBeGreaterThanOrEqual(60);
    expect(tris(g.lod1)).toBeLessThan(tris(g.lod0));
    expect(tris(g.lod2)).toBe(8);
    expect(verticesAtTop(g.lod2)).toBeLessThanOrEqual(2);
    // the highest point of the clump is a blade tip (one point, front + back twin within 5 mm), never a flat edge
    expect(verticesAtTop(g.lod0)).toBeLessThanOrEqual(2);
    const s = GRASS_SHAPES[biome]!;
    expect(topY(g.lod0)).toBeLessThanOrEqual(s.height[1]);
  });

  it('biomes differ in height and blade count (the snow tussock is short, the dune grass tall)', () => {
    const h = (b: string): number => topY(buildTallGrass('tall_grass', 77, grassShapeOf(b)).lod0);
    expect(h('salt')).toBeGreaterThan(h('sky') + 0.15);
    expect(tris(buildTallGrass('tall_grass', 77, grassShapeOf('storm')).lod0)).toBeGreaterThan(tris(buildTallGrass('tall_grass', 77, grassShapeOf('cinder')).lod0));
    expect(grassShapeOf('no-such-biome')).toBe(GRASS_SHAPES.grove);
  });

  it('a ground tuft is short blades (no X of two crossed cards at lod0)', () => {
    const t = buildGroundTuft('tall_grass', 99, grassShapeOf('grove'));
    expect(tris(t.lod0)).toBeGreaterThanOrEqual(40);
    expect(topY(t.lod0)).toBeLessThan(0.5);
    expect(verticesAtTop(t.lod0)).toBeLessThanOrEqual(2);
  });
});

describe('DOF tap weight', () => {
  it('an in-focus tap keeps only the floor weight (no gather leak), a bright tap is damped (no speckle)', () => {
    expect(dofTapWeight(0, [0.5, 0.5, 0.5])).toBeCloseTo(TAP_FLOOR / 1.5, 6);
    expect(dofTapWeight(1, [0.2, 0.2, 0.2])).toBeGreaterThan(dofTapWeight(0.1, [0.2, 0.2, 0.2]));
    // a glint 20× the neighbourhood's luminance adds 4.8× its light to the disc, not 20× (the equal-weight gather)
    const dim = dofTapWeight(1, [0.2, 0.2, 0.2]) * 0.2;
    const hot = dofTapWeight(1, [4, 4, 4]) * 4;
    expect(hot / dim).toBeLessThan(5);
  });
});
