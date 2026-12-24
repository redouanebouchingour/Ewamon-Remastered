/** World effects: chimney smoke, leaves in the wind, birds and butterflies (worldfx/life.ts), and the broom of whoever sweeps. */
import { describe, expect, it } from 'vitest';
import { Group, MeshStandardNodeMaterial, PerspectiveCamera, Vector3 } from 'three/webgpu';
import { uniform } from 'three/tsl';
import type { ZoneId } from '@ewa/content';
import { FLYERS, Flyers, skyLook } from '../src/worldfx/flyers.js';
import { LEAF_LOOKS, WindLeaves, leafWeather } from '../src/worldfx/leaves.js';
import { LifeFx, chimneyTops } from '../src/worldfx/life.js';
import { SMOKE, hearthLevel } from '../src/worldfx/smoke.js';
import type { ZoneHandleImpl } from '../src/zone/builder.js';
import { buildHouse } from '../src/zone/generators/buildings.js';
import { BIOME_GENERATORS } from '../src/zone/generators/index.js';
import { BROOM_M, Broom } from '../src/stage/broom.js';
import { RIG } from '../src/sprites/creatureRig.js';
import { realSpec } from './zone-helpers.js';

const light = uniform(new Vector3(1, 1, 1));
const FLAT = { onWater: (x: number) => x > 20, surfaceY: () => 0 };

/** What the smoke reads of a built zone, without building it: the houses' geometries under their objects. */
function houses(id: ZoneId): ZoneHandleImpl {
  const spec = realSpec(id); const set = BIOME_GENERATORS[spec.generators]!; const group = new Group();
  const geometries = spec.buildings.map((b) => {
    const o = new Group(); o.name = `ewa:building:${b.id}`; o.position.set(b.x, 3, b.z); o.rotation.y = b.yaw; group.add(o);
    return buildHouse(set.building, b).lod0;
  });
  return { spec, group, geometries, disposed: false } as unknown as ZoneHandleImpl;
}

describe('chimney smoke', () => {
  it('most in the evening, some at breakfast, little at noon, never none; more where it is cold', () => {
    const at = (h: number): number => hearthLevel(h, 'grove', 'none');
    expect(at(19.5)).toBeGreaterThan(0.95);
    expect(at(7.5)).toBeGreaterThan(at(12) + 0.3);
    expect(at(12)).toBeGreaterThan(0.1);
    expect(at(0.5)).toBeGreaterThan(at(12));
    expect(Math.abs(at(23.99) - at(0))).toBeLessThan(0.02);
    expect(hearthLevel(12, 'sky', 'none')).toBeGreaterThan(at(12) + 0.2);
    for (let h = 0; h < 24; h += 0.25) for (const b of ['grove', 'cinder', 'sky'] as const) expect(hearthLevel(h, b, 'hail')).toBeLessThanOrEqual(1);
  });
  it('comes out of the chimneys the houses have, over their roofs', () => {
    for (const id of ['mirevale', 'cinderhold', 'skyrend'] as const) {
      const z = houses(id); const tops = chimneyTops(z);
      expect(tops.length, id).toBeGreaterThanOrEqual(3);
      expect(tops.length).toBeLessThanOrEqual(SMOKE.chimneys);
      for (const [x, y, zz] of tops) {
        expect(y).toBeGreaterThan(3 + 3.5);
        expect(z.spec.buildings.some((b) => Math.hypot(b.x - x, b.z - zz) < Math.hypot(b.w, b.d) / 2)).toBe(true);
      }
    }
  });
});

describe('leaves', () => {
  it('fly where something grows or burns, less in the rain, and only when wanted', () => {
    const l = new WindLeaves(light); const focus = new Vector3();
    l.setBiome('grove');
    for (let i = 0; i < 200; i++) l.update(1 / 60, focus, 'none', 0.8, 0.6, 1, true);
    expect(l.mesh.visible).toBe(true);
    for (let i = 0; i < 400; i++) l.update(1 / 60, focus, 'none', 0.8, 0.6, 1, false);
    expect(l.mesh.visible).toBe(false);
    l.setBiome('shrine'); l.update(1, focus, 'none', 0.8, 0.6, 1, true);
    expect(l.mesh.visible).toBe(false);
    expect(leafWeather('rain')).toBeLessThan(1);
    expect(LEAF_LOOKS.cinder!.share).toBe(1);
    l.dispose();
  });
});

describe('what flies', () => {
  const run = (f: Flyers, s: number, o: { day?: number; w?: 'none' | 'rain'; pace?: number; k?: number } = {}): number => {
    const at = new Vector3(0, 0, 0); const eye = new Vector3(0, 3, 9); let most = 0;
    for (let t = 0; t < s; t += 1 / 30) { at.x += (o.pace ?? 0) / 30; f.update(1 / 30, at, eye, 0, -1, o.day ?? 1, o.w ?? 'none', o.k ?? 1); most = Math.max(most, f.flying); }
    return most;
  };
  it('birds by day, gulls at the coast, bats over the graves at night, nothing in a hailstorm', () => {
    expect(skyLook('grove', 1, 'none')?.kind).toBe('cross');
    expect(skyLook('salt', 1, 'rain')?.kind).toBe('hang');
    expect(skyLook('grove', 0.1, 'none')).toBeNull();
    expect(skyLook('vesper', 0.1, 'none')?.night).toBe(true);
    expect(skyLook('salt', 1, 'hail')).toBeNull();
    expect(skyLook('rift', 1, 'none')).toBeNull();
  });
  it('a flock crosses, in view and over the horizon, and is gone', () => {
    const f = new Flyers(light); f.onZone(FLAT, 'grove', []);
    expect(run(f, 40)).toBeGreaterThanOrEqual(5);
    expect(f.mesh.visible || f.flying === 0).toBe(true);
    f.dispose();
  });
  it('a runner puts birds up out of the grass, a walker does not; butterflies keep to the flowers near by', () => {
    const f = new Flyers(light); let ups = 0; f.onStartle = (x, y) => { ups++; expect(y).toBe(0); expect(Number.isFinite(x)).toBe(true); };
    f.onZone({ onWater: () => false, surfaceY: () => 0 }, 'cinder', []);
    run(f, 12, { pace: 3 }); expect(ups).toBe(0);
    run(f, 12, { pace: 6.8 }); expect(ups).toBe(1);
    const b = new Flyers(light); b.onZone(FLAT, 'grove', [[3, 2], [60, 60]]);
    run(b, 3); expect(b.flying).toBeGreaterThanOrEqual(3);
    b.update(1 / 30, new Vector3(), new Vector3(0, 3, 9), 0, -1, 1, 'none', 0);
    expect(b.flying).toBe(0); expect(b.mesh.visible).toBe(false);
    expect(FLYERS.butterflies).toBeGreaterThan(0);
    f.dispose(); b.dispose();
  });
});

describe('the bundle', () => {
  it('is three draws; reduced effects leave the smoke and take the rest; indoors there is nothing', () => {
    const l = new LifeFx(light, new PerspectiveCamera(), null); const z = houses('mirevale');
    l.onZone(z, FLAT as never);
    const at = new Vector3();
    const step = (lively: boolean): void => { for (let i = 0; i < 900; i++) l.update(1 / 30, at, 1, 19, 'none', 'grove', lively); };
    step(true); expect(l.objects.filter((m) => m.visible).length).toBeGreaterThanOrEqual(2);
    step(false); expect(l.objects.map((m) => m.visible)).toEqual([true, false, false]);
    l.setOn(false); l.update(1 / 30, at, 1, 19, 'none', 'grove', true);
    expect(l.smoke.mesh.visible).toBe(false);
    expect(l.warmupObjects().length).toBe(3);
    l.dispose();
  });
});

describe('the broom', () => {
  it('has the people\'s bone count, and stands with its brush on the floor under both hands', () => {
    const m = new MeshStandardNodeMaterial(); const b = new Broom(m);
    expect(b.mesh.skeleton.bones.length).toBe(RIG.bones);
    const upper = new Vector3(0.05, 1.05, 0.25); const lower = new Vector3(0.1, 0.72, 0.42);
    b.hold(upper, lower, 0, 0.3); b.object.updateMatrixWorld(true);
    const foot = new Vector3(0, -BROOM_M / 1.6, 0).applyMatrix4(b.object.matrixWorld); const top = new Vector3().applyMatrix4(b.object.matrixWorld);
    expect(Math.abs(foot.y)).toBeLessThan(0.05);
    const line = top.clone().sub(foot).normalize();
    for (const h of [upper, lower]) expect(h.clone().sub(foot).cross(line).length()).toBeLessThan(0.01);
    // hands far apart: the brush is on the floor all the same
    b.hold(new Vector3(-0.2, 0.9, 0.2), new Vector3(0.14, 0.68, 0.28), 0, 0); b.object.updateMatrixWorld(true);
    expect(Math.abs(new Vector3(0, -BROOM_M / 1.6, 0).applyMatrix4(b.object.matrixWorld).y)).toBeLessThan(0.01);
    b.dispose(); m.dispose();
  });
});
