/**
 * Majin vs Tenjin seasons: each ranked season (seasons.ts) a trainer may side with the Majin (what refuses to be
 * unmade) or the Tenjin (what knows it is held). Once chosen, the side holds for the season. A ranked win, a raid
 * cleared and a mission claimed earn the trainer's side points; the side with more points when the season closes holds
 * the sky over Solenne all the next season, and the Chronicle records it. Nothing here gates the story or changes a
 * battle.
 */

export const FACTIONS = ['majin', 'tenjin'] as const;
export type Faction = (typeof FACTIONS)[number];

export const FACTION_LABELS: Readonly<Record<Faction, { readonly name: string; readonly motto: string; readonly creed: string }>> = Object.freeze({
  majin: {
    name: 'Majin',
    motto: 'We never give up!',
    creed: 'An Ewamon takes its Majin Form when it is losing and refuses to give up. Join this side if you fight hardest when things go wrong.',
  },
  tenjin: {
    name: 'Tenjin',
    motto: "We're stronger together!",
    creed: 'An Ewamon takes its Tenjin Form when it is still strong and trusts its trainer. Join this side if you and your team trust each other.',
  },
});

/** Points a deed earns the trainer's side. */
export const FACTION_POINTS = { rankedWin: 3, raidClear: 2, mission: 1 } as const;

/** The zone whose sky the last season's winning side holds. */
export const FACTION_SKY_ZONE = 'solenne';

/** The winning side of a season's totals; null on a tie (or nobody earned anything). */
export function factionWinner(points: Readonly<Record<Faction, number>>): Faction | null {
  if (points.majin === points.tenjin) return null;
  return points.majin > points.tenjin ? 'majin' : 'tenjin';
}

/** The Chronicle's entry for a closed season. */
export function chronicleLine(season: number, winner: Faction | null, points: Readonly<Record<Faction, number>>): string {
  if (winner === null) {
    return points.majin === 0
      ? `Season ${season}: nobody earned any points, so the sky over Solenne did not change.`
      : `Season ${season}: the Majin and the Tenjin both ended with ${points.majin} points, so the sky over Solenne did not change.`;
  }
  const loser: Faction = winner === 'majin' ? 'tenjin' : 'majin';
  const how =
    winner === 'majin'
      ? 'The sky over Solenne turned red for the whole next season.'
      : 'The sky over Solenne turned gold for the whole next season.';
  return `Season ${season}: the ${FACTION_LABELS[winner].name} won, ${points[winner]} to ${points[loser]}. ${how}`;
}
