// @vitest-environment jsdom
/**
 * The twelve know the player who comes back (content rematchTalk.ts, state/rematches.ts): what the client gathers, what is remembered as said,
 * a rematch recognised by the server's mark and not by its team, and the word for the one they put in as it enters.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { POSTGAME_FLAG, REMATCH_TALK, createContentIndex, leagueRematch, leagueRematchFlag, rematchStudied } from '@ewa/content';
import { createBattle, digestBattleState, projectBattler } from '@ewa/core';
import type { BattleState, CreatureInstance } from '@ewa/core';
import type { RematchMark, ServerMessageOf } from '@ewa/protocol';
import { createBattleController } from '../src/battle/BattleController';
import { STEP_MS } from '../src/battle/constants';
import { gymPlan, leaguePostDialogue, rematchOfBattle } from '../src/scene/dialogue';
import { leadIsStarter, openingFor, openingSaid, rematchFought, rematchKnown, rematchPower, useRematchesStore } from '../src/state/rematches';
import { trainerFought } from '../src/state/losses';
import { useSessionStore } from '../src/state/session';
import { useUiStore } from '../src/state/ui';
import type { BattleUi } from '../src/state/ui';
import { makeCreature } from './battleFuzz';

const content = createContentIndex();
const BID = '00000000-0000-4000-8000-0000000000c7';
const entry = (caughtAt: string | null) => ({ seenAt: '2026-01-01T00:00:00Z', caughtAt, counters: {}, firstSeenZone: null, viewedAt: null });
const mine = (id: string, wild = false): CreatureInstance => ({ ...makeCreature(content, content.species(id), 60, `c-${id}`, 'me'), caughtAt: wild ? { zoneId: 'mire_route', at: 1 } : null });

/** A studied Mira: her second one is new. */
const team = leagueRematch('verdant_gym').team.map((m, i) => (i === 1 ? 'resilithorn' : m.species));
const mark: RematchMark = { wins: 1, studied: [1] };
function fight(): ServerMessageOf<'battleStart'> {
  const r = createBattle(
    {
      id: BID, format: 'league', zoneId: 'mirevale', terrain: 'grove', seed: 3,
      sides: [
        { kind: 'player', party: [projectBattler(mine('moblaze'), content)], active: 0, trainerId: 'me', canFlee: false, canCatch: false },
        { kind: 'npc', party: team.map((s, i) => projectBattler(makeCreature(content, content.species(s), 58, `n-${i}`, null), content)), active: 0, trainerId: 'verdant_gym', canFlee: false, canCatch: false },
      ],
    },
    content,
  );
  return { type: 'battleStart', battleId: BID, format: 'league', seat: 0, state: r.state, events: r.events, stateDigest: digestBattleState(r.state), rematch: mark };
}

beforeEach(() => {
  useUiStore.getState().reset();
  useRematchesStore.setState({ met: {} });
  useSessionStore.setState({ profile: { id: 'me' } as never });
});
afterEach(() => useSessionStore.setState({ profile: null, progression: null, inventory: null } as never));

describe('what they know', () => {
  it('the partner the journey began with: the first line in the Dex, in front, never caught in the wild', () => {
    const dexEntries = { bramblecub: entry('2026-01-01T00:00:00Z'), cindercap: entry('2026-01-05T00:00:00Z'), glimp: entry(null) };
    expect(leadIsStarter({ party: [mine('thornback')] }, { dexEntries })).toBe(true);
    expect(leadIsStarter({ party: [mine('thornback', true)] }, { dexEntries })).toBe(false);
    // another starter, bought or bred later
    expect(leadIsStarter({ party: [mine('infernomorel')] }, { dexEntries })).toBe(false);
    expect(leadIsStarter({ party: [mine('raidori'), mine('thornback')] }, { dexEntries })).toBe(false);
    expect(leadIsStarter({ party: [mine('thornback')] }, null)).toBe(false);
    expect(leadIsStarter(null, { dexEntries })).toBe(false);
  });

  it('gathers types, catches and wins; the flag alone is worth one', () => {
    const k = rematchKnown('tidal_gym', { dexCaught: ['noxmyth'] }, { party: [mine('moblaze'), mine('gemknight')] }, new Set([leagueRematchFlag('tidal_gym')]));
    expect([...k.partyTypes].sort()).toEqual(['Fairy', 'Fire', 'Steel']);
    expect(k.caught.has('noxmyth')).toBe(true);
    expect(k.wins).toBe(1);
  });

  it('their hall opens further into its second half every time, and never all the way', () => {
    expect(rematchPower(undefined)).toBe(0);
    expect([0, 1, 9].map((wins) => rematchPower({ wins }))).toEqual([0.4, 0.5, 0.7]);
  });

  it('says one, remembers it, says the next; the server tells how often they were beaten', () => {
    useSessionStore.setState({ progression: { dexCaught: ['noxmyth'], flags: [] } as never, inventory: { items: {}, money: 0, party: [mine('moblaze')], box: [] } });
    const flags = new Set([POSTGAME_FLAG, 'new_column', leagueRematchFlag('phantom_gym')]);
    const a = openingFor('phantom_gym', flags)!;
    expect(a.id).toBe('night');
    openingSaid('phantom_gym', a.id);
    expect(openingFor('phantom_gym', flags)!.id).toBe('attested');
    rematchFought('phantom_gym', 1, true);
    expect(openingFor('phantom_gym', flags)!.id).toBe('again');
    expect(useRematchesStore.getState().met['me']!['phantom_gym']).toEqual({ said: ['night'], wins: 2 });
  });

  it('the opening goes into the box before the challenge', () => {
    const flags = new Set(['saw_thinning', 'bloom_spoken', 'beat:grove_stone:done', 'beat:bloom_after:done', 'badge:bloom', POSTGAME_FLAG]);
    expect(gymPlan('mirevale', 'verdant_gym', flags, ['bloom'], 'Mind the roots.')).toMatchObject({ dialogue: { lines: ['Mind the roots.'] }, sendOnFinish: true });
  });
});

describe('a rematch with a new face', () => {
  it('is a rematch because the server says so: its own closing, no tip after a loss', () => {
    const st = fight().state;
    expect(rematchOfBattle(st, 0)).toBeNull();
    const talk = REMATCH_TALK.find((t) => t.leagueId === 'verdant_gym')!;
    expect(leaguePostDialogue('verdant_gym', rematchOfBattle(st, 0, mark))?.lines).toEqual([talk.closings[0]]);
    expect(rematchOfBattle(st, 0, { wins: 0, studied: [] })?.post).toEqual(leagueRematch('verdant_gym').post);
    const ui = { battleId: BID, format: 'league', seat: 0, authoritative: st, result: { outcome: { winner: 1 } } } as unknown as BattleUi;
    expect(trainerFought(ui)).not.toBeNull();
    expect(trainerFought({ ...ui, rematch: mark })).toBeNull();
  });

  it('they say so once, as the new one enters; after a reload they do not', () => {
    const make = () => createBattleController({
      content, send: () => undefined, reduced: () => true, instantText: () => true, selfPosition: () => ({ x: 0, z: 0 }), summaryAt: () => null, selfId: () => 'me', raidId: () => null, defer: (fn) => fn(),
    });
    const c = make();
    const playOut = (x: typeof c): void => {
      for (let i = 0; i < 4000 && x.player.isPlaying; i++) x.player.step(STEP_MS);
    };
    const enter = (x: typeof c, turn: number, from: number, to: number): void => {
      const before: BattleState = useUiStore.getState().battle!.authoritative;
      const b = before.sides[1].party[from]!;
      x.onBattleEvents({
        type: 'battleEvents', battleId: BID, turn, stateDigest: '0', rng: before.rng,
        events: [
          { t: 'turnStart', turn }, { t: 'damage', target: { side: 1, slot: from }, amount: b.creature.hp, hpAfter: 0, maxHp: b.maxHp, effectiveness: 1, crit: false, stab: false, cause: 'poison', source: null, move: null },
          { t: 'faint', who: { side: 1, slot: from } }, { t: 'switchIn', who: { side: 1, slot: to } }, { t: 'turnEnd', turn },
        ],
      });
      playOut(x);
    };
    const said = (): string[] => [useUiStore.getState().battleBanner, ...useUiStore.getState().battleBannerQueue].flatMap((b) => (b === null ? [] : [b.text]));
    c.onBattleStart(fight());
    playOut(c);
    expect(useUiStore.getState().battle?.rematch).toEqual(mark);
    expect(said()).toEqual([]);
    enter(c, 1, 0, 1);
    const line = rematchStudied('verdant_gym', content.species('resilithorn').name)!;
    expect(line).toContain('a resilithorn');
    expect(said()).toEqual([line]);
    c.reset();

    useUiStore.getState().reset();
    const again = make();
    const m = fight();
    again.onBattleResync({ type: 'battleResync', battleId: BID, state: m.state, stateDigest: m.stateDigest, rematch: mark });
    expect(useUiStore.getState().battle?.rematch).toEqual(mark);
    enter(again, 1, 0, 1);
    expect(said()).toEqual([]);
    again.reset();
  });
});
