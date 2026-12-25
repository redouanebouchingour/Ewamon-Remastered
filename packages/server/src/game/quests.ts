/**
 * Quest objective advancement (§3.4, §30.4.3 step 3g, §30.4.8 step 4) — one code path for every trigger.
 * Runs inside the caller's transaction; returns the touched entries for `progressionDelta.questProgress`.
 *
 * Active quests: every `QUESTS` row whose `requires` are all claimed and which is not claimed itself.
 * Count objectives (`catchSpecies`, `winBattles`) accumulate; every other kind is done on its first match.
 * Phase B2: `restoreZone` advances on the `restoreZone` event `completeBeatInTx` emits for a beat whose
 * `harvest.to === 'intact'`; `deliverItem` advances on the `deliver` event ZoneRoom emits only after it has
 * consumed the items in the same transaction (see `deliveryFor`).
 *
 * Phase D5 (achievements): `catchTier` counts catches of an alpha / shiny, `completeTrades` the `trade` event,
 * `clearRaids` the `raidClear` event; `dexCaught` and `loginStreak` are ABSOLUTE — the objective's count becomes
 * the value the `dex` / `streak` event reports (max-merged, never lowered), so progress made before an achievement
 * existed is picked up by the next event.
 *
 * §30.9.1 (part 2): the same call also advances today's daily missions (`daily:<dayKey>`) and this week's goals
 * (`weekly:<weekKey>`) — synthetic quest ids whose objective ids are mission ids — "one code path".
 *
 * The first hour (.design/first-hour.md): `evolve` counts evolutions, `partySize` is absolute (the party after a catch or
 * a gift). `catchUpQuests` reads what the save already proves, so a quest that opens late is never a dead end.
 *
 * NPC side quests (2026-10-24, game/npcQuests.ts): the same events advance the player's accepted favours (a catch, a
 * wild win in a zone, a crossing into a zone); their entries ride along as `npc:<id>` / `main`.
 */
import { QUESTS, badgeFlag, visitedFlag } from '@ewa/content';
import type { BadgeId, QuestDef, QuestObjective, ZoneId } from '@ewa/content';
import type { BattleFormat } from '@ewa/core';
import type { QuestProgressEntry } from '@ewa/protocol';
import type { Repos, Tx } from '@ewa/persist';
import { addGuildDeeds } from './guildWork';
import { advanceNpcQuests } from './npcQuests';
import { WEEKLY_GOALS, dailyMissionsFor, dailyQuestId, weeklyQuestId } from '../liveops/missions';
import type { DailyMetric, DailyMission } from '../liveops/missions';
import { dayKey, weekKey } from '../liveops/schedule';

export type QuestEvent =
  /** isAlpha / isShiny: Phase D5 `catchTier` */
  | { readonly kind: 'catch'; readonly species: string; readonly isAlpha?: boolean; readonly isShiny?: boolean }
  /** zoneId: where it was fought (NPC side quests count wild wins per zone) */
  | { readonly kind: 'win'; readonly format: BattleFormat; readonly zoneId?: ZoneId }
  | { readonly kind: 'defeatTrainer'; readonly trainerId: string }
  | { readonly kind: 'flags'; readonly flags: readonly string[] }
  | { readonly kind: 'badge'; readonly badge: BadgeId }
  | { readonly kind: 'reachZone'; readonly zoneId: ZoneId }
  | { readonly kind: 'talkTo'; readonly npcId: string }
  /** a story beat returned a zone to `intact` (Phase B2) */
  | { readonly kind: 'restoreZone'; readonly zoneId: ZoneId }
  /** the caller already consumed `qty` × `item` for this npc in the same transaction (Phase B2) */
  | { readonly kind: 'deliver'; readonly npcId: string; readonly item: string; readonly qty: number }
  /** an ended battle the player fought, any result (live-ops `pvpBattles`) */
  | { readonly kind: 'battle'; readonly format: BattleFormat }
  /** a species NEW to the player's dex (live-ops `newSpeciesSeen`) */
  | { readonly kind: 'seen'; readonly species: string }
  /** a completed trade (live-ops `tradesCompleted`) */
  | { readonly kind: 'trade' }
  /** Phase D5: the player's distinct caught-species count after a catch (absolute, `dexCaught`) */
  | { readonly kind: 'dex'; readonly caught: number }
  /** Phase D5: a raid cleared with rewards (`clearRaids`) */
  | { readonly kind: 'raidClear' }
  /** bought at the market's own stall: the day's trade job counts it, no achievement does */
  | { readonly kind: 'stall' }
  /** Phase D5: the login streak after today's grant (absolute, `loginStreak`) */
  | { readonly kind: 'streak'; readonly days: number }
  /** the first hour: a creature evolved, by any way */
  | { readonly kind: 'evolve' }
  /** a guild's week only: something dug up, dived for or found in brambles; a floor of the Dreamrift or the Den that paid; a round of the bells */
  | { readonly kind: 'find' }
  | { readonly kind: 'dream' }
  | { readonly kind: 'bells' }
  /** a guild's week only: the first time that day at one fire with another trainer */
  | { readonly kind: 'fire' }
  /** the first hour: how many walk with the player now (absolute, `partySize`) */
  | { readonly kind: 'party'; readonly size: number };

/** The live-ops metric an event counts toward (§30.9.1 DailyMetric), or null. */
export function metricOf(e: QuestEvent): DailyMetric | null {
  switch (e.kind) {
    case 'catch':
      return 'catches';
    case 'win':
      return e.format === 'wild' ? 'wildWins' : e.format === 'trainer' || e.format === 'league' ? 'trainerWins' : null;
    case 'battle':
      return e.format === 'pvp' ? 'pvpBattles' : null;
    case 'seen':
      return 'newSpeciesSeen';
    case 'reachZone':
      return 'zonesVisited';
    // a day's job never waits for somebody else to be online: a raid giant counts where another trainer does, the market's stall where a trade does
    case 'raidClear':
      return 'pvpBattles';
    case 'trade':
    case 'stall':
      return 'tradesCompleted';
    default:
      return null;
  }
}

export function target(o: QuestObjective): number {
  switch (o.kind) {
    case 'catchSpecies':
    case 'winBattles':
    case 'dexCaught':
    case 'catchTier':
    case 'completeTrades':
    case 'clearRaids':
    case 'evolve':
    case 'partySize':
      return o.count;
    case 'loginStreak':
      return o.days;
    default:
      return 1;
  }
}

/** Phase D5: the absolute value an event reports for an absolute objective, else null. */
export function absoluteValue(o: QuestObjective, e: QuestEvent): number | null {
  if (o.kind === 'dexCaught' && e.kind === 'dex') return e.caught;
  if (o.kind === 'loginStreak' && e.kind === 'streak') return e.days;
  if (o.kind === 'partySize' && e.kind === 'party') return e.size;
  return null;
}

function matches(o: QuestObjective, e: QuestEvent): boolean {
  switch (o.kind) {
    case 'catchSpecies':
      return e.kind === 'catch';
    case 'catchSpecific':
      return e.kind === 'catch' && e.species === o.species;
    case 'winBattles':
      return e.kind === 'win' && (o.format === 'any' || o.format === e.format);
    case 'defeatTrainer':
      return e.kind === 'defeatTrainer' && e.trainerId === o.trainerId;
    case 'flag':
      return e.kind === 'flags' && e.flags.includes(o.flag);
    case 'earnBadge':
      return e.kind === 'badge' && e.badge === o.badge;
    case 'reachZone':
      return e.kind === 'reachZone' && e.zoneId === o.zoneId;
    case 'talkTo':
      return e.kind === 'talkTo' && e.npcId === o.npcId;
    case 'restoreZone':
      return e.kind === 'restoreZone' && e.zoneId === o.zoneId;
    case 'deliverItem':
      return e.kind === 'deliver' && e.npcId === o.npcId && e.item === o.item && e.qty >= o.qty;
    case 'catchTier':
      return e.kind === 'catch' && (o.tier === 'alpha' ? e.isAlpha === true : e.isShiny === true);
    case 'completeTrades':
      return e.kind === 'trade';
    case 'clearRaids':
      return e.kind === 'raidClear';
    case 'evolve':
      return e.kind === 'evolve';
    default:
      return false;
  }
}

/** Quest ids whose every objective is claimed. */
function claimedSet(all: Record<string, { claimedAt: Date | null }[]>): Set<string> {
  const out = new Set<string>();
  for (const [qid, rows] of Object.entries(all)) {
    if (rows.length > 0 && rows.every((r) => r.claimedAt !== null)) out.add(qid);
  }
  return out;
}

export function activeQuests(claimed: ReadonlySet<string>): readonly QuestDef[] {
  return QUESTS.filter((q) => !claimed.has(q.id) && q.requires.every((r) => claimed.has(r)));
}

export interface Delivery {
  readonly questId: string;
  readonly objectiveId: string;
  readonly item: string;
  readonly qty: number;
}

/**
 * Phase B2: the open `deliverItem` objectives of the player's active quests that name `npcId` (not done, not
 * claimed). The caller checks `inventory[item] >= qty`, spends the items and calls `advanceQuests` with a
 * `deliver` event — all inside one transaction.
 */
export async function deliveriesFor(tx: Tx, repos: Pick<Repos, 'progress'>, playerId: string, npcId: string): Promise<Delivery[]> {
  const all = await repos.progress.allQuests(tx, playerId);
  const out: Delivery[] = [];
  for (const q of activeQuests(claimedSet(all))) {
    for (const obj of q.objectives) {
      const o = obj.objective;
      if (o.kind !== 'deliverItem' || o.npcId !== npcId) continue;
      const row = (all[q.id] ?? []).find((r) => r.objectiveId === obj.id);
      if (row?.done === true || row?.claimedAt != null) continue;
      out.push({ questId: q.id, objectiveId: obj.id, item: o.item, qty: o.qty });
    }
  }
  return out;
}

/** What a save proves on its own: enough to tick an objective whose moment has passed. */
interface Held {
  readonly flags: ReadonlySet<string>;
  readonly badges: ReadonlySet<string>;
  readonly caught: ReadonlySet<string>;
  readonly party: number;
  /** catches of the whole journey, see `witnessed` */
  readonly witnessed: number;
}

/**
 * Every catch of the journey, as far as the save remembers: the highest count any "witness N" has reached (`ach_catch_200` has counted since the
 * first day), or the species in the dex. A quest that opens late starts from there: the people who ask say "bring your count to twenty".
 */
export function witnessed(all: Readonly<Record<string, readonly { readonly objectiveId: string; readonly count: number }[]>>, species: number): number {
  let n = Math.max(0, species - 1); // the partner was given, not witnessed
  for (const q of QUESTS) {
    for (const o of q.objectives) {
      if (o.objective.kind === 'catchSpecies') n = Math.max(n, all[q.id]?.find((r) => r.objectiveId === o.id)?.count ?? 0);
    }
  }
  return n;
}

/** The count the save already proves for an objective, or 0 when only a new event can move it. */
export function provenCount(o: QuestObjective, h: Held): number {
  switch (o.kind) {
    case 'earnBadge':
      return h.badges.has(o.badge) ? 1 : 0;
    case 'flag':
      return h.flags.has(o.flag) || [...h.badges].some((b) => badgeFlag(b as BadgeId) === o.flag) ? 1 : 0;
    case 'defeatTrainer':
      return h.flags.has(`trainer:${o.trainerId}:beaten`) ? 1 : 0;
    case 'reachZone':
      return h.flags.has(visitedFlag(o.zoneId)) ? 1 : 0;
    case 'catchSpecific':
      return h.caught.has(o.species) ? 1 : 0;
    case 'partySize':
      return h.party;
    case 'catchSpecies':
      return Math.min(o.count, h.witnessed);
    default:
      return 0;
  }
}

/**
 * Ticks the open objectives the save already proves. A quest opens when the one before it is claimed, and a badge is
 * earned once: a player who beat the Blaze Gym before the quest that asks for it was open could never finish the chain.
 * Runs after a claim (which opens quests) and with the daily login (which mends the saves that were stuck).
 */
export async function catchUpQuests(tx: Tx, repos: Pick<Repos, 'progress' | 'creatures'>, playerId: string): Promise<QuestProgressEntry[]> {
  const all = await repos.progress.allQuests(tx, playerId);
  const open = activeQuests(claimedSet(all));
  const caught = new Set((await repos.progress.dex(tx, playerId)).caught);
  const held: Held = {
    flags: new Set(await repos.progress.flags(tx, playerId)),
    badges: new Set(await repos.progress.badges(tx, playerId)),
    caught,
    party: (await repos.creatures.party(tx, playerId)).length,
    witnessed: witnessed(all, caught.size),
  };
  const touched: QuestProgressEntry[] = [];
  for (const q of open) {
    for (const obj of q.objectives) {
      const row = (all[q.id] ?? []).find((r) => r.objectiveId === obj.id);
      if (row?.done === true || row?.claimedAt != null) continue;
      const need = target(obj.objective);
      // the first hour's own counts (three catches, then five) start when they are asked; from the second act on they are the journey's
      const counted = obj.objective.kind === 'catchSpecies';
      if (counted && q.act === 1) continue;
      const have = provenCount(obj.objective, held);
      // only what is finished: half a team is not news. A count of catches is taken over as it stands
      if (have < need && (!counted || have <= (row?.count ?? 0))) continue;
      await repos.progress.advance(tx, playerId, q.id, obj.id, have, have >= need);
      touched.push({ questId: q.id, objectiveId: obj.id, count: have, done: have >= need });
    }
  }
  return touched;
}

export async function advanceQuests(tx: Tx, repos: Pick<Repos, 'progress'> & Partial<Pick<Repos, 'npcQuests' | 'guildWork'>>, playerId: string, events: readonly QuestEvent[], nowMs: number = Date.now()): Promise<QuestProgressEntry[]> {
  if (events.length === 0) return [];
  const all = await repos.progress.allQuests(tx, playerId);
  const claimed = claimedSet(all);
  const touched: QuestProgressEntry[] = [];
  for (const q of activeQuests(claimed)) {
    const rows = all[q.id] ?? [];
    for (const obj of q.objectives) {
      const row = rows.find((r) => r.objectiveId === obj.id);
      if (row?.done === true || row?.claimedAt != null) continue;
      const before = row?.count ?? 0;
      let count = before;
      let hit = false;
      for (const e of events) {
        const abs = absoluteValue(obj.objective, e);
        if (abs !== null) {
          // Phase D5 absolute objectives: max-merge; an unchanged value writes nothing
          if (abs > count) {
            count = abs;
            hit = true;
          }
          continue;
        }
        if (!matches(obj.objective, e)) continue;
        hit = true;
        count += 1;
      }
      if (!hit || count === before) continue;
      const need = target(obj.objective);
      const done = count >= need;
      const clamped = Math.min(count, need);
      await repos.progress.advance(tx, playerId, q.id, obj.id, clamped, done);
      touched.push({ questId: q.id, objectiveId: obj.id, count: clamped, done });
    }
  }
  // §30.9.1 daily missions + weekly goals
  const synthetic: [string, readonly DailyMission[]][] = [
    [dailyQuestId(dayKey(nowMs)), dailyMissionsFor(dayKey(nowMs))],
    [weeklyQuestId(weekKey(nowMs)), WEEKLY_GOALS],
  ];
  for (const [questId, missions] of synthetic) {
    const rows = all[questId] ?? [];
    for (const m of missions) {
      const row = rows.find((r) => r.objectiveId === m.id);
      if (row?.done === true || row?.claimedAt != null) continue;
      let hits = 0;
      for (const e of events) if (metricOf(e) === m.metric) hits++;
      if (hits === 0) continue;
      const count = Math.min((row?.count ?? 0) + hits, m.target);
      const done = count >= m.target;
      await repos.progress.advance(tx, playerId, questId, m.id, count, done);
      touched.push({ questId, objectiveId: m.id, count, done });
    }
  }
  // NPC side quests: the accepted favours these events advance
  if (repos.npcQuests !== undefined) touched.push(...(await advanceNpcQuests(tx, { npcQuests: repos.npcQuests }, playerId, events)));
  // the guild's week (guildWork.ts): the same deeds build its ground
  if (repos.guildWork !== undefined) touched.push(...(await addGuildDeeds(tx, { guildWork: repos.guildWork }, playerId, events, nowMs)));
  return touched;
}

/** The species this player's open quests still ask for. */
export async function wantedSpecies(tx: Tx, repos: Pick<Repos, 'progress'>, playerId: string): Promise<ReadonlySet<string>> {
  const all = await repos.progress.allQuests(tx, playerId);
  const out = new Set<string>();
  for (const q of activeQuests(claimedSet(all))) {
    for (const o of q.objectives) {
      if (o.objective.kind === 'catchSpecific' && !(all[q.id] ?? []).some((r) => r.objectiveId === o.id && r.done)) out.add(o.objective.species);
    }
  }
  return out;
}
