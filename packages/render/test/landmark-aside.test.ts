/**
 * A zone's landmark against the ground content gave it (IMPLEMENTATION-NOTES "The other landmarks"), and how it steps aside whole when it comes
 * between the lens and the player (`materials/occlusion.ts` `stepMark`, `stepAside`).
 */
import { ZONES, zonePlan } from '@ewa/content';
import { Vector3 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { OCCLUSION, createOcclusionUniforms, markInWay, setOcclusion, stepAside, stepMark, stepStand, type Landmark, type OcclusionState } from '../src/materials/occlusion.js';
import { heightClamped } from '../src/terrain/field.js';
import { BIOME_GENERATORS, SET_PIECE_BUILDERS } from '../src/zone/generators/index.js';
import { realSpec } from './zone-helpers.js';

const v = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);

describe('a landmark stands where content stops the player', () => {
  /** What one brushes through: reeds, cloth, leaves. */
  const SOFT = new Set(['tall_grass', 'prayer_silk', 'grove_leaf_canopy', 'laurel_leaf', 'banner_cloth']);
  it.each(ZONES.map((z) => z.id))('%s', (id) => {
    const spec = realSpec(id); const h = spec.heightfield; const sp = zonePlan(id).setPiece; const y0 = heightClamped(h, sp.x, sp.z); const c = Math.cos(sp.yaw); const s = Math.sin(sp.yaw);
    const at = (x: number, z: number): [number, number] => [sp.x + x * c + z * s, sp.z - x * s + z * c]; const ground = (x: number, z: number): number => heightClamped(h, ...at(x, z)) - y0;
    const g = SET_PIECE_BUILDERS[sp.id]!({ set: BIOME_GENERATORS[spec.generators], seed: spec.seed, ground }); const p = g.lod0.getAttribute('position');
    // the half metres where something stands at a trainer's height and content lets one walk
    const through = new Set<string>();
    for (const gr of g.lod0.groups) {
      if (SOFT.has(g.surfaces[gr.materialIndex ?? 0]!)) continue;
      for (let i = gr.start; i < gr.start + gr.count; i += 3) {
        const t = [0, 1, 2].map((k) => v(p.getX(i + k), p.getY(i + k), p.getZ(i + k))); const n = Math.min(40, Math.max(1, Math.ceil(Math.max(t[0]!.distanceTo(t[1]!), t[0]!.distanceTo(t[2]!), t[1]!.distanceTo(t[2]!)) / 0.3)));
        for (let a = 0; a <= n; a++) for (let b = 0; b <= n - a; b++) {
          const q = t[0]!.clone().addScaledVector(t[1]!, a / n).addScaledVector(t[2]!, b / n).addScaledVector(t[0]!, -(a + b) / n); const up = q.y - ground(q.x, q.z); if (up < 0.45 || up > 1.7) continue;
          const [x, z] = at(q.x, q.z); const [col, row] = [Math.round((x - h.originX) / h.step), Math.round((z - h.originZ) / h.step)];
          if (h.walkable[row * h.res + col]) through.add(`${Math.floor(q.x * 2)},${Math.floor(q.z * 2)}`);
        }
      }
    }
    // posts, a fire bowl's stand, the edge of a wall: a few square metres in all, never a wall across the way (the walk's own rails are 28 m long)
    expect(through.size / 4, [...through].slice(0, 12).join(' ')).toBeLessThan(id === 'mire_route' ? 13 : 10);
  });
});

describe('a landmark goes whole or stays whole', () => {
  const tower: Landmark = { x: 0, y: 0, z: 0, yaw: 0, reach: [4, 4], solid: [3, 3], top: 12 };
  const lens = (from: Vector3, feet: Vector3): OcclusionState => { const u = createOcclusionUniforms(); setOcclusion(u, from, feet, 1, 1); return u; };
  const run = (u: OcclusionState, m: Landmark | null, ms = 400): number => { for (let i = 0; i < ms / 16; i++) stepMark(u, m, 16); return u.markBox.value.w; };

  it('goes when it stands between the lens and the player, and comes back', () => {
    const u = lens(v(0, 4, 8), v(0, 0, -6)); expect(run(u, tower)).toBe(1);
    setOcclusion(u, v(0, 4, 20), v(0, 0, 10), 1, 1); expect(run(u, tower)).toBe(0);
  });
  it('stays for whoever leans on it, or walks along it', () => {
    expect(markInWay({ from: v(0, 4, 13), to: v(0, 0.9, 3.4) }, tower)).toBe(false);
    expect(markInWay({ from: v(9, 4, 3.4), to: v(-1, 0.9, 3.4) }, tower)).toBe(false);
    expect(markInWay({ from: v(3.4, 4, 9), to: v(3.4, 0.9, 0) }, tower)).toBe(false);
  });
  it('goes when the lens is in it, stays when the line passes over it, and one that is walked under never goes', () => {
    expect(markInWay({ from: v(0, 4, 3), to: v(0, 0.9, 12) }, tower)).toBe(true);
    expect(markInWay({ from: v(0, 9, 8), to: v(0, 6.9, -6) }, { ...tower, top: 5 })).toBe(false);
    expect(run(lens(v(0, 4, 8), v(0, 0, -6)), { ...tower, solid: null })).toBe(-1);
  });
  it('knows its turn', () => {
    const wall: Landmark = { ...tower, solid: [5, 0.5], reach: [5, 0.5], yaw: Math.PI / 2 };       // stands along z
    expect(markInWay({ from: v(5, 4, 3), to: v(-5, 0.9, 3) }, wall)).toBe(true);
    expect(markInWay({ from: v(3, 4, 6), to: v(3, 0.9, -6) }, wall)).toBe(false);
  });
  it('eases, and a battle or first person brings it back', () => {
    const u = lens(v(0, 4, 8), v(0, 0, -6)); stepMark(u, tower, OCCLUSION.asideMs / 2); expect(u.markBox.value.w).toBeCloseTo(0.5, 3);
    run(u, tower); setOcclusion(u, v(0, 4, 8), v(0, 0, -6), 0, 1); expect(run(u, tower)).toBe(0);
  });
  it('a square with a great tree: what hangs from its limbs goes with the tree', () => {
    const u = lens(v(0, 3, 4), v(0, 0, -5)); for (let i = 0; i < 40; i++) stepStand(u, v(0, 0, 0), 16);
    stepMark(u, tower, 16); expect(u.markBox.value.toArray()).toEqual([OCCLUSION.standHangM, OCCLUSION.standHangM, OCCLUSION.standFromM, 1]);
  });
});

describe('a stall or a lamp post by the line', () => {
  // x, z, radius, reach, height
  const LIST = [3, 0, 1.35, 1.95, 3, 0.2, 2, 0.35, 0.7, 3, 0, -3, 0.35, 0.7, 1.4];
  /** What the slots hold, the thing that is furthest gone first. */
  const slots = (u: OcclusionState): number[][] => u.aside.map((s) => s.value.toArray()).sort((a, b) => b[3]! - a[3]!);
  const run = (from: Vector3, feet: Vector3, list = LIST): number[] => { const u = createOcclusionUniforms(); setOcclusion(u, from, feet, 1, 1); for (let i = 0; i < 30; i++) stepAside(u, list, 16); return slots(u)[0]!; };
  it('the one the line runs through goes, whole', () => {
    expect(run(v(3, 4, 6), v(3, 0, -4))).toEqual([3, 0, 1.95, 1]);
    expect(run(v(0, 4, 8), v(0, 0, -1))).toEqual([0.2, 2, 0.7, 1]);
  });
  it('one beside the line stays; so does one the line passes over', () => {
    expect(run(v(-3, 4, 8), v(-3, 0, -4))[3]).toBe(0);
    expect(run(v(0, 6, 1.4), v(0, 2, -8), LIST.slice(10))[3]).toBe(0);
  });
  it('three at a time: the legs of a gate stand one behind the other', () => {
    const legs = [0, 0, 0.5, 0.9, 5, 0, 3, 0.5, 0.9, 5, 0.1, 6, 0.5, 0.9, 5, 6, 0, 0.5, 0.9, 5];
    const u = createOcclusionUniforms(); setOcclusion(u, v(0, 4, 8), v(0, 0, -2), 1, 1); for (let i = 0; i < 30; i++) stepAside(u, legs, 16);
    expect(u.aside.map((s) => s.value.y).sort()).toEqual([0, 3, 6]); expect(u.aside.map((s) => s.value.w)).toEqual([1, 1, 1]);
  });
  it('one that is gone keeps its place until it is back, however many are nearer', () => {
    const list = [3, 0, 1.35, 1.95, 3, -3, 0, 0.35, 0.7, 3, -3, 2, 0.35, 0.7, 3, -3, 4, 0.35, 0.7, 3];
    const u = createOcclusionUniforms(); setOcclusion(u, v(3, 4, 6), v(3, 0, -4), 1, 1); for (let i = 0; i < 30; i++) stepAside(u, list, 16);
    setOcclusion(u, v(-3, 4, 8), v(-3, 0, -2), 1, 1); stepAside(u, list, 16); const held = u.aside.find((s) => s.value.x === 3)!; expect(held.value.w).toBeGreaterThan(0.8); expect(held.value.w).toBeLessThan(1);
    for (let i = 0; i < 40; i++) stepAside(u, list, 16);
    expect(u.aside.map((s) => s.value.x)).toEqual([-3, -3, -3]); expect(u.aside.map((s) => s.value.w)).toEqual([1, 1, 1]);
  });
  it('goes up to what it carries: the leg of a gate, not the tower on it', () => {
    const u = createOcclusionUniforms(); setOcclusion(u, v(3, 4, 6), v(3, 0, -4), 1, 1); stepAside(u, LIST, 16); expect(u.asideTop.value.getComponent(u.aside.findIndex((s) => s.value.x === 3))).toBeCloseTo(3 + OCCLUSION.stallOverM, 6);
  });
  it('a zone without any', () => { const u = createOcclusionUniforms(); stepAside(u, [], 16); expect(u.aside.map((s) => s.value.w)).toEqual([0, 0, 0]); });
});
