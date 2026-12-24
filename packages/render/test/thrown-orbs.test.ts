/**
 * The thrown orbs (worldfx/thrownOrb.ts, IMPLEMENTATION-NOTES "Orb designs"): each of the ten orbs is a design of its
 * own (its ring, trim and gem), on two shared materials; an unknown id is a spark orb; `open` lifts
 * the gem out of the ring toward where the orb faces; nothing allocates a mesh per frame.
 */
import { describe, expect, it } from 'vitest';
import { Matrix4, Vector3 } from 'three/webgpu';
import type { Mesh } from 'three/webgpu';
import { ORB_GEM_COLOR, ORB_KINDS, ORB_RADIUS_M, ThrownOrbs, orbGemColor } from '../src/worldfx/thrownOrb.js';

const pose = (o: Partial<{ x: number; yaw: number; open: number }> = {}) => ({ x: o.x ?? 0, y: 1, z: 0, yaw: o.yaw ?? 0, roll: 0, spin: 0, open: o.open ?? 0, scale: 1 });
const mesh = (t: ThrownOrbs, name: string): Mesh => t.object.getObjectByName(name) as Mesh;
/** One orb of every kind has been thrown (its meshes exist from then on). */
const throwAll = (t: ThrownOrbs): void => { t.begin(); for (const k of ORB_KINDS) t.pose(pose(), k); t.commit(); };

describe('thrown orbs', () => {
  it('ten designs, each its own ring and gem, every one inside the orb radius', () => {
    const t = new ThrownOrbs(); throwAll(t);
    expect(ORB_KINDS).toHaveLength(10);
    const sizes = new Set<number>();
    for (const k of ORB_KINDS) {
      const ring = mesh(t, `ewa:orb:${k}`); const gem = mesh(t, `ewa:orb-gem:${k}`);
      expect(ring.geometry.getAttribute('ewaGlow')).toBeDefined();
      ring.geometry.computeBoundingSphere(); gem.geometry.computeBoundingSphere();
      // the trim (horns, flames, the crescent) may reach past the ring, the ring itself stays the orb's size
      expect(ring.geometry.boundingSphere!.radius).toBeLessThan(ORB_RADIUS_M * 1.75);
      expect(gem.geometry.boundingSphere!.radius).toBeLessThan(ORB_RADIUS_M);
      sizes.add(ring.geometry.getAttribute('position').count);
      expect(ORB_GEM_COLOR[k]).toMatch(/^#[0-9a-f]{6}$/);
    }
    // no two orbs share a body
    expect(sizes.size).toBeGreaterThanOrEqual(9);
    expect(new Set(Object.values(ORB_GEM_COLOR)).size).toBe(10);
    expect(orbGemColor('no_such_orb')).toBe(ORB_GEM_COLOR.spark_orb);
    t.dispose();
  });

  it('poses each kind on its own meshes; unknown ids draw as spark orbs; a frame clears the last', () => {
    const t = new ThrownOrbs(); throwAll(t);
    t.begin();
    t.pose(pose(), 'ember_orb');
    t.pose(pose({ x: 1 }), 'ember_orb');
    t.pose(pose({ x: 2 }), 'tide_orb');
    t.pose(pose({ x: 3 }), 'mystery');
    t.commit();
    expect(t.counts()).toEqual({ ember_orb: 2, tide_orb: 1, spark_orb: 1 });
    expect(mesh(t, 'ewa:orb:ember_orb').visible).toBe(true);
    expect(mesh(t, 'ewa:orb:dusk_orb').visible).toBe(false);
    t.begin(); t.commit();
    expect(t.counts()).toEqual({});
    expect(mesh(t, 'ewa:orb:ember_orb').visible).toBe(false);
    t.dispose();
  });

  it('open lifts the gem out toward where the orb faces; the ring stays', () => {
    const t = new ThrownOrbs();
    const m = new Matrix4(); const ring = new Vector3(); const gem = new Vector3();
    for (const yaw of [0, Math.PI / 2]) {
      t.begin(); t.pose(pose({ yaw, open: 1 }), 'verdant_orb'); t.commit();
      ring.setFromMatrixPosition(m.copy(mesh(t, 'ewa:orb:verdant_orb').matrix));
      gem.setFromMatrixPosition(m.copy(mesh(t, 'ewa:orb-gem:verdant_orb').matrix));
      const d = gem.clone().sub(ring);
      expect(d.length()).toBeGreaterThan(ORB_RADIUS_M * 0.6);
      expect(d.x).toBeCloseTo(Math.sin(yaw) * d.length(), 5);
      expect(d.z).toBeCloseTo(Math.cos(yaw) * d.length(), 5);
    }
    t.begin(); t.pose(pose(), 'verdant_orb'); t.commit();
    ring.setFromMatrixPosition(m.copy(mesh(t, 'ewa:orb:verdant_orb').matrix));
    gem.setFromMatrixPosition(m.copy(mesh(t, 'ewa:orb-gem:verdant_orb').matrix));
    expect(gem.distanceTo(ring)).toBeLessThan(1e-6);
    t.dispose();
  });

  it('ten kinds share two programs: one layout, two materials, no instancing; a kind exists once it is thrown', () => {
    const t = new ThrownOrbs();
    expect(t.object.children.length).toBe(3);                       // the aim's dots and one spark orb
    throwAll(t);
    const n = t.object.children.length; expect(n).toBe(1 + ORB_KINDS.length * 2);
    throwAll(t); expect(t.object.children.length).toBe(n);          // and once made they are kept
    const layout = (m: Mesh): string => Object.entries(m.geometry.attributes).map(([k, a]) => `${k}:${a.itemSize}`).sort().join() + (m.geometry.index === null ? '' : '+index');
    for (const part of ['ewa:orb', 'ewa:orb-gem']) {
      const all = ORB_KINDS.map((k) => mesh(t, `${part}:${k}`));
      expect(new Set(all.map(layout)).size).toBe(1); expect(new Set(all.map((m) => m.material)).size).toBe(1);
      for (const m of all) expect((m as unknown as { isInstancedMesh?: boolean }).isInstancedMesh).toBeUndefined();
    }
    expect(t.warmupObjects()).toHaveLength(3);
    t.dispose();
  });
});
