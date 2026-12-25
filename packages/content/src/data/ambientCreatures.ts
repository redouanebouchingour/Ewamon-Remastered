/**
 * Ambient creatures (2026-12-11): Ewamon living in the towns and on the routes as dressing, not wild spawns. A pet beside
 * a townsperson, a creature at the water's edge, one resting in the open by the road, a helper beside each healer (a starwhim). The
 * client draws them (`AmbientCreatureViews`); the server never sees them: no battle, no interactable, no collision.
 *
 * A separate layer on purpose, like `statics.ts`, `trainerPairs.ts` and `foosball.ts`: `ZoneDef` npcs, trainers, items,
 * lore, warps and spawn feed the layout RNG and the heightfield, so a creature added there would reshuffle its zone.
 * Nothing here is read by the plan, the sculpt or the heightfield.
 *
 * Species come from the zone's own encounter table (or its evolved form), or for a town from its route and its gym's
 * type; no legendary, no mythical, no species a quest is about (the zaptus watcher, the acier hunter, the pyrecap keeper
 * keep theirs to find), and none under `AMBIENT_MIN_HEIGHT_M`: at true size a 0.25 m bird is a speck beside a trainer.
 * Spots are on walkable dry ground outside the tall grass, clear of every authored point and of the roads, found with
 * the zone plan and checked by `ambientProblems` (content validate). `near` names the townsperson a pet belongs to;
 * `interior` the hall a creature waits in (shown only while the player stands in it, halls are roofless).
 */

export interface AmbientCreature {
  readonly zoneId: string;
  readonly species: string;
  /** world position (a hall's creature too: halls sit in the zone's outer band) */
  readonly x: number;
  readonly z: number;
  /** body heading, atan2(dx, dz); absent = faces the camera like a card */
  readonly facing?: number;
  /** the hall (interior def id) it stands in; absent = outdoors */
  readonly interior?: string;
  /** the NPC it belongs to (stands within `AMBIENT_NEAR_M` of them) */
  readonly near?: string;
  /** shown only once the player holds this flag; absent = always */
  readonly when?: string;
  /** it sleeps, day and night; somebody who runs up to it wakes it for a moment */
  readonly asleep?: true;
  /** what it lies among: a small thing the client puts down with it, turned by `facing` (render `TaleThing`) */
  readonly among?: 'mugs';
}

/** A pet stands this close to the NPC it belongs to, at most (m). */
export const AMBIENT_NEAR_M = 2.5;
/** Any other authored point (warp, NPC, trainer, item, static) stays at least this far away (m). */
export const AMBIENT_CLEAR_M = 2;
/** No ambient species is shorter than this (species `heightM`, m): smaller ones read as specks at true size. */
export const AMBIENT_MIN_HEIGHT_M = 0.5;
/** In a hall the lens is close by: there one may be this small (m). */
export const AMBIENT_MIN_HEIGHT_HALL_M = 0.4;

const a = (zoneId: string, species: string, x: number, z: number, extra: Partial<AmbientCreature> = {}): AmbientCreature => ({ zoneId, species, x, z, ...extra });

export const AMBIENT_CREATURES: readonly AmbientCreature[] = [
  // Mirevale: the grove town
  a('mirevale', 'blossomsail', 15.1, 11.1, { near: 'mirevale.gardener' }),
  a('mirevale', 'glimmereen', -5.0, 11.0, { near: 'mirevale.child' }),
  a('mirevale', 'smellduck', -4, 54),
  a('mirevale', 'gustling', -28, 16),
  a('mirevale', 'starwhim', 29.8, -59.4, { interior: 'mirevale.healer', near: 'mirevale.healer.nurse' }),
  a('mirevale', 'mufflo', 45.8, -59.4, { interior: 'mirevale.shop', near: 'mirevale.shop.keeper' }),
  // Mire Route
  a('mire_route', 'bramblecub', -29.4, 23.3, { near: 'mire_route.forager' }),
  a('mire_route', 'mudbub', 18, 4),
  a('mire_route', 'blossomsail', 44, 10),
  a('mire_route', 'mufflo', -34, 28),
  // Cinderhold: the rail yard
  a('cinderhold', 'coalette', -19.2, 21.2, { near: 'cinderhold.smith' }),
  a('cinderhold', 'embrock', 17.1, 13.1, { near: 'cinderhold.yardmaster' }),
  a('cinderhold', 'berkest', 54, 6),
  a('cinderhold', 'starwhim', 0.8, -50.4, { interior: 'cinderhold.healer', near: 'cinderhold.healer.nurse' }),
  a('cinderhold', 'pyremoth', 48.4, -14.2, { interior: 'cinderhold.shop', near: 'cinderhold.shop.keeper' }),
  // Ash Route
  a('ash_route', 'moflame', -41.1, -29.1, { near: 'ash_route.charcoal_burner' }),
  a('ash_route', 'solpyre', 40, 10),
  a('ash_route', 'pebfist', 66, -50),
  // Saltmourn: the harbour
  a('saltmourn', 'mudbub', -19.6, 11.4, { near: 'saltmourn.fishwife' }),
  a('saltmourn', 'brookrawl', 13.4, 25.7, { near: 'saltmourn.diver' }),
  a('saltmourn', 'tidespine', 20, 58),
  a('saltmourn', 'gustling', 30, -4),
  a('saltmourn', 'starwhim', -34.2, -59.4, { interior: 'saltmourn.healer', near: 'saltmourn.healer.nurse' }),
  // Tide Route
  a('tide_route', 'frofloe', 41.1, 29.1, { near: 'tide_route.surfer' }),
  a('tide_route', 'ripshell', 24, -38),
  a('tide_route', 'gustling', 28, 26),
  a('tide_route', 'joeyjab', -14, 24),
  // Stormrook: the line town
  a('stormrook', 'thundrix', 19.4, -17.3, { near: 'stormrook.linekeeper' }),
  a('stormrook', 'luxtrik', 9.3, 11.5, { near: 'stormrook.child' }),
  a('stormrook', 'wooltug', -24, 4),
  a('stormrook', 'gustuff', 29.2, 59.4, { interior: 'stormrook.shop', near: 'stormrook.shop.keeper' }),
  // Galvan Route
  a('galvan_route', 'flowbot', -19.0, 31.0, { near: 'galvan_route.lineman' }),
  a('galvan_route', 'mufflo', 58, -38),
  a('galvan_route', 'gustuff', -80, 10),
  // Marrowdig: the mine
  a('marrowdig', 'pebfist', 19.2, -21.2, { near: 'marrowdig.foreman' }),
  a('marrowdig', 'yahit', -15.2, 19.2, { near: 'marrowdig.cutter' }),
  a('marrowdig', 'dustcub', 28, -6),
  a('marrowdig', 'berkest', -9.2, -59.4, { interior: 'marrowdig.shop', near: 'marrowdig.shop.keeper' }),
  // Deepcut Route
  a('deepcut_route', 'berkest', 19.0, -31.0, { near: 'deepcut_route.prospector' }),
  a('deepcut_route', 'yahit', -24, 14),
  a('deepcut_route', 'wooltug', 62, 48),
  // Vesperveil: the lantern town
  a('vesperveil', 'gravelwisp', -29.2, 31.2, { near: 'vesperveil.gravetender' }),
  a('vesperveil', 'ignispectre', 11.4, 19.6, { near: 'vesperveil.lantern_maker' }),
  a('vesperveil', 'nettlewisp', 52, 4),
  a('vesperveil', 'toxshade', -10, 16),
  a('vesperveil', 'starwhim', -51.4, -12.8, { interior: 'vesperveil.healer', near: 'vesperveil.healer.nurse' }),
  a('vesperveil', 'murmink', -51.4, -45.8, { interior: 'vesperveil.shop', near: 'vesperveil.shop.keeper' }),
  // Hollow Route
  a('hollow_route', 'nebucloak', 1.4, 12.3, { near: 'hollow_route.pilgrim' }),
  a('hollow_route', 'augurvane', -51.0, -29.0, { near: 'hollow_route.night_walker' }),
  a('hollow_route', 'murmink', -8, -40),
  a('hollow_route', 'umbrit', 16, 8),
  // Forgewall: the wall town
  a('forgewall', 'coldplate', 21.3, 25.4, { near: 'forgewall.plater' }),
  a('forgewall', 'alloylark', 35.6, -21.4, { near: 'forgewall.child' }),
  a('forgewall', 'grubolt', 28, 6),
  a('forgewall', 'starwhim', -9.2, -59.4, { interior: 'forgewall.healer', near: 'forgewall.healer.nurse' }),
  a('forgewall', 'shardling', 6.8, -59.4, { interior: 'forgewall.shop', near: 'forgewall.shop.keeper' }),
  // Siege Route
  a('siege_route', 'scraphog', 19.0, -31.0, { near: 'siege_route.scrapper' }),
  a('siege_route', 'shalewing', 24, 22),
  a('siege_route', 'coalette', 48, -2),
  // Skyrend: the roost
  a('skyrend', 'hoarfrowl', 31.0, 19.0, { near: 'skyrend.roost_keeper' }),
  a('skyrend', 'lumistar', -11.4, -29.8, { near: 'skyrend.astronomer' }),
  a('skyrend', 'scalewisp', -8, 46),
  a('skyrend', 'bloomdrake', 0, 32),
  // the kitchen (data/mugs.ts): the twelfth mug, on the open wall between the shelf and the table (behind the table nobody saw it)
  a('skyrend', 'marmug', -50.15, -12.44, { interior: 'skyrend.house1', facing: 0, asleep: true, among: 'mugs' }),
  // Ascent Route
  a('ascent_route', 'blizzhowl', -60.1, 11.4, { near: 'ascent_route.guide' }),
  a('ascent_route', 'veilpup', 29.0, -51.0, { near: 'ascent_route.hermit' }),
  a('ascent_route', 'shiveruff', -10, -20),
  a('ascent_route', 'meteorb', 54, -2),
  // Solenne: the capital
  a('solenne', 'starwhim', 35.0, 18.9, { near: 'solenne.hospital_nurse' }),
  a('solenne', 'mufflo', -29.5, 21.3, { near: 'solenne.granary_clerk' }),
  a('solenne', 'smellduck', 0, 48),
  a('solenne', 'wooltug', 22, 0),
  a('solenne', 'glimmereen', -4, 36),
  a('solenne', 'starwhim', 59.4, -49.2, { interior: 'solenne.healer', near: 'solenne.healer.nurse' }),
  a('solenne', 'starwhim', 44.5, 25.2, { interior: 'solenne.league', near: 'solenne.league.nurse' }),
  a('solenne', 'gustling', 59.4, 36.8, { interior: 'solenne.shop', near: 'solenne.shop.keeper' }),
];

/** The ambient creatures of `zoneId` (outdoors and in its halls), in authored order. */
export function ambientFor(zoneId: string): readonly AmbientCreature[] {
  return AMBIENT_CREATURES.filter((c) => c.zoneId === zoneId);
}
