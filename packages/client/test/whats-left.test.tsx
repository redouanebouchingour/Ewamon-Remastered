// @vitest-environment jsdom
/** What a Champion has left to do (data/whatsLeft.ts, /play/champion): a few rows from the save, each with what comes next; what is finished steps back. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BADGE_ORDER, LEAGUE, POSTGAME_FLAG, QUESTS, RECOLOUR_FLAG_IDS, RECOLOUR_LAST, RECOLOUR_LIST_FLAG, RECOLOUR_PLACES, STORY, beatDoneFlag, colourFlag, colourSpotFlag, towerWeek, towerWeekEnds, visitedFlag, zone as zoneDef } from '@ewa/content';
import type { ZoneId } from '@ewa/content';
import type { TowerWeekView } from '@ewa/protocol';
import { CHALLENGES } from '../src/guide/champion';
import { SPECIES_BY_DEX } from '../src/data/content';
import { habitatsOf } from '../src/data/dexInfo';
import { weekLeft, whatsLeft } from '../src/data/whatsLeft';
import { __setWorldSessionForTests } from '../src/net/WorldSession';
import type { WorldSession } from '../src/net/WorldSession';
import { ChampionScreen } from '../src/screens/ChampionScreen';
import type { RoamerTrailView } from '../src/state/roamerTrail';
import { useTrailStore } from '../src/state/roamerTrail';
import { useSessionStore } from '../src/state/session';
import type { Progression } from '../src/state/session';
import { meFixture } from './fixtures';

const NOW = Date.UTC(2026, 11, 25, 12);
const FLAGS = [...STORY.flatMap((b) => [...b.set, beatDoneFlag(b.id)]), ...LEAGUE.flatMap((l) => l.setsFlags), POSTGAME_FLAG, visitedFlag('solenne'), visitedFlag('mirevale')];
const save = (over: Partial<Progression> = {}): Progression => ({ badges: [...BADGE_ORDER], trainerExp: 0, trainerLevel: 20, rating: 1000, dexSeen: ['glimfin'], dexCaught: ['glimfin'], dexAlpha: [], flags: FLAGS, quests: {}, questsClaimed: [], missions: [], ...over });
const week = (paid: number): TowerWeekView => ({ week: towerWeek(NOW), endsAt: towerWeekEnds(towerWeek(NOW)), paid, best: paid * 4, rank: null, board: [] });
const trail = (over: Partial<RoamerTrailView> = {}): RoamerTrailView => ({ type: 'roamerTrail', season: 2, species: 'sunjaw', leg: 0, found: 0, hpPct: 100, caught: false, zoneId: 'ash_route', ...over });
const ask = (over: Partial<Progression> = {}, o: { tower?: TowerWeekView | null; trail?: RoamerTrailView | null; zoneId?: ZoneId } = {}) =>
  whatsLeft({ progression: save(over), zoneId: o.zoneId ?? 'solenne', trail: o.trail === undefined ? trail() : o.trail, tower: o.tower === undefined ? week(2) : o.tower, now: NOW });
const row = (l: ReturnType<typeof ask>, id: string) => l.open.find((r) => r.id === id);

describe('what is left', () => {
  it('is a handful of rows, each with something to do next, in lines short enough to read', () => {
    const l = ask();
    expect(l.open.map((r) => r.id)).toEqual(['road', 'colour', 'trail', 'tower', 'count', 'people', 'unmet']);
    for (const r of l.open) { expect(r.line.length, r.line).toBeLessThanOrEqual(170); expect(r.line).toMatch(/\.$/); expect(r.way === null, r.id).toBe(r.id === 'tower' || r.id === 'colour'); expect(r.line + r.title).not.toMatch(/undefined|NaN|null/); }
    expect(row(l, 'road')).toMatchObject({ count: { value: 0, target: CHALLENGES.length } });
    expect(row(l, 'tower')!.line).toMatch(/^Floor 3 still has a reward for you\. Its keeper is .+, and its rule is ".+"\. Talk to the attendant by the door of the League Hall\. \d days? left\.$/);
    expect(row(l, 'trail')!.line).toBe('Sunjaw has left tracks on Ash Road.'.replace('Ash Road', row(l, 'trail')!.line.match(/on (.*)\.$/)![1]!));
  });

  it('travels to towns only: whoever is out on a route is shown the nearest town, or the map', () => {
    for (const zoneId of ['solenne', 'mirevale', 'mire_route'] as const) for (const r of ask({}, { zoneId }).open) if (r.way?.kind === 'travel') { expect(zoneDef(r.way.zoneId).kind).toBe('town'); expect(r.way.zoneId).not.toBe(zoneId); }
  });

  it('counts toward the shrine, one visitor after the other', () => {
    const l = ask({ quests: { q11_first_night: { witness_100: { count: 63, done: false } } } });
    expect(row(l, 'count')).toMatchObject({ title: 'Noxmyth, the First Night', count: { value: 63, target: 100 } });
    expect(row(l, 'count')!.line).toMatch(/^Catch 37 more Ewamon/);
    expect(row(ask({ questsClaimed: ['q11_first_night'] }), 'count')!.title).toBe('Lumyth, the First Morning');
  });

  it('the grey places: Quill first, then who is left at the next place and who has to be caught, then Varn', () => {
    expect(row(ask(), 'colour')).toMatchObject({ title: 'Bring the colour back', count: { value: 0, target: 5 }, way: null });
    expect(row(ask({}, { zoneId: 'mirevale' }), 'colour')).toMatchObject({ line: 'Five places are still grey. Talk to Quill in Solenne: he knows how to bring them back.', way: { kind: 'travel', zoneId: 'solenne' } });
    const on = [...FLAGS, RECOLOUR_LIST_FLAG];
    expect(row(ask({ flags: on }), 'colour')!.line).toBe('Go to Ash Route and call back Flampling, Embrock, Coalette and Moflame.');
    // one that has been begun goes first; once the Dex has been read it says who is missing
    const tide = [...on, colourSpotFlag('tide_route', 0)];
    expect(row(ask({ flags: tide, dexResearch: {}, dexCaught: ['brookrawl', 'slushpup'] }), 'colour')!.line).toBe('Go to Tide Route and call back Brookrawl, Slushpup and Glowtent. You need to catch Glowtent first.');
    for (const p of RECOLOUR_PLACES) for (let n = 0; n < 4; n++) {
      const some = [...on, ...RECOLOUR_PLACES.filter((x) => x !== p).map((x) => colourFlag(x.zoneId)), ...p.spots.flatMap((_, k) => (k < n ? [colourSpotFlag(p.zoneId, k)] : []))];
      for (const dexCaught of [[], [p.spots[3].species]]) { const r = row(ask({ flags: some, dexResearch: {}, dexCaught }), 'colour')!; expect(r.line.length, r.line).toBeLessThanOrEqual(170); expect(r.line).not.toMatch(/undefined/); expect(r.count).toEqual({ value: 4, target: 5 }); }
    }
    expect(row(ask({ flags: [...on, ...RECOLOUR_PLACES.map((p) => colourFlag(p.zoneId))] }), 'colour')).toMatchObject({ line: 'All five places are in colour again. Go to Varn at the Umbral Observatory, the last grey place.', count: { value: 5, target: 5 } });
    // nothing about it before the story is over, and its quests are no second row
    expect(row(ask({ flags: FLAGS.filter((f) => f !== 'new_column') }), 'colour')).toBeUndefined();
    const over = ask({ flags: [...FLAGS, ...RECOLOUR_FLAG_IDS] });
    expect(row(over, 'colour')).toBeUndefined();
    expect(over.done).toContain('the grey places, all in colour again');
    const begun = Object.fromEntries(RECOLOUR_PLACES.map((p) => [p.quest, { list: { count: 1, done: true } }]));
    expect(row(ask({ flags: on, quests: begun, questsClaimed: QUESTS.filter((q) => begun[q.id] === undefined && q.id !== 'q11_first_night').map((q) => q.id) }), 'people')).toBeUndefined();
    expect(colourFlag(RECOLOUR_LAST)).toBe('colour:umbral_observatory');
  });

  it('what is finished steps back into one line', () => {
    const all = SPECIES_BY_DEX.map((s) => s.id);
    const l = ask({ flags: [...FLAGS, ...RECOLOUR_FLAG_IDS, ...CHALLENGES.map((c) => c.flag)], questsClaimed: QUESTS.map((q) => q.id), dexSeen: all, dexCaught: all }, { tower: week(5), trail: trail({ caught: true, zoneId: null }) });
    expect(l.open).toEqual([]);
    expect(l.done).toHaveLength(7);
  });

  it('names one stranger a day, where they really live', () => {
    const l = ask(); const r = row(l, 'unmet')!;
    const sp = SPECIES_BY_DEX.find((s) => r.title.endsWith(` ${s.name}`))!;
    expect(habitatsOf(sp.id).length).toBeGreaterThan(0);
    expect(sp.id).not.toBe('glimfin');
    expect([weekLeft(NOW + 86_400_000 * 2.5, NOW), weekLeft(NOW + 86_400_000, NOW), weekLeft(NOW + 1000, NOW)]).toEqual(['2 days left', '1 day left', 'The week ends today']);
  });
});

describe('the page', () => {
  const send = vi.fn();
  beforeEach(() => {
    send.mockClear();
    __setWorldSessionForTests({ send } as unknown as WorldSession);
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 404 })));
    useSessionStore.getState().clearSession();
  });
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); useTrailStore.setState({ trail: null }); });

  it('shows the rows, travels where they lead, and waits for the title', async () => {
    useSessionStore.getState().hydrateFromMe(meFixture({ flags: FLAGS }));
    useSessionStore.setState((s) => ({ progression: { ...s.progression!, badges: [...BADGE_ORDER], dexSeen: ['glimfin'] }, zoneId: 'mirevale' }));
    render(<MemoryRouter><ChampionScreen /></MemoryRouter>);
    await waitFor(() => expect(screen.getByText('The battle tower')).toBeTruthy());
    fireEvent.click(screen.getAllByRole('button', { name: /^Travel to Solenne/ })[0]!);
    expect(send).toHaveBeenCalledWith('fastTravel', { zoneId: 'solenne' });
    cleanup();
    useSessionStore.setState((s) => ({ progression: { ...s.progression!, flags: [] } }));
    render(<MemoryRouter><ChampionScreen /></MemoryRouter>);
    expect(screen.getByText('You are not the Champion yet')).toBeTruthy();
  });
});
