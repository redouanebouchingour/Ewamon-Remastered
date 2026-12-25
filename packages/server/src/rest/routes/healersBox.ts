/**
 * The box for the Healers (content healersBox.ts): `GET /healers-box` reads the list on the counter, `POST /healers-box { amount }` puts something in,
 * at any town with a shop. The money leaves for good, under the player's lock; the audit row is the gift (persist healerGifts). A title's flag comes with
 * the gift that passes its line.
 */
import { BOX_LIST, boxFlags, seasonAt } from '@ewa/content';
import type { Tx } from '@ewa/persist';
import { HealersBoxGiveReq, HealersBoxGiveRes, HealersBoxSchema } from '@ewa/protocol';
import type { FastifyInstance } from 'fastify';
import { HttpError, iso, out, presenceZone, rateLimit, refuseInBattle, requireAuth } from '../http';
import type { RestDeps } from '../http';

export function registerHealersBoxRoutes(app: FastifyInstance, deps: RestDeps): void {
  const { repos, clock } = deps;
  const bearer = { onRequest: requireAuth(deps), preHandler: rateLimit(deps) };

  async function view(tx: Tx, id: string, nowMs: number) {
    const season = seasonAt(nowMs);
    const since = new Date(season.startsAt);
    return { season: season.number, endsAt: iso(new Date(season.endsAt)), all: await repos.healerGifts.all(tx, since), list: await repos.healerGifts.list(tx, since, BOX_LIST), you: await repos.healerGifts.of(tx, id, since) };
  }

  app.get('/healers-box', bearer, async (req) => {
    const now = clock();
    return out(deps, HealersBoxSchema, await repos.db.transaction((tx) => view(tx, req.user.sub, now)));
  });

  app.post('/healers-box', bearer, async (req) => {
    const { amount } = HealersBoxGiveReq.parse(req.body);
    const id = req.user.sub;
    refuseInBattle(deps, id);
    if ((presenceZone(deps, id)?.shop ?? null) === null) throw new HttpError(409, 'noShopHere');
    const nowMs = clock();
    const now = new Date(nowMs);
    const res = await repos.db.transaction(async (tx) => {
      await repos.players.lock(tx, id);
      const money = await repos.players.addMoney(tx, id, -amount);
      await repos.healerGifts.give(tx, id, amount, now);
      const v = await view(tx, id, nowMs);
      const have = await repos.progress.flags(tx, id);
      const flags = boxFlags(v.you.total).filter((f) => !have.includes(f));
      if (flags.length > 0) await repos.progress.setFlags(tx, id, flags, now);
      return { ...v, money, flags };
    });
    return out(deps, HealersBoxGiveRes, res);
  });
}
