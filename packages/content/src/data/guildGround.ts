/**
 * The guild's ground (SPEC §3.36, .design/together.md): a meadow in Mirevale where a guild builds, and the week's work that builds it.
 *
 * - **The work.** Every week (Monday to Monday, UTC) a guild has one thing to build. Its members build it by playing as they do anyway: each deed in
 *   `DEED_POINTS` adds points, the week's own kind counts double, a trainer adds at most `GUILD_DAY_CAP` a day. There is nothing to hand in.
 * - **Stages** are fixed totals, so more people always help and nobody who joins makes it harder: one trainer reaches the second in a week of ordinary
 *   evenings, three friends the third, ten the fourth, thirty the last.
 * - **Pay.** Each stage pays every member who added `GUILD_SHARE_MIN` themselves, once a week per trainer whatever guild they are in.
 * - **What stays.** A work that reached `GUILD_KEEP_STAGE` stands on the ground from then on, one of each; the ground is never lost while the guild lives.
 *
 * Everybody sees their own guild's ground there and nobody else's. It is a separate layer like the camps and the traces: walk-through, no `ZoneDef`.
 */
import { fnv1a32 } from '@ewa/core';
import type { ZoneId } from '../types';

export const GUILD_GROUND = Object.freeze({
  zoneId: 'mirevale' as ZoneId,
  /** the fire in its middle */
  x: 38, z: 23,
  reachM: 4,
});

export type GuildDeed = 'catch' | 'wildWin' | 'trainerWin' | 'raid' | 'find' | 'dream' | 'evolve' | 'bells' | 'trade' | 'fire';

/** What a deed adds to the week's work. */
export const DEED_POINTS: Readonly<Record<GuildDeed, number>> = Object.freeze({ wildWin: 1, trade: 1, catch: 2, evolve: 2, find: 2, trainerWin: 3, dream: 3, fire: 3, bells: 4, raid: 6 });

/** A trainer adds at most this much a day (UTC). */
export const GUILD_DAY_CAP = 40;
/** Who added less than this to their guild's week is not paid for it. */
export const GUILD_SHARE_MIN = 10;

export interface GuildStage {
  readonly at: number;
  readonly money: number;
  readonly items: Readonly<Record<string, number>>;
}

export const GUILD_STAGES: readonly GuildStage[] = Object.freeze<GuildStage[]>([
  { at: 30, money: 400, items: {} },
  { at: 80, money: 600, items: { crest_orb: 1 } },
  { at: 200, money: 1000, items: { crest_orb: 2 } },
  { at: 500, money: 1500, items: { prism_orb: 1 } },
  { at: 1200, money: 2500, items: { prism_orb: 2 } },
]);

/** From this stage on the week's work stays on the ground for good. */
export const GUILD_KEEP_STAGE = 2;

export const GUILD_WORKS = ['table', 'well', 'garden', 'stall', 'cart', 'tents'] as const;
export type GuildWorkId = (typeof GUILD_WORKS)[number];

export interface GuildWork {
  readonly id: GuildWorkId;
  readonly name: string;
  /** what the week is about, one line */
  readonly line: string;
  /** the deed that counts double this week, and how it is asked for */
  readonly double: GuildDeed;
  readonly ask: string;
  /** where it stands, from the fire (m), and which way it looks (radians) */
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

const ring = (k: number, r = 6.4): { readonly x: number; readonly z: number; readonly yaw: number } => {
  const a = -Math.PI / 2 + (k / 6) * Math.PI * 2 + Math.PI / 6;
  return { x: Math.round(Math.cos(a) * r * 10) / 10, z: Math.round(Math.sin(a) * r * 10) / 10, yaw: Math.round((-a - Math.PI / 2) * 100) / 100 };
};

export const GUILD_WORK: Readonly<Record<GuildWorkId, GuildWork>> = Object.freeze({
  table: { id: 'table', name: 'the long benches', line: 'Benches and a table, so that nobody has to sit in the wet grass.', double: 'trainerWin', ask: 'Battles you win against trainers count double this week.', ...ring(0) },
  well: { id: 'well', name: 'the well', line: 'With a well, nobody has to walk to the river for water any more.', double: 'raid', ask: 'Raids you win count double this week.', ...ring(1) },
  garden: { id: 'garden', name: 'the turnip bed', line: 'Six rows of turnips. The wild Ewamon will probably eat the first one.', double: 'catch', ask: 'Every Ewamon you catch counts double this week.', ...ring(2) },
  stall: { id: 'stall', name: 'the soup stall', line: 'Hot soup for everybody, with a roof over it against the rain.', double: 'find', ask: 'Finds count double this week: dig, dive and burn brambles.', ...ring(3) },
  cart: { id: 'cart', name: 'the cart', line: 'The cart still needs two more wheels, and those are coming from Cinderhold.', double: 'evolve', ask: 'Every evolution counts double this week.', ...ring(4) },
  tents: { id: 'tents', name: 'the tents', line: 'Tents, so that friends who come late can stay the night.', double: 'dream', ask: 'Every floor of the Dreamrift or the Giant Den counts double this week.', ...ring(5) },
});

/** Mondays (UTC) since 1970: the week a deed falls in. 1970 began on a Thursday. */
export const guildWeek = (ms: number): number => Math.floor((Math.floor(ms / 86_400_000) + 3) / 7);
export const guildDay = (ms: number): number => Math.floor(ms / 86_400_000);
/** When week `w` ends (ms). */
export const guildWeekEnds = (w: number): number => ((w + 1) * 7 - 3) * 86_400_000;

/** The work of week `weekIndex`: all six in turn, in an order of the guild's own, so its ground is full after six good weeks. */
export function guildWorkOf(guildId: string, weekIndex: number): GuildWork {
  const from = fnv1a32(guildId) % GUILD_WORKS.length;
  const i = (((from + weekIndex) % GUILD_WORKS.length) + GUILD_WORKS.length) % GUILD_WORKS.length;
  return GUILD_WORK[GUILD_WORKS[i]!];
}

/** What a member hears when their guild reaches a stage. */
export function guildStageText(stage: number, w: GuildWork): string {
  const name = `${w.name[0]!.toUpperCase()}${w.name.slice(1)}`;
  const many = w.id === 'table' || w.id === 'tents';
  switch (stage) {
    case 1:
      return `Your guild has started to build ${w.name}! The crates are on your meadow in Mirevale.`;
    case 2:
      return `${name} ${many ? 'are' : 'is'} finished! You can see ${many ? 'them' : 'it'} on your meadow in Mirevale, and ${many ? 'they stay' : 'it stays'} there.`;
    case 3:
      return "Well done! Four lanterns now hang round your guild's fire.";
    case 4:
      return "Great work! Your guild's banner is up, and people can see it from the east road.";
    default:
      return 'Fantastic! Your guild has finished everything there is to build this week, and the fire burns higher than ever.';
  }
}

/** Points for a list of deeds in a week whose double is `double`. */
export function deedPoints(deeds: readonly GuildDeed[], double: GuildDeed): number {
  return deeds.reduce((n, d) => n + DEED_POINTS[d] * (d === double ? 2 : 1), 0);
}

/** 0 = not a stage yet, 1..5. */
export function guildStage(points: number): number {
  return GUILD_STAGES.filter((s) => points >= s.at).length;
}

/** The stages a trainer may be paid for now, of those the guild reached. */
export function payableStages(points: number, mine: number, paid: readonly number[]): readonly number[] {
  if (mine < GUILD_SHARE_MIN) return [];
  return GUILD_STAGES.map((_, i) => i + 1).filter((s) => s <= guildStage(points) && !paid.includes(s));
}
