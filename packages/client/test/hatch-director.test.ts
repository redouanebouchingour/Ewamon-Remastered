/**
 * The world side of the 3D hatch (scene/HatchDirector.ts): what it borrows (input, HUD, the zone's grey, the texture) comes back on
 * every way out, render's beats are answered off the tick, and it stays away when it cannot play. And when the stage is built ahead.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { HarvestLevel, HatchBeat, HatchHandle, HatchPhase, HatchRequest, SpriteDescriptor } from '@ewa/render';
import type { DaycareView } from '@ewa/protocol';
import { hatchTier } from '../src/app/hatch';
import { HatchDirector, eggOnItsWay, onceDue } from '../src/scene/HatchDirector';
import type { HatchDirectorDeps } from '../src/scene/HatchDirector';
import type { HatchReveal } from '../src/state/daycare';
import { creature } from './fixtures';

const EGG: HatchReveal = { eggId: 'e1', creature: creature('dustcub', { id: 'c1', isShiny: true, bandborn: true }), placement: 'party', parents: null, zoneId: 'mirevale' };

function setUp(over: Partial<HatchDirectorDeps> = {}, level: HarvestLevel = 2) {
  const log: string[] = [];
  const later: (() => void)[] = [];
  const requests: HatchRequest[] = [];
  const grey = { now: level };
  let end: (how: 'done' | 'cancelled') => void = () => undefined;
  const handle = { phase: 'place' as HatchPhase, tap: vi.fn(), skip: vi.fn(), leave: vi.fn(), cancel: vi.fn(() => end('cancelled')) };
  const deps: HatchDirectorDeps = {
    stage: {
      hatch: (r) => { requests.push(r); const done = new Promise<'done' | 'cancelled'>((res) => { end = res; }); return { ...handle, done } satisfies HatchHandle; },
      prepareHatch: vi.fn(async () => undefined),
    },
    descriptor: vi.fn(() => ({ id: 'x' }) as unknown as SpriteDescriptor),
    leaseSprites: (sp, side) => { log.push(`lease ${sp} ${side}`); return { release: () => log.push('release') }; },
    canPlay: () => true,
    position: () => ({ x: 1, z: 2 }),
    reduced: () => false,
    grey: { get: () => grey.now, set: (l) => { grey.now = l; log.push(`grey ${l}`); } },
    setInputEnabled: (on) => log.push(`input ${on}`),
    inputAfter: () => true,
    setHudVisible: (on) => log.push(`hud ${on}`),
    hudVisible: () => true,
    phase: (b) => log.push(`phase ${b.phase}`),
    defer: (f) => later.push(f),
    ...over,
  };
  const dir = new HatchDirector(deps);
  const flush = (): void => later.splice(0).forEach((f) => f());
  const beat = (phase: HatchPhase, n = 0): void => requests[0]!.onBeat!({ phase, n, tier: 'common' });
  return { dir, deps, log, requests, grey, handle, flush, beat, end: (how: 'done' | 'cancelled') => end(how) };
}

afterEach(() => vi.useRealTimers());

describe('HatchDirector', () => {
  it('borrows and gives back; the grey is lifted only while the world is out of the picture', async () => {
    const t = setUp();
    const beats: HatchBeat[] = [];
    const run = t.dir.play(EGG, (b) => beats.push(b))!;
    expect(t.dir.active).toBe(true);
    expect(t.log).toEqual(['lease dustcub front', 'input false', 'hud false']);
    expect(t.deps.descriptor).toHaveBeenCalledWith('dustcub', 'hatch:c1', false, true);
    expect(t.requests[0]).toMatchObject({ tier: hatchTier('dustcub'), shiny: true, bandborn: true, reduced: false, at: { x: 1, z: 2 } });
    t.beat('place');
    expect(beats).toEqual([]);                       // never on the tick
    t.flush();
    expect(beats).toEqual([{ phase: 'place', n: 0, tier: 'common' }]);
    t.beat('launch'); t.flush();
    expect(t.grey.now).toBe(2);
    t.beat('fall'); t.beat('rock'); t.flush();
    expect(t.grey.now).toBe(0);
    run.tap(); run.skip(); run.leave();
    for (const f of [t.handle.tap, t.handle.skip, t.handle.leave]) expect(f).toHaveBeenCalledTimes(1);
    t.beat('exit', 3); t.flush();
    expect(t.grey.now).toBe(2);
    t.log.length = 0;
    t.end('done');
    expect(await run.done).toBe('done');
    expect(t.log).toEqual(['release', 'phase done', 'hud true', 'input true']);
    expect(t.dir.active).toBe(false);
  });

  it('a battle that cancels it keeps the input; the grey and the lease come back, and no late beat is heard', async () => {
    const t = setUp({ inputAfter: () => false });
    const beats: HatchBeat[] = [];
    const run = t.dir.play(EGG, (b) => beats.push(b))!;
    t.beat('fall'); t.flush();
    t.beat('rock');
    t.dir.cancel();
    expect(await run.done).toBe('cancelled');
    t.flush();
    expect(beats.map((b) => b.phase)).toEqual(['fall']);
    expect(t.grey.now).toBe(2);
    expect(t.log.slice(-5)).toEqual(['release', 'grey 2', 'phase done', 'hud true', 'input false']);
  });

  it('a zone in full colour is left alone, and so is one that changed meanwhile', async () => {
    const plain = setUp({}, 0);
    plain.dir.play(EGG, () => undefined);
    plain.beat('fall'); plain.flush(); plain.dir.cancel();
    expect(plain.log.some((l) => l.startsWith('grey'))).toBe(false);
    const t = setUp();
    const run = t.dir.play(EGG, () => undefined)!;
    t.beat('fall'); t.flush();
    t.grey.now = 1;                                  // the story moved the zone on
    t.end('done');
    await run.done;
    expect(t.grey.now).toBe(1);
  });

  it('stays away when it cannot play, and touches nothing', () => {
    for (const over of [{ canPlay: () => false }, { descriptor: () => null }, { stage: {} }] satisfies Partial<HatchDirectorDeps>[]) {
      const t = setUp(over);
      expect(t.dir.play(EGG, () => undefined)).toBeNull();
      expect(t.log).toEqual([]);
      expect(t.dir.active).toBe(false);
    }
  });

  it('anything rarer than rare climbs to the rare colour', () => {
    expect(hatchTier('raikitsune')).toBe('rare');
    expect(['common', 'uncommon', 'rare']).toContain(hatchTier('dustcub'));
  });

  it('comes after the zone while an egg is on its way, before it when one is ready, and is through when it could not be made', async () => {
    const order: string[] = [];
    let zone: () => void = () => undefined;
    const t = setUp({ idle: () => new Promise<void>((res) => { zone = () => { order.push('zone'); res(); }; }), stage: { prepareHatch: async () => void order.push('stage') } });
    const p = t.dir.prepare();
    await Promise.resolve();
    expect([order, t.dir.ready]).toEqual([[], false]);
    zone();
    await p;
    expect([order, t.dir.ready]).toEqual([['zone', 'stage'], true]);
    order.length = 0;
    const eager = setUp({ idle: () => new Promise<void>((res) => { zone = res; }), stage: { prepareHatch: async () => void order.push('stage') } });
    const polite = eager.dir.prepare();
    await eager.dir.prepare(true);                    // the egg is ready: the zone is still at it
    expect([order, eager.dir.ready]).toEqual([['stage'], true]);
    zone();
    await polite;
    expect(order).toEqual(['stage']);                 // built once
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const bad = setUp({ stage: { prepareHatch: async () => { throw new Error('no device'); } } });
    await bad.dir.prepare();
    expect(bad.dir.ready).toBe(true);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('is made ready once, when an egg is on its way', () => {
    vi.useFakeTimers();
    const egg = { id: 'e', place: 'box', stepsTotal: 1, stepsWalked: 0, bandborn: false, parents: ['', ''], zoneId: 'mirevale', laidAt: '' };
    const view = (over: object | null): DaycareView => ({ eggs: over === null ? [] : [{ ...egg, ...over }] }) as unknown as DaycareView;
    expect(eggOnItsWay(null)).toBe(false);
    expect(eggOnItsWay(view(null))).toBe(false);
    expect(eggOnItsWay(view({}))).toBe(false);       // waiting in the box: no step counts for it
    expect(eggOnItsWay(view({ place: 'party' }))).toBe(true);
    expect(eggOnItsWay(view({ readyAt: '2026-12-28T08:00:00Z' }))).toBe(true);
    const t = setUp();
    let due = false;
    onceDue(() => due, () => { void t.dir.prepare(); void t.dir.prepare(); }, 100);
    vi.advanceTimersByTime(500);
    expect(t.deps.stage.prepareHatch).not.toHaveBeenCalled();
    due = true;
    vi.advanceTimersByTime(500);
    expect(t.deps.stage.prepareHatch).toHaveBeenCalledTimes(1);
    const never = vi.fn();
    onceDue(() => true, never, 100)();
    vi.advanceTimersByTime(500);
    expect(never).not.toHaveBeenCalled();
  });
});
