/**
 * The battle tower's content: the week's draw (five rules, easy ones low, nothing twice on a floor two weeks running, the same for
 * everybody), the keepers (people the world already has, with teams that fit their rule), the bands, the rewards and the title.
 */
import { describe, expect, it } from 'vitest';
import {
  HALL_RULE_TEXT, LEAGUE_HALLS, SPECIES, TOWER, TOWER_CLIMBER_LOOKS, TOWER_FLAG, TOWER_KEEPERS, TOWER_REWARDS, TOWER_RULES, LOOK_VERSIONS, ZONES, flagTitlesOf, interiorNpcs, interiorTrainers, isKnownFlag,
  towerClimberId, towerFoe, towerHall, towerKeeper, towerKeeperId, towerKeeperTeam, towerPool, towerPosition, towerReward, towerRule, towerRuleText, towerWeek, towerWeekEnds,
} from '../src/index';
import type { TowerRule } from '../src/index';

const WEEKS = Array.from({ length: 120 }, (_, i) => 2960 + i);
const FLOORS = [1, 2, 3, 4, 5];
const of = (id: string) => SPECIES.find((s) => s.id === id)!;

describe('the battle tower', () => {
  it('a week runs Monday to Monday, UTC', () => {
    const monday = Date.UTC(2026, 11, 28);
    expect(new Date(monday).getUTCDay()).toBe(1);
    expect(towerWeek(monday)).toBe(towerWeek(monday - 1) + 1);
    expect(towerWeek(monday + 7 * 86_400_000 - 1)).toBe(towerWeek(monday));
    expect(towerWeekEnds(towerWeek(monday))).toBe(monday + 7 * 86_400_000);
  });

  it('five floors of four: the fight after n wins', () => {
    expect([0, 3, 4, 19, 20].map(towerPosition)).toEqual([{ floor: 1, fight: 1 }, { floor: 1, fight: 4 }, { floor: 2, fight: 1 }, { floor: 5, fight: 4 }, { floor: 6, fight: 1 }]);
  });

  it('the week draws five different rules, easy ones on the first two floors, no floor the same two weeks running, never the Champion\'s', () => {
    expect(TOWER_RULES).toHaveLength(11);
    const seen = new Map<number, Set<TowerRule>>();
    for (const w of WEEKS) {
      const rules = FLOORS.map((f) => towerRule(w, f));
      expect(new Set(rules).size, `week ${w}`).toBe(5);
      expect(rules.slice(0, 2).every((r) => ['roots', 'forge', 'tide', 'wind', 'count'].includes(r))).toBe(true);
      expect(rules).not.toContain('hold');
      FLOORS.forEach((f, i) => {
        expect(towerRule(w + 1, f), `week ${w} floor ${f}`).not.toBe(rules[i]);
        (seen.get(f) ?? seen.set(f, new Set()).get(f)!).add(rules[i]!);
      });
      // above the fifth: the six the week has left, then all eleven round
      expect(new Set(Array.from({ length: 11 }, (_, i) => towerRule(w, 6 + i))).size).toBe(11);
      expect(new Set([...rules, ...[6, 7, 8, 9, 10, 11].map((f) => towerRule(w, f))]).size).toBe(11);
    }
    expect(seen.get(5)!.size).toBe(11);
  });

  it('a floor has the league\'s own rule, and says it in the league\'s words (but nobody up here is Kirei)', () => {
    for (const r of TOWER_RULES) {
      expect(towerHall(r).rule).toBe(LEAGUE_HALLS.find((h) => h.hall.rule.kind === r && h.hall.phases === undefined)!.hall.rule);
      expect(towerHall(r).phases).toBeUndefined();
      if (r !== 'echo') expect(towerRuleText(r)).toBe(HALL_RULE_TEXT[r]);
    }
    expect(towerRuleText('echo').rule).toContain('30% more damage');
    expect(towerRuleText('echo').rule).not.toContain('Kirei');
  });

  it('every keeper is somebody the world already has, by name and look, and speaks short', () => {
    const people = new Map(ZONES.flatMap((z) => [...interiorTrainers(z.id), ...interiorNpcs(z.id)]).map((p) => [p.id, p]));
    for (const r of TOWER_RULES) {
      const k = TOWER_KEEPERS[r];
      expect(k.rule).toBe(r);
      expect(people.get(k.person), k.person).toMatchObject({ name: k.name, look: k.look });
      const hall = LEAGUE_HALLS.find((h) => h.hall.rule.kind === r && h.hall.phases === undefined)!.leagueId;
      if (hall.endsWith('_gym')) expect(k.person).toMatch(/\.gym\.t\d$/);
      else expect(k.person).toMatch(/^solenne\.league\./);
      for (const line of [k.pre, k.post]) {
        expect(line.length, line).toBeLessThanOrEqual(140);
        expect(line).not.toMatch(/\u2014|!/);
      }
    }
    expect(new Set(TOWER_RULES.map((r) => TOWER_KEEPERS[r].name)).size).toBe(11);
  });

  it('a keeper\'s three fit the rule, and are the same for everybody that week', () => {
    const fits: Partial<Record<TowerRule, (types: readonly string[]) => boolean>> = {
      roots: (t) => t.includes('Grass'), forge: (t) => t.includes('Fire'), tide: (t) => t.includes('Water'), dark: (t) => t.includes('Ghost') || t.includes('Dark'),
      wall: (t) => t.includes('Rock') || t.includes('Steel'), wind: (t) => t.includes('Flying') || t.includes('Dragon'),
    };
    const teams = new Set<string>();
    for (const w of WEEKS) for (const f of [...FLOORS, 6, 9]) {
      const team = towerKeeperTeam(w, f);
      expect(team).toEqual(towerKeeperTeam(w, f));
      expect(new Set(team).size).toBe(TOWER.teamSize);
      const rule = towerRule(w, f);
      const types = team.map((id) => of(id).types as readonly string[]);
      expect(team.every((id) => !of(id).legendary && of(id).evolution === null)).toBe(true);
      const fit = fits[rule];
      if (fit !== undefined) expect(types.every(fit), `${rule}: ${team.join(' ')}`).toBe(true);
      if (rule === 'echo') expect(types[0]!.some((t) => types.every((x) => x.includes(t))), team.join(' ')).toBe(true);
      if (rule === 'coils') expect(types[2]).toContain('Electric');
      if (rule === 'anvil') expect(types[2]).toContain('Steel');
      teams.add(team.join());
    }
    expect(teams.size).toBeGreaterThan(100);
  });

  it('the floors\' bands climb and are wide enough; the bands the arena and the daily draw from stand apart', () => {
    const mean = (ids: readonly string[]): number => ids.reduce((n, id) => n + of(id).baseHp + of(id).baseAtk + of(id).baseDef + of(id).baseSpd, 0) / ids.length;
    expect(TOWER.floorPools).toHaveLength(TOWER.floors + 1);
    TOWER.floorPools.forEach((p, i) => {
      expect(p.length).toBeGreaterThanOrEqual(12);
      if (i > 0) expect(mean(p)).toBeGreaterThan(mean(TOWER.floorPools[i - 1]!));
    });
    expect(towerPool(99)).toBe(towerPool(6));
    expect(TOWER.pools).toHaveLength(4);
  });

  it('five floors pay, nothing above them does', () => {
    expect(TOWER_REWARDS.map((r) => r.money)).toEqual([2_000, 3_000, 4_000, 5_000, 6_000]);
    expect(TOWER_REWARDS.map((r) => r.items)).toEqual([{ rarecandy: 1 }, { max_revive: 1 }, { rarecandy: 1 }, { max_revive: 1 }, { big_nugget: 1, rarecandy: 1 }]);
    expect([0, 1, 5, 6, 50].map((f) => towerReward(f)?.money ?? null)).toEqual([null, 2_000, 6_000, null, null]);
    expect(isKnownFlag(TOWER_FLAG)).toBe(true);
    expect(flagTitlesOf([TOWER_FLAG])).toEqual(['Five Floors Up']);
  });

  it('who stands there can be read from the id alone', () => {
    for (const r of TOWER_RULES) expect(towerFoe(towerKeeperId(r))).toMatchObject({ name: TOWER_KEEPERS[r].name, look: TOWER_KEEPERS[r].look });
    const looks = new Set(TOWER_CLIMBER_LOOKS.map((_, i) => towerFoe(towerClimberId(i))!.look));
    expect(looks.size).toBe(TOWER_CLIMBER_LOOKS.length);
    for (const l of looks) {
      const [base, v] = l.split(':v');
      expect(Number(v), l).toBeLessThanOrEqual(LOOK_VERSIONS[base!]!);
    }
    // a fight from before the keepers, in somebody's history
    expect(towerFoe('tower.challenger')).toMatchObject({ name: 'Climber', keeper: null });
    expect(towerFoe('tower.keeper.nobody')).toBeNull();
    expect(towerFoe('zeon')).toBeNull();
    expect(towerKeeper(WEEKS[0]!, 1)).toBe(TOWER_KEEPERS[towerRule(WEEKS[0]!, 1)]);
  });
});
