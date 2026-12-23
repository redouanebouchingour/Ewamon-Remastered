/**
 * What a camera at eye level sees of a zone (SPEC §10.7.11): every tier of a prop in its own materials, far trees that
 * are trees, boulders bedded in the cliff, the scene lens, the drained colours, and the sky.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { PerspectiveCamera, Scene, Vector3 } from 'three/webgpu';
import type { BufferGeometry, Material, Mesh } from 'three/webgpu';
import { DRAIN_TINT, HARVEST_DRAIN, drainLight, drainShare } from '../src/materials/harvest.js';
import { linearRgb } from '../src/materials/graph.js';
import { surfaceDef, type SurfaceId } from '../src/materials/surfaces.js';
import { SKY_DRESS, nightShare, noonShare, squeezed } from '../src/lighting/skyDress.js';
import { sunElevationDeg } from '../src/lighting/daycycle.js';
import { NO_LENS, POST_PARAMS, PostStack, lensValues, tiltPlaneNormal } from '../src/post/pipeline.js';
import { ALL_EFFECTS } from '../src/descriptors.js';
import { buildZone, farForm, seatOnSlope } from '../src/zone/builder.js';
import { detailState, foliageRadius, setDetailRadius, setLodScale } from '../src/zone/detail.js';
import { Parts, box, propGeo } from '../src/zone/geo.js';
import { TREE_SHAPES } from '../src/zone/generators/nature.js';
import { treeGeoOf, type ScatterTree } from '../src/zone/generators/set.js';
import { mockLibrary, realSpec } from './zone-helpers.js';

beforeAll(() => {
  const g = globalThis as unknown as { Image?: unknown };
  if (g.Image === undefined) g.Image = class { src = ''; onload: (() => void) | null = null; width = 1; height = 1; };
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  return () => warn.mockRestore();
});

/** The surface whose albedo a group's first vertex carries matches `s` (builders paint it, `Parts.build`). */
function wears(g: BufferGeometry, start: number, s: SurfaceId): boolean {
  const c = linearRgb(surfaceDef(s).albedo);
  const a = g.getAttribute('color');
  const v = g.index !== null ? g.index.getX(start) : start;
  return Math.abs(a.getX(v) - c.x) + Math.abs(a.getY(v) - c.y) + Math.abs(a.getZ(v) - c.z) < 0.004;
}

describe('every tier of a prop wears its own materials', () => {
  const cube = (p: Parts, s: SurfaceId, x: number): void => box(p, s, x, 0, 0, 1, 1, 1);

  it('a tier that lacks a surface of lod0, or has one more, still names each group by its surface', () => {
    const a = new Parts(); const b = new Parts(); const c = new Parts();
    cube(a, 'cobble', 0); cube(a, 'dirt', 2); cube(a, 'snow', 4);
    cube(b, 'snow', 4); cube(b, 'cobble', 0);
    cube(c, 'grave_moss', 0); cube(c, 'dirt', 2);
    const g = propGeo(a, b, c, null, ['dirt', 'cobble']);
    expect(g.surfaces).toEqual(['dirt', 'cobble', 'snow', 'grave_moss']);   // lod0's first, as before
    expect(g.groups.map((x) => x.surface)).toEqual(['dirt', 'cobble', 'snow']);
    for (const lod of [g.lod0, g.lod1, g.lod2]) for (const gr of lod.groups) expect(wears(lod, gr.start, g.surfaces[gr.materialIndex!]!)).toBe(true);
  });

  it.each([['forgewall', 19], ['vesperveil', 26], ['ash_route', 9]] as const)('%s: no draw group in the zone wears another surface; %i materials, as before', async (id, count) => {
    const lib = await mockLibrary();
    const h = buildZone(realSpec(id), { materials: lib, lighting: null, scene: new Scene() });
    const mats = new Set<Material>(); const wrong: string[] = [];
    h.group.traverse((o) => {
      const m = o as Mesh;
      if (m.isMesh !== true) return;
      const list = Array.isArray(m.material) ? m.material : [m.material];
      for (const x of list) mats.add(x);
      if (m.geometry.getAttribute('color') === undefined) return;
      for (const gr of m.geometry.groups) {
        const s = (list[gr.materialIndex ?? 0]!.userData as { ewaSurface?: SurfaceId }).ewaSurface;
        if (s !== undefined && !wears(m.geometry, gr.start, s)) wrong.push(`${o.name} as ${s}`);
      }
    });
    expect(wrong).toEqual([]);
    expect(mats.size).toBe(count);
    h.dispose();
  }, 60_000);
});

describe('far trees', () => {
  const tree = (shape: keyof typeof TREE_SHAPES): ScatterTree => ({ kind: `tree_${shape}`, shape: TREE_SHAPES[shape], bark: 'charred_timber', leaf: 'pine_needle', weight: 1 });
  const surfacesOf = (g: BufferGeometry, list: readonly SurfaceId[]): SurfaceId[] => g.groups.map((x) => list[x.materialIndex!]!);

  it('a dead tree and a pine keep trunk and shape; a leafy crown stays two crossed cards of leaf', () => {
    const dead = tree('dead'); const pine = tree('pine'); const oak = tree('oak');
    const gd = treeGeoOf(dead, 5); const gp = treeGeoOf(pine, 5); const go = treeGeoOf(oak, 5);
    expect(farForm(dead, gd)).toBe(gd.lod2);
    expect(surfacesOf(farForm(pine, gp), gp.surfaces).sort()).toEqual(['charred_timber', 'pine_needle']);
    const far = farForm(oak, go);
    expect(surfacesOf(far, go.surfaces)).toEqual(['pine_needle']);
    expect(far.getAttribute('position').count).toBe(12);
    // few enough triangles to stand by the hundred
    for (const g of [farForm(dead, gd), farForm(pine, gp)]) expect(g.getAttribute('position').count / 3).toBeLessThan(120);
  });
});

describe('boulders on a cliff', () => {
  const plane = (slope: number) => (x: number): number => x * slope;

  it('the foot lies in the face, deeper the steeper it is, and the rock is turned square to it', () => {
    let last = 0;
    for (const s of [1.1, 1.8, 3, 6]) {
      const y = plane(s);
      const at = seatOnSlope(y, 0, 0, 1)!;
      const deep = (y(at.x) - at.y) / Math.hypot(1, s);   // across the face
      expect(deep).toBeGreaterThan(0.1);
      expect(deep).toBeGreaterThanOrEqual(last - 1e-9);
      last = deep;
      const [ux, uy, uz] = at.up;
      expect(Math.hypot(ux, uy, uz)).toBeCloseTo(1, 9);
      expect(ux * 1 + uy * s).toBeCloseTo(0, 9);           // square to the line up the slope
    }
    expect(last).toBeCloseTo(0.28, 5);
  });

  it('in Deepcut the ring where a boulder is widest is in the ground nearly all round', async () => {
    const lib = await mockLibrary();
    const h = buildZone(realSpec('deepcut_route'), { materials: lib, lighting: null, scene: new Scene() });
    const m = h.scatterInstances().find((k) => k.kind === 'cliff_rock')!.matrices;
    let inside = 0; const n = m.length / 16;
    for (let i = 0; i < m.length; i += 16) {
      for (let k = 0; k < 8; k++) {
        const c = Math.cos((k / 8) * Math.PI * 2) * 0.7; const s = Math.sin((k / 8) * Math.PI * 2) * 0.7;
        const y = m[i + 1]! * c + m[i + 9]! * s + m[i + 13]!;
        if (y <= h.collider.sampleClamped(m[i]! * c + m[i + 8]! * s + m[i + 12]!, m[i + 2]! * c + m[i + 10]! * s + m[i + 14]!)) inside++;
      }
    }
    expect(n).toBeGreaterThan(1000);
    expect(inside / (n * 8)).toBeGreaterThan(0.8);
    h.dispose();
  }, 60_000);

  it('a needle of ground holds no boulder', () => {
    expect(seatOnSlope((x, z) => -6 * Math.hypot(x - 0.3, z), 0, 0, 1)).toBeNull();
  });
});

describe('the scene lens and the LOD scale', () => {
  const stack = (): { post: PostStack; cam: PerspectiveCamera } => {
    const cam = new PerspectiveCamera(40, 16 / 9, 0.5, 220);
    cam.position.set(3, 1.6, 8); cam.lookAt(0, 1.4, 0); cam.updateMatrixWorld();
    return { post: new PostStack({} as never, new Scene(), cam, 'webgpu', ALL_EFFECTS), cam };
  };
  const values = (p: PostStack): unknown => {
    const u = p.uniforms;
    return [u.dofRange.value, u.dofSharp.value, u.bokehScale.value, u.focusPoint.value.toArray(), u.planeNormal.value.toArray()];
  };

  it('in play the graph has the numbers it always had, and gets them back after a scene without a rebuild', () => {
    const { post, cam } = stack();
    const focus = new Vector3(1, 0, 2);
    post.setPixelRatio(1.25); post.setFocus(focus);
    const n = tiltPlaneNormal(cam.getWorldDirection(new Vector3()), new Vector3());
    const before = values(post);
    expect(before).toEqual([POST_PARAMS.dof.focalLength, 1, POST_PARAMS.dof.bokehPx * 1.25, [1, 0, 2], n.toArray()]);
    const graph = post.pipeline.outputNode;
    post.setLens({ focusM: 4, rangeM: 2, strength: 1 }); post.setFocus(focus);
    const fwd = cam.getWorldDirection(new Vector3());
    expect(post.uniforms.planeNormal.value.distanceTo(fwd)).toBeLessThan(1e-9);
    expect(post.uniforms.focusPoint.value.distanceTo(cam.position.clone().addScaledVector(fwd, 4))).toBeLessThan(1e-9);
    expect([post.uniforms.dofRange.value, post.uniforms.dofSharp.value, post.uniforms.bokehScale.value]).toEqual([2, 0, 8.75]);
    post.setLens(null); post.setFocus(focus);
    expect(values(post)).toEqual(before);
    expect(post.pipeline.outputNode).toBe(graph);
  });

  it('strength 0 has no circle of confusion anywhere, and a fade to it has no step', () => {
    expect(lensValues(NO_LENS, 1)).toMatchObject({ bokeh: 0, range: 1e9 });
    expect(lensValues({ focusM: 3, rangeM: 2, strength: 0.01 }, 1).range).toBeCloseTo(50, 6);
    expect(lensValues({ focusM: 3, rangeM: 2, strength: 0.5 }, 1).range).toBe(2);
    expect(lensValues({ focusM: NaN, rangeM: -1, strength: 9 }, 1)).toEqual({ focusM: NO_LENS.focusM, range: 0.05, bokeh: POST_PARAMS.dof.bokehPx * 3 });
  });

  it('only a scale over 1 widens the foliage radius', () => {
    const { radius, lodScale } = detailState;
    setDetailRadius(16);
    setLodScale(0.6); expect(foliageRadius()).toBe(16);
    setLodScale(1); expect(foliageRadius()).toBe(16);
    setLodScale(3); expect(foliageRadius()).toBe(48);
    setDetailRadius(radius); setLodScale(lodScale);
  });
});

describe('the harvest drains colour', () => {
  it('nothing at 0, some at level 1, nearly all at level 2', () => {
    expect(drainShare(0)).toBe(0);
    expect(drainShare(0.5)).toBeCloseTo(HARVEST_DRAIN.thin, 9);
    expect(drainShare(1)).toBeCloseTo(HARVEST_DRAIN.gone, 9);
    for (let i = 0; i < 20; i++) expect(drainShare((i + 1) / 20)).toBeGreaterThan(drainShare(i / 20));
  });

  it('the haze keeps its light and loses its hue', () => {
    const fog: [number, number, number] = [0.5, 0.2, 0.05];
    drainLight(fog, 0);
    expect(fog).toEqual([0.5, 0.2, 0.05]);
    const l = 0.2126 * 0.5 + 0.7152 * 0.2 + 0.0722 * 0.05;
    drainLight(fog, 1);
    expect(Math.max(...fog) - Math.min(...fog)).toBeLessThan(0.05);
    expect(0.2126 * fog[0] + 0.7152 * fog[1] + 0.0722 * fog[2]).toBeCloseTo(l, 2);
    expect(DRAIN_TINT[2]).toBeGreaterThan(DRAIN_TINT[0]);
  });
});

describe('the sky at eye level', () => {
  it('noon is squeezed under the ceiling, dusk and dawn are left alone', () => {
    expect(noonShare(sunElevationDeg(0.5))).toBe(1);
    for (const hour of [18.3, 19.5, 5.6]) expect(noonShare(sunElevationDeg(hour / 24))).toBe(0);
    expect(squeezed(0.2)).toBe(0.2);
    expect(squeezed(6)).toBeLessThanOrEqual(SKY_DRESS.ceil);
    expect(squeezed(2)).toBeGreaterThan(squeezed(0.6));
  });

  it('stars and moon: by night only, and behind an overcast sky or a harvested one', () => {
    expect(nightShare(sunElevationDeg(0.5), 0.35)).toBe(0);
    expect(nightShare(sunElevationDeg(0), 0.35)).toBe(1);
    expect(nightShare(sunElevationDeg(0), 0.85)).toBe(0);
    expect(nightShare(sunElevationDeg(0), 0.625)).toBeGreaterThan(0.3);
  });
});
