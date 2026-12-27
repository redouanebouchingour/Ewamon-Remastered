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
  'mire_route.forager_pim': "That giant is standing on my best mushrooms! I'll help you.",
  'mire_route.bug_catcher': "I didn't dare to go near it alone. Can I battle with you?",
  'ash_route.kindler': "My Fire types and I will help you. Let's show that giant what we can do!",
  'ash_route.hiker': "I only came up here for the view, but I won't let you battle that giant alone.",
  'tide_route.swimmer': "I swam past it this morning, and it scared me! Let's battle it together.",
  'tide_route.fisher': "I've always wanted to catch something big. This one is too big for me alone, so let's do it together!",
  'galvan_route.rocker': 'Room for one more? My team is loud, and we love a big battle!',
  'galvan_route.guard': "It's my job to keep the Galvan Span safe. I'll battle next to you.",
  'deepcut_route.breaker': "I break rocks all day. A giant can't be much harder. Count me in!",
  'deepcut_route.digger': "I think I woke it up with my digging. Sorry! I'll help you.",
  'hollow_route.medium': "Don't be scared. I'm with you, and so are my Ewamon.",
  'hollow_route.clerk': "I work for the Office, but I won't just stand here and watch. Let me help you.",
  'siege_route.sentinel': "I've been standing guard here for six years. Finally there's something to do! I'll help you.",
  'siege_route.engineer': "I came here to look for scrap metal, not for a giant! But I won't leave you alone with it.",
  'ascent_route.tamer': "I train Dragons, so a giant doesn't scare me. I'm on your side.",
  'ascent_route.warden_pilgrim': "I came up here for some peace and quiet. Let's calm this giant down together.",
  verdant_gym: 'Last time we battled each other. Today I get to battle on your side! How nice!',
  blaze_gym: 'A giant! Wonderful! My Fire types and I will help you!',
  tidal_gym: "That's a big one. I'll come with you. You lead, and I'll follow.",
  volt_gym: 'Look at the size of that giant! Let me help, let me help!',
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
