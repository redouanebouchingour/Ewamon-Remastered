/**
 * The catch on the battle stage (stage/battleCatch.ts, IMPLEMENTATION-NOTES "Battle catch"): the orb flies from the
 * trainer, pulls the creature in (it shrinks, glows and hides), wobbles; caught, it steps out of the orb once more; a break-out gives
 * it back on its own spot at its own size; poses wait while it is held; a resync or a new battler lets go. The camera's side
 * (stage/catchFilm.ts): low by the orb, closer each shake, and everything it borrows given back.
 */
import { describe, expect, it, vi } from 'vitest';
import { PerspectiveCamera, Scene, Texture, Vector3 } from 'three/webgpu';
import { ALL_EFFECTS } from '../src/descriptors.js';
import { createMaterialLibraryWith } from '../src/materials/library.js';
import { DioramaRig } from '../src/camera/rig.js';
import { BillboardPool } from '../src/sprites/billboard.js';
import type { AtlasDecoder, AtlasSet } from '../src/sprites/atlas.js';
import { VfxSystem } from '../src/stage/vfx.js';
import { CharacterPool } from '../src/stage/actors.js';
import { Stage } from '../src/stage/battleStage.js';
import { CatchFilm } from '../src/stage/catchFilm.js';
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

async function makeStage(effects = ALL_EFFECTS) {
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
  const post = { exposure: { value: 1 }, vignette: { value: 0.1 } };
  const stage = new Stage({
    parent: scene, sprites, vfx, rig, actors, materials: lib, post: post as never, effects: () => effects, harvestLevel: () => 0, camera: cam,
    viewport: () => ({ w: 1280, h: 720 }),
  });
  stage.dress({ x: 4, z: -3 }, 'grove', []);
  for (let i = 0; i < 80; i++) stage.update(16, 16);
  stage.setBattler(OWN, desc('lead'));
  stage.setBattler(FOE, desc('wild'));
  return { scene, stage, vfx, rig, post };
}

const FOE = { side: 1 as const, slot: 0 };
const OWN = { side: 0 as const, slot: 0 };
const run = (stage: Stage, ms: number, step = 16): void => { for (let t = 0; t < ms; t += step) stage.update(step, step); };
/** orbs drawn on the arena: the rings shown */
const orbCount = (scene: Scene): number => {
  let n = 0;
  scene.traverse((o) => { if (o.parent?.name === 'ewa:battle-catch-orbs' && o.name.startsWith('ewa:orb:') && o.visible) n += 1; });
  return n;
};
const feetOf = (stage: Stage): Vector3 => stage.battler(FOE)!.feet(new Vector3());

describe('battle catch', () => {
  it('throws from the trainer, pulls the creature in, wobbles, and a caught one steps out of the orb again', async () => {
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
    // no plate over the floor where it stood
    expect(stage.projectBattler(FOE, new Float32Array(2))).toBe(false);
    stage.catchOrb('catch', FOE, { ms: 2600 });
    run(stage, 300);
    expect(bb.object.visible).toBe(false);
    run(stage, 2500);
    // the orb gone, the creature on its own spot at its own size, glad, and still no plate: it is nobody's foe
    expect(orbCount(scene)).toBe(0);
    expect(bb.object.visible).toBe(true);
    expect(feetOf(stage).distanceTo(home)).toBeLessThan(1e-6);
    expect(stage.projectBattler(FOE, new Float32Array(2))).toBe(false);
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

  it('is filmed: down by the orb, closer and darker each shake, then the creature; everything is given back', async () => {
    const { stage, rig, post } = await makeStage();
    const own = stage.battler(OWN)!; const c = rig.cine;
    stage.catchOrb('throw', FOE, { ms: 600, pullMs: 1000, orb: 'spark_orb' });
    run(stage, 560);
    expect(c.k).toBe(0);                                         // the throw plays in the battle pose
    run(stage, 1100);
    expect(c.k).toBe(1);
    expect(own.object.visible).toBe(false);                      // nobody stands between the lens and the orb
    const orbAt = (): Vector3 => c.look.clone();
    const seen: { d: number; e: number }[] = [];
    for (const n of [1, 2, 3]) { stage.catchOrb('shake', FOE, { ms: 700, n }); run(stage, 700); seen.push({ d: c.pos.distanceTo(orbAt()), e: post.exposure.value }); }
    for (let i = 1; i < 3; i++) { expect(seen[i]!.d).toBeLessThan(seen[i - 1]!.d); expect(seen[i]!.e).toBeLessThan(seen[i - 1]!.e); }
    expect(c.pos.y - feetOf(stage).y).toBeLessThan(0.7);         // from the ground, not from above
    const held = c.pos.distanceTo(orbAt()); run(stage, 800);
    expect(c.pos.distanceTo(orbAt())).toBeLessThan(held);        // the held breath still closes in
    stage.catchOrb('catch', FOE, { ms: 2600 });
    run(stage, 2700);
    expect(c.pos.distanceTo(feetOf(stage))).toBeGreaterThan(held);
    expect(post.exposure.value).toBeCloseTo(1, 3);
    stage.syncFrom([{ ref: FOE, hpFrac: 1 }]);
    run(stage, 600);
    expect(c.k).toBe(0);
    expect(own.object.visible).toBe(true);
    expect(post).toEqual({ exposure: { value: 1 }, vignette: { value: 0.1 } });
  });

  it('a break-out has the lens home before the phase is over; reduced effects never move it', async () => {
    const { stage, rig, post } = await makeStage();
    stage.catchOrb('throw', FOE, { ms: 600, pullMs: 1000, orb: 'spark_orb' }); run(stage, 1700);
    stage.catchOrb('break', FOE, { ms: 900 }); run(stage, 1100);
    expect(rig.cine.k).toBe(0);
    expect(stage.battler(OWN)!.object.visible).toBe(true);
    expect(post.exposure.value).toBe(1);
    const calm = await makeStage({ ...ALL_EFFECTS, shake: false });
    calm.stage.catchOrb('throw', FOE, { ms: 600, pullMs: 1000, orb: 'spark_orb' });
    for (let i = 0; i < 40; i++) { run(calm.stage, 64); expect(calm.rig.cine.k).toBe(0); }
    calm.stage.catchOrb('catch', FOE, { ms: 2600 }); run(calm.stage, 2700);
    expect(calm.rig.cine.k).toBe(0);
    expect(calm.stage.battler(FOE)!.object.visible).toBe(true);
  });

  it('on a slope the lens stays above the ground, and sees over what rises before it', () => {
    for (const rise of [0.5, 0.25, -0.4]) {
      const cine = { pos: new Vector3(), look: new Vector3(), fov: 40, roll: 0, k: 0 };
      const rig = { cine, dioramaYaw: 0, battleFramingNow: { yaw: 0 } } as unknown as DioramaRig;   // the lens looks from +z
      const ground = (_x: number, z: number): number => z * rise;
      const film = new CatchFilm({ rig, post: null, calm: () => false, alone: () => undefined, ground });
      const s = { orb: new Vector3(0, 0.2, 0), r: 0.18, feet: new Vector3(), h: 1.2, w: 1.2 };
      film.begin(s.h);
      const beats: (() => void)[] = [() => film.pull(s, 0.5, 0), () => film.pull(s, 1, 0.6), () => film.shake(s, 1, 0.5, 16), () => film.shake(s, 3, 1, 600), () => film.show(s, 0.4, 0), () => film.show(s, 1, 900), () => film.burst(s, 40, 900)];
      beats.forEach((beat, i) => {
        beat();
        expect(cine.pos.y - ground(cine.pos.x, cine.pos.z), `slope ${rise}, beat ${i}`).toBeGreaterThan(0.2);
        const mid = cine.pos.clone().lerp(i === 4 || i === 5 ? s.feet : cine.look, 0.5);
        expect(mid.y - ground(mid.x, mid.z), `slope ${rise}, beat ${i}, half way`).toBeGreaterThan(-1e-6);
      });
    }
  });
});
