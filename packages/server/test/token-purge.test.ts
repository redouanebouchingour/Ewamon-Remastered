/**
 * Token housekeeping (HANDOFF item 6, `jobs/tokenPurge.ts`): used / expired email tokens go a day after they were
 * spent or lapsed, revoked / expired refresh tokens a month after; live tokens always stay. The loop runs once at boot.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AnyDb, Db, Repos } from '@ewa/persist';
import { EMAIL_TOKEN_GRACE_MS, REFRESH_TOKEN_GRACE_MS, runTokenPurge, startTokenPurge } from '../src/jobs/tokenPurge';
import { silentLogger } from '../src/log';
import { openRepos, rawQuery, uniqueName } from './helpers';

let db: AnyDb;
let repos: Repos & { readonly db: Db };
beforeAll(async () => {
  ({ db, repos } = await openRepos());
}, 120_000);
afterAll(async () => {
  await db?.close();
});

const T0 = 1_900_000_000_000;
const MIN = 60_000;

async function mkPlayer(): Promise<string> {
  return repos.db.transaction(async (tx) => {
    const name = uniqueName('tok');
    return (await repos.players.create(tx, { username: name, email: `${name}@tok.test`, passwordHash: 'x' }, new Date(T0))).id;
  });
}
const emailRows = async (pid: string): Promise<number> => (await rawQuery(db, 'select id from email_tokens where player_id = $1', [pid])).length;
const refreshRows = async (pid: string): Promise<number> => (await rawQuery(db, 'select id from refresh_tokens where player_id = $1', [pid])).length;

describe('token purge job', () => {
  it('a used email token goes a day after use, an expired one a day after expiry; a live one stays', async () => {
    const pid = await mkPlayer();
    const { used, expiring } = await repos.db.transaction(async (tx) => {
      const used = await repos.auth.issueEmailToken(tx, pid, 'reset', 30 * MIN, new Date(T0));
      expect(await repos.auth.consumeEmailToken(tx, used.token, 'reset', new Date(T0 + MIN))).toMatchObject({ ok: true });
      const expiring = await repos.auth.issueEmailToken(tx, pid, 'verify', 60 * MIN, new Date(T0));
      return { used, expiring };
    });
    expect(used.token).not.toBe(expiring.token);
    expect(await emailRows(pid)).toBe(2);
    const deps = { repos, clock: () => T0, log: silentLogger() };
    // within the grace both stay (the link still answers `used` / `expired`, never `unknown`)
    await runTokenPurge(deps, T0 + MIN + EMAIL_TOKEN_GRACE_MS - 1);
    expect(await emailRows(pid)).toBe(2);
    // a day after use: the used one goes, the verify token (expires at T0 + 60 min) stays
    const a = await runTokenPurge(deps, T0 + MIN + EMAIL_TOKEN_GRACE_MS);
    expect(a.email).toBeGreaterThanOrEqual(1);
    expect(await emailRows(pid)).toBe(1);
    // a day after its expiry the verify token goes too
    await runTokenPurge(deps, T0 + 60 * MIN + EMAIL_TOKEN_GRACE_MS);
    expect(await emailRows(pid)).toBe(0);
    // a fresh one issued now survives a run at the same time
    await repos.db.transaction((tx) => repos.auth.issueEmailToken(tx, pid, 'reset', 30 * MIN, new Date(T0 + 400 * MIN + EMAIL_TOKEN_GRACE_MS)));
    await runTokenPurge(deps, T0 + 400 * MIN + EMAIL_TOKEN_GRACE_MS);
    expect(await emailRows(pid)).toBe(1);
  });

  it('a rotated (revoked) refresh token goes a month after; the live one stays', async () => {
    const pid = await mkPlayer();
    await repos.db.transaction(async (tx) => {
      const first = await repos.auth.issueRefresh(tx, pid, new Date(T0));
      expect(await repos.auth.rotateRefresh(tx, first.token, new Date(T0 + MIN))).not.toBeNull();
    });
    expect(await refreshRows(pid)).toBe(2);
    const deps = { repos, clock: () => T0, log: silentLogger() };
    await runTokenPurge(deps, T0 + MIN + REFRESH_TOKEN_GRACE_MS - 1);
    expect(await refreshRows(pid)).toBe(2);
    await runTokenPurge(deps, T0 + MIN + REFRESH_TOKEN_GRACE_MS);
    expect(await refreshRows(pid)).toBe(1);
  });

  it('the loop runs once at boot', async () => {
    const pid = await mkPlayer();
    await repos.db.transaction(async (tx) => {
      const t = await repos.auth.issueEmailToken(tx, pid, 'reset', 30 * MIN, new Date(T0));
      await repos.auth.consumeEmailToken(tx, t.token, 'reset', new Date(T0 + MIN));
    });
    const job = startTokenPurge({ repos, clock: () => T0 + 2 * EMAIL_TOKEN_GRACE_MS, log: silentLogger() }, 3_600_000);
    try {
      for (let i = 0; i < 200 && (await emailRows(pid)) > 0; i++) await new Promise((r) => setTimeout(r, 50));
      expect(await emailRows(pid)).toBe(0);
    } finally {
      job.stop();
    }
  });
});
