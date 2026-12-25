/**
 * A wild battle has no ring (SPEC §10.7.5, stage/wildGround.ts): nothing is built, nobody looks on, the two stand on the ground
 * as it is, the grass is trodden round their feet only, and everything is as it was after.
 */
import { describe, expect, it, vi } from 'vitest';
import { Group, PerspectiveCamera, Texture, Vector3 } from 'three/webgpu';
import { ALL_EFFECTS } from '../src/descriptors.js';
import { createMaterialLibraryWith } from '../src/materials/library.js';
import { DioramaRig } from '../src/camera/rig.js';
import { BillboardPool } from '../src/sprites/billboard.js';
import type { AtlasDecoder } from '../src/sprites/atlas.js';
import { VfxSystem } from '../src/stage/vfx.js';
import { CharacterPool } from '../src/stage/actors.js';
import { STAGE, STAGE_COVER_SLOTS, Stage } from '../src/stage/battleStage.js';
import { REVEAL } from '../src/stage/groundCover.js';
import { WILD, wildRoom } from '../src/stage/wildGround.js';
import { COVER, MASK_HIDE_BELOW, SCATTER_MASK_SLOTS, ScatterMask } from '../src/zone/scatter.js';
import type { SpriteDescriptor } from '../src/contracts.js';

const decoder: AtlasDecoder = { decode: async (_url, crop) => ({ width: crop ? crop[2] : 2048, height: crop ? crop[3] : 2048, close: () => {} }) };
const desc = (id: string, heightM = 1): SpriteDescriptor => {
  const f = { atlas: 'a-001', rect: [0, 0.5, 0.5, 1] as const, px: [0, 0, 1024, 1024] as const, footV: 0.08, aspect: 1 };
  return { id, front: f, back: f, heightM, types: ['Grass'], isAlpha: false };
};
const me = { side: 0 as const, slot: 0 }; const them = { side: 1 as const, slot: 0 };

async function setup(slope = 0, day = 1) {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const lib = createMaterialLibraryWith({ baseUrl: '/m/', source: { load: async () => new Texture() }, fetchJson: async () => { throw new Error('none'); } });
  await lib.ready;
  const scene = new Group(); const cam = new PerspectiveCamera(28, 16 / 9, 0.5, 220);
  const sprites = new BillboardPool({ decoder, camera: cam });
  const actors = new CharacterPool({ harvestLevel: lib.uniforms.harvestLevel, camera: cam, viewport: () => ({ w: 1280, h: 720 }) });
  const rig = new DioramaRig(cam, { effects: () => ALL_EFFECTS });
  const dust = vi.fn();
  const stage = new Stage({ parent: scene, sprites, vfx: new VfxSystem(), rig, actors, materials: lib, effects: () => ALL_EFFECTS, harvestLevel: () => 0, camera: cam, viewport: () => ({ w: 1280, h: 720 }), dust, daylight: () => day });
  const f = rig.dioramaForward(new Vector3());
  const ground = (x: number, z: number): number => 3 + (x * f.x + z * f.z) * slope;
  stage.setGround({ sample: ground });
  const mask = new ScatterMask();
  const cut = { hide: vi.fn(), restore: vi.fn() }; const pad = { level: vi.fn(), restore: vi.fn() };
  stage.setGroundCover(mask, cut, pad);
  const run = (n = 40): void => { for (let i = 0; i < n; i++) { rig.update(16); stage.update(16, 16); } };
  return { lib, stage, rig, mask, cut, pad, run, ground, f, dust };
}
const shown = (s: Stage): string[] => s.arenaRoot.children.filter((o) => o.visible && /ring|curb|posts|beacons/.test(o.name)).map((o) => o.name);

describe('a wild battle', () => {
  it('raises nothing, cuts no slope, calls nobody, and lights no beacon by day', async () => {
    const { stage, run, pad, lib } = await setup();
    stage.dress({ x: 0, z: 0 }, 'grove', ['p1'], undefined, true);
    stage.setBattler(me, desc('a')); stage.setBattler(them, desc('b'));
    run();
    expect(shown(stage)).toEqual([]);
    expect(stage.spectatorIds).toEqual([]);
    expect(stage.beaconIntensity).toBe(0);
    expect(pad.level).not.toHaveBeenCalled();
    expect(stage.arenaRoot.position.y).toBeCloseTo(3, 9);        // nor does it rise out of the ground
    lib.disposeAll();
  });

  it('a trainer\'s battle after it has its ring, ropes, beacons and people again', async () => {
    const { stage, run, pad, lib } = await setup();
    stage.dress({ x: 0, z: 0 }, 'grove', ['p1'], undefined, true); run(); stage.undress(100); run();
    stage.dress({ x: 0, z: 0 }, 'grove', ['p1']); run();
    expect(shown(stage)).toHaveLength(4);
    expect(stage.spectatorIds.length).toBeGreaterThan(0);
    expect(stage.beaconIntensity).toBeCloseTo(STAGE.beaconIntensity, 3);
    expect(pad.level).toHaveBeenCalled();
    lib.disposeAll();
  });

  it('at night a little moonlight falls on the two, far less than a beacon', async () => {
    const { stage, run, lib } = await setup(0, 0);
    stage.dress({ x: 0, z: 0 }, 'grove', [], undefined, true); run();
    expect(stage.beaconIntensity).toBeCloseTo(STAGE.beaconIntensity * WILD.nightFill, 3);
    lib.disposeAll();
  });

  it('on a slope each stands on the ground under its own feet, and so do the trainers', async () => {
    const { stage, run, ground, lib } = await setup(0.12);
    stage.dress({ x: 0, z: 0 }, 'grove', [], undefined, true);
    stage.setBattler(me, desc('a')); stage.setBattler(them, desc('b', 1.8));
    run();
    const y: number[] = [];
    for (const r of [me, them]) { const p = stage.battler(r)!.feet(new Vector3()); expect(p.y).toBeCloseTo(ground(p.x, p.z), 5); y.push(p.y); }
    expect(y[1]! - y[0]!).toBeGreaterThan(0.3);
    // a lunge runs up the hill, not into it
    stage.setPose(me, 'lunge', 300); let up = 0;
    for (let i = 0; i < 20; i++) { stage.battler(me)!.update(16); run(1); const q = stage.battler(me)!.object.getWorldPosition(new Vector3()); up = Math.max(up, Math.abs(q.y - ground(q.x, q.z))); }
    expect(up).toBeLessThan(0.06);
    const t = stage.trainerSpot(0, new Vector3()); expect(t.y).toBeCloseTo(ground(t.x, t.z), 5);
    lib.disposeAll();
  });

  it('the grass lies down round the feet, stands behind the foe, and nothing tall is left half', async () => {
    const { stage, run, mask, f, rig, lib } = await setup();
    stage.dress({ x: 0, z: 0 }, 'grove', [], undefined, true);
    stage.setBattler(me, desc('a')); stage.setBattler(them, desc('b'));
    rig.pushIn({ x: 0, z: 0 }, 0);
    run();
    for (const r of [me, them]) { const p = stage.battler(r)!.feet(new Vector3()); expect(mask.factor(p.x, p.z, COVER.ground)).toBeLessThan(WILD.trodden + 0.02); }
    expect(mask.factor(f.x * 7, f.z * 7, COVER.ground)).toBe(1);
    expect(mask.factor(f.x * 5, f.z * 5, COVER.tree)).toBe(1);
    // on the lens' side the grass is short, at its own feet (under the panel) gone; bushes and trees are gone
    const p = rig.camera.position;
    expect(mask.factor(p.x * 0.95, p.z * 0.95, COVER.ground)).toBeLessThan(MASK_HIDE_BELOW);
    const r = Math.hypot(p.x, p.z); const h = Math.min(WILD.lensGrass, mask.factor((p.x / r) * (r - 5), (p.z / r) * (r - 5), COVER.ground)); expect(h).toBeGreaterThan(WILD.trodden - 0.01);
    for (const c of [COVER.small, COVER.large, COVER.tree]) { expect(mask.factor(p.x * 0.6, p.z * 0.6, c)).toBeLessThan(MASK_HIDE_BELOW); expect(mask.factor(0, 0, c)).toBeLessThan(MASK_HIDE_BELOW); }
    stage.undress(200); run();
    expect(mask.count).toBe(0);
    lib.disposeAll();
  });

  it('a bigger creature that comes in treads more', async () => {
    const { stage, run, mask, lib } = await setup();
    stage.dress({ x: 0, z: 0 }, 'grove', [], undefined, true);
    stage.setBattler(me, desc('a', 0.5)); stage.setBattler(them, desc('b')); run();
    const down = (): number => { const p = stage.battler(me)!.feet(new Vector3()); let n = 0; for (let a = 0; a < 6.28; a += 0.4) n += mask.factor(p.x + Math.sin(a) * 1.4, p.z + Math.cos(a) * 1.4, COVER.ground); return n; };
    const small = down();
    stage.setBattler(me, desc('c', 3)); run(90);
    expect(down()).toBeLessThan(small);
    lib.disposeAll();
  });

  it('a staged sequence that gives the ropes back gives none to a wild battle; its hits throw up what lies there', async () => {
    const { stage, run, dust, lib } = await setup();
    stage.dress({ x: 0, z: 0 }, 'grove', [], undefined, true);
    stage.setBattler(me, desc('a')); stage.setBattler(them, desc('b')); run();
    (stage as unknown as { showDressing(on: boolean): void }).showDressing(true);
    expect(shown(stage)).toEqual([]);
    stage.vfx('impact_super', me, them, 300);
    expect(dust.mock.calls.at(-1)!.at(-1)).toBe(true);
    lib.disposeAll();
  });

  it('another player\'s wild battle: no ring either, the grass low, bushes aside, and its slots are given back', async () => {
    const { stage, run, mask, lib } = await setup();
    stage.dressSpectator(20, 0, true); run();
    expect(mask.factor(20, 0, COVER.tree)).toBeLessThan(MASK_HIDE_BELOW);
    expect(mask.factor(20, 0, COVER.ground)).toBeCloseTo(WILD.watchedGrass, 1);
    stage.undressSpectator(20, 0, 50); run();
    expect(mask.count).toBe(0);
    lib.disposeAll();
  });

  it('the stage and the creature reveal share the mask\'s slots', () => {
    expect(STAGE_COVER_SLOTS + REVEAL.slots).toBe(SCATTER_MASK_SLOTS);
    expect(wildRoom(0)).toBe(WILD.roomMinM); expect(wildRoom(9)).toBe(WILD.roomMaxM);
  });
});
