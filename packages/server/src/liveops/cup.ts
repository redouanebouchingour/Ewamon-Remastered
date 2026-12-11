/**
 * Weekly Cup milestones (HANDOFF item 7, the legacy liveOps.js cup milestones): every cup win counts toward this cup
 * week's `CUP_MILESTONES`; the win that reaches one grants its items in the battle's end transaction, once per week.
 *
 * Stored as synthetic quest rows `cup:<weekKey>` / `<milestone id>` (count = wins so far, capped at the milestone;
 * claimed when granted), pruned with the daily and weekly rows by the live-ops rollover.
 */
import type { Repos, Tx } from '@ewa/persist';
import { CUP_MILESTONES, cupQuestId } from './missions';
import type { CupMilestone } from './missions';
import { weekKey } from './schedule';

export interface CupWin {
  /** cup wins this week, this one included (counting stops at the last milestone) */
  readonly wins: number;
  /** the milestones this win reached (granted now) */
  readonly reached: readonly CupMilestone[];
  /** the new totals of every item granted */
  readonly items: Readonly<Record<string, number>>;
}

/** Counts one cup win for `playerId` and grants any milestone it reaches. Runs inside the battle's end transaction. */
export async function recordCupWin(tx: Tx, repos: Pick<Repos, 'progress' | 'inventory' | 'audit'>, playerId: string, nowMs: number, battleId: string): Promise<CupWin> {
  const questId = cupQuestId(weekKey(nowMs));
  const rows = await repos.progress.quest(tx, playerId, questId);
  const before = rows.reduce((n, r) => Math.max(n, r.count), 0);
  const last = CUP_MILESTONES[CUP_MILESTONES.length - 1]!;
  if (before >= last.wins) return { wins: before, reached: [], items: {} };
  const wins = before + 1;
  const now = new Date(nowMs);
  const reached: CupMilestone[] = [];
  const items: Record<string, number> = {};
  for (const m of CUP_MILESTONES) {
    const row = rows.find((r) => r.objectiveId === m.id);
    if (row?.claimedAt != null) continue;
    await repos.progress.advance(tx, playerId, questId, m.id, Math.min(wins, m.wins), wins >= m.wins);
    if (wins < m.wins || !(await repos.progress.claimObjective(tx, playerId, questId, m.id, now))) continue;
    for (const [item, qty] of Object.entries(m.items)) items[item] = await repos.inventory.add(tx, playerId, item, qty);
    reached.push(m);
    await repos.audit.write(tx, { actorId: playerId, action: 'cup.milestone', subject: battleId, detail: { week: questId, milestone: m.id, items: m.items } }, now);
  }
  return { wins, reached, items };
}
