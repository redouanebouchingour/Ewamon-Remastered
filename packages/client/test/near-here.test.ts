/**
 * What the guide names beside the road (.design/second-hour.md, src/guide/sides.ts): only what this save can do now, best first,
 * gone once it is done; and every one of them stands where a player can walk to.
 */
import { describe, expect, it } from 'vitest';
import { RAID_HOTSPOTS, ZONES, beatDoneFlag, bramblesFor, brambleFlag, obstacleFlag, raidDoneFlag, raidWindowAt, zone } from '@ewa/content';
import type { ZoneId } from '@ewa/content';
import { PathField } from '../src/guide/route';
import { nextRaid, pickSide, questSpeciesHere, sidesFor } from '../src/guide/sides';
import type { SideInput } from '../src/guide/sides';
import { creature } from './fixtures';

const NOON = Date.UTC(2026, 11, 24, 12);
const look = (zoneId: ZoneId, over: { badges?: string[]; flags?: string[]; items?: Record<string, number>; party?: string[]; now?: number } = {}) =>
  sidesFor({
    zoneId,
    now: over.now ?? NOON,
    progression: { badges: (over.badges ?? ['bloom']) as SideInput['progression']['badges'], flags: over.flags ?? [], quests: {}, questsClaimed: [] },
    inventory: { party: (over.party ?? ['mufflo']).map((s) => creature(s, { level: 20 })), items: over.items ?? {} },
  });
const ids = (l: ReturnType<typeof look>): string[] => l.map((s) => s.id);

describe('near here', () => {
  it('a tree with the HM and a team that can cut it, brambles with a Fire type and who has to lead', () => {
    expect(ids(look('mire_route'))).not.toContain('clear:mire_route.thicket');
    expect(ids(look('mire_route', { items: { 'HM Cut': 1 } }))).not.toContain('clear:mire_route.thicket');
    const cut = look('mire_route', { items: { 'HM Cut': 1 }, party: ['mufflo', 'bramblecub'] });
    expect(ids(cut)).toContain('clear:mire_route.thicket');
    expect(ids(look('mire_route', { items: { 'HM Cut': 1 }, party: ['bramblecub'], flags: [obstacleFlag('mire_route', 'mire_route.thicket')] }))).not.toContain('clear:mire_route.thicket');
    expect(look('ash_route', { party: ['mufflo', 'embrock'] }).find((s) => s.id === 'burn:thorns_b')!.note).toContain('Embrock');
    expect(look('ash_route', { party: ['embrock'] }).find((s) => s.id === 'burn:thorns_b')!.note).toBe('your lead can burn them');
    expect(ids(look('ash_route', { party: ['embrock'], flags: bramblesFor('ash_route').map((b) => brambleFlag('ash_route', b.id)) })).filter((i) => i.startsWith('burn'))).toEqual([]);
  });

  it('a raid shortly before and while it is open, for who may join; it comes before everything else', () => {
    const ash = RAID_HOTSPOTS.find((r) => r.zoneId === 'ash_route')!;
    const { from, to } = raidWindowAt(ash.window, NOON);
    const id = `raid:${ash.id}`;
    expect(ids(look('ash_route', { now: from - 3_600_000 }))).not.toContain(id);
    expect(look('ash_route', { now: from - 60_000 })[0]!.note).toContain('opens at');
    expect(look('ash_route', { now: to - 5 * 60_000 })[0]).toMatchObject({ id, note: 'open for 5 more min' });
    expect(ids(look('ash_route', { now: from, badges: [] }))).not.toContain(id);
    expect(raidWindowAt(ash.window, to).from).toBe(from + 2 * 3_600_000);
    // it paid today: not a word about it until tomorrow
    const done = raidDoneFlag(ash.id, new Date(from).toISOString().slice(0, 10));
    expect(ids(look('ash_route', { now: from, flags: [done] }))).not.toContain(id);
    expect(ids(look('ash_route', { now: from + 86_400_000, flags: [done] }))).toContain(id);
    expect(nextRaid(2, 30, from, 1, [])!.raid.zoneId).toBe('ash_route');
    expect(nextRaid(2, 30, from, 1, [done])?.raid.zoneId).not.toBe('ash_route');
    // Lv 15 is sent to the Lv 14 on Mire Route, never to the Lv 26
    expect(nextRaid(2, 15, NOON, 86_400_000)!.raid.zoneId).toBe('mire_route');
    expect(nextRaid(2, 5, NOON, 86_400_000)).toBeNull();
  });

  it('Nan Hob, while somebody has learned enough there or an egg waits, and only in her town', () => {
    const guest = { ...creature('dustcub', { level: 20, nickname: 'Pip' }), id: 'g' };
    const daycare = (hours: number, over: object = {}): SideInput['daycare'] =>
      ({ zoneId: 'mirevale', pair: [guest], refusal: null, hatches: null, bandborn: false, eggAt: null, eggReady: false, eggs: [], carryMax: 3, eggMax: 12, guests: [{ id: 'g', leftAt: new Date(NOON - hours * 3_600_000).toISOString(), best: 50 }], ...over }) as SideInput['daycare'];
    const at = (zoneId: ZoneId, d: SideInput['daycare']) => sidesFor({ zoneId, now: NOON, daycare: d, progression: { badges: ['bloom'], flags: [], quests: {}, questsClaimed: [] }, inventory: { party: [creature('mufflo')], items: {} } });
    expect(ids(at('mirevale', daycare(2)))).not.toContain('daycare');
    const side = at('mirevale', daycare(5)).find((s) => s.id === 'daycare')!;
    expect(side.title).toBe('Pip has learned enough with Nan Hob');
    const spawn = zone('mirevale').spawn;
    expect(new PathField('mirevale', side.x, side.z).distance(spawn.x, spawn.z)).not.toBeNull();
    expect(at('mirevale', daycare(1, { eggAt: new Date(NOON - 1).toISOString() })).find((s) => s.id === 'daycare')!.title).toBe('Nan Hob has an egg for you');
    expect(ids(at('cinderhold', daycare(5)))).not.toContain('daycare');
  });

  it('a newcomer hears of a raid once the team is up to it', () => {
    const mire = RAID_HOTSPOTS.find((r) => r.zoneId === 'mire_route')!;
    const at = (level: number, badges: string[]) => ids(sidesFor({ zoneId: 'mire_route', now: raidWindowAt(mire.window, NOON).from, progression: { badges: badges as SideInput['progression']['badges'], flags: [], quests: {}, questsClaimed: [] }, inventory: { party: [creature('mufflo', { level })], items: {} } }));
    expect(at(5, [])).not.toContain(`raid:${mire.id}`);
    expect(at(mire.boss.level - 4, [])).toContain(`raid:${mire.id}`);
    expect(at(5, ['bloom'])).toContain(`raid:${mire.id}`);
  });

  it('the pylon and the road to Ewa Utopia with the fourth badge', () => {
    const four = ['bloom', 'ember', 'current', 'circuit'];
    expect(ids(look('galvan_route', { badges: four.slice(0, 3) }))).not.toContain('static:raikitsune');
    expect(ids(look('galvan_route', { badges: four }))).toContain('static:raikitsune');
    expect(ids(look('galvan_route', { badges: four, flags: ['leg_raikitsune'] }))).not.toContain('static:raikitsune');
    expect(ids(look('deepcut_route', { badges: four }))).toContain('road:ewa_utopia');
    expect(ids(look('deepcut_route', { badges: four, flags: ['visited:ewa_utopia'] }))).not.toContain('road:ewa_utopia');
  });

  it('trainers until they are beaten and never the rival, things on the ground only from close by', () => {
    const tide = look('tide_route');
    expect(ids(tide).filter((i) => i.startsWith('trainer'))).toEqual(['trainer:tide_route.swimmer', 'trainer:tide_route.fisher']);
    const { x, z } = zone('tide_route').items[0]!;
    const items = tide.filter((s) => s.id.startsWith('item'));
    expect(pickSide(items, x + 20, z, null)!.id).toBe('item:tr1');
    expect(pickSide(items, x + 200, z, null)).toBeNull();
    // the driftwood tree is far from the fisher: he goes first beside him, the tree from the way in
    const both = look('tide_route', { items: { 'HM Cut': 1 }, party: ['bramblecub'] });
    const fisher = zone('tide_route').trainers.find((t) => t.id === 'tide_route.fisher')!;
    expect(pickSide(both, fisher.x + 12, fisher.z, null)!.id).toBe('trainer:tide_route.fisher');
    expect(pickSide(both, -92, 0, null)!.id).toBe('clear:tide_route.driftwood');
  });

  it('names a quest species in the grass it lives in, at the hour it is out', () => {
    const p = { quests: { q01_first_witness: {} }, questsClaimed: ['q01_first_witness'] };
    expect(questSpeciesHere(p, 'mire_route', false, false)!.speciesId).toBe('seedrift');
    expect(questSpeciesHere(p, 'mire_route', true, false)!.speciesId).toBe('snapling');
    expect(questSpeciesHere(p, 'tide_route', false, false)).toBeNull();
    const maren = { quests: {}, questsClaimed: ['q01_first_witness', 'q02_thin_hedgerow', 'q03_ember_yard'] };
    expect(questSpeciesHere(maren, 'saltmourn', true, false)).toBeNull();
    expect(questSpeciesHere(maren, 'saltmourn', true, true)!.text).toBe('Wraithtide bites here tonight');
  });

  it('everything it can name on the first five roads is on ground the player can reach from the way in', () => {
    const all = ['bloom', 'ember', 'current', 'circuit'];
    const lost: string[] = [];
    for (const zoneId of ['mire_route', 'ash_route', 'tide_route', 'galvan_route', 'deepcut_route'] as const) {
      const s = ZONES.find((z) => z.id === zoneId)!.spawn;
      for (const side of look(zoneId, { badges: all, items: { 'HM Cut': 1 }, party: ['bramblecub', 'embrock'], flags: [beatDoneFlag('bloom_after')] })) {
        if (new PathField(zoneId, side.x, side.z).distance(s.x, s.z) === null) lost.push(`${zoneId} ${side.id}`);
      }
    }
    expect(lost).toEqual([]);
  });
});
