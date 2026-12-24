/**
 * The staged battle sequences (node, no GPU; stage/cinema.ts): a Majin / Tenjin transformation follows its clock (the
 * shell between close and burst, the sky behind it, the camera on its own shots inside the ring), survives the creature
 * being swapped for its form in the shell, and gives back everything it borrowed however it ends; the face-off keeps the
 * creatures away until their orbs land; a send-out flies an orb and leaves none behind. No light and no material is added
 * while one plays. Plus the rig's staged shot (`DioramaRig.cine`): exact at 1, absent at 0, a swing round the subject between.
 */
import { describe, expect, it, vi } from 'vitest';
import { Mesh, PerspectiveCamera, PointLight, Scene, SpotLight, Texture, Vector3 } from 'three/webgpu';
import type { InstancedMesh, Material, Object3D } from 'three/webgpu';
import { uniform } from 'three/tsl';
import { ALL_EFFECTS } from '../src/descriptors.js';
import { createMaterialLibraryWith } from '../src/materials/library.js';
import { DioramaRig } from '../src/camera/rig.js';
import { BillboardPool } from '../src/sprites/billboard.js';
import type { CreatureBillboard } from '../src/sprites/billboard.js';
import type { AtlasDecoder, AtlasSet } from '../src/sprites/atlas.js';
import { VfxSystem } from '../src/stage/vfx.js';
import { CharacterPool } from '../src/stage/actors.js';
import { Stage } from '../src/stage/battleStage.js';
import { FACEOFF } from '../src/stage/faceoff.js';
import { SEND_OUT } from '../src/stage/sendOut.js';
import { TRANSFORMATION } from '../src/stage/transformation.js';
import type { BattlerRef, SpriteDescriptor } from '../src/contracts.js';

const T = TRANSFORMATION;
const A: BattlerRef = { side: 0, slot: 0 };
const B: BattlerRef = { side: 1, slot: 0 };
/** Every staged camera position stays inside the ring's clear disc (cinema.ts). */
const RING_CLEAR_M = 8;

function fakeDecoder(): AtlasDecoder {
  return { decode: async (_url, crop) => ({ width: crop ? crop[2] : 2048, height: crop ? crop[3] : 2048, close: () => {} }) };
}
function fakeSet(id: string): AtlasSet {
  const m = (k: string) => ({ url: `/c/${id}.${k}.webp`, mips: ['1', '2', '3'].map((i) => `/c/${id}.${k}.m${i}.webp`) });
  return { id, albedo: m('albedo'), normal: m('normal'), emissive: m('emissive'), size: 2048, normalScale: 0.5 };
}
function desc(id: string, x = 0.5, heightM = 1.376): SpriteDescriptor {
  const f = (u: number) => ({ atlas: 'a-001', rect: [u, 0.5, u + 0.5, 1] as const, px: [u * 2048, 0, 1024, 1024] as const, footV: 0.08, aspect: 1 });
  return { id, front: f(x), back: f(0), heightM, types: ['Psychic'], isAlpha: false };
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
  stage.setBattler(A, desc('toxshade'));
  stage.setBattler(B, desc('snapling', 0));
  // the arena has risen before anything is staged in it
  for (let i = 0; i < 80; i++) stage.update(16, 16);
  const frame = (): void => { stage.update(16, 16); rig.update(16); };
  return { scene, stage, vfx, post, rig, cam, frame, actors };
}
type Fixture = Awaited<ReturnType<typeof makeStage>>;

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
const posts = (s: Stage): Object3D => s.arenaRoot.children.find((c) => c.name.endsWith(':posts'))!;
const beacons = (s: Stage): Object3D => s.arenaRoot.children.find((c) => c.name.endsWith(':beacons'))!;
const sizeOf = (bb: CreatureBillboard): readonly number[] => bb.userDataRecord.size.toArray();
const orbs = (root: Object3D): Mesh[] => shown(root, 'ewa:orb:');

/** What every ending gives back, whoever stands on the stage. */
function expectWorldBack(f: Fixture, why: string): void {
  expect(f.stage.cinema.playing, why).toBeNull();
  expect(f.stage.cinema.time, why).toBe(-1);
  expect(f.post.exposure.value, why).toBe(1.1);
  expect(f.post.vignette.value, why).toBe(0.2);
  expect(f.rig.cine.k, why).toBe(0);
  expect(f.rig.cine.roll, why).toBe(0);
  expect(posts(f.stage).visible, why).toBe(true);
  expect(beacons(f.stage).visible, why).toBe(true);
  expect(shown(f.scene, 'ewa:cinema:').filter((m) => (m.userData as { sigAlpha?: number }).sigAlpha !== 0), why).toHaveLength(0);
}
/** ... and the creature itself: `size` is what it measured (w, h) outside a sequence. */
function expectBattlerBack(bb: CreatureBillboard, size: readonly number[], why: string): void {
  expect(bb.userDataRecord.glow, why).toBe(0);
  expect(sizeOf(bb), why).toEqual(size);
  expect(bb.isShown(), why).toBe(true);
  expect(bb.modelScope, why).toBe('battle');
}

describe('the Majin / Tenjin transformation (stage/transformation.ts)', () => {
  it('follows a held clock: the shell from close to burst, the sky, the camera on its own shot inside the ring', async () => {
    const f = await makeStage();
    let t = 0;
    f.stage.setTrainers('own', 'foe');               // no body has loaded for them: the light stands in for the band
    expect(f.stage.transform(A, 'majin', { clock: () => t })).toBe(true);
    expect(f.stage.cinema.playing).toBe('transformation');
    f.frame();
    const shell = (): number => shown(f.scene, 'ewa:cinema:shell').length;
    const bb = f.stage.battler(A)!;
    expect(shell()).toBe(0);
    expect(bb.modelScope).toBe('cinema');
    expect(f.stage.battler(B)!.isShown()).toBe(false);
    expect(posts(f.stage).visible).toBe(false);

    const centre = f.stage.arenaCenter;
    for (t = 20; t < T.releaseMs; t += 20) {
      f.frame();
      if (t < T.closeMs - 120) expect(shell(), `no shell at ${t}`).toBe(0);
      else if (t >= T.closeMs && t <= T.burstMs) expect(shell(), `shell at ${t}`).toBe(1);
      if (t > 300) expect(shown(f.scene, 'ewa:cinema:backdrop'), `sky at ${t}`).toHaveLength(1);
      expect(f.rig.cine.k, `k at ${t}`).toBe(1);
      expect(f.cam.position.distanceTo(f.rig.cine.pos), `camera at ${t}`).toBeLessThan(1e-6);
      expect(f.cam.position.distanceTo(centre as Vector3), `ring at ${t}`).toBeLessThan(RING_CLEAR_M);
      expect(f.cam.position.y, `ground at ${t}`).toBeGreaterThan(centre.y);
    }
    // home again: the shot's weight falls to nothing by the end
    t = (T.releaseMs + T.totalMs) / 2; f.frame();
    expect(f.rig.cine.k).toBeGreaterThan(0);
    expect(f.rig.cine.k).toBeLessThan(1);
  });

  it('burns to a silhouette in the shell, darkens the room, and fires its particle beats once', async () => {
    const f = await makeStage();
    let t = 0;
    f.stage.transform(A, 'tenjin', { clock: () => t });
    const at = (ms: number): number => { t = ms; f.frame(); return f.vfx.spawned; };
    const s0 = at(T.meetMs - 10);
    expect(at(T.meetMs)).toBe(s0 + 1);
    expect(at(T.meetMs)).toBe(s0 + 1);
    expect(at(T.closeMs)).toBe(s0 + 2);
    expect(at(T.sealMs)).toBe(s0 + 2);
    expect(f.stage.battler(A)!.userDataRecord.glow).toBe(1);
    expect(f.post.exposure.value).toBeLessThan(1.1);
    expect(f.post.vignette.value).toBeCloseTo(0.5, 5);
    expect(at(T.burstMs)).toBe(s0 + 3);
    expect(at(T.burstMs + 100)).toBe(s0 + 3);
  });

  it('takes the form that replaces the creature at the swap, and hands that one back at its natural end', async () => {
    const f = await makeStage();
    const before = counts(f.scene);
    const foe = sizeOf(f.stage.battler(B)!).slice();
    const old = f.stage.battler(A)!;
    let t = 0;
    f.stage.transform(A, 'majin', { clock: () => t });
    for (t = 0; t < T.swapMs; t += 25) f.frame();
    t = T.swapMs;
    f.stage.setBattler(A, desc('toxshade_majin', 0.5, 2.1));
    const form = f.stage.battler(A)!;
    const size = sizeOf(form).slice();
    expect(form).not.toBe(old);
    expect(old.isDisposed).toBe(true);
    f.frame();
    expect(f.stage.cinema.playing).toBe('transformation');
    expect(form.modelScope).toBe('cinema');
    expect(form.userDataRecord.glow).toBe(1);
    expect(shown(f.scene, 'ewa:cinema:shell')).toHaveLength(1);
    for (; t < T.totalMs; t += 25) {
      f.frame();
      expect(f.stage.cinema.playing, `at ${t}`).toBe('transformation');
      expect(f.cam.position.distanceTo(f.stage.arenaCenter as Vector3), `ring at ${t}`).toBeLessThan(t < T.releaseMs ? RING_CLEAR_M : Infinity);
      const now = counts(f.scene);
      expect(now.lights).toBe(before.lights);
      for (const m of now.materials) expect(before.materials.has(m), `${m.name} at ${t}`).toBe(true);
    }
    t = T.totalMs; f.frame();
    expectWorldBack(f, 'natural end');
    expectBattlerBack(form, size, 'the form');
    expectBattlerBack(f.stage.battler(B)!, foe, 'the foe');
    const after = counts(f.scene);
    expect(after.lights).toBe(before.lights);
    expect(after.materials.size).toBe(before.materials.size);
  });

  it('gives everything back when it is cut short at any beat (stopSignature), and can play again', async () => {
    const f = await makeStage();
    const mine = f.stage.battler(A)!; const foe = f.stage.battler(B)!;
    const size = sizeOf(mine).slice(); const foeSize = sizeOf(foe).slice();
    for (const stopAt of [0, 500, T.meetMs + 50, T.sealMs, T.burstMs + 40, T.heroMs, T.releaseMs + 150, T.releaseMs + 300]) {
      let t = 0;
      expect(f.stage.transform(A, 'majin', { clock: () => t })).toBe(true);
      for (; t < stopAt; t = Math.min(stopAt, t + 40)) f.frame();
      f.frame();
      expect(f.stage.cinema.playing).toBe('transformation');
      f.stage.stopSignature();
      expectWorldBack(f, `stopped at ${stopAt}`);
      expectBattlerBack(mine, size, `mine, stopped at ${stopAt}`);
      expectBattlerBack(foe, foeSize, `foe, stopped at ${stopAt}`);
    }
  });

  it('a battle torn down in the middle gives the world back; a resync too', async () => {
    const f = await makeStage();
    let t = 0;
    f.stage.transform(A, 'majin', { clock: () => t });
    t = T.sealMs; f.frame();
    f.stage.syncFrom([{ ref: A, hpFrac: 1 }]);
    expectWorldBack(f, 'resync');
    f.stage.transform(A, 'majin', { clock: () => t });
    t = T.burstMs; f.frame();
    f.stage.undress(300);
    expectWorldBack(f, 'undress');
    expect(f.stage.battler(A)).toBeNull();
    // the next battle's creatures come in clean
    f.stage.dress({ x: 0, z: 0 }, 'shrine', []);
    f.stage.setBattler(A, desc('toxshade'));
    f.frame();
    expect(f.stage.battler(A)!.userDataRecord.glow).toBe(0);
    expect(f.stage.battler(A)!.modelScope).toBe('battle');
    expect(f.stage.battler(A)!.isShown()).toBe(true);
  });

  it('plays nothing without a creature there, or without a dressed arena', async () => {
    const f = await makeStage();
    expect(f.stage.transform({ side: 0, slot: 1 }, 'majin')).toBe(false);
    expect(f.stage.cinema.playing).toBeNull();
    f.stage.undress(0);
    expect(f.stage.transform(A, 'majin')).toBe(false);
    expect(f.stage.faceoff('Fire', 'Water')).toBe(false);
    f.stage.sendOut(0, null, 820);
    expect(f.stage.sender.active).toBe(false);
    expectWorldBack(f, 'nothing played');
  });

  it('without a clock it runs on the scaled frame time', async () => {
    const f = await makeStage();
    f.stage.transform(A, 'majin');
    f.stage.update(500, 500);
    expect(f.stage.cinema.time).toBe(500);
    for (let i = 0; i < 50; i++) f.stage.update(100, 100);
    expect(f.stage.cinema.playing).toBeNull();
  });
});

describe('the face-off (stage/faceoff.ts)', () => {
  it('hides both creatures until their orbs land, shows them after, and ends at its total', async () => {
    const f = await makeStage();
    const before = counts(f.scene);
    const both = [f.stage.battler(A)!, f.stage.battler(B)!];
    const sizes = both.map((b) => sizeOf(b).slice());
    let t = 0; let thrown = 0;
    expect(f.stage.faceoff('Fire', 'Water', () => t)).toBe(true);
    expect(f.stage.cinema.playing).toBe('faceoff');
    for (t = 0; t < FACEOFF.totalMs; t += 20) {
      f.frame();
      const out = t >= FACEOFF.landMs;
      for (const b of both) expect(b.isShown(), `at ${t}`).toBe(out);
      if (t < FACEOFF.landMs) {
        expect(f.rig.cine.k, `k at ${t}`).toBe(1);
        expect(f.cam.position.distanceTo(f.stage.arenaCenter as Vector3), `ring at ${t}`).toBeLessThan(RING_CLEAR_M);
      }
      thrown = Math.max(thrown, ...orbs(f.scene).map((m) => (m as InstancedMesh).count));
      const now = counts(f.scene);
      expect(now.lights).toBe(before.lights);
      for (const m of now.materials) expect(before.materials.has(m), `${m.name} at ${t}`).toBe(true);
    }
    expect(thrown).toBe(2);                           // one orb from each trainer
    t = FACEOFF.totalMs; f.frame();
    expectWorldBack(f, 'face-off');
    both.forEach((b, i) => expectBattlerBack(b, sizes[i]!, `battler ${i}`));
  });

  it('cut short before the orbs land, it shows the creatures and drops the orbs', async () => {
    const f = await makeStage();
    let t = 0;
    f.stage.faceoff('Fire', 'Water', () => t);
    t = FACEOFF.landMs - 300; f.frame(); f.frame();
    expect(f.stage.battler(A)!.isShown()).toBe(false);
    expect(f.stage.sender.active).toBe(true);
    f.stage.stopSignature();
    expectWorldBack(f, 'face-off cut');
    expect(f.stage.battler(A)!.isShown()).toBe(true);
    expect(f.stage.battler(B)!.isShown()).toBe(true);
    expect(f.stage.sender.active).toBe(false);
    expect(orbs(f.scene)).toHaveLength(0);
  });
});

describe('sending a creature out (stage/sendOut.ts)', () => {
  it('puts one orb in the air that comes down on the creature’s place, and is gone after the landing', async () => {
    const f = await makeStage();
    const ms = 820; const step = 20;
    const feet = f.stage.battler(A)!.feet(new Vector3());
    expect(orbs(f.scene)).toHaveLength(0);
    f.stage.sendOut(0, 0, ms);
    const at = new Vector3(); let last = Infinity; let top = -Infinity;
    for (let t = step; t < ms; t += step) {
      f.stage.update(step, step);
      const o = orbs(f.scene);
      expect(o, `at ${t}`).toHaveLength(1);
      const im = o[0]! as InstancedMesh;
      expect(im.count).toBe(1);
      at.setFromMatrixPosition(im.matrixWorld.clone().multiply(matrixAt(im)));
      if (t > SEND_OUT.releaseMs + step) {
        const d = Math.hypot(at.x - feet.x, at.z - feet.z);
        expect(d, `closer at ${t}`).toBeLessThan(last);
        last = d;
      }
      top = Math.max(top, at.y);
    }
    expect(last).toBeLessThan(0.5);
    expect(top).toBeGreaterThan(feet.y + 1.5);        // an arc, not a roll along the ground
    f.stage.update(step, step);
    expect(orbs(f.scene)).toHaveLength(0);
    for (let t = 0; t <= SEND_OUT.followMs; t += step) f.stage.update(step, step);
    expect(f.stage.sender.active).toBe(false);
  });
});

function matrixAt(im: InstancedMesh) {
  const m = im.matrix.clone();
  im.getMatrixAt(0, m);
  return m;
}

describe('the rig’s staged shot (DioramaRig.cine)', () => {
  const makeRig = () => {
    const cam = new PerspectiveCamera(28, 16 / 9, 0.5, 220);
    const rig = new DioramaRig(cam, { effects: () => ALL_EFFECTS });
    rig.pushIn({ x: 3, z: -2 }, 0);
    for (let i = 0; i < 30; i++) rig.update(16);
    return { cam, rig };
  };

  it('k = 1: the camera sits at the shot, looks at its subject through its lens', () => {
    const { cam, rig } = makeRig();
    rig.cine.pos.set(1, 0.9, 2); rig.cine.look.set(3, 1.1, -2); rig.cine.fov = 41; rig.cine.k = 1;
    rig.update(16);
    expect(cam.position.toArray()).toEqual([1, 0.9, 2]);
    expect(cam.fov).toBeCloseTo(41, 6);
    const dir = cam.getWorldDirection(new Vector3());
    expect(dir.angleTo(new Vector3(2, 0.2, -4))).toBeLessThan(1e-5);
    // it holds there frame after frame
    rig.update(16);
    expect(cam.position.toArray()).toEqual([1, 0.9, 2]);
  });

  it('k = 0: the pose is the rig’s own, also after a shot', () => {
    const plain = makeRig(); const staged = makeRig();
    staged.rig.cine.pos.set(1, 0.9, 2); staged.rig.cine.look.set(3, 1.1, -2); staged.rig.cine.fov = 41; staged.rig.cine.roll = 0.2;
    for (const k of [0, 1, 0]) {
      staged.rig.cine.k = k;
      plain.rig.update(16); staged.rig.update(16);
      if (k === 1) continue;
      for (const i of [0, 1, 2] as const) expect(staged.cam.position.getComponent(i)).toBeCloseTo(plain.cam.position.getComponent(i), 6);
      expect(staged.cam.quaternion.angleTo(plain.cam.quaternion)).toBeLessThan(1e-5);
      expect(staged.cam.fov).toBeCloseTo(plain.cam.fov, 6);
    }
  });

  it('in between it swings round the subject, never through it', () => {
    const { cam, rig } = makeRig();
    const look = new Vector3(3, 1, -2);
    const own = cam.position.clone();
    // the hardest shot: from the far side of the subject, so the straight way home leads through it
    const away = new Vector3().subVectors(look, own).setY(0).normalize();
    rig.cine.look.copy(look); rig.cine.pos.copy(look).addScaledVector(away, 3).setY(1.4);
    const radius = Math.min(own.distanceTo(look), rig.cine.pos.distanceTo(look));
    expect(new Vector3().lerpVectors(own, rig.cine.pos, own.distanceTo(look) / (own.distanceTo(look) + 3)).distanceTo(look)).toBeLessThan(radius);
    let prev = own;
    for (let k = 0.02; k <= 1.0001; k += 0.02) {
      rig.cine.k = Math.min(1, k);
      rig.update(0);
      expect(cam.position.distanceTo(look), `k = ${k.toFixed(2)}`).toBeGreaterThan(radius - 0.05);
      expect(cam.position.distanceTo(prev), `a jump at k = ${k.toFixed(2)}`).toBeLessThan(1.5);
      prev = cam.position.clone();
    }
    expect(cam.position.distanceTo(rig.cine.pos)).toBeLessThan(1e-3);
  });
});

describe('the clear line (stage/sightline.ts): nobody stands between a staged lens and its subject', () => {
  /** The fixture with both trainers on their slots, facing each other, and the frame in the renderer's order. */
  async function withTrainers() {
    const f = await makeStage();
    const at = new Vector3();
    for (const s of [0, 1] as const) {
      const id = s === 0 ? 'own' : 'foe';
      f.actors.spawn(id, { look: 'casual_male', name: '', guildTag: '', isLocal: s === 0 });
      f.stage.trainerSpot(s, at);
      f.actors.setTransform(id, at.x, at.z, 0, false, false);
    }
    f.stage.setTrainers('own', 'foe');
    const people = ['own', 'foe', ...f.stage.spectatorIds];
    const frame = (): void => { f.rig.update(16); f.stage.clearSightline(); f.actors.update(16); f.stage.update(16, 16); };
    return { ...f, people, frame };
  }
  /** A battler's feet and its size as the ring shows it (the layout's scale included). */
  function shown(f: { stage: BattleStage }, ref: BattlerRef): { feet: Vector3; h: number; w: number } {
    const b = (f.stage as unknown as { battlers: Map<string, { bb: CreatureBillboard; h: number; w: number; ref: BattlerRef }> }).battlers;
    const own = [...b.values()].find((x) => x.ref.side === ref.side && x.ref.slot === ref.slot)!;
    return { feet: own.bb.feet(new Vector3()), h: own.h, w: own.w };
  }
  /** Whether a grown person at `id`'s feet covers the way from the lens to any of the creature's middle, sides and head. */
  function covers(f: { cam: PerspectiveCamera; actors: CharacterPool }, id: string | ReturnType<typeof shown>, feet: Vector3, h: number, w: number): boolean {
    const a = typeof id === 'string' ? f.actors.feetOf(id, new Vector3())! : id.feet; const p = f.cam.position; const q = new Vector3(); const side = new Vector3().subVectors(feet, p).setY(0).normalize();
    for (const u of [-0.4, 0, 0.4]) for (const y of [0.2, 0.55, 0.9]) {
      const to = new Vector3(feet.x - side.z * u * w, feet.y + y * h, feet.z + side.x * u * w);
      for (let t = 0.02; t < 0.97; t += 0.02) {
        q.lerpVectors(p, to, t);
        if (Math.hypot(q.x - a.x, q.z - a.z) < (typeof id === 'string' ? 0.28 : id.w * 0.4) && q.y > a.y && q.y < a.y + (typeof id === 'string' ? 1.8 : id.h)) return true;
      }
    }
    return false;
  }

  it('a transformation of either seat, in singles and in doubles, of the small and the tall: the other trainer is gone, everybody is back at the end', async () => {
    for (const heightM of [0.5, 1.4, 3.6]) {
      for (const doubles of [false, true]) {
        const f = await withTrainers();
        f.stage.setBattler(A, desc('mine', 0.5, heightM)); f.stage.setBattler(B, desc('foe', 0, heightM));
        if (doubles) { f.stage.setBattler({ side: 0, slot: 1 }, desc('mine2', 0.5, heightM)); f.stage.setBattler({ side: 1, slot: 1 }, desc('foe2', 0, heightM)); }
        f.frame();
        const refs: BattlerRef[] = [A, B, ...(doubles ? [{ side: 0 as const, slot: 1 }, { side: 1 as const, slot: 1 }] : [])];
        for (const ref of refs) {
          let t = 0;
          const other = ref.side === 0 ? 'foe' : 'own'; const own = ref.side === 0 ? 'own' : 'foe';
          expect(f.stage.transform(ref, 'majin', { clock: () => t })).toBe(true);
          const e = shown(f, ref);
          for (t = 0; t < T.releaseMs; t += 40) {
            f.frame();
            const why = `${heightM} m, side ${ref.side} slot ${ref.slot}, ${t} ms`;
            expect(f.actors.isVeiled(other), why).toBe(true);
            // the first frame after a cut still draws the shot before it (the rig applies the pose a frame later)
            const seen = t < T.meetMs + 170;
            if (seen) expect(f.actors.isVeiled(own), why).toBe(false);
            else if (!f.actors.isVeiled(own)) expect(covers(f, own, e.feet, e.h, e.w), why).toBe(false);
            expect(f.stage.battler(ref)!.object.visible, why).toBe(true);
            if (!seen) for (const o of refs) if (o !== ref && f.stage.battler(o)!.object.visible) expect(covers(f, shown(f, o), e.feet, e.h, e.w), `${why}, past ${o.side}${o.slot}`).toBe(false);
          }
          for (; t <= T.totalMs + 80; t += 20) f.frame();
          expect(f.stage.cinema.playing).toBeNull();
          f.frame();
          for (const id of f.people) expect(f.actors.isVeiled(id), `${id} after`).toBe(false);
          for (const o of refs) expect(f.stage.battler(o)!.object.visible, `${o.side}${o.slot} after`).toBe(true);
        }
      }
    }
  });

  it('cut short, or torn down, it leaves nobody out; what the client hid stays hidden', async () => {
    const f = await withTrainers();
    f.actors.setHidden('own', true);
    let t = 1800;
    f.stage.transform(A, 'majin', { clock: () => t });
    f.frame(); f.frame();
    expect(f.actors.isVeiled('foe')).toBe(true);
    f.stage.stopSignature();
    expect(f.actors.isVeiled('foe')).toBe(false);
    f.stage.transform(A, 'majin', { clock: () => t });
    f.frame(); f.frame();
    f.stage.undress(0);
    expect(f.actors.isVeiled('foe')).toBe(false);
    expect((f.actors as unknown as { byId: Map<string, { hidden: boolean }> }).byId.get('own')!.hidden).toBe(true);
    t = 0;
  });

  it('the battle camera\'s close shots, and the held shot a signature move plays in: nobody covers the creature, and the held shot takes nobody away', async () => {
    for (const heightM of [0.5, 1.4, 3.6]) {
      const f = await withTrainers();
      f.stage.setBattler(A, desc('mine', 0.5, heightM)); f.stage.setBattler(B, desc('foe', 0, heightM));
      f.rig.pushIn({ x: 0, z: 0 }, 0);
      for (let i = 0; i < 40; i++) f.frame();
      const boxes = [A, B].map((r) => shown(f, r));
      for (const id of f.people) {
        expect(f.actors.isVeiled(id)).toBe(false);
        for (const b of boxes) expect(covers(f, id, b.feet, b.h, b.w), `${id} before the held shot, ${heightM} m`).toBe(false);
      }
      for (const [kind, pose, who] of [['close', 'lunge', 0], ['target', 'hurt', 1], ['ko', 'faint', 1], ['close', 'lunge', 1], ['target', 'hurt', 0], ['ko', 'faint', 0]] as const) {
        f.stage.setPose(who === 0 ? A : B, pose, 900);
        f.rig.cue(kind, 500);
        f.frame();
        for (let i = 0; i < 25; i++) {
          f.frame();
          expect(f.stage.battler(who === 0 ? A : B)!.object.visible).toBe(true);
          if (f.stage.battler(who === 0 ? B : A)!.object.visible) expect(covers(f, boxes[1 - who]!, boxes[who]!.feet, boxes[who]!.h, boxes[who]!.w), `the other in ${kind} of ${who}, ${heightM} m`).toBe(false);
          expect(f.rig.closeNow, `${kind} ${who}`).toBe(1);
          for (const id of f.people) if (!f.actors.isVeiled(id)) expect(covers(f, id, boxes[who]!.feet, boxes[who]!.h, boxes[who]!.w), `${id} in ${kind} of ${who}, ${heightM} m`).toBe(false);
        }
        for (let i = 0; i < 60; i++) f.frame();
        for (const id of f.people) expect(f.actors.isVeiled(id)).toBe(false);
      }
    }
  });
});
