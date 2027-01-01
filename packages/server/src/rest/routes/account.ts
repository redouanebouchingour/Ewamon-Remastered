/**
 * The basics every player may ask of us (SPEC §30.6.8): deleting the account for good, a word to the people who run the game, and the
 * faults the game had in somebody's browser; and the count of who comes from where (§30.6.9). What an admin reads of it is in ./admin.ts.
 */
import { createHash } from 'node:crypto';
import { ArrivalReq, ClientErrorReq, DeleteAccountReq, FeedbackReq } from '@ewa/protocol';
import type { FastifyInstance } from 'fastify';
import { sanitizeChat } from '../../chat/filter';
import { CAMP_TOPIC } from '../../game/camps';
import { dayKey } from '../../liveops/schedule';
import { KICK_TOPIC } from '../../rooms/seat';
import type { KickPush } from '../../rooms/seat';
import { verifyPassword } from '../auth';
import { HttpError, rateLimit, refuseInBattle, requireAuth } from '../http';
import type { RestDeps } from '../http';

/** How long a deletion waits for the player to be out of the world (ms). */
const LEAVE_WAIT_MS = 5_000;

/** "Chrome 140, Windows": enough to look for a fault with, and too little to know somebody by. */
export function browserOf(ua: string | undefined): string {
  const s = ua ?? '';
  const [, name, version] = /(Edg|OPR|Firefox|SamsungBrowser|CriOS|FxiOS|Chrome)\/(\d+)/.exec(s.replace(/Chrome\/\d+[\d.]*(?=.*(?:Edg|OPR|SamsungBrowser)\/)/, '')) ?? /(Version)\/(\d+)/.exec(s) ?? [];
  const names: Readonly<Record<string, string>> = { Edg: 'Edge', OPR: 'Opera', SamsungBrowser: 'Samsung Internet', CriOS: 'Chrome', FxiOS: 'Firefox', Version: 'Safari' };
  const os = /iPhone|iPad/.test(s) ? 'iOS' : /Android/.test(s) ? 'Android' : /Windows/.test(s) ? 'Windows' : /Mac OS X/.test(s) ? 'macOS' : /CrOS/.test(s) ? 'ChromeOS' : /Linux/.test(s) ? 'Linux' : 'unknown system';
  return name === undefined ? os : `${names[name] ?? name} ${version}, ${os}`;
}

/** Programs that fetch pages, and the previews apps draw of a link: no visitors. */
const NO_VISITOR = /bot|crawl|spider|slurp|preview|headless|facebookexternalhit|lighthouse/i;

/** What an engine writes into an error may hold what a player typed or a link carried: addresses, ids and tokens come out. */
export function scrub(s: string): string {
  return s
    .replace(/[^\s@"'<>()]+@[^\s@"'<>()]+\.[a-z]{2,}/gi, '[email]')
    .replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]*/g, '[token]')
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '[id]')
    .replace(/([?#])[^\s"')]*/g, '$1');
}

export function registerAccountRoutes(app: FastifyInstance, deps: RestDeps): void {
  const { repos, clock } = deps;

  /**
   * Deletes the account and everything that hangs on it, at once and for good. 401 `badCredentials` for a wrong password, 409 `inBattle`
   * in a fight. The player leaves the world first, so nothing of a running session is written after them.
   */
  app.post('/me/delete', { onRequest: requireAuth(deps), preHandler: rateLimit(deps, 'deleteAccount') }, async (req, reply) => {
    const body = DeleteAccountReq.parse(req.body);
    const id = req.user.sub;
    const row = await repos.db.transaction((tx) => repos.players.byId(tx, id));
    if (row === null) throw new HttpError(404, 'NotFound');
    if (!(await verifyPassword(row.passwordHash, body.password))) throw new HttpError(403, 'wrongPassword');
    refuseInBattle(deps, id);
    // no way back in from here on, in another tab either
    deps.bans.add(id);
    try {
      deps.bus.publish(KICK_TOPIC, { playerId: id, notice: 'Your account was deleted.' } satisfies KickPush);
      for (let waited = 0; waited < LEAVE_WAIT_MS && (await deps.presenceMirror.lookup(id)) !== null; waited += 50) await new Promise((r) => setTimeout(r, 50));
      const r = await repos.db.transaction((tx) => repos.account.erase(tx, id, new Date(clock())));
      if (r.campZoneId !== null) deps.bus.publish(CAMP_TOPIC, { zoneId: r.campZoneId });
    } catch (e) {
      deps.bans.remove(id);
      throw e;
    }
    return reply.status(204).send();
  });

  /** A word to us: kept with where they were in the game, until an admin closes it. */
  app.post('/feedback', { onRequest: requireAuth(deps), preHandler: rateLimit(deps, 'feedback') }, async (req, reply) => {
    const body = FeedbackReq.parse(req.body);
    const id = req.user.sub;
    const text = sanitizeChat(body.text, body.text.length);
    if (text === null) throw new HttpError(400, 'invalidPayload');
    const zoneId = (await deps.presenceMirror.lookup(id))?.zoneId ?? null;
    const context = { page: body.page, zoneId, build: body.build, browser: browserOf(req.headers['user-agent']), quality: body.quality };
    await repos.db.transaction((tx) => repos.feedback.write(tx, { playerId: id, kind: body.kind, text, context }, new Date(clock())));
    return reply.status(204).send();
  });

  /** A fault in somebody's browser. Nobody has to be logged in, and who it happened to is not written down. */
  app.post('/client-errors', { preHandler: rateLimit(deps, 'clientError', 'ip'), logLevel: 'warn' }, async (req, reply) => {
    const body = ClientErrorReq.parse(req.body);
    const [message, stack] = [scrub(body.message), scrub(body.stack)];
    // the message without its numbers: "index 12 out of range" and "index 13 out of range" are one fault
    const key = [body.build, body.kind, message.replace(/\d+/g, '#'), ...stack.split('\n').slice(0, 3)].join('\n');
    const e = { fingerprint: createHash('sha256').update(key).digest('hex'), kind: body.kind, message, stack, build: body.build, page: body.page, browser: browserOf(req.headers['user-agent']) };
    await repos.db.transaction((tx) => repos.feedback.fault(tx, e, new Date(clock())));
    return reply.status(204).send();
  });

  /** Somebody without an account opened the site: one more for the day and the place they came from, and nothing about who it was. */
  app.post('/arrivals', { preHandler: rateLimit(deps, 'arrival', 'ip'), logLevel: 'warn' }, async (req, reply) => {
    const body = ArrivalReq.parse(req.body);
    if (!NO_VISITOR.test(req.headers['user-agent'] ?? 'bot')) await repos.db.transaction((tx) => repos.arrivals.visit(tx, dayKey(clock()), body.from));
    return reply.status(204).send();
  });
}
