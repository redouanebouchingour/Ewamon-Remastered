/** The night line of Stormrook (SPEC §3.33): the count is Zia's, the shortest way round is not the nearest lamp first, and the story takes its steps in order. */
import { describe, expect, it } from 'vitest';
import {
  LINE, LINE_FLAGS, LINE_POSTS, QUESTS, TOWNSFOLK, flagTitlesOf, leagueHall, lineBest, lineCount, lineHomes, lineLength, lineNext, linePost, lineProblems, lineRefusal, lineTalk, lineValid, lineWhole, zone,
} from '../src/index';

const F = LINE_FLAGS;

describe('the posts', () => {
  it('stand where somebody can reach them, and one reel is enough', () => {
    expect(lineProblems()).toEqual([]);
    expect(LINE_POSTS.filter((p) => p.coil)).toHaveLength(4);
    expect(lineHomes()).toHaveLength(5);
  });

  it('are not where people stand', () => {
    for (const p of LINE_POSTS) for (const n of zone('stormrook').npcs) expect(Math.hypot(p.x - n.x, p.z - n.z), `${p.id} ${n.id}`).toBeGreaterThan(1.2);
  });
});

describe('the count', () => {
  it('is Zia\'s: two, and the third is a coil', () => {
    const rule = leagueHall('volt_gym')!.hall.rule;
    if (rule.kind !== 'coils') throw new Error('Zia has another rule: the line must teach that one');
    expect(LINE.carry).toBe(rule.every - 1);
    expect(lineCount([])).toBe(0);
    expect(lineCount(['well', 'gymwest'])).toBe(2);
    expect(lineRefusal(['well', 'gymwest'], 'gate')).toBe('coil');
    expect(lineRefusal(['well', 'gymwest'], 'dial')).toBeNull();
    expect(lineCount(['well', 'gymwest', 'dial'])).toBe(0);
    // a coil sooner is allowed, and wasted
    expect(lineRefusal(['gymwest'], 'dial')).toBeNull();
  });

  it('takes each post once, hangs so far and no further, and ends with the reel', () => {
    expect(lineRefusal(['west'], 'west')).toBe('tied');
    expect(lineRefusal([], 'nothing')).toBe('tied');
    expect(lineRefusal([], 'yard')).toBe('far');
    expect(lineLength(['gymwest', 'dial'])).toBeCloseTo(Math.hypot(14.6, 25.4) + Math.hypot(18, 2), 5);
    // the long way round: twelve posts, and the reel is out one lamp short
    const long = ['gymwest', 'gymeast', 'north', 'east', 'span', 'meter', 'shop', 'lane', 'well', 'dial', 'west'];
    expect(lineValid(long)).toBe(true);
    expect(lineRefusal(long, 'south')).toBe('short');
  });
});

describe('the shortest line', () => {
  it('lights all five, keeps the rule, and is a good deal shorter than the nearest lamp first', () => {
    const best = lineBest();
    expect(lineWhole(best.path)).toBe(true);
    expect(lineValid(best.path)).toBe(true);
    expect(lineValid([...best.path].reverse())).toBe(false);
    let path: string[] = [];
    while (!lineWhole(path)) {
      const at = path.length === 0 ? LINE.start : linePost(path.at(-1)!)!; const near = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z);
      const can = LINE_POSTS.filter((p) => lineRefusal(path, p.id) === null).sort(near);
      path = [...path, (can.find((p) => p.home !== null) ?? can[0]!).id];
    }
    expect(lineLength(path)).toBeGreaterThan(best.m * 1.15);
    expect(LINE.tamM).toBeGreaterThan(best.m);
    expect(LINE.tamM).toBeLessThan(best.m * 1.05);
  });
});

describe('the story', () => {
  it('goes the child, Dov Marrat, the drum, the meter-reader', () => {
    const flags = new Set<string>(); const seen: (string | null)[] = [];
    for (let i = 0; i < 9; i++) {
      const next = lineNext(flags);
      if (next === null) break;
      seen.push(next.npc);
      if (next.npc !== null) expect(lineTalk(next.npc, flags)?.sets).toBe(next.flag);
      flags.add(next.flag);
    }
    expect(seen).toEqual(['stormrook.child', 'stormrook.linekeeper', null, 'stormrook.meter_reader']);
    // and then the child and Tam, once each
    for (const npc of ['stormrook.child', 'galvan_route.lineman']) { const t = lineTalk(npc, flags)!; expect(t.sets).not.toBeNull(); flags.add(t.sets!); expect(lineTalk(npc, flags)).toBeNull(); }
  });

  it('says the numbers the server uses', () => {
    const said = JSON.stringify(lineTalk('stormrook.linekeeper', new Set([F.dark])));
    expect(said).toContain('Three hundred metres'); expect(LINE.reelM).toBe(300);
    expect(said).toContain('gets past two posts');
  });

  it('is told by a quest that gates nothing, by a title, and in the street', () => {
    const q = QUESTS.find((x) => x.id === 'q20_night_line')!;
    expect(q.objectives.flatMap((o) => (o.objective.kind === 'flag' ? [o.objective.flag] : []))).toEqual([F.dark, F.reel, F.strung, F.lit]);
    expect(QUESTS.some((x) => x.requires.includes(q.id))).toBe(false);
    expect(flagTitlesOf(new Set([F.lit, F.tam]))).toEqual(['Night Linesman', 'One, Two, Coil']);
    expect(TOWNSFOLK.filter((t) => t.zoneId === 'stormrook' && JSON.stringify(t.since ?? '').includes(F.lit)).length).toBeGreaterThan(1);
  });
});
