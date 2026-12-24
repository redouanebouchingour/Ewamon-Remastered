/** What to bring against a team (`counter.ts`): the tip after losing names something a player can really go and get. */
import { describe, expect, it } from 'vitest';
import { LEAGUE, ZONES, bestAttack, encounterTableFor, hardHits, wildAnswer } from '../src/index';
import { SPECIES } from '../src/data/species';
import { MOVES } from '../src/data/moves';

const gyms = LEAGUE.filter((l) => l.stage === 'gym');

describe('the answer to a team', () => {
  it('every gym has one in the grass a player at that badge can reach, with the move already learned', () => {
    gyms.forEach((l, i) => {
      const badges = gyms.slice(0, i).map((g) => g.badge!);
      const open = ZONES.filter((z) => z.kind !== 'wild' && (z.gate === null || badges.includes(z.gate as never))).map((z) => z.id);
      const a = wildAnswer(l.team, open)!;
      expect(a, l.id).not.toBeNull();
      expect(hardHits(a.type, l.team) * 2, l.id).toBeGreaterThanOrEqual(l.team.length);
      const slots = encounterTableFor(a.zoneId)!.slots.filter((s) => s.species === a.species && s.medium !== 'water');
      expect(slots.length, `${l.id}: ${a.species} in ${a.zoneId}`).toBeGreaterThan(0);
      const known = SPECIES.find((s) => s.id === a.species)!.learnableMoves.filter((m) => m.level <= Math.max(...slots.map((s) => s.levelMin)));
      expect(known.some((m) => MOVES.find((v) => v.id === m.move)?.type === a.type), l.id).toBe(true);
    });
  });

  it('keeps to the zones and the level it is given, and has no answer rather than a poor one', () => {
    const zia = LEAGUE.find((l) => l.id === 'volt_gym')!;
    expect(wildAnswer(zia.team, [])).toBeNull();
    expect(wildAnswer(zia.team, ['tide_route'])).toMatchObject({ type: 'Ground', zoneId: 'tide_route' });
    expect(bestAttack(['Tackle', 'Growl'], zia.team)).toBeNull();
  });
});
