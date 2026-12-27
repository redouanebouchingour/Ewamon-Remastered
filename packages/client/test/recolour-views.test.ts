/** Bringing the colour back as it is drawn (SPEC §20.4.21): the circles stand as the flags say, one grows as its name is called, and the last sends a wave before the place is whole. */
import { describe, expect, it } from 'vitest';
import { RECOLOUR, RECOLOUR_LIST_FLAG, colourFlag, colourFriendFlag, colourSpotFlag, friendId, recolourPlace, spotId, zone } from '@ewa/content';
import type { HarvestCircle } from '@ewa/render';
import { InteractionTargets } from '../src/scene/interaction';
import { RECOLOUR_VIEW, RecolourViews } from '../src/scene/RecolourViews';
import type { RecolourDeps } from '../src/scene/RecolourViews';

const ASH = recolourPlace('ash_route')!;
function world(start: readonly string[] = ['new_column', RECOLOUR_LIST_FLAG]) {
  const flags = new Set(start); let circles: readonly HarvestCircle[] = []; const waves: number[] = []; const said: string[] = []; const sent: string[] = []; const scenes: string[] = []; const lights: number[] = [];
  let landed = 0; let scene = false; let read: (() => void) | null = null; const told: string[] = [];
  const targets = new InteractionTargets(() => {});
  const v = new RecolourViews({
    standing: { parent: { add: () => {} } as never, acquire: () => { throw new Error('no bodies here'); }, descriptor: () => null, leaseSprites: (() => ({ release: () => {} })) as never, height: () => 0, models: () => true },
    targets, interactKey: () => 'E', flags: () => flags, send: (id) => { sent.push(id); }, open: (d) => { said.push(d.lines[0]!); read = d.onFinish ?? null; }, inParty: () => true, notice: (t) => { told.push(t); }, cry: () => {}, sound: () => {}, spark: () => {}, cheer: () => {},
    lights: (s) => { lights.push(s.filter((x) => x !== null).length); }, opened: () => {}, circles: (l) => { circles = l; }, wave: (_x, _z, m) => { waves.push(m); }, landed: () => { landed++; }, scene: (z) => { scenes.push(z); }, inScene: () => scene,
  } satisfies RecolourDeps);
  const run = (ms: number): void => { for (let t = 0; t < ms; t += 50) v.frame(50, true); };
  return { v, flags, run, waves, said, sent, scenes, told, lights, targets, get circles() { return circles; }, get landed() { return landed; }, finish: () => { read?.(); }, scene: (on: boolean) => { scene = on; }, set: (...f: string[]) => { for (const x of f) flags.add(x); v.sync(flags); } };
}

describe('a grey place', () => {
  it('has a light over every spot that waits, and the circles of the names called before', () => {
    const w = world(['new_column', RECOLOUR_LIST_FLAG, colourSpotFlag('ash_route', 1)]); w.v.onZone(zone('ash_route')); w.run(100);
    expect(w.circles).toEqual([{ x: ASH.spots[1].x, z: ASH.spots[1].z, r: RECOLOUR.circleM }]);
    expect(w.lights.at(-1)).toBe(3); expect(w.v.list().map((b) => b.back)).toEqual([false, true, false, false]);
    w.v.onZone(null); expect(w.circles).toEqual([]);
  });

  it('is as it was for who has not finished the story, and elsewhere', () => {
    const w = world([]); w.v.onZone(zone('ash_route')); w.run(100); expect(w.v.list()).toEqual([]); expect(w.v.activate(spotId('ash_route', 0))).toBe(false);
    const o = world(); o.v.onZone(zone('mirevale')); o.run(100); expect(o.v.list()).toEqual([]); expect(o.circles).toEqual([]);
  });

  it('takes a name to the server, and says in words why it can not be called', () => {
    const w = world(); w.v.onZone(zone('ash_route'));
    expect(w.v.activate(spotId('ash_route', 3))).toBe(true); expect(w.sent).toEqual(['colour:ash_route:3']); expect(w.said).toEqual([]);
    expect(w.v.refused('tooFar')).toBe(false); expect(w.v.refused('colourMissing')).toBe(true);
    expect(w.said.at(-1)).toContain('This was a Moflame. You need one in your Dex');
  });
});

describe('a name called', () => {
  it('opens a circle that grows and then stays', () => {
    const w = world(); w.v.onZone(zone('ash_route')); w.run(100); expect(w.circles).toEqual([]);
    w.set(colourSpotFlag('ash_route', 0)); w.run(1500); const half = w.circles[0]!.r; expect(half).toBeGreaterThan(3); expect(half).toBeLessThan(RECOLOUR.circleM);
    w.run(3000); expect(w.circles).toMatchObject([{ x: ASH.spots[0].x, z: ASH.spots[0].z }]); expect(w.circles[0]!.r).toBeCloseTo(RECOLOUR.circleM, 1);
    expect(w.told).toEqual(['Flampling is back!']); expect(w.v.holding).toBe(false); expect(w.lights.at(-1)).toBe(3); expect(w.landed).toBe(0);
  });

  it('is the last: the place keeps its grey until the wave has crossed it, then it is whole, has its scene and somebody who waits', () => {
    const w = world(['new_column', RECOLOUR_LIST_FLAG, ...[0, 1, 2].map((n) => colourSpotFlag('ash_route', n))]); w.v.onZone(zone('ash_route')); w.run(100); expect(w.circles).toHaveLength(3);
    w.set(colourSpotFlag('ash_route', 3), colourFlag('ash_route')); expect(w.v.holding).toBe(true); w.run(1000); expect(w.waves).toEqual([]); expect(w.circles).toHaveLength(3);
    w.run(4000); expect(w.waves.length).toBeGreaterThan(10); expect(w.waves.at(-1)!).toBeGreaterThan(w.waves[0]!); expect(w.landed).toBe(0);
    w.run(RECOLOUR_VIEW.waveAfterMs + (RECOLOUR_VIEW.waveM / RECOLOUR_VIEW.waveMps) * 1000); expect(w.landed).toBe(1); expect(w.scenes).toEqual(['ash_route']); expect(w.v.holding).toBe(false); expect(w.circles).toEqual([]);
    expect(w.v.activate(friendId('ash_route'))).toBe(true); expect(w.said.at(-1)).toBe(ASH.friend.line); expect(w.sent).toEqual([]); w.finish(); expect(w.sent).toEqual([friendId('ash_route')]);
    w.set(colourFriendFlag('ash_route')); expect(w.told.at(-1)).toBe('Moblaze joined your team!'); w.run(1000); expect(w.v.activate(friendId('ash_route'))).toBe(false);
  });

  it('has no circles while a scene is on, and gives them back after it', () => {
    const w = world(['new_column', RECOLOUR_LIST_FLAG, colourSpotFlag('tide_route', 0)]); w.v.onZone(zone('tide_route')); w.run(100); expect(w.circles).toHaveLength(1);
    w.scene(true); w.run(100); expect(w.circles).toEqual([]); w.scene(false); w.run(100); expect(w.circles).toHaveLength(1);
  });
});
