/** The side stories in the world (scene/TaleViews.ts): who stands there, the walk to the next place, sitting still, and when somebody may go. */
import { describe, expect, it } from 'vitest';
import { Group, MeshStandardNodeMaterial, PerspectiveCamera } from 'three/webgpu';
import { TALE_FLAGS as F, TALE_POSTS, ZONES } from '@ewa/content';
import { InteractionTargets } from '../src/scene/interaction';
import { TALE_VIEW, TaleViews } from '../src/scene/TaleViews';
import type { TaleFrame } from '../src/scene/TaleViews';
import type { FolkActors } from '../src/scene/TownsfolkViews';

function rig(zoneId: string, start: readonly string[]) {
  const flags = new Set(start); let reads = 0; const live = new Map<string, { x: number; z: number; clip: string | null }>();
  const sent: string[] = []; const notes: string[] = []; const boxes: { speaker: string; lines: readonly string[]; targetId: string }[] = []; const held: unknown[] = [];
  const actors = {
    spawn: (id: string) => { live.set(id, { x: 0, z: 0, clip: null }); }, despawn: (id: string) => { live.delete(id); },
    setTransform: (id: string, x: number, z: number) => { const a = live.get(id)!; a.x = x; a.z = z; }, setHidden: () => undefined,
    setSceneClip: (id: string, clip: string | null) => { const a = live.get(id); if (a !== undefined) a.clip = clip; }, setSceneLook: () => undefined, setSceneFace: () => undefined, clearScene: () => undefined,
    heightOf: () => 1.6, groundAt: () => 0, get liveCount() { return live.size; }, capacity: 48, material: new MeshStandardNodeMaterial(), preloadLooks: async () => undefined,
  } as unknown as FolkActors;
  const cam = new PerspectiveCamera(170, 1, 0.1, 500); cam.position.set(0, 40, 0); cam.lookAt(0, 0, 0.001); cam.updateMatrixWorld(true);
  const targets = new InteractionTargets(() => undefined); const parent = new Group();
  const v = new TaleViews({
    parent, actors, targets, interactKey: () => 'E', camera: () => cam, selfId: () => 'me', flags: () => { reads++; return flags; }, partner: () => 'Biscuit',
    standing: { parent, acquire: () => { throw new Error('no sprites here'); }, descriptor: () => null, leaseSprites: () => ({ release: () => undefined }) as never, height: () => 0, models: () => true },
    cry: () => undefined, notice: (t) => { notes.push(t); }, quiet: () => undefined, passable: () => true, partnerAt: (at) => { held.push(at); }, send: (id) => { sent.push(id); }, open: (d) => { boxes.push(d); },
  });
  const f: TaleFrame = { hour: 21, x: 0, z: 0, moving: false, battleX: Number.NaN, battleZ: Number.NaN, shown: true, talking: null };
  v.onZone(ZONES.find((z) => z.id === zoneId)!);
  const run = (s: number): void => { for (let t = 0; t < s; t += 1 / 30) v.frame(1000 / 30, f); };
  run(0.1);
  return { v, f, flags, live, sent, notes, boxes, held, run, reads: () => reads, ids: () => v.list().map((q) => q.id) };
}
const at = (id: string): { x: number; z: number } => TALE_POSTS.find((p) => p.id === id)!;

describe('side stories in the world', () => {
  it('who has been spoken to walks to the pithead, once nobody is talking any more, and is spoken to there', () => {
    const r = rig('marrowdig', ['badge:circuit', F.lunchSeen, F.lunchCook]);
    expect(r.v.activate('tale:lunch.wat_bench')).toBe(true);
    expect(r.sent).toEqual(['tale:lunch.wat_bench']);
    expect(r.boxes[0]!.lines.at(-1)).toContain('go with me?');
    r.f.talking = 'tale:lunch.wat_bench'; r.flags.add(F.lunchBench); r.v.refresh(); r.run(1);
    expect(r.ids()).toContain('tale:lunch.wat_bench');
    r.f.talking = null; r.run(1);
    expect(r.ids()).not.toContain('tale:lunch.wat_bench');
    const pit = at('tale:lunch.wat_pit'); const wat = r.live.get('tale:who:wat')!;
    expect(Math.hypot(wat.x - pit.x, wat.z - pit.z)).toBeGreaterThan(15);
    r.run(60);
    expect(Math.hypot(wat.x - pit.x, wat.z - pit.z)).toBeLessThan(0.1);
    expect(wat.clip).toBe('sit');
    expect([...r.live.keys()].filter((k) => k === 'tale:who:wat')).toHaveLength(1);
    r.v.clear(); expect(r.live.size).toBe(0);
  });
  it('sitting still: asked at the start and at the end, and only a move ends it', () => {
    const id = 'tale:tea.step'; const s = at(id);
    const r = rig('vesperveil', ['badge:fault', F.teaAsked]); r.f.x = s.x; r.f.z = s.z; r.run(0.1);
    r.v.activate(id); expect(r.sent).toEqual([id]); expect(r.boxes).toEqual([]);
    r.run(12); expect(r.v.sitting).toBe(true); expect(r.notes).toHaveLength(2);
    r.f.x += TALE_VIEW.stillM + 0.1; r.run(0.1); expect(r.v.sitting).toBe(false); expect(r.notes.at(-1)).toMatch(/^You moved/); expect(r.sent).toEqual([id]);
    r.v.activate(id); r.run(38); expect(r.sent).toEqual([id, id, id]);
    expect(r.boxes[0]!.lines[1]).toMatch(/^Biscuit is looking at the chair/);
  });
  it('the voice is there after dark, carries, and your own Ewamon goes before you', () => {
    const r = rig('tide_route', ['badge:ember', F.overWarned]); const s = at('tale:over.shore');
    expect(r.ids()).toEqual(['tale:over.shore']);
    r.f.x = s.x + 12; r.f.z = s.z + 8; r.run(0.1); r.v.setViewer(r.f.x, r.f.z); r.v.setViewer(r.f.x, r.f.z);
    expect(r.notes).toEqual(["'Over here. I'm over here. Please.'"]);
    r.f.x = s.x; r.f.z = s.z + 1; r.run(0.1); r.v.activate('tale:over.shore');
    expect(r.held.at(-1)).toMatchObject({ x: s.x });
    r.f.talking = null; r.f.moving = true; r.run(0.1); expect(r.held.at(-1)).toBeNull();
    r.f.hour = 12; r.run(0.1); expect(r.ids()).toEqual([]);
  });
  it('the flags are read when they changed, at dusk and at dawn, and not in every frame', () => {
    const r = rig('tide_route', ['badge:ember']); expect(r.reads()).toBe(1);
    r.run(5); expect(r.reads()).toBe(1); expect(r.ids()).not.toContain('tale:over.shore');
    // a change while somebody talks is kept until they are done
    r.f.talking = 'somebody'; r.flags.add(F.overWarned); r.v.refresh(); r.run(5); expect(r.reads()).toBe(1);
    r.f.talking = null; r.run(5); expect(r.reads()).toBe(2); expect(r.ids()).toContain('tale:over.shore');
    r.f.hour = 12; r.run(5); expect(r.reads()).toBe(3); expect(r.ids()).not.toContain('tale:over.shore');
    r.f.hour = 19; r.run(5); expect(r.reads()).toBe(4); expect(r.ids()).toContain('tale:over.shore');
    // another zone, or the same one again, is looked at afresh
    r.v.onZone(ZONES.find((z) => z.id === 'tide_route')!); expect(r.ids()).toEqual([]);
    r.run(5); expect(r.reads()).toBe(5); expect(r.ids()).toContain('tale:over.shore');
  });
});
