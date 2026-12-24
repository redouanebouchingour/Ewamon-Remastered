/**
 * How the world teaches a team (core `TeamExp`): the standing bench learns three quarters of what a participant does, and whoever is
 * below the beaten creature learns faster. Chosen with `pnpm --filter @ewa/server sim:climb` (.design/first-hour.md).
 *
 * Only where a player and the world meet: wild, trainer and league battles. Between players it would be a way to feed a
 * second account, and copies (the tower, the arena, dreams, camps) learn nothing at all.
 */
import type { BattleFormat, TeamExp } from '@ewa/core';

export const TEAM_EXP: TeamExp = { bench: 75, catchUp: 40, catchUpMax: 400 };

export function teamExpFor(format: BattleFormat, noExp: boolean): TeamExp | undefined {
  return !noExp && (format === 'wild' || format === 'trainer' || format === 'league') ? TEAM_EXP : undefined;
}
