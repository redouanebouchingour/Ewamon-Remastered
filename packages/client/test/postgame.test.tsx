// @vitest-environment jsdom
/**
 * Phase D14 — post-game in the client. League rematches: `gymPlan` offers the rematch's lines after the Champion (and
 * not before), `rematchOfBattle` recognises a rematch team, `leaguePostDialogue` says the rematch's own lines. The
 * battle tower: the attendant is a `tower` interactable in Solenne's league hall; the picker takes three party
 * creatures (a fourth click is ignored, a second click un-picks) and sends `tower start`; `towerState` routing opens /
 * closes the modal; between fights Next fight / End the climb send `tower next` / `quit`; a lost run shows its summary.
 */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { POSTGAME_FLAG, TOWER, createContentIndex, leagueRematch, towerHall, towerKeeper, towerRule, towerRuleText, towerWeek, towerWeekEnds } from '@ewa/content';
import { createBattle, projectBattler } from '@ewa/core';
import type { ServerMessageOf } from '@ewa/protocol';
import { foeIdentity } from '../src/battle/foe';
import { hallGauge } from '../src/battle/hallRule';
import { routeServerMessage } from '../src/net/messageRouter';
import { __setWorldSessionForTests } from '../src/net/WorldSession';
import type { WorldSession } from '../src/net/WorldSession';
import { PRACTICE_NOTE, gymPlan, leaguePostDialogue, rematchOfBattle, rematchOffer } from '../src/scene/dialogue';
import { interiorInteractables } from '../src/scene/interiors';
import { useSessionStore } from '../src/state/session';
import { useUiStore } from '../src/state/ui';
import { TowerModal, TowerStreak, togglePick, towerFightLabel, towerTimeLeft } from '../src/world/TowerModal';
import { makeCreature } from './battleFuzz';
import { meFixture } from './fixtures';

const content = createContentIndex();
const ALL_BADGES = ['bloom', 'ember', 'current', 'circuit', 'fault', 'wraith', 'anvil', 'ascend'] as const;

describe('D14 league rematch dialogue', () => {
  it('a beaten gym leader offers the rematch lines only after the Champion', () => {
    const before = new Set(['saw_thinning', 'bloom_spoken', 'beat:grove_stone:done', 'beat:bloom_after:done', 'badge:bloom']);
    expect(rematchOffer('verdant_gym', before, ['bloom'])).toBeNull();
    expect(gymPlan('mirevale', 'verdant_gym', before, ['bloom']).dialogue).toBeNull();
    const after = new Set([...before, POSTGAME_FLAG]);
    const plan = gymPlan('mirevale', 'verdant_gym', after, ['bloom']);
    expect(plan.dialogue?.lines).toEqual(leagueRematch('verdant_gym').pre);
    expect(plan.sendOnFinish).toBe(true);
    // a gym whose badge the player lacks is no rematch
    expect(rematchOffer('blaze_gym', after, ['bloom'])).toBeNull();
  });

  it('says before the fight what the week still pays, and asks nobody who rests', () => {
    const f = new Set(['saw_thinning', 'bloom_spoken', 'beat:grove_stone:done', 'beat:bloom_after:done', 'badge:bloom', POSTGAME_FLAG]);
    const day = 86_400_000; const monday = towerWeekEnds(towerWeek(Date.UTC(2026, 11, 25)));
    const plan = (last: number | null, now: number) => gymPlan('mirevale', 'verdant_gym', f, ['bloom'], 'Hello.', last, now);
    expect(plan(null, monday).dialogue?.note).toBeUndefined();
    expect(plan(monday, monday + 1.5 * day).dialogue).toMatchObject({ lines: ['Hello.'], note: PRACTICE_NOTE });
    expect(plan(monday, monday + 8 * day).dialogue?.note).toBeUndefined();
    expect(plan(monday, monday + day / 2)).toEqual({ dialogue: null, sendOnFinish: false }); // the server's word: they want a rest
  });

  it('Wardens and the Champion: a rematch once their flags are held', () => {
    const flags = new Set(['elite:veil:beaten', 'elite:aurelia:beaten', 'elite:kirei:beaten', POSTGAME_FLAG]);
    for (const id of ['veil', 'aurelia', 'kirei', 'zeon']) expect(rematchOffer(id, flags, [...ALL_BADGES])?.leagueId).toBe(id);
    expect(rematchOffer('zeon', new Set(['elite:veil:beaten']), [...ALL_BADGES])).toBeNull();
  });

  it('recognises a rematch battle by its team and says the rematch post lines', () => {
    const rm = leagueRematch('tidal_gym');
    const npc = rm.team.map((m, i) => projectBattler(makeCreature(content, content.species(m.species), m.level, `npc:${i}`, null), content));
    const mine = [projectBattler(makeCreature(content, content.species('moblaze'), 80, 'p0', 'me'), content)];
    const st = createBattle(
      {
        id: 'b',
        format: 'league',
        zoneId: 'saltmourn',
        terrain: 'salt',
        seed: 1,
        sides: [
          { kind: 'player', party: mine, active: 0, trainerId: 'me', canFlee: false, canCatch: false },
          { kind: 'npc', party: npc, active: 0, trainerId: 'tidal_gym', canFlee: false, canCatch: false },
        ],
      },
      content,
    ).state;
    expect(rematchOfBattle(st, 0)?.leagueId).toBe('tidal_gym');
    expect(leaguePostDialogue('tidal_gym', rematchOfBattle(st, 0))?.lines).toEqual(rm.post);
    expect(leaguePostDialogue('tidal_gym')?.lines[0]).toBe("Well done. This is the Current Badge. It's yours.");
  });
});

describe('D14 battle tower', () => {
  const sent: { type: string; payload: unknown }[] = [];
  const ws = {
    room: null,
    selfId: 'me',
    zoneId: 'solenne',
    send: (type: string, payload: unknown) => void sent.push({ type, payload }),
    onMessage: () => () => undefined,
    subscribeState: () => () => undefined,
    onRoom: () => () => undefined,
    onReconnected: () => () => undefined,
    handover: async () => undefined,
    enter: async () => undefined,
    leave: async () => undefined,
  } as unknown as WorldSession;
  const party = ['moblaze', 'thornback', 'kygra', 'rambull'].map((sp, i) => makeCreature(content, content.species(sp), 60, `c${i}`, 'me'));

  beforeEach(() => {
    sent.length = 0;
    __setWorldSessionForTests(ws);
    useUiStore.getState().reset();
    useSessionStore.getState().hydrateFromMe(meFixture({ party: party as never, box: [] as never, flags: [POSTGAME_FLAG] }));
  });
  afterEach(() => cleanup());

  it('the attendant is a tower interactable in Solenne', () => {
    const t = interiorInteractables('solenne', new Set(), 'E').find((e) => e.id === TOWER.attendantId);
    expect(t?.kind).toBe('tower');
    expect(t?.prompt.target).toBe('Tower Attendant');
  });

  it('togglePick keeps at most three, in click order; a second click removes', () => {
    let p: readonly string[] = [];
    for (const id of ['a', 'b', 'c', 'd']) p = togglePick(p, id);
    expect(p).toEqual(['a', 'b', 'c']);
    expect(togglePick(p, 'b')).toEqual(['a', 'c']);
    expect(towerFightLabel({ set: 2, fight: 3 })).toBe('Floor 2 · fight 3 of 4');
    expect(towerFightLabel({ set: 2, fight: 4 })).toBe('Floor 2 · the keeper');
  });

  it('the picker sends tower start with the three chosen party creatures', () => {
    act(() => useUiStore.getState().openModal('tower'));
    render(<TowerModal />);
    const modal = screen.getByTestId('towermodal');
    expect(modal.dataset['state']).toBe('pick');
    const cards = within(modal).getAllByTestId('creaturecard');
    expect(cards).toHaveLength(4);
    const start = (): HTMLElement => screen.getByRole('button', { name: /Start climbing|Pick \d more/ });
    expect((start() as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(cards[2]!);
    fireEvent.click(cards[0]!);
    fireEvent.click(cards[3]!);
    fireEvent.click(cards[1]!); // a fourth pick is ignored
    expect(screen.getByText('3 of 3 chosen')).toBeTruthy();
    // the week: five floors, each with its rule, its keeper and what it pays; the first one's rule in full
    const week = towerWeek(Date.now());
    const rows = within(screen.getByTestId('towerfloors')).getAllByRole('listitem');
    expect(rows).toHaveLength(5);
    rows.forEach((row, i) => {
      expect(row.textContent).toContain(towerRuleText(towerRule(week, i + 1)).name);
      expect(row.textContent).toContain(towerKeeper(week, i + 1).name);
      expect(row.textContent).toContain(`${i + 2},000 money`);
    });
    expect(screen.getByTestId('towerahead').textContent).toContain(towerRuleText(towerRule(week, 1)).rule);
    fireEvent.click(start());
    expect(sent).toEqual([{ type: 'tower', payload: { action: 'start', picks: ['c2', 'c0', 'c3'] } }]);
  });

  it('towerState: a fight closes the modal and shows the counter; a win reopens it with Next / Retire', () => {
    act(() => useUiStore.getState().openModal('tower'));
    const base: ServerMessageOf<'towerState'> = { type: 'towerState', phase: 'fighting', streak: 3, runWins: 3, best: 6, set: 1, fight: 4, picks: ['c0', 'c1', 'c2'], reward: null, week: 2971 };
    act(() => routeServerMessage(base, ws));
    expect(useUiStore.getState().modal).toBe('none');
    expect(useUiStore.getState().tower?.phase).toBe('fighting');
    act(() => useUiStore.getState().setBattle({ battleId: 'b' } as never));
    render(
      <>
        <TowerModal />
        <TowerStreak />
      </>,
    );
    expect(screen.getByTestId('towerstreak').textContent).toContain('Floor 1 · the keeper');
    expect(screen.queryByTestId('towermodal')).toBeNull();
    act(() => routeServerMessage({ ...base, phase: 'won', streak: 4, runWins: 4, best: 7, reward: { money: 2000, items: { rarecandy: 1 } } }, ws));
    expect(useUiStore.getState().modal).toBe('tower');
    // waits under the battle's result card
    expect(screen.queryByTestId('towermodal')).toBeNull();
    act(() => useUiStore.getState().setBattle(null));
    const modal = screen.getByTestId('towermodal');
    expect(modal.dataset['state']).toBe('won');
    // the beaten keeper has a word, and the second floor's rule is read before anybody climbs on
    expect(within(modal).getByText(towerKeeper(2971, 1).post)).toBeTruthy();
    expect(within(modal).getByText('2,000 money, Rare Candy', { selector: '[class*=rewardText]' })).toBeTruthy();
    expect(screen.getByTestId('towerahead').textContent).toContain(towerRuleText(towerRule(2971, 2)).rule);
    fireEvent.click(screen.getByRole('button', { name: 'Next fight' }));
    fireEvent.click(screen.getByRole('button', { name: 'End the climb' }));
    expect(sent.map((x) => x.payload)).toEqual([{ action: 'next' }, { action: 'quit' }]);
    // three wins up the second floor: its keeper speaks first
    act(() => routeServerMessage({ ...base, phase: 'won', streak: 7, runWins: 7, set: 2, fight: 3 }, ws));
    expect(within(screen.getByTestId('towermodal')).getByText(towerKeeper(2971, 2).pre)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Meet the keeper' })).toBeTruthy();
    // the fifth floor, the first time
    act(() => routeServerMessage({ ...base, phase: 'won', streak: 20, runWins: 20, set: 5, fight: 4, reward: { money: 6000, items: { big_nugget: 1, rarecandy: 1 } }, title: 'Five Floors Up' }, ws));
    expect(within(screen.getByTestId('towermodal')).getByText(/Five Floors Up/)).toBeTruthy();
    expect(within(screen.getByTestId('towermodal')).getByText(/Above floor 5 nothing is paid/)).toBeTruthy();
  });

  it('a tower fight names its foe from the id alone, and the rule is read without Kirei', () => {
    expect(foeIdentity('tower.keeper.dark')).toMatchObject({ name: 'Medium Orla', look: 'old_classy_female', league: null });
    expect(foeIdentity('tower.climber.3').name).toBe('Climber');
    expect(foeIdentity('tower.climber.3').look).not.toBe(foeIdentity('tower.climber.4').look);
    expect(foeIdentity('tower.challenger')).toMatchObject({ name: 'Climber', title: 'Battle tower' });
    const mk = (id: string) => projectBattler(makeCreature(content, content.species('dreadmaw'), 50, id, 'me'), content);
    const st = createBattle({
      id: 'b', format: 'trainer', zoneId: 'solenne', terrain: 'none', seed: 7, hall: towerHall('echo'),
      sides: [{ kind: 'player', party: [mk('a')], active: 0, trainerId: 'me', canFlee: false, canCatch: false }, { kind: 'npc', party: [mk('b')], active: 0, trainerId: 'tower.keeper.echo', canFlee: false, canCatch: false }],
    }, content).state;
    const g = hallGauge(st, 0, content)!;
    expect(g.rule).toBe(towerRuleText('echo').rule);
    expect(g.now).toContain('Their next:');
  });

  it('how long the floors still stand', () => {
    const h = 3_600_000;
    expect([75 * h, 30 * h, 5 * h, h, 1_000, 0].map(towerTimeLeft)).toEqual(['3 days left', '1 day left', '5 hours left', '1 hour left', 'Less than an hour left', "Last week's floors"]);
  });

  it('a climb that ended unseen does not linger: out of the zone, cut off in a fight, or refused as no run', async () => {
    const won: ServerMessageOf<'towerState'> = { type: 'towerState', phase: 'won', streak: 1, runWins: 1, best: 1, set: 1, fight: 1, picks: ['c0', 'c1', 'c2'], reward: null, week: 2971 };
    act(() => routeServerMessage(won, ws));
    act(() => routeServerMessage({ type: 'handover', zoneId: 'solenne' } as never, ws));
    await waitFor(() => expect(useUiStore.getState().tower).toBeNull());
    act(() => routeServerMessage(won, ws));
    act(() => routeServerMessage({ type: 'error', code: 'notAllowed', detail: 'noRun' } as never, ws));
    expect(useUiStore.getState().tower).toBeNull();
    act(() => routeServerMessage({ ...won, phase: 'fighting' }, ws));
    act(() => useUiStore.getState().openModal('tower'));
    render(<TowerModal />);
    expect(screen.getByTestId('towermodal').dataset['state']).toBe('pick');
  });

  it('a lost run shows its summary; Climb again keeps the three; Close clears the run', () => {
    act(() => routeServerMessage({ type: 'towerState', phase: 'lost', streak: 0, runWins: 3, best: 9, set: 1, fight: 4, picks: ['c0', 'c1', 'c2'], reward: null }, ws));
    render(<TowerModal />);
    const modal = screen.getByTestId('towermodal');
    expect(modal.dataset['state']).toBe('lost');
    expect(within(modal).getByText(/This climb: 3 wins/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Climb again' }));
    expect(screen.getByTestId('towermodal').dataset['state']).toBe('pick');
    expect(screen.getByRole('button', { name: 'Start climbing' })).toBeTruthy();
    act(() => routeServerMessage({ type: 'towerState', phase: 'lost', streak: 0, runWins: 3, best: 9, set: 1, fight: 4, picks: ['c0', 'c1', 'c2'], reward: null }, ws));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(useUiStore.getState().tower).toBeNull();
    expect(useUiStore.getState().modal).toBe('none');
  });
});
