/** A won rematch pays in full once a week per trainer, on the tower's Monday clock, and a third of that for practice (rematchPay.ts). */
import { describe, expect, it } from 'vitest';
import { LEAGUE, leagueRematch, leagueRematchPay, leagueRests, towerWeek, towerWeekEnds } from '../src/index';

const DAY = 86_400_000;
const MONDAY = towerWeekEnds(towerWeek(Date.UTC(2026, 11, 25)));

describe('what a rematch pays', () => {
  it('in full the first time, a third for the rest of the week, in full again on Monday, for every one of the twelve', () => {
    for (const l of LEAGUE) {
      const full = leagueRematch(l.id).reward;
      expect(leagueRematchPay(l.id, null, MONDAY)).toEqual({ money: full, practice: false });
      const again = leagueRematchPay(l.id, MONDAY, MONDAY + DAY);
      expect(again.practice).toBe(true);
      expect(Math.abs(again.money * 3 - full)).toBeLessThanOrEqual(3);
      expect(leagueRematchPay(l.id, MONDAY, MONDAY + 7 * DAY).money).toBe(full);
      // Sunday night and Monday morning are two weeks
      expect(leagueRematchPay(l.id, MONDAY - 1, MONDAY).money).toBe(full);
    }
    expect([leagueRests(null, MONDAY), leagueRests(MONDAY, MONDAY + DAY - 1), leagueRests(MONDAY, MONDAY + DAY)]).toEqual([false, true, false]);
  });
});
