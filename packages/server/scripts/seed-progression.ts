/**
 * B6 — seed a dev account with a progression-walk fixture, so a browser session can start at Act II / III in
 * minutes instead of replaying the story.
 *
 * The fixtures are the end states the headless walk writes (packages/server/test/fixtures/progression/<leg>.json,
 * `pnpm test:progression` with EWA_PROGRESSION_WRITE=1): the player's rows in the eight progression tables. The admin
 * page's story jump (`POST /admin/story`) does the same for an existing account; both go through
 * `src/game/storyJump.ts` and persist `seedRepo`.
 *
 *   leg     ends at        holds
 *   act1    tide_route     3 badges (bloom ember current), Act I done
 *   act2    siege_route    7 badges, Act II done, raikitsune / bankaiser beaten
 *   act3a   solenne        8 badges, the three holds loosed, the Wardens + Champion beaten (the title)
 *   act3b   the_rift       + zenryu, hyoryu, titanox, astaroth, necrion, voidraxis
 *   act3c   mire_route     everything: all 34 beats, 10 statics, every league row
 *
 * Usage (the server may keep running; keep the account logged out while seeding, a live session saves over it):
 *
 *   pnpm --filter @ewa/server seed:progression <leg> <username> [--password <pw>]
 *
 *   # e.g. the default dev server (the dev database, postgres://ewa:ewa@localhost:5432/ewa):
 *   pnpm --filter @ewa/server seed:progression act2 ash
 *   # the alt dev server of .claude/launch.json (database ewa_alt):
 *   DATABASE_URL=postgres://ewa:ewa@localhost:5432/ewa_alt pnpm --filter @ewa/server seed:progression act3a ash
 *
 * `<username>` exists → its progression is REPLACED by the fixture's (party, box, bag, money, badges, story flags,
 * dex, quests, battle pass, position); the login, appearance, admin bit and history stay. `<username>` does not
 * exist → the account is created (email `<username>@dev.ewa`, password `--password` or the walk's default
 * `correct horse battery`). Creature ids are fresh uuids, so one fixture can seed several accounts.
 */
import { randomUUID } from 'node:crypto';
import { DEV_DATABASE_URL, createDb, createRepos, runMigrations, seedRepo } from '@ewa/persist';
import type { AnyDb } from '@ewa/persist';
import { STORY_LEGS } from '@ewa/protocol';
import type { StoryLeg } from '@ewa/protocol';
import { loadStoryFixture, storyFixturePath } from '../src/game/storyJump';
import { hashPassword } from '../src/rest/auth';

const DEFAULT_PASSWORD = 'correct horse battery';

function usage(msg?: string): never {
  if (msg !== undefined) console.error(`seed-progression: ${msg}`);
  console.error(`usage: seed-progression <${STORY_LEGS.join('|')}> <username> [--password <pw>]  (env: DATABASE_URL)`);
  process.exit(2);
}

function parseArgs(argv: readonly string[]): { leg: StoryLeg; username: string; password: string } {
  const pos: string[] = [];
  let password = DEFAULT_PASSWORD;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a === '--') continue;
    if (a === '--password') {
      const v = argv[++i];
      if (v === undefined) usage('--password needs a value');
      password = v;
    } else if (a.startsWith('--')) usage(`unknown option ${a}`);
    else pos.push(a);
  }
  const [leg, username] = pos;
  if (leg === undefined || username === undefined || pos.length > 2) usage();
  if (!(STORY_LEGS as readonly string[]).includes(leg)) usage(`unknown leg '${leg}'`);
  if (!/^[a-z0-9_]{3,20}$/i.test(username)) usage(`'${username}' is not a valid username (3 to 20 letters, digits, _)`);
  return { leg: leg as StoryLeg, username, password };
}

async function main(): Promise<void> {
  const { leg, username, password } = parseArgs(process.argv.slice(2));
  const fx = loadStoryFixture(leg, Date.now());
  if (fx === null) usage(`no fixture ${storyFixturePath(leg)}: record it with EWA_PROGRESSION_WRITE=1 pnpm test:progression progression-${leg}`);
  const src = fx.rows.players[0]!;

  const env = process.env['DATABASE_URL'];
  const url = env !== undefined && env !== '' ? env : DEV_DATABASE_URL;
  const where = url === DEV_DATABASE_URL ? 'the dev database' : 'postgres (DATABASE_URL)';
  const db: AnyDb = await createDb({ url });
  try {
    await runMigrations(db);
    const pwHash = await hashPassword(password);
    const repos = createRepos(db);
    const result = await db.transaction(async (tx) => {
      const found = await repos.players.byUsername(tx, username.toLowerCase());
      let id: string;
      let created = false;
      if (found === null) {
        id = randomUUID();
        created = true;
        const live = await seedRepo.columnsOf(tx, 'players');
        const now = new Date().toISOString();
        await seedRepo.insertRow(tx, 'players', live, {
          ...src,
          id,
          username,
          username_lower: username.toLowerCase(),
          email: `${username.toLowerCase()}@dev.ewa`,
          password_hash: pwHash,
          is_admin: false,
          banned_at: null,
          ban_reason: null,
          created_at: now,
          last_seen_at: now,
        });
      } else id = found.id;
      await seedRepo.replaceProgression(tx, id, username, fx.rows);
      return { id, created };
    });
    const badges = fx.rows.badges.map((b) => String(b['badge_id']));
    const party = fx.rows.creature_instances.filter((c) => c['slot_kind'] === 'party').sort((a, b) => Number(a['slot_index']) - Number(b['slot_index']));
    console.log(
      [
        `seeded '${username}' (${result.created ? `created, password '${password}'` : 'existing account, progression replaced'}) with fixture ${leg} in ${where}`,
        `  zone ${String(src['zone_id'])} at (${String(src['x'])}, ${String(src['z'])}), money ${String(src['money'])}`,
        `  badges (${badges.length}) ${badges.join(' ') || '-'}`,
        `  story flags ${fx.rows.story_flags.length}, creatures ${fx.rows.creature_instances.length}`,
        `  party ${party.map((c) => `${String(c['species_id'])} L${String(c['level'])}`).join(', ')}`,
      ].join('\n'),
    );
  } finally {
    await db.close();
  }
}

main().catch((e: unknown) => {
  console.error(e);
  process.exit(1);
});
