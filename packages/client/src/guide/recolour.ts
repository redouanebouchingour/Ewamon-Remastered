/**
 * Bringing the colour back, as the guide, the map and the page "What is left" say it (content `recolour.ts`, SPEC §3.38): what comes next for this
 * save, and whether the player already has the Ewamon a spot asks for. The Dex only comes with its own page (GET /dex), so until then a
 * missing one is "not known", never "you do not have it".
 */
import { RECOLOUR_LAST, RECOLOUR_LIST_FLAG, RECOLOUR_PLACES, colourFlag, colourSpotFlag, recolourPlace, spotsDone, whereToFind } from '@ewa/content';
import type { RecolourPlace, RecolourSpot, ZoneId } from '@ewa/content';
import { speciesName, zoneName } from '../data/content';
import { habitatsOf, lineOf } from '../data/dexInfo';
import type { Inventory, Progression } from '../state/session';

export const QUILL = 'solenne.bursar_quill';
export const VARN = 'umbral_observatory.comptroller_varn';

export type DexSave = Partial<Pick<Progression, 'dexCaught' | 'dexResearch'>>;
type Team = Partial<Pick<Inventory, 'party' | 'box'>> | null;

/** Whether this player is known not to have that kind yet (false while the Dex has not been read). */
export function isMissing(species: string, p: DexSave, inv: Team): boolean {
  if (p.dexResearch === undefined || p.dexCaught?.includes(species) === true) return false;
  return ![...(inv?.party ?? []), ...(inv?.box ?? [])].some((c) => c.speciesId === species);
}

/** The spots of a place nobody has called at yet. */
export const openSpots = (place: RecolourPlace, flags: ReadonlySet<string>): readonly RecolourSpot[] => place.spots.filter((_, n) => !flags.has(colourSpotFlag(place.zoneId, n)));

/** "Flampling, Embrock and Moflame" */
export const namesOf = (ids: readonly string[]): string => {
  const names = ids.map(speciesName);
  return names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]!}`;
};

/** "a Moflame", "an Embrock" */
export const aName = (id: string): string => `${/^[AEIOU]/.test(speciesName(id)) ? 'an' : 'a'} ${speciesName(id)}`;

/** Where one is caught for a spot in `near`: the zone `whereToFind` names, so that the way and the words agree (it may be the home of what it grows from). */
export function homesOf(species: string, near: ZoneId): readonly ZoneId[] {
  const said = whereToFind(species, near).toLowerCase();
  const all = [...new Set(lineOf(species).flatMap((s) => habitatsOf(s.id).map((h) => h.zoneId)))];
  return all.filter((z) => said.includes(` ${zoneName(z).replace(/,.*$/, '').toLowerCase()}`));
}

/** From the Champion's last scene in Solenne until Varn has read the names. */
export const recolourOpen = (flags: ReadonlySet<string>): boolean => flags.has('new_column') && !flags.has(colourFlag(RECOLOUR_LAST));

/** What the map's card says of a grey place, or one that was; null for every other zone, and before it can be done. */
export function colourLine(zoneId: ZoneId, flags: ReadonlySet<string>): string | null {
  if (!flags.has('new_column')) return null;
  const place = recolourPlace(zoneId);
  if (place === null && zoneId !== RECOLOUR_LAST) return null;
  if (flags.has(colourFlag(zoneId))) return 'In full colour again';
  if (place !== null) return `${spotsDone(place, flags)} of ${place.spots.length} Ewamon called back`;
  return flags.has(RECOLOUR_LIST_FLAG) && RECOLOUR_PLACES.every((p) => flags.has(colourFlag(p.zoneId))) ? 'Still grey. Varn is waiting for you there' : 'Still grey. Bring back the other five first';
}
