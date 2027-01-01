/**
 * Signature moves in 3D (node, no GPU; stage/signature.ts): `Stage.signature` plays a 3D effect between two battlers
 * on the cinematic's clock (held by the caller's clock, or the scaled frame time), dims the world and restores it
 * exactly, fires its particle beats once, ends at its total; an fx without a 3D effect plays nothing. The system adds
 * no light and no material while it plays (two shared materials, built at construction).
 */
import { describe, expect, it, vi } from 'vitest';
import { Mesh, PerspectiveCamera, PointLight, Scene, SpotLight, Texture, Vector3 } from 'three/webgpu';
import type { Material, Object3D } from 'three/webgpu';
import { uniform } from 'three/tsl';
import { ALL_EFFECTS } from '../src/descriptors.js';
import { createMaterialLibraryWith } from '../src/materials/library.js';
import { DioramaRig } from '../src/camera/rig.js';
import { BillboardPool } from '../src/sprites/billboard.js';
import type { AtlasDecoder, AtlasSet } from '../src/sprites/atlas.js';
import { VfxSystem } from '../src/stage/vfx.js';
import { CharacterPool } from '../src/stage/actors.js';
import { Stage } from '../src/stage/battleStage.js';
import { SIGNATURE, SIGNATURE_3D_IDS, isSignature3d } from '../src/stage/signature.js';
import type { SpriteDescriptor } from '../src/contracts.js';

/** The `SignatureFx` ids and their cinematic totals (client battle/signatures.ts); all drawn in 3D. Their films: films.test.ts. */
const TOTALS: Readonly<Record<string, number>> = {
  crescent: 2800, volley: 3000, chains: 3000, sunbreaker: 3000, foxfire: 3000, kamehameha: 3200, miracle: 3100, devour: 3100,
  getsuga: 3000, rift: 3000, soulchain: 3200, lotus: 3000, convergence: 3000, descent: 3200, thermal: 3200, halo: 3200,
  grace: 2800, bigbang: 3200,
};
const ALL_SIGNATURES = Object.keys(TOTALS);

function fakeDecoder(): AtlasDecoder {
  return { decode: async (_url, crop) => ({ width: crop ? crop[2] : 2048, height: crop ? crop[3] : 2048, close: () => {} }) };
}
function fakeSet(id: string): AtlasSet {
  const m = (k: string) => ({ url: `/c/${id}.${k}.webp`, mips: ['1', '2', '3'].map((i) => `/c/${id}.${k}.m${i}.webp`) });
  return { id, albedo: m('albedo'), normal: m('normal'), emissive: m('emissive'), size: 2048, normalScale: 0.5 };
}
function desc(id: string, x = 0.5): SpriteDescriptor {
  const f = (u: number) => ({ atlas: 'a-001', rect: [u, 0.5, u + 0.5, 1] as const, px: [u * 2048, 0, 1024, 1024] as const, footV: 0.08, aspect: 1 });
  return { id, front: f(x), back: f(0), heightM: 1.376, types: ['Psychic'], isAlpha: false };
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
  const post = { exposure: uniform(1.1), vignette: uniform(0.2) };
  const stage = new Stage({
    parent: scene, sprites, vfx, rig, actors, materials: lib, effects: () => ALL_EFFECTS, harvestLevel: () => 0, camera: cam,
    viewport: () => ({ w: 1280, h: 720 }), post,
  });
  stage.dress({ x: 0, z: 0 }, 'shrine', []);
  const A = { side: 0 as const, slot: 0 }; const B = { side: 1 as const, slot: 0 };
  stage.setBattler(A, desc('vespera'));
  stage.setBattler(B, desc('snapling', 0));
  return { scene, stage, vfx, post, A, B };
}

function shown(root: Object3D, prefix: string): Mesh[] {
  const out: Mesh[] = [];
  root.traverseVisible((o) => { if (o instanceof Mesh && o.name.startsWith(prefix)) out.push(o); });
  return out;
}
function counts(root: Object3D): { lights: number; materials: Set<Material> } {
  let lights = 0; const materials = new Set<Material>();
  root.traverse((o) => {
    if (o instanceof SpotLight || o instanceof PointLight) lights++;
    if (o instanceof Mesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) materials.add(m);
  });
  return { lights, materials };
}

describe('signature moves in 3D (stage/signature.ts)', () => {
  it('only the effects built in 3D play; a missing battler plays nothing', async () => {
    const { stage, A, B } = await makeStage();
    expect([...SIGNATURE_3D_IDS].sort()).toEqual([...ALL_SIGNATURES].sort());
    expect(isSignature3d('halo')).toBe(true);
    expect(isSignature3d('nope')).toBe(false);
    expect(stage.signature('nope', A, B, { skipMs: 0 })).toBe(false);
    expect(stage.signature('halo', A, { side: 1, slot: 1 }, { skipMs: 0 })).toBe(false);
    expect(stage.signature('halo', A, null, { skipMs: 0 })).toBe(false);
    expect(stage.signatures.playing).toBeNull();
  });

  it('Fourfold Halo follows its clock: halos open round the target, four fists strike, the last blow bursts', async () => {
    const { scene, stage, vfx, A, B } = await makeStage();
    const before = counts(scene);
    let t = 0;
    expect(stage.signature('halo', A, B, { skipMs: 0, clock: () => t })).toBe(true);
    const root = scene;
    stage.update(16, 16);
    expect(shown(root, 'halo:ring:')).toHaveLength(0);           // the cut-in band: nothing in the arena yet
    t = 1400; stage.update(16, 16);
    const rings = shown(root, 'halo:ring:');
    expect(rings).toHaveLength(4);
    // each halo stands round the target, facing it
    const target = stage.battler(B)!.feet(new Vector3());
    for (const r of rings) {
      const p = r.getWorldPosition(new Vector3());
      expect(p.distanceTo(target)).toBeGreaterThan(0.5);
      expect(p.distanceTo(target)).toBeLessThan(3);
    }
    expect(shown(root, 'halo:sigil')).toHaveLength(2);           // the gem and its glow
    const spawned = vfx.spawned;
    t = 1690; stage.update(16, 16);
    expect(shown(root, 'halo:ray')).toHaveLength(2);             // the ray and its haze
    expect(shown(root, 'halo:fist:').length).toBe(1);             // the first fist draws back
    t = 1761; stage.update(16, 16);
    expect(vfx.spawned).toBe(spawned + 1);                         // the first blow's burst, once
    stage.update(16, 16);
    expect(vfx.spawned).toBe(spawned + 1);
    for (const at of [1981, 2201, 2421]) { t = at; stage.update(16, 16); }
    expect(vfx.spawned).toBe(spawned + 5);                         // three more blows and the last blow's sparks
    expect(shown(root, 'halo:final').length).toBeGreaterThan(0);
    t = 2800; stage.update(16, 16);
    expect(shown(root, 'halo:ring:')).toHaveLength(0);           // the halos closed
    t = 3200; stage.update(16, 16);
    expect(stage.signatures.playing).toBeNull();
    expect(shown(root, 'halo:')).toHaveLength(0);
    const after = counts(scene);
    expect(after.lights).toBe(before.lights);
    expect(after.materials.size).toBe(before.materials.size);
  });

  it('Sparking Grace follows its clock: a ribbon round the attacker, a braid to the target, a flower opening on it', async () => {
    const { scene, stage, vfx, A, B } = await makeStage();
    const before = counts(scene);
    const from = stage.battler(A)!.feet(new Vector3());
    const target = stage.battler(B)!.feet(new Vector3());
    const p = new Vector3();
    let t = 0;
    const to = (ms: number): void => { t = ms; stage.update(16, 16); };
    expect(stage.signature('grace', A, B, { skipMs: 0, clock: () => t })).toBe(true);
    for (const ms of [0, 600, 1090]) { to(ms); expect(shown(scene, 'grace:'), `${ms}`).toHaveLength(0); }   // the cut-in band
    const spawned = vfx.spawned;
    to(1200);
    const early = shown(scene, 'grace:helix:core')[0]!.geometry.drawRange.count;
    to(1400);
    expect(vfx.spawned).toBe(spawned + 1);
    expect(shown(scene, 'grace:helix:')).toHaveLength(3);          // the band, the gold thread, the white core
    expect(shown(scene, 'grace:helix:core')[0]!.geometry.drawRange.count).toBeGreaterThan(early);   // it climbs
    expect(shown(scene, 'grace:pop:').length).toBeGreaterThan(3);
    for (const m of shown(scene, 'grace:')) {
      m.getWorldPosition(p);
      expect(p.distanceTo(from), m.name).toBeLessThan(p.distanceTo(target));    // all of it at the attacker
    }
    to(1640);
    expect(shown(scene, 'grace:helix:')).toHaveLength(0);        // unwound
    expect(shown(scene, 'grace:braid:')).toHaveLength(5);
    const [gold, pink] = shown(scene, 'grace:head:').map((m) => m.getWorldPosition(new Vector3()));
    for (const h of [gold!, pink!]) {                              // both heads are halfway along the line
      expect(h.distanceTo(from)).toBeGreaterThan(1);
      expect(h.distanceTo(target)).toBeGreaterThan(1);
    }
    expect(gold!.distanceTo(pink!)).toBeGreaterThan(0.2);         // on either side of it
    to(1759);
    expect(shown(scene, 'grace:petal:')).toHaveLength(0);        // no flower before the blow
    expect(vfx.spawned).toBe(spawned + 1);
    to(1761);
    expect(vfx.spawned).toBe(spawned + 2);                         // the bloom's burst, once
    stage.update(16, 16);
    expect(vfx.spawned).toBe(spawned + 2);
    expect(shown(scene, 'grace:core')).toHaveLength(1);
    to(2000);
    expect(shown(scene, 'grace:braid:')).toHaveLength(0);
    expect(shown(scene, 'grace:petal:')).toHaveLength(16);       // both rings of petals
    for (const m of shown(scene, 'grace:petal:')) expect(m.getWorldPosition(p).distanceTo(target), m.name).toBeLessThan(2.5);
    to(2200);
    expect(shown(scene, 'grace:fairy:').length).toBeGreaterThan(5);
    to(2700);
    expect(shown(scene, 'grace:')).toHaveLength(0);
    to(2800);
    expect(stage.signatures.playing).toBeNull();
    const after = counts(scene);
    expect(after.lights).toBe(before.lights);
    expect(after.materials.size).toBe(before.materials.size);
  });

  it('dims the world while it plays and restores the exposure exactly, at its end or when stopped', async () => {
    const { stage, post, A, B } = await makeStage();
    let t = 0;
    stage.signature('halo', A, B, { skipMs: 0, clock: () => t });
    t = 1000; stage.update(16, 16);
    expect(post.exposure.value).toBeCloseTo(1.1 * SIGNATURE.exposureDim, 5);
    expect(post.vignette.value).toBeCloseTo(SIGNATURE.vignetteDim, 5);
    stage.stopSignature();
    expect(post.exposure.value).toBe(1.1);
    expect(post.vignette.value).toBe(0.2);
    // a short cinematic starts past its band; without a clock it runs on the scaled frame time
    stage.signature('halo', A, B, { skipMs: 850 });
    expect(stage.signatures.time).toBe(850);
    stage.update(500, 500);
    expect(stage.signatures.time).toBe(1350);
    for (let i = 0; i < 40; i++) stage.update(100, 100);
    expect(stage.signatures.playing).toBeNull();
    expect(post.exposure.value).toBe(1.1);
  });

  it('every signature plays its beats in the arena, stays finite and near the fight, and ends at its total', async () => {
    const { scene, stage, vfx, post, A, B } = await makeStage();
    const before = counts(scene);
    const target = stage.battler(B)!.feet(new Vector3());
    const p = new Vector3();
    for (const id of ALL_SIGNATURES) {
      let t = 0;
      const spawned = vfx.spawned;
      expect(stage.signature(id, A, B, { skipMs: 0, clock: () => t }), id).toBe(true);
      let most = 0;
      for (t = 0; stage.signatures.playing !== null && t < 4000; t += 20) {
        stage.update(16, 16);
        const meshes = shown(scene, `${id}:`);
        most = Math.max(most, meshes.length);
        for (const m of meshes) {
          m.getWorldPosition(p);
          expect(Number.isFinite(p.x + p.y + p.z), `${m.name} at ${t}`).toBe(true);
          expect(p.distanceTo(target), `${m.name} at ${t}`).toBeLessThan(14);
        }
      }
      expect(stage.signatures.playing, id).toBeNull();
      expect(t, id).toBeGreaterThan(TOTALS[id]!);                    // it ran to its total
      expect(t, id).toBeLessThanOrEqual(TOTALS[id]! + 40);
      expect(most, id).toBeGreaterThan(3);                         // it drew something in the arena
      expect(vfx.spawned, id).toBeGreaterThan(spawned);              // and fired its particle beats
      expect(shown(scene, `${id}:`), id).toHaveLength(0);
      expect(post.exposure.value, id).toBe(1.1);
    }
    const after = counts(scene);
    expect(after.lights).toBe(before.lights);
    expect(after.materials.size).toBe(before.materials.size);
  });

  it('a resync, the undress and a new dress end it', async () => {
    const { stage, post, A, B } = await makeStage();
    stage.signature('halo', A, B, { skipMs: 900 });
    stage.update(200, 200);
    stage.syncFrom([]);
    expect(stage.signatures.playing).toBeNull();
    stage.signature('halo', A, B, { skipMs: 900 });
    stage.undress(300);
    expect(stage.signatures.playing).toBeNull();
    expect(post.exposure.value).toBe(1.1);
  });
});
