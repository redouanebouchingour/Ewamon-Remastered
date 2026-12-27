/**
 * What else is worth a few steps here (.design/second-hour.md): the line under the objective. The routes hold raids, trees to cut,
 * brambles with something in them, trainers and a legendary, and until 2026-12-24 nothing said so: a player who kept to the road met grass
 * and nothing else. Pure over the save, the zone and the clock; only what the player can do this minute, never a locked thing.
 *
 * Best first: a raid that is open, a legendary that has woken, the road to Ewa Utopia; then the nearest of treasure the team can reach,
 * a trainer, something lying about close by.
 */
import { TALES, taleNext, talePlace, OBSTACLE_HM, RAID_HOTSPOTS, ROUND, ROUND_FLAGS, ROUND_SPINNER, ROUND_SPINNER_HOUSE, roundNext, zonePlan, bramblesFor, brambleFlag, fieldLead, fieldPowersOf, obstacleFlag, obstacleRefusal, raidDoneFlag, raidWindowAt, staticSpot, staticsFor, visitedFlag, zone as zoneDef } from '@ewa/content';
import type { BadgeId, LinkDir, RaidHotspot, ZoneId } from '@ewa/content';
import { habitatsOf } from '../data/dexInfo';
import { itemInfo, species, speciesName } from '../data/content';
import { questStatus, storyQuests } from '../data/quests';
import { storyFlagSet } from '../scene/dialogue';
import { HOMEWARD, HOMEWARD_FLAGS, homewardNext, LINE, LINE_FLAGS, lineNext, RING_FLAGS, RING_FORGE, ringNext } from '@ewa/content';
import { trailHere } from '../state/roamerTrail';
import type { RoamerTrailView } from '../state/roamerTrail';
import type { Inventory, Progression } from '../state/session';
import { minimapIcons } from '../world/minimapDraw';
import type { IconName } from '../ui/Icon';
import { DAYCARE } from '@ewa/content';
import { daycareNews } from '../state/daycareLessons';
import type { DaycareView } from '@ewa/protocol';
import { RECOLOUR_LAST, recolourNext, recolourThings, whereToFind } from '@ewa/content';
import { QUILL, VARN, isMissing } from './recolour';
import type { DexSave } from './recolour';

export interface Side {
  readonly id: string;
  readonly icon: IconName;
  readonly title: string;
  readonly note: string | null;
  readonly x: number;
  readonly z: number;
  /** lower = better */
  readonly rank: number;
  /** only this close (m, on foot); null = from anywhere in the zone */
  readonly within: number | null;
}

export interface SideInput {
  readonly progression: Pick<Progression, 'badges' | 'flags' | 'quests' | 'questsClaimed'> & DexSave;
  readonly inventory: (Pick<Inventory, 'party'> & Partial<Pick<Inventory, 'items' | 'box'>>) | null;
  readonly zoneId: ZoneId;
  /** the Daycare as the server last answered: a guest who has learned enough, or an egg, is worth a few steps in its town */
  readonly daycare?: DaycareView | null;
  readonly now: number;
  /** the trainer's own trail of the season's roamer */
  readonly trail?: RoamerTrailView | null;
  readonly playerId?: string;
}

const MINUTE = 60_000;
/** A raid is named this long before it opens. */
export const RAID_SOON_MS = 15 * MINUTE;
const TRAINER_WITHIN_M = 70;
const ITEM_WITHIN_M = 45;
/** The next track is only named once the player has gone the right way for a while. */
const TRAIL_WITHIN_M = 24;
const TALE_WITHIN_M = 50;

const utcDay = (ms: number): string => new Date(ms).toISOString().slice(0, 10);
const DAY_MS = 86_400_000;

/** The bells of Skyrend, step by step (content `roundNext`). */
const BELLS: Readonly<Record<string, readonly [string, string]>> = {
  [ROUND_FLAGS.book]: ['The eight bells of Skyrend', 'Rowan Vane can tell you why they do not ring'],
  [ROUND_FLAGS.wool]: ['Ottla the spinner', 'she knitted the socks on the bells'],
  [ROUND_FLAGS.bells]: ['A bird you can fly on', 'fly up and ring the eight bells'],
  [ROUND_FLAGS.oil]: ['The astronomer', 'she heard the bells and wants to talk to you'],
  [ROUND_FLAGS.lamps]: ['Eight lamps to light', 'fly one round, against the clock'],
};

/** The ring anvil of Cinderhold, step by step (content `ringNext`). */
const RINGS: Readonly<Record<string, readonly [string, string]>> = {
  [RING_FLAGS.heard]: ['The smith makes orb rings', 'ask how it works'],
  [RING_FLAGS.tongs]: ['Brann Sorrel has the tongs', 'you need them to make a ring, so ask him'],
  [RING_FLAGS.old]: ['A half-finished ring', 'finish it on the anvil at the end of the lava jetty'],
  [RING_FLAGS.own]: ['Make a ring of your own', 'the fire is still burning'],
};

/** The night line of Stormrook, step by step (content `lineNext`). */
const WIRE: Readonly<Record<string, readonly [string, string]>> = {
  [LINE_FLAGS.dark]: ['A child with a map', 'it shows which street is dark at night'],
  [LINE_FLAGS.reel]: ['A reel of wire', 'Dov Marrat still has one, ask him about it'],
  [LINE_FLAGS.strung]: ['The night line', 'light five lamps with one reel of wire, starting at the coil tower'],
  [LINE_FLAGS.lit]: ['The meter-reader', 'ask what the five new lamps cost'],
};

/** The walk home in Vesperveil, step by step (content `homewardNext`). */
const HOME: Readonly<Record<string, readonly [string, string]>> = {
  [HOMEWARD_FLAGS.asked]: ['A missing lantern', 'the lantern-maker needs your help to find out who takes it'],
  [HOMEWARD_FLAGS.walked]: ['A ghost who wants to go home', 'after dark, by the graveyard gate. Do not look round'],
  [HOMEWARD_FLAGS.nyx]: ['Nyx Hollow', 'tell her what you heard at the front door'],
};

/** This raid paid the player today: it pays again tomorrow. */
export function raidDone(hotspotId: string, flags: readonly string[], now: number): boolean {
  return flags.includes(raidDoneFlag(hotspotId, utcDay(now)));
}

/** The raids that still pay this trainer, the next to open first (one that is open now leads); one that paid today counts from tomorrow. */
export function raidsFor(badges: number, now: number, flags: readonly string[] = []): readonly { readonly raid: RaidHotspot; readonly from: number; readonly to: number }[] {
  return RAID_HOTSPOTS.filter((h) => badges >= h.minBadges)
    .map((raid) => ({ raid, ...raidWindowAt(raid.window, raidDone(raid.id, flags, now) ? (Math.floor(now / DAY_MS) + 1) * DAY_MS : now) }))
    .sort((a, b) => a.from - b.from);
}

/** A team this far under the boss still wins most raids: company steps up beside whoever stands there alone. */
const RAID_UNDER = 4;

/** The next raid this team is up to, open now or within `ahead` ms; null when there is none. The hardest of those that open together. */
export function nextRaid(badges: number, best: number, now: number, ahead: number, flags: readonly string[] = []): ReturnType<typeof raidsFor>[number] | null {
  const up = raidsFor(badges, now, flags).filter((r) => r.raid.boss.level <= best + RAID_UNDER && r.from - now <= ahead);
  return up.filter((r) => r.from === up[0]!.from).sort((a, b) => b.raid.boss.level - a.raid.boss.level)[0] ?? null;
}

/** "19:00" on the player's own clock. */
export const clockTime = (ms: number): string => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

export function sidesFor(g: SideInput): readonly Side[] {
  const { progression: p, zoneId, now } = g;
  const z = zoneDef(zoneId);
  const flags = storyFlagSet(p.flags, p.badges as readonly BadgeId[]);
  const party = g.inventory?.party ?? [];
  const items = g.inventory?.items ?? {};
  const typesOf = (id: string): readonly string[] => species(id)?.types ?? [];
  const best = Math.max(0, ...party.map((c) => c.level));
  const out: Side[] = [];

  for (const { raid, from, to } of raidsFor(p.badges.length, now, p.flags)) {
    if (raid.zoneId !== zoneId || from - now > RAID_SOON_MS) continue;
    // a newcomer's first walk is not the time for a giant nine levels up
    if (p.badges.length === 0 && raid.boss.level > best + RAID_UNDER) continue;
    const left = Math.max(1, Math.round((to - now) / MINUTE));
    out.push({ id: `raid:${raid.id}`, icon: 'orb', title: `Raid: ${speciesName(raid.boss.species)}, Lv ${raid.boss.level}`, note: now < from ? `opens at ${clockTime(from)}` : `open for ${left} more min`, x: raid.x, z: raid.z, rank: 0, within: null });
  }
  for (const s of staticsFor(zoneId)) {
    if (s.interior !== undefined || flags.has(s.flag) || !awake(s.when, flags)) continue;
    out.push({ id: `static:${s.species}`, icon: 'star', title: 'A legendary Ewamon has woken up here', note: `Lv ${s.level}. Bring orbs`, ...staticSpot(s), rank: 1, within: null });
  }
  const trail = trailHere(g.trail ?? null, g.playerId ?? '', zoneId);
  if (trail !== null) {
    // the first track is named from anywhere; from there on the tracks themselves say where to look
    const first = trail.open === 1 && !trail.lair;
    const at = trail.lair ? trail.plan.lair : trail.plan.tracks[trail.open - 1]!;
    out.push({ id: `trail:${g.trail!.leg}:${trail.lair ? 'lair' : trail.open}`, icon: 'star', title: trail.lair ? `${speciesName(g.trail!.species)}, right here` : first ? 'Tracks beside the road' : 'More tracks', note: first ? 'follow them to a legendary Ewamon' : trail.lair ? 'bring orbs' : null, x: at.x, z: at.z, rank: 1, within: first ? null : TRAIL_WITHIN_M });
  }
  if (zoneId === ROUND.zoneId) {
    const next = roundNext(flags);
    // in a hall somebody is found by the door
    const who = next?.npc == null ? null : (z.npcs.find((n) => n.id === next.npc) ?? null);
    const door = next?.npc === ROUND_SPINNER ? zonePlan(zoneId).doors.find((d) => d.building === ROUND_SPINNER_HOUSE)?.approach ?? null : null;
    const at = who ?? door ?? ROUND.perch;
    const say = next === null ? null : BELLS[next.flag];
    if (say != null) out.push({ id: `bells:${next!.flag}`, icon: 'star', title: say[0], note: say[1], x: at.x, z: at.z, rank: 1, within: null });
  }
  // a side story: whoever begins one is worth a word when the player comes by; once it is begun, its next step is
  for (const t of TALES) {
    const step = taleNext(t, flags);
    if (step === null || step.zoneId !== zoneId) continue;
    out.push({ id: `tale:${step.flag}`, icon: 'star', title: step.guide[0], note: step.guide[1], ...talePlace(step), rank: step === t.steps[0] ? 2 : 0, within: step === t.steps[0] ? TALE_WITHIN_M : null });
  }
  if (zoneId === LINE.zoneId) {
    const next = lineNext(flags); const say = next === null ? null : WIRE[next.flag];
    const at = next?.npc == null ? LINE.start : (z.npcs.find((n) => n.id === next.npc) ?? LINE.start);
    if (say != null) out.push({ id: `line:${next!.flag}`, icon: 'star', title: say[0], note: say[1], x: at.x, z: at.z, rank: 1, within: null });
  }
  if (zoneId === HOMEWARD.zoneId) {
    const next = homewardNext(flags); const say = next === null ? null : HOME[next.flag];
    const at = next?.npc == null ? HOMEWARD.hook : (z.npcs.find((n) => n.id === next.npc) ?? HOMEWARD.hook);
    if (say != null) out.push({ id: `home:${next!.flag}`, icon: 'star', title: say[0], note: say[1], x: at.x, z: at.z, rank: 1, within: null });
  }
  if (zoneId === RING_FORGE.zoneId) {
    const next = ringNext(flags); const say = next === null ? null : RINGS[next.flag];
    const at = next?.npc == null ? RING_FORGE.stand : (z.npcs.find((n) => n.id === next.npc) ?? RING_FORGE.stand);
    if (say != null) out.push({ id: `rings:${next!.flag}`, icon: 'star', title: say[0], note: say[1], x: at.x, z: at.z, rank: 1, within: null });
  }
  // the grey places: Quill's question, then every spot of the place one stands in (whoever is in the Dex already first), then Varn
  const colour = recolourNext(flags);
  const asks = colour === null || colour.kind === 'place' || colour.zoneId !== zoneId ? undefined : z.npcs.find((n) => n.id === (colour.kind === 'list' ? QUILL : VARN));
  if (asks !== undefined) out.push({ id: `colour:${colour!.kind}`, icon: 'star', title: zoneId === RECOLOUR_LAST ? 'Varn is waiting for you' : 'Quill has a question for you', note: zoneId === RECOLOUR_LAST ? 'this is the last grey place' : 'it is about the places that are still grey', x: asks.x, z: asks.z, rank: 1, within: null });
  for (const t of colour?.kind === 'list' ? [] : recolourThings(zoneId, flags)) {
    if (t.kind === 'friend') out.push({ id: t.id, icon: 'heart', title: `${speciesName(t.place.friend.species)} came back here`, note: 'talk to it, it wants to come with you', x: t.x, z: t.z, rank: 1, within: null });
    else {
      const missing = isMissing(t.spot.species, p, g.inventory);
      out.push({ id: t.id, icon: 'star', title: `Call back ${speciesName(t.spot.species)}`, note: missing ? `catch one first. ${whereToFind(t.spot.species, zoneId).slice(0, -1)}` : 'it used to live here', x: t.spot.x, z: t.spot.z, rank: missing ? 2 : 1, within: null });
    }
  }
  for (const [dir, to] of Object.entries(z.links) as [LinkDir, ZoneId][]) {
    const wild = zoneDef(to);
    if (wild.kind !== 'wild' || flags.has(visitedFlag(to)) || (wild.gate !== null && !p.badges.includes(wild.gate))) continue;
    const exit = minimapIcons(zoneId).find((i) => i.kind === 'exit' && i.dir === dir);
    if (exit !== undefined) out.push({ id: `road:${to}`, icon: 'map', title: `The road to ${wild.name}`, note: 'the wild area is open to you', x: exit.x, z: exit.z, rank: 2, within: null });
  }
  for (const o of z.obstacles ?? []) {
    if (flags.has(obstacleFlag(zoneId, o.id)) || obstacleRefusal(o.kind, items, party.map((c) => typesOf(c.speciesId))) !== null) continue;
    out.push({ id: `clear:${o.id}`, icon: 'leaf', title: o.kind === 'tree' ? 'A small tree you can cut' : 'A boulder you can move', note: `${itemInfo(OBSTACLE_HM[o.kind]).name}. Something is behind it`, x: o.x, z: o.z, rank: 3, within: null });
  }
  const news = zoneId === DAYCARE.zoneId ? daycareNews(g.daycare ?? null, now) : null;
  const keeper = news === null ? undefined : zonePlan(zoneId).doors.find((d) => d.building === DAYCARE.building)?.approach;
  if (news !== null && keeper !== undefined) out.push({ id: 'daycare', icon: 'heart', title: news, note: null, x: keeper.x, z: keeper.z, rank: 2, within: null });
  const lead = fieldLead(party);
  const lights = (id: string): boolean => fieldPowersOf(typesOf(id)).includes('light');
  const fire = party.find((c) => c.hp > 0 && lights(c.speciesId));
  if (fire !== undefined) {
    const leads = lead !== null && lights(lead.speciesId);
    for (const b of bramblesFor(zoneId)) {
      if (flags.has(brambleFlag(zoneId, b.id))) continue;
      out.push({ id: `burn:${b.id}`, icon: 'leaf', title: 'Brambles with something inside', note: leads ? 'your lead can burn them' : `put ${fire.nickname ?? speciesName(fire.speciesId)} in front to burn them`, x: b.x, z: b.z, rank: 3, within: null });
    }
  }
  for (const t of z.trainers) {
    // a story trainer waits for their scene; the guide itself leads there
    if (flags.has(`trainer:${t.id}:beaten`) || t.id.startsWith('sable') || t.rematchDays === null) continue;
    out.push({ id: `trainer:${t.id}`, icon: 'sword', title: `${t.name} wants a battle`, note: `up to Lv ${Math.max(...t.team.map((m) => m.level))}`, x: t.x, z: t.z, rank: 5, within: TRAINER_WITHIN_M });
  }
  for (const i of z.items) {
    if (flags.has(`item:${zoneId}:${i.id}`)) continue;
    out.push({ id: `item:${i.id}`, icon: 'bag', title: 'An item on the ground', note: null, x: i.x, z: i.z, rank: 6, within: ITEM_WITHIN_M });
  }
  return out;
}

/** A static's `when`: a badge or a flag. */
function awake(when: string | null, flags: ReadonlySet<string>): boolean {
  return when === null || flags.has(when.startsWith('flag:') ? when.slice(5) : when);
}

/** From this rank on the nearest thing goes first, whatever it is: a treasure across the zone never hides the trainer round the corner. */
const BY_DISTANCE = 3;

/** The one to show from (x, z): the best rank in reach, then the nearest; `last` stays unless something is clearly nearer or it is out of reach. */
export function pickSide(sides: readonly Side[], x: number, z: number, last: string | null): Side | null {
  let best: Side | null = null;
  let bestD = Infinity;
  for (const s of sides) {
    const d = Math.hypot(s.x - x, s.z - z) * (s.id === last ? 0.6 : 1);
    if (s.within !== null && d > s.within) continue;
    const [a, b] = [Math.min(s.rank, BY_DISTANCE), Math.min(best?.rank ?? Infinity, BY_DISTANCE)];
    if (best === null || a < b || (a === b && d < bestD)) {
      best = s;
      bestD = d;
    }
  }
  return best;
}

/** What an open quest still wants that lives here at this hour: "Fennorange lives in this grass". Null when there is nothing. */
export function questSpeciesHere(p: Pick<Progression, 'quests' | 'questsClaimed'>, zoneId: ZoneId, night: boolean, fishes: boolean): { readonly speciesId: string; readonly text: string } | null {
  for (const q of storyQuests()) {
    if (questStatus(q, p) !== 'active') continue;
    for (const o of q.objectives) {
      if (o.objective.kind !== 'catchSpecific' || p.quests[q.id]?.[o.id]?.done === true) continue;
      const h = habitatsOf(o.objective.species).find((v) => v.zoneId === zoneId);
      if (h === undefined || (h.time !== 'any' && (h.time === 'night') !== night) || (!h.land && !fishes)) continue;
      return { speciesId: o.objective.species, text: `${speciesName(o.objective.species)} ${h.land ? 'lives in this grass' : `bites here${night ? ' tonight' : ''}`}` };
    }
  }
  return null;
}
