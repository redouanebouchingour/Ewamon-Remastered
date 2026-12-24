/** The halls' rules (`data/halls.ts`): one per league trainer, its words exact, its phases the creatures he really sends. */
import { describe, expect, it } from 'vitest';
import { HALL_RULE_TEXT, LEAGUE, LEAGUE_HALLS, LEAGUE_REMATCH, leagueHall } from '../src/index';

describe('hall rules', () => {
  it('every league trainer has one, and nobody else', () => {
    expect(LEAGUE_HALLS.map((h) => h.leagueId)).toEqual(LEAGUE.map((l) => l.id));
    expect(leagueHall('sable_tide')).toBeNull();
  });

  it('eleven different rules on the climb, and the Champion\'s room gives them back', () => {
    const own = LEAGUE_HALLS.slice(0, -1).map((h) => h.hall.rule.kind);
    expect(new Set(own).size).toBe(own.length);
    const zeon = LEAGUE_HALLS.at(-1)!.hall.phases!;
    expect(zeon.slice(0, -1).every((p) => own.includes(p.rule.kind))).toBe(true);
    expect(zeon.at(-1)!.rule.kind).toBe('hold');
  });

  it('the Champion sends out the creatures his room is written for, in both of his fights', () => {
    const species = new Set(leagueHall('zeon')!.hall.phases!.map((p) => p.species));
    for (const team of [LEAGUE.find((l) => l.id === 'zeon')!.team, LEAGUE_REMATCH.find((l) => l.leagueId === 'zeon')!.team]) expect(new Set(team.map((m) => m.species))).toEqual(species);
    expect(leagueHall('zeon')!.hall.phases!.map((p) => p.species)).toEqual(LEAGUE.find((l) => l.id === 'zeon')!.team.map((m) => m.species));
  });

  it('the words hold the numbers', () => {
    const text = (k: keyof typeof HALL_RULE_TEXT): string => HALL_RULE_TEXT[k].rule;
    for (const { rule } of [...LEAGUE_HALLS.map((h) => h.hall), ...leagueHall('zeon')!.hall.phases!]) {
      const t = text(rule.kind);
      const says = (...parts: string[]): void => { for (const p of parts) expect(t, rule.kind).toContain(p); };
      switch (rule.kind) {
        case 'roots': says(`${rule.after}nd turn`, `1/${rule.den}`); break;
        case 'forge': says(`At ${rule.heat} `, `for ${rule.turns} turns`); break;
        case 'tide': says(`after ${rule.ebb} turns`, `stays for ${rule.flood}`); break;
        case 'coils': says(`every ${rule.every}rd turn`, `${rule.pct - 100}% more`); break;
        case 'wall': says(`${rule.courses} courses`, `${rule.pct}%`); break;
        case 'dark': says('Two turns of light, two turns of dark'); expect([rule.lit, rule.dark]).toEqual([2, 2]); break;
        case 'anvil': says(`+${rule.cap}`); break;
        case 'wind': says(`${rule.pct - 100}% faster`, `every ${rule.every} turns`); break;
        case 'ledger': says(`${100 - rule.pct}% less`); break;
        case 'count': says(`1/${rule.den}`); break;
        case 'echo': says(`${rule.pct - 100}% more`); break;
        case 'hold': says('1 HP, once'); break;
      }
    }
  });

  it('short enough to read in a fight', () => {
    for (const h of LEAGUE_HALLS) {
      expect(h.name.length, h.leagueId).toBeLessThanOrEqual(32);
      expect(h.rule.length, h.leagueId).toBeLessThanOrEqual(170);
      expect(h.say.length, h.leagueId).toBeLessThanOrEqual(140);
      expect(`${h.name}${h.rule}${h.say}`).not.toMatch(/\u2014/);
    }
  });
});
