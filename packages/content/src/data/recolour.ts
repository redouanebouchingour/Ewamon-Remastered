/**
 * Bring the colour back (.design/recolour.md, SPEC §3.38): after the title a Champion restores the five places the Office left grey. Each has four
 * spots; at each the player calls back an Ewamon that used to live there, if it is saved in their Dex, and a circle of colour stays round it. The
 * fourth brings back the whole place. When all five are back, Varn restores the Observatory.
 *
 * All of it is the player's own (flags), nothing in `ZoneDef` moves and nothing waits for it.
 */
import type { ZoneId } from '../types';
import type { RoundTalk } from './windRound';

export const RECOLOUR = Object.freeze({
  /** how far the colour reaches round a called Ewamon (m) */
  circleM: 26,
  /** how near one stands to call, or to talk to the one that stays (m) */
  rangeM: 3,
  /** the level of the one that stays, when it joins */
  friendLevel: 50,
});

export interface RecolourSpot {
  /** the Ewamon that used to live here */
  readonly species: string;
  readonly x: number;
  readonly z: number;
}

export interface RecolourPlace {
  readonly zoneId: ZoneId;
  /** the quest that counts its four spots */
  readonly quest: string;
  readonly spots: readonly [RecolourSpot, RecolourSpot, RecolourSpot, RecolourSpot];
  /** the one that stays afterwards, and joins whoever talks to it (once) */
  readonly friend: { readonly species: string; readonly x: number; readonly z: number; readonly line: string };
}

const spot = (species: string, x: number, z: number): RecolourSpot => ({ species, x, z });

/** In the order the guide names them: the road one walks. */
export const RECOLOUR_PLACES: readonly RecolourPlace[] = Object.freeze([
  {
    zoneId: 'ash_route', quest: 'q22_colour_ash',
    spots: [spot('flampling', -2, 0), spot('embrock', 64, 48), spot('coalette', -66, 48), spot('moflame', -66, -44)],
    friend: { species: 'moblaze', x: 8, z: 10, line: 'Moblaze used to live on this road. It sniffs the warm red earth, and then it looks at you. It wants to come with you!' },
  },
  {
    zoneId: 'tide_route', quest: 'q23_colour_tide',
    spots: [spot('mudbub', 74, 24), spot('brookrawl', -66, -40), spot('slushpup', -26, 48), spot('glowtent', 14, -30)],
    friend: { species: 'kygra', x: 82, z: 30, line: 'Kygra came back to the marsh, now that it has its colour again. It splashes you, and it wants to come with you!' },
  },
  {
    zoneId: 'galvan_route', quest: 'q24_colour_galvan',
    spots: [spot('ampmite', -30, 40), spot('stormchick', 66, -48), spot('gustuff', -66, -48), spot('shardling', 54, 44)],
    friend: { species: 'raidori', x: -18, z: 42, line: 'Raidori sits under the power line and listens to it. It hops over to you. It wants to come with you!' },
  },
  {
    zoneId: 'marrowdig', quest: 'q25_colour_marrowdig',
    spots: [spot('pebblit', 6, 6), spot('lithokrysm', -44, -34), spot('caldermole', -44, 36), spot('dustcub', 40, -38)],
    friend: { species: 'prismolith', x: 14, z: 12, line: 'Prismolith came up from the deepest part of the mine. It shines in every colour, and it wants to come with you!' },
  },
  {
    zoneId: 'hollow_route', quest: 'q26_colour_hollow',
    spots: [spot('nettlewisp', -2, 4), spot('zaptus', -66, -48), spot('hexroach', 64, 46), spot('murkrat', 60, -42)],
    friend: { species: 'hollowmane', x: 10, z: 12, line: 'Hollowmane walked this road before anybody took it away. It bows its head to you. It wants to come with you!' },
  },
]);

/** How a place is called in a sentence. */
export const RECOLOUR_NAMES: Readonly<Record<string, string>> = Object.freeze({
  ash_route: 'Ash Route', tide_route: 'Tide Route', galvan_route: 'the Galvan Span', marrowdig: 'Marrowdig', hollow_route: 'Hollow Road', umbral_observatory: 'the Umbral Observatory',
});

/** The last grey place, and the quest that ends it all. */
export const RECOLOUR_LAST: ZoneId = 'umbral_observatory';
export const RECOLOUR_LAST_QUEST = 'q27_colour_observatory';

/** Quill has handed over the list of what was taken. */
export const RECOLOUR_LIST_FLAG = 'colour:list';
/** The colour is back in a whole place. */
export const colourFlag = (zoneId: ZoneId | string): string => `colour:${zoneId}`;
/** The `n`th spot (0..3) of a place has its circle. */
export const colourSpotFlag = (zoneId: ZoneId | string, n: number): string => `colour:${zoneId}:${n}`;
/** The one that stayed has gone along. */
export const colourFriendFlag = (zoneId: ZoneId | string): string => `colour:${zoneId}:friend`;

export const RECOLOUR_FLAG_IDS: readonly string[] = Object.freeze([
  RECOLOUR_LIST_FLAG, colourFlag(RECOLOUR_LAST),
  ...RECOLOUR_PLACES.flatMap((p) => [colourFlag(p.zoneId), colourFriendFlag(p.zoneId), ...p.spots.map((_, n) => colourSpotFlag(p.zoneId, n))]),
].sort());

/** What `interact` names: a spot, or the one that stayed. */
export const RECOLOUR_PREFIX = 'colour:';

/** Quill gives the list; Varn waits at her lens once all five are back. Each is said once (a row sets its step). */
export const RECOLOUR_TALK: readonly RoundTalk[] = Object.freeze([
  {
    npc: 'solenne.bursar_quill', need: ['new_column'], not: [RECOLOUR_LIST_FLAG], sets: RECOLOUR_LIST_FLAG,
    lines: [
      "I'd like to ask you something. Five places are still grey because of us, and I wrote down which Ewamon we took from each of them.",
      'Here is the list. There are four Ewamon for every place. Go to where they used to live, and read their names out loud.',
      'It only works if they are saved in your Dex. If you call all four of them, I believe the whole place will come back.',
      'Start wherever you like: Ash Route, Tide Route, the Galvan Span, Marrowdig or Hollow Road. Thank you. I mean that.',
    ],
  },
  {
    npc: 'umbral_observatory.comptroller_varn', need: [RECOLOUR_LIST_FLAG, ...RECOLOUR_PLACES.map((p) => colourFlag(p.zoneId))], not: [colourFlag(RECOLOUR_LAST)], sets: colourFlag(RECOLOUR_LAST),
    lines: [
      'You brought all five of them back. I went to see them all, and I stood in that marsh for an hour. I had forgotten how beautiful it was.',
      'One grey place is left, and it is this one. I made it grey myself. So this time I would like to read the names.',
      '(Varn puts her card away. She reads the names from memory, one after the other, and she does not forget a single one.)',
      'I remember them. I remember all of them. Thank you for staying with me.',
    ],
  },
]);

/** Said at a spot before anybody has the list. */
export const RECOLOUR_NOT_YET = 'You see the faint shape of an Ewamon that used to live here. Somebody at the Office must know which one it was.';

/** Titles it earns. */
export const RECOLOUR_TITLES: readonly { readonly title: string; readonly flag: string }[] = Object.freeze([
  { title: 'Bringer of Colour', flag: colourFlag(RECOLOUR_LAST) },
]);
