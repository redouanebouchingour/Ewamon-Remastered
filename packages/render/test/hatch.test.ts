/**
 * §10.7.19 an egg hatches (`stage/hatch.ts`), node, no GPU:
 * - the shell: it is whole before it is struck (every piece closed, no gap between them), each strike has its chips;
 * - the colour climbs and never gives away or oversells what is inside;
 * - the order of the beats, alone and under a hammering player; WCAG 2.3.1: never more than three flashes in a second;
 * - it waits for the programs and for the body; skip, leave, cancel (a battle's `dress`);
 * - reduced effects: no flight, no flash, no shake, a lens that stands still;
 * - camera, both lights, post, the site and the creature are given back exactly on every way out.
 */
import { describe, expect, it, vi } from 'vitest';
import { Group, PerspectiveCamera, PointLight, SpotLight, Texture, Vector3 } from 'three/webgpu';
import type { Object3D } from 'three/webgpu';
import { uniform } from 'three/tsl';
import { ALL_EFFECTS } from '../src/index.js';
import { createMaterialLibraryWith } from '../src/materials/library.js';
import { DioramaRig } from '../src/camera/rig.js';
import { BillboardPool } from '../src/sprites/billboard.js';
import type { AtlasDecoder, AtlasSet } from '../src/sprites/atlas.js';
import { VfxSystem } from '../src/stage/vfx.js';
import { CharacterPool } from '../src/stage/actors.js';
import { Stage } from '../src/stage/battleStage.js';
import { EGG, STRIKES, eggGeometry, eggPoint } from '../src/stage/hatchEgg.js';
import { HATCH, phaseAfter, tierAfter } from '../src/stage/hatch.js';
import type { HatchBeat, HatchHandle, HatchRequest, SpriteDescriptor } from '../src/contracts.js';

describe('the shell', () => {
  const g = eggGeometry();
  const P = g.getAttribute('position'); const N = g.getAttribute('normal'); const C = g.getAttribute('centre'); const I = g.getAttribute('info');
  const v = new Vector3(); const w = new Vector3(); const u = new Vector3();

  it('stands on the ground, one tall, and is whole: the pieces cover the egg without a gap or an overlap', () => {
    let lo = 9; let hi = -9; let area = 0; let vol = 0;
    for (let i = 0; i < P.count; i += 3) {
      if (I.getY(i) !== 0) continue;                                 // the outside only
      v.fromBufferAttribute(P, i); w.fromBufferAttribute(P, i + 1); u.fromBufferAttribute(P, i + 2);
      for (const p of [v, w, u]) { lo = Math.min(lo, p.y); hi = Math.max(hi, p.y); }
      vol += v.dot(w.clone().cross(u)) / 6;                          // closed and turned outward: the volume of the egg
      area += w.clone().sub(v).cross(u.clone().sub(v)).length() / 2;
    }
    expect(lo).toBeCloseTo(0, 2); expect(hi).toBeCloseTo(1, 2);
    let wantVol = 0; let wantArea = 0;
    for (let k = 0; k < 2000; k++) {
      const a = -Math.PI / 2 + (Math.PI * (k + 0.5)) / 2000; const da = Math.PI / 2000;
      const r = EGG.radius * Math.cos(a) * (1 - EGG.taper * Math.sin(a)); const dy = 0.5 * Math.cos(a) * da;
      const dr = (-EGG.radius * Math.sin(a) * (1 - EGG.taper * Math.sin(a)) - EGG.radius * EGG.taper * Math.cos(a) ** 2) * da;
      wantVol += Math.PI * r * r * dy; wantArea += 2 * Math.PI * r * Math.hypot(dy, dr);
    }
    expect(Math.abs(vol / wantVol - 1)).toBeLessThan(0.02);
    expect(Math.abs(area / wantArea - 1)).toBeLessThan(0.02);
  });

  it('every number is one, normals are units, and each strike has its own chips near where it lands', () => {
    for (const a of [P, N, C, I]) for (const x of a.array) if (!Number.isFinite(x)) throw new Error('not a number');
    for (let i = 0; i < N.count; i += 97) expect(v.fromBufferAttribute(N, i).length()).toBeCloseTo(1, 4);
    const chips = new Map<number, Set<string>>();
    for (let i = 0; i < I.count; i++) { const k = I.getZ(i); if (k > 0) (chips.get(k) ?? chips.set(k, new Set()).get(k)!).add(v.fromBufferAttribute(C, i).toArray().map((x) => x.toFixed(4)).join()); }
    expect([1, 2, 3].map((k) => chips.get(k)?.size)).toEqual([...EGG.chips]);
    for (const [k, set] of chips) for (const c of set) {
      const d = new Vector3(...(c.split(',').map(Number) as [number, number, number])).sub(new Vector3(0, 0.5, 0)).normalize();
      expect(d.angleTo(new Vector3(...STRIKES[k - 1]!).normalize())).toBeLessThan(1.3);
    }
    expect(P.count).toBeLessThan(60_000);
    expect(eggPoint(new Vector3(0, 1, 0), v).toArray()).toEqual([0, 1, 0]);
  });
});

describe('the colour', () => {
  it('starts blue for everybody, climbs one step at a time from the second strike on, and ends at what is inside', () => {
    expect([0, 1, 2, 3].map((n) => tierAfter(n, 'common'))).toEqual(['common', 'common', 'common', 'common']);
    expect([0, 1, 2, 3].map((n) => tierAfter(n, 'uncommon'))).toEqual(['common', 'common', 'uncommon', 'uncommon']);
    expect([0, 1, 2, 3].map((n) => tierAfter(n, 'rare'))).toEqual(['common', 'common', 'uncommon', 'rare']);
  });
  it('reduced effects leave the flight out', () => {
    expect(phaseAfter('place', 0, false)).toBe('launch');
    expect(phaseAfter('place', 0, true)).toBe('fall');
    expect(phaseAfter('crack', 2, false)).toBe('rock');
    expect(phaseAfter('crack', 3, false)).toBe('swell');
  });
});

// ---- on a stage ----------------------------------------------------------------------------------------------------

function fakeSet(id: string): AtlasSet {
  const m = (k: string) => ({ url: `/c/${id}.${k}.webp`, mips: ['1', '2', '3'].map((i) => `/c/${id}.${k}.m${i}.webp`) });
  return { id, albedo: m('albedo'), normal: m('normal'), emissive: m('emissive'), size: 2048, normalScale: 0.5 };
}
function desc(atlas = 'a-000', heightM = 0.4): SpriteDescriptor {
  const f = (x: number) => ({ atlas, rect: [x, 0.5, x + 0.5, 1] as const, px: [x * 2048, 0, 1024, 1024] as const, footV: 0.08, aspect: 1 });
  return { id: 'hatch:x', front: f(0.5), back: f(0), heightM, types: ['Grass'], isAlpha: false };
}

async function makeFixture(o: { compile?: () => Promise<void>; bind?: boolean } = {}) {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const lib = createMaterialLibraryWith({ baseUrl: '/m/', source: { load: async () => new Texture() }, fetchJson: async () => { throw new Error('none'); } });
  await lib.ready;
  const scene = new Group();
  const cam = new PerspectiveCamera(28, 16 / 9, 0.5, 220);
  const decoder: AtlasDecoder = { decode: async (_url, crop) => ({ width: crop ? crop[2] : 2048, height: crop ? crop[3] : 2048, close: () => {} }) };
  const sprites = new BillboardPool({ decoder, camera: cam });
  if (o.bind !== false) await sprites.bindAtlas(fakeSet('a-000'));
  const vfx = new VfxSystem();
  const actors = new CharacterPool({ harvestLevel: lib.uniforms.harvestLevel, camera: cam, viewport: () => ({ w: 1280, h: 720 }) });
  scene.add(actors.root);
  const rig = new DioramaRig(cam, { effects: () => ALL_EFFECTS, feet: (id, out) => actors.feetOf(id, out) });
  const post = { exposure: uniform(1), vignette: uniform(0.22) };
  const modes: boolean[] = [];
  const stage = new Stage({
    parent: scene, sprites, vfx, rig, actors, materials: lib, effects: () => ALL_EFFECTS, harvestLevel: () => 0, camera: cam, viewport: () => ({ w: 1280, h: 720 }), post,
    sceneMode: (on) => modes.push(on), ...(o.compile !== undefined ? { compile: o.compile } : {}),
  });
  const cover = new Set<number>();
  stage.setGroundCover({ set: (slot) => { cover.add(slot); }, clear: (slot) => { cover.delete(slot); } }, null);
  actors.spawn('me', { look: 'ranger_m', name: 'Rowan', guildTag: '', isLocal: true });
  actors.setTransform('me', 4, -3, 0, false, false);
  rig.follow('me');
  const frame = (ms = 1000 / 60): void => { rig.update(ms); sprites.update(ms); vfx.update(ms, cam); actors.update(ms); stage.update(ms, ms); };
  for (let i = 0; i < 30; i++) frame();
  const lights = (): string[] => { const out: string[] = []; scene.traverse((x: Object3D) => { if (x instanceof SpotLight || x instanceof PointLight) out.push(x.uuid); }); return out; };
  const snap = (): unknown => ({
    lights: lights(), beacons: stage.beaconLights.map((L) => [L.position.toArray(), L.target.position.toArray(), L.color.toArray(), L.intensity, L.angle, L.penumbra, L.distance, L.decay]),
    exposure: post.exposure.value, vignette: post.vignette.value, live: sprites.stats().live, cine: [rig.cine.k, rig.cine.roll, rig.cine.free], cover: [...cover],
  });
  const beats: HatchBeat[] = [];
  const hatch = async (r: Partial<HatchRequest> = {}): Promise<HatchHandle> => {
    await stage.prepareHatch();
    return stage.hatch({ creature: desc(), tier: 'rare', shiny: false, bandborn: false, at: { x: 4, z: -3 }, reduced: false, onBeat: (b) => beats.push({ ...b }), ...r });
  };
  /** frames until `phase` (or a minute of them) */
  const until = (h: HatchHandle, phase: string, each?: () => void): number => { let n = 0; while (h.phase !== phase && n < 3600) { frame(); each?.(); n++; } return (n * 1000) / 60; };
  return { stage, rig, cam, sprites, vfx, post, modes, frame, beats, hatch, until, snap, cover, scene };
}

const AUTO = ['place', 'launch', 'fall', 'rock', 'crack', 'rock', 'crack', 'rock', 'crack', 'swell', 'burst', 'reveal', 'hold'];

describe('§10.7.19 the hatch on the stage', () => {
  it('plays by itself in order, climbs to its colour, waits at the end, and gives everything back', async () => {
    const f = await makeFixture();
    const before = f.snap(); const camBefore = f.cam.position.clone();
    const shake = vi.spyOn(f.rig, 'shake');
    const h = await f.hatch();
    const ms = f.until(h, 'hold');
    expect(f.beats.map((b) => b.phase)).toEqual(AUTO);
    expect(f.beats.filter((b) => b.phase === 'crack').map((b) => [b.n, b.tier])).toEqual([[1, 'common'], [2, 'uncommon'], [3, 'rare']]);
    expect(ms).toBeGreaterThan(9000); expect(ms).toBeLessThan(16000);
    // up there: away from the zone, what hatched in the middle of the picture at the stage's size, lit, in its own colours
    const run = f.stage.hatching.current!;
    expect(run.o.y).toBeGreaterThan(300);
    expect(f.cam.position.distanceTo(run.o)).toBeLessThan(8);
    expect(run.creature.object.visible).toBe(true);
    expect(run.creature.userDataRecord.glow).toBe(0);
    expect(run.creature.userDataRecord.size.y).toBeGreaterThan(1);   // 0.4 m of its own
    expect(f.stage.beaconLights[0]!.intensity).toBeGreaterThan(0);
    expect(f.modes).toEqual([true]);
    expect(shake).toHaveBeenCalled();
    for (let i = 0; i < 300; i++) f.frame();
    expect(h.phase).toBe('hold');                                    // as long as the player likes
    h.leave();
    f.until(h, 'done');
    expect(await h.done).toBe('done');
    expect(f.beats.slice(AUTO.length).map((b) => b.phase)).toEqual(['exit', 'done']);
    expect(f.stage.hatching.current).toBeNull();
    for (let i = 0; i < 30; i++) f.frame();
    expect(f.snap()).toEqual(before);
    expect(f.modes).toEqual([true, false]);
    expect(f.cam.position.distanceTo(camBefore)).toBeLessThan(1e-6);
  });

  it('a hammering player is through the shell in under four seconds, and it never flashes more than three times in a second', async () => {
    for (const hammer of [true, false]) {
      const f = await makeFixture();
      const h = await f.hatch({ shiny: true });
      const light: number[] = [];
      const ms = f.until(h, 'hold', () => { if (hammer) h.tap(); light.push(f.post.exposure.value); });
      if (hammer) expect(ms).toBeLessThan(4000 + HATCH.ms.swell + HATCH.ms.burst + HATCH.ms.reveal);
      expect(f.beats.filter((b) => b.phase === 'crack')).toHaveLength(3);
      // flashes: the exposure up by a tenth and down again; the strikes and the burst counted whatever the exposure does
      const at: number[] = []; let lo = light[0]!; let up = false; let hi = 0;
      light.forEach((x, i) => {
        if (!up) { lo = Math.min(lo, x); if (x > lo * 1.1 + 0.02) { up = true; hi = x; at.push((i * 1000) / 60); } } else { hi = Math.max(hi, x); if (x < hi / 1.1) { up = false; lo = x; } }
      });
      for (const t of at) expect(at.filter((q) => q >= t && q < t + 1000).length).toBeLessThanOrEqual(3);
      expect(HATCH.ms.crack + HATCH.minRockMs).toBeGreaterThanOrEqual(1000 / 3);
    }
  });

  it('holds the egg back until its programs are there, and its breath until what is inside is', async () => {
    let go = (): void => {};
    const f = await makeFixture({ compile: () => new Promise((r) => { go = r; }), bind: false });
    void f.stage.prepareHatch();
    const h = f.stage.hatch({ creature: desc(), tier: 'common', shiny: false, bandborn: false, at: { x: 4, z: -3 }, reduced: false });
    for (let i = 0; i < 120; i++) f.frame();
    expect(h.phase).toBe('place');
    h.tap(); h.skip();                                               // nothing to strike yet
    expect(h.phase).toBe('place');
    go(); await f.stage.prepareHatch();
    h.skip();
    for (let i = 0; i < 60; i++) f.frame();
    expect(h.phase).toBe('swell');                                   // the body is still on its way
    await f.sprites.bindAtlas(fakeSet('a-000'));
    f.until(h, 'burst');
    expect(h.phase).toBe('burst');
    h.cancel();
  });

  it('gives up when the programs never come, so the client can fall back on its drawn egg', async () => {
    const f = await makeFixture({ compile: () => new Promise(() => {}) });
    const before = f.snap();
    const h = f.stage.hatch({ creature: desc(), tier: 'common', shiny: false, bandborn: false, reduced: false });
    for (let i = 0; i < (HATCH.waitMs / 1000) * 60 + 20; i++) f.frame();
    expect(await h.done).toBe('cancelled');
    f.frame();
    expect(f.snap()).toEqual(before);
  });

  it('skip goes to the burst from anywhere, then to the colours; leave only works once it is seen', async () => {
    const f = await makeFixture();
    const h = await f.hatch({ tier: 'uncommon' });
    for (let i = 0; i < 20; i++) f.frame();
    h.leave(); expect(h.phase).toBe('place');
    h.skip(); expect(h.phase).toBe('burst');
    expect(f.beats.at(-1)).toEqual({ phase: 'burst', n: 3, tier: 'uncommon' });
    h.skip(); expect(h.phase).toBe('reveal');
    h.skip(); h.tap(); expect(h.phase).toBe('reveal');
    h.leave(); h.leave(); expect(h.phase).toBe('exit');
    f.until(h, 'done');
    expect(await h.done).toBe('done');
    h.cancel(); h.tap(); h.skip(); h.leave();                        // over is over
    expect(h.phase).toBe('done');
  });

  it('a battle, an evolution or a new egg cuts it off at any moment and finds the stage as it was', async () => {
    for (const at of ['place', 'launch', 'fall', 'crack', 'swell', 'burst', 'hold', 'exit']) {
      const f = await makeFixture();
      const before = f.snap();
      const h = await f.hatch();
      if (at === 'exit') { f.until(h, 'hold'); h.leave(); for (let i = 0; i < 25; i++) f.frame(); } else { f.until(h, at); for (let i = 0; i < 8; i++) f.frame(); }
      f.stage.inspect(null);
      expect(await h.done).toBe('cancelled');
      expect(f.stage.hatching.current).toBeNull();
      for (let i = 0; i < 60; i++) f.frame();
      expect(f.snap(), at).toEqual(before);
    }
    const f = await makeFixture();
    const a = await f.hatch(); f.until(a, 'fall');
    const b = await f.hatch();
    expect(await a.done).toBe('cancelled');
    f.until(b, 'hold'); expect(b.phase).toBe('hold');
    f.stage.dress({ x: 0, z: 0 }, 'grove', ['me']);
    expect(await b.done).toBe('cancelled');
  });

  it('reduced effects: no flight, no flash, no shake, and the lens stands still within a shot', async () => {
    const f = await makeFixture();
    const shake = vi.spyOn(f.rig, 'shake');
    const h = await f.hatch({ reduced: true, shiny: true, bandborn: true });
    let peak = 0; const last = new Vector3(); let shot = ''; let moved = 0;
    f.until(h, 'hold', () => {
      peak = Math.max(peak, f.post.exposure.value);
      const s = f.stage.hatching.current!.state; const key = `${s.phase === 'crack' ? 'rock' : s.phase}${s.phase === 'crack' ? s.cracks - 1 : s.cracks}`;
      if (s.aloft && key === shot) moved = Math.max(moved, last.distanceTo(f.rig.cine.pos));
      shot = key; last.copy(f.rig.cine.pos);
    });
    expect(f.beats.map((b) => b.phase)).not.toContain('launch');
    expect(peak).toBeLessThanOrEqual(1 + 1e-6);
    expect(shake).not.toHaveBeenCalled();
    expect(moved).toBeLessThan(1e-6);
  });
});
