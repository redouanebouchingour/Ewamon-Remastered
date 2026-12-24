/** The bells of Skyrend (SPEC §3.26): the layer holds, the wind is the hall's, the story takes its steps in order, and the words are true. */
import { describe, expect, it } from 'vitest';
import {
  ALL_BELLS, GREAT_BELL, QUESTS, ROUND, ROUND_BELLS, ROUND_FLAGS, ROUND_SPINNER, bellDistance, bellY, bellsLeft, encounterTable, flagTitlesOf, getHeightfield, interiorNpcs, isWalkable,
  lampGuests, leagueHall, roundFloor, roundMode, roundNext, roundProblems, roundTalk, roundWind, sampleHeight, withWind, zone,
} from '../src/index';

const F = ROUND_FLAGS;

describe('the layer', () => {
  it('has eight bells where a flier can reach them, a perch to stand on, and lines that fit', () => {
    expect(roundProblems()).toEqual([]);
    expect(ALL_BELLS).toHaveLength(8);
    const h = getHeightfield('skyrend');
    expect(isWalkable(h, ROUND.perch.x, ROUND.perch.z)).toBe(true);
    // by the roost-keeper, who lends the bird
    const keeper = zone('skyrend').npcs.find((n) => n.id === 'skyrend.roost_keeper')!;
    expect(Math.hypot(keeper.x - ROUND.perch.x, keeper.z - ROUND.perch.z)).toBeLessThan(8);
  });

  it('lets nobody fly through a roof', () => {
    const h = getHeightfield('skyrend');
    const g = sampleHeight(h, 0, -32);
    expect(roundFloor('skyrend', 0, -32, g)).toBeGreaterThan(g + 8);
    expect(roundFloor('skyrend', -45, 5, 1)).toBe(1);
  });
});

describe('the wind', () => {
  it('is the wind of the hall: half as fast again, behind you first, and it swings round', () => {
    const rule = leagueHall('draco_gym')!.hall.rule;
    if (rule.kind !== 'wind') throw new Error('Sylvane has another rule: the round must teach that one');
    expect(rule.pct).toBe(150);
    // off the Ascent, which lies east
    expect(zone('skyrend').links.e).toBe('ascent_route');
    expect(roundWind(0)).toBe(-1);
    expect(roundWind(ROUND.swingMs - 1)).toBe(-1);
    expect(roundWind(ROUND.swingMs)).toBe(1);
    expect(roundWind(2 * ROUND.swingMs)).toBe(-1);
  });

  it('carries whoever goes within 60 degrees of it', () => {
    expect(withWind(0, -1, 0)).toBe(true);
    expect(withWind(0, -1, 1.7)).toBe(true);
    expect(withWind(0, -1, 1.8)).toBe(false);
    expect(withWind(0, 0, 1)).toBe(false);
    expect(withWind(0, 1, 0)).toBe(false);
    expect(withWind(ROUND.swingMs + 1, 1, 0)).toBe(true);
    expect(withWind(0, 0, 0)).toBe(false);
  });
});

describe('the bells', () => {
  it('ring for whoever passes near, between two messages too', () => {
    const b = ROUND_BELLS[0]!;
    const y = bellY(b);
    expect(bellDistance(b, b.x - 20, y, b.z, b.x + 20, y, b.z)).toBeCloseTo(0);
    expect(bellDistance(b, b.x - 20, y + 6, b.z, b.x + 20, y + 6, b.z)).toBeCloseTo(6);
    expect(bellDistance(b, b.x + 3, y, b.z + 4, b.x + 3, y, b.z + 4)).toBeCloseTo(5);
  });

  it('ring in any order, the great one last', () => {
    expect(bellsLeft(new Set())).toHaveLength(7);
    expect(bellsLeft(new Set(['ridge']))).toHaveLength(6);
    expect(bellsLeft(new Set(['great']))).toHaveLength(7);
    const seven = new Set(ROUND_BELLS.map((b) => b.id));
    expect(bellsLeft(seven)).toEqual([GREAT_BELL]);
    seven.add('great');
    expect(bellsLeft(seven)).toEqual([]);
  });
});

describe('the story', () => {
  it('goes Rowan, Ottla, the perch, the astronomer, the perch', () => {
    const flags = new Set<string>();
    const seen: (string | null)[] = [];
    for (let i = 0; i < 9; i++) {
      const next = roundNext(flags);
      if (next === null) break;
      seen.push(next.npc);
      if (next.npc !== null) expect(roundTalk(next.npc, flags)?.sets).toBe(next.flag);
      flags.add(next.flag);
    }
    expect(seen).toEqual(['skyrend.shrinekeeper', ROUND_SPINNER, null, 'skyrend.astronomer', null]);
    expect(flags.has(F.lamps)).toBe(true);
    expect(roundTalk('skyrend.shrinekeeper', flags)).toBeNull();
  });

  it('gives nobody a bird before the socks are known, and no clock before the oil', () => {
    expect(roundMode(new Set())).toBe('none');
    expect(roundMode(new Set([F.book]))).toBe('none');
    expect(roundMode(new Set([F.book, F.wool]))).toBe('socks');
    expect(roundMode(new Set([F.book, F.wool, F.bells]))).toBe('socks');
    expect(roundMode(new Set([F.book, F.wool, F.bells, F.oil]))).toBe('clock');
  });

  it('has a word from Ottla at every point, and only one of them is a step', () => {
    const steps = [F.book, F.wool, F.bells, F.oil, F.lamps];
    for (let i = 0; i <= steps.length; i++) {
      const t = roundTalk(ROUND_SPINNER, new Set(steps.slice(0, i)));
      expect(t).not.toBeNull();
      expect(t!.sets).toBe(i === 1 ? F.wool : null);
    }
    expect(interiorNpcs('skyrend').filter((n) => n.id === ROUND_SPINNER)).toHaveLength(1);
  });

  it('is told by a quest that asks for exactly these steps and gates nothing', () => {
    const q = QUESTS.find((x) => x.id === 'q18_eight_bells')!;
    expect(q.objectives.flatMap((o) => (o.objective.kind === 'flag' ? [o.objective.flag] : []))).toEqual([F.book, F.wool, F.bells, F.oil, F.lamps]);
    expect(QUESTS.some((x) => x.requires.includes('q18_eight_bells'))).toBe(false);
  });

  it('says the numbers the server uses', () => {
    const said = JSON.stringify([zone('skyrend').npcs, roundTalk('skyrend.astronomer', new Set([F.bells]))]);
    expect(ROUND.keeperMs).toBe(41_000);
    expect(said).toContain('Forty-one seconds');
    expect(ROUND.wickMs).toBe(150_000);
    expect(said).toContain('two and a half minutes');
    expect(ROUND.swingMs).toBe(7000);
    expect(said).toContain('every seven seconds');
  });
});

describe('what the lamps bring', () => {
  it('is a serpyre, at the levels it has on the Ascent, for whoever lit them', () => {
    expect(lampGuests('skyrend', new Set())).toEqual([]);
    expect(lampGuests('ascent_route', new Set([F.lamps]))).toEqual([]);
    const [guest] = lampGuests('skyrend', new Set([F.lamps]));
    const home = encounterTable('enc_ascent_route').slots.find((s) => s.species === 'serpyre')!;
    expect(guest).toMatchObject({ species: 'serpyre', levelMin: home.levelMin, levelMax: home.levelMax });
  });

  it('is a title too', () => {
    expect(flagTitlesOf([])).toEqual([]);
    expect(flagTitlesOf(new Set([F.lamps, F.downwind]))).toEqual(['Bellringer', 'Downwind']);
  });
});
