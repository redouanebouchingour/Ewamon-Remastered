import { and, asc, desc, eq, gte, inArray, sql } from 'drizzle-orm';
import type { Tx } from '../db';
import { fail } from '../errors';
import { battleHistory, battleShares, creatureInstances, tradeHistory } from '../schema/index';
import type { BattleHistoryRow, BattleShareRow, TradeHistoryRow } from '../schema/index';
import type { BattleFormat, BattleResult, BattleStartSnapshot, ReplayChoice, RewardsSummary, RngState, SharedReplay, TradedCreatureSummary } from '../types';
import { clampInt } from '../util';
import { auditRepo } from './audit';
import { creatureRepo } from './creatures';
import { playerRepo } from './players';

export interface NewBattleHistory {
  readonly battleId: string;
  readonly playerId: string;
  readonly opponent: string;
  readonly format: BattleFormat;
  readonly result: BattleResult;
  readonly turns: number;
  readonly ratingDelta: number | null;
  readonly rewards: RewardsSummary;
  readonly seed: RngState;
  readonly actions: [ReplayChoice, ReplayChoice][];
  /** the starting sides for a database-only replay (optional so older callers keep compiling) */
  readonly start?: BattleStartSnapshot | null;
  /** digestBattleState of the final state */
  readonly finalDigest?: string | null;
  readonly happenedAt: Date;
}

export interface NewTradeHistory {
  readonly tradeId: string;
  readonly playerId: string;
  readonly partnerId: string;
  readonly sent: TradedCreatureSummary[];
  readonly received: TradedCreatureSummary[];
  readonly moneySent: number;
  readonly moneyReceived: number;
  readonly completedAt: Date;
}

export interface TradeSide {
  readonly playerId: string;
  /** Creatures this side gives; each must sit in this player's 'trade_escrow' slot kind. */
  readonly creatureIds: readonly string[];
  /** Money this side gives (>= 0). */
  readonly money: number;
}

export const historyRepo = {
  async recordBattle(tx: Tx, row: NewBattleHistory): Promise<void> {
    await tx.insert(battleHistory).values({
      battleId: row.battleId,
      playerId: row.playerId,
      opponent: row.opponent,
      format: row.format,
      result: row.result,
      turns: row.turns,
      ratingDelta: row.ratingDelta,
      rewards: row.rewards,
      seed: row.seed,
      actions: row.actions,
      start: row.start ?? null,
      finalDigest: row.finalDigest ?? null,
      happenedAt: row.happenedAt,
    });
  },

  async recordTrade(tx: Tx, row: NewTradeHistory): Promise<void> {
    await tx.insert(tradeHistory).values({
      tradeId: row.tradeId,
      playerId: row.playerId,
      partnerId: row.partnerId,
      sent: row.sent,
      received: row.received,
      moneySent: row.moneySent,
      moneyReceived: row.moneyReceived,
      completedAt: row.completedAt,
    });
  },

  async battles(tx: Tx, playerId: string, page: number, pageSize: number): Promise<BattleHistoryRow[]> {
    const size = clampInt(pageSize, 1, 50);
    return tx
      .select()
      .from(battleHistory)
      .where(eq(battleHistory.playerId, playerId))
      .orderBy(desc(battleHistory.happenedAt), desc(battleHistory.id))
      .limit(size)
      .offset(Math.max(0, page - 1) * size);
  },

  /** Battles won and creatures caught in battle, counted up to `atMost`: how new the player still is to fighting. */
  async winsUpTo(tx: Tx, playerId: string, atMost: number): Promise<number> {
    const rows = await tx
      .select({ id: battleHistory.id })
      .from(battleHistory)
      .where(and(eq(battleHistory.playerId, playerId), inArray(battleHistory.result, ['win', 'caught'])))
      .limit(atMost);
    return rows.length;
  },

  /** How often these two fought each other since `since` (the player's own rows), counted up to `atMost`. */
  async foughtSince(tx: Tx, playerId: string, opponentId: string, since: Date, atMost: number): Promise<number> {
    const rows = await tx
      .select({ id: battleHistory.id })
      .from(battleHistory)
      .where(and(eq(battleHistory.playerId, playerId), gte(battleHistory.happenedAt, since), eq(battleHistory.opponent, opponentId)))
      .limit(atMost);
    return rows.length;
  },

  /**
   * Rematches that learn (server game/rematch.ts): the player's last won battle against a league trainer, whole (its replay is read), and
   * how many of their wins were rematches (their start says so).
   */
  async leagueWins(tx: Tx, playerId: string, leagueId: string): Promise<{ last: BattleHistoryRow | null; rematches: number }> {
    const won = and(eq(battleHistory.playerId, playerId), eq(battleHistory.format, 'league'), eq(battleHistory.opponent, leagueId), eq(battleHistory.result, 'win'));
    const [last] = await tx.select().from(battleHistory).where(won).orderBy(desc(battleHistory.happenedAt), desc(battleHistory.id)).limit(1);
    if (last === undefined) return { last: null, rematches: 0 };
    const again = await tx.select({ id: battleHistory.id }).from(battleHistory).where(and(won, sql`${battleHistory.start} -> 'rematch' is not null`));
    return { last, rematches: again.length };
  },

  async battleById(tx: Tx, playerId: string, battleId: string): Promise<BattleHistoryRow | null> {
    const [row] = await tx
      .select()
      .from(battleHistory)
      .where(and(eq(battleHistory.playerId, playerId), eq(battleHistory.battleId, battleId)))
      .limit(1);
    return row ?? null;
  },

  /** Battle replays (migration 0006): the player's existing share of a battle, or null. */
  async shareOf(tx: Tx, playerId: string, battleId: string): Promise<BattleShareRow | null> {
    const [row] = await tx
      .select()
      .from(battleShares)
      .where(and(eq(battleShares.playerId, playerId), eq(battleShares.battleId, battleId)))
      .limit(1);
    return row ?? null;
  },

  /**
   * Stores a share and returns the player's share of that battle: a concurrent share of the same battle wins and is
   * returned instead. Null only when `token` already belongs to another share (retry with a fresh token).
   */
  async createShare(tx: Tx, row: { readonly token: string; readonly playerId: string; readonly battleId: string; readonly replay: SharedReplay }, now: Date): Promise<BattleShareRow | null> {
    await tx
      .insert(battleShares)
      .values({ token: row.token, playerId: row.playerId, battleId: row.battleId, replay: row.replay, createdAt: now })
      .onConflictDoNothing();
    return historyRepo.shareOf(tx, row.playerId, row.battleId);
  },

  async shareByToken(tx: Tx, token: string): Promise<BattleShareRow | null> {
    const [row] = await tx.select().from(battleShares).where(eq(battleShares.token, token)).limit(1);
    return row ?? null;
  },

  async trades(tx: Tx, playerId: string, page: number, pageSize: number): Promise<TradeHistoryRow[]> {
    const size = clampInt(pageSize, 1, 50);
    return tx
      .select()
      .from(tradeHistory)
      .where(eq(tradeHistory.playerId, playerId))
      .orderBy(desc(tradeHistory.completedAt), desc(tradeHistory.id))
      .limit(size)
      .offset(Math.max(0, page - 1) * size);
  },

  /**
   * Trade completion — one transaction: lock both players (ascending uuid), lock every offered
   * creature, assert each sits in its owner's 'trade_escrow', transferCreature each way ('trade'),
   * addMoney both ways, recordTrade twice, audit. Any failure rolls back everything.
   * Throws NotInEscrow | NotOwner | Locked | InsufficientFunds | InvalidArgument.
   */
  async completeTrade(tx: Tx, tradeId: string, a: TradeSide, b: TradeSide, now: Date): Promise<void> {
    if (a.playerId === b.playerId) fail('InvalidArgument', 'trade with self');
    if (!Number.isInteger(a.money) || !Number.isInteger(b.money) || a.money < 0 || b.money < 0) fail('InvalidArgument', 'money must be a non-negative integer');
    if (a.creatureIds.length === 0 && b.creatureIds.length === 0 && a.money === 0 && b.money === 0) fail('InvalidArgument', 'empty trade');
    await playerRepo.lockMany(tx, [a.playerId, b.playerId]);
    const allIds = [...a.creatureIds, ...b.creatureIds];
    if (new Set(allIds).size !== allIds.length) fail('InvalidArgument', 'duplicate creature in trade');
    // Both players are locked; creatures follow, in ascending uuid order like every other multi-row lock.
    const rows = allIds.length
      ? await tx
          .select()
          .from(creatureInstances)
          .where(inArray(creatureInstances.id, allIds))
          .orderBy(asc(creatureInstances.id))
          .for('update')
      : [];
    const byId = new Map(rows.map((r) => [r.id, r]));
    const summarise = (side: TradeSide): TradedCreatureSummary[] =>
      side.creatureIds.map((id) => {
        const r = byId.get(id);
        if (!r) fail('NotFound', `creature ${id}`);
        if (r.ownerId !== side.playerId) fail('NotOwner', `creature ${id}`);
        if (r.slotKind !== 'trade_escrow') fail('NotInEscrow', `creature ${id}`);
        return { id: r.id, speciesId: r.speciesId, level: r.level };
      });
    const aSent = summarise(a);
    const bSent = summarise(b);
    // money first so an InsufficientFunds surfaces before any creature moves (the tx would roll back either way)
    if (a.money > 0) await playerRepo.addMoney(tx, a.playerId, -a.money);
    if (b.money > 0) await playerRepo.addMoney(tx, b.playerId, -b.money);
    if (a.money > 0) await playerRepo.addMoney(tx, b.playerId, a.money);
    if (b.money > 0) await playerRepo.addMoney(tx, a.playerId, b.money);
    for (const id of a.creatureIds) await creatureRepo.transferCreature(tx, id, a.playerId, b.playerId, 'trade', now);
    for (const id of b.creatureIds) await creatureRepo.transferCreature(tx, id, b.playerId, a.playerId, 'trade', now);
    await historyRepo.recordTrade(tx, { tradeId, playerId: a.playerId, partnerId: b.playerId, sent: aSent, received: bSent, moneySent: a.money, moneyReceived: b.money, completedAt: now });
    await historyRepo.recordTrade(tx, { tradeId, playerId: b.playerId, partnerId: a.playerId, sent: bSent, received: aSent, moneySent: b.money, moneyReceived: a.money, completedAt: now });
    await auditRepo.write(tx, { actorId: null, action: 'trade.complete', subject: tradeId, detail: { a: a.playerId, b: b.playerId, aSent: aSent.map((c) => c.id), bSent: bSent.map((c) => c.id), aMoney: a.money, bMoney: b.money } }, now);
  },
};

export type HistoryRepo = typeof historyRepo;
