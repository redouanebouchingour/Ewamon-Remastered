/**
 * The Giant Den on the client: the one module that reads content's den API (the chamber floor ids, the chamber names),
 * so the screen, the in-run overlays and the scene share one set of names. Pure; nothing here touches the session.
 */
import { DEN_CHAMBER_NAMES, GIANT_DEN, isDenZoneId, parseDenZoneId } from '@ewa/content';
import { isDreamZone } from './dreamrift';

/** True for a den chamber floor's zone id (`den_<key>_<chamber>`); safe on any string. */
export function isDenZone(id: string | null | undefined): boolean {
  return typeof id === 'string' && isDenZoneId(id);
}

/** A generated floor outside the world: a dream floor or a den chamber (no warps out, no banner, no fishing). */
export function isRunFloor(id: string | null | undefined): boolean {
  return isDreamZone(id) || isDenZone(id);
}

/** The chamber (0..3) a den zone id names, else null. */
export function denChamberOf(id: string | null | undefined): number | null {
  if (!isDenZone(id)) return null;
  return parseDenZoneId(id as string)?.chamber ?? null;
}

/** "The Outer Den" .. "The Legend's Hollow". */
export function chamberName(chamber: number): string {
  return DEN_CHAMBER_NAMES[Math.max(0, Math.min(DEN_CHAMBER_NAMES.length - 1, chamber))]!;
}

/** A den chamber's zone id as its name ("The Middle Den"), else null (the minimap's label, the zone chip). */
export function denFloorName(id: string | null | undefined): string | null {
  const c = denChamberOf(id);
  return c === null ? null : chamberName(c);
}

/** "Chamber 2 of 4" (the legend's: "The legend"). */
export function chamberLabel(chamber: number): string {
  return chamber >= DEN_CHAMBER_NAMES.length - 1 ? 'The legend' : `Chamber ${chamber + 1} of ${DEN_CHAMBER_NAMES.length}`;
}

/** What waits on the way down to the legend: a fork per chamber, its giants' level, and one thing worth knowing there. */
export const DEN_FORK_ROWS: readonly { readonly place: string; readonly line: string; readonly level: number }[] = [
  { place: 'Two tunnels', line: 'Each shows the type of the giant behind it.' },
  { place: 'Two more', line: 'A tie in the vote goes to the leader.' },
  { place: 'The last fork', line: 'One giant left before the legend.' },
].map((r, i) => ({ ...r, level: GIANT_DEN.bossLevels[i]! }));

/** Unix ms of the next Monday 00:00 UTC after `ms` (a new legend comes). */
export function nextLegendAt(ms: number): number {
  const d = new Date(ms);
  const day = d.getUTCDay();
  const ahead = ((8 - day) % 7) || 7;
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + ahead);
}
