/** The season's roamer on the client (SPEC §3.32): the tracks that lie open, the one prompt, the creature at the end, and what the guide and the Dex say of it. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ROAMER_TALES, ROAMER_TRAIL, roamerTrail } from '@ewa/content';
import type { ZoneId } from '@ewa/content';
import type { CreatureBillboard, SpriteDescriptor } from '@ewa/render';
import { zoneName } from '../src/data/content';
import { roamerLines } from '../src/data/legends';
import { sidesFor } from '../src/guide/sides';
import { InteractionTargets } from '../src/scene/interaction';
import { RoamerViews } from '../src/scene/RoamerViews';
import { trailHere, useTrailStore } from '../src/state/roamerTrail';
import type { RoamerTrailView } from '../src/state/roamerTrail';
import { PLAYER_ID, meFixture } from './fixtures';

const T = (over: Partial<RoamerTrailView> = {}): RoamerTrailView => ({ type: 'roamerTrail', season: 2, species: 'sunjaw', leg: 0, found: 0, hpPct: 100, caught: false, zoneId: 'ash_route', ...over });
const plan = roamerTrail(PLAYER_ID, 2, 0, 'ash_route');

function views() {
  const marks: number[] = []; const sent: string[] = []; const shown: boolean[] = []; let standing = 0;
  const targets = new InteractionTargets(() => undefined);
  const bb = { object: { removeFromParent: () => { standing--; }, set visible(v: boolean) { shown.push(v); } }, setFacing: () => undefined, setPosition: () => undefined, dispose: () => undefined };
  const v = new RoamerViews({
    parent: { add: () => { standing++; } } as never, targets, selfId: () => PLAYER_ID, interactKey: () => 'E', acquire: () => bb as unknown as CreatureBillboard,
    descriptor: () => ({}) as SpriteDescriptor, leaseSprites: () => ({ release: () => undefined }) as never, height: () => 0, marks: (l) => marks.push(l.length), send: (id) => sent.push(id),
  });
  return { v, targets, marks, sent, shown, standing: () => standing };
}
afterEach(() => useTrailStore.setState({ trail: null }));

describe('the trail in the world', () => {
  it('lies only in the zone it leads over, one track more than were read', () => {
    expect(trailHere(T(), PLAYER_ID, 'mire_route')).toBeNull();
    expect(trailHere(T({ caught: true, zoneId: null }), PLAYER_ID, 'ash_route')).toBeNull();
    expect(trailHere(T({ found: 1 }), PLAYER_ID, 'ash_route')).toEqual({ plan, open: 2, lair: false });
  });

  it('one prompt at a time: the next track, then the creature; reading a track says which way, and the server is asked at once', () => {
    const w = views();
    w.v.onZone('ash_route');
    expect(w.marks.at(-1)).toBe(0);
    useTrailStore.setState({ trail: T() });
    expect(w.marks.at(-1)).toBe(1);
    expect(w.targets.dynamicEntry('trail:track:0')).toMatchObject({ x: plan.tracks[0]!.x, prompt: { verb: 'Look at', target: 'the tracks' } });
    const d = w.v.read('trail:track:0')!;
    expect(d.lines[0]).toBe(ROAMER_TALES['sunjaw']!.tracks[0]);
    expect(d.lines[1]).toMatch(/^They lead (north|south|east|west)/);
    expect(w.sent).toEqual(['track:0']);
    useTrailStore.setState({ trail: T({ found: 3 }) });
    expect(w.targets.dynamicEntry('trail:track:0')).toBeUndefined();
    expect(w.marks.at(-1)).toBe(ROAMER_TRAIL.tracks);
    expect(w.targets.dynamicEntry('trail:lair')).toMatchObject({ prompt: { verb: 'Walk up to', target: 'Sunjaw Lv 50' } });
    expect(w.standing()).toBe(1);
    // it is met when the player says so
    const near = w.v.read('trail:lair')!;
    expect(w.sent).toEqual(['track:0']);
    near.onFinish!();
    expect(w.sent).toEqual(['track:0', 'lair']);
    w.v.setHidden(true);
    expect(w.shown.at(-1)).toBe(false);
    // caught, or gone: nothing is left of it here
    useTrailStore.setState({ trail: T({ leg: 1, zoneId: 'mire_route' }) });
    expect([w.standing(), w.marks.at(-1)]).toEqual([0, 0]);
    w.v.dispose();
  });
});

describe('what is said of it', () => {
  it('the guide names the first track from anywhere, the next only from close by, and the creature itself', () => {
    vi.useFakeTimers();
    const p = { ...meFixture(), questsClaimed: [], quests: {}, badges: [], flags: [] };
    const at = (found: number) => sidesFor({ progression: p, inventory: null, zoneId: 'ash_route' as ZoneId, now: 0, trail: T({ found }), playerId: PLAYER_ID }).find((x) => x.id.startsWith('trail:'))!;
    expect(at(0)).toMatchObject({ title: 'Tracks beside the road', within: null, x: plan.tracks[0]!.x });
    expect(at(1)).toMatchObject({ within: 24, x: plan.tracks[1]!.x });
    expect(at(3)).toMatchObject({ title: 'Sunjaw, right here', x: plan.lair.x });
    vi.useRealTimers();
  });

  it('the Dex says where the tracks are, how far they were read, and who was first', () => {
    const past = [{ season: 1, species: 'sunjaw', username: 'misty', at: '2026-12-01T00:00:00.000Z' }];
    const base = { season: 2, species: 'sunjaw', zoneId: 'ash_route', movesAt: null, caught: null, past };
    expect(roamerLines({ ...base, mine: { leg: 1, found: 2, hpPct: 60, caught: false } }, 'sunjaw', 'Sunjaw')).toEqual([
      `Season 2: Sunjaw walks the routes. Its tracks are on ${zoneName('ash_route')}, and you have found 2 of 3. It is still hurt from last time.`,
      'Nobody has caught it yet this season. The first trainer who does gets their name here.',
      'Season 1: first caught by misty.',
    ]);
    expect(roamerLines({ ...base, zoneId: null, mine: { leg: 1, found: 3, hpPct: 60, caught: true } }, 'sunjaw', 'Sunjaw')[0]).toContain('you caught Sunjaw');
    expect(roamerLines({ ...base, past: [] }, 'hyoryu', 'Hyoryu')).toEqual([]);
  });
});
