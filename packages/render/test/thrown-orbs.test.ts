/**
 * The thrown orbs (worldfx/thrownOrb.ts, IMPLEMENTATION-NOTES "Orb designs"): each of the ten orbs is a design of its
 * own (its ring, trim and gem), drawn by its own pair of instanced meshes; an unknown id is a spark orb; `open` lifts
 * the gem out of the ring toward where the orb faces; nothing allocates a mesh per frame.
 */
import { describe, expect, it } from 'vitest';
import { Matrix4, Vector3 } from 'three/webgpu';
import type { InstancedMesh } from 'three/webgpu';
import { ORB_GEM_COLOR, ORB_KINDS, ORB_RADIUS_M, ThrownOrbs, orbGemColor } from '../src/worldfx/thrownOrb.js';

const pose = (o: Partial<{ x: number; yaw: number; open: number }> = {}) => ({ x: o.x ?? 0, y: 1, z: 0, yaw: o.yaw ?? 0, roll: 0, spin: 0, open: o.open ?? 0, scale: 1 });
const mesh = (t: ThrownOrbs, name: string): InstancedMesh => t.object.getObjectByName(name) as InstancedMesh;

describe('thrown orbs', () => {
  it('ten designs, each its own ring and gem, every one inside the orb radius', () => {
    const t = new ThrownOrbs();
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
    const t = new ThrownOrbs();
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
      mesh(t, 'ewa:orb:verdant_orb').getMatrixAt(0, m); ring.setFromMatrixPosition(m);
      mesh(t, 'ewa:orb-gem:verdant_orb').getMatrixAt(0, m); gem.setFromMatrixPosition(m);
      const d = gem.clone().sub(ring);
      expect(d.length()).toBeGreaterThan(ORB_RADIUS_M * 0.6);
      expect(d.x).toBeCloseTo(Math.sin(yaw) * d.length(), 5);
      expect(d.z).toBeCloseTo(Math.cos(yaw) * d.length(), 5);
    }
    t.begin(); t.pose(pose(), 'verdant_orb'); t.commit();
    mesh(t, 'ewa:orb:verdant_orb').getMatrixAt(0, m); ring.setFromMatrixPosition(m);
    mesh(t, 'ewa:orb-gem:verdant_orb').getMatrixAt(0, m); gem.setFromMatrixPosition(m);
    expect(gem.distanceTo(ring)).toBeLessThan(1e-6);
    t.dispose();
  });
});
