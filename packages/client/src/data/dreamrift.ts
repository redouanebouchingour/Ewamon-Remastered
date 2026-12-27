/**
 * The Dreamrift on the client (`.design/dreamrift.md` §5): the one module that reads content's dream API
 * (`dreamriftDay(dayKey)`, the dream zone ids, the relic and cache tables), so the screen, the in-run overlays and the
 * scene share one set of names and words. Pure; nothing here touches the session.
 *
 * The client builds the day's card itself from `dreamriftDay(dayKey)` (the server sends only the day key and the
 * number): the title, the three dreamt places (each with its source zone's type colour and set piece), the boss.
 */
import { DREAM_CACHES, DREAM_RELICS, SET_PIECE_BY_ZONE, dreamriftDay, dreamriftDayKey, isDreamZoneId, parseDreamZoneId, zone as zoneDef } from '@ewa/content';
import type { DreamFloor, DreamriftDay, ZoneId } from '@ewa/content';
import type { TypeName } from '@ewa/core';

export type { DreamFloor, DreamriftDay };

/** The UTC day a unix ms falls on, `YYYY-MM-DD` (the dream's day key; content `dreamriftDayKey`). */
export function dayKeyOf(ms: number): string {
  return dreamriftDayKey(ms);
}

/** Unix ms of the next 00:00 UTC after `ms` (a new dream opens). */
export function nextDreamAt(ms: number): number {
  const d = new Date(ms);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
}

/** "5h 12m" / "12m" / "40s" until `at`. */
export function untilText(at: number, now: number): string {
  const s = Math.max(0, Math.floor((at - now) / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  if (m > 0) return `${m}m`;
  return `${s}s`;
}

/** True for a dream floor's zone id (`dream_<yyyymmdd>_<floor>`); safe on any string. */
export function isDreamZone(id: string | null | undefined): boolean {
  return typeof id === 'string' && isDreamZoneId(id);
}

/** The day and the floor index of a dream zone id, else null. */
export function dreamZoneParts(id: string | null | undefined): { readonly dayKey: string; readonly floor: number } | null {
  if (!isDreamZone(id)) return null;
  const p = parseDreamZoneId(id as string);
  return p === null ? null : { dayKey: p.dayKey, floor: p.floor };
}

/** The day's dream (content, memoised there). Null for a malformed key. */
export function dreamDay(dayKey: string): DreamriftDay | null {
  try {
    return dreamriftDay(dayKey);
  } catch (_e) {
    return null;
  }
}

/** The floor a dream zone id names, else null. */
export function dreamFloorOf(id: string | null | undefined): DreamFloor | null {
  const p = dreamZoneParts(id);
  if (p === null) return null;
  return dreamDay(p.dayKey)?.floors[p.floor] ?? null;
}

const NUMERALS = ['I', 'II', 'III'] as const;

/** "Stratum I" … "Stratum III", "The Deep" for floor 3. */
export function stratumLabel(floor: number): string {
  return floor >= 3 ? 'The Deep' : `Stratum ${NUMERALS[Math.max(0, floor)] ?? String(floor + 1)}`;
}

/** The dreamt place's short name ("Saltmourn" for "Saltmourn, the Lighthouse Town"). */
export function placeName(id: ZoneId | string | null): string {
  if (id === null) return '';
  try {
    return zoneDef(id as ZoneId).name.split(',')[0]!;
  } catch (_e) {
    return String(id);
  }
}

/** The line under a floor's label: "the dream of Saltmourn"; the Deep's own words. */
export function floorSubtitle(f: Pick<DreamFloor, 'deep' | 'source'>): string {
  return f.deep || f.source === null ? 'the last floor, with the boss' : `the dream of ${placeName(f.source)}`;
}

/** "Stratum II · the dream of Saltmourn" / "The Deep" (the top bar, the minimap strip, the floor's banner). */
export function floorName(id: string | null | undefined): string | null {
  const p = dreamZoneParts(id);
  if (p === null) return null;
  const f = dreamDay(p.dayKey)?.floors[p.floor];
  if (f === undefined) return stratumLabel(p.floor);
  return f.deep ? stratumLabel(p.floor) : `${stratumLabel(p.floor)} · ${floorSubtitle(f)}`;
}

/** A dream floor as a place a creature would name: the dreamt place ("Mire Route"), or "The Deep"; null otherwise. */
export function dreamPlaceName(id: string | null | undefined): string | null {
  const f = dreamFloorOf(id);
  if (f === null) return null;
  return f.deep || f.source === null ? 'The Deep' : placeName(f.source);
}

/** The type of a dreamt place (its colour on the day's card): the source zone's, the Deep's is Ghost. */
export function floorType(f: Pick<DreamFloor, 'deep' | 'source'>): TypeName {
  if (f.deep || f.source === null) return 'Ghost';
  try {
    return (zoneDef(f.source).type ?? 'Normal') as TypeName;
  } catch (_e) {
    return 'Normal';
  }
}

/** The set piece each dreamt place keeps, half-remembered (render `SetPieceId` → words). */
const SET_PIECE_WORDS: Readonly<Record<string, string>> = {
  grove_heart_tree: 'the Heart Tree', mire_boardwalk: 'the boardwalk', cinder_caldera: 'the caldera', ash_lava_bridge: 'the lava bridge',
  salt_lighthouse: 'the lighthouse', tide_wreck: 'the wreck', storm_coil_tower: 'the coil tower', galvan_span: 'the span',
  marrow_mineshaft: 'the mineshaft', deepcut_arch: 'the arch', vesper_witch_hut: 'the witch’s hut', hollow_lantern_road: 'the lantern road',
  forge_great_gate: 'the great gate', siege_trebuchet: 'the trebuchet', sky_shrine: 'the sky shrine', ascent_stair: 'the long stair',
  solenne_cathedral: 'the cathedral', eclipse_shrine: 'the eclipse engine', eclipse_engine: 'the eclipse engine', umbral_dome: 'the dome',
  celestial_spire: 'the spire', rift_maw: 'the maw',
};

/** "the lighthouse" for the dream of Saltmourn; the Deep keeps the maw. */
export function setPieceName(f: Pick<DreamFloor, 'deep' | 'source'>): string {
  if (f.deep || f.source === null) return SET_PIECE_WORDS['rift_maw']!;
  const id = (SET_PIECE_BY_ZONE as Readonly<Record<string, string>>)[f.source];
  return id === undefined ? '' : (SET_PIECE_WORDS[id] ?? id.replace(/_/g, ' '));
}

// ---- relics and caches ---------------------------------------------------------------------------------------------

export type RelicKind = 'held' | 'run';

export interface RelicInfo {
  readonly id: string;
  readonly name: string;
  readonly kind: RelicKind;
  /** one short line (content's `description`) */
  readonly text: string;
}

/** A relic's name, kind and line (content `DREAM_RELICS`; an unknown id gets a plain fallback, never a throw). */
export function relicInfo(id: string): RelicInfo {
  const r = DREAM_RELICS.find((x) => x.id === id);
  if (r !== undefined) return { id, name: r.name, kind: r.kind, text: r.description };
  return { id, name: id.replace(/^dream_/, '').replace(/_/g, ' '), kind: 'run', text: 'You found something in the dream.' };
}

/** A cache's name and line, by its cache id (a floor's ground item `item`). */
export function cacheInfo(cacheId: string): { readonly name: string; readonly text: string } {
  const c = DREAM_CACHES.find((x) => x.id === cacheId);
  return c === undefined ? { name: 'A cache', text: 'A present for the whole crew.' } : { name: c.name, text: c.description };
}

/** The cache a floor's ground item holds (its `item`, a `DREAM_CACHES` id), when the floor names one. */
export function cacheKindAt(zoneId: string, itemId: string): string | null {
  try {
    const item = zoneDef(zoneId as ZoneId).items.find((i) => i.id === itemId);
    return item?.item ?? null;
  } catch (_e) {
    return null;
  }
}

/** A dream floor's echo by its trainer id (`<zoneId>.echo<n>`), placed and named; null for anything else. */
export function dreamEcho(trainerId: string): { readonly name: string; readonly look: string; readonly lines: readonly string[] } | null {
  const dot = trainerId.lastIndexOf('.echo');
  if (dot < 0) return null;
  const zoneId = trainerId.slice(0, dot);
  if (!isDreamZone(zoneId)) return null;
  try {
    const t = zoneDef(zoneId as ZoneId).trainers.find((x) => x.id === trainerId);
    return t === undefined ? null : { name: t.name, look: t.look, lines: t.lines };
  } catch (_e) {
    return null;
  }
}
