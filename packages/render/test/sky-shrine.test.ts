/** Skyrend's shrine from below (`zone/generators/sky.ts`): its one-sided roofs have an underside, and no tier floats over the one below. */
import { describe, expect, it } from 'vitest';
import type { BufferGeometry} from 'three/webgpu';
import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three/webgpu';
import { SKY_SET } from '../src/zone/generators/sky.js';

describe('sky_shrine', () => {
  const g = SKY_SET.setPieces['sky_shrine']!({ set: SKY_SET, seed: 7, ground: () => 0 });
  // front faces only, as the zone draws them
  const hits = (geo: BufferGeometry, from: Vector3, to: Vector3): number[] => new Raycaster(from, to.clone().sub(from).normalize()).intersectObject(new Mesh(geo, new MeshBasicMaterial())).map((h) => h.point.y);
  const up = (geo: BufferGeometry, x: number, y: number, z: number): number | undefined => hits(geo, new Vector3(x, y, z), new Vector3(x, y + 1, z))[0];

  it.each(['lod0', 'lod1', 'lod2'] as const)('%s: looking up under either eave one sees a soffit, not the sky', (lod) => {
    // outside the lintel (half 3.8 m) and outside the upper block (half 2.2 m), inside the lips
    for (const [x, z] of [[4.2, 0.4], [0.4, 4.2], [-4.2, -0.4], [4.1, 4.1]] as const) expect(up(g[lod], x, 1.5, z)).toBeCloseTo(3.98, 2);
    for (const [x, z] of [[2.5, 0.4], [0.4, -2.5]] as const) expect(up(g[lod], x, 5.8, z)).toBeCloseTo(6.58, 2);
  });

  it('the upper block goes down into the lower roof all round', () => {
    // level with where it used to end, from outside: its wall stands there, over the tiles
    for (const y of [5.12, 5.3]) {
      const h = new Raycaster(new Vector3(6, y, 0.5), new Vector3(-1, 0, 0)).intersectObject(new Mesh(g.lod0, new MeshBasicMaterial()))[0]!;
      expect(h.point.x).toBeCloseTo(2.2, 1);
    }
  });
});
