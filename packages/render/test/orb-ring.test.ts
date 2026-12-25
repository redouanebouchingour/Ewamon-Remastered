/** Rings made at the anvil of Cinderhold (worldfx/orbRing.ts, ringForge.ts): what a code draws, that no two marks look alike, that an orb wears it, and the anvil's own little machinery. */
import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three/webgpu';
import type { Box3, Mesh } from 'three/webgpu';
import { ORB_RADIUS_M, RING_KINDS, ThrownOrbs } from '../src/worldfx/thrownOrb.js';
import { orbRingGeometry, readRingCode, ringPlaceAngles, temperHex } from '../src/worldfx/orbRing.js';
import { RING_FORGE_LOOK, RingForgeFx } from '../src/worldfx/ringForge.js';

const size = (marks: (number | null)[]): Vector3 => { const g = orbRingGeometry({ metal: 'c', marks, temper: 'Fire' }); g.computeBoundingBox(); return (g.boundingBox as Box3).getSize(new Vector3()); };
const POSE = { x: 0, y: 1, z: 0, yaw: 0, roll: 0, spin: 0, open: 0, scale: 1 };

describe('a ring', () => {
  it('is read from seven letters, and from nothing else', () => {
    expect(readRingCode('s303031')).toEqual({ metal: 's', marks: [3, 0, 3, 0, 3], temper: 'Fire' });
    for (const bad of ['', 's30303', 'x303031', 's303034z', 's30303j']) expect(readRingCode(bad), bad).toBeNull();
  });

  it('has another outline for every mark', () => {
    const plain = size([null, null, null, null, null]);
    const horn = size([3, null, null, null, null]); const stud = size([1, null, null, null, null]); const wrap = size([2, null, null, null, null]); const notch = size([0, null, null, null, null]);
    expect(horn.y - plain.y).toBeGreaterThan(ORB_RADIUS_M * 0.35);
    expect(stud.y - plain.y).toBeGreaterThan(0.01);
    expect(wrap.z).toBeGreaterThan(plain.z);
    expect(notch.y - plain.y).toBeLessThan(0.01);
    // left and right alike
    for (const p of [1, 2, 3]) { const [a, b] = ringPlaceAngles(p); expect(Math.cos(a!)).toBeCloseTo(-Math.cos(b!), 1); expect(Math.sin(a!)).toBeCloseTo(Math.sin(b!), 1); }
  });

  it('takes its colour from whoever worked the bellows', () => {
    expect(temperHex('c', 'Fire')).not.toBe(temperHex('c', 'Water'));
    expect(temperHex('c', 'Fire')).not.toBe(temperHex('s', 'Fire'));
  });
});

describe('an orb in a ring of somebody\'s own', () => {
  it('keeps the gem of its kind, and an unknown ring is the shop\'s', () => {
    const t = new ThrownOrbs();
    t.begin(); t.pose(POSE, 'ember_orb', 's303031'); t.pose(POSE, 'ember_orb', 'nonsense'); t.pose(POSE, 'ember_orb'); t.commit();
    expect(t.counts()).toEqual({ ember_orb: 2, 'ember_orb:s303031': 1 });
    const gem = (n: string): Mesh => t.object.getObjectByName(`ewa:orb-gem:${n}`) as Mesh;
    expect(gem('ember_orb:s303031').geometry).toBe(gem('ember_orb').geometry);
    t.begin(); t.commit();
    expect(t.counts()).toEqual({});
    t.dispose();
  });

  it('does not pile up: the ones nobody throws make room', () => {
    const t = new ThrownOrbs(); const n = t.object.children.length;
    for (let i = 0; i < 60; i++) { t.begin(); t.pose(POSE, 'spark_orb', `c0${(i >> 6) & 3}${(i >> 4) & 3}${(i >> 2) & 3}${i & 3}1`); t.commit(); }
    expect(t.object.children.length - n).toBeLessThanOrEqual(2 * RING_KINDS);
    t.dispose();
  });
});

describe('the anvil', () => {
  const SPOT = { y: 0, anvil: { x: 3, z: 50 }, hearth: { x: 0, z: 50 }, bellows: { x: 0, z: 48 }, rail: { x0: 1, z0: 47, x1: 0, z1: 42 } } as const;
  const spot = { ...SPOT, bellows: { ...SPOT.bellows, yaw: 0 } };
  const make = (): RingForgeFx => { const o = new ThrownOrbs(); return new RingForgeFx(o.material); };

  it('is nowhere until a zone has it', () => {
    const f = make();
    expect(f.root.visible).toBe(false);
    f.set(spot); expect(f.root.visible).toBe(true);
    f.set(null); expect(f.root.visible).toBe(false);
    expect(f.coalsAt(new Vector3())).toBeNull();
    f.dispose();
  });

  it('heats the iron and the coals by degrees, and turns the iron the short way to where the hammer comes down', () => {
    const f = make(); f.set(spot);
    f.iron({ metal: 'i', marks: [null, null, null, null, null], temper: 'Fire' }, 1); f.fire(1);
    const iron = f.root.children.find((c) => (c as Mesh).material === f.hot && c.position.y === 0 && c.visible) ?? f.root.children[1]!;
    for (let i = 0; i < 90; i++) f.update(1 / 30);
    expect(iron.userData.heat).toBeGreaterThan(0.9);
    const upright = iron.quaternion.clone();
    f.turnTo(4); for (let i = 0; i < 60; i++) f.update(1 / 30);
    expect(iron.quaternion.angleTo(upright)).toBeCloseTo(Math.PI, 1);
    f.turnTo(null); for (let i = 0; i < 60; i++) f.update(1 / 30);
    expect(iron.quaternion.angleTo(upright)).toBeLessThan(0.05);
    expect(f.ironAt(new Vector3())!.y).toBeGreaterThan(RING_FORGE_LOOK.faceM);
    f.dispose();
  });

  it('hangs as many rings as the rail has room for', () => {
    const f = make(); f.set(spot);
    f.rail(Array.from({ length: 40 }, () => 'c333331'));
    const g = (f.root.getObjectByName('ewa:ringforge:rail') as Mesh).geometry; g.computeBoundingBox();
    expect(g.boundingBox!.min.z).toBeGreaterThan(41.5);
    f.rail([]); expect(f.root.getObjectByName('ewa:ringforge:rail')).toBeUndefined();
    f.dispose();
  });
});
