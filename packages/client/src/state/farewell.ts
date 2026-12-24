/**
 * What the game says when somebody stops (`farewellStore.ts`, on the log-in page after "Log out"): where their team camps, and the one thing that will be waiting.
 * Nothing to click, nothing that is lost by staying away.
 */
import { zone as zoneDef } from '@ewa/content';
import type { ZoneId } from '@ewa/content';
import type { DaycareView } from '@ewa/protocol';
import { zoneName } from '../data/content';
import { eggReady, restingEgg, whenText } from './nightEgg';

export function farewellLines(zoneId: ZoneId | null, view: DaycareView | null, now: number): string[] {
  const out: string[] = [];
  if (zoneId !== null) out.push(zoneDef(zoneId).encounterTable !== null ? `Your team makes camp on ${zoneName(zoneId)}. Whoever comes by can rest at your fire.` : `Your place in ${zoneName(zoneId)} is kept.`);
  const egg = restingEgg(view);
  if (egg !== null) out.push(eggReady(egg, now) ? 'Your egg has rested long enough. It waits for you to open it.' : `Your egg hatches ${whenText(Date.parse(egg.readyAt), now)}. It waits for you.`);
  return out;
}
