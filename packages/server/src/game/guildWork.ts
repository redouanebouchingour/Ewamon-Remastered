/**
 * The guild's week on the server (SPEC §3.36; content `guildGround.ts`): deeds become points in the transaction that writes the deed (`advanceQuests`
 * calls `addGuildDeeds`), and the stages are paid when a member asks for it. The client only ever reads.
 */
import {
  GUILD_DAY_CAP, GUILD_KEEP_STAGE, GUILD_SHARE_MIN, GUILD_STAGES, deedPoints, guildDay, guildStage, guildWeek, guildWeekEnds, guildWorkOf, payableStages,
} from '@ewa/content';
import type { GuildDeed, GuildWorkId } from '@ewa/content';
import type { Repos, Tx } from '@ewa/persist';
import type { GuildWeekView, QuestProgressEntry } from '@ewa/protocol';
import type { QuestEvent } from './quests';

/** The deed a quest event is for the guild, or null. Battles against other players are none: two friends could trade wins all evening. */
export function deedOf(e: QuestEvent): GuildDeed | null {
  switch (e.kind) {
    case 'catch':
      return 'catch';
    case 'win':
      return e.format === 'wild' ? 'wildWin' : e.format === 'trainer' || e.format === 'league' ? 'trainerWin' : null;
    case 'raidClear':
      return 'raid';
    case 'trade':
    case 'stall':
      return 'trade';
    case 'evolve':
    case 'find':
    case 'dream':
    case 'bells':
    case 'fire':
      return e.kind;
    default:
      return null;
  }
}

/** The synthetic quest its points travel under to the client: `mine` and `all`. */
export const GUILD_QUEST = 'guild:';

type Work = Pick<Repos, 'guildWork'>;

/** Adds what these events are worth to the guild of the player; [] without a guild, without a deed or past the day's cap. */
export async function addGuildDeeds(tx: Tx, repos: Work, playerId: string, events: readonly QuestEvent[], nowMs: number): Promise<QuestProgressEntry[]> {
  const deeds = events.map(deedOf).filter((d): d is GuildDeed => d !== null);
  if (deeds.length === 0) return [];
  const guildId = await repos.guildWork.guildIdOf(tx, playerId);
  if (guildId === null) return [];
  const week = guildWeek(nowMs);
  const r = await repos.guildWork.add(tx, { guildId, week, day: guildDay(nowMs), playerId, points: deedPoints(deeds, guildWorkOf(guildId, week).double), cap: GUILD_DAY_CAP });
  if (r.added === 0) return [];
  const all = await repos.guildWork.total(tx, guildId, week);
  return [
    { questId: `${GUILD_QUEST}${week}`, objectiveId: 'mine', count: r.mine, done: false },
    { questId: `${GUILD_QUEST}${week}`, objectiveId: 'all', count: all, done: false },
  ];
}

/** What stands on a guild's ground: the works of its good weeks, this week's with them once it is far enough. */
export async function builtBy(tx: Tx, repos: Work, guildId: string): Promise<GuildWorkId[]> {
  const weeks = await repos.guildWork.weeksOver(tx, guildId, GUILD_STAGES[GUILD_KEEP_STAGE - 1]!.at);
  return [...new Set(weeks.map((w) => guildWorkOf(guildId, w).id))];
}

/** The stages this trainer may collect now: this week's and, for who was away on Sunday, last week's. */
async function owed(tx: Tx, repos: Work, guildId: string, playerId: string, nowMs: number): Promise<{ readonly week: number; readonly stages: readonly number[] }[]> {
  const now = guildWeek(nowMs);
  const out: { week: number; stages: readonly number[] }[] = [];
  for (const week of [now - 1, now]) {
    const mine = (await repos.guildWork.hands(tx, guildId, week)).find((h) => h.playerId === playerId)?.points ?? 0;
    if (mine < GUILD_SHARE_MIN) continue;
    const stages = payableStages(await repos.guildWork.total(tx, guildId, week), mine, await repos.guildWork.paid(tx, playerId, week));
    if (stages.length > 0) out.push({ week, stages });
  }
  return out;
}

const sum = (list: readonly { readonly stages: readonly number[] }[]): { money: number; items: Record<string, number> } => {
  const items: Record<string, number> = {};
  let money = 0;
  for (const s of list.flatMap((x) => x.stages)) {
    const pay = GUILD_STAGES[s - 1]!;
    money += pay.money;
    for (const [id, n] of Object.entries(pay.items)) items[id] = (items[id] ?? 0) + n;
  }
  return { money, items };
};

export async function guildWeekView(tx: Tx, repos: Work, guildId: string, playerId: string, nowMs: number): Promise<GuildWeekView> {
  const week = guildWeek(nowMs);
  const hands = await repos.guildWork.hands(tx, guildId, week);
  const points = await repos.guildWork.total(tx, guildId, week);
  return {
    week, endsAt: guildWeekEnds(week), work: guildWorkOf(guildId, week).id, points, stage: guildStage(points),
    built: await builtBy(tx, repos, guildId),
    hands: hands.map((h) => ({ playerId: h.playerId, points: h.points })),
    owed: sum(await owed(tx, repos, guildId, playerId, nowMs)),
  };
}

/** Pays everything owed, once. Null when there is nothing. */
export async function collectGuildPay(tx: Tx, repos: Work & Pick<Repos, 'players' | 'inventory' | 'audit'>, guildId: string, playerId: string, nowMs: number): Promise<{ readonly money: number; readonly items: Record<string, number>; readonly paid: { money: number; items: Record<string, number> } } | null> {
  await repos.players.lock(tx, playerId);
  const list: { week: number; stages: number[] }[] = [];
  for (const { week, stages } of await owed(tx, repos, guildId, playerId, nowMs)) {
    const now: number[] = [];
    for (const s of stages) if (await repos.guildWork.pay(tx, playerId, week, s)) now.push(s);
    if (now.length > 0) list.push({ week, stages: now });
  }
  if (list.length === 0) return null;
  const paid = sum(list);
  const money = await repos.players.addMoney(tx, playerId, paid.money);
  // a full stack of orbs keeps nobody from the money: what does not fit is left
  const items = await repos.inventory.grantMany(tx, playerId, paid.items);
  await repos.audit.write(tx, { actorId: playerId, action: 'guild.pay', subject: guildId, detail: { weeks: list, money: paid.money } }, new Date(nowMs));
  return { money, items, paid };
}
