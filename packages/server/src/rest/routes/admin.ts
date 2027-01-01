/**
 * §4.7 admin rows (stats, players search, metrics, ban/unban) and GET /health. Admin = bearer + `is_admin` re-read
 * from the row (never the token's `adm` claim).
 *
 * The admin page's tools (§20.9.12): the player inspector, creature and item grants, the story jump, kick, a
 * server-wide announcement and the audit log. Every write is one transaction with an `admin.*` audit row (actor = the
 * admin, subject = the player). They work on every server; the audit log is the record.
 */
import { defaultCampName } from '@ewa/content';
import { trainerLevelFor } from '@ewa/core';
import { NOBODY, seedRepo } from '@ewa/persist';
import type { PlayerRow, Tx } from '@ewa/persist';
import {
  AdminAnnounceReq,
  AdminAuditQuery,
  AdminAuditRes,
  AdminCleanReq,
  AdminArrivalsRes,
  AdminFeedbackCloseReq,
  AdminFeedbackRes,
  AdminGrantCreatureReq,
  AdminGrantCreatureRes,
  AdminGrantItemReq,
  AdminGrantItemRes,
  AdminKickReq,
  AdminPlayerDetailRes,
  AdminPlayerParams,
  AdminPlayersQuery,
  AdminPlayersRes,
  AdminMuteReq,
  AdminReportCloseReq,
  AdminReportsRes,
  AdminStatsRes,
  AdminStoryReq,
  AdminStoryRes,
  BanReq,
  HealthRes,
  UnbanReq,
} from '@ewa/protocol';
import type { ArrivalSource, FaultKind, FeedbackKind, ReportKind } from '@ewa/protocol';
import type { FastifyInstance } from 'fastify';
import { GrantRefusal, checkCreatureGrant, grantCreature, grantItem, itemName } from '../../game/adminGrants';
import { CAMP_TOPIC } from '../../game/camps';
import { loadStoryFixture, storySummary } from '../../game/storyJump';
import { dayKey } from '../../liveops/schedule';
import { ADMIN_ANNOUNCE_TOPIC, ADMIN_GRANT_TOPIC } from '../adminTopics';
import type { AdminAnnouncePush, AdminGrantPush } from '../adminTopics';
import { HttpError, iso, out, rateLimit, requireAdmin } from '../http';
import type { RestDeps } from '../http';
import { PARTY_TOPIC } from '../partyTopic';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The player a tool acts on, by username (404 when there is none). */
async function target(deps: RestDeps, tx: Tx, username: string): Promise<PlayerRow> {
  const p = await deps.repos.players.byUsername(tx, username.toLowerCase());
  if (p === null) throw new HttpError(404, 'NotFound');
  return p;
}

function refusal(e: unknown): never {
  if (e instanceof GrantRefusal) throw new HttpError(400, e.code);
  throw e;
}

export function registerAdminRoutes(app: FastifyInstance, deps: RestDeps, publishKick: (playerId: string) => void): void {
  const { repos, clock } = deps;
  const admin = { onRequest: requireAdmin(deps), preHandler: rateLimit(deps) };

  /** Ban: banned_at/ban_reason, revoke refresh tokens, drop from every room within one tick, audit. Admins cannot be banned (409). */
  app.post('/admin/ban', admin, async (req, reply) => {
    const body = BanReq.parse(req.body);
    const now = new Date(clock());
    const freed: string[] = [];
    const targetId = await repos.db.transaction(async (tx) => {
      const target = await repos.players.byUsername(tx, body.username.toLowerCase());
      if (target === null) throw new HttpError(404, 'NotFound');
      if (target.isAdmin) throw new HttpError(409, 'adminNotBannable');
      await repos.players.ban(tx, target.id, body.reason, now);
      await repos.auth.revokeAll(tx, target.id, now);
      // what stood in the world under their name: the camp is free again, the guild goes on under somebody else, and
      // where the name was written down stands "a trainer"
      const camp = await repos.camps.abandon(tx, target.id);
      if (camp !== null) freed.push(camp.zoneId);
      await repos.moderation.leaveGuildFor(tx, target.id);
      await repos.moderation.writeName(tx, target.id, NOBODY);
      await repos.audit.write(tx, { actorId: req.user.sub, action: 'admin.ban', subject: target.id, detail: { reason: body.reason } }, now);
      return target.id;
    });
    deps.bans.add(targetId);
    publishKick(targetId);
    for (const zoneId of freed) deps.bus.publish(CAMP_TOPIC, { zoneId });
    return reply.status(204).send();
  });

  app.post('/admin/unban', admin, async (req, reply) => {
    const body = UnbanReq.parse(req.body);
    const now = new Date(clock());
    const targetId = await repos.db.transaction(async (tx) => {
      const target = await repos.players.byUsername(tx, body.username.toLowerCase());
      if (target === null) throw new HttpError(404, 'NotFound');
      await repos.players.unban(tx, target.id);
      await repos.moderation.writeName(tx, target.id, target.username);
      await repos.audit.write(tx, { actorId: req.user.sub, action: 'admin.unban', subject: target.id, detail: {} }, now);
      return target.id;
    });
    deps.bans.remove(targetId);
    return reply.status(204).send();
  });

  /** §30.10.2 ProcessMetrics: per-room rates/percentiles, REST per route, presence size, heap. */
  app.get('/admin/metrics', admin, async () => ({ ...deps.metrics.snapshot(deps.presenceStore.size), door: deps.door.stats }));

  /** Legacy counters (spec TODO: no body listed): players total/banned/admins, online, rooms, live battles/raids. */
  app.get('/admin/stats', admin, async () => {
    const c = await repos.db.transaction((tx) => repos.players.counts(tx));
    const rooms = deps.metrics.all();
    return out(deps, AdminStatsRes, {
      total: c.total,
      banned: c.banned,
      online: deps.presenceStore.size,
      admins: c.admins,
      rooms: rooms.length,
      battles: rooms.reduce((n, r) => n + r.battles, 0),
      raids: rooms.filter((r) => r.raid).length,
    });
  });

  /** `ILIKE '%' || escapeLike(q) || '%' ESCAPE ''` on username_lower (persist `players.search`), page of 25. */
  app.get('/admin/players', admin, async (req) => {
    const q = AdminPlayersQuery.parse(req.query);
    const r = await repos.db.transaction((tx) => repos.players.search(tx, (q.q ?? '').slice(0, 32), q.page, 25));
    return out(deps, AdminPlayersRes, {
      rows: r.rows.map((p) => ({
        id: p.id,
        username: p.username,
        email: p.email,
        isAdmin: p.isAdmin,
        bannedAt: p.bannedAt === null ? null : iso(p.bannedAt),
        banReason: p.banReason,
        createdAt: iso(p.createdAt),
        lastSeenAt: iso(p.lastSeenAt),
      })),
      total: r.total,
    });
  });

  /** The inspector: the save as the database holds it, plus where the player is right now. */
  app.get('/admin/players/:id', admin, async (req) => {
    const { id } = AdminPlayerParams.parse(req.params);
    const r = await repos.db.transaction(async (tx) => {
      const p = await repos.players.byId(tx, id);
      if (p === null) throw new HttpError(404, 'NotFound');
      const [creatures, inventory, badges, dex, flags] = await Promise.all([
        repos.creatures.byOwner(tx, id),
        repos.inventory.all(tx, id),
        repos.progress.badges(tx, id),
        repos.progress.dex(tx, id),
        repos.progress.flags(tx, id),
      ]);
      return { p, creatures, inventory, badges, dex, flags };
    });
    const at = deps.presenceStore.get(id);
    const toWire = (c: (typeof r.creatures)[number]) => {
      const { slotKind: _sk, slotIndex: _si, version: _v, ...rest } = c;
      return rest;
    };
    return out(deps, AdminPlayerDetailRes, {
      player: {
        id: r.p.id,
        username: r.p.username,
        email: r.p.email,
        isAdmin: r.p.isAdmin,
        bannedAt: r.p.bannedAt === null ? null : iso(r.p.bannedAt),
        banReason: r.p.banReason,
        createdAt: iso(r.p.createdAt),
        lastSeenAt: iso(r.p.lastSeenAt),
        money: r.p.money,
        trainerExp: r.p.trainerExp,
        trainerLevel: trainerLevelFor(r.p.trainerExp),
        zoneId: r.p.zoneId,
        title: r.p.title,
      },
      online: at === null ? null : { zoneId: at.zoneId, roomId: at.roomId, battleId: at.battleId },
      party: r.creatures.filter((c) => c.slotKind === 'party').map(toWire),
      box: r.creatures.filter((c) => c.slotKind === 'box').map(toWire),
      inventory: r.inventory,
      badges: r.badges,
      dex: { seen: r.dex.seen.length, caught: r.dex.caught.length, shiny: r.dex.shiny.length },
      flags: r.flags.length,
    });
  });

  /** A creature into the first free party slot (the box when full, asked for, or the player is in a battle). */
  app.post('/admin/grant/creature', admin, async (req) => {
    const body = AdminGrantCreatureReq.parse(req.body);
    try {
      checkCreatureGrant(deps.content, body);
    } catch (e) {
      refusal(e);
    }
    const now = new Date(clock());
    const r = await repos.db.transaction(async (tx) => {
      const p = await target(deps, tx, body.username);
      const inBattle = deps.presenceStore.battleOf(p.id) !== null;
      const g = await grantCreature(tx, repos, deps.content, p.id, { ...body, toBox: body.toBox || inBattle }, now);
      await repos.audit.write(
        tx,
        { actorId: req.user.sub, action: 'admin.grantCreature', subject: p.id, detail: { speciesId: body.speciesId, level: body.level, shiny: body.shiny, placement: g.placement, creatureId: g.creature.id, moves: g.creature.moves.map((m) => m.id) } },
        now,
      );
      return { p, g };
    });
    const name = deps.content.species(body.speciesId).name;
    deps.bus.publish(ADMIN_GRANT_TOPIC, {
      playerId: r.p.id,
      items: {},
      creaturesAdded: [r.g.creature],
      placement: { [r.g.creature.id]: r.g.placement },
      text: `An admin sent you ${name} (Lv ${body.level}${body.shiny ? ', shiny' : ''}) to your ${r.g.placement}.`,
    } satisfies AdminGrantPush);
    if (r.g.placement === 'party') deps.bus.publish(PARTY_TOPIC, { playerId: r.p.id });
    return out(deps, AdminGrantCreatureRes, { creature: r.g.creature, placement: r.g.placement });
  });

  /** Items into the bag: adds (the bag holds at most 999) or, with `set`, makes it hold exactly `qty`. */
  app.post('/admin/grant/item', admin, async (req) => {
    const body = AdminGrantItemReq.parse(req.body);
    const name = itemName(deps.content, body.itemId);
    if (name === null) throw new HttpError(400, 'unknownItem');
    const now = new Date(clock());
    const r = await repos.db
      .transaction(async (tx) => {
        const p = await target(deps, tx, body.username);
        const q = await grantItem(tx, repos, p.id, body.itemId, body.qty, body.set);
        await repos.audit.write(tx, { actorId: req.user.sub, action: 'admin.grantItem', subject: p.id, detail: { itemId: body.itemId, qty: body.qty, set: body.set, before: q.before, after: q.after } }, now);
        return { p, q };
      })
      .catch(refusal);
    if (r.q.after !== r.q.before) {
      const diff = r.q.after - r.q.before;
      deps.bus.publish(ADMIN_GRANT_TOPIC, {
        playerId: r.p.id,
        items: { [body.itemId]: r.q.after },
        creaturesAdded: [],
        placement: {},
        text: diff > 0 ? `An admin sent you ${diff} x ${name}.` : `An admin set your ${name} to ${r.q.after}.`,
      } satisfies AdminGrantPush);
    }
    return out(deps, AdminGrantItemRes, { itemId: body.itemId, before: r.q.before, after: r.q.after });
  });

  /**
   * The story jump: replaces the player's progression (party, box, bag, money, badges, flags, dex, quests, battle
   * pass, position) with a recorded story point. Refused while the player is online (409 playerOnline): a live
   * session saves over it, so the admin kicks first. 503 noFixture when the walk has not recorded that point.
   */
  app.post('/admin/story', admin, async (req) => {
    const body = AdminStoryReq.parse(req.body);
    const now = new Date(clock());
    const fx = loadStoryFixture(body.leg, now.getTime());
    if (fx === null) throw new HttpError(503, 'noFixture');
    await repos.db.transaction(async (tx) => {
      const p = await target(deps, tx, body.username);
      if (deps.presenceStore.isOnline(p.id)) throw new HttpError(409, 'playerOnline');
      await repos.players.lock(tx, p.id);
      await seedRepo.replaceProgression(tx, p.id, p.username, fx.rows);
      await repos.audit.write(tx, { actorId: req.user.sub, action: 'admin.story', subject: p.id, detail: { leg: body.leg } }, now);
    });
    return out(deps, AdminStoryRes, storySummary(fx));
  });

  // ---- reports and silence -------------------------------------------------------------------------------------

  /** The open reports (at most 100), the player most people pointed at first. */
  app.get('/admin/reports', admin, async () => {
    const rows = await repos.db.transaction((tx) => repos.moderation.open(tx));
    return out(deps, AdminReportsRes, {
      reports: rows.map((r) => {
        const until = deps.mutes.mutedUntil(r.targetId);
        return { id: r.id, reporter: r.reporter, target: r.target, kind: r.kind as ReportKind, note: r.note, at: iso(r.at), others: r.others, mutedUntil: until === null ? null : iso(new Date(until)), context: r.context };
      }),
    });
  });

  app.post('/admin/reports/close', admin, async (req, reply) => {
    const body = AdminReportCloseReq.parse(req.body);
    const now = new Date(clock());
    await repos.db.transaction(async (tx) => {
      const n = await repos.moderation.close(tx, body.id, req.user.sub, body.all, now);
      if (n === 0) throw new HttpError(404, 'NotFound');
      await repos.audit.write(tx, { actorId: req.user.sub, action: 'admin.report.close', subject: String(body.id), detail: { closed: n } }, now);
    });
    return reply.status(204).send();
  });

  /** What players wrote to us (the open notes, newest first) and the faults of the game in their browsers (the last to happen first). */
  app.get('/admin/feedback', admin, async () => {
    const [notes, faults] = await repos.db.transaction(async (tx) => [await repos.feedback.open(tx), await repos.feedback.faults(tx)] as const);
    return out(deps, AdminFeedbackRes, {
      notes: notes.map((n) => ({ id: n.id, username: n.username, kind: n.kind as FeedbackKind, text: n.text, at: iso(n.at), context: n.context })),
      faults: faults.map((f) => ({ ...f, kind: f.kind as FaultKind, firstAt: iso(f.firstAt), lastAt: iso(f.lastAt) })),
    });
  });

  app.post('/admin/feedback/close', admin, async (req, reply) => {
    const body = AdminFeedbackCloseReq.parse(req.body);
    const done = await repos.db.transaction((tx) => (body.what === 'note' ? repos.feedback.close(tx, body.id) : repos.feedback.forgetFault(tx, body.id)));
    if (!done) throw new HttpError(404, 'NotFound');
    return reply.status(204).send();
  });

  /** Who came from where in the last ninety days, and how far they got (§30.6.9). */
  app.get('/admin/arrivals', admin, async () => {
    const rows = await repos.db.transaction((tx) => repos.arrivals.totals(tx, dayKey(clock() - 90 * 86_400_000)));
    return out(deps, AdminArrivalsRes, { rows: rows.map((r) => ({ ...r, source: r.source as ArrivalSource })) });
  });

  /** No chat, no messages, no guild message for a while (0 minutes: they may speak again). They hear it the next time they try. */
  app.post('/admin/mute', admin, async (req, reply) => {
    const body = AdminMuteReq.parse(req.body);
    const now = new Date(clock());
    const until = body.minutes === 0 ? null : new Date(now.getTime() + body.minutes * 60_000);
    const id = await repos.db.transaction(async (tx) => {
      const p = await target(deps, tx, body.username);
      if (p.isAdmin && p.id !== req.user.sub) throw new HttpError(409, 'adminNotKickable');
      await repos.moderation.mute(tx, p.id, until, body.reason, req.user.sub, now);
      await repos.audit.write(tx, { actorId: req.user.sub, action: 'admin.mute', subject: p.id, detail: { minutes: body.minutes, reason: body.reason } }, now);
      return p.id;
    });
    deps.mutes.set(id, until === null ? null : until.getTime());
    return reply.status(204).send();
  });

  /** Takes a player's own words down: motto, nicknames, camp name, the message of the guild they lead. */
  app.post('/admin/clean', admin, async (req, reply) => {
    const body = AdminCleanReq.parse(req.body);
    const now = new Date(clock());
    const r = await repos.db.transaction(async (tx) => {
      const p = await target(deps, tx, body.username);
      await repos.players.lock(tx, p.id);
      if (body.what.includes('nicknames') && deps.presenceStore.battleOf(p.id) !== null) throw new HttpError(409, 'inBattle');
      if (body.what.includes('motto')) await repos.players.setIdentity(tx, p.id, { motto: '' });
      if (body.what.includes('nicknames')) await repos.moderation.clearNicknames(tx, p.id);
      const camp = body.what.includes('camp') ? await repos.camps.byOwner(tx, p.id) : null;
      if (camp !== null) await repos.camps.edit(tx, p.id, { name: defaultCampName(p.username) }, now);
      const guild = body.what.includes('guildMessage') ? await repos.social.guildOf(tx, p.id) : null;
      if (guild !== null && guild.leaderId === p.id) await repos.social.setMotd(tx, guild.id, p.id, '');
      await repos.audit.write(tx, { actorId: req.user.sub, action: 'admin.clean', subject: p.id, detail: { what: body.what } }, now);
      return { id: p.id, zoneId: camp?.zoneId ?? null };
    });
    deps.bus.publish('ewa:profile', { playerId: r.id });
    if (r.zoneId !== null) deps.bus.publish(CAMP_TOPIC, { zoneId: r.zoneId });
    return reply.status(204).send();
  });

  /** Drops the player from every room now (close code `kicked`, after a toast). No ban: they can rejoin. */
  app.post('/admin/kick', admin, async (req, reply) => {
    const body = AdminKickReq.parse(req.body);
    const now = new Date(clock());
    const id = await repos.db.transaction(async (tx) => {
      const p = await target(deps, tx, body.username);
      if (p.isAdmin && p.id !== req.user.sub) throw new HttpError(409, 'adminNotKickable');
      await repos.audit.write(tx, { actorId: req.user.sub, action: 'admin.kick', subject: p.id, detail: body.reason !== undefined ? { reason: body.reason } : {} }, now);
      return p.id;
    });
    deps.bus.publish('ewa:kick', { playerId: id, notice: body.reason !== undefined && body.reason.trim().length > 0 ? `An admin disconnected you: ${body.reason.trim()}` : 'An admin disconnected you.' });
    return reply.status(204).send();
  });

  /** A toast for every player in the world (zone rooms). */
  app.post('/admin/announce', admin, async (req, reply) => {
    const body = AdminAnnounceReq.parse(req.body);
    const now = new Date(clock());
    await repos.db.transaction((tx) => repos.audit.write(tx, { actorId: req.user.sub, action: 'admin.announce', subject: null, detail: { text: body.text } }, now));
    deps.bus.publish(ADMIN_ANNOUNCE_TOPIC, { text: body.text } satisfies AdminAnnouncePush);
    return reply.status(204).send();
  });

  /** The audit log, newest first, 100 a page (`next` = the cursor for the page after). */
  app.get('/admin/audit', admin, async (req) => {
    const q = AdminAuditQuery.parse(req.query);
    const PAGE = 100;
    const r = await repos.db.transaction(async (tx) => {
      let playerId: string | undefined;
      if (q.username !== undefined) {
        const p = await repos.players.byUsername(tx, q.username.toLowerCase());
        if (p === null) return { rows: [], names: new Map<string, string>() };
        playerId = p.id;
      }
      const action = q.action !== undefined && q.action.trim().length > 0 ? q.action.trim() : undefined;
      const rows = await repos.audit.recent(tx, { ...(action !== undefined ? { action } : {}), ...(playerId !== undefined ? { playerId } : {}), ...(q.before !== undefined ? { beforeId: q.before } : {}), byId: true, limit: PAGE + 1 });
      const ids = new Set<string>();
      for (const row of rows) {
        if (row.actorId !== null) ids.add(row.actorId);
        if (row.subject !== null && UUID_RE.test(row.subject)) ids.add(row.subject);
      }
      const names = new Map((await repos.players.byIds(tx, [...ids])).map((p) => [p.id, p.username]));
      return { rows, names };
    });
    const page = r.rows.slice(0, PAGE);
    return out(deps, AdminAuditRes, {
      rows: page.map((row) => ({
        id: row.id,
        at: iso(row.at),
        action: row.action,
        actorId: row.actorId !== null && UUID_RE.test(row.actorId) ? row.actorId : null,
        actorName: row.actorId === null ? null : (r.names.get(row.actorId) ?? null),
        subject: row.subject,
        subjectName: row.subject === null ? null : (r.names.get(row.subject) ?? null),
        detail: row.detail,
      })),
      next: r.rows.length > PAGE ? page[page.length - 1]!.id : null,
    });
  });

  app.get('/health', async () => HealthRes.parse({ status: 'ok', time: clock() }));
}
