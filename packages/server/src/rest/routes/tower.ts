/**
 * `GET /tower`: the battle tower's week as this trainer stands in it (content `data/tower.ts`): how far they were paid, how high they came,
 * the first names on the week's board and their own place. The floors, rules, keepers and rewards follow from the week's number, so the
 * client reads those from content. A trainer on a climb gets the week that climb began in: that is the one it pays and counts for.
 */
import { towerWeek, towerWeekEnds } from '@ewa/content';
import { TowerRes } from '@ewa/protocol';
import type { FastifyInstance } from 'fastify';
import { TOWER_RUN_IDLE_MS } from '../../rooms/towerSession';
import { HttpError, out, rateLimit, requireAuth } from '../http';
import type { RestDeps } from '../http';

const SHOWN = 5;
/** how far down the board a trainer's own place is looked for */
const RANKED = 100;

export function registerTowerRoutes(app: FastifyInstance, deps: RestDeps): void {
  const { repos, clock } = deps;
  app.get('/tower', { onRequest: requireAuth(deps), preHandler: rateLimit(deps) }, async (req) => {
    const id = req.user.sub;
    const now = clock();
    return repos.db.transaction(async (tx) => {
      const me = await repos.players.byId(tx, id);
      if (me === null) throw new HttpError(404, 'NotFound');
      const run = await repos.streaks.run(tx, id);
      const climbing = run !== null && now - run.updatedAt.getTime() <= TOWER_RUN_IDLE_MS;
      const week = towerWeek(climbing ? run.startedAt.getTime() : now);
      const mine = await repos.champion.towerWeek(tx, id, week);
      const board = await repos.champion.towerBoard(tx, week, RANKED);
      const place = board.findIndex((r) => r.name === me.username);
      return out(deps, TowerRes, { week, endsAt: towerWeekEnds(week), paid: mine.floors, best: mine.best, rank: place === -1 ? null : place + 1, board: board.slice(0, SHOWN) });
    });
  });
}
