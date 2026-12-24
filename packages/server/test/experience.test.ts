/**
 * The team learns together (game/experience.ts): on for wild, trainer and league battles, off where copies fight or two
 * players do. The bench's exp is written with the turn, and the stored battle replays with the rule it was fought under.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { zone } from '@ewa/content';
import { createBattle, createRng, digestBattleState, resolveTurn } from '@ewa/core';
import type { RngState, SideChoice } from '@ewa/core';
import type { AnyDb, Db, Repos } from '@ewa/persist';
import type { ServerMessage } from '@ewa/protocol';
import { ServerMessageSchema } from '@ewa/protocol';
import { newCreature } from '../src/game/creatures';
import { TEAM_EXP, teamExpFor } from '../src/game/experience';
import { replayOpts } from '../src/game/replay';
import { silentLogger } from '../src/log';
import { createRoomMetrics } from '../src/metrics';
import { BattleCoordinator } from '../src/rooms/battleSession';
import type { BattleHost } from '../src/rooms/battleSession';
import { content, openRepos, uniqueName } from './helpers';

const now = 1_800_000_000_000;

describe('who learns together', () => {
  it('the world teaches; copies, raids and other players do not', () => {
    for (const f of ['wild', 'trainer', 'league'] as const) expect(teamExpFor(f, false)).toEqual(TEAM_EXP);
    for (const f of ['pvp', 'raid'] as const) expect(teamExpFor(f, false)).toBeUndefined();
    expect(teamExpFor('trainer', true)).toBeUndefined();
  });
});

describe('a wild battle', () => {
  let db: AnyDb;
  let repos: Repos & { readonly db: Db };
  beforeAll(async () => {
    ({ db, repos } = await openRepos());
  }, 120_000);
  afterAll(async () => {
    await db?.close();
  });

  it('writes what the bench learned, and replays from its row', async () => {
    const msgs: ServerMessage[] = [];
    const host: BattleHost = { send: (_p, m) => void msgs.push(m), onStart: () => undefined, onEnd: () => undefined, onProgress: () => undefined };
    const c = new BattleCoordinator(createRng('experience'), { repos, content, clock: () => now, log: silentLogger(), zone: zone('mire_route'), host, metrics: createRoomMetrics('r', 'mire_route', 0) });
    const pid = await repos.db.transaction(async (tx) => {
      const name = uniqueName('xp');
      const { id } = await repos.players.create(tx, { username: name, email: `${name}@x.test`, passwordHash: 'x' }, new Date(now));
      await repos.creatures.insert(tx, newCreature(content, 'bramblecub', 40, { ownerId: id }), { kind: 'party', index: 0 });
      await repos.creatures.insert(tx, newCreature(content, 'glimfin', 3, { ownerId: id }), { kind: 'party', index: 1 });
      return id;
    });
    const before = await repos.db.transaction((tx) => repos.creatures.party(tx, pid));
    const res = await c.startWild({ playerId: pid, sessionId: 's' }, {
      id: 'mire_route:xp', speciesId: 'smellduck', level: 6, isAlpha: false, ability: content.species('smellduck').abilities[0]!, medium: 'land', x: 0, z: 0, bornAt: 0, engagedBy: null, engagedAt: null, despawnAt: 1e15,
    }, { x: 0, z: 0 });
    if (!res.ok) throw new Error(res.detail);
    expect(res.session.state.teamExp).toEqual(TEAM_EXP);
    expect(ServerMessageSchema.safeParse(msgs.find((m) => m.type === 'battleStart')).success).toBe(true);
    for (let i = 0; i < 20; i++) {
      const st = c.get(res.session.id)?.state;
      if (st == null || st.ended !== null) break;
      expect(c.action(pid, res.session.id, st.turn + 1, { kind: 'move', move: st.sides[0].party[0]!.creature.moves[0]!.id })).toBeNull();
      for (let k = 0; k < 400 && c.get(res.session.id)?.resolving; k++) await new Promise((r) => setTimeout(r, 5));
    }
    const after = await repos.db.transaction((tx) => repos.creatures.party(tx, pid));
    expect(after[0]!.exp).toBeGreaterThan(before[0]!.exp);
    expect(after[1]!.exp).toBeGreaterThan(before[1]!.exp);
    expect(after[1]!.level).toBeGreaterThan(3);
    const row = (await repos.db.transaction((tx) => repos.history.battleById(tx, pid, res.session.id)))!;
    expect(row.start!.teamExp).toEqual(TEAM_EXP);
    let st = createBattle(replayOpts(row.battleId, row.format, row.seed as RngState, row.start!), content).state;
    for (const a of row.actions) st = resolveTurn(st, a as [SideChoice, SideChoice], content).state;
    expect(digestBattleState(st)).toBe(row.finalDigest);
  }, 120_000);
});
