/**
 * Phase D14 — post-game content: one `LEAGUE_REMATCH` row per league trainer (Lv 58–75, a ladder from Mira to Zeon, reward ×1.5, no legendary
 * the original team lacks), the battle tower's pools (non-legendary finals, big enough for distinct teams) and set
 * rewards, and the Tower Attendant in Solenne's league hall foyer. Nothing post-game gates the story: rematches and
 * the tower read `champion:zeon:beaten` and set only server bookkeeping (`league:<id>:rematchAt`, the streak table).
 */
import { describe, expect, it } from 'vitest';
import {
  LEAGUE,
  LEAGUE_REMATCH,
  LEAGUE_REMATCH_LEVELS,
  LEGENDARY_IDS,
  MYTHICAL_IDS,
  POSTGAME_FLAG,
  QUESTS,
  SPECIES,
  STORY,
  TOWER,
  interiorNpcs,
  leagueRematchFlag,
  towerSetReward,
  towerTier,
} from '../src/index';

describe('D14 post-game content', () => {
  it('LEAGUE_REMATCH: one row per league trainer, a ladder from where the title falls to Lv 75, reward ×1.5, legendaries only from the original team', () => {
    expect(LEAGUE_REMATCH.map((r) => r.leagueId).sort()).toEqual(LEAGUE.map((l) => l.id).sort());
    const legendary = new Set([...LEGENDARY_IDS, ...MYTHICAL_IDS]);
    for (const r of LEAGUE_REMATCH) {
      const lt = LEAGUE.find((l) => l.id === r.leagueId)!;
      expect(r.reward).toBe(Math.round(lt.reward * 1.5));
      expect(r.pre.length).toBeGreaterThan(0);
      expect(r.post.length).toBeGreaterThan(0);
      for (const m of r.team) {
        expect(m.level).toBeGreaterThanOrEqual(LEAGUE_REMATCH_LEVELS.min);
        expect(m.level).toBeLessThanOrEqual(LEAGUE_REMATCH_LEVELS.max);
        if (legendary.has(m.species)) expect(lt.team.map((o) => o.species)).toContain(m.species);
      }
    }
    // no step of the ladder is more than two levels over the last one, and the first is within reach of a new Champion
    const tops = LEAGUE.map((l) => Math.max(...LEAGUE_REMATCH.find((r) => r.leagueId === l.id)!.team.map((m) => m.level)));
    expect(tops[0]).toBeLessThanOrEqual(62);
    expect(tops[tops.length - 1]).toBe(LEAGUE_REMATCH_LEVELS.max);
    tops.slice(1).forEach((t, i) => expect(t - tops[i]!, LEAGUE[i + 1]!.id).toBeLessThanOrEqual(2));
  });

  it('post-game flags never gate the story: no beat needs the rematch flags, and a quest that does asks for the title first; the champion flag gates only post-game', () => {
    const rematchFlags = new Set(LEAGUE.map((l) => leagueRematchFlag(l.id)));
    for (const b of STORY) for (const f of b.need) expect(rematchFlags.has(f)).toBe(false);
    for (const q of QUESTS) {
      const flags = q.objectives.flatMap((o) => (o.objective.kind === 'flag' ? [o.objective.flag] : []));
      if (flags.some((f) => rematchFlags.has(f))) expect(flags[0], q.id).toBe(POSTGAME_FLAG);
    }
    expect(POSTGAME_FLAG).toBe('champion:zeon:beaten');
  });

  it('the tower: pools of non-legendary fully evolved species per tier; rewards grow per set; the attendant stands in the league hall', () => {
    for (const pool of TOWER.pools) {
      expect(pool.length).toBeGreaterThanOrEqual(TOWER.teamSize * 2);
      for (const id of pool) {
        const sp = SPECIES.find((s) => s.id === id)!;
        expect(sp.legendary).toBe(false);
        expect(sp.evolution).toBeNull();
      }
    }
    expect([0, 6, 7, 13, 14, 21, 99].map(towerTier)).toEqual([0, 0, 1, 1, 2, 3, 3]);
    expect(towerSetReward(1)).toEqual({ money: 2500, items: { rarecandy: 1 } });
    expect(towerSetReward(2).money).toBeGreaterThan(towerSetReward(1).money);
    expect(towerSetReward(100).money).toBe(15_000);
    const npc = interiorNpcs('solenne').find((n) => n.id === TOWER.attendantId);
    expect(npc?.role).toBe('tower');
    expect(npc?.interior).toBe('solenne.league');
  });
});
