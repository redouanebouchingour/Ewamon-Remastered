/**
 * NPC talk (client `src/talk`): the local model talking as an NPC picks tools after each reply; the ones that
 * touch the save come here. The NPC must stand in the player's zone (a ZoneDef npc or an interior resident).
 *
 * - Everything given has an end per UTC day over all villagers together (`NPC_GIFT_MONEY_PER_DAY` beyond what the
 *   player gave them, `NPC_GIFT_CREATURES_PER_DAY`), counted from the audit rows.
 * - giveMoney / takeMoney: up to NPC_MONEY_MAX. Each NPC has a wallet per player (seeded 300–2 000 from the world seed
 *   and its id): giving draws from it (409 npcPurseEmpty when it is empty), taking adds to it; taking is capped by the
 *   player's money (409 playerBroke at 0).
 * - giveCreature: a creature from the zone's encounter table (any table's common slots in a zone without one) at a
 *   level of its slot, into the party (the box when full); once per NPC per NPC_GIFT_COOLDOWN_MS (409 npcNoCreature).
 * - takeCreature: the player's lowest-level unlocked party creature, released for good — never the last one in the
 *   party, never a locked one (409 npcCannotTake). Lock a creature to keep it safe.
 * - battle: the zone room holding the player opens a battle with the NPC (`NPC_BATTLE_TOPIC`, rooms/ZoneRoom.ts); the
 *   reply moves nothing, and a refusal there (no usable party) reaches the player as a room error.
 *
 * Wallets and gift cooldowns live in memory (a restart refills them, and so does an hour untouched). `NPC_TOOLS` (env) turns it off; unset, it is
 * off in production.
 *
 * Every action is also remembered by the NPC (`game/npcMemory.ts`): money or an Ewamon it gave is `giftReceived`, one
 * it took `giftGiven`; a battle's outcome is recorded when it ends (rooms/battleSession.ts).
 *
 * NPC memory (same gate, same zone check): `GET /npc/memory/:npcId` is what the NPC remembers of the caller, the zone's
 * reputation and its gossip; `POST /npc/memory` is a finished conversation: a summary from the NPC's side (trimmed,
 * rolled into the stored one) and the talk deeds (`NPC_TALK_DEEDS`), whose standing delta the server caps. Each write
 * leaves an audit row (`npc.memory`).
 *
 * NPC side quests (same gate): `/npc/quests*`, rest/routes/npcQuests.ts. Shop haggling (same gate): `POST /shop/haggle`,
 * rest/routes/haggle.ts.
 */
import { createRng } from '@ewa/core';
import { NPC_GIFT_CREATURES_PER_DAY, NPC_GIFT_MONEY_PER_DAY, NPC_MEMORY_NOTE_MAX, NPC_MONEY_MAX, NpcActReq, NpcActRes, NpcMemoryParams, NpcMemoryReq, NpcMemoryRes } from '@ewa/protocol';
import type { NpcDeed } from '@ewa/protocol';
import type { FastifyInstance } from 'fastify';
import { newCreature } from '../../game/creatures';
import { pickSlot, zoneSlots } from '../../game/villagers';
import { applyDeeds, npcInZone, npcMemoryView, recordNpcDeed } from '../../game/npcMemory';
import { DAY_MS } from '../../liveops/schedule';
import { registerNpcQuestRoutes } from './npcQuests';
import { registerHaggleRoutes } from './haggle';
import { registerRumourRoutes } from './rumours';
import { registerJournalRoutes } from './journal';
import { HttpError, out, presenceZone, rateLimit, refuseInBattle, requireAuth } from '../http';
import type { RestDeps } from '../http';

/** what the NPC remembers of each save-touching action (a battle is remembered when it ends) */
const DEED_OF: Readonly<Partial<Record<string, NpcDeed>>> = { giveMoney: 'giftReceived', giveCreature: 'giftReceived', takeMoney: 'giftGiven', takeCreature: 'giftGiven' };

/**
 * A conversation's summary as stored: control characters out, whitespace collapsed, em-dashes turned into commas, cut
 * to NPC_MEMORY_NOTE_MAX (at the last sentence end that fits, when there is one).
 */
export function trimNote(text: string): string {
  const t = text
    .replace(/\p{Cc}/gu, ' ')
    .replace(/\s*[\u2014\u2015]\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
  if (t.length <= NPC_MEMORY_NOTE_MAX) return t;
  const cut = t.slice(0, NPC_MEMORY_NOTE_MAX);
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  return end > 20 ? cut.slice(0, end + 1) : `${cut.slice(0, NPC_MEMORY_NOTE_MAX - 1).trimEnd()}…`;
}

export const NPC_GIFT_COOLDOWN_MS = 10 * 60_000;
const WALLET_MIN = 300;
const WALLET_MAX = 2000;
/** a wallet nobody touched for this long goes back to its seed (as a restart would), so the map stays bounded */
export const NPC_WALLET_IDLE_MS = 60 * 60_000;
/** `{ playerId, npcId }`: the zone room holding the player opens the battle (rooms/ZoneRoom.ts) */
export const NPC_BATTLE_TOPIC = 'ewa:npcBattle';

export function registerNpcRoutes(app: FastifyInstance, deps: RestDeps): void {
  const { repos, clock, content } = deps;
  const bearer = { onRequest: requireAuth(deps), preHandler: rateLimit(deps) };
  const on = (deps.env.NPC_TOOLS ?? (deps.env.NODE_ENV === 'production' ? 'off' : 'on')) === 'on';
  registerNpcQuestRoutes(app, deps, on);
  registerHaggleRoutes(app, deps, on);
  registerRumourRoutes(app, deps, on);
  registerJournalRoutes(app, deps, on);
  /** `${playerId}:${npcId}` → the NPC's wallet for that player, once it moved from its seed, and when it last moved */
  const wallets = new Map<string, { readonly wallet: number; readonly at: number }>();
  /** `${playerId}:${npcId}` → when the NPC has a creature to give again */
  const giftAt = new Map<string, number>();
  const walletOf = (key: string, npcId: string): number =>
    wallets.get(key)?.wallet ?? WALLET_MIN + Math.floor((createRng(`${deps.worldSeed}:npc-wallet:${npcId}`).next() * (WALLET_MAX - WALLET_MIN)) / 10) * 10;
  let sweptAt = Number.NEGATIVE_INFINITY;
  /** at most once per gift cooldown: drop lapsed cooldowns and idle wallets */
  const sweep = (t: number): void => {
    if (t - sweptAt < NPC_GIFT_COOLDOWN_MS) return;
    sweptAt = t;
    for (const [k, until] of giftAt) if (until <= t) giftAt.delete(k);
    for (const [k, w] of wallets) if (t - w.at >= NPC_WALLET_IDLE_MS) wallets.delete(k);
  };

  /** the caller's zone, when the NPC stands in it (a ZoneDef npc or an interior resident) */
  const zoneWith = (id: string, npcId: string) => {
    const zone = presenceZone(deps, id);
    if (zone === null || npcInZone(zone, npcId) === null) throw new HttpError(409, 'npcNotHere');
    return zone;
  };

  app.get('/npc/memory/:npcId', bearer, async (req) => {
    const { npcId } = NpcMemoryParams.parse(req.params);
    const id = req.user.sub;
    if (!on) throw new HttpError(409, 'npcToolsOff');
    const zone = zoneWith(id, npcId);
    const view = await repos.db.transaction((tx) => npcMemoryView(repos, tx, id, zone, npcId));
    return out(deps, NpcMemoryRes, view);
  });

  app.post('/npc/memory', { onRequest: requireAuth(deps), preHandler: rateLimit(deps, 'npcMemory') }, async (req) => {
    const body = NpcMemoryReq.parse(req.body);
    const id = req.user.sub;
    if (!on) throw new HttpError(409, 'npcToolsOff');
    const zone = zoneWith(id, body.npcId);
    const now = new Date(clock());
    const note = trimNote(body.summary);
    const view = await repos.db.transaction(async (tx) => {
      const cur = await repos.npcMemory.of(tx, id, body.npcId);
      const { record, delta } = applyDeeds(body.deeds, cur?.deeds ?? [], now.getTime(), true);
      const after = await repos.npcMemory.remember(tx, id, body.npcId, { zoneId: zone.id, note, delta, deeds: record, talk: true }, now);
      await repos.audit.write(tx, { actorId: id, action: 'npc.memory', subject: body.npcId, detail: { zone: zone.id, deeds: record, delta, standing: after.standing, note } }, now);
      return npcMemoryView(repos, tx, id, zone, body.npcId);
    });
    return out(deps, NpcMemoryRes, view);
  });

  app.post('/npc/act', bearer, async (req) => {
    const body = NpcActReq.parse(req.body);
    const id = req.user.sub;
    if (!on) throw new HttpError(409, 'npcToolsOff');
    refuseInBattle(deps, id);
    const zone = zoneWith(id, body.npcId);
    const key = `${id}:${body.npcId}`;
    const t = clock();
    const now = new Date(t);
    const asked = body.amount ?? NPC_MONEY_MAX;
    sweep(t);

    if (body.action === 'battle') {
      const row = await repos.db.transaction((tx) => repos.players.byId(tx, id));
      deps.bus.publish(NPC_BATTLE_TOPIC, { playerId: id, npcId: body.npcId });
      return out(deps, NpcActRes, { money: row?.money ?? 0, amount: 0, wallet: walletOf(key, body.npcId), creaturesAdded: [], creaturesRemoved: [] });
    }

    // what a purse and a cooldown stood at, moved under the player's lock and put back when nothing came of it
    let undo = (): void => undefined;
    const setWallet = (wallet: number): void => {
      const was = wallets.get(key);
      undo = () => void (was === undefined ? wallets.delete(key) : wallets.set(key, was));
      wallets.set(key, { wallet, at: t });
    };
    const res = await repos.db.transaction(async (tx) => {
      const row = await repos.players.lock(tx, id);
      const today = new Date(Math.floor(t / DAY_MS) * DAY_MS);
      const audit = async (detail: Record<string, unknown>): Promise<void> => {
        await repos.audit.write(tx, { actorId: id, action: `npc.${body.action}`, subject: body.npcId, detail: { ...detail, zone: zone.id } }, now);
        await recordNpcDeed(repos, tx, id, body.npcId, zone.id, DEED_OF[body.action]!, now);
      };
      switch (body.action) {
        case 'giveMoney': {
          const wallet = walletOf(key, body.npcId);
          const [given, got] = [await repos.audit.tally(tx, id, 'npc.giveMoney', today), await repos.audit.tally(tx, id, 'npc.takeMoney', today)];
          const amount = Math.min(asked, wallet, NPC_GIFT_MONEY_PER_DAY + got.sum - given.sum);
          if (amount <= 0) throw new HttpError(409, 'npcPurseEmpty');
          const money = await repos.players.addMoney(tx, id, amount);
          await audit({ amount });
          setWallet(wallet - amount);
          return { money, amount, wallet: wallet - amount, creaturesAdded: [], creaturesRemoved: [] };
        }
        case 'takeMoney': {
          const amount = Math.min(asked, row.money);
          if (amount <= 0) throw new HttpError(409, 'playerBroke');
          const money = await repos.players.addMoney(tx, id, -amount);
          const wallet = walletOf(key, body.npcId) + amount;
          await audit({ amount });
          setWallet(wallet);
          return { money, amount, wallet, creaturesAdded: [], creaturesRemoved: [] };
        }
        case 'giveCreature': {
          if ((giftAt.get(key) ?? 0) > t || (await repos.audit.tally(tx, id, 'npc.giveCreature', today)).n >= NPC_GIFT_CREATURES_PER_DAY) throw new HttpError(409, 'npcNoCreature');
          const rng = createRng(`${deps.worldSeed}:npc-gift:${key}:${t}`);
          const slot = pickSlot(zoneSlots(zone.id), rng);
          const level = slot.levelMin + Math.floor(rng.next() * (slot.levelMax - slot.levelMin + 1));
          const c = newCreature(content, slot.species, level, { ownerId: id, moves: 'level' });
          const used = new Set((await repos.creatures.byOwner(tx, id)).filter((r) => r.slotKind === 'party').map((r) => r.slotIndex));
          let idx = 0;
          while (used.has(idx)) idx++;
          const added = await repos.creatures.insert(tx, c, used.size >= 6 ? { kind: 'box', index: 'nextBox' } : { kind: 'party', index: idx });
          await repos.progress.markCaught(tx, id, slot.species, false, now, false);
          await audit({ species: slot.species, level });
          giftAt.set(key, t + NPC_GIFT_COOLDOWN_MS);
          undo = () => void giftAt.delete(key);
          return { money: row.money, amount: 0, wallet: walletOf(key, body.npcId), creaturesAdded: [added], creaturesRemoved: [] };
        }
        case 'takeCreature': {
          const party = await repos.creatures.party(tx, id);
          const pick = party.length <= 1 ? undefined : [...party].filter((c) => !c.locked).sort((a, b) => a.level - b.level)[0];
          if (pick === undefined) throw new HttpError(409, 'npcCannotTake');
          await repos.creatures.release(tx, pick.id, id);
          await audit({ creature: pick.id, species: pick.speciesId, level: pick.level });
          return { money: row.money, amount: 0, wallet: walletOf(key, body.npcId), creaturesAdded: [], creaturesRemoved: [pick.id] };
        }
        case 'battle':
          throw new HttpError(500, 'internal'); // answered above
      }
    }).catch((e: unknown) => {
      undo();
      throw e;
    });
    return out(deps, NpcActRes, res);
  });
}
