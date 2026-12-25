/**
 * The Giant Den REST (protocol giantDen.ts ROUTES `den*`, spec §30.4.12): the week's screen, opening a crew, joining
 * one with its code and the reload rejoin. The rooms live in rooms/DenRoom.ts + rooms/denLobby.ts.
 *
 * Refusals answer 409 `{ code: 'notAllowed', detail }` with `detail` one of protocol `DEN_REST_REFUSALS`: `locked`
 * (fewer than `GIANT_DEN.minBadges` badges), `busy` (in a battle, a trade, a live arena, a live dream or another live
 * den), `noParty`, `noCode`, `full`, `started`, `noRun`. `GIANT_DEN=off` answers 404 everywhere.
 */
import { GIANT_DEN, challengeActive, denPlan, denWeek, denWeekStartMs } from '@ewa/content';
import { DenInfoRes, DenJoinReq, DenSeatRes } from '@ewa/protocol';
import type { DenRestRefusal } from '@ewa/protocol';
import type { FastifyInstance } from 'fastify';
import { dreamDayKey } from '../../game/dreamrift';
import { HttpError, out, rateLimit, requireAuth } from '../http';
import type { RestDeps } from '../http';

const WEEK_MS = 7 * 86_400_000;
const FRIENDS_SCAN = 60;

function refuse(detail: DenRestRefusal): HttpError {
  return new HttpError(409, 'notAllowed', { detail });
}

export function registerDenRoutes(app: FastifyInstance, deps: RestDeps): void {
  const { repos, clock } = deps;
  const lobby = deps.den;
  const bearer = { onRequest: requireAuth(deps), preHandler: rateLimit(deps) };

  function requireOn(): void {
    if (deps.env.GIANT_DEN !== 'on') throw new HttpError(404, 'NotFound');
  }

  async function me(id: string) {
    const r = await repos.db.transaction(async (tx) => ({ row: await repos.players.byId(tx, id), badges: await repos.progress.badges(tx, id), party: await repos.creatures.party(tx, id), flags: await repos.progress.flags(tx, id) }));
    if (r.row === null) throw new HttpError(404, 'NotFound');
    return { row: r.row, badges: r.badges.length, partySize: r.party.length, inRun: challengeActive(r.flags) !== null };
  }

  async function requireFree(id: string, m: Awaited<ReturnType<typeof me>>, allowRoom: string | null = null): Promise<void> {
    if (m.badges < GIANT_DEN.minBadges) throw refuse('locked');
    if (m.partySize < 1) throw refuse('noParty');
    // a den gives a sure catch on every floor: a challenge run's creatures are the first it meets on each route
    if (m.inRun) throw new HttpError(409, 'challenge');
    const p = await deps.presenceMirror.lookup(id);
    if (p !== null && (p.battleId !== null || p.tradeId !== null)) throw refuse('busy');
    if ((await deps.arena.liveRoom(id)) !== null) throw refuse('busy');
    if ((await deps.dreamrift.liveRoom(id)) !== null) throw refuse('busy');
    const den = await lobby.liveRoom(id);
    if (den !== null && den.roomId !== allowRoom) throw refuse('busy');
  }

  app.get('/den', bearer, async (req) => {
    requireOn();
    const id = req.user.sub;
    const now = clock();
    const week = denWeek(now);
    const m = await me(id);
    const data = await repos.db.transaction(async (tx) => ({
      best: await repos.giantDen.bestOf(tx, id, week),
      legend: await repos.giantDen.legendCaught(tx, id, week),
      rewarded: await repos.giantDen.rewardedDepths(tx, id, dreamDayKey(now)),
      friends: (await repos.social.friendLists(tx, id)).friends.slice(0, FRIENDS_SCAN),
    }));
    const live = await lobby.liveRoom(id);
    const friends: { name: string; code: string; crew: number }[] = [];
    for (const f of data.friends) {
      if (friends.length >= 20) break;
      const g = await lobby.gathering(f.id);
      if (g !== null) friends.push({ name: f.username, code: g.code, crew: g.crew });
    }
    // the legend tunnel does not depend on the den key: any key gives this week's legend
    const legend = denPlan('00000000', week).legend;
    const unlocked = m.badges >= GIANT_DEN.minBadges;
    return out(deps, DenInfoRes, {
      week,
      endsAt: new Date(denWeekStartMs(week) + WEEK_MS).toISOString(),
      legend: { species: legend.species, type: legend.type, level: legend.level },
      unlocked,
      lockedReason: unlocked ? null : `Earn ${GIANT_DEN.minBadges} badges.`,
      best: data.best === null ? null : { depth: data.best.depth, cleared: data.best.cleared, timeMs: data.best.timeMs },
      legendCaught: data.legend !== null,
      rewardedToday: [...new Set(data.rewarded)].filter((d) => d >= 1 && d <= 4).sort(),
      live: live === null ? null : { roomId: live.roomId, code: live.code },
      friends,
    });
  });

  app.post('/den/open', { onRequest: requireAuth(deps), preHandler: rateLimit(deps, 'openRun') }, async (req) => {
    requireOn();
    const id = req.user.sub;
    const m = await me(id);
    await requireFree(id, m);
    const opened = await lobby.open({ playerId: id, name: m.row.username, body: m.row.body, now: clock() });
    if (opened === null) throw new HttpError(503, 'denUnavailable');
    return out(deps, DenSeatRes, { seat: { ...opened.seat }, code: opened.code, zoneId: opened.zoneId });
  });

  app.post('/den/join', bearer, async (req) => {
    requireOn();
    const { code } = DenJoinReq.parse(req.body);
    const id = req.user.sub;
    const m = await me(id);
    const mine = await lobby.liveRoom(id);
    await requireFree(id, m, mine !== null && mine.code === code ? mine.roomId : null);
    const r = await lobby.join(id, code);
    if (!r.ok) throw refuse(r.refusal);
    return out(deps, DenSeatRes, { seat: { ...r.seat }, code: r.code, ...(r.zoneId !== '' ? { zoneId: r.zoneId } : {}) });
  });

  app.post('/den/rejoin', bearer, async (req) => {
    requireOn();
    const r = await lobby.rejoin(req.user.sub);
    if (r === null) throw refuse('noRun');
    return out(deps, DenSeatRes, { seat: { ...r.seat }, code: r.code, ...(r.zoneId !== '' ? { zoneId: r.zoneId } : {}) });
  });
}
