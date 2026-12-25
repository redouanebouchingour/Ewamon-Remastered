/** What is built and taken away while the game runs leaves nothing behind: three keeps a render object per mesh until the mesh or its material fires `dispose`. */
import { describe, expect, it, vi } from 'vitest';
import { Group, Mesh, MeshBasicMaterial, MeshStandardNodeMaterial, PlaneGeometry, Texture, Vector3 } from 'three/webgpu';
import type { Material, Object3D } from 'three/webgpu';
import { diesWith } from '../src/forget.js';
import { createMaterialLibraryWith } from '../src/materials/library.js';
import { HALL_KINDS } from '../src/stage/boss/hallSet.js';
import { HALL_SETS } from '../src/stage/boss/sets/index.js';
import { TALE_THINGS, TaleThing } from '../src/stage/taleThings.js';
import { HomewardFx } from '../src/worldfx/homeward.js';
import { NightLineFx } from '../src/worldfx/nightLine.js';
import { RingForgeFx } from '../src/worldfx/ringForge.js';
import { RING_KINDS, ThrownOrbs } from '../src/worldfx/thrownOrb.js';
import { Tracks } from '../src/worldfx/tracks.js';
import { WindBells } from '../src/worldfx/windBells.js';

/** three's `RenderObjects` as far as this goes: a strong set, left through the mesh's `dispose` or its material's. */
function drawer() {
  const kept = new Set<Mesh>();
  return {
    kept,
    draw(root: Object3D): void {
      root.traverse((o) => {
        const m = o as Mesh;
        if (m.isMesh !== true || kept.has(m)) return;
        kept.add(m);
        const on = [m as unknown as Material, ...[m.material].flat()];
        const go = (): void => { kept.delete(m); for (const x of on) x.removeEventListener('dispose', go); };
        for (const x of on) x.addEventListener('dispose', go);
      });
    },
  };
}
/** Builds and frees ten times. What is kept before the first is there for good, and it must not grow. */
function tenTimes(root: Object3D, build: () => void, free: () => void): void {
  const d = drawer(); d.draw(root); const still = d.kept.size;
  for (let i = 0; i < 10; i++) { build(); d.draw(root); expect(d.kept.size).toBeGreaterThan(still); free(); }
  expect(d.kept.size).toBe(still);
}

describe('ten times built and taken away', () => {
  it('the bells', () => {
    const w = new WindBells(new MeshStandardNodeMaterial());
    tenTimes(w.root, () => w.set([{ id: 'a', x: 0, z: 0, foot: 0, y: 8, size: 1 }], { x: 3, z: 3, y: 0, yaw: 0 }), () => w.set([], null));
  });
  it('the night line', () => {
    const o = new ThrownOrbs(); const f = new NightLineFx(o.material, new WindBells(o.material).air);
    tenTimes(f.root, () => f.set([{ id: 'a', x: 9, z: 0, y: 0, coil: true, lamp: true }, { id: 'b', x: 20, z: 0, y: 0, coil: false, lamp: true }], { x: 0, z: 0, y: 0 }), () => f.set([], null));
  });
  it('the cords on the way home', () => {
    const o = new ThrownOrbs(); const f = new HomewardFx(o.material, new WindBells(o.material).air);
    tenTimes(f.root, () => f.set([{ id: 'a', x: 0, y: 0, z: 0, yaw: 0, signs: ['bell'] }], { x: 9, y: 0, z: 0 }), () => f.set([], null));
  });
  it('the ring anvil and what hangs on its rail', () => {
    const f = new RingForgeFx(new ThrownOrbs().material); const d = drawer(); d.draw(f.root); const still = d.kept.size;
    for (let i = 0; i < 10; i++) {
      f.set({ y: 0, anvil: { x: 3, z: 50 }, hearth: { x: 0, z: 50 }, bellows: { x: 0, z: 48, yaw: 0 }, rail: { x0: 1, z0: 47, x1: 0, z1: 42 } });
      for (const codes of [['s303031'], ['s303031', 's303031']]) { f.rail(codes); d.draw(f.root); expect(d.kept.size).toBe(still + 2); }
      f.set(null);
    }
    expect(d.kept.size).toBe(still);
  });
  it('the tracks', () => {
    const t = new Tracks(new MeshStandardNodeMaterial());
    tenTimes(t.root, () => t.set([{ x: 0, z: 0, yaw: 0, species: 'nobody' }], () => 0), () => t.clear());
  });
  it('orbs in rings nobody throws any more', () => {
    const t = new ThrownOrbs(); const d = drawer(); const pose = { x: 0, y: 1, z: 0, yaw: 0, roll: 0, spin: 0, open: 0, scale: 1 };
    for (let i = 0; i < 60; i++) { t.begin(); t.pose(pose, 'spark_orb', `c0${(i >> 6) & 3}${(i >> 4) & 3}${(i >> 2) & 3}${i & 3}1`); t.commit(); d.draw(t.object); }
    let there = 0; t.object.traverse((o) => { if ((o as Mesh).isMesh) there++; });
    expect(d.kept.size).toBe(there); expect(there).toBeGreaterThanOrEqual(RING_KINDS);
  });
  it('the things of the side stories', () => {
    const mat = new MeshStandardNodeMaterial(); const root = new Group(); let all: TaleThing[] = [];
    tenTimes(root, () => { all = TALE_THINGS.map((k) => new TaleThing(k, mat)); root.add(...all.map((t) => t.object)); }, () => { for (const t of all) t.dispose(); });
  });
  it('the sets of the twelve halls', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const lib = createMaterialLibraryWith({ baseUrl: '/m/', source: { load: async () => new Texture() }, fetchJson: async () => { throw new Error('none'); } });
    await lib.ready;
    const root = new Group(); const d = drawer();
    for (const k of HALL_KINDS) for (let i = 0; i < 2; i++) {
      const set = HALL_SETS[k]({ materials: lib, host: { position: new Vector3() } } as never);
      root.add(set.root); d.draw(root); expect(d.kept.size, k).toBeGreaterThan(0);
      set.dispose(); expect(d.kept.size, k).toBe(0);
    }
  }, 60_000);
});

describe('a frozen stand-in', () => {
  it('goes with its caster, though the library\'s material stays, and nobody holds on to it', () => {
    const lib = new MeshBasicMaterial();
    for (const how of ['caster', 'material', 'owner'] as const) {
      const caster = new Mesh(new PlaneGeometry(), lib); const frozen = new MeshBasicMaterial(); const gone = vi.fn(); const disposed = vi.fn();
      frozen.addEventListener('dispose', disposed);
      const release = diesWith(frozen, [caster, lib, null], gone);
      if (how === 'caster') caster.dispatchEvent({ type: 'dispose' } as never); else if (how === 'material') lib.dispose(); else release();
      release();
      expect(gone, how).toHaveBeenCalledTimes(1); expect(disposed, how).toHaveBeenCalledTimes(1);
      expect((lib as unknown as { _listeners?: { dispose?: unknown[] } })._listeners?.dispose ?? [], how).toHaveLength(0);
    }
  });
});
