/**
 * Wildlife (2026-12-24): the wild Ewamon a trainer sees living on the eight routes, and the sights they can stumble on.
 *
 * Wild battles come from the tall grass (`WILD_ENCOUNTERS=grass`), so nothing on a route stood in the open: three routes walked end to end
 * showed no wild creature at all. These are for looking at. The client places and moves them (`scene/wild/`), the server never hears of them,
 * they block nobody and cannot be fought or caught; what is caught comes from the grass.
 *
 * They tell the truth about the grass: every species here is in the zone's own encounter table, and is out only at the hours its slot is
 * (`wildlifeOut`). A hunter hunts what the food chain says it hunts. `wildlifeProblems` checks both. A species' evolved form may lead its young.
 *
 * A layer of its own, like `ambientCreatures.ts`: nothing here feeds the layout RNG, the sculpt or the heightfield.
 */
import type { TimeOfDay, ZoneId } from '../types';
import { ENCOUNTER_TABLES } from './encounters';

/**
 * - `herd`: grazes and moves together, one keeps watch and warns the rest; drinks, sleeps in a huddle, shelters from the rain.
 * - `flock`: pecks on the ground, goes up together from somebody who runs, comes down further on.
 * - `pair`: two that play: chase, change places, tumble.
 * - `shy`: one that watches from behind a tree.
 * - `curious`: one that follows a walker for a while.
 * - `hunter`: stalks the herd of `prey` near it, rushes, and misses.
 */
export type WildlifeKind = 'herd' | 'flock' | 'pair' | 'shy' | 'curious' | 'hunter';

export interface WildlifeRow {
  readonly kind: WildlifeKind;
  readonly species: string;
  /** how many, at least and at most (a pair is 2, a shy, a curious one and a hunter 1) */
  readonly size: readonly [number, number];
  /** hunter: the species it stalks (a herd of the same zone) */
  readonly prey?: string;
  /** herd: the grown one among them (their evolved form), counted in `size`; it always keeps the watch */
  readonly lead?: string;
}

const herd = (species: string, lo: number, hi: number, lead?: string): WildlifeRow => ({ kind: 'herd', species, size: [lo, hi], ...(lead !== undefined ? { lead } : {}) });
const flock = (species: string, lo: number, hi: number): WildlifeRow => ({ kind: 'flock', species, size: [lo, hi] });
const pair = (species: string): WildlifeRow => ({ kind: 'pair', species, size: [2, 2] });
const shy = (species: string): WildlifeRow => ({ kind: 'shy', species, size: [1, 1] });
const curious = (species: string): WildlifeRow => ({ kind: 'curious', species, size: [1, 1] });
const hunter = (species: string, prey: string): WildlifeRow => ({ kind: 'hunter', species, size: [1, 1], prey });

/** Zones with wildlife: the routes. Towns have their own standing creatures, Ewa Utopia its real roamers. */
export const WILDLIFE: Readonly<Partial<Record<ZoneId, readonly WildlifeRow[]>>> = Object.freeze({
  mire_route: [herd('mufflo', 5, 6), flock('puffinch', 6, 7), herd('smellduck', 4, 5), pair('glimp'), shy('bramblecub'), curious('smellduck'), hunter('bramblecub', 'smellduck'), herd('dreambud', 4, 5)],
  ash_route: [herd('embrock', 4, 5), herd('tuskling', 4, 5), flock('flampling', 5, 7), pair('fennorange'), shy('coalette'), curious('fennorange'), hunter('pebfist', 'embrock'), flock('corvlet', 5, 6)],
  tide_route: [herd('shiveruff', 5, 6), herd('mudbub', 4, 6), herd('slushpup', 4, 5), pair('joeyjab'), shy('dondon'), curious('slushpup'), hunter('brookrawl', 'slushpup'), pair('mudbub'), curious('periwick')],
  galvan_route: [herd('wooltug', 4, 5), flock('gustuff', 5, 6), herd('mufflo', 5, 6), pair('stormchick'), shy('shardling'), curious('mufflo'), hunter('darkone', 'mufflo'), curious('gampire')],
  deepcut_route: [herd('wooltug', 4, 5), herd('dustcub', 4, 5), herd('fennorange', 4, 5), pair('embrock'), shy('coalette'), curious('dustcub'), hunter('yahit', 'wooltug')],
  hollow_route: [herd('zaptus', 4, 6), herd('nettlewisp', 4, 6), herd('hexroach', 4, 5), herd('murkrat', 4, 5), pair('nebucloak'), shy('umbrit'), curious('zaptus'), herd('briarbear', 3, 3), hunter('darkone', 'murkrat')],
  siege_route: [herd('scraphog', 4, 5), flock('alloylark', 5, 6), herd('coldplate', 4, 5), pair('grubolt'), shy('shardling'), curious('scraphog'), hunter('yaschamp', 'scraphog')],
  ascent_route: [herd('shiveruff', 5, 6), flock('scalewisp', 5, 6), herd('bloomdrake', 3, 4), pair('glacifang'), shy('serpyre'), curious('shiveruff'), hunter('blizzhowl', 'scalewisp'), herd('scalewisp', 4, 5), herd('marmug', 5, 5, 'marmettle')],
});

/** The smallest wildlife (species `heightM`, m): a group of small ones reads from further than one alone. */
export const WILDLIFE_MIN_HEIGHT_M: Readonly<Record<WildlifeKind, number>> = Object.freeze({ herd: 0.4, flock: 0.25, pair: 0.3, shy: 0.45, curious: 0.4, hunter: 0.5 });

export function wildlifeFor(zoneId: string): readonly WildlifeRow[] {
  return WILDLIFE[zoneId as ZoneId] ?? [];
}

const HOURS: ReadonlyMap<string, TimeOfDay> = new Map(
  ENCOUNTER_TABLES.flatMap((t) => {
    const by = new Map<string, TimeOfDay>();
    for (const s of t.slots) by.set(s.species, by.has(s.species) && by.get(s.species) !== s.timeOfDay ? 'any' : s.timeOfDay);
    return [...by].map(([sp, h]) => [`${t.zoneId}:${sp}`, h] as const);
  }),
);

/** The hours the zone's table has `species` out ('any' day and night); null: it does not live there. */
export function wildlifeHours(zoneId: string, species: string): TimeOfDay | null {
  return HOURS.get(`${zoneId}:${species}`) ?? null;
}

/** Whether `species` is out in `zoneId` at `hour` (0..24), by the encounter table (day is 6 to 18, as the server counts it). */
export function wildlifeOut(zoneId: string, species: string, hour: number): boolean {
  const h = wildlifeHours(zoneId, species);
  return h !== null && (h === 'any' || (h === 'day') === (hour >= 6 && hour < 18));
}

// ─── the sights ──────────────────────────────────────────────────────────────

export type SightId = 'crossing' | 'duel' | 'raindance' | 'procession' | 'serpent';

export interface SightDef {
  readonly id: SightId;
  readonly name: string;
  /** the Dex's field note once it was seen */
  readonly note: string;
  /** what the empty page says before that: when and where, never what */
  readonly hint: string;
  /** hours it can happen (from, to; to < from passes midnight) */
  readonly hours: readonly [number, number];
  /** only in this weather */
  readonly weather?: 'rain';
  /** only once the player holds this flag */
  readonly when?: string;
  /** who, per zone; a zone without a row never shows it */
  readonly cast: Readonly<Partial<Record<ZoneId, { readonly species: string; /** the one that leads, when it is another species (its evolved form) */ readonly lead?: string }>>>;
}

export const SIGHTS: readonly SightDef[] = [
  {
    id: 'crossing', name: 'The long way over', hours: [5, 8.5],
    note: 'A parent took its young across the road. It waited in the middle until the last one was safely over.',
    hint: 'Walk along a quiet road early in the morning, from about five to half past eight.',
    cast: {
      mire_route: { species: 'mufflo', lead: 'wooltug' }, ash_route: { species: 'tuskling' }, tide_route: { species: 'shiveruff' }, galvan_route: { species: 'mufflo', lead: 'wooltug' },
      deepcut_route: { species: 'dustcub' }, hollow_route: { species: 'briarbear' }, siege_route: { species: 'scraphog' }, ascent_route: { species: 'marmug', lead: 'marmettle' },
    },
  },
  {
    id: 'duel', name: 'Old rivals', hours: [16.5, 18],
    note: 'Two Ewamon of the same kind had a fight at sunset. The loser bowed, and then they walked off together.',
    hint: 'Look around in open fields just before sunset.',
    cast: {
      mire_route: { species: 'bramblecub' }, ash_route: { species: 'pebfist' }, tide_route: { species: 'brookrawl' }, galvan_route: { species: 'wooltug' },
      deepcut_route: { species: 'yahit' }, hollow_route: { species: 'briarbear' }, siege_route: { species: 'yaschamp' }, ascent_route: { species: 'bloomdrake' },
    },
  },
  {
    id: 'raindance', name: 'Rain dance', hours: [0, 24], weather: 'rain',
    note: 'All the other Ewamon hid from the rain under the trees. These ones danced in it, round and round, just for fun.',
    hint: 'Look around while it is raining. Not every Ewamon hides from the rain.',
    cast: {
      mire_route: { species: 'mossling' }, tide_route: { species: 'mudbub' }, galvan_route: { species: 'gampire' }, hollow_route: { species: 'zaptus' },
    },
  },
  {
    id: 'procession', name: 'The quiet procession', hours: [21.5, 3.5],
    note: 'A row of Ewamon walked along the road at night, very quietly. Each of them carried its own small light.',
    hint: 'Stay on the road late at night, from about half past nine.',
    cast: {
      mire_route: { species: 'dreambud' }, ash_route: { species: 'wickling' }, tide_route: { species: 'periwick', lead: 'glowhelk' }, deepcut_route: { species: 'rimeidol' },
      hollow_route: { species: 'nettlewisp' }, siege_route: { species: 'gravelwisp' }, ascent_route: { species: 'meteorb' },
    },
  },
  {
    id: 'serpent', name: 'Something overhead', hours: [6.5, 17.5], when: 'champion:zeon:beaten',
    note: 'A shadow longer than the road went over the grass. It was Hyoryu, a white dragon, flying home high above.',
    hint: 'You have to be the Champion. Then look for a very large shadow on the ground during the day.',
    cast: {
      mire_route: { species: 'hyoryu' }, ash_route: { species: 'hyoryu' }, tide_route: { species: 'hyoryu' }, galvan_route: { species: 'hyoryu' },
      deepcut_route: { species: 'hyoryu' }, hollow_route: { species: 'hyoryu' }, siege_route: { species: 'hyoryu' }, ascent_route: { species: 'hyoryu' },
    },
  },
];

export const SIGHT_IDS: readonly SightId[] = SIGHTS.map((s) => s.id);

/** Whether sight `s` can happen in `zoneId` at `hour`, in `weather`, for a player with `flags`. */
export function sightPossible(s: SightDef, zoneId: string, hour: number, weather: string, flags: ReadonlySet<string>): boolean {
  if (s.cast[zoneId as ZoneId] === undefined) return false;
  if (s.when !== undefined && !flags.has(s.when)) return false;
  if (s.weather !== undefined ? weather !== s.weather : weather === 'rain' || weather === 'hail' || weather === 'sand') return false;
  const [a, b] = s.hours;
  return a <= b ? hour >= a && hour <= b : hour >= a || hour <= b;
}
