/** The wild Ewamon of a route as they are drawn: how many bodies, who gets them, when they rest; what the player keeps of them. */
import { readFileSync } from 'node:fs';
import { PerspectiveCamera } from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SIGHTS, UTOPIA_RUN, UTOPIA_SOAR, WILDLIFE, getHeightfield, isWalkable, isWater, zone as zoneDef } from '@ewa/content';
import type { ZoneId } from '@ewa/content';
import type { CreatureBillboard, SpriteDescriptor } from '@ewa/render';
import { WILD_VIEW, WildLifeViews } from '../src/scene/wild/WildLifeViews';
import type { WildFrame, WildLifeDeps } from '../src/scene/wild/WildLifeViews';

interface St { visible: boolean; awake: boolean; rate: number; casts: boolean; disposed: boolean; x: number; z: number; aloft: number }
function world(zone: ZoneId, quality = 'low') {
  const h = getHeightfield(zone); const made: St[] = []; let height = 0;
  const cam = new PerspectiveCamera(50, 16 / 9, 0.1, 400);
  const parent = { add: () => undefined } as unknown as WildLifeDeps['parent'];
  const deps: WildLifeDeps = {
    parent, decals: {} as WildLifeDeps['decals'], camera: () => cam as never, quality: () => quality, sound: () => undefined, onSight: () => undefined, onNoise: vi.fn(),
    passable: (x, z) => isWalkable(h, x, z) && !isWater(h, x, z), onWater: (x, z) => isWater(h, x, z),
    standing: {
      parent, height: () => { height++; return 0; }, models: () => true, leaseSprites: () => ({ release: () => undefined }), descriptor: (sp, key) => ({ key, speciesId: sp }) as unknown as SpriteDescriptor,
      acquire: () => {
        const s: St = { visible: true, awake: true, rate: 1, casts: true, disposed: false, x: 0, z: 0, aloft: 0 }; made.push(s); const no = (): void => undefined;
        return { object: { removeFromParent: no, get visible() { return s.visible; }, set visible(v: boolean) { s.visible = v; } }, setFacing: no, setHeading: no, setRest: no, setFlying: no, setSizeMul: no, setPose: no, setRimColor: no, setGlow: no, refreshTypeColor: no, setAloft: (m: number) => { s.aloft = m; }, setRigAwake: (on: boolean) => { s.awake = on; }, setRigRate: (n: number) => { s.rate = n; }, setCasts: (on: boolean) => { s.casts = on; }, setPosition: (x: number, _y: number, z: number) => { s.x = x; s.z = z; }, dispose: () => { s.disposed = true; } } as unknown as CreatureBillboard;
      },
    },
  };
  const f: WildFrame = { x: -80, z: 0, pace: 0, sneaking: false, fx: Number.NaN, fz: Number.NaN, lead: null, hour: 10, weather: 'none', shown: true, still: false, flags: new Set() };
  const views = new WildLifeViews(deps);
  /** behind the trainer's shoulder, looking along +x */
  const frame = (ms = 16): void => { cam.position.set(f.x - 7, 3.4, f.z); cam.lookAt(f.x + 10, 1, f.z); cam.updateMatrixWorld(true); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); views.frame(ms, f); };
  const live = (): St[] => made.filter((s) => !s.disposed);
  return { views, f, frame, live, deps, heights: () => height };
}

describe('the wild ones drawn', () => {
  // where the herds stand is drawn anew every calendar day (WildLifeViews): one fixed day, or a test fails on some dates
  beforeEach(() => { vi.spyOn(Date, 'now').mockReturnValue(Date.UTC(2026, 11, 25, 12)); });
  afterEach(() => { vi.restoreAllMocks(); });

  it('reads the map over some frames, then never has more bodies than the machine is given, whole groups, the nearest first', () => {
    for (const q of ['low', 'high']) {
      const w = world('mire_route', q); w.views.onZone(zoneDef('mire_route')); let n = 0; while (w.views.list().length === 0 && n < 200) { w.frame(); n++; }
      expect(n).toBeGreaterThan(5); let most = 0;
      for (w.f.x = -84; w.f.x < 80; w.f.x += 0.4) { w.f.pace = 4; w.frame(100); const b = w.views.bodies; most = Math.max(most, b); expect(b).toBeLessThanOrEqual(WILD_VIEW.max[q]!); expect(w.live().length).toBe(b); }
      expect(most).toBeGreaterThan(5);
    }
  });

  it('a body out of the picture is hidden and asleep, a far one steps its clips less often', () => {
    const w = world('mire_route', 'high'); w.views.onZone(zoneDef('mire_route')); let hidden = 0; let far = 0;
    for (let i = 0; i < 900; i++) { w.f.x = -84 + i * 0.18; w.f.pace = 4; w.frame(); for (const s of w.live()) { expect(s.awake).toBe(s.visible); if (!s.visible) hidden++; else if (Math.hypot(s.x - w.f.x + 7, s.z - w.f.z) > WILD_VIEW.rateM[1] + 1) { far++; expect(s.rate).toBeGreaterThanOrEqual(3); expect(s.casts).toBe(false); } } }
    expect(hidden).toBeGreaterThan(50); expect(far).toBeGreaterThan(50);
  });

  it('gives bodies up while frames are slow and takes them back after', () => {
    const w = world('ash_route', 'low'); w.views.onZone(zoneDef('ash_route')); for (let i = 0; i < 60; i++) w.frame(16); expect(w.views.cap).toBe(WILD_VIEW.max['low']);
    for (let i = 0; i < 80; i++) w.frame(95); expect(w.views.cap).toBeLessThanOrEqual(5); for (let i = 0; i < 600; i++) w.frame(16); expect(w.views.cap).toBe(WILD_VIEW.max['low']);
  });

  it('shows nobody in a battle, a hall or a scene, is nowhere without wildlife, and leaves nothing behind', () => {
    const w = world('mire_route'); w.views.onZone(zoneDef('mire_route')); for (let i = 0; i < 300; i++) { w.f.x = -84 + i * 0.1; w.frame(); }
    expect(w.live().some((s) => s.visible)).toBe(true); w.f.shown = false; w.frame(); expect(w.live().every((s) => !s.visible && !s.awake)).toBe(true);
    w.f.shown = true; w.frame(); w.views.onZone(zoneDef('mirevale')); expect(w.live()).toHaveLength(0); const before = w.heights(); for (let i = 0; i < 20; i++) w.frame(); expect(w.heights()).toBe(before); expect(w.views.list()).toEqual([]);
  });

  it('the lookout on the Ascent whistles once for the player and once for each who comes, and is no concert', () => {
    const w = world('ascent_route', 'high'); const whistles: string[] = []; (w.deps as { sound: WildLifeDeps['sound'] }).sound = (what, sp) => { if (what === 'whistle') whistles.push(sp); };
    w.views.onZone(zoneDef('ascent_route')); w.views.arrived('early', 0, 0); let n = 0; while (w.views.list().length === 0 && n < 200) { w.frame(); n++; }
    const herd = (): { x: number; z: number } => w.views.list().find((g) => g.species === 'marmug' && g.kind === 'herd')!;
    /** the trainer `d` metres from the herd, for `s` seconds */
    const stand = (d: number, s: number): void => { for (let t = 0; t < s; t += 0.05) { const h = herd(); w.f.x = h.x - d; w.f.z = h.z; w.f.pace = 0; w.frame(50); } };
    stand(50, 6); expect(whistles).toEqual([]);
    stand(24, 6); expect(whistles).toEqual(['marmettle']); stand(24, 20); expect(whistles).toHaveLength(1);
    // thirty at once: one whistle, and not so soon after the last
    for (let i = 0; i < 30; i++) w.views.arrived(`t${i}`, 0, 0); stand(24, 6); expect(whistles).toHaveLength(1);
    stand(24, 70); for (let i = 0; i < 30; i++) w.views.arrived(`t${i}`, 0, 0); stand(24, 6); expect(whistles).toHaveLength(2);
    // the same one again is no news
    stand(24, 80); w.views.arrived('t0', 0, 0); stand(24, 6); expect(whistles).toHaveLength(2); w.views.arrived('t9', 0, 0); stand(24, 6); expect(whistles).toHaveLength(3);
  });

  it('in Ewa Utopia the ones in the air are drawn from afar, within a smaller number of bodies', () => {
    const w = world('ewa_utopia', 'low'); w.views.onZone(zoneDef('ewa_utopia')); w.f.x = -60; w.f.z = 262; let up = 0;
    for (let i = 0; i < 300; i++) { w.frame(); expect(w.views.bodies).toBeLessThanOrEqual(WILD_VIEW.utopia.max['low']!); up = Math.max(up, ...w.live().filter((s) => s.visible).map((s) => s.aloft), 0); }
    expect(up).toBeGreaterThan(10);
    // nobody keeps a lookout here: a trainer who arrives is no news, and no error
    expect(() => { w.views.arrived('somebody', w.f.x, w.f.z); w.frame(); }).not.toThrow();
  });

  it('every one of them has a 3D body', () => {
    const index = JSON.parse(readFileSync(new URL('../public/creature-models/index.json', import.meta.url), 'utf8')) as { models: Record<string, unknown> };
    const ids = [...UTOPIA_SOAR.map((s) => s.species), ...UTOPIA_RUN.map((s) => s.species), ...Object.values(WILDLIFE).flatMap((l) => l!.flatMap((r) => [r.species, ...(r.lead === undefined ? [] : [r.lead])])), ...SIGHTS.flatMap((s) => Object.values(s.cast).flatMap((c) => [c!.species, ...(c!.lead === undefined ? [] : [c!.lead])]))];
    expect(ids.filter((id) => index.models[id] === undefined)).toEqual([]);
  });
});
