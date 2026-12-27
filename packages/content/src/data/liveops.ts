/**
 * §3.6 live-ops re-keyed to ZoneIds (roster-coverage.md §12.2–§12.4). The legacy coat variants (weekday schedule,
 * palettes, event variant bonuses) were retired on 2026-12-11: shiny is the one rare look.
 */
import type { DailySwarm, RaidHotspot, RaidWindow, SeasonalEvent } from '../types';

export const SEASONAL_EVENTS: readonly SeasonalEvent[] = [
  {
    id: 'verdant_bloom',
    name: 'Verdant Bloom',
    description: 'Spring is here! On Mire Route and around Solenne you have a better chance of meeting an alpha Ewamon.',
    startsAt: '2027-03-20T00:00:00Z',
    endsAt: '2027-04-03T00:00:00Z',
    alphaBonus: 0.008,
    featuredZones: ['mire_route', 'solenne'],
    featuredSpecies: ['bloomsprite', 'seedrift', 'bramblecub', 'resilian', 'snapling'],
  },
  {
    id: 'tideglass_festival',
    name: 'Tideglass Festival',
    description: 'Summer on the coast! On Tide Route and in Saltmourn you have a better chance of meeting an alpha Ewamon.',
    startsAt: '2027-06-21T00:00:00Z',
    endsAt: '2027-07-05T00:00:00Z',
    alphaBonus: 0.012,
    featuredZones: ['tide_route', 'saltmourn'],
    featuredSpecies: ['kygra', 'ripshell', 'glimfin', 'shiveruff', 'wraithtide'],
  },
  {
    id: 'starfall_surge',
    name: 'Starfall Surge',
    description: 'Stars are falling! On the Galvan Span and at the Celestial Spire you have a better chance of meeting an alpha Ewamon.',
    startsAt: '2027-09-22T00:00:00Z',
    endsAt: '2027-10-06T00:00:00Z',
    alphaBonus: 0.018,
    featuredZones: ['galvan_route', 'celestial_spire'],
    featuredSpecies: ['raidori', 'flowbot', 'alloylark', 'stormchick', 'gustuff'],
  },
  {
    id: 'long_night',
    name: 'The Long Night',
    description: 'The longest nights of the year! On Hollow Road, at the Umbral Observatory and in the Rift, you meet more alpha Ewamon.',
    startsAt: '2027-12-21T00:00:00Z',
    endsAt: '2028-01-04T00:00:00Z',
    alphaBonus: 0.015,
    featuredZones: ['hollow_route', 'umbral_observatory', 'the_rift'],
    featuredSpecies: ['darkone', 'malice', 'rimeidol', 'umbrit', 'miscarmen'],
  },
];

/** 7 entries, index = Date#getUTCDay() (0 = Sunday); RC-12: species ⊆ the zone's table. */
export const DAILY_SWARMS: readonly DailySwarm[] = [
  { id: 'swarm_sun_mire', zoneId: 'mire_route', species: ['mossling', 'seedrift', 'resilian'], weightBoost: 3 },
  { id: 'swarm_mon_ash', zoneId: 'ash_route', species: ['flampling', 'fennorange', 'wickling'], weightBoost: 3 },
  { id: 'swarm_tue_tide', zoneId: 'tide_route', species: ['shiveruff', 'brookrawl', 'ripshell'], weightBoost: 3 },
  { id: 'swarm_wed_galvan', zoneId: 'galvan_route', species: ['ampmite', 'gustuff', 'darkone'], weightBoost: 3 },
  { id: 'swarm_thu_deepcut', zoneId: 'deepcut_route', species: ['pebblit', 'rimeidol', 'yahit'], weightBoost: 3 },
  { id: 'swarm_fri_hollow', zoneId: 'hollow_route', species: ['nettlewisp', 'hexroach', 'wraithtide'], weightBoost: 3 },
  { id: 'swarm_sat_siege', zoneId: 'siege_route', species: ['grubolt', 'coldplate', 'acier'], weightBoost: 3 },
];

/**
 * One per route; boss level above the route band; minBadges = the route's index in badge order.
 *
 * Every route's raid opens every two hours for half an hour, round the clock (2026-12-24; it was once a day, in the European evening): on the
 * hour or on the half hour, so whoever plays, whenever they play, meets one. What a raid pays is once a day per trainer (`raidDoneFlag`),
 * however often it opens.
 */
export const RAID_HOTSPOTS: readonly RaidHotspot[] = [
  // Lv 14 with half the bar since 2026-12-24: at Lv 18 no team under Lv 20 beat it, alone or with three (.design/second-hour.md)
  { id: 'raid_mire_thornback', zoneId: 'mire_route', x: 60, z: -40, boss: { species: 'thornback', level: 14, hpMultiplier: 2.3 }, minBadges: 0, window: { utcHour: 0, minutes: 30, everyHours: 2 } },
  { id: 'raid_ash_moblaze', zoneId: 'ash_route', x: -72, z: 36, boss: { species: 'moblaze', level: 26, hpMultiplier: 8 }, minBadges: 1, window: { utcHour: 1, minutes: 30, everyHours: 2 } },
  { id: 'raid_tide_kygra', zoneId: 'tide_route', x: 88, z: 64, boss: { species: 'kygra', level: 30, hpMultiplier: 10 }, minBadges: 2, window: { utcHour: 0, utcMinute: 30, minutes: 30, everyHours: 2 } },
  { id: 'raid_galvan_raidori', zoneId: 'galvan_route', x: -40, z: -90, boss: { species: 'raidori', level: 34, hpMultiplier: 12 }, minBadges: 3, window: { utcHour: 1, utcMinute: 30, minutes: 30, everyHours: 2 } },
  { id: 'raid_deepcut_prismolith', zoneId: 'deepcut_route', x: 30, z: 100, boss: { species: 'prismolith', level: 40, hpMultiplier: 14 }, minBadges: 4, window: { utcHour: 0, minutes: 30, everyHours: 2 } },
  { id: 'raid_hollow_wraithtide', zoneId: 'hollow_route', x: -96, z: -20, boss: { species: 'wraithtide', level: 44, hpMultiplier: 16 }, minBadges: 5, window: { utcHour: 1, minutes: 30, everyHours: 2 } },
  { id: 'raid_siege_acier', zoneId: 'siege_route', x: 70, z: -70, boss: { species: 'acier', level: 48, hpMultiplier: 18 }, minBadges: 6, window: { utcHour: 0, utcMinute: 30, minutes: 30, everyHours: 2 } },
  { id: 'raid_ascent_pyrothal', zoneId: 'ascent_route', x: 0, z: 104, boss: { species: 'pyrothal', level: 56, hpMultiplier: 17 }, minBadges: 7, window: { utcHour: 1, utcMinute: 30, minutes: 30, everyHours: 2 } },
];

const DAY_MS = 86_400_000;

/**
 * The window of `w` that is open at `now`, else the next one (unix ms; `to` is exclusive).
 */
export function raidWindowAt(w: RaidWindow, now: number): { readonly from: number; readonly to: number } {
  const every = (w.everyHours ?? 24) * 3_600_000;
  const first = (w.utcHour * 60 + (w.utcMinute ?? 0)) * 60_000;
  const length = w.minutes * 60_000;
  // the latest start at or before now (the grid of starts repeats every UTC day, everyHours divides it)
  const midnight = Math.floor(now / DAY_MS) * DAY_MS;
  const last = midnight + first - Math.ceil((midnight + first - now) / every) * every;
  const from = now < last + length ? last : last + every;
  return { from, to: from + length };
}

export function raidWindowOpen(w: RaidWindow, now: number): boolean {
  return raidWindowAt(w, now).from <= now;
}

const RAID_DONE = 'raid:';
/** A raid cleared and paid on this UTC day (`YYYY-MM-DD`): it pays, and gives its catch try, once a day per trainer. */
export function raidDoneFlag(hotspotId: string, dayKey: string): string {
  return `${RAID_DONE}${hotspotId}:${dayKey}`;
}

/** The same hotspot's marks of other days among `flags` (cleared when a new one is set). */
export function oldRaidFlags(hotspotId: string, dayKey: string, flags: Iterable<string>): string[] {
  const prefix = `${RAID_DONE}${hotspotId}:`;
  return [...flags].filter((f) => f.startsWith(prefix) && f !== prefix + dayKey);
}

/** Money per boss level for a cleared raid. */
export const RAID_MONEY_PER_LEVEL = 50;
/** What the other trainers who dealt damage add to it, by their number (companions are not trainers here): together pays more. */
export const RAID_TOGETHER: readonly number[] = [1, 1.25, 1.4, 1.5];

export function raidMoney(bossLevel: number, trainers: number): number {
  return Math.round(RAID_MONEY_PER_LEVEL * bossLevel * RAID_TOGETHER[Math.max(1, Math.min(RAID_TOGETHER.length, trainers)) - 1]!);
}
