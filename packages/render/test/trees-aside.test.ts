/**
 * A tree before the lens goes or stays as one (materials/occlusion.ts, 2026-12-24: the camera sawed trees in half).
 */
import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three/webgpu';
import { OCCLUSION, createOcclusionUniforms, setOcclusion, stepStand, treeInWay } from '../src/materials/occlusion.js';
import { ScatterMatrices, ScatterMesh, SCATTER_TREE_ATTRIBUTE } from '../src/zone/instancing.js';
import { BoxGeometry, MeshBasicMaterial, Sphere } from 'three/webgpu';

/** The adventure view: 7 m behind the trainer, 3 m up. */
const line = { from: new Vector3(0, 3.1, 7), to: new Vector3(0, 0.9, 0) };

describe('a scattered tree', () => {
  it('goes whole when it stands between the lens and the trainer, or right by the lens', () => {
    for (const [x, z] of [[0, 3], [1.5, 5], [-2.4, 6], [3, 8], [0, 11]] as const) expect(treeInWay(line, x, 0, z)).toBe(1);
  });
  it('stays whole behind the trainer, beside them and off to the side', () => {
    for (const [x, z] of [[0, -2], [0.5, -8], [2, 0.2], [6.5, 3], [-7, 6]] as const) expect(treeInWay(line, x, 0, z)).toBe(0);
  });
  it('near the trainer the line runs under the crown: only the trunk itself is in the way', () => {
    expect(treeInWay(line, 0.4, 0, 1.4)).toBe(1);
    expect(treeInWay(line, 2.6, 0, 1.4)).toBe(0);
  });
  it('one whose top stays under the lens\' line hides nobody (the high camera over a wood)', () => {
    const high = { from: new Vector3(0, 24, 20), to: new Vector3(0, 0.9, 0) };
    expect(treeInWay(high, 0, 0, 5)).toBe(1);
    expect(treeInWay(high, 0, 0, 12)).toBe(0);
    expect(treeInWay(high, 0, 0, 5, 0.5)).toBe(0);
  });
  it('only trees carry the mark: a bush keeps the old rule', () => {
    const mk = (tree: boolean): ScatterMesh => new ScatterMesh(new BoxGeometry(), new MeshBasicMaterial(), new ScatterMatrices(1), null, new Sphere(), false, tree);
    expect(mk(true).geometry.hasAttribute(SCATTER_TREE_ATTRIBUTE)).toBe(true);
    expect(mk(false).geometry.hasAttribute(SCATTER_TREE_ATTRIBUTE)).toBe(false);
  });
});

describe('the great tree of a square', () => {
  const run = (from: Vector3, feet: Vector3, tree: Vector3, strength = 1, u = createOcclusionUniforms()) => {
    setOcclusion(u, from, feet, strength, 1);
    for (let i = 0; i < 30; i++) stepStand(u, tree, 16);
    return u;
  };
  const tree = new Vector3(0, 0, 0);
  it('eases away while its bole is before the lens, and back', () => {
    const u = createOcclusionUniforms();
    setOcclusion(u, new Vector3(0, 3, 2.5), new Vector3(0, 0, -4.6), 1, 1);
    stepStand(u, tree, 60);
    expect(u.stand.value.w).toBeGreaterThan(0); expect(u.stand.value.w).toBeLessThan(1);
    run(new Vector3(0, 3, 2.5), new Vector3(0, 0, -4.6), tree, 1, u);
    expect(u.stand.value.w).toBe(1);
    run(new Vector3(9, 3, -12), new Vector3(9, 0, -5), tree, 1, u);
    expect(u.stand.value.w).toBe(0);
  });
  it('stays when the trainer is on the lens\' side of it, and in first person', () => {
    expect(run(new Vector3(0, 3, 12), new Vector3(0, 0, 5), tree).stand.value.w).toBe(0);
    expect(run(new Vector3(0, 3, 2.5), new Vector3(0, 0, -4.6), tree, 0).stand.value.w).toBe(0);
  });
  it('a zone without one keeps the flag past every zone', () => {
    const u = run(new Vector3(0, 3, 2.5), new Vector3(0, 0, -4.6), tree);
    stepStand(u, null, 16);
    expect(u.stand.value.w).toBe(0); expect(Math.abs(u.stand.value.x)).toBeGreaterThan(1e5);
  });
  it('is out of reach of a stall beside the square', () => { expect(OCCLUSION.standHangM).toBeLessThan(5.2); });
});
