/** The bells of Skyrend (SPEC §10.7.13): what each wears, how the wind turns, and that nothing of it exists in a zone without bells. */
import { describe, expect, it } from 'vitest';
import { MeshStandardNodeMaterial, PerspectiveCamera } from 'three/webgpu';
import type { BufferGeometry, Mesh } from 'three/webgpu';
import { WIND_BELLS, WindBells } from '../src/worldfx/windBells';
import type { BellSpot } from '../src/worldfx/windBells';

const SPOTS: readonly BellSpot[] = [{ id: 'a', x: 0, z: 0, foot: 0, y: 8, size: 1 }, { id: 'b', x: 30, z: 5, foot: 2, y: 12, size: 1.9 }];
const cam = new PerspectiveCamera(40, 1.6, 0.1, 300); cam.position.set(0, 9, 14);

function make(): WindBells { const w = new WindBells(new MeshStandardNodeMaterial()); w.set(SPOTS, { x: 3, z: 3, y: 0, yaw: 0 }); return w; }
const meshes = (w: WindBells): Mesh[] => { const out: Mesh[] = []; w.root.traverse((o) => { if ((o as Mesh).isMesh) out.push(o as Mesh); }); return out; };
const finite = (g: BufferGeometry): boolean => Array.from(g.getAttribute('position').array).every(Number.isFinite);
const parts = (w: WindBells, i: number): boolean[] => (w.root.children.filter((o) => o.type === 'Group')[i]!.children as Mesh[]).map((m) => m.visible);

describe('the bells', () => {
  it('stand only where they are set; the solid parts share one material and its four attributes', () => {
    const w = make();
    expect(w.root.visible).toBe(true);
    const solid = meshes(w).filter((m) => m.material !== w.air);
    expect(new Set(solid.map((m) => m.material)).size).toBe(1);
    for (const m of solid) { expect(Object.keys(m.geometry.attributes).sort()).toEqual(['color', 'ewaGlow', 'normal', 'position']); expect(finite(m.geometry)).toBe(true); }
    w.set([], null);
    expect(w.root.visible).toBe(false);
    expect(w.root.children.filter((o) => o.type === 'Group')).toHaveLength(0);
    w.dispose();
  });

  it('wear a sock, themselves or a lamp; a sock that comes off falls and is gone', () => {
    const w = make();
    w.state('a', 'sock');
    expect(parts(w, 0)).toEqual([false, true, false]);
    w.state('a', 'bell');
    expect(parts(w, 0)).toEqual([true, true, false]); // the sock is on its way down
    for (let i = 0; i < 25; i++) w.update(0.1, cam, 1);
    expect(parts(w, 0)).toEqual([true, false, false]);
    w.state('a', 'lamp');
    expect(parts(w, 0)).toEqual([true, false, true]);
    expect(parts(w, 1)).toEqual([true, false, false]);
    w.dispose();
  });

  it('streamers lie in the wind and turn over with it; streaks and rings only for a flier; every number stays a number', () => {
    const w = make();
    const cloth = meshes(w).find((m) => m.name === 'ewa:windbells:cloth')!; const air = meshes(w).find((m) => m.name === 'ewa:windbells:air')!;
    const end = (): number => { const p = cloth.geometry.getAttribute('position').array; return p[(WIND_BELLS.segs - 1) * 36 + 3]!; };
    const alpha = (): number => { const c = air.geometry.getAttribute('aTint').array; let n = 0; for (let i = 3; i < c.length; i += 4) n += c[i]!; return n; };
    for (let i = 0; i < 20; i++) w.update(0.05, cam, 1);
    expect(end()).toBeLessThan(-2);
    expect(alpha()).toBeLessThan(0.001);
    w.wind(1);
    for (let i = 0; i < 30; i++) w.update(0.05, cam, 1);
    expect(end()).toBeGreaterThan(1);
    w.fly(true, 0, 10, 0); w.targets(['b']);
    for (let i = 0; i < 30; i++) w.update(0.05, cam, 1);
    expect(alpha()).toBeGreaterThan(5);
    w.ring('a'); w.update(0.05, cam, 0);
    expect(finite(cloth.geometry) && finite(air.geometry)).toBe(true);
    w.dispose();
  });
});
