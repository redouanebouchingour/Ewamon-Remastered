/**
 * The staged battle sequences, client side: the beats the client plays (battle/bond.ts, battle/faceoff.ts) are the ones
 * render stages; the timeline opens a trainer battle with the face-off, its leads out as the orbs land, throws an orb for
 * a creature sent out later, plays none of it under reduced motion, and never speeds the turn up to pay for it; which 3D
 * bodies a transformation may need (`bandModels`).
 */
import { describe, expect, it } from 'vitest';
import { createContentIndex } from '@ewa/content';
import type { BandKind, BattleEvent, BattleState, Ref } from '@ewa/core';
import { FACEOFF, SEND_OUT, TRANSFORMATION } from '@ewa/render';
import { BOND_BURST_MS, BOND_LAUNCH_MS, BOND_LOCK_MS, BOND_RELEASE_MS, BOND_SWAP_MS, BOND_SYNC_MS, BOND_TOTAL_MS } from '../src/battle/bond';
import { SWITCH_IN_MS, TURN_BUDGET } from '../src/battle/constants';
import {
  FACEOFF_CLASH_MS, FACEOFF_LAND_MS, FACEOFF_OWN_MS, FACEOFF_RING_MS, FACEOFF_THROW_MS, SEND_OUT_MS, SEND_OUT_RELEASE_MS, hasFaceoff,
} from '../src/battle/faceoff';
import { createMoveAnimRegistry } from '../src/battle/moveAnims';
import { buildTimeline } from '../src/battle/timeline';
import type { Keyframe, Timeline, TimelineCtx } from '../src/battle/timeline';
import { bandModels } from '../src/data/content';

const content = createContentIndex();
const registry = createMoveAnimRegistry();
const A: Ref = { side: 0, slot: 0 };
const A2: Ref = { side: 0, slot: 1 };
const B: Ref = { side: 1, slot: 0 };

const ctx = (over: Partial<TimelineCtx> = {}): TimelineCtx => ({
  content, registry, reduced: false, maxHpOf: () => 40, speciesOf: (r) => (r.side === 0 ? 'toxshade' : 'gemknight'), ...over,
});
type Kind = Keyframe['k'];
const of = <K extends Kind>(tl: Timeline, k: K): Extract<Keyframe, { k: K }>[] => tl.frames.filter((f): f is Extract<Keyframe, { k: K }> => f.k === k);
const enters = (tl: Timeline): { who: Ref; at: number }[] => of(tl, 'pose').filter((f) => f.pose === 'enter').map((f) => ({ who: f.who, at: f.at }));
const LEADS: readonly BattleEvent[] = [{ t: 'switchIn', who: A }, { t: 'switchIn', who: B }];
const hit = (target: Ref, source: Ref, hpAfter: number): BattleEvent[] => [
  { t: 'moveUsed', who: source, move: 'Vine Lash', target, ppLeft: 9 },
  { t: 'damage', target, amount: 4, hpAfter, maxHp: 40, effectiveness: 1, crit: false, stab: true, cause: 'move', source, move: 'Vine Lash' },
];

describe('one set of beats: client and render', () => {
  it('the transformation', () => {
    expect({
      launch: BOND_LAUNCH_MS, seal: BOND_SYNC_MS, swap: BOND_SWAP_MS, crack: BOND_LOCK_MS, burst: BOND_BURST_MS, release: BOND_RELEASE_MS, total: BOND_TOTAL_MS,
    }).toEqual({
      launch: TRANSFORMATION.launchMs, seal: TRANSFORMATION.sealMs, swap: TRANSFORMATION.swapMs, crack: TRANSFORMATION.crackMs,
      burst: TRANSFORMATION.burstMs, release: TRANSFORMATION.releaseMs, total: TRANSFORMATION.totalMs,
    });
    // the creature changes out of sight: sealed in, before the shell cracks
    expect(BOND_SWAP_MS).toBeGreaterThan(BOND_SYNC_MS);
    expect(BOND_SWAP_MS).toBeLessThan(BOND_LOCK_MS);
  });

  it('the face-off and the send-out', () => {
    expect({ own: FACEOFF_OWN_MS, ring: FACEOFF_RING_MS, clash: FACEOFF_CLASH_MS, land: FACEOFF_LAND_MS })
      .toEqual({ own: FACEOFF.ownMs, ring: FACEOFF.ringMs, clash: FACEOFF.clashMs, land: FACEOFF.landMs });
    expect(SEND_OUT_RELEASE_MS).toBeCloseTo(SEND_OUT.releaseMs, 6);
    // the throw's sound falls where the orb leaves the hand
    expect(FACEOFF_THROW_MS).toBeCloseTo(FACEOFF.landMs - FACEOFF.throwMs + SEND_OUT.releaseMs, 6);
    expect(SEND_OUT_MS).toBeGreaterThan(SEND_OUT_RELEASE_MS + 120);     // render's shortest flight
  });

  it('two trainers face off, a wild creature and a raid boss do not', () => {
    expect((['trainer', 'league', 'pvp', 'wild', 'raid'] as const).map(hasFaceoff)).toEqual([true, true, true, false, false]);
  });
});

describe('timeline: the face-off', () => {
  it('plays once, at 0, and both leads burst out as the orbs land', () => {
    for (const instantText of [true, false]) {
      const tl = buildTimeline(LEADS, ctx({ faceoff: true, instantText, sendOutOf: () => true }));
      expect(of(tl, 'faceoff').map((f) => f.at), `instantText ${instantText}`).toEqual([0]);
      expect(enters(tl), `instantText ${instantText}`).toEqual([{ who: A, at: FACEOFF_LAND_MS }, { who: B, at: FACEOFF_LAND_MS }]);
      expect(of(tl, 'sendOut'), 'the face-off throws the leads’ orbs itself').toEqual([]);
    }
  });

  it('is never played under reduced motion, or unless the battle opens with one', () => {
    for (const c of [ctx({ faceoff: true, reduced: true, sendOutOf: () => true }), ctx({ faceoff: false }), ctx()]) {
      const tl = buildTimeline(LEADS, c);
      expect(of(tl, 'faceoff')).toEqual([]);
      expect(of(tl, 'sendOut')).toEqual([]);
      expect(enters(tl)[0]).toEqual({ who: A, at: 0 });
      expect(tl.durationMs).toBeLessThan(FACEOFF_LAND_MS);
    }
  });

  it('only the leads belong to it: a later switch-in throws its own orb', () => {
    const tl = buildTimeline([...LEADS, ...hit(B, A, 30), { t: 'switchOut', who: A, reason: 'action' }, { t: 'switchIn', who: A2 }], ctx({ faceoff: true, instantText: true, sendOutOf: () => true }));
    const sends = of(tl, 'sendOut');
    expect(sends.map((f) => f.who)).toEqual([A2]);
    expect(enters(tl)[2]).toEqual({ who: A2, at: sends[0]!.at + SEND_OUT_MS });
  });
});

describe('timeline: a creature sent out', () => {
  const swap: readonly BattleEvent[] = [{ t: 'switchOut', who: A, reason: 'action' }, { t: 'switchIn', who: A2 }];

  it('its trainer throws the orb SEND_OUT_MS before it enters; the throw sounds as the orb leaves the hand', () => {
    const tl = buildTimeline(swap, ctx({ sendOutOf: (r) => r.side === 0 }));
    const [f] = of(tl, 'sendOut');
    expect(f).toMatchObject({ who: A2, pos: 0, ms: SEND_OUT_MS });
    expect(enters(tl)).toEqual([{ who: A2, at: f!.at + SEND_OUT_MS }]);
    expect(of(tl, 'sfx').find((x) => x.id === 'orb_throw')!.at).toBe(f!.at + SEND_OUT_RELEASE_MS);
  });

  it('doubles: the orb goes to the position the creature takes', () => {
    const tl = buildTimeline([{ t: 'switchIn', who: { side: 0, slot: 2 }, pos: 1 }], ctx({ sendOutOf: () => true, activesOf: () => [0, 1] }));
    expect(of(tl, 'sendOut')[0]).toMatchObject({ who: { side: 0, slot: 2 }, pos: 1 });
  });

  it('nobody throws a wild creature’s, and nothing flies under reduced motion', () => {
    for (const c of [ctx(), ctx({ sendOutOf: () => false }), ctx({ reduced: true, sendOutOf: () => true })]) {
      const tl = buildTimeline(swap, c);
      expect(of(tl, 'sendOut')).toEqual([]);
      expect(of(tl, 'sfx').some((x) => x.id === 'orb_throw')).toBe(false);
    }
  });
});

describe('timeline: the turn budget', () => {
  /** the longest run of plain hits that still fits the budget uncompressed */
  const full = (): BattleEvent[] => {
    let ev: BattleEvent[] = [];
    for (let i = 0; i < 30; i++) {
      const next = [...ev, ...(i % 2 === 0 ? hit(B, A, 36 - i) : hit(A, B, 36 - i))];
      if (buildTimeline(next, ctx({ instantText: true })).durationMs > TURN_BUDGET - SWITCH_IN_MS) break;
      ev = next;
    }
    return ev;
  };
  /** the hits' frames, from the first one's own start */
  const beats = (tl: Timeline): { k: Kind; at: number }[] => {
    const own = tl.frames.filter((f) => f.k === 'hp' || (f.k === 'pose' && f.pose === 'windup'));
    return own.map((f) => ({ k: f.k, at: Math.round((f.at - own[0]!.at) * 1000) / 1000 }));
  };

  it('a staged sequence is not paid for by the turn’s own beats', () => {
    const turn = full();
    const c = (over: Partial<TimelineCtx> = {}): TimelineCtx => ctx({ instantText: true, ...over });
    const plain = buildTimeline(turn, c());
    expect(plain.durationMs).toBeGreaterThan(TURN_BUDGET * 0.6);      // room for less than a staged sequence
    const bond = buildTimeline([{ t: 'formChange', who: A, form: 'majin', atk: 150, def: 140, spd: 90 }, ...turn], c({ bondOf: (): BandKind => 'majin' }));
    const open = buildTimeline([...LEADS, ...turn], c({ faceoff: true }));
    const send = buildTimeline([{ t: 'switchIn', who: A }, ...turn], c({ sendOutOf: () => true }));
    for (const [name, tl] of Object.entries({ open, send })) expect(beats(tl), name).toEqual(beats(plain));
    expect(open.durationMs - plain.durationMs).toBeCloseTo(FACEOFF_LAND_MS + SWITCH_IN_MS, 3);
    expect(send.durationMs - plain.durationMs).toBeCloseTo(SEND_OUT_MS + SWITCH_IN_MS, 3);
    // the bond's burst is the turn's own (as the plain form's is); the sequence around it is not
    expect(of(bond, 'bond')).toHaveLength(1);
    expect(bond.durationMs).toBeGreaterThanOrEqual(BOND_TOTAL_MS);
    expect(bond.durationMs - (BOND_TOTAL_MS - BOND_BURST_MS)).toBeLessThanOrEqual(TURN_BUDGET);
  });

  it('the bond keeps its own beats however full the turn is', () => {
    const turn = [...full(), ...full()];
    const tl = buildTimeline([{ t: 'formChange', who: A, form: 'majin', atk: 150, def: 140, spd: 90 }, ...turn], ctx({ bondOf: () => 'majin' }));
    const t0 = of(tl, 'bond')[0]!.at;
    expect(of(tl, 'form')[0]!.at - t0).toBe(BOND_SWAP_MS);
    expect(of(tl, 'flash')[0]!.at - t0).toBe(BOND_BURST_MS);
    // the next move waits until the camera is back
    expect(of(tl, 'pose').find((f) => f.pose === 'windup')!.at - t0).toBeGreaterThanOrEqual(BOND_TOTAL_MS);
  });
});

describe('bandModels', () => {
  type Sides = Pick<BattleState, 'sides'>;
  const side = (kind: 'player' | 'npc' | 'wild', bands: readonly BandKind[] | undefined, ids: readonly string[]): unknown => ({
    kind, active: 0, ...(bands === undefined ? {} : { bands }), party: ids.map((speciesId) => ({ creature: { speciesId } })),
  });
  const st = (a: unknown, b: unknown): Sides => ({ sides: [a, b] }) as unknown as Sides;

  it('the creatures of a side with a band that have a form for one, and those forms', () => {
    expect(bandModels(st(side('player', ['majin'], ['glimfin', 'toxshade']), side('npc', ['tenjin'], ['gemknight']))))
      .toEqual(['toxshade', 'toxshade_majin', 'gemknight', 'gemknight_tenjin']);
    expect(bandModels(st(side('player', ['majin'], ['kelvyre', 'kelvyre']), side('wild', undefined, ['glimfin']))))
      .toEqual(['kelvyre', 'kelvyre_majin', 'kelvyre_tenjin']);
  });

  it('nothing for a side without a band, or a wild one', () => {
    expect(bandModels(st(side('player', undefined, ['toxshade']), side('npc', [], ['gemknight'])))).toEqual([]);
    expect(bandModels(st(side('player', undefined, ['glimfin']), side('wild', ['majin'], ['toxshade'])))).toEqual([]);
  });
});
