/**
 * The last shot of a won trainer battle (stage/winShot.ts), and what a move is made of (stage/matter.ts): every type its own thing, in every
 * motion, within its pool.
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
import { WIN_SHOT, WIN_SHOTS } from '../src/stage/winShot.js';
import { MATTER_SHAPES, TYPE_MATTER } from '../src/stage/matter.js';
import { TYPE_NAMES } from '../src/sprites/typeColors.js';
import { MOVE_STYLES } from '../src/stage/vfx.js';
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

const OWN = { side: 0 as const, slot: 0 }; const FOE = { side: 1 as const, slot: 0 };

describe('the win', () => {
  it.each(WIN_SHOTS.map((k) => [k]))('%s: has the lens and the winner for its length, inside the ring, and gives both back', async (kind) => {
    const { stage, rig } = await makeStage(); const own = stage.battler(OWN)!; const turned = vi.spyOn(own, 'setHeading');
    const run = (ms: number): void => { for (let t = 0; t < ms; t += 16) stage.update(16, 16); };
    let t = 0; expect(stage.win(kind, () => t)).toBe(true);
    for (t = 0; t < WIN_SHOT.totalMs; t += 100) {
      run(16); expect(rig.cine.k).toBe(1); expect(rig.cine.pos.y).toBeGreaterThan(stage.arenaCenter.y + 0.1);
      expect(Math.hypot(rig.cine.pos.x - stage.arenaCenter.x, rig.cine.pos.z - stage.arenaCenter.z)).toBeLessThan(9);
    }
    expect(turned.mock.calls.some((c) => c[0] !== null)).toBe(true);
    t = WIN_SHOT.totalMs + WIN_SHOT.homeMs + 1; run(16);
    expect(rig.cine.k).toBe(0); expect(stage.winShot.playing).toBeNull(); expect(turned.mock.calls.at(-1)![0]).toBeNull();
    // cut short, and with nobody standing
    t = 300; stage.win(kind, () => t); run(16); stage.stopSignature(); expect(rig.cine.k).toBe(0);
    stage.setBattler(OWN, null); expect(stage.win(kind, null)).toBe(false);
  });

  it.each(WIN_SHOTS.map((k) => [k]))('%s in doubles: the partner does not stand between the lens and the winner', async (kind) => {
    const { stage, rig } = await makeStage(); const w = new Vector3(); const p = new Vector3(); const mate = { side: 0 as const, slot: 1 };
    stage.setBattler(mate, desc('second')); stage.setBattler({ side: 1, slot: 1 }, desc('wild')); for (let i = 0; i < 60; i++) stage.update(16, 16);
    stage.battler(OWN)!.feet(w); stage.battler(mate)!.feet(p); expect(p.distanceTo(w)).toBeGreaterThan(1);
    let t = 0; expect(stage.win(kind, () => t)).toBe(true);
    for (t = kind === 'loser' ? WIN_SHOT.acrossMs + 40 : 40; t < WIN_SHOT.totalMs; t += 60) {
      stage.update(16, 16);
      const c = rig.cine.pos; const l = Math.hypot(w.x - c.x, w.z - c.z); const ux = (w.x - c.x) / l; const uz = (w.z - c.z) / l;
      const along = (p.x - c.x) * ux + (p.z - c.z) * uz; const off = Math.abs((p.x - c.x) * uz - (p.z - c.z) * ux);
      if (along > 0 && along < l) expect(off / along, `${kind} at ${t}`).toBeGreaterThan(0.4);
    }
  });

  it('reduced effects: no shot', async () => { const { stage, rig } = await makeStage({ ...ALL_EFFECTS, shake: false }); expect(stage.win('round')).toBe(false); expect(rig.cine.k).toBe(0); });
});

describe('a card in a staged shot', () => {
  it('shows the side the lens is on (a win in 2D was two seconds of its back), and its own again after', async () => {
    for (const kind of WIN_SHOTS) {
      const { stage } = await makeStage(); const own = stage.battler(OWN)!; const foe = stage.battler(FOE)!; let t = 0;
      expect([own.facing, foe.facing]).toEqual(['back', 'front']);
      expect(stage.win(kind, () => t)).toBe(true);
      for (; t < WIN_SHOT.totalMs - 32; t += 16) stage.update(16, 16);
      expect(own.facing, kind).toBe('front');
      for (; t < WIN_SHOT.totalMs + WIN_SHOT.homeMs + 64; t += 16) stage.update(16, 16);
      expect([own.facing, foe.facing], kind).toEqual(['back', 'front']);
    }
  });
});

describe('a wild battle opens', () => {
  it('nobody and no plate is seen before it enters; whatever cuts the opening short shows them', async () => {
    for (const how of ['enter', 'resync', 'hurt'] as const) {
      const { stage } = await makeStage(); const at = new Float32Array(2); const foe = stage.battler(FOE)!;
      expect(stage.projectBattler(FOE, at)).toBe(true);
      stage.awaitEntrance(FOE); stage.setPose(FOE, 'idle', 0); expect(foe.object.visible).toBe(false); expect(stage.projectBattler(FOE, at)).toBe(false);
      if (how === 'resync') stage.syncFrom([{ ref: FOE, hpFrac: 1 }]); else stage.setPose(FOE, how, 400);
      expect(foe.object.visible, how).toBe(true);
      if (how !== 'enter') expect(stage.projectBattler(FOE, at), how).toBe(true);      // an `enter` waits for its picture first, and its plate with it
    }
  });
});

describe('what a move is made of', () => {
  it('every type has a thing of its own: no two share a shape in the same colours, and stone is the only shape two types share', () => {
    const shapes = TYPE_NAMES.map((t) => TYPE_MATTER[t].shape); expect(new Set(TYPE_NAMES.map((t) => JSON.stringify([TYPE_MATTER[t].shape, TYPE_MATTER[t].color]))).size).toBe(19);
    expect(shapes.filter((x, i) => shapes.indexOf(x) !== i)).toEqual(['rock']); for (const x of shapes) expect(MATTER_SHAPES).toContain(x);
  });

  it('goes with every motion of every type, lands on the target, and is gone soon after', async () => {
    const { stage, vfx } = await makeStage(); const at = stage.battler(FOE)!.feet(new Vector3());
    const O = (vfx.matter as unknown as { aO: { array: Float32Array } }).aO.array; const V = (vfx.matter as unknown as { aV: { array: Float32Array } }).aV.array;
    for (const t of TYPE_NAMES) for (const m of MOVE_STYLES) {
      vfx.matter.clear(); stage.vfx(`style_${m}`, OWN, FOE, 400, t);
      const live = Array.from({ length: O.length / 4 }, (_, i) => i).filter((i) => O[i * 4 + 3]! > -1e5); expect(live.length, `${t} ${m}`).toBeGreaterThan(1);
      const near = live.filter((i) => Math.hypot(O[i * 4]! - at.x, O[i * 4 + 2]! - at.z) < 2.2); expect(near.length, `${t} ${m} at the target`).toBeGreaterThan(0);
      for (const i of live) { expect(O[i * 4 + 3]! + V[i * 4 + 3]! - vfx.now).toBeLessThan(2); expect(Number.isFinite(V[i * 4]! + V[i * 4 + 1]! + V[i * 4 + 2]!)).toBe(true); }
    }
    vfx.matter.clear(); stage.vfx('impact_normal', OWN, FOE, 300); expect(O.some((x, i) => i % 4 === 3 && x > -1e5)).toBe(false);   // a plain effect brings none
  });
});
