// @vitest-environment jsdom
/**
 * Giant raids in the client (2026-12-14): the battle menu's Gigantify toggle (raids only, singles; enabled while core's
 * `gigantifyError` is null; key X; exclusive with the transform toggle; the next move goes out with `gigantify: true`),
 * `patchFromEvents` on `giantStart` / `giantEnd`, the timeline's `giant` frames, the other trainers' creatures from
 * `RaidState.seats` (scene/raidCompanions.ts) with their `raidFeed` hits, and the raid panel's seat cards.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createContentIndex } from '@ewa/content';
import type { Action, BattleEvent, BattleState } from '@ewa/core';
import { MapSchema } from '@colyseus/schema';
import { RaidSeat, RaidState, ZoneState } from '@ewa/protocol';
import { patchFromEvents } from '../src/battle/BattleController';
import { BattleMenu, moveAction } from '../src/battle/BattleMenu';
import { setBattleActions } from '../src/battle/controllerRef';
import { GIANT_NOW, GIANT_USED, GIGANTIFY_KEY, ONE_GIMMICK, gigantifyOffer } from '../src/battle/giant';
import { buildTimeline } from '../src/battle/timeline';
import { createMoveAnimRegistry } from '../src/battle/moveAnims';
import { seatsFlat, unflattenSeats } from '../src/battle/raid';
import { COMPANION_SLOTS, FEED_DELAY_MS, FEED_STEP_MS, RaidCompanions } from '../src/scene/raidCompanions';
import type { CompanionLook, StageRefLike } from '../src/scene/raidCompanions';
import { useUiStore } from '../src/state/ui';
import type { BattleUi } from '../src/state/ui';
import { makeCreature, startBattle } from './battleFuzz';

const content = createContentIndex();
const RAID = '00000000-0000-4000-8000-0000000041a1';
const SELF = '00000000-0000-4000-8000-0000000000a1';
const P2 = '00000000-0000-4000-8000-0000000000b2';
const P3 = '00000000-0000-4000-8000-0000000000c3';

beforeEach(() => {
  useUiStore.getState().reset();
});
afterEach(() => {
  cleanup();
  setBattleActions(null);
});

function raidState(): BattleState {
  const me = makeCreature(content, content.species('bramblecub'), 40, 'mine-1', 'p0');
  const boss = makeCreature(content, content.species('thornback'), 20, 'boss-1', null);
  const r = startBattle(content, 11, 'trainer', [me], [boss]);
  return { ...r.state, format: 'raid' };
}

function raidUi(state: BattleState): BattleUi {
  return {
    battleId: RAID, format: 'raid', seat: 0, phase: 'selecting', menu: 'moves', turnLabel: 'Round 1', log: [], desyncs: 0, result: null,
    expectedMs: 0, authoritative: state, raid: { raidId: RAID, round: 1, catchWindow: false },
  } as unknown as BattleUi;
}

function withSide0(st: BattleState, patch: Partial<BattleState['sides'][0]>): BattleState {
  return { ...st, sides: [{ ...st.sides[0], ...patch }, st.sides[1]] as unknown as BattleState['sides'] };
}

describe('gigantifyOffer', () => {
  it('raids only, enabled until used; giant now, used, one gimmick and the armed transform say why', () => {
    const st = raidState();
    expect(gigantifyOffer({ ...st, format: 'trainer' }, 0)).toBeNull();
    expect(gigantifyOffer(st, 0)).toEqual({ enabled: true, reason: null });
    expect(gigantifyOffer(st, 0, true)).toEqual({ enabled: false, reason: ONE_GIMMICK });
    expect(gigantifyOffer(withSide0(st, { transformed: true }), 0)).toEqual({ enabled: false, reason: ONE_GIMMICK });
    expect(gigantifyOffer(withSide0(st, { gigantified: true }), 0)).toEqual({ enabled: false, reason: GIANT_USED });
    const b = st.sides[0].party[0]!;
    const giant = withSide0(st, { gigantified: true, party: [{ ...b, volatile: { ...b.volatile, giant: { turns: 3, baseMaxHp: b.maxHp } } }] });
    expect(gigantifyOffer(giant, 0)).toEqual({ enabled: false, reason: GIANT_NOW });
  });

  it('moveAction carries gigantify, never together with transform', () => {
    expect(moveAction('tackle', undefined, false, true)).toEqual({ kind: 'move', move: 'tackle', gigantify: true });
    expect(moveAction('tackle', undefined, true, true)).toEqual({ kind: 'move', move: 'tackle', transform: true });
  });
});

describe('the Gigantify toggle in the battle menu', () => {
  it('key X arms it, the next move goes out with gigantify: true, and it resets after', () => {
    const sent: Action[] = [];
    setBattleActions({ submit: (a) => sent.push(a), check: () => null, dismissResult: () => undefined, undoPick: () => undefined });
    const st = raidState();
    act(() => useUiStore.getState().setBattle(raidUi(st)));
    render(<BattleMenu />);
    const t = screen.getByTestId('giant-toggle');
    expect(t.getAttribute('aria-pressed')).toBe('false');
    expect((t as HTMLButtonElement).disabled).toBe(false);
    fireEvent.keyDown(window, { key: GIGANTIFY_KEY.toLowerCase() });
    expect(screen.getByTestId('giant-toggle').getAttribute('aria-pressed')).toBe('true');
    fireEvent.keyDown(window, { key: '1' });
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ kind: 'move', gigantify: true });
    // not shown outside a raid
    cleanup();
    act(() => useUiStore.getState().setBattle({ ...raidUi({ ...st, format: 'trainer' }), format: 'trainer', raid: undefined } as unknown as BattleUi));
    render(<BattleMenu />);
    expect(screen.queryByTestId('giant-toggle')).toBeNull();
  });
});

describe('giantStart / giantEnd', () => {
  it('patchFromEvents grows and shrinks the battler and marks the side; the timeline grows the stage battler', () => {
    const st = raidState();
    const b = st.sides[0].party[0]!;
    const who = { side: 0 as const, slot: 0 };
    const grow: BattleEvent[] = [{ t: 'giantStart', who, hp: b.creature.hp * 2, maxHp: b.maxHp * 2, turns: 3 }];
    const big = patchFromEvents(st, grow, 1, st.rng);
    expect(big.sides[0].gigantified).toBe(true);
    expect(big.sides[0].party[0]!.maxHp).toBe(b.maxHp * 2);
    expect(big.sides[0].party[0]!.volatile.giant).toEqual({ turns: 3, baseMaxHp: b.maxHp });
    const small = patchFromEvents(big, [{ t: 'giantEnd', who, hp: b.creature.hp, maxHp: b.maxHp }], 2, st.rng);
    expect(small.sides[0].party[0]!.maxHp).toBe(b.maxHp);
    expect(small.sides[0].party[0]!.volatile.giant).toBeUndefined();
    expect(small.sides[0].gigantified).toBe(true);
    const tl = buildTimeline(grow, { content, registry: createMoveAnimRegistry(), reduced: false, speciesOf: () => 'bramblecub' });
    expect(tl.frames.some((f) => f.k === 'giant' && f.on)).toBe(true);
  });
});

// ---- the other trainers on the arena --------------------------------------------------------------------------

function zoneWithSeats(seats: Record<string, Partial<RaidSeat>>): ZoneState {
  const z = new ZoneState();
  const r = new RaidState();
  r.id = RAID;
  r.seats = new MapSchema<RaidSeat>();
  for (const [pid, v] of Object.entries(seats)) {
    const s = new RaidSeat();
    Object.assign(s, { species: 'glimfin', hpPct: 1, ...v });
    r.seats.set(pid, s);
  }
  z.raid = r;
  return z;
}

function fakeStage() {
  const log: string[] = [];
  const timers: { at: number; fn: () => void }[] = [];
  let now = 0;
  const key = (r: StageRefLike | null): string => (r === null ? '-' : `${r.side}:${r.slot}`);
  const c = new RaidCompanions({
    setBattler: (ref, look: CompanionLook | null) => log.push(`set ${key(ref)} ${look === null ? 'null' : look.species}`),
    setGiant: (ref, on) => log.push(`giant ${key(ref)} ${on}`),
    setPose: (ref, pose) => log.push(`pose ${key(ref)} ${pose}`),
    vfx: (id, from, to) => log.push(`vfx ${id} ${key(from)}>${key(to)}`),
    moveType: (m) => content.move(m).type,
    setTimeout: (fn, ms) => { const t = { at: now + ms, fn }; timers.push(t); return t; },
    clearTimeout: (h) => { const i = timers.indexOf(h as (typeof timers)[number]); if (i >= 0) timers.splice(i, 1); },
  });
  const advance = (ms: number): void => {
    const end = now + ms;
    for (;;) {
      timers.sort((a, b) => a.at - b.at);
      const t = timers[0];
      if (t === undefined || t.at > end) break;
      timers.shift();
      now = t.at;
      t.fn();
    }
    now = end;
  };
  return { c, log, advance, pending: () => timers.length };
}

describe('RaidCompanions', () => {
  it('the other fighters stand at {0, 1..3} by player id, giant and out follow the seats, closing clears them', () => {
    const { c, log } = fakeStage();
    c.sync(zoneWithSeats({ [SELF]: {}, [P2]: { species: 'mossling' } }), SELF);
    expect(log).toEqual([]);   // no raid battle open yet
    c.setRaid(RAID);
    c.sync(zoneWithSeats({ [SELF]: {}, [P3]: { species: 'glimfin' }, [P2]: { species: 'mossling' } }), SELF);
    expect(log).toEqual(['set 0:1 mossling', 'pose 0:1 enter', 'set 0:2 glimfin', 'pose 0:2 enter']);
    expect(c.refOf(P2)).toEqual({ side: 0, slot: 1 });
    expect(c.refOf(SELF)).toBeNull();
    log.length = 0;
    // nothing changed: nothing written
    c.sync(zoneWithSeats({ [SELF]: {}, [P3]: { species: 'glimfin' }, [P2]: { species: 'mossling' } }), SELF);
    expect(log).toEqual([]);
    c.sync(zoneWithSeats({ [SELF]: {}, [P3]: { species: 'glimfin', fainted: true }, [P2]: { species: 'mossling', giant: true } }), SELF);
    expect(log).toEqual(['giant 0:1 true', 'set 0:2 null']);
    log.length = 0;
    c.setRaid(null);
    expect(log).toEqual(['set 0:1 null']);
    expect(COMPANION_SLOTS).toBe(3);
  });

  it('raidFeed plays each other fighter\'s hit at the boss in turn; the player\'s own and move-less rows are skipped', () => {
    const { c, log, advance, pending } = fakeStage();
    c.setRaid(RAID);
    c.sync(zoneWithSeats({ [SELF]: {}, [P2]: { species: 'mossling' }, [P3]: { species: 'glimfin' } }), SELF);
    log.length = 0;
    c.feed(RAID, [
      { playerId: SELF, move: 'tackle', damage: 30, crit: false, effectiveness: 1, grew: false, giant: false },
      { playerId: P2, move: 'Body Slam', damage: 20, crit: true, effectiveness: 1, grew: false, giant: false },
      { playerId: P3, move: null, damage: 0, crit: false, effectiveness: 1, grew: false, giant: false },
    ], SELF);
    c.feed('another-raid', [{ playerId: P2, move: 'tackle', damage: 5, crit: false, effectiveness: 1, grew: false, giant: false }], SELF);
    advance(FEED_DELAY_MS - 1);
    expect(log).toEqual([]);
    advance(FEED_STEP_MS);
    expect(log[0]).toBe('pose 0:1 lunge');
    expect(log.some((l) => l === 'vfx type_normal 0:1>1:0')).toBe(true);
    expect(log.some((l) => l === 'vfx impact_crit 0:1>1:0')).toBe(true);
    expect(log).toContain('pose 1:0 hurt');
    expect(log.some((l) => l.includes('0:2'))).toBe(false);
    // closing drops what is still pending
    c.feed(RAID, [{ playerId: P2, move: 'Body Slam', damage: 5, crit: false, effectiveness: 1, grew: false, giant: false }], SELF);
    expect(pending()).toBeGreaterThan(0);
    c.setRaid(null);
    expect(pending()).toBe(0);
  });
});

describe('the raid panel seats', () => {
  it('seatsFlat / unflattenSeats round-trip each seat', () => {
    const z = zoneWithSeats({ [P2]: { species: 'mossling', form: 'majin', shiny: true, hpPct: 0.4567, giant: true }, [P3]: { fainted: true } });
    const m = unflattenSeats(seatsFlat(z, RAID));
    expect(m.get(P2)).toEqual({ playerId: P2, species: 'mossling', form: 'majin', shiny: true, hpPct: 0.457, giant: true, fainted: false });
    expect(m.get(P3)!.fainted).toBe(true);
    expect(seatsFlat(z, 'another-raid')).toEqual([]);
  });
});
