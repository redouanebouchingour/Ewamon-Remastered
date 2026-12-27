/**
 * The guide's answer to "what now?" (.design/first-hour.md): one objective, why it is worth doing, and the place it
 * happens. Pure over the save. What wins, in order: a team that cannot fight goes to the healer; the quest the player
 * tracks; the opening's own step while Prof. Wynn's card runs; the story's next scene, the nearest one when several are open; a started
 * quest; the next badge; after the title the Champion's road, and behind it the places that are still grey.
 * Beaten twice by whoever comes next, the player hears what to bring first (`lesson.ts`).
 *
 * A place in another zone carries no coordinates: the way there is a road, and working out where in a zone something stands
 * lays out the whole zone (tens of ms), so that waits until the player is in it. `guide/route.ts` turns the place into a way.
 */
import { RECOLOUR_LAST, RECOLOUR_LAST_QUEST, RECOLOUR_LIST_FLAG, RECOLOUR_NAMES, RECOLOUR_PLACES, colourFlag, colourSpotFlag, recolourNext, recolourPlace, whereToFind } from '@ewa/content';
import type { RecolourPlace } from '@ewa/content';
import { ROUND, ROUND_FLAGS, ROUND_FLAG_IDS, TALES, lampGuests, roundNext, talePlace } from '@ewa/content';
import { LEAGUE, LEGENDARY_STATICS, QUESTS, STORY, ZONE_ORDER, beatDoneFlag, interiorLeaders, interiorNpcs, interiorTrainers, interiorsFor, staticSpot, staticsFor, visitedFlag, zone as zoneDef, zonePlan } from '@ewa/content';
import type { BadgeId, LeagueTrainer, QuestObjective, StoryBeat, ZoneId } from '@ewa/content';
import { beatSpeaker, storyFlagSet } from '../scene/dialogue';
import { HOMEWARD, HOMEWARD_FLAGS, LINE, LINE_FLAGS, RING_FLAGS, RING_FORGE } from '@ewa/content';
import { HABITAT_ZONES, habitatsOf } from '../data/dexInfo';
import { displayName, itemInfo, maxHpOf, speciesName, zoneName } from '../data/content';
import { objectivesOf, questById, questStatus } from '../data/quests';
import type { Inventory, Progression } from '../state/session';
import { LESSON_LEVELS, LESSON_LOSSES, grown, lessonFoe, lessonFor, levelLine, lessonLine } from './lesson';
import { CHALLENGES, RIFT_ORB, championProgress, challengeFoe, nextChallenge } from './champion';
import type { Challenge } from './champion';
import { DAYCARE, isFallen } from '@ewa/content';
import { adviceFor, growZone } from './train';
import type { Advice } from './train';
import { QUILL, VARN, aName, homesOf, isMissing, namesOf, openSpots } from './recolour';
import { GRASS_ZONES, hopsBetween, nearestBeat, openTo, travelHops } from './zones';

/** Where an objective happens. `x`/`z` null = the zone itself is the goal. */
export interface Place {
  readonly zoneId: ZoneId;
  readonly x: number | null;
  readonly z: number | null;
  /** the hall it is in, or null outdoors */
  readonly interior: string | null;
  /** what stands there, for the marker ("Sable", "Tall grass") */
  readonly label: string;
}

export interface Objective {
  /** changes when the objective does (the card's entrance, the route's cache) */
  readonly id: string;
  readonly title: string;
  readonly why: string | null;
  readonly place: Place | null;
  /** progress, when there is more than one to do */
  readonly count: { readonly value: number; readonly target: number } | null;
}

export interface GuideInput {
  readonly progression: Progression | null;
  readonly inventory: (Pick<Inventory, 'party'> & Partial<Pick<Inventory, 'box' | 'items' | 'money'>>) | null;
  readonly tracked: string | null;
  readonly zoneId: ZoneId | null;
  /** the tutorial step that is up (`state/tutorial.ts` ids), or null */
  readonly step: string | null;
  /** losses in a row per trainer (`state/losses.ts`) */
  readonly losses?: Readonly<Record<string, number>>;
  /** how many are with the Daycare's keeper now */
  readonly guests?: number;
  /** where the player stood when this was asked: of several spots the nearest is named */
  readonly at?: { readonly x: number; readonly z: number };
}

/** Below this share of its total hp a party standing in a town with a healer is sent there first. */
export const HURT_SHARE = 0.35;
/** Levels the player's best may stand under a leader's best before the guide says to train. */
export const TRAIN_GAP = 3;
/** In the league hall the nurse is spoken of below this share, and who to send out above it. */
const WORN_SHARE = 0.8;

const GYMS: readonly LeagueTrainer[] = LEAGUE.filter((l) => l.stage === 'gym' && l.badge !== null).sort((a, b) => a.order - b.order);

/** The three Wardens and the Champion, in the order the hall lets a player through. */
const HALL: readonly LeagueTrainer[] = LEAGUE.filter((l) => l.stage !== 'gym').sort((a, b) => Number(a.stage === 'champion') - Number(b.stage === 'champion') || a.order - b.order);
/** The hall opens with Kirei's word (content LEAGUE_STORY_GATES). */
const HALL_OPEN = 'wardens_met';
/** Where a team grows for the hall: one crossing from Solenne, and as strong as what waits there. The capital's own park is ten levels under it. */
const HALL_TRAINING: ZoneId = 'celestial_spire';

function spot(zoneId: ZoneId, x: number, z: number, label: string, interior: string | null = null): Place {
  return { zoneId, x, z, interior, label };
}

const wholeZone = (zoneId: ZoneId, label = zoneName(zoneId)): Place => ({ zoneId, x: null, z: null, interior: null, label });

/** A person by id: in the zone, or behind a counter or in a house. */
export function npcPlace(npcId: string, from: ZoneId | null): Place | null {
  const zoneId = npcId.split('.')[0] as ZoneId;
  if (!HABITAT_OR_TOWN.has(zoneId)) return null;
  const n = zoneDef(zoneId).npcs.find((v) => v.id === npcId);
  if (n !== undefined) return spot(zoneId, n.x, n.z, shortName(n.name));
  if (from !== zoneId) return wholeZone(zoneId);
  const inside = interiorNpcs(zoneId).find((v) => v.id === npcId);
  return inside === undefined ? null : spot(zoneId, inside.x, inside.z, shortName(inside.name), interiorOf(zoneId, inside.x, inside.z));
}

const HABITAT_OR_TOWN: ReadonlySet<string> = new Set([...HABITAT_ZONES, ...LEAGUE.map((l) => l.zoneId), ...STORY.map((b) => b.zoneId)]);
const shortName = (name: string): string => name.split(',')[0]!;

function interiorOf(zoneId: ZoneId, x: number, z: number): string | null {
  return interiorsFor(zoneId).find((p) => Math.hypot(p.footprint.x - x, p.footprint.z - z) <= Math.hypot(p.footprint.hw, p.footprint.hd))?.def.id ?? null;
}

/** A league trainer where they wait: in their hall, at the door until their first scene has played. */
export function leaguePlace(l: LeagueTrainer, from: ZoneId | null, flags: ReadonlySet<string>): Place {
  if (from !== l.zoneId) return wholeZone(l.zoneId, l.name);
  const w = interiorLeaders(l.zoneId).find((v) => v.leagueId === l.id);
  if (w === undefined) return wholeZone(l.zoneId);
  const at = w.greet !== null && !flags.has(w.greet.until) ? w.greet : w;
  return spot(l.zoneId, at.x, at.z, l.name, w.interior);
}

export function trainerPlace(trainerId: string, from: ZoneId | null, flags: ReadonlySet<string>): Place | null {
  const league = LEAGUE.find((l) => l.id === trainerId);
  if (league !== undefined) return leaguePlace(league, from, flags);
  for (const zoneId of HABITAT_OR_TOWN as ReadonlySet<ZoneId>) {
    const t = zoneDef(zoneId).trainers.find((v) => v.id === trainerId);
    if (t !== undefined) return spot(zoneId, t.x, t.z, t.name);
  }
  const zoneId = trainerId.split('.')[0] as ZoneId; // a hall's own trainers are named after their zone
  if (!HABITAT_OR_TOWN.has(zoneId)) return null;
  if (from !== zoneId) return wholeZone(zoneId);
  const i = interiorTrainers(zoneId).find((v) => v.id === trainerId);
  return i === undefined ? null : spot(zoneId, i.x, i.z, i.name, interiorOf(zoneId, i.x, i.z));
}

function beatPlace(b: StoryBeat, from: ZoneId | null, flags: ReadonlySet<string>): Place {
  const league = LEAGUE.find((l) => l.id === b.speaker);
  return league !== undefined ? leaguePlace(league, from, flags) : (npcPlace(b.speaker, from) ?? wholeZone(b.zoneId));
}

/** The nearest zone (by crossings from `from`) of a list, the list's first when none can be reached. Of two as near: the later one with `ahead`, else the earlier. */
function nearestZone(from: ZoneId | null, zones: readonly ZoneId[], ahead = false): ZoneId | null {
  if (zones.length === 0) return null;
  if (from === null) return zones[0]!;
  let best: ZoneId = zones[0]!;
  let bestN = Infinity;
  for (const z of zones) {
    const n = hopsBetween(from, z);
    if (n !== null && (n < bestN || (ahead && n === bestN))) {
      best = z;
      bestN = n;
    }
  }
  return best;
}

/** Tall grass: the nearest zone that has some and lets the player in, and there the patch closest to where the player comes in. */
export function grassPlace(from: ZoneId | null, zones: readonly ZoneId[] = GRASS_ZONES, badges: readonly string[] | null = null): Place | null {
  const open = badges === null ? zones : zones.filter((z) => openTo(z, badges));
  const zoneId = nearestZone(from, open.length > 0 ? open : zones, true);
  if (zoneId === null) return null;
  if (from !== zoneId) return wholeZone(zoneId, 'Tall grass');
  const patches = zonePlan(zoneId).grassPatches;
  if (patches.length === 0) return wholeZone(zoneId);
  const s = zoneDef(zoneId).spawn;
  const p = patches.reduce((a, b) => (Math.hypot(b.x - s.x, b.z - s.z) < Math.hypot(a.x - s.x, a.z - s.z) ? b : a));
  return spot(zoneId, p.x, p.z, 'Tall grass');
}

/**
 * Whether this town heals without a healer's house: Stormrook, Marrowdig and Skyrend have none, and a team is healed there from the
 * party panel. The guide has nobody to point at then, so it says what to press.
 */
export function healsFromParty(zoneId: ZoneId): boolean {
  return zoneDef(zoneId).healer && !interiorsFor(zoneId).some((p) => p.def.id === `${zoneId}.healer`);
}
export const HEAL_IN_PARTY = 'This town has no healer\'s house. Open your Party and press "Heal party": it costs nothing.';

/** A new trainer hears that the one in front needs a rest at this share of its health, before the whole team is out. */
export const TIRED_SHARE = 0.25;
/** what helps on the road, the smallest first */
const POTIONS = ['potion', 'superpotion'] as const;

/** Whoever goes into the next fight is nearly down (or the lead is down already): who, and the potion there is for it. Only until the first badge. */
export function tiredLead(p: Pick<Progression, 'badges'>, inv: (Pick<Inventory, 'party'> & Partial<Pick<Inventory, 'items'>>) | null): { readonly creature: Inventory['party'][number]; readonly potion: string | null } | null {
  // in a challenge run the one in front may have fallen for good: no healer helps it, and the next one goes in
  const lead = inv?.party.find((c) => !isFallen(c));
  if (inv === null || lead === undefined || p.badges.length > 0 || lead.hp > maxHpOf(lead) * TIRED_SHARE) return null;
  return { creature: lead, potion: lead.hp > 0 ? (POTIONS.find((id) => (inv.items?.[id] ?? 0) > 0) ?? null) : null };
}

function tiredObjective(g: GuideInput, p: Progression, here: ZoneId | null): Objective | null {
  const tired = tiredLead(p, g.inventory);
  if (tired === null) return null;
  const name = displayName(tired.creature);
  const place = healerPlace(here, p.badges);
  const free = `The healer ${place === null || place.zoneId === here ? 'here' : `in ${zoneName(place.zoneId)}`} heals your whole team for free.`;
  const n = tired.potion === null ? 0 : (g.inventory?.items?.[tired.potion] ?? 0);
  return {
    id: tired.creature.hp <= 0 ? 'heal:down' : 'heal:tired',
    title: tired.creature.hp <= 0 ? `${name} is down` : `${name} needs a rest`,
    why: tired.potion === null ? free : `You have ${n} ${itemInfo(tired.potion).name}${n === 1 ? '' : 's'}. ${free}`,
    place,
    count: null,
  };
}

/** The healer's counter of the nearest town that has one. */
export function healerPlace(from: ZoneId | null, badges: readonly string[] | null = null): Place | null {
  const towns = ZONE_ORDER.filter((z) => HABITAT_OR_TOWN.has(z) && zoneDef(z).healer && (badges === null || openTo(z, badges)));
  const zoneId = nearestZone(from, towns);
  if (zoneId === null) return null;
  if (from !== zoneId) return wholeZone(zoneId, 'Healer');
  const hall = interiorsFor(zoneId).find((p) => p.def.id === `${zoneId}.healer`);
  if (hall === undefined) return wholeZone(zoneId);
  const nurse = interiorNpcs(zoneId).find((n) => interiorOf(zoneId, n.x, n.z) === hall.def.id);
  return spot(zoneId, nurse?.x ?? hall.footprint.x, nurse?.z ?? hall.footprint.z, 'Healer', hall.def.id);
}

function beatSetting(flag: string): StoryBeat | undefined {
  return STORY.find((b) => b.set.includes(flag) || beatDoneFlag(b.id) === flag);
}

/** Where a quest objective is done, or null when it can be done anywhere (or nowhere in particular). */
export function objectivePlace(o: QuestObjective, from: ZoneId | null, flags: ReadonlySet<string>, badges: readonly string[] | null = null): Place | null {
  switch (o.kind) {
    case 'reachZone':
      return wholeZone(o.zoneId);
    case 'catchSpecies':
    case 'dexCaught':
    case 'partySize':
      return grassPlace(from, GRASS_ZONES, badges);
    case 'winBattles':
      return o.format === 'wild' || o.format === 'any' ? grassPlace(from, GRASS_ZONES, badges) : null;
    case 'catchSpecific': {
      // a serpyre comes to whoever has lit the lamps of Skyrend
      const zones = [...ZONE_ORDER.filter((z) => lampGuests(z, flags).some((g) => g.species === o.species)), ...habitatsOf(o.species).map((h) => h.zoneId)];
      return zones.length === 0 ? null : grassPlace(from, zones, badges);
    }
    case 'defeatTrainer':
      return trainerPlace(o.trainerId, from, flags);
    case 'earnBadge': {
      const l = GYMS.find((g) => g.badge === o.badge);
      return l === undefined ? null : leaguePlace(l, from, flags);
    }
    case 'talkTo':
    case 'deliverItem':
      return npcPlace(o.npcId, from);
    case 'restoreZone':
      return wholeZone(o.zoneId);
    case 'flag': {
      const b = beatSetting(o.flag);
      if (b !== undefined) return beatPlace(b, from, flags);
      const league = LEAGUE.find((l) => l.setsFlags.includes(o.flag));
      if (league !== undefined) return leaguePlace(league, from, flags);
      // the bells of Skyrend: somebody to talk to, or the perch
      const step = ROUND_FLAG_IDS.includes(o.flag) ? roundNext(new Set(ROUND_FLAG_IDS.slice(0, ROUND_FLAG_IDS.indexOf(o.flag)))) : null;
      // the night line: the child, Dov Marrat, the drum, the meter-reader
      if (o.flag === LINE_FLAGS.dark || o.flag === LINE_FLAGS.reel || o.flag === LINE_FLAGS.lit) return npcPlace(o.flag === LINE_FLAGS.dark ? 'stormrook.child' : o.flag === LINE_FLAGS.reel ? 'stormrook.linekeeper' : 'stormrook.meter_reader', from);
      if (o.flag === LINE_FLAGS.strung) return from === LINE.zoneId ? spot(LINE.zoneId, LINE.start.x, LINE.start.z, 'The drum on the coil tower') : wholeZone(LINE.zoneId);
      // the walk home: the lantern-maker, the hook by the graves, Nyx Hollow
      if (o.flag === HOMEWARD_FLAGS.asked || o.flag === HOMEWARD_FLAGS.nyx) return npcPlace(o.flag === HOMEWARD_FLAGS.asked ? 'vesperveil.lantern_maker' : 'vesperveil.medium', from);
      if (o.flag === HOMEWARD_FLAGS.walked) return from === HOMEWARD.zoneId ? spot(HOMEWARD.zoneId, HOMEWARD.hook.x, HOMEWARD.hook.z, 'The hook by the graves') : wholeZone(HOMEWARD.zoneId);
      // the ring anvil: the smith, Brann Sorrel, and twice the anvil itself
      if (o.flag === RING_FLAGS.heard || o.flag === RING_FLAGS.tongs) return npcPlace(o.flag === RING_FLAGS.heard ? 'cinderhold.smith' : 'cinderhold.yardmaster', from);
      if (o.flag === RING_FLAGS.old || o.flag === RING_FLAGS.own) return from === RING_FORGE.zoneId ? spot(RING_FORGE.zoneId, RING_FORGE.stand.x, RING_FORGE.stand.z, 'The anvil on the jetty') : wholeZone(RING_FORGE.zoneId);
      if (step !== null) return step.npc !== null ? npcPlace(step.npc, from) : from === ROUND.zoneId ? spot(ROUND.zoneId, ROUND.perch.x, ROUND.perch.z, 'The perch') : wholeZone(ROUND.zoneId);
      // the grey places: Quill, a spot, a whole place, Varn
      if (o.flag === RECOLOUR_LIST_FLAG || o.flag === colourFlag(RECOLOUR_LAST)) return npcPlace(o.flag === RECOLOUR_LIST_FLAG ? QUILL : VARN, from);
      const grey = RECOLOUR_PLACES.find((c) => o.flag === colourFlag(c.zoneId) || c.spots.some((_, n) => o.flag === colourSpotFlag(c.zoneId, n)));
      if (grey !== undefined) { const s = grey.spots.find((_, n) => o.flag === colourSpotFlag(grey.zoneId, n)); return s === undefined || from !== grey.zoneId ? wholeZone(grey.zoneId) : spot(grey.zoneId, s.x, s.z, itsName(s.species)); }
      const told = TALES.flatMap((t) => t.steps).find((s) => s.flag === o.flag);
      if (told !== undefined) { const at = talePlace(told); return from === told.zoneId ? spot(told.zoneId, at.x, at.z, told.guide[0]) : wholeZone(told.zoneId); }
      const c = CHALLENGES.find((x) => x.flag === o.flag);
      return c === undefined ? null : challengePlace(c, from, flags);
    }
    default:
      return null;
  }
}

/**
 * Bringing the colour back: Quill's question, then the spots of one place, then Varn. It never takes the place of the Champion's road (beside
 * that it is named by `sides.ts`): it comes up when that road is done, or for `only` when the player follows that place's quest.
 */
function recolourObjective(g: GuideInput, p: Progression, flags: ReadonlySet<string>, only: RecolourPlace | null): Objective | null {
  const from = g.zoneId;
  const next = recolourNext(flags);
  if (next === null) return null;
  if (next.kind === 'list') return { id: 'colour:list', title: 'Quill has a question for you', why: 'Five places are still grey, and he knows which Ewamon used to live there.', place: npcPlace(QUILL, from), count: null };
  const place = only ?? recolourPlace(next.zoneId);
  if (place === null) return { id: 'colour:varn', title: 'Go to Varn at the Observatory', why: 'All five places are in colour again. The Observatory is the last grey one.', place: npcPlace(VARN, from), count: null };
  const open = openSpots(place, flags);
  const ready = open.filter((s) => !isMissing(s.species, p, g.inventory));
  const where = RECOLOUR_NAMES[place.zoneId]!;
  const count = { value: place.spots.length - open.length, target: place.spots.length };
  const lost = open[0];
  if (lost === undefined) return null;
  if (ready.length === 0) return { id: `colour:catch:${lost.species}`, title: `Catch ${aName(lost.species)}`, why: `You need one in your Dex to bring the colour back to ${where}. ${whereToFind(lost.species, place.zoneId)}`, place: grassPlace(from, homesOf(lost.species, place.zoneId), p.badges), count };
  if (from !== place.zoneId) return { id: `colour:${place.zoneId}`, title: `Bring the colour back to ${where}`, why: `Go there and call back ${namesOf(open.map((s) => s.species))}.`, place: wholeZone(place.zoneId), count };
  const at = g.at ?? zoneDef(place.zoneId).spawn;
  const s = ready.reduce((a, b) => (Math.hypot(b.x - at.x, b.z - at.z) < Math.hypot(a.x - at.x, a.z - at.z) ? b : a));
  return { id: `colour:${place.zoneId}:${s.species}`, title: `Call back ${speciesName(s.species)}`, why: 'It used to live here, until the Office took it. Walk to its grey shape and say its name.', place: spot(place.zoneId, s.x, s.z, itsName(s.species)), count };
}
/** what the marker over a spot says */
const itsName = (species: string): string => `A grey ${speciesName(species)}`;

/** Where a name on the Champion's road waits. */
function challengePlace(c: Challenge, from: ZoneId | null, flags: ReadonlySet<string>): Place | null {
  if (c.kind !== 'legend') return trainerPlace(c.who, from, flags);
  if (from !== c.zoneId) return wholeZone(c.zoneId);
  const s = staticsFor(c.zoneId).find((v) => v.species === c.who) ?? LEGENDARY_STATICS.find((v) => v.species === c.who)!;
  const at = staticSpot(s);
  return spot(c.zoneId, at.x, at.z, 'A legendary Ewamon', interiorOf(c.zoneId, at.x, at.z));
}

const bestLevel = (party: Inventory['party']): number => party.reduce((n, c) => Math.max(n, c.level), 0);

function hpShare(party: Inventory['party']): number {
  let hp = 0;
  let max = 0;
  for (const c of party) {
    if (isFallen(c)) continue;
    hp += c.hp;
    max += maxHpOf(c);
  }
  return max === 0 ? 1 : hp / max;
}

/** What each step of Prof. Wynn's card points at. Its own title and line are the card's. */
function stepObjective(step: string, from: ZoneId | null, flags: ReadonlySet<string>): Objective | null {
  const at = (place: Place | null, title: string): Objective => ({ id: `step:${step}`, title, why: null, place, count: null });
  switch (step) {
    case 'wynn':
      return at(npcPlace('mirevale.wynn', from), 'Talk to Prof. Wynn');
    case 'wild':
    case 'catch':
      return at(grassPlace(from, ['mire_route']), 'Walk into the tall grass');
    case 'win': {
      const sable = STORY.find((b) => b.id === 'mire_rival');
      return at(sable === undefined || flags.has(beatDoneFlag('mire_rival')) ? grassPlace(from, ['mire_route']) : beatPlace(sable, from, flags), 'Win a battle');
    }
    case 'heal':
      return at(healerPlace(from, []), 'Visit the healer');
    default:
      return at(null, '');
  }
}

/** What to expect of a leader besides their type (Sylvane has the wind, `skyWord`). */
const GYM_WORD: Readonly<Record<string, string>> = {
  verdant_gym: 'In her hall the roots heal whoever stays on the field. Fire moves burn them away.',
  blaze_gym: 'Fire moves heat up the forge in his hall, and Water moves cool it down.',
  tidal_gym: 'Water comes into his hall every few turns, and makes Water moves stronger.',
  volt_gym: 'Every third turn, the first hit in her hall is much stronger.',
  stone_gym: 'Both sides stand behind a stone wall. Super effective hits break it faster.',
  phantom_gym: 'The lights go out in her hall every few turns. A Fire or Electric hit brings them back.',
  iron_gym: 'Whoever takes a hit in his hall and stays standing gets a better Defense.',
};

/** The next gym, and a word on whether the team is ready for it. */
/** What Sylvane judges: the wind of his hall blows over the town too, and there is a bird to feel it on (.design/skyrend.md). */
function skyWord(flags: ReadonlySet<string>): string {
  return flags.has(ROUND_FLAGS.bells) ? 'The wind in his hall makes one side faster: yours first, then his. You know that wind from your flight.' : 'The wind in his hall makes one side faster: yours first, then his. Ring the eight bells over the town first, and you know how it feels.';
}

type Team = { readonly party: Inventory['party']; readonly box: NonNullable<Inventory['box']>; readonly money: number; readonly guests: number };

function gymObjective(p: Progression, team: Team, from: ZoneId | null, flags: ReadonlySet<string>): Objective | null {
  const l = GYMS.find((g) => !p.badges.includes(g.badge!));
  if (l === undefined) return null;
  const top = Math.max(...l.team.map((m) => m.level));
  const best = bestLevel(team.party);
  const grow = (level: number): ZoneId | null => growZone(level, best, p.badges, (z) => (from === null ? 0 : hopsBetween(from, z)));
  const need = Math.max(0, top - TRAIN_GAP - best);
  const advice = adviceFor({ foe: l, leagueId: l.id, ...team, badges: p.badges, best, missing: need, champion: false, grow });
  if (team.party.length > 0 && need > 0) return trainObjective(`train:${l.id}`, l.name, top, best, advice, grow(best), from, p.badges);
  const n = p.badges.length + 1;
  const kind = `${l.type} type, ${l.doubles === true ? 'two against two, ' : ''}strongest Lv ${top}`;
  return {
    id: `gym:${l.id}`,
    title: `Challenge ${l.name}`,
    why: advice !== null && advice.wild !== null ? `${kind}, and none of your Ewamon is strong against it. ${advice.wild}` : `${kind}. ${l.id === 'draco_gym' ? skyWord(flags) : `${GYM_WORD[l.id]!} Badge ${n} of 8.`}`,
    place: leaguePlace(l, from, flags),
    count: null,
  };
}

/** A team that is too low for the next fight: who of them is worth the levels and where, or the plain numbers when nobody can say. */
function trainObjective(id: string, name: string, top: number, best: number, advice: Advice | null, grow: ZoneId | null, from: ZoneId | null, badges: readonly string[]): Objective {
  const zoneId = advice?.zoneId ?? grow;
  return {
    id,
    title: `Train for ${name}`,
    why: advice?.line ?? `Their strongest is Lv ${top}, yours is Lv ${best}. ${zoneId === null ? 'Battle wild Ewamon and trainers on the road to get stronger.' : `${zoneName(zoneId)} is a good place to train.`}`,
    place: advice?.daycare === true ? npcPlace(DAYCARE.keeperId, from) : grassPlace(from, zoneId === null ? GRASS_ZONES : [zoneId], badges),
    count: { value: best, target: top - TRAIN_GAP },
  };
}

/** The next fight in the league hall. The guide used to end at Kirei's scene: four fights, and not a word about any of them. */
function hallObjective(p: Progression, team: Team, from: ZoneId | null, flags: ReadonlySet<string>): Objective | null {
  const l = hallNext(flags);
  if (l === null) return null;
  const top = Math.max(...l.team.map((m) => m.level));
  const best = bestLevel(team.party);
  const need = Math.max(0, top - TRAIN_GAP - best);
  const advice = adviceFor({ foe: l, leagueId: l.id, ...team, badges: p.badges, best, missing: need, champion: false, grow: () => HALL_TRAINING });
  if (team.party.length > 0 && need > 0) return trainObjective(`train:${l.id}`, l.name, top, best, advice, HALL_TRAINING, from, p.badges);
  const n = HALL.indexOf(l) + 1;
  const kind = `${l.type} type, strongest Lv ${top}${l.doubles === true ? ', two against two' : ''}`;
  const last = n === HALL.length;
  const nth = last ? 'the last one' : `fight ${n} of ${HALL.length}`;
  // back from a fight the nurse comes first, and who goes in next once they are well
  const word = advice === null || hpShare(team.party) < WORN_SHARE
    ? `${kind}. ${last ? "The last battle. If you win, you hear the world's true name." : `Fight ${n} of ${HALL.length}. The nurse stands by the door and heals your team for free between fights.`}`
    : advice.wild !== null ? `${kind}, ${nth}, and none of your Ewamon is strong against it. ${advice.wild}` : `${kind}, ${nth}. ${advice.line}`;
  return {
    id: `league:${l.id}`,
    title: `Challenge ${l.name}`,
    why: word,
    place: leaguePlace(l, from, flags),
    count: null,
  };
}

const hallNext = (flags: ReadonlySet<string>): LeagueTrainer | null => (flags.has(HALL_OPEN) ? (HALL.find((l) => !l.setsFlags.every((f) => flags.has(f))) ?? null) : null);

/** The Champion's road: who is next, how strong, and how much of it is behind them. */
function championObjective(p: Progression, team: Team, from: ZoneId | null, flags: ReadonlySet<string>): Objective | null {
  const visited = new Set(ZONE_ORDER.filter((z) => flags.has(visitedFlag(z))));
  const c = nextChallenge(from, flags, visited);
  if (c === null) return null;
  const orb = from === RIFT_ORB.zoneId && !flags.has(RIFT_ORB.flag) ? zoneDef(RIFT_ORB.zoneId).items.find((i) => i.id === RIFT_ORB.item) : undefined;
  if (orb !== undefined) return { id: 'road:orb', title: 'Pick up the Aether Orb here', why: 'It never misses, so keep it for the legendary Ewamon you want most.', place: spot(RIFT_ORB.zoneId, orb.x, orb.z, 'Aether Orb'), count: championProgress(flags) };
  const best = bestLevel(team.party);
  const need = Math.max(0, c.level - TRAIN_GAP - best);
  const foe = challengeFoe(c);
  const grow = (level: number): ZoneId | null => growZone(level, best, p.badges, (z) => (from === null ? 0 : travelHops(from, z, visited)), true);
  const advice = foe === null ? null : adviceFor({ foe, leagueId: c.kind === 'leader' ? c.who : null, ...team, badges: p.badges, best, missing: need, champion: true, grow });
  if (foe !== null && need > 0 && team.party.length > 0) return trainObjective(`road:train:${c.id}`, foe.name, c.level, best, advice, grow(best), from, p.badges);
  const word = need > 0 ? ` Your best is Lv ${best}. Train in the Rift Below or in Ewa Utopia, where the wild Ewamon are strongest.` : '';
  const why = advice === null || c.short === undefined ? `Lv ${c.level}. ${c.line}${word}` : advice.wild !== null ? `${c.short}, and none of your Ewamon is strong against it. ${advice.wild}` : `${c.short}. ${advice.line}`;
  return { id: `road:${c.id}`, title: c.title, why, place: challengePlace(c, from, flags), count: championProgress(flags) };
}

/**
 * Beaten twice in a row by the trainer who stands next: what to bring. It leads to the grass while somebody or some levels are missing, and
 * back to the trainer once the team has what it needs. Null when there is nothing to add to the ordinary objective.
 */
function lessonObjective(trainerId: string, g: GuideInput, p: Progression, back: Place | null): Objective | null {
  if ((g.losses?.[trainerId] ?? 0) < LESSON_LOSSES) return null;
  const foe = lessonFoe(trainerId);
  const l = foe === null ? null : lessonFor(foe, g.inventory?.party ?? [], g.inventory?.box ?? [], p.badges);
  if (foe === null || l === null) return null;
  const id = (what: string): string => `lesson:${foe.id}:${what}`;
  const level = levelLine(l);
  const again = 'You can also try again right away.';
  if (l.wild !== null) {
    return { id: id('find'), title: `Bring a ${l.type} move for ${foe.name}`, why: [lessonLine(l), level, again].filter((x) => x !== null).join(' '), place: grassPlace(g.zoneId, [l.wild.zoneId], p.badges), count: null };
  }
  if (level !== null || !grown(l)) {
    return { id: id('train'), title: `Train for ${foe.name}`, why: [lessonLine(l), level, again].filter((x) => x !== null).join(' '), place: grassPlace(g.zoneId, GRASS_ZONES, p.badges), count: grown(l) ? { value: l.best, target: l.top } : { value: l.own!.creature.level, target: l.top - LESSON_LEVELS } };
  }
  return { id: id('ready'), title: `Challenge ${foe.name} again`, why: lessonLine(l), place: back, count: null };
}

const BEAT_WHY: Readonly<Record<string, string>> = {
  first_witness: 'She has your first partner for you, and a Dex that saves every Ewamon you catch.',
  mire_rival: 'Sable wants to battle you. After that, you can go to your first gym.',
  grove_stone: 'She runs the first gym. She wants to show you that the light is getting weaker, and then she will battle you.',
  bloom_after: 'You won her badge. Now she has a favour to ask, and a present: HM Cut, for the small trees on the road.',
  first_harvest: 'She works for the Office of Provision. Ask her what the Office is doing here on Ash Route.',
  forge_gratitude: 'He runs the second gym. First he wants to tell you why he is so grateful to the Office.',
  sable_livery: 'Sable really works for the Office now, and wants to battle you again. Expect three Ewamon at Lv 18.',
  drowned_harbour: 'He runs the third gym, and he has a fishing rod for you. With it you can fish wherever there is water.',
  current_after: 'You won his badge. He has a present for you: HM Surf, which takes you across deep water.',
  grid_numbers: 'She runs the fourth gym and the power grid. She knows where all the electricity goes at night.',
  the_lineman: 'He repairs the pylons on the Galvan Span, and he is losing his memory. After him, go back for the fourth gym.',
  sable_refuses: 'Sable is angry and wants to battle. Expect three Ewamon, up to Lv 27. The road north of here also leads to Ewa Utopia.',
  the_seam: 'She runs the mine and the fifth gym. She wants to tell you what the Office did for her miners.',
  fault_after: 'You won her badge. She has a contract that only your Dex can read, and HM Strength, for moving boulders.',
  grove_gone: 'She runs the sixth gym. She has bad news about the place you come from.',
  wraith_after: "You won her badge. She can tell you how to get into the Office's Observatory.",
  the_holding: "He keeps the Office's book. He can show you what the Office does with the Ewamon it takes.",
  the_ledger: 'She runs the Office, and she says you may read the whole book.',
  sables_turn: 'Sable has read what the Office did to Mire Route. Expect a battle against five Ewamon, up to Lv 38.',
  escorted_out: 'She has to take you to the door, and she wants a battle first. Expect five Ewamon, up to Lv 39. Heal your team first.',
  the_requisition: 'He runs the seventh gym. The Office wants to take all the Ewamon under his town, and he says no. He has a parcel for you, too.',
  siege_of_forgewall: 'He has come to take the Ewamon under Forgewall. Beat him to stop it: five Ewamon, up to Lv 40.',
  sable_beside: 'Sable has left the Office and is on your side now. The last gym is in Skyrend, up this road.',
  star_counts: 'He runs the eighth gym, and he knows why the world is fading.',
  shrine_of_first_night: 'This is the oldest shrine in the world. The keeper can tell you about a very old Ewamon.',
  permanence_notice: 'She runs the Office. She is telling everybody in the capital about her new plan.',
  restore_the_grove: 'She is on Mire Route, where the hedge turned grey, and she thinks you can bring it back. Fast travel to Mirevale gets you close.',
  spire_withdrawal: "She is about to use up the world's true name, and you have to stop her. Expect five Ewamon, up to Lv 50. Heal your team first.",
  three_holds: "Varn's lens has woken up three very old Ewamon. She saw where they went.",
  capital_thinning: 'The people of Solenne have forgotten the name of their own city. He can tell you who can help.',
  wardens_charge: "She is in the League Hall. She can tell you who still knows the world's true name.",
  name_restored: "You won! Now you will hear the world's true name.",
  the_new_column: "He has changed the Office's book because of you. Go and hear what is different now.",
  rift_edge: 'She is at the edge of the world, below Marrowdig. This is the last scene of the story.',
};

function questObjective(id: string, g: GuideInput, p: Progression, flags: ReadonlySet<string>): Objective | null {
  const from = g.zoneId;
  const q = questById(id);
  if (q === undefined) return null;
  const status = questStatus(q, p);
  if (status === 'ready') return { id: `claim:${q.id}`, title: `Claim "${q.title}"`, why: 'You finished this quest. Your reward is waiting in Quests.', place: null, count: null };
  if (status !== 'active') return null;
  // the grey places: the nearest spot goes first, not the first in the list
  const grey = RECOLOUR_PLACES.find((c) => c.quest === q.id) ?? null;
  if (grey !== null || q.id === RECOLOUR_LAST_QUEST) return recolourObjective(g, p, flags, grey);
  const views = objectivesOf(q, p);
  const i = views.findIndex((o) => !o.done);
  const v = views[i];
  if (v === undefined) return null;
  return {
    id: `quest:${q.id}:${v.id}`,
    title: v.label,
    why: q.kind === 'achievement' || q.kind === 'checklist' ? null : `For "${q.title}".`,
    place: objectivePlace(q.objectives[i]!.objective, from, flags, p.badges),
    count: v.target > 1 ? { value: v.count, target: v.target } : null,
  };
}

export function objectiveFor(g: GuideInput): Objective | null {
  const p = g.progression;
  if (p === null) return null;
  const party = g.inventory?.party ?? [];
  const flags = storyFlagSet(p.flags, p.badges as readonly BadgeId[]);
  const here = g.zoneId;

  const standing = party.filter((c) => !isFallen(c));
  if (standing.length > 0 && standing.every((c) => c.hp <= 0)) {
    return { id: 'heal:out', title: 'Get your team healed', why: here !== null && healsFromParty(here) ? HEAL_IN_PARTY : 'Nobody can fight right now. The healer is free.', place: healerPlace(here, p.badges), count: null };
  }
  if (here !== null && zoneDef(here).healer && party.length > 0 && hpShare(party) < HURT_SHARE) {
    return { id: 'heal:hurt', title: 'Heal your team first', why: healsFromParty(here) ? HEAL_IN_PARTY : 'Your team is badly hurt, and the healer is right here. It costs nothing.', place: healerPlace(here, p.badges), count: null };
  }
  if (g.tracked !== null) {
    const t = questObjective(g.tracked, g, p, flags);
    if (t !== null) return t;
  }
  const tired = tiredObjective(g, p, here);
  if (tired !== null) return tired;
  if (g.step !== null) return stepObjective(g.step, here, flags);
  const b = nearestBeat(here, flags);
  // the hall is open: whoever stands in the capital is not sent across the world first
  const hall = b !== null && b.zoneId !== 'solenne' ? hallNext(flags) : null;
  if (b !== null && hall === null) {
    const lesson = b.battle === null ? null : lessonObjective(b.battle.trainerId, g, p, beatPlace(b, here, flags));
    if (lesson !== null) return lesson;
    return {
      id: `beat:${b.id}`,
      title: `Talk to ${shortName(beatSpeaker(b))}`,
      why: BEAT_WHY[b.id] ?? (b.battle !== null ? 'The story goes on here. Expect a battle.' : 'The story goes on here.'),
      place: beatPlace(b, here, flags),
      count: null,
    };
  }
  const next = GYMS.find((l) => !p.badges.includes(l.badge!)) ?? hallNext(flags) ?? undefined;
  const lesson = next === undefined ? null : lessonObjective(next.id, g, p, leaguePlace(next, here, flags));
  if (lesson !== null) return lesson;
  const team: Team = { party, box: g.inventory?.box ?? [], money: g.inventory?.money ?? 0, guests: g.guests ?? 0 };
  const gym = gymObjective(p, team, here, flags) ?? hallObjective(p, team, here, flags) ?? championObjective(p, team, here, flags) ?? recolourObjective(g, p, flags, null);
  // under-levelled for the next gym with a quest open: the quest is the better way to spend the levels
  if (gym === null || gym.id.startsWith('train:')) {
    for (const q of QUESTS) {
      if (q.kind === 'achievement' || q.kind === 'checklist' || p.quests[q.id] === undefined || p.questsClaimed.includes(q.id)) continue;
      const o = questObjective(q.id, g, p, flags);
      if (o !== null && o.place !== null) return o;
    }
  }
  return gym;
}
