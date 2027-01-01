/**
 * The films of the signature moves (node, no GPU; stage/films/): built for a battle and let go of after, each follows the one clock
 * they share, keeps every shot inside its own sky and above the ground, brings the foe back in time for the blow, adds no light and
 * no material while it plays, fires each beat once, and gives back everything it borrowed however and whenever it ends.
 */
import { describe, expect, it, vi } from 'vitest';
import { Mesh, PerspectiveCamera, PointLight, Scene, SpotLight, Texture } from 'three/webgpu';
import { Matrix4, Vector3 } from 'three/webgpu';
import type { Material, Object3D } from 'three/webgpu';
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
import type { PropCutawayLike } from '../src/stage/battleStage.js';
import { FILM } from '../src/stage/films/film.js';
import { FILMS } from '../src/stage/films/index.js';
import type { BattlerRef, SpriteDescriptor } from '../src/contracts.js';

const A: BattlerRef = { side: 0, slot: 0 };
const B: BattlerRef = { side: 1, slot: 0 };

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

async function makeStage(cut: PropCutawayLike | null = null) {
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
  if (cut !== null) stage.setGroundCover({ set: () => {}, clear: () => {} }, cut);
  stage.dress({ x: 0, z: 0 }, 'shrine', []);
  stage.setBattler(A, desc('toxshade'));
  stage.setBattler(B, desc('snapling', 0));
  // the arena has risen before anything is staged in it
  for (let i = 0; i < 80; i++) stage.update(16, 16);
  const frame = (): void => { stage.update(16, 16); rig.update(16); };
  return { scene, stage, vfx, post, rig, cam, frame, actors, sprites };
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


const IDS = Object.keys(FILMS);

/** A stage with the film of `id` built and ready. */
async function withFilm(id: string): Promise<Fixture> {
  const f = await makeStage();
  await f.stage.prepareFilms([id]);
  return f;
}

describe('the films of the signature moves (stage/films)', () => {
  it('are built for a battle only: ready once prepared, gone when another battle needs others or this one is over', async () => {
    const f = await makeStage();
    const own = (): number => [...counts(f.scene).materials].filter((m) => m.name.startsWith('ewa:cinema-getsuga')).length;
    expect(own()).toBe(0);
    expect(f.stage.filmReady('getsuga')).toBe(false);
    expect(f.stage.film('getsuga', A, B)).toBe(false);
    await f.stage.prepareFilms(['getsuga', 'nope']);
    expect(f.stage.filmReady('getsuga')).toBe(true);
    expect(f.stage.filmReady('nope')).toBe(false);
    expect(own()).toBeGreaterThan(0);
    expect(f.stage.film('getsuga', A, null)).toBe(false);
    expect(f.stage.film('getsuga', A, { side: 1, slot: 1 })).toBe(false);
    f.stage.undress(1);
    expect(f.stage.filmReady('getsuga')).toBe(false);
    expect(own()).toBe(0);
  });

  it('play nothing on a giant raid\u2019s field: the move is its ordinary self there', async () => {
    const f = await withFilm('getsuga');
    f.stage.setGiantLayout(true);
    expect(f.stage.filmReady('getsuga')).toBe(false);
    expect(f.stage.film('getsuga', A, B)).toBe(false);
  });

  it('have nobody of the world in them: who lives where the ring rose, who walks by and a wild creature are out until the lens goes home', async () => {
    const f = await makeStage();
    const person = (id: string, x: number): void => { f.actors.spawn(id, { look: 'casual_male', name: '', guildTag: '', isLocal: false }); f.actors.setTransform(id, x, 1, 0, false, false); };
    person('sable', -2); person('walker', 30); person('far', 40);
    const wild = f.sprites.acquire(desc('zephare')); wild.setPosition(4, 0, 3); f.scene.add(wild.object);
    const away = f.sprites.acquire(desc('zephare')); away.setPosition(40, 0, 3); f.scene.add(away.object);
    const seen = (bb: CreatureBillboard): boolean => { let on = bb.object.visible; if (on) { on = false; bb.object.children.forEach((c) => { on ||= c.visible; }); } return on; };
    const step = (): void => { f.frame(); f.stage.clearSightline(); f.sprites.update(16); };
    f.stage.dressSpectator(9, 2); f.stage.dressSpectator(60, 0);
    const ring = (i: number): boolean => f.scene.getObjectByName(`ewa:arena-spectator:${i}`)!.visible;
    // how big the shadow under somebody who stands still is drawn
    const slots = ((f.actors as unknown as { byId: Map<string, { slot: number }> }).byId);
    const shade = (id: string): number => { const m = new Matrix4(); f.actors.decalMesh.getMatrixAt(slots.get(id)!.slot, m); return new Vector3().setFromMatrixColumn(m, 0).length(); };
    const crowd = f.stage.spectatorIds; expect(crowd.length).toBeGreaterThan(0);
    step(); expect(shade('sable')).toBeGreaterThan(0.1); for (const id of crowd) expect(shade(id), id).toBeGreaterThan(0.1);
    step(); expect(seen(wild)).toBe(true); expect([ring(0), ring(1)]).toEqual([true, true]);
    await f.stage.prepareFilms(['getsuga']);
    let t = 0;
    f.stage.film('getsuga', A, B, () => t);
    step(); step();
    expect(f.actors.isVeiled('sable')).toBe(true); expect(seen(wild)).toBe(false); expect([ring(0), ring(1)]).toEqual([false, true]);
    expect(shade('sable')).toBe(0); for (const id of crowd) expect(shade(id), id).toBe(0);
    expect(f.actors.isVeiled('walker')).toBe(false); expect(f.actors.isVeiled('far')).toBe(false); expect(seen(away)).toBe(true);
    expect(f.stage.battler(A)!.isVeiled || f.stage.battler(B)!.isVeiled).toBe(false);
    f.actors.setTransform('walker', 3, 1, 0, true, false); t = 2000; step();
    expect(f.actors.isVeiled('walker')).toBe(true);
    // its owner hides it meanwhile: it stays hidden after
    wild.setShown(false);
    for (t = 4000; t <= FILM.totalMs + 80; t += 20) step();
    step();
    for (const id of ['sable', 'walker', 'far']) expect(f.actors.isVeiled(id), id).toBe(false);
    expect([ring(0), ring(1)]).toEqual([true, true]);
    for (const id of ['sable', ...crowd]) expect(shade(id), id).toBeGreaterThan(0.1);
    expect(wild.isVeiled).toBe(false); expect(seen(wild)).toBe(false); wild.setShown(true); expect(seen(wild)).toBe(true);
    // cut short: nobody is left out
    t = 1000; f.stage.film('getsuga', A, B, () => t); step(); step(); expect(f.actors.isVeiled('sable')).toBe(true);
    f.stage.stopSignature(); step(); expect(f.actors.isVeiled('sable')).toBe(false); expect(wild.isVeiled).toBe(false); expect(ring(0)).toBe(true);
    // a transformation has a sky of its own too
    t = 1000; f.stage.transform(A, 'majin', { clock: () => t }); step(); step();
    expect(f.actors.isVeiled('sable')).toBe(true); expect(wild.isVeiled).toBe(true); expect(ring(0)).toBe(false);
    f.stage.stopSignature(); step(); expect(f.actors.isVeiled('sable')).toBe(false); expect(wild.isVeiled).toBe(false); expect(ring(0)).toBe(true);
  });

  it('cut the slope beside the ring down to their floor, and give it back to the ring\u2019s own pad; in the grass the pad goes', async () => {
    const f = await makeStage(); const pads: string[] = [];
    f.stage.setGroundCover({ set: () => {}, clear: () => {} }, null, { level: (slot, _x, _z, y, inner) => pads.push(`level ${slot} ${inner > FILM.skyM ? 'film' : 'ring'} ${y}`), restore: (slot) => pads.push(`restore ${slot}`) });
    await f.stage.prepareFilms(['getsuga']);
    pads.length = 0;
    const y = f.stage.arenaCenter.y; let t = 0;
    f.stage.film('getsuga', A, B, () => t);
    for (; t <= FILM.totalMs + 20; t += 50) f.frame();
    expect(pads).toEqual([`level 0 film ${y}`, `level 0 ring ${y}`]);
    f.stage.undress(1); for (let i = 0; i < 10; i++) f.stage.update(16, 16);
    expect(pads.at(-1)).toBe('restore 0');
  });

  it('take what the zone has inside their sky out of the picture, and put it back over the ring\u2019s own clearing', async () => {
    const calls: string[] = [];
    const f = await makeStage({ hide: (slot, _x, _z, r) => calls.push(`hide ${slot} ${r > 8 ? 'wide' : 'ring'}`), restore: (slot) => calls.push(`restore ${slot}`) });
    await f.stage.prepareFilms(['getsuga']);
    calls.length = 0;
    let t = 0;
    f.stage.film('getsuga', A, B, () => t);
    expect(calls).toEqual(['hide 9 wide']);
    for (; t < FILM.totalMs; t += 50) f.frame();
    t = FILM.totalMs; f.frame();
    expect(calls).toEqual(['hide 9 wide', 'restore 9']);
    // a battle torn down in the middle: the film's cut goes before the ring's
    t = 2000; f.stage.film('getsuga', A, B, () => t); f.frame();
    calls.length = 0;
    f.stage.undress(1);
    for (let i = 0; i < 10; i++) f.stage.update(16, 16);
    expect(calls.indexOf('restore 9')).toBe(0);
    expect(calls).toContain('restore 0');
  });

  it('Big Bang puts the form\u2019s aura out until the lens goes home, and gives it back when it is cut short; Hollow Crescent keeps its own', async () => {
    const f = await makeStage(); await f.stage.prepareFilms(['bigbang', 'crescent']);
    f.stage.setBattler(A, { ...desc('toxshade'), aura: 'tenjin' });
    const lit = (): boolean => { let on = false; f.scene.traverse((o) => { if (o.name.startsWith('ewa:aura-sigil:') && o.visible) on = true; }); return on; };
    const run = (n: number): void => { for (let i = 0; i < n; i++) f.frame(); };
    run(80); expect(lit()).toBe(true);
    let t = 0;
    f.stage.film('bigbang', A, B, () => t); run(3); expect(lit()).toBe(false);
    t = 2600; run(40); expect(lit()).toBe(false);
    t = FILM.homeMs + FILM.backMs + 20; run(10); expect(lit()).toBe(true);
    t = FILM.totalMs; run(2);
    t = 1500; f.stage.film('bigbang', A, B, () => t); run(3); expect(lit()).toBe(false);
    f.stage.stopSignature(); run(10); expect(lit()).toBe(true);
    t = 1500; f.stage.film('crescent', A, B, () => t); run(3); expect(lit()).toBe(true);
  });

  it('Big Bang holds both in its silent shot, side by side or in a battle of two against two, where they stand further apart', async () => {
    const f = await makeStage(); await f.stage.prepareFilms(['bigbang']);
    const seen = (from: BattlerRef, to: BattlerRef): void => {
      let t = 0; f.stage.film('bigbang', from, to, () => t); for (t = 2000; t <= 2620; t += 20) f.frame();
      const c = f.rig.cine; const lens = new PerspectiveCamera(c.fov, 16 / 9, 0.1, 50); lens.position.copy(c.pos); lens.lookAt(c.look); lens.updateMatrixWorld(true); lens.updateProjectionMatrix();
      for (const r of [from, to]) { const p = f.stage.battler(r)!.feet(new Vector3()).project(lens); expect(Math.abs(p.x), `${r.side}.${r.slot}`).toBeLessThan(0.93); expect(p.z).toBeLessThan(1); }
      t = FILM.totalMs; f.frame();
    };
    seen(A, B); seen(B, A);
    f.stage.setBattler({ side: 0, slot: 1 }, desc('snapling')); f.stage.setBattler({ side: 1, slot: 1 }, desc('snapling'));
    for (let i = 0; i < 80; i++) f.stage.update(16, 16);
    for (const a of [0, 1] as const) for (const b of [0, 1] as const) { seen({ side: 0, slot: a }, { side: 1, slot: b }); seen({ side: 1, slot: b }, { side: 0, slot: a }); }
  });

  it.each(IDS)('%s: every shot inside its sky and above the ground, from both sides; finite; nothing added; home at the end', async (id) => {
    const f = await withFilm(id);
    const before = counts(f.scene); const centre = f.stage.arenaCenter as Vector3;
    for (const [from, to] of [[A, B], [B, A]] as const) {
      let t = 0;
      expect(f.stage.film(id, from, to, () => t)).toBe(true);
      expect(f.stage.cinema.playing).toBe('film');
      for (t = 20; t < FILM.homeMs; t += 20) {
        f.frame();
        const c = f.rig.cine;
        for (const v of [c.pos.x, c.pos.y, c.pos.z, c.look.x, c.look.y, c.look.z, c.fov, c.roll]) expect(Number.isFinite(v), `finite at ${t}`).toBe(true);
        if (t > 440) expect(c.k, `k at ${t}`).toBe(1);
        expect(Math.hypot(c.pos.x - centre.x, c.pos.z - centre.z), `inside the sky at ${t}`).toBeLessThan(FILM.clearM + 0.01);
        expect(c.pos.y, `ground at ${t}`).toBeGreaterThan(centre.y);
        expect(c.pos.distanceTo(c.look), `look at ${t}`).toBeGreaterThan(0.2);
        expect(c.fov, `lens at ${t}`).toBeGreaterThan(12); expect(c.fov, `lens at ${t}`).toBeLessThan(85);
        if (t >= FILM.releaseMs) expect(f.stage.battler(to)!.isShown(), `foe at ${t}`).toBe(true);
      }
      const now = counts(f.scene);
      expect(now.lights).toBe(before.lights);
      for (const m of now.materials) expect(before.materials.has(m), m.name).toBe(true);
      t = (FILM.homeMs + FILM.totalMs) / 2; f.frame();
      expect(f.rig.cine.k).toBeGreaterThan(0); expect(f.rig.cine.k).toBeLessThan(1);
      t = FILM.totalMs; f.frame();
      expectWorldBack(f, `${id}: natural end`);
    }
  });

  it.each(IDS)('%s: gives everything back when it is cut short at any beat', async (id) => {
    const f = await withFilm(id);
    const mine = f.stage.battler(A)!; const foe = f.stage.battler(B)!;
    const size = sizeOf(mine).slice(); const foeSize = sizeOf(foe).slice();
    for (const stopAt of [0, 600, 1140, 1700, 2300, 2620, 2730, 2960, 3210, 3250, 3600, 4000, 4550]) {
      let t = 0;
      expect(f.stage.film(id, A, B, () => t)).toBe(true);
      for (; t < stopAt; t = Math.min(stopAt, t + 40)) f.frame();
      f.frame();
      f.stage.stopSignature();
      expectWorldBack(f, `stopped at ${stopAt}`);
      expectBattlerBack(mine, size, `mine, stopped at ${stopAt}`);
      expectBattlerBack(foe, foeSize, `foe, stopped at ${stopAt}`);
    }
  });

  it.each(IDS)('%s: a beat fires once however the frames fall', async (id) => {
    const f = await withFilm(id);
    const run = (step: number, twice: boolean): number => {
      let t = 0; const s0 = f.vfx.spawned;
      f.stage.film(id, A, B, () => t);
      for (; t < FILM.totalMs; t += step) { f.frame(); if (twice) f.frame(); }
      t = FILM.totalMs; f.frame();
      return f.vfx.spawned - s0;
    };
    const n = run(16, false);
    expect(n).toBeGreaterThan(0);
    expect(run(16, true)).toBe(n);
    expect(run(45, false)).toBe(n);
  });
});
