/**
 * §4.7 social rows + §30.7: friends (FriendView online/zoneId/inBattle from presence, never the DB), persisted DMs
 * (pushed live as the spine's `dm` variant through `ewa:dm:<toId>`), guilds (5 000 to found, open join, leader must
 * promote before leaving, kick/promote/demote rules, the guild message; members told by a toast wherever they are;
 * `ewa:profile` so the room refreshes `PlayerState.guildTag`).
 *
 * Usernames in URLs/bodies are lowercased and matched by equality on username_lower (§30.6.6).
 */
import type { PlayerRow, Tx } from '@ewa/persist';
import { GUILD_CREATE_COST } from '@ewa/persist';
import {
  BlockListRes,
  ConversationsRes,
  FriendListsSchema,
  GUILD_MOTD_MAX,
  GuildCreateReq,
  GuildCollectRes,
  GuildCreateRes,
  GuildDetailRes,
  GuildListRes,
  GuildMemberReq,
  GuildMotdReq,
  GuildParams,
  GuildViewSchema,
  GuildsQuery,
  MessageViewSchema,
  MessagesQuery,
  MessagesRes,
  MyGuildRes,
  RelationRes,
  REPORT_NOTE_MAX,
  ReportReq,
  SendMessageReq,
  SocialPrefsReq,
  SocialPrefsSchema,
  UsernameParams,
  UsernameReq,
} from '@ewa/protocol';
import type { FriendView, GuildDetail, GuildView, MessageView, MetView, SocialPrefs, ZoneId } from '@ewa/protocol';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { DM_MAX, containsBlocked, sanitizeChat } from '../../chat/filter';
import { nameRefusal } from '../../chat/names';
import { BLOCKS_TOPIC } from '../blocksTopic';
import type { BlocksPush } from '../blocksTopic';
import { collectGuildPay, guildWeekView } from '../../game/guildWork';
import { HttpError, inventoryDeltaBody, iso, out, rateLimit, requireAuth } from '../http';
import type { RestDeps } from '../http';

/** Talking to other players: ≤ 200 blocked players each (409 blockLimit). */
export const BLOCK_LIMIT = 200;
const CONVERSATION_LIMIT = 50;
/** Messages somebody who is no friend may leave before they get an answer (409 waitForAnswer). */
export const STRANGER_DMS = 3;

/**
 * Whether `from` may DM `to` now: neither blocked the other, and they are friends or `to` takes DMs from everyone.
 * A refusal reads the same (409 dmsClosed) whichever the reason, so nobody learns they were blocked.
 */
async function mayMessage(deps: RestDeps, tx: Tx, from: string, to: PlayerRow): Promise<boolean> {
  if (await deps.repos.social.blockedEither(tx, from, to.id)) return false;
  return to.dmsFrom === 'everyone' || (await deps.repos.social.areFriends(tx, from, to.id));
}

/** §30.7.1: ≤ 100 accepted friends per player (409 friendLimit). */
export const FRIEND_LIMIT = 100;
/** §30.6.6: `search` on /guilds is capped at 32 chars before escaping. */
export const SEARCH_CAP = 32;
const GUILD_LIST_LIMIT = 50;
const MET_LIMIT = 30;

type PersistGuild = { readonly id: string; readonly name: string; readonly tag: string; readonly leaderId: string; readonly motd: string; readonly memberCount: number; readonly createdAt: Date };
type PersistMessage = { readonly id: number; readonly fromId: string; readonly toId: string; readonly text: string; readonly sentAt: Date; readonly readAt: Date | null };

export function guildView(g: PersistGuild): GuildView {
  return { id: g.id, name: g.name, tag: g.tag, leaderId: g.leaderId, motd: g.motd, memberCount: g.memberCount, createdAt: iso(g.createdAt) };
}

export function messageView(m: PersistMessage): MessageView {
  return { id: m.id, fromId: m.fromId, toId: m.toId, text: m.text, sentAt: iso(m.sentAt), readAt: m.readAt === null ? null : iso(m.readAt) };
}

function usernameParam(req: FastifyRequest): string {
  return UsernameParams.parse({ username: String((req.params as { username?: unknown }).username ?? '').toLowerCase() }).username;
}

function usernameBody(req: FastifyRequest): string {
  const raw = (req.body ?? {}) as { username?: unknown };
  return UsernameReq.parse({ ...raw, username: typeof raw.username === 'string' ? raw.username.toLowerCase() : raw.username }).username;
}

export function registerSocialRoutes(app: FastifyInstance, deps: RestDeps): void {
  const { repos, clock } = deps;
  const bearer = { onRequest: requireAuth(deps), preHandler: rateLimit(deps) };
  const limited = (key: 'friendReq' | 'message' | 'guildOp' | 'block' | 'report') => ({ onRequest: requireAuth(deps), preHandler: rateLimit(deps, key) });

  /** An existing, unbanned player other than me (404 otherwise — a banned player is indistinguishable from none). */
  async function target(tx: Tx, username: string, me: string): Promise<PlayerRow> {
    const row = await repos.players.byUsername(tx, username);
    if (row === null || row.bannedAt !== null) throw new HttpError(404, 'NotFound');
    if (row.id === me) throw new HttpError(409, 'self');
    return row;
  }

  function refuseMuted(id: string): void {
    const until = deps.mutes.mutedUntil(id);
    if (until !== null) throw new HttpError(403, 'muted', { until: iso(new Date(until)) });
  }

  async function friendCount(tx: Tx, id: string): Promise<number> {
    return (await repos.social.friendLists(tx, id)).friends.length;
  }

  /** FriendLists with title/body/lastSeenAt from rows and online/zoneId/inBattle from presence (§30.7.1). */
  async function lists(me: string): Promise<{ friends: FriendView[]; incoming: FriendView[]; outgoing: FriendView[]; met: MetView[] }> {
    const { raw, rows, met } = await repos.db.transaction(async (tx) => {
      const raw = await repos.social.friendLists(tx, me);
      const ids = [...raw.friends, ...raw.incoming, ...raw.outgoing].map((f) => f.id);
      const known = new Set(raw.friends.map((f) => f.id));
      const met = (await repos.greetings.recent(tx, me, MET_LIMIT)).filter((m) => !known.has(m.playerId));
      return { raw, met, rows: new Map((await repos.players.byIds(tx, ids)).map((r) => [r.id, r])) };
    });
    // where somebody is and when they last played is for friends: a request nobody answered yet shows neither
    const view = async (f: { id: string; username: string; since: Date }, friend: boolean): Promise<FriendView> => {
      const row = rows.get(f.id);
      const p = friend ? await deps.presenceMirror.lookup(f.id) : null;
      return {
        id: f.id,
        username: f.username,
        title: row?.title ?? '',
        body: row?.body ?? 'ranger_m',
        online: p !== null,
        zoneId: p?.zoneId ?? null,
        inBattle: p?.battleId != null,
        lastSeenAt: iso(friend ? (row?.lastSeenAt ?? new Date(0)) : f.since),
      };
    };
    return {
      friends: await Promise.all(raw.friends.map((f) => view(f, true))),
      incoming: await Promise.all(raw.incoming.map((f) => view(f, false))),
      outgoing: await Promise.all(raw.outgoing.map((f) => view(f, false))),
      met: met.map((m) => ({ id: m.playerId, username: m.name, body: m.body, zoneId: m.zoneId as ZoneId, at: iso(m.lastAt) })),
    };
  }

  // ---- friends ---------------------------------------------------------------------------------------------

  app.get('/friends', bearer, async (req) => out(deps, FriendListsSchema, await lists(req.user.sub)));

  /** target exists, not self, not banned; ≤ 100 accepted each; a reverse pending request is accepted (persist). */
  app.post('/friends/request', limited('friendReq'), async (req) => {
    const username = usernameBody(req);
    const me = req.user.sub;
    const now = new Date(clock());
    await repos.db.transaction(async (tx) => {
      const other = await target(tx, username, me);
      // a block either way refuses the request with a code that does not say who blocked whom
      if (await repos.social.blockedEither(tx, me, other.id)) throw new HttpError(409, 'requestRefused');
      if ((await friendCount(tx, me)) >= FRIEND_LIMIT || (await friendCount(tx, other.id)) >= FRIEND_LIMIT) throw new HttpError(409, 'friendLimit');
      await repos.social.requestFriend(tx, me, other.id, now);
    });
    return out(deps, FriendListsSchema, await lists(me));
  });

  /** only the addressee of a pending row */
  app.post('/friends/accept', bearer, async (req) => {
    const username = usernameBody(req);
    const me = req.user.sub;
    await repos.db.transaction(async (tx) => {
      const other = await target(tx, username, me);
      if ((await friendCount(tx, me)) >= FRIEND_LIMIT || (await friendCount(tx, other.id)) >= FRIEND_LIMIT) throw new HttpError(409, 'friendLimit');
      await repos.social.acceptFriend(tx, me, other.id);
    });
    return out(deps, FriendListsSchema, await lists(me));
  });

  app.post('/friends/decline', bearer, async (req) => {
    const username = usernameBody(req);
    const me = req.user.sub;
    await repos.db.transaction(async (tx) => {
      const row = await repos.players.byUsername(tx, username);
      if (row === null) throw new HttpError(404, 'NotFound');
      await repos.social.declineFriend(tx, me, row.id);
    });
    return out(deps, FriendListsSchema, await lists(me));
  });

  app.post('/friends/remove', bearer, async (req) => {
    const username = usernameBody(req);
    const me = req.user.sub;
    await repos.db.transaction(async (tx) => {
      const row = await repos.players.byUsername(tx, username);
      if (row === null) throw new HttpError(404, 'NotFound');
      await repos.social.removeFriend(tx, me, row.id);
    });
    return out(deps, FriendListsSchema, await lists(me));
  });

  // ---- messages (§30.7.2) ----------------------------------------------------------------------------------

  /** Registered before `/messages/:username` (Fastify prefers the static segment anyway). */
  app.post('/messages/read', bearer, async (req, reply) => {
    const username = usernameBody(req);
    const me = req.user.sub;
    const now = new Date(clock());
    await repos.db.transaction(async (tx) => {
      const row = await repos.players.byUsername(tx, username);
      if (row === null) throw new HttpError(404, 'NotFound');
      await repos.social.markRead(tx, me, row.id, now);
    });
    return reply.status(204).send();
  });

  app.get('/messages/:username', bearer, async (req) => {
    const username = usernameParam(req);
    const q = MessagesQuery.parse(req.query);
    const me = req.user.sub;
    const rows = await repos.db.transaction(async (tx) => {
      const other = await repos.players.byUsername(tx, username);
      if (other === null) throw new HttpError(404, 'NotFound');
      return repos.social.thread(tx, me, other.id, q.before === undefined ? null : new Date(q.before), q.limit);
    });
    return out(deps, MessagesRes, { messages: rows.map(messageView) });
  });

  /**
   * Friends, or anyone when the recipient takes DMs from everyone (talking to other players); a block either way or a
   * friends-only recipient → 409 dmsClosed. sanitizeChat (300) + containsBlocked hard reject (400 blockedWord).
   */
  app.post('/messages/:username', limited('message'), async (req) => {
    const username = usernameParam(req);
    const body = SendMessageReq.parse(req.body);
    const me = req.user.sub;
    const text = sanitizeChat(body.text, DM_MAX);
    if (text === null) throw new HttpError(400, 'invalidPayload');
    if (containsBlocked(text)) throw new HttpError(400, 'blockedWord');
    refuseMuted(me);
    const now = new Date(clock());
    const { msg, toId } = await repos.db.transaction(async (tx) => {
      const other = await target(tx, username, me);
      if (!(await mayMessage(deps, tx, me, other))) throw new HttpError(409, 'dmsClosed');
      if ((await repos.social.unanswered(tx, me, other.id, STRANGER_DMS)) >= STRANGER_DMS && !(await repos.social.areFriends(tx, me, other.id))) throw new HttpError(409, 'waitForAnswer');
      return { msg: await repos.social.sendMessage(tx, me, other.id, text, now), toId: other.id };
    });
    // pushed live when the recipient is online (any process: the room holding them subscribed ewa:dm:<id>)
    if ((await deps.presenceMirror.lookup(toId)) !== null) {
      deps.bus.publish(`ewa:dm:${toId}`, { id: msg.id, fromId: me, fromName: req.user.usr, text: msg.text, sentAt: msg.sentAt.getTime() });
    }
    return out(deps, MessageViewSchema, messageView(msg));
  });

  /** Every thread of the caller, friends or not, newest first (the Social screen's Messages tab). */
  app.get('/conversations', bearer, async (req) => {
    const me = req.user.sub;
    const { rows, friends } = await repos.db.transaction(async (tx) => ({
      rows: await repos.social.conversations(tx, me, CONVERSATION_LIMIT),
      friends: new Set((await repos.social.friendLists(tx, me)).friends.map((f) => f.id)),
    }));
    return out(deps, ConversationsRes, {
      conversations: rows.map((r) => ({ username: r.username, lastText: r.lastText, lastAt: iso(r.lastAt), fromMe: r.fromMe, unread: r.unread, friend: friends.has(r.otherId) })),
    });
  });

  // ---- talking to other players: the DM preference, the player card's relation, blocks ----------------------------

  async function prefs(tx: Tx, me: string): Promise<SocialPrefs> {
    const row = await repos.players.byId(tx, me);
    if (row === null) throw new HttpError(404, 'NotFound');
    return { dmsFrom: row.dmsFrom === 'friends' ? 'friends' : 'everyone', visitsFrom: row.visitsFrom === 'nobody' ? 'nobody' : 'friends' };
  }

  app.get('/social/prefs', bearer, async (req) => out(deps, SocialPrefsSchema, await repos.db.transaction((tx) => prefs(tx, req.user.sub))));

  app.post('/social/prefs', bearer, async (req) => {
    const body = SocialPrefsReq.parse(req.body);
    const now = await repos.db.transaction(async (tx) => {
      if (body.dmsFrom !== undefined) await repos.social.setDmsFrom(tx, req.user.sub, body.dmsFrom);
      if (body.visitsFrom !== undefined) await repos.social.setVisitsFrom(tx, req.user.sub, body.visitsFrom);
      return prefs(tx, req.user.sub);
    });
    return out(deps, SocialPrefsSchema, now);
  });

  /** What the player card offers: friendship state, whether the caller blocked them, whether a DM would go through. */
  app.get('/social/relation/:username', bearer, async (req) => {
    const username = usernameParam(req);
    const me = req.user.sub;
    const r = await repos.db.transaction(async (tx) => {
      const other = await target(tx, username, me);
      const lists = await repos.social.friendLists(tx, me);
      const has = (l: readonly { readonly id: string }[]): boolean => l.some((f) => f.id === other.id);
      const friend = has(lists.friends) ? 'friends' : has(lists.outgoing) ? 'outgoing' : has(lists.incoming) ? 'incoming' : 'none';
      return { id: other.id, username: other.username, friend, blocked: await repos.social.hasBlocked(tx, me, other.id), canMessage: await mayMessage(deps, tx, me, other) } as const;
    });
    return out(deps, RelationRes, r);
  });

  async function blockList(me: string): Promise<{ blocked: { id: string; username: string; blockedAt: string }[] }> {
    const rows = await repos.db.transaction((tx) => repos.social.blockList(tx, me));
    return { blocked: rows.map((b) => ({ id: b.id, username: b.username, blockedAt: iso(b.blockedAt) })) };
  }

  app.get('/social/blocks', bearer, async (req) => out(deps, BlockListRes, await blockList(req.user.sub)));

  /** Blocks a player (a friendship or a pending request between them ends); the zone rooms hear it at once. */
  app.post('/social/block', limited('block'), async (req) => {
    const username = usernameBody(req);
    const me = req.user.sub;
    const now = new Date(clock());
    const otherId = await repos.db.transaction(async (tx) => {
      const other = await target(tx, username, me);
      if ((await repos.social.blockList(tx, me)).length >= BLOCK_LIMIT) throw new HttpError(409, 'blockLimit');
      await repos.social.block(tx, me, other.id, now);
      await repos.audit.write(tx, { actorId: me, action: 'social.block', subject: other.id, detail: {} }, now);
      return other.id;
    });
    deps.bus.publish(BLOCKS_TOPIC, { blockerId: me, blockedId: otherId, on: true } satisfies BlocksPush);
    return out(deps, BlockListRes, await blockList(me));
  });

  /**
   * Points an admin at a player. What the server knows goes with it: their name's neighbours (motto, guild, camp,
   * nicknames), where they are, their last lines in the world and the last messages between the two. The reported player
   * hears nothing of it. Reporting the same player again renews the open report.
   */
  app.post('/social/report', limited('report'), async (req, reply) => {
    const raw = (req.body ?? {}) as { username?: unknown };
    const body = ReportReq.parse({ ...raw, username: typeof raw.username === 'string' ? raw.username.toLowerCase() : raw.username });
    const me = req.user.sub;
    const now = new Date(clock());
    await repos.db.transaction(async (tx) => {
      const other = await target(tx, body.username, me);
      const guild = await repos.social.guildOf(tx, other.id);
      const camp = await repos.camps.byOwner(tx, other.id);
      const party = await repos.creatures.party(tx, other.id);
      const dms = (await repos.social.thread(tx, me, other.id, null, 20)).reverse();
      await repos.moderation.report(
        tx,
        {
          reporterId: me,
          targetId: other.id,
          kind: body.kind,
          note: sanitizeChat(body.note ?? '', REPORT_NOTE_MAX) ?? '',
          context: {
            motto: other.motto,
            guild: guild === null ? null : { name: guild.name, tag: guild.tag, motd: guild.motd },
            camp: camp?.name ?? null,
            nicknames: party.flatMap((c) => (c.nickname === null ? [] : [c.nickname])),
            zoneId: (await deps.presenceMirror.lookup(other.id))?.zoneId ?? null,
            chat: deps.recentChat.of(other.id).map((l) => ({ at: l.at, text: l.text })),
            dms: dms.map((m) => ({ at: m.sentAt.getTime(), mine: m.fromId === me, text: m.text })),
          },
        },
        now,
      );
      await repos.audit.write(tx, { actorId: me, action: 'social.report', subject: other.id, detail: { kind: body.kind } }, now);
    });
    return reply.status(204).send();
  });

  app.post('/social/unblock', bearer, async (req) => {
    const username = usernameBody(req);
    const me = req.user.sub;
    const otherId = await repos.db.transaction(async (tx) => {
      const other = await repos.players.byUsername(tx, username);
      if (other === null) throw new HttpError(404, 'NotFound');
      await repos.social.unblock(tx, me, other.id);
      return other.id;
    });
    deps.bus.publish(BLOCKS_TOPIC, { blockerId: me, blockedId: otherId, on: false } satisfies BlocksPush);
    return out(deps, BlockListRes, await blockList(me));
  });

  // ---- guilds (§30.7.3) ------------------------------------------------------------------------------------

  app.get('/guilds', bearer, async (req) => {
    const q = GuildsQuery.parse(req.query);
    const rows = await repos.db.transaction((tx) => repos.social.searchGuilds(tx, (q.search ?? '').slice(0, SEARCH_CAP), GUILD_LIST_LIMIT));
    return out(deps, GuildListRes, rows.map(guildView));
  });

  async function guildDetail(tx: Tx, g: PersistGuild | null): Promise<GuildDetail | null> {
    if (g === null) return null;
    const members = await repos.social.guildMembers(tx, g.id);
    return { ...guildView(g), members: members.map((m) => ({ playerId: m.playerId, username: m.username, role: m.role, joinedAt: iso(m.joinedAt) })) };
  }

  /** the caller's own guild (the client's member view); a static path, so it wins over /guilds/:id */
  app.get('/guilds/mine', bearer, async (req) => {
    const me = req.user.sub;
    const mine = await repos.db.transaction(async (tx) => {
      const guild = await guildDetail(tx, await repos.social.guildOf(tx, me));
      return guild === null ? null : { guild, week: await guildWeekView(tx, repos, guild.id, me, clock()) };
    });
    if (mine === null) return out(deps, MyGuildRes, { guild: null });
    const online: { playerId: string; zoneId: ZoneId }[] = [];
    for (const m of mine.guild.members) {
      const p = await deps.presenceMirror.lookup(m.playerId);
      if (p !== null) online.push({ playerId: m.playerId, zoneId: p.zoneId });
    }
    return out(deps, MyGuildRes, { guild: { ...mine.guild, week: mine.week, online } });
  });

  /** The week's stages this member may collect, all at once (SPEC §3.36); 409 nothingOwed. */
  app.post('/guilds/collect', limited('guildOp'), async (req) => {
    const me = req.user.sub;
    const r = await repos.db.transaction(async (tx) => {
      const guildId = await repos.guildWork.guildIdOf(tx, me);
      return guildId === null ? null : collectGuildPay(tx, repos, guildId, me, clock());
    });
    if (r === null) throw new HttpError(409, 'nothingOwed');
    return out(deps, GuildCollectRes, { paid: r.paid, inventoryDelta: inventoryDeltaBody({ money: r.money, items: r.items }) });
  });

  app.get('/guilds/:id', bearer, async (req) => {
    const { id } = GuildParams.parse(req.params);
    const guild = await repos.db.transaction(async (tx) => guildDetail(tx, await repos.social.guildById(tx, id)));
    if (guild === null) throw new HttpError(404, 'NotFound');
    return out(deps, GuildDetailRes, guild);
  });

  /** 5 000 in the same tx (409 InsufficientFunds); name/tag unique (409 GuildNameTaken); one guild per player. */
  app.post('/guilds', limited('guildOp'), async (req) => {
    const body = GuildCreateReq.parse(req.body);
    // the tag stands beside every member's name: [MOD] or [DEV] would pass for the people who run the game
    const refused = nameRefusal(body.name) ?? nameRefusal(body.tag);
    if (refused !== null) throw new HttpError(400, refused);
    const me = req.user.sub;
    const now = new Date(clock());
    const { g, money } = await repos.db.transaction(async (tx) => {
      const g = await repos.social.createGuild(tx, { leaderId: me, name: body.name, tag: body.tag, cost: GUILD_CREATE_COST }, now);
      return { g, money: (await repos.players.byId(tx, me))!.money };
    });
    deps.bus.publish('ewa:profile', { playerId: me });
    return out(deps, GuildCreateRes, { ...guildView(g), inventoryDelta: inventoryDeltaBody({ money }) });
  });

  /** open join in v1; 409 GuildFull at 50 / AlreadyInGuild */
  app.post('/guilds/:id/join', limited('guildOp'), async (req) => {
    const { id } = GuildParams.parse(req.params);
    GuildMemberReq.parse(req.body ?? {});
    const me = req.user.sub;
    const g = await repos.db.transaction((tx) => repos.social.joinGuild(tx, id, me, new Date(clock())));
    deps.bus.publish('ewa:profile', { playerId: me });
    return out(deps, GuildViewSchema, guildView(g));
  });

  /** a leader with other members must promote first (409 leaderMustPromote); the last member's leave deletes the guild */
  app.post('/guilds/:id/leave', limited('guildOp'), async (req) => {
    const { id } = GuildParams.parse(req.params);
    GuildMemberReq.parse(req.body ?? {});
    const me = req.user.sub;
    const view = await repos.db.transaction(async (tx) => {
      const g = await repos.social.guildById(tx, id);
      if (g === null) throw new HttpError(404, 'NotFound');
      if (g.leaderId === me && g.memberCount > 1) throw new HttpError(409, 'leaderMustPromote');
      await repos.social.leaveGuild(tx, id, me);
      return (await repos.social.guildById(tx, id)) ?? { ...g, memberCount: 0 };
    });
    deps.bus.publish('ewa:profile', { playerId: me });
    return out(deps, GuildViewSchema, guildView(view));
  });

  /** leader kicks anyone but themselves; officer kicks members (persist enforces, 403 Forbidden otherwise) */
  app.post('/guilds/:id/kick', limited('guildOp'), async (req) => {
    const { id } = GuildParams.parse(req.params);
    const body = GuildMemberReq.parse(req.body ?? {});
    if (body.playerId === undefined) throw new HttpError(400, 'invalidPayload');
    const targetId = body.playerId;
    const me = req.user.sub;
    const view = await repos.db.transaction(async (tx) => {
      await repos.social.kickMember(tx, id, me, targetId);
      return repos.social.guildById(tx, id);
    });
    deps.bus.publish('ewa:profile', { playerId: targetId });
    if (view === null) throw new HttpError(404, 'NotFound');
    return out(deps, GuildViewSchema, guildView(view));
  });

  /** leader only: member → officer; officer → leader (the caller becomes officer) */
  app.post('/guilds/:id/promote', limited('guildOp'), async (req) => {
    const { id } = GuildParams.parse(req.params);
    const body = GuildMemberReq.parse(req.body ?? {});
    if (body.playerId === undefined) throw new HttpError(400, 'invalidPayload');
    const targetId = body.playerId;
    const me = req.user.sub;
    const view = await repos.db.transaction(async (tx) => {
      const members = await repos.social.guildMembers(tx, id);
      const t = members.find((m) => m.playerId === targetId);
      if (t === undefined) throw new HttpError(404, 'NotFound');
      if (t.role === 'leader') throw new HttpError(409, 'alreadyLeader');
      await repos.social.setRole(tx, id, me, targetId, t.role === 'member' ? 'officer' : 'leader');
      return repos.social.guildById(tx, id);
    });
    if (view === null) throw new HttpError(404, 'NotFound');
    return out(deps, GuildViewSchema, guildView(view));
  });

  /** leader only: officer → member (409 notOfficer for a plain member); the player is told if online */
  app.post('/guilds/:id/demote', limited('guildOp'), async (req) => {
    const { id } = GuildParams.parse(req.params);
    const body = GuildMemberReq.parse(req.body ?? {});
    if (body.playerId === undefined) throw new HttpError(400, 'invalidPayload');
    const targetId = body.playerId;
    const me = req.user.sub;
    const view = await repos.db.transaction(async (tx) => {
      const t = (await repos.social.guildMembers(tx, id)).find((m) => m.playerId === targetId);
      if (t === undefined) throw new HttpError(404, 'NotFound');
      // first who may do it (403, 400 for yourself), then whether there is anything to take away
      await repos.social.setRole(tx, id, me, targetId, 'member');
      if (t.role === 'member') throw new HttpError(409, 'notOfficer');
      return repos.social.guildById(tx, id);
    });
    if (view === null) throw new HttpError(404, 'NotFound');
    deps.arena.notify(targetId, { type: 'toast', level: 'info', text: `You are no longer an officer of ${view.name}. You are still a member.` });
    return out(deps, GuildViewSchema, guildView(view));
  });

  /** leader or officer: the guild message through the DM filter (400 blockedWord); empty clears it; a new one is announced */
  app.post('/guilds/:id/motd', limited('guildOp'), async (req) => {
    const { id } = GuildParams.parse(req.params);
    // the length is checked by the schema, so null here means nothing was left to show
    const motd = sanitizeChat(GuildMotdReq.parse(req.body).motd, GUILD_MOTD_MAX) ?? '';
    if (containsBlocked(motd)) throw new HttpError(400, 'blockedWord');
    refuseMuted(req.user.sub);
    const me = req.user.sub;
    const { view, tell } = await repos.db.transaction(async (tx) => {
      const before = await repos.social.guildById(tx, id);
      if (before === null) throw new HttpError(404, 'NotFound');
      await repos.social.setMotd(tx, id, me, motd);
      const changed = motd !== '' && motd !== before.motd;
      return { view: { ...before, motd }, tell: changed ? await repos.social.guildMembers(tx, id) : [] };
    });
    for (const m of tell) {
      if (m.playerId !== me) deps.arena.notify(m.playerId, { type: 'toast', level: 'info', text: `${req.user.usr} wrote a new message for ${view.name}. Read it under Guild.` });
    }
    return out(deps, GuildViewSchema, guildView(view));
  });
}
