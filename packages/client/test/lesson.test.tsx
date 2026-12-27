// @vitest-environment jsdom
/** After losing: from the second loss to the same trainer the guide and the defeat card say what to bring, truly, and a win ends it. */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LEAGUE, STORY, beatDoneFlag } from '@ewa/content';
import type { ZoneId } from '@ewa/content';
import type { CreatureInstance } from '@ewa/core';
import { LossTip } from '../src/battle/LossTip';
import { maxHpOf } from '../src/data/content';
import { objectiveFor } from '../src/guide/objective';
import { lossesOf, useLossesStore, watchLosses } from '../src/state/losses';
import { useSessionStore } from '../src/state/session';
import type { Progression } from '../src/state/session';
import { useUiStore } from '../src/state/ui';
import type { BattleUi } from '../src/state/ui';
import { PLAYER_ID, creature, meFixture } from './fixtures';

const zia = LEAGUE.find((l) => l.id === 'volt_gym')!;
const top = Math.max(...zia.team.map((m) => m.level));
const flags = STORY.map((b) => beatDoneFlag(b.id));
const badges = ['bloom', 'ember', 'current'] as Progression['badges'];
const move = (id: string) => ({ id, pp: 10, ppMax: 10 });
const mon = (species: string, level: number, moves: string[]): CreatureInstance => {
  const c = creature(species, { level, moves: moves.map(move) });
  return { ...c, hp: maxHpOf(c) };
};
const guide = (losses: number, party: CreatureInstance[], box: CreatureInstance[] = [], zoneId: ZoneId = 'stormrook') =>
  objectiveFor({
    progression: { badges, trainerExp: 0, trainerLevel: 1, rating: 1000, dexSeen: [], dexCaught: [], dexAlpha: [], flags, quests: {}, questsClaimed: [], missions: [] } as unknown as Progression,
    inventory: { party, box }, tracked: null, zoneId, step: null, losses: { [zia.id]: losses },
  })!;

const ended = (winner: 0 | 1, over: Partial<BattleUi> = {}): BattleUi =>
  ({
    battleId: 'b1', seat: 0, format: 'league', result: { outcome: { winner }, rewards: {}, prompts: 0 },
    authoritative: { sides: [{ kind: 'player', trainerId: PLAYER_ID, party: [] }, { kind: 'npc', trainerId: zia.id, party: [] }] }, ...over,
  }) as unknown as BattleUi;
const fight = (b: BattleUi): void => {
  useUiStore.setState({ battle: null });
  useUiStore.setState({ battle: b });
};

describe('the guide after losing', () => {
  const plain = () => mon('glimfin', 24, ['Tackle']);

  it('says nothing new after one loss, and after two names the type, who has it and where', () => {
    expect(guide(1, [plain()]).id).toBe('gym:volt_gym');
    const o = guide(2, [plain()]);
    expect(o.id).toBe('lesson:volt_gym:find');
    expect(o.title).toBe(`Bring a Ground move for ${zia.name}`);
    expect(o.why).toMatch(/^Ground moves are strong against all 4 of their team\. .+ knows one\. You find it in the tall grass of .+\. .*You can also try again right away\.$/);
    expect(o.place!.zoneId).not.toBe(zia.zoneId);
  });

  it('knows who walks along or waits in the box, asks for the levels that are missing, then sends the player back', () => {
    const digger = mon('mudbub', top, ['Mud Shot']);
    const ready = guide(2, [plain(), digger]);
    expect(ready).toMatchObject({ id: 'lesson:volt_gym:ready', title: `Challenge ${zia.name} again`, place: { zoneId: zia.zoneId } });
    expect(ready.why).toContain('Mudbub knows one: send it out first.');
    expect(guide(2, [mon('glimfin', top, ['Tackle'])], [digger]).why).toContain('Mudbub in your Box knows one');
    const low = guide(2, [plain(), mon('mudbub', 22, ['Mud Shot'])]);
    expect(low).toMatchObject({ id: 'lesson:volt_gym:train', count: { value: 24, target: top } });
    // one that would only fall over grows first
    const pup = guide(2, [plain(), mon('mudbub', 14, ['Mud Shot'])]);
    expect(pup).toMatchObject({ id: 'lesson:volt_gym:train', count: { value: 14, target: top - 5 } });
    expect(pup.why).toContain('Mudbub knows one, but is only Lv 14. It learns fast beside stronger ones.');
  });

  it('has words without a long dash for every league and story trainer', () => {
    for (const l of LEAGUE.filter((v) => v.badge !== null)) {
      const i = LEAGUE.indexOf(l);
      const o = objectiveFor({
        progression: { badges: LEAGUE.slice(0, i).map((v) => v.badge), flags, quests: {}, questsClaimed: [] } as unknown as Progression,
        inventory: { party: [mon('glimfin', 30, ['Tackle'])], box: [] }, tracked: null, zoneId: l.zoneId, step: null, losses: { [l.id]: 3 },
      })!;
      expect(o.id, l.id).toMatch(/^lesson:/);
      expect(`${o.title} ${o.why}`).not.toMatch(/\u2014|undefined|null/);
    }
  });
});

describe('counting losses', () => {
  let stop = (): void => undefined;
  beforeEach(() => {
    useLossesStore.setState({ lost: {} });
    useSessionStore.getState().clearSession();
    useSessionStore.getState().hydrateFromMe(meFixture({ badges, party: [mon('glimfin', 22, ['Tackle'])] }));
    stop = watchLosses();
  });
  afterEach(() => {
    stop();
    cleanup();
    useUiStore.setState({ battle: null });
  });

  it('counts in a row, per trainer; a win wipes it, a replay or a wild battle does not count', () => {
    fight(ended(1));
    fight(ended(1, { battleId: 'replay:x' }));
    fight(ended(1, { format: 'wild' }));
    expect(lossesOf(PLAYER_ID)).toEqual({ [zia.id]: 1 });
    fight(ended(1));
    expect(lossesOf(PLAYER_ID)).toEqual({ [zia.id]: 2 });
    fight(ended(0));
    expect(lossesOf(PLAYER_ID)).toEqual({});
  });

  it('puts the tip on the defeat card at the second loss', () => {
    fight(ended(1));
    const first = render(<LossTip />);
    expect(screen.queryByTestId('loss-tip')).toBeNull();
    first.unmount();
    fight(ended(1));
    render(<LossTip />);
    expect(screen.getByTestId('loss-tip').textContent).toMatch(/Ground moves are strong against all 4 of their team/);
    expect(screen.getByTestId('typebadge').dataset['type']).toBe('Ground');
  });
});
