/**
 * §4.4 Server → client messages: the `ServerMessage` TS union (the server's contract) plus zod
 * schemas for the client side. The client MUST validate `handover` (its `seat` goes straight into
 * `sdk.consumeSeatReservation`); the rest are provided so `parseServerMessage` can guard the
 * whole union at the socket boundary.
 *
 * `progressionDelta` and `inventoryDelta` are the ONLY messages that change badges, exp, money,
 * items, creatures, dex, rating or flags on the client.
 */
import { z } from 'zod';
import type { BattleEvent, BattleFormat, BattleOutcome, BattleState, CreatureInstance, RngState } from '@ewa/core';
import { GUILD_STAGES, GUILD_WORKS } from '@ewa/content';
import type { GuildWorkId } from '@ewa/content';
import { ZONE_IDS } from '../types';
import type { BadgeId, QuestProgressEntry, ZoneId } from '../types';
import {
  BadgeIdSchema,
  BattleEventSchema,
  BattleFormatSchema,
  BattleOutcomeSchema,
  BattleStateSchema,
  CreatureInstanceSchema,
  Digest,
  ItemCounts,
  RewardsSummarySchema,
  RngStateSchema,
  SeatReservationSchema,
} from './common';
import type { SeatReservation } from './common';
import { ArenaInviteMsg, ArenaInviteResultMsg, ArenaStateMsg, ArenaStatusMsg } from '../arena';
import type { ArenaServerMessage } from '../arena';
import { DreamStateMsg } from '../dreamrift';
import type { DreamServerMessage } from '../dreamrift';
import { DenStateMsg } from '../giantDen';
import type { DenServerMessage } from '../giantDen';
import { RivalMsg } from '../rival';
import { BattleWatchMsg } from '../watch';
import type { BattleWatchServerMessage } from '../watch';
import type { RivalPhase, RivalView } from '../rival';

// ---- companion shapes ------------------------------------------------------------------------------

/** Dex research: a species whose research level went up (progressionDelta `research`). */
export interface ResearchLevelUp {
  readonly speciesId: string;
  /** the new research level, 1..5 */
  readonly level: number;
}

/**
 * Giant raids: one fighter's turn of a resolved round, as every participant sees it (`raidFeed`): the move its battler
 * used (null: a switch or an item), what it took off the boss, whether its battler grew giant this turn / is giant now.
 */
export interface RaidFeedHit {
  readonly playerId: string;
  readonly move: string | null;
  readonly damage: number;
  readonly crit: boolean;
  readonly effectiveness: number;
  readonly grew: boolean;
  readonly giant: boolean;
}

export interface TradeOffer {
  readonly playerId: string;
  readonly creatureIds: readonly string[];
  readonly money: number;
  readonly confirmed: boolean;
}

export interface RewardsSummary {
  readonly money: number;
  readonly items: Readonly<Record<string, number>>;
  readonly trainerExp: number;
  readonly ratingDelta: number | null;
  readonly badge: BadgeId | null;
}


export const SERVER_ERROR_CODES = ['rateLimited', 'invalidPayload', 'notAllowed', 'notFound', 'busy', 'internal'] as const;
export type ServerErrorCode = (typeof SERVER_ERROR_CODES)[number];

export type TradePhase = 'requested' | 'open' | 'confirming' | 'complete' | 'cancelled';
export type ChallengeResultKind = 'declined' | 'expired' | 'unavailable';
/**
 * Why an accepted challenge could not become a battle (additive, optional — older servers omit it): `code` names
 * the problem and `playerId` the side it belongs to, so each recipient can tell "your party" from "theirs".
 */
export const CHALLENGE_FAIL_CODES = ['noUsableParty', 'inBattle', 'trading', 'tooFar', 'left', 'expired', 'inScene'] as const;
export type ChallengeFailCode = (typeof CHALLENGE_FAIL_CODES)[number];
export interface ChallengeFailReason {
  readonly code: ChallengeFailCode;
  readonly playerId: string;
}
/** Where each of an `inventoryDelta`'s `creaturesAdded` was placed, by creature id (additive, optional). */
export type CreaturePlacement = 'party' | 'box';
export type ToastLevel = 'info' | 'success' | 'warn';
/**
 * Phase D13 ranked queue. `idle` reasons: `left` (the player left the queue), `busy` (in a battle, trade, raid or
 * crossing), `party` (no creature able to battle), `cancelled` (the match fell through: the opponent left, got busy or
 * did not reach the arena in time), `started` (the ranked battle began).
 */
export const RANKED_STATES = ['idle', 'queued', 'matched'] as const;
export type RankedState = (typeof RANKED_STATES)[number];
export const RANKED_IDLE_REASONS = ['left', 'busy', 'party', 'cancelled', 'started'] as const;
export type RankedIdleReason = (typeof RANKED_IDLE_REASONS)[number];
export type StoryBeatPhase = 'start' | 'complete';
/**
 * Phase D14 battle tower: `fighting` (a fight just started), `won` (awaiting `tower next` / `quit`), `lost` (the run is
 * over), `ended` (retired, or a pick left the party).
 */
export const TOWER_PHASES = ['fighting', 'won', 'lost', 'ended'] as const;
export type TowerPhase = (typeof TOWER_PHASES)[number];

/**
 * A league rematch (content `LEAGUE_REMATCH`) says that it is one: `wins` = how often this player had beaten the trainer again before it,
 * `studied` = the party slots of the trainer's side that are new since the last time (server game/rematch.ts). On `battleStart` and
 * `battleResync`; absent in every other battle, a first league fight included.
 */
export interface RematchMark {
  readonly wins: number;
  readonly studied: readonly number[];
}

// ---- the union -----------------------------------------------------------------------------------------

export type ServerMessage =
  | {
      readonly type: 'battleStart';
      readonly battleId: string;
      readonly format: BattleFormat;
      readonly seat: 0 | 1;
      readonly state: BattleState;
      readonly events: readonly BattleEvent[];
      readonly stateDigest: string;
      /** where the arena forms (a hall's authored arena point inside an interior, else the player's position) */
      readonly x?: number;
      readonly z?: number;
      /** the battle axis yaw inside a hall (the pocket's yaw), null/absent in the open world */
      readonly yaw?: number | null;
      /** ms left, as sent, before the server auto-acts for a seat that has not chosen (the turn timer); absent in raids */
      readonly deadlineMs?: number;
      /** a league rematch only */
      readonly rematch?: RematchMark;
    }
  | {
      readonly type: 'battleEvents';
      readonly battleId: string;
      readonly turn: number;
      readonly events: readonly BattleEvent[];
      readonly stateDigest: string;
      readonly rng: RngState;
      /** ms left, as sent, before the server auto-acts for a seat that has not chosen (the turn timer); absent in raids */
      readonly deadlineMs?: number;
    }
  | { readonly type: 'battleResync'; readonly battleId: string; readonly state: BattleState; readonly stateDigest: string; readonly deadlineMs?: number; readonly rematch?: RematchMark }
  | { readonly type: 'battleEnd'; readonly battleId: string; readonly outcome: BattleOutcome; readonly rewards: RewardsSummary }
  | {
      readonly type: 'inventoryDelta';
      /** absolute counts */
      readonly items: Readonly<Record<string, number>>;
      readonly money: number | null;
      readonly creaturesAdded: readonly CreatureInstance[];
      readonly creaturesRemoved: readonly string[];
      readonly creaturesUpdated: readonly CreatureInstance[];
      /**
       * Where each `creaturesAdded` entry landed (a catch joins the party while it has room, a trade always goes to the
       * box). Optional and additive: a delta without it is placed by the client's catch rule.
       */
      readonly placement?: Readonly<Record<string, CreaturePlacement>>;
    }
  | {
      readonly type: 'progressionDelta';
      readonly badges: readonly BadgeId[] | null;
      readonly trainerExp: number | null;
      readonly trainerLevel: number | null;
      readonly rating: number | null;
      readonly dexSeen: readonly string[] | null;
      readonly dexCaught: readonly string[] | null;
      readonly flags: readonly string[] | null;
      readonly questProgress: readonly QuestProgressEntry[] | null;
      /** Dex research: the species whose research level went up, with the new level (absent: none) */
      readonly research?: readonly ResearchLevelUp[];
    }
  | {
      readonly type: 'handover';
      readonly roomId: string;
      readonly seat: SeatReservation;
      readonly zoneId: ZoneId;
      readonly x: number;
      readonly z: number;
    }
  | { readonly type: 'challengeReceived'; readonly fromId: string; readonly fromName: string; readonly expiresInMs: number }
  | { readonly type: 'challengeResult'; readonly targetId: string; readonly result: ChallengeResultKind; readonly reason?: ChallengeFailReason }
  | {
      readonly type: 'tradeUpdate';
      readonly tradeId: string;
      readonly phase: TradePhase;
      readonly offers: readonly [TradeOffer, TradeOffer];
      readonly offerHash: string;
      /** every offered creature of both sides, as the server read it: what a trainer agrees to is what they see here */
      readonly creatures?: readonly CreatureInstance[];
      /** one of the two wears no badge yet (content purse.ts): a swap, no money and nothing held; absent = everything goes */
      readonly barter?: true;
    }
  | { readonly type: 'raidEvents'; readonly raidId: string; readonly round: number; readonly events: readonly BattleEvent[]; readonly stateDigest: string }
  /** giant raids: every fighter's turn of the round just resolved, to every participant (the shared arena plays the others) */
  | { readonly type: 'raidFeed'; readonly raidId: string; readonly round: number; readonly hits: readonly RaidFeedHit[] }
  /** overworld chat, AOI-scoped, censored, never persisted (30-server-netcode.md §30.6.5) */
  | { readonly type: 'chat'; readonly id: string; readonly name: string; readonly text: string }
  /** a persisted DM pushed live (30-server-netcode.md §30.7.2) */
  | { readonly type: 'dm'; readonly id: number; readonly fromId: string; readonly fromName: string; readonly text: string; readonly sentAt: number }
  /** §3.5 runtime: the client renders the beat's `lines` on 'start' and `after` on 'complete' */
  | { readonly type: 'storyBeat'; readonly beatId: string; readonly phase: StoryBeatPhase }
  | { readonly type: 'toast'; readonly level: ToastLevel; readonly text: string }
  /**
   * A trainer saw the player (line of sight, like the old games): the server holds the player's movement until the
   * fight starts. The client plays the "!" over the trainer, walks it up and opens its lines; paging past them sends
   * `interact` for the trainer (the server starts it alone after a timeout).
   */
  | { readonly type: 'trainerSpotted'; readonly trainerId: string }
  /** watching battles (watch.ts): a turn of a battle near the player, never one of their own */
  | BattleWatchServerMessage
  /**
   * A recurring rival (content rival.ts): `near` the rival is on this route (the client may pre-write its taunt; nothing
   * shows yet); `approach` it stepped out at (x, z) and the server holds the player like a trainer who saw them: the
   * client walks it up, says its taunt and sends `interact` for `rivalTrainerId(name)` (the server starts the fight
   * alone after the sight timeout).
   */
  | { readonly type: 'rival'; readonly phase: RivalPhase; readonly x: number; readonly z: number; readonly rival: RivalView }
  /**
   * Weather from real life: the weather of the city the player picked (null: none picked, or no answer yet), sent on
   * joining a zone and when it changes. The client shows it instead of the zone's `weather`; the player's battles use it.
   */
  | { readonly type: 'realWeather'; readonly kind: 'none' | 'sun' | 'rain' | 'sand' | 'hail' | null }
  /**
   * Phase D13: the player's ranked-queue state, sent in answer to every `rankedQueue` and on each change (matched,
   * cancelled, started). `waitedMs` / `window` describe the queue at send time (0 when not queued); `opponent` is set
   * while `matched`; `reason` only on `idle`.
   */
  | {
      readonly type: 'rankedStatus';
      readonly state: RankedState;
      readonly rating: number;
      readonly waitedMs: number;
      readonly window: number;
      readonly opponent: { readonly name: string; readonly rating: number } | null;
      readonly reason: RankedIdleReason | null;
    }
  /**
   * Phase D14: the player's battle tower run, on every change. `set` (the floor) / `fight` (1-based, fight 1..4 of the floor) name
   * the fight starting, just won, lost, or next in line (`ended`); `streak` = player_streaks.current after the event (0
   * once the run is over); `runWins` = the run's wins; `best` = the best streak ever; `picks` = the run's three party
   * creature ids; `reward` = the floor's reward this win paid (its keeper, once a week), else null; `week` = content
   * `towerWeek` of the climb's start (its floors, rules and keepers follow from it); `title` = the title this win earned.
   */
  | {
      readonly type: 'towerState';
      readonly phase: TowerPhase;
      readonly streak: number;
      readonly runWins: number;
      readonly best: number;
      readonly set: number;
      readonly fight: number;
      readonly picks: readonly string[];
      readonly reward: { readonly money: number; readonly items: Readonly<Record<string, number>> } | null;
      readonly week?: number;
      readonly title?: string;
    }
  /**
   * Breeding: a carried egg hatched (the server counted the steps). Sent right after the `inventoryDelta` that adds the
   * hatchling; the client plays the hatch reveal. `parents`: the parents' names as they were; `zoneId`: the Daycare's.
   */
  | {
      readonly type: 'eggHatched';
      readonly eggId: string;
      readonly creature: CreatureInstance;
      readonly placement: CreaturePlacement;
      readonly parents: readonly [string, string];
      readonly zoneId: string;
    }
  /**
   * Nemeses (content nemesis.ts): one of the player's nemeses ambushed them. Sent right after the wild `battleStart`
   * it opened (`battleId`); the client shows the taunt as a lower third over the battle.
   */
  | {
      readonly type: 'nemesisAmbush';
      readonly battleId: string;
      readonly nemesisId: string;
      readonly name: string;
      readonly title: string;
      readonly speciesId: string;
      readonly scar: NemesisScar;
      readonly rank: number;
      readonly taunt: string;
    }
  /**
   * Nemeses: what became of one after a battle (sent after its `battleEnd`): `rose` a new one, `rankUp` it beat or
   * escaped the player again, `beaten` knocked out, `caught`, `faded` pushed out by a newer one.
   */
  | {
      readonly type: 'nemesisNews';
      readonly event: NemesisEvent;
      readonly nemesisId: string;
      readonly name: string;
      readonly title: string;
      readonly speciesId: string;
      readonly scar: NemesisScar;
      readonly rank: number;
      readonly level: number;
    }
  /**
   * Followers with field powers (SPEC §3.18): a power the lead used worked. `burn` / `dig` / `dive`: the spot (`spotId`,
   * its x / z) and what it gave (`item` x `qty`, null when nothing); the client plays the flames, the soil or the splash.
   * `sense`: the ghost trainers walking this zone within range (`ghosts`, their haunt loop and where they walk now,
   * `wanted` when the bounty board has a price on them); x / z = where the player stood.
   */
  | {
      readonly type: 'fieldPower';
      readonly power: 'burn' | 'dig' | 'dive' | 'sense';
      readonly spotId: string;
      readonly x: number;
      readonly z: number;
      readonly item: string | null;
      readonly qty: number;
      readonly ghosts: readonly SensedGhost[];
    }
  /**
   * Traces (SPEC §3.24): the fires and flowers other trainers left in this zone, whole, on joining and whenever they change. `rested`: this
   * player already rested at that fire.
   */
  | { readonly type: 'traces'; readonly zoneId: string; readonly fires: readonly TraceFire[]; readonly flowers: readonly TraceFlower[] }
  /** Companions (SPEC §3.27): `by` lays a hand on one of theirs; to the trainers near, never to `by`. Shown, not counted. */
  | { readonly type: 'petted'; readonly by: string; readonly creatureId: string; readonly speciesId: string; readonly stage: number }
  /** The day's egg was found (SPEC §3.25): it hatches from `readyAt` (unix ms) on. */
  | { readonly type: 'nightEgg'; readonly eggId: string; readonly readyAt: number }
  /** The trainer's own trail of the season's roamer (SPEC §3.32), on joining and whenever it changes; no `zoneId` once it is caught. */
  | { readonly type: 'roamerTrail'; readonly season: number; readonly species: string; readonly leg: number; readonly found: number; readonly hpPct: number; readonly caught: boolean; readonly zoneId: ZoneId | null }
  /** On coming back: what happened without the player (their ghost, their fire, their camp, the day's reward), best first. */
  | { readonly type: 'whileAway'; readonly lines: readonly string[] }
  /** playing together (SPEC §3.36): see `GuildWorkMsg`, `WavedMsg`, `GuildCallMsg` */
  | { readonly type: 'guildWork'; readonly week: number; readonly work: GuildWorkId; readonly points: number; readonly stage: number; readonly built: readonly GuildWorkId[]; readonly up: boolean }
  | { readonly type: 'guildLeft' }
  | { readonly type: 'waved'; readonly fromId: string; readonly from: string; readonly back: boolean; readonly gift: string | null }
  | { readonly type: 'guildCall'; readonly fromId: string; readonly from: string; readonly zoneId: ZoneId; readonly raid: string | null; readonly until: number }
  /** arena PvP (../arena.ts): the queue state, a friend's invite, the invite's fate, the arena room's phase */
  | ArenaServerMessage
  /** the Dreamrift (../dreamrift.ts): the run's full snapshot, to every member on every change */
  | DreamServerMessage
  /** the Giant Den (../giantDen.ts): the run's full snapshot, to every member on every change */
  | DenServerMessage
  // Ewa Utopia (SPEC §3.22): an updraft carries the trainer (already at the landing) for `ms`
  | { readonly type: 'updraft'; readonly id: string; readonly ms: number }
  // the bells of Skyrend (SPEC §3.28): a flight's course, as the server sees it
  | WindRoundEvent
  | RingForgeEvent
  | NightLineEvent
  | HomewardEvent
  // Ewa Utopia (SPEC §30.3.10): a thrown orb's outcome
  | {
      readonly type: 'throwResult'; readonly spawnId: string; readonly orb: string; readonly outcome: ThrowOutcome;
      readonly shakes: number; readonly awareness: 'asleep' | 'behind' | 'front' | 'alert'; readonly speciesId: string; readonly level: number; readonly cap: number;
      readonly isShiny?: boolean; readonly isAlpha?: boolean; readonly placement?: 'party' | 'box'; readonly newDex?: boolean; readonly left?: number;
    }
  // Ewa Utopia (SPEC §30.3.10): a trainer's lead struck a roamer and it answered, to everyone near (`LeadStrikeOutcome`)
  | LeadStrikeOutcome
  // Ewa Utopia (SPEC §30.3.10): an orb in the air, to everyone near the thrower (the catch sequence everyone sees)
  | {
      readonly type: 'orbFlight'; readonly by: string; readonly orb: string;
      readonly from: { readonly x: number; readonly y: number; readonly z: number }; readonly yaw: number; readonly pitch: number; readonly t: number;
      readonly to: { readonly x: number; readonly y: number; readonly z: number };
      readonly spawnId: string; readonly outcome: ThrowOutcome; readonly shakes: number; readonly speciesId: string; readonly isShiny: boolean;
    }
  | { readonly type: 'error'; readonly code: ServerErrorCode; readonly detail: string | null };

/** One blow of a lead's strike: the move, the hp it took as a share of the target's max, a crit, the type factor. */
export interface StrikeBlowView { readonly move: string; readonly dealt: number; readonly crit: boolean; readonly effectiveness: number }

/** Ewa Utopia (SPEC §30.3.10): a lead's strike at a roamer and the roamer's answer. */
export interface LeadStrikeOutcome {
  readonly type: 'leadStrike';
  /** the trainer (player uuid) */
  readonly by: string;
  readonly spawnId: string;
  /** the lead's species (far viewers draw its lunge) */
  readonly leadSpecies: string;
  readonly hit: StrikeBlowView | null;
  readonly counter: StrikeBlowView | null;
  /** the roamer's hp after, a share 0..1 */
  readonly roamerHp: number;
  /** the lead's hp after, a share 0..1 (0: it fainted) */
  readonly leadHp: number;
}

/** Ewa Utopia: how a thrown orb ended. */
export type ThrowOutcome = 'caught' | 'brokeFree' | 'tooStrong' | 'missed';

/** Followers: one ghost trainer a Psychic lead senses (`fieldPower` power 'sense'). */
export interface SensedGhost {
  readonly name: string;
  readonly wanted: boolean;
  /** where it walks now */
  readonly x: number;
  readonly z: number;
  /** its haunt: a closed loop through the zone's tall grass */
  readonly path: readonly (readonly [number, number])[];
}

/** Another trainer's fire: who stopped there, when (unix ms), and the team by it (species, three at most). */
export interface TraceFire { readonly name: string; readonly x: number; readonly z: number; readonly at: number; readonly team: readonly string[]; readonly rested: boolean }
/** A flower for a creature that fell in somebody's challenge run. */
export interface TraceFlower { readonly id: number; readonly name: string; readonly x: number; readonly z: number; readonly at: number; readonly speciesId: string; readonly level: number }

export type ServerMessageType = ServerMessage['type'];
export type ServerMessageOf<T extends ServerMessageType> = Extract<ServerMessage, { type: T }>;

export const SERVER_MESSAGE_TYPES = [
  'battleStart',
  'battleEvents',
  'battleResync',
  'battleEnd',
  'inventoryDelta',
  'progressionDelta',
  'handover',
  'challengeReceived',
  'challengeResult',
  'tradeUpdate',
  'raidEvents',
  'raidFeed',
  'chat',
  'dm',
  'storyBeat',
  'toast',
  'trainerSpotted',
  'rival',
  'realWeather',
  'error',
  'rankedStatus',
  'towerState',
  'eggHatched',
  'nemesisAmbush',
  'nemesisNews',
  'fieldPower',
  'traces',
  'roamerTrail',
  'whileAway',
  'nightEgg',
  'arenaStatus',
  'arenaInvite',
  'arenaInviteResult',
  'arenaState',
  'battleWatch',
  'dreamState',
  'denState',
  'throwResult',
  'orbFlight',
  'leadStrike',
  'updraft',
  'windRound',
  'ringForge',
  'nightLine',
  'homeward',
  'petted',
  'guildWork',
  'guildLeft',
  'waved',
  'guildCall',
] as const satisfies readonly ServerMessageType[];

// ---- zod (client-side validation) -------------------------------------------------------------------------

export const TradeOfferSchema = z.object({
  playerId: z.string().min(1),
  creatureIds: z.array(z.string()).max(6),
  money: z.number().int().min(0),
  confirmed: z.boolean(),
});

export const ResearchLevelUpSchema = z.object({ speciesId: z.string().min(1).max(32), level: z.number().int().min(1).max(5) });
export const QuestProgressEntrySchema = z.object({
  questId: z.string().min(1),
  objectiveId: z.string().min(1),
  count: z.number().int().min(0),
  done: z.boolean(),
});

const BattleEvents = z.array(BattleEventSchema);

export const RematchMarkSchema = z.object({ wins: z.number().int().min(0), studied: z.array(z.number().int().min(0).max(5)).max(6) });
export const BattleStartMsg = z.object({
  type: z.literal('battleStart'),
  battleId: z.string().min(1),
  format: BattleFormatSchema,
  seat: z.union([z.literal(0), z.literal(1)]),
  state: BattleStateSchema,
  events: BattleEvents,
  stateDigest: Digest,
  x: z.number().finite().optional(),
  z: z.number().finite().optional(),
  yaw: z.number().finite().nullable().optional(),
  deadlineMs: z.number().int().min(0).optional(),
  rematch: RematchMarkSchema.optional(),
});
export const BattleEventsMsg = z.object({
  type: z.literal('battleEvents'),
  battleId: z.string().min(1),
  turn: z.number().int().min(1),
  events: BattleEvents,
  stateDigest: Digest,
  rng: RngStateSchema,
  deadlineMs: z.number().int().min(0).optional(),
});
export const BattleResyncServerMsg = z.object({
  type: z.literal('battleResync'),
  battleId: z.string().min(1),
  state: BattleStateSchema,
  stateDigest: Digest,
  deadlineMs: z.number().int().min(0).optional(),
  rematch: RematchMarkSchema.optional(),
});
export const BattleEndMsg = z.object({
  type: z.literal('battleEnd'),
  battleId: z.string().min(1),
  outcome: BattleOutcomeSchema,
  rewards: RewardsSummarySchema,
});
export const InventoryDeltaMsg = z.object({
  type: z.literal('inventoryDelta'),
  items: ItemCounts,
  money: z.number().int().min(0).nullable(),
  creaturesAdded: z.array(CreatureInstanceSchema),
  creaturesRemoved: z.array(z.string()),
  creaturesUpdated: z.array(CreatureInstanceSchema),
  placement: z.record(z.string().min(1), z.enum(['party', 'box'])).optional(),
});
export const ProgressionDeltaMsg = z.object({
  type: z.literal('progressionDelta'),
  badges: z.array(BadgeIdSchema).nullable(),
  trainerExp: z.number().int().min(0).nullable(),
  trainerLevel: z.number().int().min(1).max(100).nullable(),
  rating: z.number().int().nullable(),
  dexSeen: z.array(z.string()).nullable(),
  dexCaught: z.array(z.string()).nullable(),
  flags: z.array(z.string()).nullable(),
  questProgress: z.array(QuestProgressEntrySchema).nullable(),
  research: z.array(ResearchLevelUpSchema).optional(),
});
/** §4.6 — the one message the client MUST validate before acting. */
export const HandoverMsg = z.object({
  type: z.literal('handover'),
  roomId: z.string().min(1),
  seat: SeatReservationSchema,
  zoneId: z.enum(ZONE_IDS),
  x: z.number(),
  z: z.number(),
});
export const ChallengeReceivedMsg = z.object({
  type: z.literal('challengeReceived'),
  fromId: z.string().min(1),
  fromName: z.string().min(1).max(20),
  expiresInMs: z.number().int().min(0),
});
export const ChallengeResultMsg = z.object({
  type: z.literal('challengeResult'),
  targetId: z.string().min(1),
  result: z.enum(['declined', 'expired', 'unavailable']),
  reason: z.object({ code: z.enum(CHALLENGE_FAIL_CODES), playerId: z.string().min(1) }).optional(),
});
export const TradeUpdateMsg = z.object({
  type: z.literal('tradeUpdate'),
  tradeId: z.string().min(1),
  phase: z.enum(['requested', 'open', 'confirming', 'complete', 'cancelled']),
  offers: z.tuple([TradeOfferSchema, TradeOfferSchema]),
  offerHash: Digest,
  creatures: z.array(CreatureInstanceSchema).max(12).optional(),
  barter: z.literal(true).optional(),
});
export const RaidEventsMsg = z.object({
  type: z.literal('raidEvents'),
  raidId: z.string().min(1),
  round: z.number().int().min(1),
  events: BattleEvents,
  stateDigest: Digest,
});
export const RaidFeedMsg = z.object({
  type: z.literal('raidFeed'),
  raidId: z.string().min(1),
  round: z.number().int().min(1),
  hits: z.array(z.object({
    playerId: z.string().min(1),
    move: z.string().min(1).max(40).nullable(),
    damage: z.number().int().min(0),
    crit: z.boolean(),
    effectiveness: z.number().min(0).max(4),
    grew: z.boolean(),
    giant: z.boolean(),
  })).max(8),
});
export const ChatServerMsg = z.object({
  type: z.literal('chat'),
  id: z.string().min(1),
  name: z.string().min(1).max(20),
  text: z.string().min(1).max(120),
});
export const DmMsg = z.object({
  type: z.literal('dm'),
  id: z.number().int().min(0),
  fromId: z.string().min(1),
  fromName: z.string().min(1).max(20),
  text: z.string().min(1).max(300),
  sentAt: z.number().int().min(0),
});
export const StoryBeatMsg = z.object({
  type: z.literal('storyBeat'),
  beatId: z.string().min(1).max(64),
  phase: z.enum(['start', 'complete']),
});
export const ToastMsg = z.object({
  type: z.literal('toast'),
  level: z.enum(['info', 'success', 'warn']),
  text: z.string().min(1).max(200),
});
export const TrainerSpottedMsg = z.object({
  type: z.literal('trainerSpotted'),
  trainerId: z.string().min(1).max(64),
});
export const RealWeatherMsg = z.object({
  type: z.literal('realWeather'),
  kind: z.enum(['none', 'sun', 'rain', 'sand', 'hail']).nullable(),
});
export const RankedStatusMsg = z.object({
  type: z.literal('rankedStatus'),
  state: z.enum(RANKED_STATES),
  rating: z.number().int(),
  waitedMs: z.number().int().min(0),
  window: z.number().int().min(0),
  opponent: z.object({ name: z.string().min(1).max(20), rating: z.number().int() }).nullable(),
  reason: z.enum(RANKED_IDLE_REASONS).nullable(),
});
export const TowerStateMsg = z.object({
  type: z.literal('towerState'),
  phase: z.enum(TOWER_PHASES),
  streak: z.number().int().min(0),
  runWins: z.number().int().min(0),
  best: z.number().int().min(0),
  set: z.number().int().min(1),
  fight: z.number().int().min(1),
  picks: z.array(z.string().min(1).max(64)).max(6),
  reward: z.object({ money: z.number().int().min(0), items: ItemCounts }).nullable(),
  week: z.number().int().min(0).optional(),
  title: z.string().min(1).max(40).optional(),
});
export const EggHatchedMsg = z.object({
  type: z.literal('eggHatched'),
  eggId: z.string().min(1),
  creature: CreatureInstanceSchema,
  placement: z.enum(['party', 'box']),
  parents: z.tuple([z.string().min(1).max(40), z.string().min(1).max(40)]),
  zoneId: z.string().min(1).max(32),
});
/** Nemeses: the scars (content `NEMESIS_SCARS`) and what can become of one (`nemesisNews.event`). */
export const NEMESIS_SCAR_IDS = ['burn', 'frost', 'lightning', 'venom', 'cracked_horn', 'brand', 'claw_marks', 'torn_ear'] as const;
export type NemesisScar = (typeof NEMESIS_SCAR_IDS)[number];
export const NEMESIS_EVENTS = ['rose', 'rankUp', 'beaten', 'caught', 'faded'] as const;
export type NemesisEvent = (typeof NEMESIS_EVENTS)[number];
const NemesisFields = {
  nemesisId: z.string().min(1).max(64),
  name: z.string().min(1).max(16),
  title: z.string().min(1).max(32),
  speciesId: z.string().min(1).max(32),
  scar: z.enum(NEMESIS_SCAR_IDS),
  rank: z.number().int().min(1).max(5),
};
export const NemesisAmbushMsg = z.object({
  type: z.literal('nemesisAmbush'),
  battleId: z.string().min(1),
  ...NemesisFields,
  taunt: z.string().min(1).max(200),
});
export const NemesisNewsMsg = z.object({
  type: z.literal('nemesisNews'),
  event: z.enum(NEMESIS_EVENTS),
  ...NemesisFields,
  level: z.number().int().min(1).max(100),
});
export const FieldPowerServerMsg = z.object({
  type: z.literal('fieldPower'),
  power: z.enum(['burn', 'dig', 'dive', 'sense']),
  spotId: z.string().max(64),
  x: z.number(),
  z: z.number(),
  item: z.string().min(1).max(64).nullable(),
  qty: z.number().int().min(0).max(99),
  ghosts: z
    .array(
      z.object({
        name: z.string().min(1).max(32),
        wanted: z.boolean(),
        x: z.number(),
        z: z.number(),
        path: z.array(z.tuple([z.number(), z.number()])).max(8),
      }),
    )
    .max(16),
});
export const TracesMsg = z.object({
  type: z.literal('traces'),
  zoneId: z.string().min(1).max(32),
  fires: z.array(z.object({ name: z.string().min(1).max(20), x: z.number(), z: z.number(), at: z.number(), team: z.array(z.string().min(1).max(32)).max(3), rested: z.boolean() })).max(12),
  flowers: z.array(z.object({ id: z.number().int().min(0), name: z.string().min(1).max(20), x: z.number(), z: z.number(), at: z.number(), speciesId: z.string().min(1).max(32), level: z.number().int().min(1).max(100) })).max(12),
});
export const PettedMsg = z.object({ type: z.literal('petted'), by: z.string().min(1).max(64), creatureId: z.string().min(1).max(36), speciesId: z.string().min(1).max(32), stage: z.number().int().min(0).max(4) });
export const RoamerTrailMsg = z.object({
  type: z.literal('roamerTrail'), season: z.number().int().min(1), species: z.string().min(1).max(32), leg: z.number().int().min(0), found: z.number().int().min(0).max(9),
  hpPct: z.number().int().min(0).max(100), caught: z.boolean(), zoneId: z.enum(ZONE_IDS).nullable(),
});
export const NightEggMsg = z.object({ type: z.literal('nightEgg'), eggId: z.string().min(1), readyAt: z.number() });
/** A guild's week as its members see it in the world (SPEC §3.36): sent on coming in, when a stage is reached (`up`), and on the ground for every change. */
export const GuildWorkMsg = z.object({
  type: z.literal('guildWork'),
  week: z.number().int().min(0),
  work: z.enum(GUILD_WORKS),
  points: z.number().int().min(0),
  stage: z.number().int().min(0).max(GUILD_STAGES.length),
  built: z.array(z.enum(GUILD_WORKS)),
  up: z.boolean(),
});
/** This player is in no guild any more (left, removed, or it is gone): its ground is nobody's. */
export const GuildLeftMsg = z.object({ type: z.literal('guildLeft') });
/** Somebody waved at this player (`back` false: one key answers), or answered them (`back` true: both hear it; `gift`: the first time these two met). */
export const WavedMsg = z.object({ type: z.literal('waved'), fromId: z.string().min(1).max(64), from: z.string().min(1).max(24), back: z.boolean(), gift: z.string().max(32).nullable() });
/** A guild mate calls the guild (`.design/together.md`): where, and what for (null: only the place). Whoever goes uses `fastTravel { beside }`. */
export const GuildCallMsg = z.object({ type: z.literal('guildCall'), fromId: z.string().min(1).max(64), from: z.string().min(1).max(24), zoneId: z.enum(ZONE_IDS), raid: z.string().max(32).nullable(), until: z.number() });
export const WhileAwayMsg = z.object({ type: z.literal('whileAway'), lines: z.array(z.string().min(1).max(240)).min(1).max(8) });
export const ErrorMsg = z.object({
  type: z.literal('error'),
  code: z.enum(SERVER_ERROR_CODES),
  detail: z.string().max(200).nullable(),
});

/**
 * Ewa Utopia (SPEC §30.3.10): how a thrown orb went. `caught` (the creature is in the party or the box: an
 * `inventoryDelta` and a `progressionDelta` follow), `brokeFree` (after `shakes`; the orb is spent and the creature
 * reacts), `tooStrong` (its level for this trainer is over their catch cap: the orb bounces off, nothing spent).
 */
export const ThrowResultMsg = z.object({
  type: z.literal('throwResult'),
  /** the struck roamer ('' when the orb missed) */
  spawnId: z.string().max(64),
  orb: z.string().min(1).max(40),
  outcome: z.enum(['caught', 'brokeFree', 'tooStrong', 'missed']),
  shakes: z.number().int().min(0).max(4),
  /** what the creature knew: the bonus the throw had */
  awareness: z.enum(['asleep', 'behind', 'front', 'alert']),
  /** '' when the orb missed */
  speciesId: z.string(),
  level: z.number().int().min(0).max(100),
  /** the trainer's catch cap (the reason for `tooStrong`) */
  cap: z.number().int().min(1).max(100),
  // the caught card (optional: absent unless caught)
  isShiny: z.boolean().optional(),
  isAlpha: z.boolean().optional(),
  /** where the catch went */
  placement: z.enum(['party', 'box']).optional(),
  /** a species new to the trainer's Dex */
  newDex: z.boolean().optional(),
  /** orbs of this kind left in the bag */
  left: z.number().int().min(0).optional(),
});

/**
 * Ewa Utopia (SPEC §30.3.10): an orb in the air, to everyone near the thrower, so all of them see the same catch. The
 * arc is the shared `orbAt` from `from` along `yaw` / `pitch` for `t` seconds, ending at `to`; then, if it struck
 * `spawnId`, the catch sequence plays (`CATCH_BEATS`, `shakes` wobbles) and the server holds the roamer as long.
 */
export const OrbFlightMsg = z.object({
  type: z.literal('orbFlight'),
  /** the thrower (player uuid) */
  by: z.string().min(1).max(64),
  orb: z.string().min(1).max(40),
  from: z.object({ x: z.number().finite(), y: z.number().finite(), z: z.number().finite() }),
  yaw: z.number().finite(),
  pitch: z.number().finite(),
  /** seconds in the air */
  t: z.number().finite().min(0).max(5),
  to: z.object({ x: z.number().finite(), y: z.number().finite(), z: z.number().finite() }),
  /** the struck roamer ('' = a miss) */
  spawnId: z.string().max(64),
  outcome: z.enum(['caught', 'brokeFree', 'tooStrong', 'missed']),
  shakes: z.number().int().min(0).max(4),
  /** the roamer's species and look, so far viewers can draw the pull-in ('' on a miss) */
  speciesId: z.string().max(40),
  isShiny: z.boolean(),
});

/** Ewa Utopia (SPEC §3.22): the updraft `id` carries the trainer; they stand at its landing, held for `ms`. */
export const UpdraftFlightMsg = z.object({
  type: z.literal('updraft'),
  id: z.string().min(1).max(32),
  ms: z.number().int().min(1).max(60_000),
});

const RoundBoardSchema = z.object({
  rows: z.array(z.object({ name: z.string().max(32), ms: z.number().int().min(1) })).max(20),
  mine: z.object({ ms: z.number().int().min(1), rank: z.number().int().min(1) }).nullable(),
});
/** The names on the board, fastest first, and one's own best with its place. */
export type RoundBoard = z.infer<typeof RoundBoardSchema>;
/**
 * The bells of Skyrend (SPEC §3.28). `ready`: held on the perch for `ms`, then the flight begins (`clock`: against the clock; `species`: who carries
 * them). `bell`: one rang, `rung` so far, `ms` into the flight. `done`: all eight, in `ms` (`best`: their best now, `before`: the best before it,
 * null for the first; both null without a clock). `end`: down, or called back, before the last bell.
 */
export const WindRoundServerMsg = z.discriminatedUnion('event', [
  z.object({ type: z.literal('windRound'), event: z.literal('ready'), ms: z.number().int().min(0).max(60_000), clock: z.boolean(), species: z.string().min(1).max(40) }),
  z.object({ type: z.literal('windRound'), event: z.literal('bell'), id: z.string().min(1).max(24), rung: z.number().int().min(1).max(8), ms: z.number().int().min(0) }),
  z.object({ type: z.literal('windRound'), event: z.literal('done'), clock: z.boolean(), ms: z.number().int().min(0), best: z.number().int().nullable(), before: z.number().int().nullable(), board: RoundBoardSchema.nullable() }),
  z.object({ type: z.literal('windRound'), event: z.literal('end'), why: z.enum(['landed', 'time']) }),
  z.object({ type: z.literal('windRound'), event: z.literal('board'), board: RoundBoardSchema }),
]);
export type WindRoundEvent = z.infer<typeof WindRoundServerMsg>;

const HeatSchema = z.number().int().min(0).max(3);
const RingCodeSchema = z.string().min(1).max(8);
/**
 * The ring anvil of Cinderhold (SPEC §3.31). `work`: how the iron stands after `act` (`marks` per place, null = not struck); `made`: the last blow (`code` content
 * `ringCode`, `par` the fewest breaths for an order); `end`: the iron is off the anvil; `rail`: other trainers' latest rings and one's own; `seen`: what somebody else
 * does there, for whoever stands near.
 */
export const RingForgeServerMsg = z.discriminatedUnion('event', [
  z.object({
    type: z.literal('ringForge'), event: z.literal('work'), act: z.enum(['start', 'breathe', 'water', 'strike']), place: z.number().int().min(0).max(4).nullable(),
    order: z.string().max(16).nullable(), metal: z.string().length(1), heat: HeatSchema, flare: HeatSchema, marks: z.array(HeatSchema.nullable()).length(5),
    breaths: z.number().int().min(0), species: z.string().min(1).max(40),
  }),
  z.object({ type: z.literal('ringForge'), event: z.literal('made'), order: z.string().max(16).nullable(), code: RingCodeSchema, breaths: z.number().int().min(0), par: z.number().int().min(0).nullable(), first: z.boolean() }),
  z.object({ type: z.literal('ringForge'), event: z.literal('end'), why: z.enum(['left', 'time']) }),
  z.object({
    type: z.literal('ringForge'), event: z.literal('rail'),
    rings: z.array(z.object({ name: z.string().max(32), code: RingCodeSchema, species: z.string().max(40), at: z.number().int() })).max(20),
    mine: z.array(z.object({ id: z.string().max(64), code: RingCodeSchema, species: z.string().max(40), worn: z.boolean(), at: z.number().int() })).max(20),
  }),
  z.object({ type: z.literal('ringForge'), event: z.literal('seen'), by: z.string().min(1).max(64), act: z.enum(['start', 'breathe', 'water', 'strike']), heat: HeatSchema, flare: HeatSchema }),
]);
export type RingForgeEvent = z.infer<typeof RingForgeServerMsg>;

const LinePathSchema = z.array(z.string().min(1).max(16)).max(14);
const LineBoardSchema = z.object({
  rows: z.array(z.object({ name: z.string().max(32), dm: z.number().int().min(1) })).max(20),
  mine: z.object({ dm: z.number().int().min(1), rank: z.number().int().min(1), path: LinePathSchema }).nullable(),
});
export type LineBoard = z.infer<typeof LineBoardSchema>;
/**
 * The night line of Stormrook (SPEC §3.33). `line`: the trainer's line as it is now, its metres in tenths, rounded up; `whole`: the fifth lamp is on it (`best` and `before` in tenths too);
 * `end`: the reel is back on the drum; `board`: the shortest lines, and the trainer's own; `seen`: somebody else's line, for everybody in the town (empty: it is gone).
 */
export const NightLineServerMsg = z.discriminatedUnion('event', [
  z.object({ type: z.literal('nightLine'), event: z.literal('line'), path: LinePathSchema, dm: z.number().int().min(0) }),
  z.object({ type: z.literal('nightLine'), event: z.literal('whole'), path: LinePathSchema, dm: z.number().int().min(1), best: z.number().int().min(1), before: z.number().int().min(1).nullable(), board: LineBoardSchema, first: z.boolean() }),
  z.object({ type: z.literal('nightLine'), event: z.literal('end'), why: z.enum(['left', 'time']) }),
  z.object({ type: z.literal('nightLine'), event: z.literal('board'), board: LineBoardSchema }),
  z.object({ type: z.literal('nightLine'), event: z.literal('seen'), by: z.string().min(1).max(64), path: LinePathSchema }),
]);
export type NightLineEvent = z.infer<typeof NightLineServerMsg>;

const HomeIdSchema = z.string().min(1).max(16);
/**
 * The walk home in Vesperveil (SPEC §3.37). `walk`: where the lantern is and whether its candle burns, each time that turns (`why`: it set out, by the clock, somebody's Ewamon made light, or it was the
 * wrong door); `heard`: something in the dark, with everything heard tonight; `home`; `end`: they looked round, it lost them, they said good night, or it took all night; `cord`: the names on
 * a cord; `hook`: whether somebody waits there for this trainer; `seen`: somebody else has one behind them (`off`: not any more).
 */
export const HomewardServerMsg = z.discriminatedUnion('event', [
  z.object({ type: z.literal('homeward'), event: z.literal('walk'), why: z.enum(['start', 'clock', 'light', 'door']), lit: z.boolean(), x: z.number(), z: z.number(), heard: z.array(HomeIdSchema).max(3) }),
  z.object({ type: z.literal('homeward'), event: z.literal('heard'), sign: HomeIdSchema, heard: z.array(HomeIdSchema).max(3) }),
  z.object({ type: z.literal('homeward'), event: z.literal('home'), light: HomeIdSchema, door: HomeIdSchema, front: z.boolean(), first: z.boolean() }),
  z.object({ type: z.literal('homeward'), event: z.literal('end'), why: z.enum(['looked', 'lost', 'left', 'time']) }),
  z.object({ type: z.literal('homeward'), event: z.literal('cord'), door: HomeIdSchema, names: z.array(z.string().max(32)).max(20), walks: z.number().int().min(0) }),
  z.object({ type: z.literal('homeward'), event: z.literal('hook'), waiting: z.boolean() }),
  z.object({ type: z.literal('homeward'), event: z.literal('seen'), by: z.string().min(1).max(64), state: z.enum(['lit', 'dark', 'off']) }),
]);
export type HomewardEvent = z.infer<typeof HomewardServerMsg>;

const StrikeBlowSchema = z.object({ move: z.string().min(1).max(40), dealt: z.number().min(0).max(1), crit: z.boolean(), effectiveness: z.number().min(0).max(4) });
/** Ewa Utopia (SPEC §30.3.10): a lead's strike at a roamer and its answer. */
export const LeadStrikeOutMsg = z.object({
  type: z.literal('leadStrike'),
  by: z.string().min(1).max(64),
  spawnId: z.string().min(1).max(64),
  leadSpecies: z.string().min(1).max(40),
  hit: StrikeBlowSchema.nullable(),
  counter: StrikeBlowSchema.nullable(),
  roamerHp: z.number().min(0).max(1),
  leadHp: z.number().min(0).max(1),
});

export const ServerMessageSchema = z.discriminatedUnion('type', [
  BattleStartMsg,
  BattleEventsMsg,
  BattleResyncServerMsg,
  BattleEndMsg,
  InventoryDeltaMsg,
  ProgressionDeltaMsg,
  HandoverMsg,
  ChallengeReceivedMsg,
  ChallengeResultMsg,
  TradeUpdateMsg,
  RaidEventsMsg,
  RaidFeedMsg,
  ChatServerMsg,
  DmMsg,
  StoryBeatMsg,
  ToastMsg,
  TrainerSpottedMsg,
  RivalMsg,
  RealWeatherMsg,
  ErrorMsg,
  RankedStatusMsg,
  TowerStateMsg,
  EggHatchedMsg,
  NemesisAmbushMsg,
  NemesisNewsMsg,
  FieldPowerServerMsg,
  TracesMsg,
  RoamerTrailMsg,
  WhileAwayMsg,
  GuildWorkMsg,
  GuildLeftMsg,
  WavedMsg,
  GuildCallMsg,
  NightEggMsg,
  PettedMsg,
  ArenaStatusMsg,
  ArenaInviteMsg,
  ArenaInviteResultMsg,
  ArenaStateMsg,
  BattleWatchMsg,
  DreamStateMsg,
  DenStateMsg,
  ThrowResultMsg,
  OrbFlightMsg,
  LeadStrikeOutMsg,
  UpdraftFlightMsg,
  WindRoundServerMsg,
  RingForgeServerMsg,
  NightLineServerMsg,
  HomewardServerMsg,
]);

/** Schemas by message type — the client picks one when it registers `room.onMessage(type, …)`. */
export const SERVER_MESSAGES = {
  battleStart: BattleStartMsg,
  battleEvents: BattleEventsMsg,
  battleResync: BattleResyncServerMsg,
  battleEnd: BattleEndMsg,
  inventoryDelta: InventoryDeltaMsg,
  progressionDelta: ProgressionDeltaMsg,
  handover: HandoverMsg,
  challengeReceived: ChallengeReceivedMsg,
  challengeResult: ChallengeResultMsg,
  tradeUpdate: TradeUpdateMsg,
  raidEvents: RaidEventsMsg,
  raidFeed: RaidFeedMsg,
  chat: ChatServerMsg,
  dm: DmMsg,
  storyBeat: StoryBeatMsg,
  toast: ToastMsg,
  trainerSpotted: TrainerSpottedMsg,
  rival: RivalMsg,
  realWeather: RealWeatherMsg,
  error: ErrorMsg,
  rankedStatus: RankedStatusMsg,
  towerState: TowerStateMsg,
  eggHatched: EggHatchedMsg,
  nemesisAmbush: NemesisAmbushMsg,
  nemesisNews: NemesisNewsMsg,
  fieldPower: FieldPowerServerMsg,
  traces: TracesMsg,
  roamerTrail: RoamerTrailMsg,
  whileAway: WhileAwayMsg,
  guildWork: GuildWorkMsg,
  guildLeft: GuildLeftMsg,
  waved: WavedMsg,
  guildCall: GuildCallMsg,
  nightEgg: NightEggMsg,
  arenaStatus: ArenaStatusMsg,
  arenaInvite: ArenaInviteMsg,
  arenaInviteResult: ArenaInviteResultMsg,
  arenaState: ArenaStateMsg,
  battleWatch: BattleWatchMsg,
  dreamState: DreamStateMsg,
  denState: DenStateMsg,
  throwResult: ThrowResultMsg,
  orbFlight: OrbFlightMsg,
  leadStrike: LeadStrikeOutMsg,
  updraft: UpdraftFlightMsg,
  windRound: WindRoundServerMsg,
  ringForge: RingForgeServerMsg,
  nightLine: NightLineServerMsg,
  homeward: HomewardServerMsg,
  petted: PettedMsg,
} as const satisfies Record<ServerMessageType, z.ZodType>;

export type ServerMessageParse =
  | { readonly ok: true; readonly message: ServerMessage }
  | { readonly ok: false; readonly reason: 'unknownType' | 'invalidPayload'; readonly issues: readonly { path: string; message: string }[] };

/**
 * Non-throwing guard for a raw server message. The zod output is structurally a `ServerMessage`
 * (BattleState/BattleEvent are validated loosely — the server is trusted for their interior).
 */
export function parseServerMessage(raw: unknown): ServerMessageParse {
  const result = ServerMessageSchema.safeParse(raw);
  if (result.success) return { ok: true, message: result.data as unknown as ServerMessage };
  const issues = result.error.issues.map((i) => ({ path: i.path.map(String).join('.'), message: i.message }));
  const type = typeof raw === 'object' && raw !== null ? (raw as { type?: unknown }).type : undefined;
  const known = typeof type === 'string' && Object.hasOwn(SERVER_MESSAGES, type);
  return { ok: false, reason: known ? 'invalidPayload' : 'unknownType', issues };
}
