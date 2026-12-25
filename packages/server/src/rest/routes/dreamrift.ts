/**
 * The Dreamrift REST (protocol dreamrift.ts ROUTES `dreamrift*`, `.design/dreamrift.md` §4): the day's screen, opening
 * a crew, joining one with its code, the reload rejoin, and a day's board. The rooms live in rooms/DreamriftRoom.ts +
 * rooms/dreamriftLobby.ts.
 *
 * Refusals answer 409 `{ code: 'notAllowed', detail }` with `detail` one of protocol `DREAMRIFT_REST_REFUSALS`:
 * `locked` (no badge yet), `busy` (in a battle, a trade, a live arena or another live dream), `noParty`, `noCode` (no
 * gathering crew has that code), `full`, `started` (that crew already began), `noRun` (nothing to rejoin).
 * `DREAMRIFT=off` answers 404 everywhere.
 */
import { dreamriftDayStartMs, dreamriftNumber, isDayKey } from '@ewa/content';
import { DreamriftBoardQuery, DreamriftBoardRes, DreamriftInfoRes, DreamriftJoinReq, DreamriftSeatRes } from '@ewa/protocol';
import type { DreamriftBoardRow, DreamriftRestRefusal } from '@ewa/protocol';
import type { DreamriftBoardEntry } from '@ewa/persist';
import type { FastifyInstance } from 'fastify';
import { dreamDayKey } from '../../game/dreamrift';
import { HttpError, out, rateLimit, requireAuth } from '../http';
import type { RestDeps } from '../http';

const DAY_MS = 86_400_000;
/** GET /dreamrift reads at most this many friends' presence */
const FRIENDS_SCAN = 60;

function refuse(detail: DreamriftRestRefusal): HttpError {
  return new HttpError(409, 'notAllowed', { detail });
}

function boardRow(e: DreamriftBoardEntry): DreamriftBoardRow {
  return { rank: e.rank, runId: e.runId, depth: e.depth, cleared: e.cleared, timeMs: e.timeMs, crew: [...e.crew].slice(0, 4) };
}

export function registerDreamriftRoutes(app: FastifyInstance, deps: RestDeps): void {
  const { repos, clock } = deps;
  const lobby = deps.dreamrift;
  const bearer = { onRequest: requireAuth(deps), preHandler: rateLimit(deps) };

  function requireOn(): void {
    if (deps.env.DREAMRIFT !== 'on') throw new HttpError(404, 'NotFound');
  }

  /** The player's row, badge count and party size (one read). */
  async function me(id: string) {
    const r = await repos.db.transaction(async (tx) => ({ row: await repos.players.byId(tx, id), badges: await repos.progress.badges(tx, id), party: await repos.creatures.party(tx, id) }));
    if (r.row === null) throw new HttpError(404, 'NotFound');
    return { row: r.row, badges: r.badges.length, partySize: r.party.length };
  }

  /** 409 locked / noParty / busy before a crew is opened or joined. */
  async function requireFree(id: string, m: Awaited<ReturnType<typeof me>>, allowRoom: string | null = null): Promise<void> {
    if (m.badges < 1) throw refuse('locked');
    if (m.partySize < 1) throw refuse('noParty');
    const p = await deps.presenceMirror.lookup(id);
    if (p !== null && (p.battleId !== null || p.tradeId !== null)) throw refuse('busy');
    if ((await deps.arena.liveRoom(id)) !== null) throw refuse('busy');
    if ((await deps.den.liveRoom(id)) !== null) throw refuse('busy');
    const dream = await lobby.liveRoom(id);
    if (dream !== null && dream.roomId !== allowRoom) throw refuse('busy');
  }

  app.get('/dreamrift', bearer, async (req) => {
    requireOn();
    const id = req.user.sub;
    const now = clock();
    const day = dreamDayKey(now);
    const m = await me(id);
    const data = await repos.db.transaction(async (tx) => ({
      best: await repos.dreamrift.bestOf(tx, id, day),
      counts: await repos.dreamrift.counts(tx, day),
      board: await repos.dreamrift.board(tx, day, 10),
      friends: (await repos.social.friendLists(tx, id)).friends.slice(0, FRIENDS_SCAN),
    }));
    const live = await lobby.liveRoom(id);
    const friends: { name: string; code: string; crew: number }[] = [];
    for (const f of data.friends) {
      if (friends.length >= 20) break;
      const g = await lobby.gathering(f.id);
      if (g !== null) friends.push({ name: f.username, code: g.code, crew: g.crew });
    }
    return out(deps, DreamriftInfoRes, {
      dayKey: day,
      number: Math.max(1, dreamriftNumber(day)),
      endsAt: new Date(dreamriftDayStartMs(day) + DAY_MS).toISOString(),
      unlocked: m.badges >= 1,
      lockedReason: m.badges >= 1 ? null : 'Earn your first badge.',
      best: data.best === null ? null : { depth: data.best.depth, cleared: data.best.cleared, timeMs: data.best.timeMs, rank: data.best.rank },
      runsToday: data.counts.runs,
      clearsToday: data.counts.clears,
      board: data.board.map(boardRow),
      live: live === null ? null : { roomId: live.roomId, code: live.code },
      friends,
    });
  });

  /** A new crew with this player as its leader: the room, the seat, the code. */
  app.post('/dreamrift/open', { onRequest: requireAuth(deps), preHandler: rateLimit(deps, 'openRun') }, async (req) => {
    requireOn();
    const id = req.user.sub;
    const m = await me(id);
    await requireFree(id, m);
    const opened = await lobby.open({ playerId: id, name: m.row.username, body: m.row.body, dayKey: dreamDayKey(clock()) });
    if (opened === null) throw new HttpError(503, 'dreamUnavailable');
    return out(deps, DreamriftSeatRes, { seat: { ...opened.seat }, code: opened.code, ...(opened.zoneId !== '' ? { zoneId: opened.zoneId } : {}) });
  });

  /** A seat in a gathering crew, by its code (a member of it gets a fresh seat). */
  app.post('/dreamrift/join', bearer, async (req) => {
    requireOn();
    const { code } = DreamriftJoinReq.parse(req.body);
    const id = req.user.sub;
    const m = await me(id);
    const mine = await lobby.liveRoom(id);
    await requireFree(id, m, mine !== null && mine.code === code ? mine.roomId : null);
    const r = await lobby.join(id, code);
    if (!r.ok) throw refuse(r.refusal);
    return out(deps, DreamriftSeatRes, { seat: { ...r.seat }, code: r.code, ...(r.zoneId !== '' ? { zoneId: r.zoneId } : {}) });
  });

  /** A reload: a fresh seat in the live dream room holding this player (409 noRun when none). */
  app.post('/dreamrift/rejoin', bearer, async (req) => {
    requireOn();
    const r = await lobby.rejoin(req.user.sub);
    if (r === null) throw refuse('noRun');
    return out(deps, DreamriftSeatRes, { seat: { ...r.seat }, code: r.code, ...(r.zoneId !== '' ? { zoneId: r.zoneId } : {}) });
  });

  /** A day's board (default today), top 50, and this player's best placed run that day. */
  app.get('/dreamrift/board', bearer, async (req) => {
    requireOn();
    const q = DreamriftBoardQuery.parse(req.query);
    const day = q.day ?? dreamDayKey(clock());
    if (!isDayKey(day)) throw new HttpError(400, 'invalidPayload');
    const id = req.user.sub;
    const r = await repos.db.transaction(async (tx) => {
      const rows = await repos.dreamrift.board(tx, day, 50);
      const best = await repos.dreamrift.bestOf(tx, id, day);
      const mine = best === null || best.rank === null ? null : await repos.dreamrift.entry(tx, day, best.runId);
      return { rows, mine };
    });
    return out(deps, DreamriftBoardRes, { dayKey: day, rows: r.rows.map(boardRow), mine: r.mine === null ? null : boardRow(r.mine) });
  });
}
