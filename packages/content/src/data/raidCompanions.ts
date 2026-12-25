/**
 * Raid companions (SPEC §30.4.7, 2026-12-24): whoever stands before a giant without enough trainers gets company. Free seats go to the teams
 * other trainers left behind (ghosts, `data/ghosts.ts`), then to people of the world: the trainers who live on that route, and in Ewa
 * Utopia two of the gym leaders. A real trainer who joins always takes a companion's place.
 *
 * Here: who they are, what they say when they step up, and what a raid's own ids look like. The server picks and plays them
 * (`game/raidCompanions.ts`).
 */
import type { RaidHotspot, ZoneDef } from '../types';
import { ghostOwner } from './ghosts';
import { LEAGUE } from './league';

const PREFIX = 'npc:';

/** A companion's id on the damage board and in the seats: `npc:<trainer>` or `ghost:<username>`; a real trainer has a uuid. */
export function raidCompanionId(trainerId: string): string {
  return `${PREFIX}${trainerId}`;
}

export function isRaidCompanion(id: string): boolean {
  return id.startsWith(PREFIX) || ghostOwner(id) !== null;
}

/** Their levels against the boss's: a person of the world stands a tenth under it; a ghost holds back to at most it. */
export function companionLevel(bossLevel: number): number {
  return Math.max(2, bossLevel - Math.round(bossLevel / 10));
}
/** A ghost joins when its best creature is at most this far under the boss. */
export const COMPANION_GHOST_SPAN = 10;
/** How many creatures a companion brings. */
export const COMPANION_TEAM = 3;

/** What each of them says on stepping up; a ghost says nothing. */
const LINES: Readonly<Record<string, string>> = {
  'mire_route.forager_pim': 'That thing sits on my best mushrooms. I am in.',
  'mire_route.bug_catcher': 'I have been waiting for somebody braver than me.',
  'ash_route.kindler': 'Fire against fire. Somebody has to be the hotter one.',
  'ash_route.hiker': 'I only came up here for the view. Well. Look at that.',
  'tide_route.swimmer': 'I swam past it this morning. Not doing that again alone.',
  'tide_route.fisher': 'I said I wanted a big one to bite, just once. I take it back. I am in.',
  'galvan_route.rocker': 'You hear that hum? That is my cue.',
  'galvan_route.guard': 'The span stays open on my watch. Beside you, then.',
  'deepcut_route.breaker': 'Stone breaks where it is tired. We will tire it.',
  'deepcut_route.digger': 'I dug it loose. The least I can do is help.',
  'hollow_route.medium': 'It is not angry. It is only very old. Stay close to me.',
  'hollow_route.clerk': 'This is nowhere in my papers. I shall help you, and write nothing down.',
  'siege_route.sentinel': 'Two in front, one behind. Like in the old days.',
  'siege_route.engineer': 'I built the wall it is leaning on. Let us move it along.',
  'ascent_route.tamer': 'Dragons respect a trainer who does not step back. So do I.',
  'ascent_route.warden_pilgrim': 'I climbed all this way for quiet. After this, then.',
  verdant_gym: 'You took my badge. Now take my side.',
  blaze_gym: 'Good. I was getting cold in there.',
  tidal_gym: 'All hands. You lead, I follow, just this once.',
  volt_gym: 'Finally something that can take a real charge!',
};

/** The person's line, or null (a ghost, somebody without one). */
export function companionLine(id: string): string | null {
  return id.startsWith(PREFIX) ? (LINES[id.slice(PREFIX.length)] ?? null) : null;
}

export interface CompanionPerson {
  readonly id: string;
  readonly name: string;
  readonly team: readonly string[];
}

/** The people who step up at this hotspot, in a fixed order. Never a story trainer: their scenes come first. */
export function raidPeople(h: Pick<RaidHotspot, 'id' | 'zoneId'>, zone: Pick<ZoneDef, 'trainers'>, dens: readonly { readonly id: string }[]): readonly CompanionPerson[] {
  const locals = zone.trainers.filter((t) => t.rematchDays !== null && t.requires === undefined);
  if (locals.length > 0) return locals.map((t) => ({ id: t.id, name: t.name, team: t.team.map((m) => m.species) }));
  // Ewa Utopia: two of the four leaders whose badges opened it, others at the next den
  const four = LEAGUE.filter((l) => l.stage === 'gym' && l.order <= 4);
  const k = Math.max(0, dens.findIndex((d) => d.id === h.id));
  return [four[k % 4]!, four[(k + 1 + (Math.floor(k / 4) % 2)) % 4]!].map((l) => ({ id: l.id, name: l.name, team: l.team.map((m) => m.species) }));
}
