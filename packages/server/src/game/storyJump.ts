/**
 * Story jump: put a player's save at a story point. The points are the end states the headless progression walk
 * records (`test/fixtures/progression/<leg>.json`, `pnpm test:progression` with EWA_PROGRESSION_WRITE=1): the
 * player's rows in the eight progression tables. The admin page's `POST /admin/story` and the `seed:progression`
 * script both load fixtures here and write them through persist `seedRepo`.
 *
 *   leg     ends at        holds
 *   act1    tide_route     3 badges (bloom ember current), Act I done
 *   act2    siege_route    7 badges, Act II done, raikitsune / bankaiser beaten
 *   act3a   solenne        8 badges, the three holds loosed, the Wardens + Champion beaten (the title)
 *   act3b   the_rift       + zenryu, hyoryu, titanox, astaroth, necrion, voidraxis
 *   act3c   mire_route     everything: all 34 beats, 10 statics, every league row
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { StoryLeg } from '@ewa/protocol';
import type { SeedRows } from '@ewa/persist';

export interface StoryFixture {
  readonly leg: StoryLeg;
  readonly username: string;
  readonly rows: SeedRows;
}

const HERE = dirname(fileURLToPath(import.meta.url));

/** Where the walk writes its fixtures. */
export function storyFixturePath(leg: StoryLeg): string {
  return join(HERE, '..', '..', 'test', 'fixtures', 'progression', `${leg}.json`);
}

const ISO_TS = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;

/**
 * The walk's server clock runs ahead of the wall clock (it is advanced for the rate-limit windows), so a fixture can
 * hold timestamps in the future. Every timestamp is shifted by the same amount so the latest is now (order kept:
 * GET /me lists badges by earned_at; flag times drive rematch windows).
 */
export function shiftToNow(fx: StoryFixture, now: number): StoryFixture {
  let latest = 0;
  for (const rows of Object.values(fx.rows)) for (const r of rows) for (const v of Object.values(r)) if (typeof v === 'string' && ISO_TS.test(v)) latest = Math.max(latest, Date.parse(v));
  if (latest <= now) return fx;
  const d = latest - now;
  const shift = (r: Readonly<Record<string, unknown>>): Record<string, unknown> =>
    Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === 'string' && ISO_TS.test(v) ? new Date(Date.parse(v) - d).toISOString() : v]));
  return { ...fx, rows: Object.fromEntries(Object.entries(fx.rows).map(([t, rows]) => [t, rows.map(shift)])) as unknown as SeedRows };
}

/** The fixture of `leg` with its times shifted to `now`, or null when the walk has not recorded it. */
export function loadStoryFixture(leg: StoryLeg, now: number): StoryFixture | null {
  let raw: string;
  try {
    raw = readFileSync(storyFixturePath(leg), 'utf8');
  } catch {
    return null;
  }
  const fx = JSON.parse(raw) as StoryFixture;
  if (fx.rows.players[0] === undefined) return null;
  return shiftToNow(fx, now);
}

/** What a fixture holds, for the route's answer and the script's report. */
export function storySummary(fx: StoryFixture): { readonly zoneId: string; readonly badges: number; readonly creatures: number; readonly flags: number } {
  const src = fx.rows.players[0]!;
  return { zoneId: String(src['zone_id']), badges: fx.rows.badges.length, creatures: fx.rows.creature_instances.length, flags: fx.rows.story_flags.length };
}
