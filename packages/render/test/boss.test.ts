/**
 * Leaders' halls (node, no GPU; stage/boss): every rule's set builds, stands where the lens and the trainers do not, follows its
 * beats without adding a light or a material mid-fight, and gives the hall's light back exactly; the staged moments start, turn the
 * hall and end, cut short or not; the Champion's room changes sets in the middle of a fight.
 */
import { describe, expect, it, vi } from 'vitest';
import { Box3, Mesh, PerspectiveCamera, Scene, SpotLight, PointLight, Texture, Vector3 } from 'three/webgpu';
import type { Material, Object3D } from 'three/webgpu';
import { uniform } from 'three/tsl';
import { ALL_EFFECTS } from '../src/descriptors.js';
import type { EffectsFlags } from '../src/descriptors.js';
import { createMaterialLibraryWith } from '../src/materials/library.js';
import type { MaterialsManifest } from '../src/materials/manifest.js';
import { SURFACE_IDS } from '../src/materials/surfaces.js';
import { DioramaRig } from '../src/camera/rig.js';
import { trainerSlot } from '../src/camera/battle.js';
import { BillboardPool } from '../src/sprites/billboard.js';
import type { AtlasDecoder, AtlasSet } from '../src/sprites/atlas.js';
import { VfxSystem } from '../src/stage/vfx.js';
import { CharacterPool } from '../src/stage/actors.js';
import { Stage } from '../src/stage/battleStage.js';
import { BOSS_SHOTS } from '../src/stage/boss/bossShots.js';
import { HALL_KINDS } from '../src/stage/boss/hallSet.js';
import type * as HallSetModule from '../src/stage/boss/hallSet.js';
import type { HallBeat, HallCueKind, HallKind } from '../src/stage/boss/hallSet.js';
import type { SpriteDescriptor } from '../src/contracts.js';
import { HALL_SETS } from '../src/stage/boss/sets/index.js';

/** Every uniform a set makes by `uf` / `uv3`: most stand inside an `Fn`, where a walk over the material's graph does not come. */
const made = vi.hoisted(() => [] as { name: string; value: number | { toArray(): number[] } }[]);
vi.mock('../src/stage/boss/hallSet.js', async (original) => {
  const m = await original<typeof HallSetModule>();
  const keep = <A extends unknown[], T>(f: (...a: A) => T) => (...a: A): T => { const u = f(...a); made.push(u as never); return u; };
  return { ...m, uf: keep(m.uf), uv3: keep(m.uv3) };
});

/** The WGSL specification's reserved words and keywords that somebody might call an attribute. */
const WGSL_RESERVED = new Set(('active alias as asm async attribute auto await become binding_array break case cast catch class common compile const continue continuing default delegate delete demote ' +
  'demote_to_helper diagnostic discard do dynamic_cast else enable enum explicit export extends extern external fallthrough false filter final finally fn for friend from fxgroup get goto groupshared ' +
  'highp if impl implements import inline instanceof interface layout let loop lowp macro match mediump meta mod module move mut mutable namespace new nil noexcept noinline nointerpolation null nullptr ' +
  'of operator override package packoffset partition pass patch pixelfragment precise precision premerge priv protected pub public readonly ref regardless register requires resource restrict return self ' +
  'set shared signed sizeof smooth snorm static std struct subroutine super switch target template this thread throw trait true try type typedef typeid typename typeof union unless unorm unsafe unsized ' +
  'use using var varying virtual volatile wgsl where while with writeonly yield').split(' '));
const KINDS = HALL_KINDS.filter((k) => HALL_SETS[k] !== undefined);
function fakeDecoder(): AtlasDecoder { return { decode: async (_url, crop) => ({ width: crop ? crop[2] : 2048, height: crop ? crop[3] : 2048, close: () => {} }) }; }
function fakeSet(id: string): AtlasSet {
  const m = (k: string) => ({ url: `/c/${id}.${k}.webp`, mips: ['1', '2', '3'].map((i) => `/c/${id}.${k}.m${i}.webp`) });
  return { id, albedo: m('albedo'), normal: m('normal'), emissive: m('emissive'), size: 2048, normalScale: 0.5 };
}
function desc(id: string, x: number): SpriteDescriptor {
  const f = (u: number) => ({ atlas: 'a-001', rect: [u, 0.5, u + 0.5, 1] as const, px: [u * 2048, 0, 1024, 1024] as const, footV: 0.08, aspect: 1 });
  return { id, front: f(x), back: f(0), heightM: 1.4, types: ['Psychic'], isAlpha: false };
}
/** A manifest that has every surface, for who asks whether the textures are there. */
function manifest(): MaterialsManifest {
  const field = (id: string) => ({ albedo: `${id}.a.ktx2`, orm: `${id}.o.ktx2`, normal: `${id}.n.ktx2`, size: 512 as const, bytes: 3000 });
  const surfaces = Object.fromEntries(SURFACE_IDS.map((id) => [id, { field: field(id), hero: null, metres: 2, wrap: 'repeat' as const, hash: id, albedoClampedPct: 0 }]));
  return { version: 2, surfaces, byBiome: {}, placeholder: field('placeholder'), fieldBytes: 0, heroBytes: 0, totalBytes: 0 };
}
async function hall(effects: EffectsFlags = ALL_EFFECTS, textures: MaterialsManifest | null = null) {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const lib = createMaterialLibraryWith({ baseUrl: '/m/', source: { load: async () => new Texture() }, fetchJson: async () => { if (textures === null) throw new Error('none'); return textures; } });
  await lib.ready;
  const scene = new Scene(); const cam = new PerspectiveCamera(28, 16 / 9, 0.5, 220);
  const sprites = new BillboardPool({ decoder: fakeDecoder(), camera: cam }); await sprites.bindAtlas(fakeSet('a-001'));
  const vfx = new VfxSystem(); const actors = new CharacterPool({ harvestLevel: lib.uniforms.harvestLevel, camera: cam, viewport: () => ({ w: 1280, h: 720 }) });
  const rig = new DioramaRig(cam, { effects: () => effects, feet: (id, out) => actors.feetOf(id, out) });
  const post = { exposure: uniform(1.1), vignette: uniform(0.2) };
  const stage = new Stage({ parent: scene, sprites, vfx, rig, actors, materials: lib, effects: () => effects, harvestLevel: () => 0, camera: cam, viewport: () => ({ w: 1280, h: 720 }), post });
  stage.dress({ x: 30, z: -12 }, 'forge', ['somebody']);
  stage.setBattler({ side: 0, slot: 0 }, desc('toxshade', 0.5)); stage.setBattler({ side: 1, slot: 0 }, desc('snapling', 0));
  const run = (ms: number): void => { for (let t = 0; t < ms; t += 16) { stage.update(16, 16); rig.update(16); } };
  run(600);
  return { stage, scene, rig, post, run, lib, boss: stage.boss };
}
const beat = (cue: HallCueKind, n = 1, side: 0 | 1 | null = 0): HallBeat => ({ cue, n, side, slot: 0, touched: side, ms: 500, color: '#ee6f4a' });
function census(root: Object3D): { lights: number; materials: Set<Material>; draws: number; tris: number } {
  let lights = 0; let draws = 0; let tris = 0; const materials = new Set<Material>();
  root.traverse((o) => { if (o instanceof SpotLight || o instanceof PointLight) lights++; if (o instanceof Mesh) { const l = Array.isArray(o.material) ? o.material : [o.material]; for (const m of l) materials.add(m); draws += l.length; const g = o.geometry; tris += ((g.index?.count ?? g.getAttribute('position')?.count ?? 0) / 3) * ((g as { instanceCount?: number }).instanceCount ?? 1); } });
  return { lights, materials, draws, tris };
}
const setOf = (scene: Scene, k: HallKind): Object3D => scene.getObjectByName(`ewa:hall:${k}`)!;

/** Everything of a set that moves: its uniforms by mesh and name (clocks apart), where what is shown stands, what is shown, what has grown. */
function stateOf(set: Object3D): Map<string, number> {
  const out = new Map<string, number>(); const put = (k: string, v: number): void => { out.set(k, v); };
  made.forEach((u, n) => { if (!/Time/.test(u.name)) (typeof u.value === 'number' ? [u.value] : u.value.toArray()).forEach((v, q) => put(`${n} ${u.name} ${q}`, v)); });
  let i = 0;
  set.traverse((o) => {
    const at = `${i++}:${o.name}`;
    if (o.visible) [...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray()].forEach((v, n) => put(`${at} place ${n}`, v)); put(`${at} shown`, o.visible ? 1 : 0);
    if (!(o instanceof Mesh)) return;
    const grown = (o as { grow?: Record<string, number> }).grow; if (grown !== undefined) for (const [k, v] of Object.entries(grown)) put(`${at} ${k}`, v);
    const seen = new Set<unknown>();
    for (const m of (Array.isArray(o.material) ? o.material : [o.material]) as unknown as Record<string, { isNode?: boolean; traverse?(f: (n: unknown) => void): void } | null>[]) {
      for (const slot of ['colorNode', 'emissiveNode', 'positionNode', 'normalNode', 'opacityNode', 'roughnessNode']) m[slot]?.traverse?.((x) => {
        const n = x as { isUniformNode?: boolean; name?: string; value?: unknown; array?: unknown }; if (seen.has(x)) return; seen.add(x);
        const name = n.name ?? ''; if (!/^ewa/.test(name) && !Array.isArray(n.array)) return; if (/Time/.test(name)) return;
        const v = Array.isArray(n.array) ? n.array : n.value; const list = typeof v === 'number' ? [v] : Array.isArray(v) ? v : (v as { toArray?(): number[] } | null)?.toArray?.() ?? [];
        list.forEach((q: unknown, k: number) => { if (typeof q === 'number') put(`${at} ${name} ${k}`, q); });
      });
    }
  });
  return out;
}

describe('leaders\' halls', () => {
  it.each(KINDS)('%s: rises, plays its beats, and gives the hall back', async (k) => {
    const { stage, scene, post, run, boss } = await hall();
    const e0 = post.exposure.value; const v0 = post.vignette.value;
    await boss.prepare([k]);
    expect(boss.ready(k)).toBe(true);
    stage.setHall(k, { clock: 0, marks: k === 'wall' ? [4, 4] : [0, 0], hot: false });
    expect(stage.spectatorIds).toHaveLength(0);
    run(2400);
    expect(boss.kind).toBe(k);
    const before = census(scene);
    for (const cue of ['open', 'step', 'on', 'hit', 'off'] as const) for (const side of [0, 1, null] as const) { boss.beat(k, beat(cue, 1, side)); run(200); }
    boss.half(); run(300); boss.turn(false, null); run(3000);
    const after = census(scene);
    expect(after.lights).toBe(before.lights);
    expect([...after.materials].filter((m) => !before.materials.has(m))).toEqual([]);
    expect(post.exposure.value).toBeGreaterThan(e0 * 0.25); expect(post.exposure.value).toBeLessThan(e0 * 1.6);
    expect(Number.isFinite(post.exposure.value + post.vignette.value)).toBe(true);
    // within what one battle may cost on `low`
    const own = census(setOf(scene, k));
    expect(own.draws, 'draws').toBeLessThanOrEqual(40);
    expect(own.tris, 'triangles').toBeLessThanOrEqual(75_000);
    stage.undress(300); run(2000);
    expect(post.exposure.value).toBe(e0); expect(post.vignette.value).toBe(v0);
    expect(setOf(scene, k).visible).toBe(false);
    stage.dispose();
  });

  it.each(KINDS)('%s: a second fight opens on the set as it was built, whatever the first one left on it', async (k) => {
    const { stage, scene, run, boss } = await hall(); made.length = 0;
    await boss.prepare([k]);
    const now = { clock: 0, marks: k === 'wall' ? [4, 4] : [0, 0], hot: false, lost: [0, 0], of: [6, 6], color: null } as const;
    const open = (): Map<string, number>[] => { stage.setHall(k, now); run(16); const a = stateOf(setOf(scene, k)); run(400); boss.beat(k, beat('open', 0, null)); run(32); const b = stateOf(setOf(scene, k)); run(2400); return [a, b, stateOf(setOf(scene, k))]; };
    const fresh = open();
    // the whole of a fight, every cue on either side, and lost at its worst moment
    for (const cue of ['step', 'on', 'hit', 'off', 'step', 'on', 'hit'] as const) for (const side of [0, 1] as const) { boss.beat(k, beat(cue, 1, side)); run(300); }
    stage.setHall(k, { clock: 2, marks: [1, 1], hot: true, lost: [5, 3], of: [6, 6], color: '#ee6f4a' });
    boss.half(); boss.turn(false, null); run(4000);
    for (const side of [0, 1] as const) { boss.beat(k, beat('hit', 2, side)); run(200); }
    expect([...stateOf(setOf(scene, k))].some(([n, v]) => Math.abs(v - (fresh[2]!.get(n) ?? 0)) > 0.05), 'the fight left its mark').toBe(true);
    boss.close(); run(1500);
    const again = open();
    const left = fresh.flatMap((f, i) => [...f].filter(([n, v]) => Math.abs(v - (again[i]!.get(n) ?? NaN)) > 0.02 || !again[i]!.has(n)).map(([n, v]) => `${['rising', 'opened', 'standing'][i]} ${n}: ${v.toFixed(2)} was ${again[i]!.get(n)?.toFixed(2)}`));
    expect(left).toEqual([]);
    stage.dispose();
  });

  it.each(KINDS)('%s: nothing solid of it stands where the trainers do', async (k) => {
    const { stage, scene, run, boss, rig } = await hall();
    await boss.prepare([k]); stage.setHall(k, { clock: 0, marks: k === 'wall' ? [4, 4] : [0, 0], hot: false }); run(2400);
    const set = setOf(scene, k); set.updateMatrixWorld(true);
    const c = stage.arenaCenter; const f = new Vector3(-Math.sin(rig.dioramaYaw), 0, -Math.cos(rig.dioramaYaw));
    const spots = ([0, 1] as const).map((s) => trainerSlot(c.x, c.z, f.x, f.z, s, [0, 0]));
    const v = new Vector3();
    set.traverseVisible((o) => {
      // the library's own solids: what a person can stand in (water, mist, light and what grows low may wash round them)
      if (!(o instanceof Mesh) || !o.castShadow || o.geometry.getAttribute('uv') === undefined) return;
      const p = o.geometry.getAttribute('position');
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
        if (v.y - c.y < 0.35 || v.y - c.y > 1.8) continue;
        for (const [x, z] of spots) expect(Math.hypot(v.x - x, v.z - z), `${o.name} at a trainer's place`).toBeGreaterThan(0.45);
      }
    });
    expect(new Box3().setFromObject(set).isEmpty()).toBe(false);
    stage.dispose();
  });

  it.each(KINDS)('%s: no attribute is named after a word WGSL keeps for itself (node cannot see it: the set just never draws)', async (k) => {
    const { stage, scene, boss } = await hall();
    await boss.prepare([k]);
    const names = new Set<string>();
    setOf(scene, k).traverse((o) => { if (o instanceof Mesh) for (const n of Object.keys(o.geometry.attributes)) names.add(n); });
    expect([...names].filter((n) => WGSL_RESERVED.has(n))).toEqual([]);
    stage.dispose();
  });

  it('the turning point: the leader first, then the hall turns; the lens comes home', async () => {
    const { stage, rig, run, boss } = await hall();
    const k = KINDS[0]!; await boss.prepare([k]); stage.setHall(k); run(1800);
    let t = 0; boss.turn(true, () => t);
    expect(boss.playing).toBe('turn');
    t = 600; run(32); expect(rig.cine.k).toBe(1); const face = rig.cine.pos.clone();
    t = BOSS_SHOTS.turn.hallMs + 200; run(32); expect(rig.cine.pos.distanceTo(face)).toBeGreaterThan(1.5);
    t = BOSS_SHOTS.turn.totalMs + BOSS_SHOTS.homeMs + 1; run(32);
    expect(boss.playing).toBeNull(); expect(rig.cine.k).toBe(0);
    // cut short on the face: the hall turns all the same
    boss.close(); run(1500); stage.setHall(k); run(1800); t = 300; boss.turn(true, () => t); run(32); stage.stopSignature(); expect(rig.cine.k).toBe(0); expect(boss.playing).toBeNull();
    stage.dispose();
  });

  it('the finish: the winner turns to the lens, the leader is seen from in front; both are given back', async () => {
    const { stage, rig, run, boss } = await hall();
    const k = KINDS[0]!; await boss.prepare([k]); stage.setHall(k); run(1800);
    const own = stage.battler({ side: 0, slot: 0 }); const turned = own === null ? null : vi.spyOn(own, 'setHeading');
    let t = 0; boss.finish(true, () => t);
    t = BOSS_SHOTS.finish.acrossMs - 50; run(32);
    if (own !== null) {
      const feet = own.feet(new Vector3()); const lens = Math.atan2(rig.cine.pos.x - feet.x, rig.cine.pos.z - feet.z); const at = turned!.mock.calls.at(-1)![0]!;
      expect(Math.abs(Math.atan2(Math.sin(lens - at), Math.cos(lens - at)))).toBeLessThan(0.6);
    }
    t = BOSS_SHOTS.finish.totalMs - 50; run(32);
    const c = stage.arenaCenter; const f = new Vector3(-Math.sin(rig.dioramaYaw), 0, -Math.cos(rig.dioramaYaw));
    const [x, z] = trainerSlot(c.x, c.z, f.x, f.z, 1, [0, 0]);
    // between the leader and the ring's middle: in front of them, near enough for their face
    expect(Math.hypot(rig.cine.pos.x - x, rig.cine.pos.z - z)).toBeLessThan(4);
    expect((rig.cine.pos.x - x) * (c.x - x) + (rig.cine.pos.z - z) * (c.z - z)).toBeGreaterThan(0);
    t = BOSS_SHOTS.finish.totalMs + BOSS_SHOTS.homeMs + 1; run(32);
    expect(boss.playing).toBeNull(); expect(rig.cine.k).toBe(0);
    if (own !== null) expect(turned!.mock.calls.at(-1)![0]).toBeNull();
    stage.dispose();
  });

  it('a rematch opens the hall part of the way into its second half; the turning point still takes it to the end, and the next battle starts from none', async () => {
    const { stage, run, boss } = await hall();
    const k = KINDS[0]!; await boss.prepare([k]); const power = (): number => (boss as unknown as { power: number }).power;
    stage.setHall(k, undefined, 0.6); run(4000); expect(power()).toBeCloseTo(0.6, 1);
    stage.setHall(k); run(500); expect(power()).toBeCloseTo(0.6, 1);         // a later state without it takes nothing away
    boss.turn(false, null); run(4000); expect(power()).toBeCloseTo(1, 1);
    boss.close(); run(3000); stage.setHall(k); run(2000); expect(power()).toBeLessThan(0.05);
    stage.dispose();
  });

  it('a room that changes: the set that goes sinks while the next one rises', async () => {
    const { stage, scene, run, boss } = await hall();
    const [a, b] = [KINDS[0]!, KINDS[1]!]; await boss.prepare([a, b]); stage.setHall(a); run(1800);
    boss.beat(b, beat('open', 0, null)); run(500);
    expect(setOf(scene, a).visible && setOf(scene, b).visible).toBe(true);
    run(2000);
    expect(setOf(scene, a).visible).toBe(false); expect(boss.kind).toBe(b);
    stage.dispose();
  });

  it('a set that was kept while its surfaces went with the zone has them back when it is asked for, and when it rises', async () => {
    const { stage, scene, run, boss, lib } = await hall(ALL_EFFECTS, manifest());
    const settled = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
    const flat = (k: HallKind): string[] => { const out: string[] = []; setOf(scene, k).traverse((o) => { if (o instanceof Mesh) for (const m of (Array.isArray(o.material) ? o.material : [o.material]) as Material[]) if (lib.describe(m)?.bound === 'placeholder') out.push(lib.describe(m)!.surface); }); return out; };
    for (const k of ['forge', 'tide', 'wind'] as const) {
      await boss.prepare([k]); await settled(); expect(flat(k)).toEqual([]);
      stage.setHall(k); run(1800); boss.close(); run(1500);
      lib.evictExcept([]); expect(flat(k).length).toBeGreaterThan(0);
      stage.setHall(k); await settled(); expect(flat(k), `${k} rises again`).toEqual([]);
      boss.close(); run(1500); lib.evictExcept([]);
      await boss.prepare([k]); await settled(); expect(flat(k), `${k} asked for again`).toEqual([]);
    }
    stage.dispose();
  });

  it('a set still compiling comes up when it is done; a hall no longer wanted is let go', async () => {
    const { stage, scene, run, boss } = await hall();
    const k = KINDS[0]!; stage.setHall(k); expect(boss.kind).toBeNull(); expect(boss.open).toBe(true);
    await new Promise((r) => setTimeout(r, 0)); run(1800); expect(boss.kind).toBe(k);
    stage.undress(200); run(2000); await boss.prepare([KINDS[1]!]);
    expect(scene.getObjectByName(`ewa:hall:${k}`)).toBeUndefined();
    stage.dispose();
  });
});
