/**
 * One roaming legendary per season (GET /legends): read once per screen. `roamerLines` turns it into what the Dex says
 * about a species: who caught it first in which seasons, and where this trainer's own trail of it leads this season.
 */
import { ROAMER_TRAIL } from '@ewa/content';
import type { LegendsView } from '@ewa/protocol';
import { zoneName } from './content';

export function roamerLines(view: LegendsView, speciesId: string, speciesName: string): string[] {
  const out: string[] = [];
  if (view.species === speciesId && view.zoneId !== null) {
    const found = view.mine?.found ?? 0;
    out.push(`Season ${view.season}: ${speciesName} is about. Its tracks are on ${zoneName(view.zoneId)}${found > 0 ? `, and you have read ${found} of ${ROAMER_TRAIL.tracks}` : ''}.${(view.mine?.hpPct ?? 100) < 100 ? ' It is still hurt from last time.' : ''}`);
    if (view.caught === null) out.push('Nobody has caught it this season. The first one is remembered here.');
  } else if (view.species === speciesId && view.mine?.caught === true) out.push(`Season ${view.season}: you caught ${speciesName}. It leaves no more tracks for you until the next one.`);
  for (const c of view.past) {
    if (c.species === speciesId) out.push(`Season ${c.season}: first caught by ${c.username}.`);
  }
  return out;
}
