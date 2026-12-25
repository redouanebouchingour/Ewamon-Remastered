/**
 * The guide's answer to "what now?" (.design/first-hour.md): one objective, why it is worth doing, and the place it
 * happens. Pure over the save. What wins, in order: a team that cannot fight goes to the healer; the quest the player
 * tracks; the opening's own step while Prof. Wynn's card runs; the story's next scene, the nearest one when several are open; a started
 * quest; the next badge.
 * Beaten twice by whoever comes next, the player hears what to bring first (`lesson.ts`).
 *
 * A place in another zone carries no coordinates: the way there is a road, and working out where in a zone something stands
 * lays out the whole zone (tens of ms), so that waits until the player is in it. `guide/route.ts` turns the place into a way.
 */
import { ROUND, ROUND_FLAGS, ROUND_FLAG_IDS, TALES, lampGuests, roundNext, talePlace } from '@ewa/content';
import { LEAGUE, LEGENDARY_STATICS, QUESTS, STORY, ZONE_ORDER, beatDoneFlag, interiorLeaders, interiorNpcs, interiorTrainers, interiorsFor, staticSpot, staticsFor, visitedFlag, zone as zoneDef, zonePlan } from '@ewa/content';
import type { BadgeId, LeagueTrainer, QuestObjective, StoryBeat, ZoneId } from '@ewa/content';
import { beatSpeaker, storyFlagSet } from '../scene/dialogue';
import { HOMEWARD, HOMEWARD_FLAGS, LINE, LINE_FLAGS, RING_FLAGS, RING_FORGE } from '@ewa/content';
import { HABITAT_ZONES, habitatsOf } from '../data/dexInfo';
import { displayName, itemInfo, maxHpOf, zoneName } from '../data/content';
import { objectivesOf, questById, questStatus } from '../data/quests';
import type { Inventory, Progression } from '../state/session';
import { LESSON_LEVELS, LESSON_LOSSES, grown, lessonFoe, lessonFor, levelLine, lessonLine } from './lesson';
import { CHALLENGES, RIFT_ORB, championProgress, challengeFoe, nextChallenge } from './champion';
import type { Challenge } from './champion';
import { DAYCARE, isFallen } from '@ewa/content';
import { adviceFor, growZone } from './train';
import type { Advice } from './train';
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
  const free = `The healer ${place === null || place.zoneId === here ? 'here' : `in ${zoneName(place.zoneId)}`} sees to the whole team for nothing.`;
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
      const told = TALES.flatMap((t) => t.steps).find((s) => s.flag === o.flag);
      if (told !== undefined) { const at = talePlace(told); return from === told.zoneId ? spot(told.zoneId, at.x, at.z, told.guide[0]) : wholeZone(told.zoneId); }
      const c = CHALLENGES.find((x) => x.flag === o.flag);
      return c === undefined ? null : challengePlace(c, from, flags);
    }
    default:
      return null;
  }
}

/** Where a name on the Champion's road waits. */
function challengePlace(c: Challenge, from: ZoneId | null, flags: ReadonlySet<string>): Place | null {
  if (c.kind !== 'legend') return trainerPlace(c.who, from, flags);
  if (from !== c.zoneId) return wholeZone(c.zoneId);
  const s = staticsFor(c.zoneId).find((v) => v.species === c.who) ?? LEGENDARY_STATICS.find((v) => v.species === c.who)!;
  const at = staticSpot(s);
  return spot(c.zoneId, at.x, at.z, 'Something old', interiorOf(c.zoneId, at.x, at.z));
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
  verdant_gym: 'She measures everything. That will include you.',
  blaze_gym: 'Whoever beats him gets soup.',
  tidal_gym: 'Bring a towel.',
  volt_gym: 'Keep your hands off the railing.',
  stone_gym: 'She will not be the one who moves first.',
  phantom_gym: 'She will ask you to sit down first. Do.',
  iron_gym: 'He is proud of his door. Say something about the door.',
};

/** The next gym, and a word on whether the team is ready for it. */
/** What Sylvane judges: the wind of his hall blows over the town too, and there is a bird to feel it on (.design/skyrend.md). */
function skyWord(flags: ReadonlySet<string>): string {
  return flags.has(ROUND_FLAGS.bells) ? 'The wind in his hall is the one you flew in: behind you first, then behind him.' : 'The wind in his hall is the one over the town. Ring the bells first, and you have felt it.';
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
    why: advice !== null && advice.wild !== null ? `${kind}, and none of yours has an answer. ${advice.wild}` : `${kind}. ${l.id === 'draco_gym' ? skyWord(flags) : `${GYM_WORD[l.id]!} Badge ${n} of 8.`}`,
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
    why: advice?.line ?? `Their strongest is Lv ${top}, yours is Lv ${best}. ${zoneId === null ? 'Wild battles and trainers on the road close the gap.' : `${zoneName(zoneId)} is the place to grow.`}`,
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
    ? `${kind}. ${last ? 'The last one. Then you are told the name.' : `Fight ${n} of ${HALL.length}. The nurse stands by the door, and it is free to go back to her.`}`
    : advice.wild !== null ? `${kind}, ${nth}, and none of yours has an answer. ${advice.wild}` : `${kind}, ${nth}. ${advice.line}`;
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
  if (orb !== undefined) return { id: 'road:orb', title: 'Pick up what lies here', why: 'An Aether Orb. It never misses, so keep it for the old power you want most.', place: spot(RIFT_ORB.zoneId, orb.x, orb.z, 'Aether Orb'), count: championProgress(flags) };
  const best = bestLevel(team.party);
  const need = Math.max(0, c.level - TRAIN_GAP - best);
  const foe = challengeFoe(c);
  const grow = (level: number): ZoneId | null => growZone(level, best, p.badges, (z) => (from === null ? 0 : travelHops(from, z, visited)), true);
  const advice = foe === null ? null : adviceFor({ foe, leagueId: c.kind === 'leader' ? c.who : null, ...team, badges: p.badges, best, missing: need, champion: true, grow });
  if (foe !== null && need > 0 && team.party.length > 0) return trainObjective(`road:train:${c.id}`, foe.name, c.level, best, advice, grow(best), from, p.badges);
  const word = need > 0 ? ` Yours is Lv ${best}: the Rift Below and Ewa Utopia have the strongest wild ones.` : '';
  const why = advice === null || c.short === undefined ? `Lv ${c.level}. ${c.line}${word}` : advice.wild !== null ? `${c.short}, and none of yours has an answer. ${advice.wild}` : `${c.short}. ${advice.line}`;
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
  const again = 'Or walk straight back in.';
  if (l.wild !== null) {
    return { id: id('find'), title: `Bring a ${l.type} move for ${foe.name}`, why: [lessonLine(l), level, again].filter((x) => x !== null).join(' '), place: grassPlace(g.zoneId, [l.wild.zoneId], p.badges), count: null };
  }
  if (level !== null || !grown(l)) {
    return { id: id('train'), title: `Train for ${foe.name}`, why: [lessonLine(l), level, again].filter((x) => x !== null).join(' '), place: grassPlace(g.zoneId, GRASS_ZONES, p.badges), count: grown(l) ? { value: l.best, target: l.top } : { value: l.own!.creature.level, target: l.top - LESSON_LEVELS } };
  }
  return { id: id('ready'), title: `Challenge ${foe.name} again`, why: lessonLine(l), place: back, count: null };
}

const BEAT_WHY: Readonly<Record<string, string>> = {
  first_witness: 'She has your partner, and the device that records the ones you meet.',
  mire_rival: 'Your rival waits on the road. Beat them and the way to your first gym opens.',
  grove_stone: 'The gym leader wants to show you what is wrong with the light. After that she will fight you.',
  bloom_after: 'You hold her badge. She has something for the road east.',
  first_harvest: 'Someone in a grey coat is at work on the road past Cinderhold. Something is about to happen to a hedge.',
  forge_gratitude: 'Karn runs the second gym, in the forge. He will only fight you once you have heard his side.',
  sable_livery: 'Sable is out on the marsh, in a grey coat now. They have been training: expect three at Lv 18.',
  drowned_harbour: 'He runs the third gym and has a rod for you. With it you can fish anywhere there is water.',
  current_after: 'You hold his badge. He has something that takes you across deep water.',
  grid_numbers: 'She runs the fourth gym, and knows where forty per cent of the power goes at night.',
  the_lineman: 'An old lineman on the span knows about the pylons. After him, the fourth gym.',
  sable_refuses: 'Sable stands on the road past the mines. The road north of here leads to Ewa Utopia, too.',
  the_seam: 'She runs the fifth gym, on top of something that is not rock.',
  fault_after: 'You hold her badge. She has a paper only your device can read, and something that moves boulders.',
  grove_gone: 'She hears the Observatory through her window, and last night she heard a road you know. She runs the sixth gym.',
  wraith_after: 'You hold her badge. She knows how you get into the Observatory.',
  the_holding: 'The Office keeps its book here, and everything it bought. The gate is open to you.',
  the_ledger: 'She runs the Office. She says you may read all of it.',
  sables_turn: 'Sable has read the line about Mire Route. Expect five at Lv 38.',
  escorted_out: 'She has to see you out, and she does it properly. Expect five at Lv 39. Heal first.',
  the_requisition: 'He runs the seventh gym, and the Office wants the ground under it. He has a parcel for you, too.',
  siege_of_forgewall: 'He comes for the gate at noon. Five at Lv 40, with the whole town watching.',
  sable_beside: 'Sable waits on the road to the last gym, without the coat.',
  star_counts: 'He runs the eighth gym, and keeps three hundred years of star charts.',
  shrine_of_first_night: 'The oldest shrine there is, on the way to the capital. Something is counted here.',
  permanence_notice: 'The Comptroller has something to announce, in the capital, in public.',
  restore_the_grove: 'She is on Mire Route, where the hedge went grey, and she thinks you can bring it back. With fast travel to Mirevale it is around the corner.',
  spire_withdrawal: 'She is at the top, at the lens, and she is early. Six at Lv 50: come healed.',
  three_holds: 'Something came loose when the lens turned. She saw where it went.',
  capital_thinning: 'The city has forgotten its own name. He knows who has not.',
  wardens_charge: 'She waits in the league hall. After her, four fights and a name.',
  name_restored: 'You won. There is something you have earned being told.',
  the_new_column: 'He has changed the book. It is worth hearing what he wrote.',
  rift_edge: 'She is at the bottom, below Marrowdig, looking at what was for sale. The last page of the story.',
};

function questObjective(id: string, p: Progression, from: ZoneId | null, flags: ReadonlySet<string>): Objective | null {
  const q = questById(id);
  if (q === undefined) return null;
  const status = questStatus(q, p);
  if (status === 'ready') return { id: `claim:${q.id}`, title: `Claim "${q.title}"`, why: 'It is done. Your reward waits in Quests.', place: null, count: null };
  if (status !== 'active') return null;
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
    return { id: 'heal:hurt', title: 'Heal your team first', why: healsFromParty(here) ? HEAL_IN_PARTY : 'They are worn out, and the healer is right here. It costs nothing.', place: healerPlace(here, p.badges), count: null };
  }
  if (g.tracked !== null) {
    const t = questObjective(g.tracked, p, here, flags);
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
      why: BEAT_WHY[b.id] ?? (b.battle !== null ? 'The story goes on here. Expect a fight.' : 'The story goes on here.'),
      place: beatPlace(b, here, flags),
      count: null,
    };
  }
  const next = GYMS.find((l) => !p.badges.includes(l.badge!)) ?? hallNext(flags) ?? undefined;
  const lesson = next === undefined ? null : lessonObjective(next.id, g, p, leaguePlace(next, here, flags));
  if (lesson !== null) return lesson;
  const team: Team = { party, box: g.inventory?.box ?? [], money: g.inventory?.money ?? 0, guests: g.guests ?? 0 };
  const gym = gymObjective(p, team, here, flags) ?? hallObjective(p, team, here, flags) ?? championObjective(p, team, here, flags);
  // under-levelled for the next gym with a quest open: the quest is the better way to spend the levels
  if (gym === null || gym.id.startsWith('train:')) {
    for (const q of QUESTS) {
      if (q.kind === 'achievement' || q.kind === 'checklist' || p.quests[q.id] === undefined || p.questsClaimed.includes(q.id)) continue;
      const o = questObjective(q.id, p, here, flags);
      if (o !== null && o.place !== null) return o;
    }
  }
  return gym;
}
