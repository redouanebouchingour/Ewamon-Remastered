/**
 * The guide (.design/first-hour.md): what now, where and why, along the road a new player walks. The routes are checked
 * against the content's own ground: from every place the guide sends a player, the way to the next one exists.
 */
import { describe, expect, it } from 'vitest';
import { FALLEN_RIBBON, LEAGUE, QUESTS, STORY, ZONES, beatDoneFlag, getHeightfield, interiorWarps } from '@ewa/content';
import type { ZoneId } from '@ewa/content';
import { healerPlace, leaguePlace, objectiveFor, objectivePlace } from '../src/guide/objective';
import type { GuideInput, Place } from '../src/guide/objective';
import { PathField, legTo } from '../src/guide/route';
import { hopsBetween, wayTo } from '../src/guide/zones';
import { maxHpOf } from '../src/data/content';
import type { Progression } from '../src/state/session';
import { creature } from './fixtures';

const prog = (over: Partial<Progression> = {}): Progression => ({
  badges: [], trainerExp: 0, trainerLevel: 1, rating: 1000, dexSeen: [], dexCaught: [], dexAlpha: [], flags: [], quests: {}, questsClaimed: [], missions: [], ...over,
});
const fit = (species: string, level: number, share = 1) => {
  const c = creature(species, { level });
  return { ...c, hp: Math.round(maxHpOf(c) * share) };
};
const at = (over: Partial<GuideInput> = {}): GuideInput => ({ progression: prog(), inventory: { party: [fit('glimfin', 5)] }, tracked: null, zoneId: 'mirevale', step: null, ...over });
const WYNN = ['met_wynn', beatDoneFlag('first_witness')];
const SABLE = [...WYNN, 'met_sable', beatDoneFlag('mire_rival')];
const STONE = [...SABLE, 'saw_thinning', beatDoneFlag('grove_stone')];

describe('what now', () => {
  it('walks the road of the first hour, each step with a place and a reason', () => {
    const steps: [readonly string[], number, string, string][] = [
      [[], 5, 'Talk to Prof. Wynn', 'mirevale'],
      [WYNN, 5, 'Talk to Sable', 'mire_route'],
      [SABLE, 8, 'Talk to Mira Thornwell', 'mirevale'],
      [STONE, 6, 'Train for Mira Thornwell', 'mire_route'],
      [STONE, 12, 'Challenge Mira Thornwell', 'mirevale'],
    ];
    for (const [flags, level, title, zone] of steps) {
      const o = objectiveFor(at({ progression: prog({ flags }), inventory: { party: [fit('glimfin', level)] } }))!;
      expect(o.title).toBe(title);
      expect(o.place!.zoneId).toBe(zone);
      expect(o.why!.length).toBeGreaterThan(10);
    }
  });

  it('trains where something steps out of the grass, ahead rather than back, and never behind a closed gate', () => {
    const train = (badges: string[], zoneId: ZoneId, level: number, move = 'Tackle') => {
      const flags = STORY.map((b) => beatDoneFlag(b.id));
      return objectiveFor(at({ progression: prog({ flags, badges: badges as Progression['badges'] }), inventory: { party: [{ ...fit('glimfin', level), moves: [{ id: move, pp: 10, ppMax: 10 }] }] }, zoneId }))!;
    };
    // Saltmourn has tall grass and nothing in it but fish
    expect(train(['bloom', 'ember'], 'saltmourn', 14)).toMatchObject({ id: 'train:tidal_gym', place: { zoneId: 'tide_route', label: 'Tall grass' } });
    // nobody here answers Zia, and the wild one who does lives one zone back
    expect(train(['bloom', 'ember', 'current'], 'stormrook', 20).place!.zoneId).toBe('tide_route');
    expect(train(['bloom', 'ember', 'current', 'circuit'], 'marrowdig', 24, 'Bubble Beam').place!.zoneId).toBe('deepcut_route');
    expect(train([], 'mirevale', 5).place!.zoneId).toBe('mire_route');
    expect(train(['bloom'], 'cinderhold', 10).place!.zoneId).toBe('ash_route');
  });

  it('sends a team that cannot fight to the healer, and a hurt one when it stands beside one', () => {
    const flags = WYNN;
    expect(objectiveFor(at({ progression: prog({ flags }), inventory: { party: [fit('glimfin', 5, 0)] }, zoneId: 'mire_route' }))!.id).toBe('heal:out');
    expect(objectiveFor(at({ progression: prog({ flags }), inventory: { party: [fit('glimfin', 5, 0.2)] } }))!.id).toBe('heal:hurt');
    expect(objectiveFor(at({ progression: prog({ flags }), inventory: { party: [fit('glimfin', 5, 0.3)] }, zoneId: 'mire_route' }))!.id).toBe('beat:mire_rival');
    expect(healerPlace('mire_route')).toMatchObject({ zoneId: 'mirevale', x: null });
    expect(healerPlace('mirevale')).toMatchObject({ zoneId: 'mirevale', interior: 'mirevale.healer' });
    // Stormrook has no healer's house: nothing to point at, so the card says what to press
    const storm = objectiveFor(at({ progression: prog({ flags, badges: ['bloom', 'ember', 'current'] }), inventory: { party: [fit('glimfin', 20, 0.1)] }, zoneId: 'stormrook' }))!;
    expect(storm).toMatchObject({ id: 'heal:hurt', place: { x: null } });
    expect(storm.why).toContain('Heal party');
    // from Ash Route both towns are as far once the way is open; Cinderhold is shut without the badge
    expect(healerPlace('ash_route', [])!.zoneId).toBe('mirevale');
    expect(healerPlace('ash_route', ['bloom'])!.zoneId).toBe('cinderhold');
  });

  it('until the first badge it speaks of rest before the whole team is out, over the tutorial\'s step, and knows the potions', () => {
    const say = (party: ReturnType<typeof fit>[], over: Partial<GuideInput> = {}, items: Record<string, number> = { potion: 5 }) =>
      objectiveFor(at({ progression: prog({ flags: WYNN }), inventory: { party, items }, zoneId: 'mire_route', step: 'catch', ...over }))!;
    const well = fit('mossling', 5);
    expect(say([fit('glimfin', 5, 0.2), well])).toMatchObject({ id: 'heal:tired', title: 'Glimfin needs a rest', place: { zoneId: 'mirevale' }, why: 'You have 5 Potions. The healer in Mirevale sees to the whole team for nothing.' });
    expect(say([fit('glimfin', 5, 0.2)], {}, { potion: 1 }).why).toContain('You have 1 Potion. ');
    expect(say([fit('glimfin', 5, 0.2)], {}, {}).why).toBe('The healer in Mirevale sees to the whole team for nothing.');
    // down: a potion does not help any more
    expect(say([fit('glimfin', 5, 0), well])).toMatchObject({ id: 'heal:down', title: 'Glimfin is down', why: 'The healer in Mirevale sees to the whole team for nothing.' });
    expect(say([fit('glimfin', 5, 0.3), fit('mossling', 5, 0)]).id).toBe('step:catch');
    expect(say([fit('glimfin', 5, 0.2), well], { progression: prog({ flags: STONE, badges: ['bloom'] }), step: null }).id).not.toMatch(/^heal/);
  });

  it('in a challenge run it looks past whoever has fallen for good: the next one is in front, and the healer has nothing to do with the fallen', () => {
    const say = (party: ReturnType<typeof fit>[], over: Partial<GuideInput> = {}) =>
      objectiveFor(at({ progression: prog({ flags: WYNN }), inventory: { party }, zoneId: 'mire_route', ...over }))!;
    const gone = { ...fit('glimfin', 5, 0), ribbons: [FALLEN_RIBBON] };
    // the story goes on
    expect(say([gone, fit('mossling', 5)]).id).toBe('beat:mire_rival');
    expect(say([gone, fit('mossling', 5)], { zoneId: 'mirevale' }).id).not.toMatch(/^heal/);
    // the one who stands is what the card speaks of
    expect(say([gone, fit('mossling', 5, 0.2)])).toMatchObject({ id: 'heal:tired', title: 'Mossling needs a rest' });
    expect(say([gone, fit('mossling', 5, 0)]).id).toBe('heal:out');
    // nobody left to heal
    expect(say([gone]).id).not.toMatch(/^heal/);
  });

  it('follows the tracked quest, with its count, and says when it is ready to claim', () => {
    const quests = { q01_first_witness: { reach_mire: { count: 1, done: true }, witness_3: { count: 1, done: false } } };
    const o = objectiveFor(at({ progression: prog({ flags: STONE, quests }), tracked: 'q01_first_witness' }))!;
    expect(o).toMatchObject({ title: 'Witness 3 Ewamon', count: { value: 1, target: 3 }, place: { zoneId: 'mire_route', label: 'Tall grass' } });
    const done = { q01_first_witness: { reach_mire: { count: 1, done: true }, witness_3: { count: 3, done: true } } };
    expect(objectiveFor(at({ progression: prog({ flags: STONE, quests: done }), tracked: 'q01_first_witness' }))!.title).toBe('Claim "First Witness"');
  });

  it('never points at a place that does not exist: every beat, gym and quest objective', () => {
    const places: Place[] = [];
    for (const b of STORY) {
      const flags = [...b.need, ...STORY.filter((x) => x.id !== b.id).map((x) => beatDoneFlag(x.id))];
      const o = objectiveFor(at({ progression: prog({ flags }), zoneId: b.zoneId }));
      expect(o, b.id).not.toBeNull();
      if (o!.id === `beat:${b.id}`) places.push(o!.place!);
    }
    for (const l of LEAGUE) places.push(leaguePlace(l, l.zoneId, new Set()));
    for (const q of QUESTS) for (const o of q.objectives) {
      const far = objectivePlace(o.objective, 'mirevale', new Set());
      const p = far === null ? null : objectivePlace(o.objective, far.zoneId, new Set());
      if (p !== null) places.push(p);
      else expect(['winBattles', 'completeTrades', 'clearRaids', 'loginStreak', 'catchTier', 'evolve', 'flag', 'talkTo', 'catchSpecific'], `${q.id}/${o.id}`).toContain(o.objective.kind);
    }
    for (const p of places) {
      expect(ZONES.some((z) => z.id === p.zoneId)).toBe(true);
      if (p.interior !== null) expect(interiorWarps(p.zoneId).some((w) => w.id === `${p.interior}.in`), p.label).toBe(true);
    }
  });
});

describe('and where', () => {
  it('knows the crossings', () => {
    expect(hopsBetween('mirevale', 'mirevale')).toBe(0);
    expect(wayTo('mirevale', 'cinderhold')).toMatchObject({ dir: 'e', next: 'mire_route', hops: 2 });
    for (const z of ZONES) expect(hopsBetween('mirevale', z.id), z.id).not.toBeNull();
  });

  it('goes by the road, the door, the person, and out of a hall first', () => {
    const sable = objectiveFor(at({ progression: prog({ flags: WYNN }) }))!.place!;
    const out = legTo(sable, 'mirevale', 0, 6)!;
    expect(out).toMatchObject({ label: 'Mire Route', last: false, hopsLeft: 1 });
    expect(legTo(sable, 'mire_route', -92, 0)).toMatchObject({ label: 'Sable', last: true });
    const heal = healerPlace('mirevale')!;
    const door = legTo(heal, 'mirevale', 0, 6)!;
    expect(door.last).toBe(false);
    const w = interiorWarps('mirevale').find((v) => v.id === 'mirevale.healer.in')!;
    expect([door.x, door.z]).toEqual([w.x, w.z]);
    expect(legTo(heal, 'mirevale', w.toX, w.toZ)).toMatchObject({ label: 'Healer', last: true });
    expect(legTo(sable, 'mirevale', w.toX, w.toZ)).toMatchObject({ label: 'Way out' });
  });

  it('leads round what stands in the way: from the spawn of a zone to every leg target of the first hour', () => {
    const goals: [ZoneId, Place][] = [];
    for (const [flags, level] of [[WYNN, 5], [SABLE, 8], [STONE, 6], [STONE, 12]] as const) {
      for (const zoneId of ['mirevale', 'mire_route'] as const) goals.push([zoneId, objectiveFor(at({ progression: prog({ flags }), inventory: { party: [fit('glimfin', level)] }, zoneId }))!.place!]);
    }
    goals.push(['mirevale', healerPlace('mirevale')!]);
    for (const [zoneId, place] of goals) {
      const s = ZONES.find((z) => z.id === zoneId)!.spawn;
      const leg = legTo(place, zoneId, s.x, s.z)!;
      const f = new PathField(zoneId, leg.x, leg.z);
      const d = f.distance(s.x, s.z);
      expect(d, `${zoneId} to ${leg.label}`).not.toBeNull();
      expect(d! + 4).toBeGreaterThanOrEqual(Math.hypot(leg.x - s.x, leg.z - s.z));
      const way = f.way(s.x, s.z, 3, 200);
      const h = getHeightfield(zoneId);
      for (const [x, z] of way.slice(0, -1)) expect(h.walkable[Math.round((z - h.originZ) / h.step) * h.res + Math.round((x - h.originX) / h.step)]).toBe(1);
      expect(way[way.length - 1]).toEqual([leg.x, leg.z]);
    }
  });
});
