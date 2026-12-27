/** Bringing the colour back (SPEC §3.38): every spot is there to be reached, every name can be had, and a place is whole at the fourth. */
import { describe, expect, it } from 'vitest';
import {
  QUESTS, RECOLOUR, RECOLOUR_FLAG_IDS, RECOLOUR_LAST, RECOLOUR_LIST_FLAG, RECOLOUR_PLACES, circlesFor, colourFlag, colourFriendFlag, colourSpotFlag, flagTitlesOf, flagsOfCall, harvestStateFor, missingLine, placesBack,
  npcIsHere, recolourNext, recolourPlace, recolourProblems, recolourTalk, recolourThings, whereToFind, zone,
} from '../src/index';

const champion = (): Set<string> => new Set(['new_column', RECOLOUR_LIST_FLAG]);

describe('the five places', () => {
  it('have four spots each that can be reached, beside nothing else, and names a Champion can have', () => {
    expect(recolourProblems()).toEqual([]);
    expect(RECOLOUR_PLACES).toHaveLength(5);
  });

  it('are the ones the story leaves grey, and only those', () => {
    const over = new Set(['beat:first_harvest:done']);
    for (const p of RECOLOUR_PLACES) expect(harvestStateFor(p.zoneId, over), p.zoneId).not.toBe('intact');
    expect(harvestStateFor(RECOLOUR_LAST, over)).toBe('harvested');
  });
});

describe('calling them back', () => {
  it('opens a circle a name, and the fourth, whichever it is, makes the place whole', () => {
    for (const p of RECOLOUR_PLACES) for (const order of [[0, 1, 2, 3], [3, 1, 0, 2]]) {
      const flags = champion();
      order.forEach((n, k) => {
        expect(circlesFor(p.zoneId, flags)).toHaveLength(k);
        expect(harvestStateFor(p.zoneId, flags)).toBe(harvestStateFor(p.zoneId, champion()));
        const set = flagsOfCall(p, n, flags);
        expect(set).toEqual(k < 3 ? [colourSpotFlag(p.zoneId, n)] : [colourSpotFlag(p.zoneId, n), colourFlag(p.zoneId)]);
        for (const f of set) { expect(RECOLOUR_FLAG_IDS).toContain(f); flags.add(f); }
      });
      expect(harvestStateFor(p.zoneId, flags)).toBe('intact');
      expect(circlesFor(p.zoneId, flags)).toEqual([]);
    }
  });

  it('shows nothing before the story is over, then what is left to call, then the one that stayed, once', () => {
    const p = recolourPlace('ash_route')!;
    expect(recolourThings('ash_route', new Set(['champion:zeon:beaten']))).toEqual([]);
    const flags = champion(); expect(recolourThings('ash_route', flags)).toHaveLength(4);
    flags.add(colourSpotFlag('ash_route', 2)); expect(recolourThings('ash_route', flags).map((t) => t.id)).toEqual(['colour:ash_route:0', 'colour:ash_route:1', 'colour:ash_route:3']);
    flags.add(colourFlag('ash_route')); expect(recolourThings('ash_route', flags)).toMatchObject([{ kind: 'friend', x: p.friend.x, z: p.friend.z }]);
    flags.add(colourFriendFlag('ash_route')); expect(recolourThings('ash_route', flags)).toEqual([]);
    expect(recolourThings('mirevale', flags)).toEqual([]);
  });

  it('says in plain words what is missing and where it lives', () => {
    expect(missingLine('flampling', 'ash_route')).toBe('This was a Flampling. You need one in your Dex to call it back. Flampling lives on Ash Route by day.');
    expect(whereToFind('glowtent', 'tide_route')).toBe('Glowtent lives on Tide Route after dark.');
    expect(whereToFind('pebblit', 'marrowdig')).toBe('Pebblit lives in Deepcut.');
    expect(whereToFind('caldermole', 'marrowdig')).toBe('Coalette lives on Ash Route, and it grows up to be Caldermole.');
    for (const p of RECOLOUR_PLACES) for (const s of p.spots) expect(missingLine(s.species, p.zoneId).length).toBeLessThanOrEqual(140);
  });
});

describe('from the list to the last place', () => {
  it('has a next step all the way, and ends with Varn', () => {
    const flags = new Set(['new_column']);
    expect(recolourTalk('solenne.bursar_quill', flags)?.sets).toBe(RECOLOUR_LIST_FLAG);
    expect(recolourTalk('solenne.bursar_quill', new Set())).toBeNull();
    flags.add(RECOLOUR_LIST_FLAG);
    // the one that was begun goes first
    flags.add(colourSpotFlag('marrowdig', 0)); expect(recolourNext(flags)).toEqual({ kind: 'place', zoneId: 'marrowdig' });
    for (const p of RECOLOUR_PLACES) { expect(recolourTalk('umbral_observatory.comptroller_varn', flags)).toBeNull(); flags.add(colourFlag(p.zoneId)); }
    expect(placesBack(flags)).toBe(5); expect(recolourNext(flags)?.kind).toBe('varn');
    // she left in Act 3, and is there again for this, and stays
    const varn = zone(RECOLOUR_LAST).npcs.find((n) => n.id === 'umbral_observatory.comptroller_varn')!; const over = new Set([...flags, 'act3_started']);
    expect(npcIsHere(varn, over)).toBe(true); over.delete(colourFlag('tide_route')); expect(npcIsHere(varn, over)).toBe(false);
    flags.add(recolourTalk('umbral_observatory.comptroller_varn', flags)!.sets!);
    expect(recolourNext(flags)).toBeNull(); expect(harvestStateFor(RECOLOUR_LAST, flags)).toBe('intact');
    expect(flagTitlesOf(flags)).toContain('Bringer of Colour');
  });

  it('has a quest for each place that counts its spots, hidden until Quill has given the list', () => {
    for (const p of RECOLOUR_PLACES) {
      const q = QUESTS.find((x) => x.id === p.quest)!;
      expect(q.objectives.map((o) => (o.objective.kind === 'flag' ? o.objective.flag : null))).toEqual([RECOLOUR_LIST_FLAG, ...p.spots.map((_, n) => colourSpotFlag(p.zoneId, n))]);
      expect(q.act).toBe(3); expect(q.giver).toBeNull();
    }
    expect(RECOLOUR.circleM).toBeGreaterThan(RECOLOUR.rangeM);
  });
});
