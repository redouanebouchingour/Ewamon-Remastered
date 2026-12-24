/**
 * What else is worth a few steps here (.design/second-hour.md): the line under the objective. The routes hold raids, trees to cut,
 * brambles with something in them, trainers and a legendary, and until 2026-12-24 nothing said so: a player who kept to the road met grass
 * and nothing else. Pure over the save, the zone and the clock; only what the player can do this minute, never a locked thing.
 *
 * Best first: a raid that is open, a legendary that has woken, the road to Ewa Utopia; then the nearest of treasure the team can reach,
 * a trainer, something lying about close by.
 */
import { OBSTACLE_HM, RAID_HOTSPOTS, bramblesFor, brambleFlag, fieldLead, fieldPowersOf, obstacleFlag, obstacleRefusal, staticSpot, staticsFor, visitedFlag, zone as zoneDef } from '@ewa/content';
import type { BadgeId, LinkDir, RaidHotspot, ZoneId } from '@ewa/content';
import { habitatsOf } from '../data/dexInfo';
import { itemInfo, species, speciesName } from '../data/content';
import { questStatus, storyQuests } from '../data/quests';
import { storyFlagSet } from '../scene/dialogue';
import type { Inventory, Progression } from '../state/session';
import { minimapIcons } from '../world/minimapDraw';
import type { IconName } from '../ui/Icon';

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
  readonly progression: Pick<Progression, 'badges' | 'flags' | 'quests' | 'questsClaimed'>;
  readonly inventory: (Pick<Inventory, 'party'> & Partial<Pick<Inventory, 'items'>>) | null;
  readonly zoneId: ZoneId;
  readonly now: number;
}

const MINUTE = 60_000;
/** A raid is named this long before it opens. */
export const RAID_SOON_MS = 15 * MINUTE;
const TRAINER_WITHIN_M = 70;
const ITEM_WITHIN_M = 45;

/** A raid's window today: when it opens and closes (unix ms); the next one once today's is over. */
export function raidWindow(h: Pick<RaidHotspot, 'window'>, now: number): { readonly from: number; readonly to: number } {
  const d = new Date(now);
  const from = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), h.window.utcHour);
  const to = from + h.window.minutes * MINUTE;
  return now < to ? { from, to } : { from: from + 86_400_000, to: to + 86_400_000 };
}

/** The raids this trainer may join, the next to open first (one that is open now leads). */
export function raidsFor(badges: number, now: number): readonly { readonly raid: RaidHotspot; readonly from: number; readonly to: number }[] {
  return RAID_HOTSPOTS.filter((h) => badges >= h.minBadges)
    .map((raid) => ({ raid, ...raidWindow(raid, now) }))
    .sort((a, b) => a.from - b.from);
}

/** The next raid this team is up to, open now or within `ahead` ms; null when there is none. Up to: their best stands at the boss's level. Alone, most raids are won then. */
export function nextRaid(badges: number, best: number, now: number, ahead: number): ReturnType<typeof raidsFor>[number] | null {
  return raidsFor(badges, now).find((r) => r.raid.boss.level <= best && r.from - now <= ahead) ?? null;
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
  const out: Side[] = [];

  for (const { raid, from, to } of raidsFor(p.badges.length, now)) {
    if (raid.zoneId !== zoneId || from - now > RAID_SOON_MS) continue;
    const left = Math.max(1, Math.round((to - now) / MINUTE));
    out.push({ id: `raid:${raid.id}`, icon: 'orb', title: `Raid: ${speciesName(raid.boss.species)}, Lv ${raid.boss.level}`, note: now < from ? `opens at ${clockTime(from)}` : `open for ${left} more min`, x: raid.x, z: raid.z, rank: 0, within: null });
  }
  for (const s of staticsFor(zoneId)) {
    if (s.interior !== undefined || flags.has(s.flag) || !awake(s.when, flags)) continue;
    out.push({ id: `static:${s.species}`, icon: 'star', title: 'Something old has woken here', note: `Lv ${s.level}. Bring orbs`, ...staticSpot(s), rank: 1, within: null });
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
  const lead = fieldLead(party);
  const lights = (id: string): boolean => fieldPowersOf(typesOf(id)).includes('light');
  const fire = party.find((c) => c.hp > 0 && lights(c.speciesId));
  if (fire !== undefined) {
    const leads = lead !== null && lights(lead.speciesId);
    for (const b of bramblesFor(zoneId)) {
      if (flags.has(brambleFlag(zoneId, b.id))) continue;
      out.push({ id: `burn:${b.id}`, icon: 'leaf', title: 'Brambles with something in them', note: leads ? 'your lead can burn them' : `put ${fire.nickname ?? speciesName(fire.speciesId)} in front to burn them`, x: b.x, z: b.z, rank: 3, within: null });
    }
  }
  for (const t of z.trainers) {
    // a story trainer waits for their scene; the guide itself leads there
    if (flags.has(`trainer:${t.id}:beaten`) || t.id.startsWith('sable') || t.rematchDays === null) continue;
    out.push({ id: `trainer:${t.id}`, icon: 'sword', title: `${t.name} wants a battle`, note: `up to Lv ${Math.max(...t.team.map((m) => m.level))}`, x: t.x, z: t.z, rank: 5, within: TRAINER_WITHIN_M });
  }
  for (const i of z.items) {
    if (flags.has(`item:${zoneId}:${i.id}`)) continue;
    out.push({ id: `item:${i.id}`, icon: 'bag', title: 'Something on the ground', note: null, x: i.x, z: i.z, rank: 6, within: ITEM_WITHIN_M });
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
