/** What a won league rematch pays (SPEC §3.3): in full once a week per trainer, on the battle tower's Monday clock, and less for practice after that. */
import { LEAGUE, LEAGUE_REMATCH_COOLDOWN_DAYS, LEAGUE_REMATCH_PRACTICE_MULTIPLIER, LEAGUE_REMATCH_REWARD_MULTIPLIER } from './data/league';
import { towerWeek } from './data/tower';

/** `last`: when this trainer was last beaten again (ms), null: never. The server pays by it, the client says it before the fight. */
export function leagueRematchPay(leagueId: string, last: number | null, now: number): { readonly money: number; readonly practice: boolean } {
  const practice = last !== null && towerWeek(last) === towerWeek(now);
  const first = LEAGUE.find((l) => l.id === leagueId)!.reward;
  return { money: Math.round(first * (practice ? LEAGUE_REMATCH_PRACTICE_MULTIPLIER : LEAGUE_REMATCH_REWARD_MULTIPLIER)), practice };
}

/** They were beaten less than a day ago and take no rematch yet. */
export const leagueRests = (last: number | null, now: number): boolean => last !== null && now - last < LEAGUE_REMATCH_COOLDOWN_DAYS * 86_400_000;
