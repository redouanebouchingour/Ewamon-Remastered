/** Who sees the townsfolk when (scene/TownsfolkViews.ts): battles, halls, photos, other players' rigs, and a word with one. */
import { describe, expect, it } from 'vitest';
import type { Vector3 } from 'three/webgpu';
import { Group, MeshStandardNodeMaterial, PerspectiveCamera } from 'three/webgpu';
import { ZONES, getHeightfield, isWalkable } from '@ewa/content';
import { InteractionTargets, makeInteractable } from '../src/scene/interaction';
import { FOLK_VIEW, TownsfolkViews } from '../src/scene/TownsfolkViews';
import type { FolkActors, FolkFrame } from '../src/scene/TownsfolkViews';

const ZONE = ZONES.find((z) => z.id === 'mirevale')!;
function rig(quality = 'high', busy = 0) {
  const live = new Map<string, { x: number; z: number; hidden: boolean }>(); const h = getHeightfield('mirevale');
  const actors = {
    spawn: (id: string) => { live.set(id, { x: 0, z: 0, hidden: false }); }, despawn: (id: string) => { live.delete(id); }, has: (id: string) => live.has(id),
    setTransform: (id: string, x: number, z: number) => { const a = live.get(id)!; a.x = x; a.z = z; }, setHidden: (id: string, on: boolean) => { live.get(id)!.hidden = on; },
    setSceneClip: () => undefined, setSceneLook: () => undefined, setSceneFace: () => undefined, clearScene: () => undefined, wristOf: (_i: string, _l: boolean, out: Vector3) => { out.set(0, 1, 0); return true; },
    heightOf: () => 1.6, groundAt: () => 0, get liveCount() { return live.size + busy; }, capacity: 48, material: new MeshStandardNodeMaterial(), setHop: () => undefined, preloadLooks: async () => undefined,
  } as unknown as FolkActors;
  // from straight above, everything in the picture
  const cam = new PerspectiveCamera(170, 1, 0.1, 500); cam.position.set(0, 30, 0); cam.lookAt(0, 0, 0.001); cam.updateMatrixWorld(true);
  const targets = new InteractionTargets(() => undefined); const parent = new Group();
  const v = new TownsfolkViews({
    parent, actors, targets, interactKey: () => 'E', camera: () => cam, passable: (x, z) => isWalkable(h, x, z), quality: () => quality, sound: () => undefined,
    standing: { parent, acquire: () => { throw new Error('no sprites here'); }, descriptor: () => null, leaseSprites: () => ({ release: () => undefined }) as never, height: () => 0, models: () => true },
  });
  const f: FolkFrame = { hour: 12, x: 0, z: 9, battleX: Number.NaN, battleZ: Number.NaN, shown: true, still: false, talking: null };
  v.onZone(ZONE); v.frame(16, f);
  return { v, f, live, targets, run: (s: number) => { for (let t = 0; t < s; t += 1 / 30) v.frame(1000 / 30, f); } };
}

describe('townsfolk views', () => {
  it('as many as the preset has room for, and none without a rig to spare', () => {
    for (const q of ['low', 'medium', 'high']) { const r = rig(q); expect(r.live.size, q).toBeLessThanOrEqual(FOLK_VIEW.max[q]!); expect(r.live.size, q).toBeGreaterThanOrEqual(5); }
    expect(rig('high', 46).live.size).toBe(0);
    const r = rig(); r.v.setRoom(2); expect(r.v.reserve).toBe(2); r.run(200); expect(r.live.size).toBeLessThanOrEqual(2);
  });
  it('the ring of a battle is theirs who fight; in a hall and in a scene nobody is there; afterwards they are', () => {
    const r = rig(); r.f.battleX = 0; r.f.battleZ = 0; r.run(5);
    for (const [id, a] of r.live) expect(a.hidden, id).toBe(Math.hypot(a.x, a.z) < FOLK_VIEW.battleM || Math.hypot(a.x, 29, a.z) > FOLK_VIEW.farM);
    r.f.battleX = r.f.battleZ = Number.NaN; r.f.shown = false; r.run(1); expect([...r.live.values()].every((a) => a.hidden)).toBe(true);
    r.f.shown = true; r.run(0.2); expect([...r.live.values()].some((a) => !a.hidden)).toBe(true);
  });
  it('stand for a photo', () => {
    const r = rig(); r.run(3); r.f.still = true; r.run(0.1); const at = r.v.list().map((q) => [q.x, q.z]); r.run(4);
    expect(r.v.list().map((q) => [q.x, q.z])).toEqual(at);
  });
  it('one line at a time, their next one the next time; the story keeps the prompt', () => {
    const r = rig(); const who = r.v.list().find((q) => q.shown && q.state !== 'in')!;
    r.f.x = who.x + 1; r.f.z = who.z; r.run(0.1); r.targets.step(r.f.x, r.f.z, false);
    expect(r.targets.current?.prompt.verb).toBe('Talk to');
    const id = r.targets.current!.id; const a = r.v.talk(id)!; const b = r.v.talk(id)!;
    expect(a.speaker).toMatch(/^[A-Z]/); expect(a.line).not.toBe(b.line); expect(r.v.talk('mirevale.wynn')).toBeNull();
    r.targets.setStatics([makeInteractable('mirevale.wynn', 'npc', r.f.x + 1.5, r.f.z, 'Talk to', 'Prof. Wynn', 'E')]); r.run(0.1); r.targets.step(r.f.x, r.f.z, false);
    expect(r.targets.current?.id).toBe('mirevale.wynn');
    r.v.clear(); expect(r.live.size).toBe(0);
  });
});
