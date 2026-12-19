/**
 * Dev tool: give a player items directly in the database.
 *
 *   pnpm --filter @ewa/server grant:item <username> <item> <qty> [--set]
 *   (env: DATABASE_URL, default the dev database of docker-compose.yml)
 *
 * Adds `qty` of `item` (a held item, consumable or orb id from content) to the player's bag; `--set` makes the bag hold
 * exactly `qty`. The bag holds at most 999 of an item (persist INVENTORY_MAX_QTY).
 */
import { createContentIndex } from '@ewa/content';
import { DEV_DATABASE_URL, createDb, createRepos, runMigrations } from '@ewa/persist';
import { grantItem, itemName } from '../src/game/adminGrants';

function usage(msg?: string): never {
  if (msg !== undefined) console.error(`grant-item: ${msg}`);
  console.error('usage: grant-item <username> <item> <qty> [--set]  (env: DATABASE_URL)');
  process.exit(2);
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const [username, itemId, qtyArg] = argv.filter((a) => !a.startsWith('--'));
  if (username === undefined || itemId === undefined || qtyArg === undefined) usage();
  const qty = Number(qtyArg);
  if (!Number.isInteger(qty) || qty < 1 || qty > 999) usage(`qty must be 1..999, got '${qtyArg}'`);
  const set = argv.includes('--set');
  const name = itemName(createContentIndex(), itemId);
  if (name === null) usage(`unknown item '${itemId}'`);

  const url = process.env['DATABASE_URL'];
  const db = await createDb({ url: url ?? DEV_DATABASE_URL });
  await runMigrations(db);
  const repos = createRepos(db);
  const now = new Date();
  const out = await db.transaction(async (tx) => {
    const player = await repos.players.byUsername(tx, username.toLowerCase());
    if (player === null) return null;
    const { before: have, after } = await grantItem(tx, repos, player.id, itemId, qty, set);
    await repos.audit.write(tx, { actorId: player.id, action: 'dev.grantItem', subject: itemId, detail: { before: have, after } }, now);
    return { player: player.username, have, after };
  });
  if (out === null) {
    console.error(`grant-item: no player '${username}'`);
    process.exit(1);
  }
  console.log(`${out.player}: ${name} ${out.have} → ${out.after}`);
  process.exit(0);
}

void main();
