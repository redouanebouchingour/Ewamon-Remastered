/**
 * The catch on the battle stage (stage/battleCatch.ts, IMPLEMENTATION-NOTES "Battle catch"): the orb flies from the
 * trainer, pulls the creature in (it shrinks, glows and hides), wobbles; a catch keeps it hidden, a break-out gives it
 * back on its own spot at its own size; poses wait while it is held; a resync or a new battler lets go.
 */
import { describe, expect, it, vi } from 'vitest';
import { PerspectiveCamera, Scene, Texture, Vector3 } from 'three/webgpu';
import type { InstancedMesh } from 'three/webgpu';
import { ALL_EFFECTS } from '../src/descriptors.js';
import { createMaterialLibraryWith } from '../src/materials/library.js';
import { DioramaRig } from '../src/camera/rig.js';
import { BillboardPool } from '../src/sprites/billboard.js';
import type { AtlasDecoder, AtlasSet } from '../src/sprites/atlas.js';
import { VfxSystem } from '../src/stage/vfx.js';
import { CharacterPool } from '../src/stage/actors.js';
import { Stage } from '../src/stage/battleStage.js';
import type { SpriteDescriptor } from '../src/contracts.js';

function fakeDecoder(): AtlasDecoder {
  return { decode: async (_url, crop) => ({ width: crop ? crop[2] : 2048, height: crop ? crop[3] : 2048, close: () => {} }) };
}
function fakeSet(id: string): AtlasSet {
  const m = (k: string) => ({ url: `/c/${id}.${k}.webp`, mips: ['1', '2', '3'].map((i) => `/c/${id}.${k}.m${i}.webp`) });
  return { id, albedo: m('albedo'), normal: m('normal'), emissive: m('emissive'), size: 2048, normalScale: 0.5 };
}
function desc(id: string): SpriteDescriptor {
  const f = (u: number) => ({ atlas: 'a-001', rect: [u, 0.5, u + 0.5, 1] as const, px: [u * 2048, 0, 1024, 1024] as const, footV: 0.08, aspect: 1 });
  return { id, front: f(0.5), back: f(0), heightM: 1.376, types: ['Ghost'], isAlpha: false };
}

async function makeStage() {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const lib = createMaterialLibraryWith({ baseUrl: '/m/', source: { load: async () => new Texture() }, fetchJson: async () => { throw new Error('none'); } });
  await lib.ready;
  const scene = new Scene();
  const cam = new PerspectiveCamera(28, 16 / 9, 0.5, 220);
  cam.position.set(0, 6, 12); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true);
  const sprites = new BillboardPool({ decoder: fakeDecoder(), camera: cam });
  await sprites.bindAtlas(fakeSet('a-001'));
  const vfx = new VfxSystem();
  const actors = new CharacterPool({ harvestLevel: lib.uniforms.harvestLevel, camera: cam, viewport: () => ({ w: 1280, h: 720 }) });
  scene.add(actors.root);
  const rig = new DioramaRig(cam, { effects: () => ALL_EFFECTS, feet: (id, out) => actors.feetOf(id, out) });
  const stage = new Stage({
    parent: scene, sprites, vfx, rig, actors, materials: lib, effects: () => ALL_EFFECTS, harvestLevel: () => 0, camera: cam,
    viewport: () => ({ w: 1280, h: 720 }),
  });
  stage.dress({ x: 4, z: -3 }, 'grove', []);
  for (let i = 0; i < 80; i++) stage.update(16, 16);
  stage.setBattler(OWN, desc('lead'));
  stage.setBattler(FOE, desc('wild'));
  return { scene, stage, vfx };
}

const FOE = { side: 1 as const, slot: 0 };
const OWN = { side: 0 as const, slot: 0 };
const run = (stage: Stage, ms: number, step = 16): void => { for (let t = 0; t < ms; t += step) stage.update(step, step); };
/** orbs drawn on the arena: every kind's ring mesh's count */
const orbCount = (scene: Scene): number => {
  let n = 0;
  scene.traverse((o) => { if (o.parent?.name === 'ewa:battle-catch-orbs' && o.name.startsWith('ewa:orb:') && (o as InstancedMesh).isInstancedMesh === true) n += (o as InstancedMesh).count; });
  return n;
};
const feetOf = (stage: Stage): Vector3 => stage.battler(FOE)!.feet(new Vector3());

describe('battle catch', () => {
  it('throws from the trainer, pulls the creature in, wobbles and keeps it on a catch', async () => {
    const { scene, stage } = await makeStage();
    const bb = stage.battler(FOE)!;
    const home = feetOf(stage);
    expect(orbCount(scene)).toBe(0);
    stage.catchOrb('throw', FOE, { ms: 600, pullMs: 1000, orb: 'tide_orb' });
    run(stage, 300);
    // in the air: one orb, the tide orb's own design, the creature still where it stood
    expect(orbCount(scene)).toBe(1);
    expect(stage.catcher.orbs.counts()).toEqual({ tide_orb: 1 });
    expect(bb.object.visible).toBe(true);
    expect(feetOf(stage).distanceTo(home)).toBeLessThan(1e-6);
    // poses wait while the orb holds it
    stage.setPose(FOE, 'exit', 350);
    expect(bb.currentPose).toBe('idle');
    run(stage, 500);
    // pulled in: drawn toward the orb, glowing
    expect(feetOf(stage).distanceTo(home)).toBeGreaterThan(0.2);
    expect(bb.userDataRecord.glow).toBeGreaterThan(0.5);
    run(stage, 900);
    expect(bb.object.visible).toBe(false);
    stage.catchOrb('shake', FOE, { ms: 700, n: 1 });
    run(stage, 700);
    expect(orbCount(scene)).toBe(1);
    stage.catchOrb('catch', FOE, { ms: 900 });
    run(stage, 1000);
    // the orb gone, the creature still inside
    expect(orbCount(scene)).toBe(0);
    expect(bb.object.visible).toBe(false);
    // a resync gives it back
    stage.syncFrom([{ ref: FOE, hpFrac: 0.5 }]);
    expect(bb.object.visible).toBe(true);
    expect(bb.userDataRecord.glow).toBe(0);
    expect(feetOf(stage).distanceTo(home)).toBeLessThan(1e-6);
  });

  it('a break-out gives the creature back on its own spot at its own size', async () => {
    const { scene, stage } = await makeStage();
    const bb = stage.battler(FOE)!;
    const home = feetOf(stage);
    stage.catchOrb('throw', FOE, { ms: 600, pullMs: 1000, orb: 'spark_orb' });
    run(stage, 1700);
    stage.catchOrb('break', FOE, { ms: 900 });
    run(stage, 200);
    expect(bb.object.visible).toBe(true);
    run(stage, 800);
    expect(orbCount(scene)).toBe(0);
    expect(bb.object.visible).toBe(true);
    expect(bb.userDataRecord.glow).toBe(0);
    expect(feetOf(stage).distanceTo(home)).toBeLessThan(1e-6);
    // poses play again
    stage.setPose(FOE, 'hurt', 300);
    expect(bb.currentPose).toBe('hurt');
  });

  it('every phase at once (a skipped timeline) still ends right; a new battler lets go', async () => {
    const { scene, stage } = await makeStage();
    const bb = stage.battler(FOE)!;
    stage.catchOrb('throw', FOE, { ms: 600, pullMs: 1000, orb: 'verdant_orb' });
    stage.catchOrb('shake', FOE, { ms: 700, n: 1 });
    stage.catchOrb('break', FOE, { ms: 900 });
    run(stage, 1000);
    expect(bb.object.visible).toBe(true);
    expect(orbCount(scene)).toBe(0);
    stage.catchOrb('throw', FOE, { ms: 600, pullMs: 1000, orb: 'verdant_orb' });
    run(stage, 1400);
    expect(bb.object.visible).toBe(false);
    stage.setBattler(FOE, desc('another'));
    run(stage, 32);
    expect(orbCount(scene)).toBe(0);
    expect(stage.catcher.active).toBe(false);
    // a shake with no throw does nothing
    stage.catchOrb('shake', FOE, { ms: 700, n: 1 });
    expect(stage.catcher.active).toBe(false);
  });
});
