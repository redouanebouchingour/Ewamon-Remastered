/**
 * §30.2 ZoneRoom — one room type; battles, raids and trades are sub-states. Tick, movement, AOI, handover,
 * sharding. Lifecycle and tick follow the spec's verbatim order; every deviation forced by the installed
 * Colyseus 0.18.14 is marked `R<n>` and listed in IMPLEMENTATION-NOTES.md.
 */
import { Room, ServerError } from '@colyseus/core';
import type { AuthContext, Client } from '@colyseus/core';
import { StateView } from '@colyseus/schema';
import type { Encoder } from '@colyseus/schema';
import {
  OBSTACLE_PREFIX,
  arrivalPoint,
  badgeFlag,
  encounterTableFor,
  gatesClosedFor,
  getHeightfield,
  interiorArenaFor,
  interiorAt,
  interiorGates,
  interiorTrainers,
  isWalkable,
  LEAGUE_REMATCH_COOLDOWN_DAYS,
  POSTGAME_FLAG,
  isWater,
  league as leagueById,
  STATIC_RETURN_MS,
  leagueRematchFlag,
  staticReturns,
  leagueStoryGate,
  nearestWalkable,
  obstacleFlag,
  obstacleRefusal,
  obstacleRefusalText,
  playableBounds,
  visitedFlag,
  zone as zoneById,
  zonePlan,
} from '@ewa/content';
import type { BadgeId, EncounterTable, Ecosystem, Heightfield, LinkDir, PlanEllipse, RaidHotspot, RectSolid, TrainerDef, ZoneDef, ZoneId } from '@ewa/content';
import { TRAINER_EXP, createRng } from '@ewa/core';
import type { BattleEvent, BattleState, Rng, WeatherKind } from '@ewa/core';
import { BattleSummary, CLIENT_MESSAGES, ORB_ARC, catchSequenceMs, NPC_TRAINER_PREFIX, SPECTATE_RANGE_M, WatchBattlerState, watchEvents, watchField, CLOSE_CODES, FISH_REACH_M, PlayerState, RaidState, SpawnState, WILD_MODES, WILD_TIERS, ZoneState, decodeCompany, emoteLengthMs, rankedWindow } from '@ewa/protocol';
import type { ChallengeFailReason, ClientMessageType, ClientPayload, FastTravelRefusal, FishRefusal, RankedIdleReason, RestRefusal, ServerMessage, ServerMessageOf, UpdraftRefusal } from '@ewa/protocol';
import type { RoomDeps } from '../deps';
import { censor, sanitizeChat } from '../chat/filter';
import { muteText } from '../chat/speech';
import { LOG_EVERY_MS, createRoomMetrics, recordPatch, recordTick, roomLogLine, rollRoomMetrics } from '../metrics';
import type { RoomMetrics } from '../metrics';
import { LIMITS, allow, createLimiterState, shouldNotify, socketIp } from '../rest/rateLimit';
import type { LimitKey, RateLimiterState } from '../rest/rateLimit';
import { AoiGrid, cellOf } from './aoi';
import type { Cell } from './aoi';
import { BattleCoordinator, TERRAIN_BY_BIOME, isRoamerSpawn, progressionOnly, toInstance } from './battleSession';
import { newCreature, withSyntheticId } from '../game/creatures';
import { healParty } from '../game/rest';
import { rematchFor } from '../game/rematch';
import { readTrail, roamerSpawn, trailMsg, trailTarget } from '../game/roamerTrail';
import type { Trail } from '../game/roamerTrail';
import { isFallen, restLanding, restWhere } from '@ewa/content';
import type { BattleHost, BattleSession } from './battleSession';
import { ChallengeStore } from './challengeStore';
import { findTarget, itemFlag, pairPartner, rangeFor, trainerBeatenFlag } from './interactables';
import { localRoom, reserveZoneSeat, takeZoneSeat, zoneRoomById } from './matchmaking';
import { RANKED_CANCEL_TOPIC, RANKED_MATCH_TOPIC, RankedArena, rankedArenaTopic } from './matchQueue';
import { arenaTopic } from './arenaQueue';
import type { PendingRanked, RankedCancel, RankedMatch } from './matchQueue';
import { BIKE_ITEM, NO_CLEARED, NO_GATES, SURF_ITEM, clearReach, creditOnInput, creditOnTick, isLava, onOpenWater, validateInput } from './movement';
import type { RejectReason } from './movement';
import { SpawnDirector, isDay, rollFishing, rollWild, tuningFor } from './spawnDirector';
import { WildDirector } from './wildDirector';
import { THROW, judgeThrow, rollThrow, throwAwareness, throwFactor } from './throwCatch';
import { STRIKE, resolveStrike } from './leadStrike';
import { SceneGuard } from './sceneGuard';
import type { WildRecord, WildViewer } from './wildDirector';
import {
  ENCOUNTER_GRACE_M,
  ENCOUNTER_REFUSED_GRACE_M,
  GRASS_RATE_PER_M,
  LURE_FACTOR,
  SPOT_QUIET_MS,
  SPOT_TIMEOUT_MS,
  SURF_RATE_PER_M,
  encounterChance,
  inTallGrass,
  spotter,
} from './encounters';
import type { SpawnRecord } from './spawnDirector';
import { beatFor, completeBeatInTx, flagSet, isStoryTrainer, storyTrainerBeat } from './storyBeats';
import { RAID_AGAIN_MS, RAID_JOIN_RANGE_M, RaidRunner, RaidSession } from './raidSession';
import { mirrorRaidView } from './raidMirror';
import { TradeCoordinator } from './tradeSession';
import { EggWalker } from './eggWalk';
import { EGGS_TOPIC } from '../rest/routes/daycare';
import { NPC_BATTLE_TOPIC } from '../rest/routes/npc';
import { TowerSessions } from './towerSession';
import { RoomLoop } from './timestep';
import { Asked } from './asked';
import { HeldSeats, KICK_TOPIC } from './seat';
import type { KickPush, Reconnection } from './seat';
import { shareViewPatches } from './viewPatches';
import { advanceQuests, deliveriesFor, wantedSpecies } from '../game/quests';
import { flairOf } from '../game/banner';
import type { QuestEvent } from '../game/quests';
import { STREAK_LAST_PREFIX, dailyLogin, streakFromFlags } from '../liveops/login';
import { streakReward } from '../liveops/missions';
import { dayKey, hotspotOpen, hotspotsFor, liveOpsModsFor } from '../liveops/schedule';
import { raidCompanionsFor } from '../game/raidCompanions';
import { WEATHER_FORMATS, regionWeatherAt, weatherAt, weatherBucket } from '../game/weather';
import { REAL_WEATHER_CHECK_MS, weatherTopic } from '../game/realWeather';
import type { Flower, Ghost, Nemesis, Tx, WeatherCity } from '@ewa/persist';
import { isPersistError } from '@ewa/persist';
import { findNightEgg, readyAt } from '../game/nightEgg';
import { CompanionRoad, campedTogether, pictured, satTogether } from '../game/companions';
import { Fireside } from './fireside';
import { GuildLook } from './guildLook';
import { BESIDE_M, CALL, VISIT_COOLDOWN_MS, VISIT_PAIR_MS, WAVE, WaveBook, besideAngles, callKey, waitKey } from './meeting';
import { guildDay } from '@ewa/content';
import { fireView, flowerView, placed, restAtFire, thinned, traceReport, tracesHere } from '../game/traces';
import type { Placed } from '../game/traces';
import { nemesisAmbushChance, nemesisFightLevel } from '@ewa/content';
import { ambushesOn, tauntOf } from '../game/nemesis';
import { GENTLE_WINS, gentleWild, guestWild, hasQuestSpecies } from '../game/kindEncounter';
import { readEcosystem } from '../game/ecosystem';
import { boardUpkeep } from '../game/bounties';
import { NIGHT_EGG, TRACE, WANTED_GHOST_CHANCE, fireOwner, nightEggFlag } from '@ewa/content';
import { interiorNpcs } from '@ewa/content';
import { ROUND, ROUND_FLAGS, ROUND_NOT_YET, ROUND_SCARF, lampGuests, roundTalk } from '@ewa/content';
import { beginFlight, flightCap, flightExpired, flightMs, flownStep } from '../game/windRound';
import type { RoundFlight } from '../game/windRound';
import { RECOLOUR, RECOLOUR_PREFIX, recolourTalk, taleTalk } from '@ewa/content';
import { judgeTale } from '../game/tales';
import { judgeColour } from '../game/recolour';
import { grantCreature } from '../game/adminGrants';
import { savedCatch } from '../game/savedCatch';
import type { TaleSitting } from '../game/tales';
import { purseOpen, RING_FORGE, RING_NOT_YET, ringTalk } from '@ewa/content';
import { LINE, LINE_NOT_YET, lineTalk } from '@ewa/content';
import { NightLine } from './nightLine';
import { HOMEWARD, HOMEWARD_DAY, HOMEWARD_NOT_YET, homewardTalk } from '@ewa/content';
import { HOMEWARD_SAYS, HomewardRoom } from './homeward';
import type { Walker } from './homeward';
import { RingForge } from './ringForge';
import type { Smith } from './ringForge';
import type { LineRefusalDetail, RingRefusal, RoundBoard, RoundRefusal } from '@ewa/protocol';
import { BADGES, BADGE_ORDER, CAMP_FIND_M, DISCOVER_M, FLIGHT, ORBS, canFlySpecies, fieldLead, UPDRAFT, canRideSpecies, hasTrails, onTrail, UTOPIA_CAMPS, updraftFlightMs, updraftHeading, utopiaCamp, utopiaCampFlag, utopiaUpdraft, STAR_TAKE_M, UTOPIA_CARTOGRAPHER_FLAG, UTOPIA_LANDMARKS, UTOPIA_STAR_STONES, UTOPIA_WISH_FLAG, regionAt, regionById, regionMapOf, sampleHeight, utopiaCatchCap, utopiaFoundFlag, utopiaStarFlag } from '@ewa/content';
import { GHOSTS_PER_ZONE, GHOST_CHANCE, GHOST_DAYS, GHOST_LEVEL_SPAN, ROAMER_TRAIL, ghostReport, seasonAt, shadowLevel } from '@ewa/content';
import {
  DIG_LOOT,
  DIVE_LOOT,
  FIELD_INTERACT_M,
  HAUNT,
  brambleFlag,
  brambleSolidsFor,
  bramblesFor,
  digFlag,
  digSpotsFor,
  diveFlag,
  diveSpotsFor,
  fieldDayKey,
  fieldLoot,
  fieldSpotReady,
  reachFromSpawn,
} from '@ewa/content';
import type { GlidePlan } from '@ewa/content';
import type { CreatureInstance } from '@ewa/core';
import type { FieldPowerRefusal, QuestProgressEntry } from '@ewa/protocol';
import { POWER_OF_ACTION, fieldLeadOf, fieldRefusalText, hauntingNear, leadCan, senseGhosts } from '../game/fieldPowers';
import type { FieldLead } from '../game/fieldPowers';
import { BLOCKS_TOPIC } from '../rest/blocksTopic';
import type { BlocksPush } from '../rest/blocksTopic';
import { PARTY_TOPIC } from '../rest/partyTopic';
import { ADMIN_ANNOUNCE_TOPIC, ADMIN_GRANT_TOPIC } from '../rest/adminTopics';
import type { AdminAnnouncePush, AdminGrantPush } from '../rest/adminTopics';
import { CAMP_TOPIC, raidedToday, trophyKinds } from '../game/camps';
import { CAMP_RANGE_M, CAMP_REFUSAL_TEXT, COMPANION, campOf, campSeatId, campWithId, pictureParts, campWelcome, challengeActive, claimRefusal, defaultCampName, nearCamp, raidRefusal } from '@ewa/content';
import type { CampRefusal } from '@ewa/content';
import { isRivalTrainer, nextStoryBeat, rivalTrainerId } from '@ewa/content';
import type { RivalView } from '@ewa/protocol';
import { newRivalIdentity, playerStarter, rivalCooldownMs, rivalRefusal, rivalRoll, rivalSpawnPoint, rivalTeam, rivalView } from '../game/rival';

export interface ZoneMeta {
  readonly zoneId: ZoneId;
  /** shard 0.. */
  readonly shard: number;
}

export interface ZoneJoinOptions {
  readonly zoneId: ZoneId;
  readonly shard?: number;
  /** server-only join ticket (R2) */
  readonly ticket?: string;
  readonly handover?: { readonly fromRoomId: string; readonly x: number; readonly z: number };
  /** a tab from before a release that cannot find out for itself (matchmaking.ts) */
  readonly oldTab?: true;
}

export interface ZoneAuth {
  readonly playerId: string;
  readonly username: string;
  readonly isAdmin: boolean;
  /** socket IP, for the per-IP socket count (§30.1.1 beforeUpgrade) */
  readonly ip: string | null;
}

export interface HandoverPending {
  readonly toRoomId: string;
  readonly sentAt: number;
}

/** Honor shapes the world: how often a zone room reads its season tally. */
export const SHADOW_CHECK_MS = 60_000;

export interface ZoneUserData {
  readonly playerId: string;
  /** weather from real life: the city the player picked (null: off) and its weather once known */
  weatherCity: WeatherCity | null;
  realWeather: WeatherKind | null;
  /** last AOI cell; null before first tick */
  cell: Cell | null;
  /** last accepted input seq */
  lastSeq: number;
  /** §30.2.4 dt budget */
  budgetMs: number;
  /** the refill this player's inputs already took since the last tick (`creditOnInput`) */
  creditedMs: number;
  /** clock ms */
  lastInputAt: number;
  battleId: string | null;
  tradeId: string | null;
  /** per-message sliding windows (§30.6.4) */
  limiter: RateLimiterState;
  // ---- additions (IMPLEMENTATION-NOTES R4) ----
  /** story_flags ∪ badge:<id>, cached at join, refreshed by every progressionDelta this room sends */
  flags: Set<string>;
  /**
   * Phase A: the interior gates still shut for this player (`gatesClosedFor(zone, flags)` `.solid`s), recomputed by
   * `applyFlags` — every flag write of this room goes through it. Shared empty array in zones without gates.
   */
  closedGates: readonly RectSolid[];
  /** Phase D10: ids of this zone's obstacles the player cleared (from `obstacle:<zone>:<id>` flags, kept by `applyFlags`) */
  clearedObstacles: ReadonlySet<string>;
  badges: BadgeId[];
  /** absolute item counts (HM Surf walkability) */
  inventory: Record<string, number>;
  /** source side of a crossing in progress (§30.2.7 step 5) */
  handover: HandoverPending | 'reserving' | null;
  /** destination side: validated reservation awaiting `handoverAck` */
  arrival: { readonly fromRoomId: string; readonly x: number; readonly z: number } | null;
  /** no handover triggers before this time (fresh arrivals stand 6.5 m inside the edge) */
  handoverCooldownUntil: number;
  /** a newer socket took over this player (4001): leave must not remove the avatar */
  replaced: boolean;
  /** the server closed this seat (rooms/seat.ts): nothing it still sends counts, and no reconnection brings it back */
  closed?: true;
  /** what this client asked for that is still being worked out (`IN_TURN`): the next such message waits for it */
  busyWith?: Promise<void> | null;
  /** the avatar left through a completed handover: no position write */
  handoverDone: boolean;
  /** an accepted move since the last AOI pass */
  moved: boolean;
  /** movement rejection timestamps (30 in 10 s → 4003) */
  rejects: number[];
  /** unknown message type timestamps (5 in 10 s → 4003) */
  unknown: number[];
  /** §30.6.3 repel / lure: metres left (decremented by accepted movement); repel refuses weaker wild spawns */
  repel: { readonly kind: 'repel' | 'lure'; steps: number } | null;
  /** Phase C3: no `fastTravel` before this time (3 s after the last accepted one, or after any arrival) */
  fastTravelReadyAt: number;
  /** where a trainer whose team was out is being brought (`onNeedRest`): written already, so leaving on the way wakes them there */
  resting: { readonly zoneId: ZoneId; readonly x: number; readonly z: number; readonly angle: number } | null;
  /** the healing being written; leaving waits for it */
  mending: Promise<unknown> | null;
  /** their own trail of the season's roamer (game/roamerTrail.ts); null: none yet */
  trail: Trail | null;
  /** grass encounters: metres still to walk before the grass or the water can roll (after arriving, after a battle) */
  encounterGraceM: number;
  /** battles won and creatures caught, up to `GENTLE_WINS`: under it the grass goes easy (game/kindEncounter.ts) */
  wins: number;
  /**
   * trainer sight: the trainer who saw this player; movement is held until its fight starts (`at` = when it saw them;
   * the room starts the fight itself after SPOT_TIMEOUT_MS). `checking` while the party read is in flight.
   */
  spotted: { readonly trainerId: string; at: number; checking: boolean } | null;
  /** Ewa Utopia: crouching (the last accepted input's `sneak`), so roamers notice them at half the distance */
  sneaking?: boolean;
  /** Ewa Utopia: no orb throw before this (ms) */
  throwAt?: number;
  /** Ewa Utopia: no lead strike before this (ms) */
  strikeAt?: number;
  /** Ewa Utopia: riding an updraft until this time (ms): the trainer is already at the landing, input is held */
  flightUntil?: number;
  /** Ewa Utopia: in free flight on a flyable lead (the last accepted input was flown), at height `flyY` */
  airborne?: boolean;
  flyY?: number;
  /** the bells of Skyrend: the flight from the perch (held, flying, or the bells rung and not down yet); null = none */
  round?: RoundFlight | null;
  /** a side story in which nothing is asked but to sit still (game/tales.ts) */
  sitting?: TaleSitting | null;
  /** Ewa Utopia: the last place they stood on the ground (a disconnect mid-flight saves it) */
  groundX?: number;
  groundZ?: number;
  /** trainer sight is quiet until this time (a spotted fight that could not start) */
  sightQuietUntil: number;
  /** followers (SPEC §3.18): the lead walking behind the player (null: every creature fainted), refreshed on party changes */
  lead: FieldLead | null;
  /** followers: the glide in flight (a Flying lead stepped off a cliff), null on the ground */
  glide: GlidePlan | null;
  /** followers: the Psychic sense is ready again at this time */
  senseReadyAt: number;
  /**
   * a recurring rival on this route (game/rival.ts): `near` it shows itself after `leftM` more metres; `approach` it
   * stepped out and holds the player (`spotted` names it); `done` the fight started or could not, for this visit
   */
  rival: RivalVisit | null;
  /** traces: the owners of the fires this player rested at */
  readonly restedAt: Set<string>;
  /** traces: whom they blocked and where they rested is known, so nothing is shown that should not be */
  tracesReady: boolean;
  guildId: string | null;
  /** the last battle's end, state of a trade and state of a climb they were told, for whoever was away just then */
  readonly lastWord: Map<'battleEnd' | 'tradeUpdate' | 'towerState', LastWord>;
  /** when their connection was last seen to be gone */
  droppedAt: number;
  /** playing together: when this trainer may go to a friend again, and call the guild again */
  /** the egg by the fire: not asked for again before then (one is resting already) */
  eggAskAt: number;
}

interface LastWord { readonly at: number; readonly msg: ServerMessage }

/** A recurring rival's visit to this route for one player (ZoneUserData.rival). */
export interface RivalVisit {
  phase: 'near' | 'approach' | 'done';
  leftM: number;
  /** `rival near` went out (on the first accepted move: a message sent during the join can reach the client before it listens) */
  announced: boolean;
  readonly view: RivalView;
  readonly cooldownMs: number;
}

export type ZoneClient = Client<{ userData: ZoneUserData; auth: ZoneAuth }>;

/** `ewa:dm:<toId>` payload published by `POST /messages/:username` (§30.7.2). */
export interface DmPush {
  readonly id: number;
  readonly fromId: string;
  readonly fromName: string;
  readonly text: string;
  readonly sentAt: number;
}

/** @colyseus/shared-types Protocol.ROOM_STATE_PATCH — the first byte of a schema patch frame */
export const ROOM_STATE_PATCH = 15;
export const MOVE_KICK = { max: 30, windowMs: 10_000 } as const;
export const UNKNOWN_KICK = { max: 5, windowMs: 10_000 } as const;
/**
 * Messages that look at the save, wait for the database and then change something. One client's are worked through one
 * after the other: the second press of a key finds what the first one left (a battle, an empty spot), and not the
 * moment before.
 */
export const IN_TURN: ReadonlySet<ClientMessageType> = new Set<ClientMessageType>(['interact', 'engageSpawn', 'throwOrb', 'leadStrike', 'fieldPower', 'fish', 'camp', 'tower', 'fastTravel', 'raidJoin', 'raidCatch', 'tradeOffer', 'tradeConfirm']);
export const HANDOVER_TRIGGER_M = 6;
export const HANDOVER_ENTRY_M = 6.5;
export const HANDOVER_TIMEOUT_MS = 5_000;
export const HANDOVER_COOLDOWN_MS = 3_000;
export const PUSHBACK_M = 1.0;
export const EMOTE_MS = 2_000;
/** S8: `PlayerState.moving` is cleared this long after the last accepted input. */
export const IDLE_MS = 250;
export const RECONNECT_S = 20;
/** What a tab from before a release reads after joining; newer ones notice by themselves (client state/newVersion.ts). */
export const OLD_TAB_TEXT = 'There is a new version of Ewamon. Reload the page when it suits you.';
export const OLD_TAB_AFTER_MS = 8_000;
/** A connection that dies is noticed after a few unanswered pings (server.ts, 5 s each): what was said in this time before it is told again too. */
const QUIET_LINE_MS = 20_000;
/** Whoever comes to a friend stands no further from them than this. */
const BESIDE_FAR_M = 8;
/** Ewa Utopia: an orb or a lead's strike is shown to trainers this close (m). */
export const NEAR_M = 96;
export const CHALLENGE_RANGE_M = 12;
/** Phase C3: the fast-travel cooldown (after an accepted travel, and after arriving by any handover). */
export const FAST_TRAVEL_COOLDOWN_MS = 3_000;
/** Phase D9: the key item a cast needs (content `old_rod`, Maren's gift). */
export const ROD_ITEM = 'old_rod';
/** Phase D9: the cast heading is sampled every 0.5 m from 0.5 m to FISH_REACH_M ahead of the accepted position. */
export const FISH_SAMPLE_M = 0.5;

/** Link direction → unit vector (R6: n = −z, s = +z, e = +x, w = −x). */
export const LINK_VECTORS: Readonly<Record<LinkDir, readonly [number, number]>> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
const OPPOSITE: Readonly<Record<LinkDir, LinkDir>> = { n: 's', s: 'n', e: 'w', w: 'e' };

/** Trigger check for a position against the playable bounds (R7: the trigger line is 6 m inside the PLAYABLE edge). */
export function crossedLink(zone: ZoneDef, h: Heightfield, x: number, z: number): LinkDir | null {
  const b = playableBounds(h);
  for (const d of ['n', 'e', 's', 'w'] as const) {
    if (zone.links[d] === undefined) continue;
    if (d === 'e' && x >= b.maxX - HANDOVER_TRIGGER_M) return d;
    if (d === 'w' && x <= b.minX + HANDOVER_TRIGGER_M) return d;
    if (d === 's' && z >= b.maxZ - HANDOVER_TRIGGER_M) return d;
    if (d === 'n' && z <= b.minZ + HANDOVER_TRIGGER_M) return d;
  }
  return null;
}

/** Entry point on the destination's opposite edge: same lateral coordinate, 6.5 m inside, snapped. */
export function entryPoint(dest: ZoneDef, dir: LinkDir, x: number, z: number): { x: number; z: number } {
  const h = getHeightfield(dest.id);
  const b = playableBounds(h);
  const entry = OPPOSITE[dir];
  let ex = Math.min(b.maxX - HANDOVER_ENTRY_M - 1, Math.max(b.minX + HANDOVER_ENTRY_M + 1, x));
  let ez = Math.min(b.maxZ - HANDOVER_ENTRY_M - 1, Math.max(b.minZ + HANDOVER_ENTRY_M + 1, z));
  if (entry === 'w') ex = b.minX + HANDOVER_ENTRY_M;
  if (entry === 'e') ex = b.maxX - HANDOVER_ENTRY_M;
  if (entry === 'n') ez = b.minZ + HANDOVER_ENTRY_M;
  if (entry === 's') ez = b.maxZ - HANDOVER_ENTRY_M;
  if (isWalkable(h, ex, ez)) return { x: ex, z: ez };
  const snapped = nearestWalkable(h, ex, ez, 8) ?? nearestWalkable(h, dest.spawn.x, dest.spawn.z, 8);
  return snapped === null ? { x: dest.spawn.x, z: dest.spawn.z } : { x: snapped[0], z: snapped[1] };
}

/** while an egg rests, a won fight asks the database again at most this often */
const EGG_ASK_MS = 10 * 60_000;
/** a reward granted this recently, at the login before this join, is still news */
const DAILY_TELL_MS = 5 * 60_000;
/** player id -> the UTC day whose reward they were told of */
const dailyTold = new Map<string, string>();

/** Why the way to a zone behind a gym badge stays shut, by the badge's name. */
const barredText = (badge: BadgeId): string => `The way is barred. You need the ${BADGES.find((b) => b.id === badge)!.name}.`;

function roomLimitKey(type: ClientMessageType): LimitKey {
  if (type in LIMITS) return type as LimitKey;
  if (type.startsWith('raid')) return 'raid';
  return 'roomOther';
}

export class ZoneRoom extends Room<{ state: ZoneState; metadata: ZoneMeta; client: ZoneClient }> {
  static readonly TICK_MS = 50; // 20 Hz
  static readonly PATCH_MS = 50; // one schema patch per tick: sent at the end of the tick (IMPLEMENTATION-NOTES N1)
  /** Dropped past this many messages in a second. A client sends 20 to 30; one whose network stalled delivers seconds of them at once. */
  override maxMessagesPerSecond = 400;
  static readonly DAY_LENGTH_MS = 48 * 60_000;

  /** Bound by `bindZoneRoom(deps)` (Colyseus constructs rooms with no arguments). */
  static roomDeps: RoomDeps | null = null;
  /**
   * The players this process is writing down right now. A room that closes waits for the ones it sends out, not for those who left a
   * moment before; the server's stop waits for all of them (server.ts) before the database goes.
   */
  static readonly leaving = new Set<Promise<void>>();

  zone!: ZoneDef;
  heightfield!: Heightfield;
  aoi!: AoiGrid<PlayerState | SpawnState>;
  spawns: SpawnDirector | null = null;
  /** Ewa Utopia (SPEC §3.22): a `wild` zone's roaming creatures, in place of the spawn director and the grass roll */
  wild: WildDirector | null = null;
  /** Ewa Utopia: throws so far in this room (each throw's battle seed) */
  private throwCount = 0;
  /** Ewa Utopia: lead strikes so far in this room (each strike's battle seed) */
  private strikeCount = 0;
  /** Ewa Utopia: roamers held while their catch sequence plays (`throwHoldPass`) */
  private throwHolds: { readonly spawnId: string; readonly playerId: string; readonly caught: boolean; readonly at: number }[] = [];
  /** Ewa Utopia: the next discovery pass (ms), and the trainers whose discovery is being written */
  private discoveryAt = 0;
  private readonly discovering = new Set<string>();
  battles!: BattleCoordinator;
  trades!: TradeCoordinator;
  /** §30.4.7: one raid per zone room at a time, opened by the hotspot scheduler */
  raid: RaidRunner | null = null;
  challenges!: ChallengeStore;
  worldRng!: Rng;
  metrics!: RoomMetrics;

  private readonly spawnStates = new Map<string, SpawnState>();
  private readonly emoteSetAt = new Map<string, number>();
  /** player uuid → the sessionId that owns the PlayerState (multi-tab / reconnection guard) */
  private readonly owner = new Map<string, string>();
  private overruns = 0;
  private nextLogAt = 0;
  /** N1: tick, then its patch, in one callback on a drift-free 20 Hz timeline (started in onCreate step 7) */
  private readonly loop = new RoomLoop(this, ZoneRoom.TICK_MS, (dtMs) => this.tick(dtMs), (ms) => recordPatch(this.metrics, ms), undefined, (e) => this.deps.log.error({ err: e, zoneId: this.zone.id }, 'room tick failed'));
  private readonly held = new HeldSeats();
  /** who was turned down for a battle or a trade, and how long they leave it at that */
  private readonly asked = new Asked();
  /** per-client traffic (sessionId → schema patch frames / bytes, message frames) — the harness reads it (§30.10.3) */
  readonly traffic = new Map<string, { patchFrames: number; patchBytes: number; msgFrames: number }>();
  /** presence subscriptions held by this room, released in onDispose */
  private readonly subs: [string, (m: never) => void][] = [];
  /** `${hotspotId}:${dayKey}` windows this room already opened (or yielded) — a window opens at most once */
  private raidCheckAt = 0;
  /** the next raid of an open window waits until then after one is over */
  private raidAgainAt = 0;
  /** Phase D7: the weather bucket state.weather was derived for */
  private weatherBucketAt = Number.NaN;
  /** Phase D9: the fishing stream (seeded from the room seed; independent of the room's other forks) */
  private fishRng: Rng | null = null;
  private fishCounter = 0;
  /** tall-grass / surf encounters: their own stream (seeded like the fishing one) and the zone plan's grass patches */
  private wildRng: Rng | null = null;
  /** ghost trainers: this zone's recent ghosts (read with the shadow, once a minute) and their own stream */
  private ghosts: readonly Ghost[] = [];
  /** traces: the fires (ghosts whose owners are away) and flowers this zone shows, read with the ghosts; what each player was last sent */
  private fires: readonly Placed<Ghost>[] = [];
  private flowers: readonly Placed<Flower>[] = [];
  private readonly tracesSent = new WeakMap<ZoneClient, string>();
  /** playing together: what the guilds of the people here did this week */
  private guildLook: GuildLook | null = null;
  private readonly waves = new WaveBook();
  private ghostRng: Rng | null = null;
  /** the bounty board: which of this zone's ghosts are wanted now (read with the ghosts, once a minute) */
  private wanted: ReadonlySet<string> = new Set();
  /** nemeses: the ambush roll's own stream (the grass, roamer and ghost rolls stay as they were) */
  private nemesisRng: Rng | null = null;
  /** the first battles of a new account (game/kindEncounter.ts): their own stream, so nobody else's grass changes */
  private kindRng: Rng | null = null;
  private wildCounter = 0;
  private grassPatches: readonly PlanEllipse[] = [];
  /** Phase D14: battle tower runs (only Solenne has the attendant; elsewhere every `tower` message is refused) */
  private tower!: TowerSessions;
  /** breeding: the steps carried eggs count, and their hatching */
  private eggs!: EggWalker;
  /** companions: the metres each lead walks with its trainer here */
  private road!: CompanionRoad;
  /** companions: who sits at which fire */
  private fireside!: Fireside;
  /** the ring anvil of Cinderhold (null elsewhere) */
  private ringForge: RingForge | null = null;
  /** the night line of Stormrook (likewise) */
  private nightLine: NightLine | null = null;
  /** the walk home in Vesperveil (likewise) */
  private homeward: HomewardRoom | null = null;
  /**
   * player uuid → its `ewa:dm:<id>` callback (§30.7.2: DMs pushed live while the player is in this room) and its
   * `ewa:arena:<id>` callback (arena PvP: queue status, friend invites — a ServerMessage forwarded as is)
   */
  /**
   * Talking to other players: per player here, the ids they blocked or were blocked by (loaded at join, kept current by
   * `BLOCKS_TOPIC`). A block in either direction stops challenges and trade requests between the two and hides their
   * world chat from each other.
   */
  private readonly blockPeers = new Map<string, Set<string>>();
  private readonly dmSubs = new Map<string, { readonly dm: (m: DmPush) => void; readonly arena: (m: ServerMessage) => void; readonly weather: (city: WeatherCity | null) => void }>();
  /** weather from real life: when the players' cities were last checked against the lookup cache */
  private realWeatherCheckedAt = 0;
  /** honor shapes the world: when the zone's tally was last read (and whether a read is in flight) */
  private shadowCheckedAt = Number.NEGATIVE_INFINITY;
  private shadowReading = false;
  /**
   * A living ecosystem (content ecosystem.ts, env ECOSYSTEM): the zone's reading this week, read with the shadow once a
   * minute; its table is what grass, surf, fishing and the overworld director roll on (null: the authored table)
   */
  private eco: Ecosystem | null = null;
  /** cutscenes: who is watching one, and how much longer the room leaves them alone (`sceneState`) */
  private readonly scenes = new SceneGuard();
  /** Phase D13: ranked matches this room is the arena for, waiting for both players to arrive */
  private readonly rankedArena = new RankedArena();

  protected get deps(): RoomDeps {
    const d = (this.constructor as typeof ZoneRoom).roomDeps;
    if (d === null) throw new Error('ZoneRoom used without bindZoneRoom(deps)');
    return d;
  }

  private now(): number {
    return this.deps.clock();
  }

  /** The room clock at the last tick (null before the first): inputs credit the budget from it (`creditOnInput`). */
  private lastTickAt: number | null = null;

  // ─── lifecycle ──────────────────────────────────────────────────────────────

  override async onCreate(options: ZoneJoinOptions): Promise<void> {
    const deps = this.deps;
    // R2: only the server creates shards
    if (options?.ticket !== deps.ticket) throw new ServerError(403, 'noTicket');
    // 1. unknown id → throws (room creation fails)
    this.zone = zoneById(options.zoneId);
    const shard = options.shard ?? 0;
    // 2. content's memoised heightfield
    this.heightfield = getHeightfield(options.zoneId);
    // 3.
    this.maxClients = deps.env.ZONE_CAPACITY;
    // (patchRate: step 7 — the patch rides the tick, IMPLEMENTATION-NOTES N1)
    this.autoDispose = true;
    await this.setMetadata({ zoneId: options.zoneId, shard });
    // 4.
    const state = new ZoneState();
    state.harvestState = this.zone.harvestState;
    state.timeOfDay = (this.now() % ZoneRoom.DAY_LENGTH_MS) / ZoneRoom.DAY_LENGTH_MS;
    // Phase D7: the zone's scheduled weather (re-derived in tick step 1 when the bucket turns)
    this.weatherBucketAt = weatherBucket(this.now());
    state.weather = deps.env.WORLD_WEATHER === 'off' ? 'none' : weatherAt(deps.worldSeed, this.zone, this.now());
    // followers with field powers: the client predicts glides and blocks brambles only where the server does
    state.fieldPowers = deps.env.FIELD_POWERS === 'on';
    this.state = state;
    shareViewPatches((this as unknown as { _serializer: { encoder: Encoder } })._serializer.encoder);
    this.metrics = createRoomMetrics(this.roomId, this.zone.id, shard);
    deps.metrics.register(this.metrics);
    this.aoi = new AoiGrid();
    this.challenges = new ChallengeStore();
    // 5. seed
    const root = createRng(`${deps.worldSeed}:${options.zoneId}:${shard}:${this.now()}`);
    this.worldRng = root;
    // Phase D9: its own seed, so adding it changes none of the root's forks (spawns, battles, raids)
    this.fishRng = createRng(`${deps.worldSeed}:${options.zoneId}:${shard}:${this.now()}:fish`);
    // grass encounters: their own seed too, so the root's forks (spawns, battles, raids) stay what they were
    this.wildRng = createRng(`${deps.worldSeed}:${options.zoneId}:${shard}:${this.now()}:wild`);
    this.ghostRng = createRng(`${deps.worldSeed}:${options.zoneId}:${shard}:${this.now()}:ghost`);
    this.nemesisRng = createRng(`${deps.worldSeed}:${options.zoneId}:${shard}:${this.now()}:nemesis`);
    this.kindRng = createRng(`${deps.worldSeed}:${options.zoneId}:${shard}:${this.now()}:kind`);
    this.grassPatches = deps.env.WILD_ENCOUNTERS === 'grass' && this.zone.encounterTable !== null && this.zone.kind !== 'wild' ? zonePlan(this.zone.id).grassPatches : [];
    const tuning = tuningFor(this.zone);
    const table = encounterTableFor(this.zone.id);
    const spawnRng = root.fork();
    this.spawns = tuning === null || this.zone.kind === 'wild' ? null : new SpawnDirector(this.zone, table, spawnRng, this.heightfield, tuning, deps.content);
    // its own seed, so the root's forks (battles, raids) stay what they were
    this.wild = this.zone.kind === 'wild'
      ? new WildDirector(this.zone, createRng(`${deps.worldSeed}:${options.zoneId}:${shard}:${this.now()}:roamers`), this.heightfield, deps.content, (region) => this.regionWeather(region))
      : null;
    // §30.9.2: seasonal events, swarms, re-derived on every `ewa:liveops` rollover
    this.spawns?.setLiveOps(liveOpsModsFor(this.zone.id, this.now()));
    this.battles = new BattleCoordinator(root.fork(), {
      repos: deps.repos,
      content: deps.content,
      clock: deps.clock,
      log: deps.log.child({ roomId: this.roomId, zoneId: this.zone.id, shard }),
      zone: this.zone,
      host: this.battleHost(),
      metrics: this.metrics,
      // Phase D7: wild / trainer / league fights take the zone's weather, never inside an interior (halls are indoors)
      weather: (format, at, players) => {
        if (!WEATHER_FORMATS.has(format) || interiorAt(this.zone.id, at.x, at.z) !== null) return 'none';
        // weather from real life: a player who picked a city fights in its weather (a PvE battle has one player)
        const own = players.length === 1 ? (this.udOf(players[0]!)?.realWeather ?? null) : null;
        // Ewa Utopia: the weather of the region the fight starts in
        const region = this.zone.kind === 'wild' ? regionAt(this.zone.id, at.x, at.z) : null;
        return own ?? (region !== null ? this.regionWeather(region.id) : (this.state.weather as WeatherKind));
      },
      // nemeses: on unless NEMESES=off; a darker zone (honor shapes the world) promotes more often
      nemeses: () => (deps.env.NEMESES === 'off' ? null : { always: deps.env.NEMESES === 'always', shadow: this.state.shadow }),
      // a living ecosystem: wild catches and knockouts are tallied per zone and week unless ECOSYSTEM=off
      ecosystem: () => deps.env.ECOSYSTEM === 'on',
      // the bounty board: a beaten ghost or nemesis claims its bounties unless BOUNTIES=off
      bounties: () => deps.env.BOUNTIES !== 'off',
      // camp bases: a raid that took a camp over redraws it here and in the zone's other shards
      campChanged: (zoneId) => {
        if (zoneId === this.zone.id) void this.refreshCamp();
        this.presence.publish(CAMP_TOPIC, { zoneId });
      },
      // Dex research: a sighting at night counts toward the species' night task
      night: () => !isDay(this.state.timeOfDay),
    });
    this.trades = new TradeCoordinator({
      repos: deps.repos,
      clock: deps.clock,
      log: deps.log.child({ roomId: this.roomId, zoneId: this.zone.id, shard }),
      host: {
        send: (playerId, msg) => this.sendTo(playerId, msg),
        setTrade: (playerId, tradeId) => {
          const ud = this.udOf(playerId);
          if (ud !== undefined) ud.tradeId = tradeId;
          deps.presenceMirror.setTrade(playerId, tradeId);
        },
        eligible: (fromId, toId) => this.challengeable(fromId, toId, true),
        tradeOf: (playerId) => this.udOf(playerId)?.tradeId ?? null,
        purse: (playerId) => purseOpen(this.udOf(playerId)?.badges.length ?? 0),
        answered: (fromId, toId, yes) => (yes ? this.asked.yes(fromId, toId) : this.asked.no(fromId, toId, this.now())),
      },
    });
    this.eggs = new EggWalker({
      repos: deps.repos,
      content: deps.content,
      clock: deps.clock,
      log: deps.log.child({ roomId: this.roomId, zoneId: this.zone.id, shard }),
      send: (playerId, msg) => this.sendTo(playerId, msg),
    });
    this.fireside = new Fireside({ repos: deps.repos, content: deps.content });
    if (this.zone.id === LINE.zoneId) {
      this.nightLine = new NightLine({
        repos: deps.repos, now: () => this.now(),
        send: (id, m) => this.sendTo(id, m),
        others: (id, m) => { for (const c of this.clients) if (c.userData !== undefined && !c.userData.replaced && c.userData.playerId !== id) this.sendMsg(c, m); },
        flags: this.stepsIn,
      });
    }
    if (this.zone.id === HOMEWARD.zoneId) {
      this.homeward = new HomewardRoom({
        repos: deps.repos, now: () => this.now(), night: () => !isDay(this.state.timeOfDay),
        send: (id, m) => this.sendTo(id, m),
        others: (id, m) => { for (const c of this.clients) if (c.userData !== undefined && !c.userData.replaced && c.userData.playerId !== id) this.sendMsg(c, m); },
        flags: this.stepsIn,
      });
    }
    if (this.zone.id === RING_FORGE.zoneId) {
      this.ringForge = new RingForge({
        repos: deps.repos, content: deps.content, now: () => this.now(),
        send: (id, m) => this.sendTo(id, m),
        others: (id, m) => this.sendNear(RING_FORGE.stand.x, RING_FORGE.stand.z, m, id),
        wear: (id, code) => { const p = this.state.players.get(id); if (p !== undefined) p.ring = code; },
        flags: this.stepsIn,
      });
    }
    this.road = new CompanionRoad({ repos: deps.repos, clock: deps.clock, log: deps.log.child({ roomId: this.roomId, zoneId: this.zone.id, shard }), zoneId: this.zone.id });
    this.tower = new TowerSessions({
      repos: deps.repos,
      content: deps.content,
      clock: deps.clock,
      log: deps.log.child({ roomId: this.roomId, zoneId: this.zone.id, shard }),
      zoneId: this.zone.id,
      battles: this.battles,
      send: (playerId, msg) => this.sendTo(playerId, msg),
      onHeld: (playerId, held) => deps.presenceMirror.setFlag(playerId, 'tower', held),
    });
    // 6. messages (R1: zod safeParse in the wrapper; R3: '*' counts unknown types)
    for (const type of Object.keys(CLIENT_MESSAGES) as ClientMessageType[]) {
      this.onMessage(type, (client: ZoneClient, payload: unknown) => this.dispatch(client, type, payload));
    }
    this.onMessage('*', (client: ZoneClient) => this.onUnknownMessage(client));
    // cross-room channels (unsubscribed in onDispose)
    await this.sub(KICK_TOPIC, (m: KickPush) => this.onKick(m));
    // the admin page: a grant reached a player here (bag copy + one inventoryDelta), an announcement for everyone
    await this.sub(ADMIN_GRANT_TOPIC, (m: AdminGrantPush) => this.onAdminGrant(m));
    await this.sub(ADMIN_ANNOUNCE_TOPIC, (m: AdminAnnouncePush) => {
      for (const c of this.clients) if ((c as ZoneClient).userData !== undefined) this.sendMsg(c as ZoneClient, { type: 'toast', level: 'info', text: `From the Ewamon team: ${m.text}` });
    });
    await this.sub(`ewa:handover:done:${this.roomId}`, (m: { playerId: string }) => this.onHandoverDone(m.playerId));
    await this.sub('ewa:profile', (m: { playerId: string }) => void this.onProfile(m.playerId));
    await this.sub(BLOCKS_TOPIC, (m: BlocksPush) => this.onBlocks(m));
    // followers: a REST route changed the party (reorder, heal, evolve, deposit...): the lead walking behind may change
    await this.sub(PARTY_TOPIC, (m: { playerId: string }) => {
      if (this.udOf(m.playerId) !== undefined) void this.refreshLead(m.playerId);
    });
    await this.sub('ewa:liveops', () => this.spawns?.setLiveOps(liveOpsModsFor(this.zone.id, this.now())));
    // camp bases: a camp was claimed, renamed, decorated, abandoned or taken over (here, in a REST route, another shard)
    await this.sub(CAMP_TOPIC, (m: { zoneId: string }) => {
      if (m.zoneId === this.zone.id) void this.refreshCamp();
    });
    void this.refreshCamp();
    await this.sub('ewa:repel', (m: { playerId: string; kind: 'repel' | 'lure'; steps: number }) => {
      const ud = this.udOf(m.playerId);
      if (ud !== undefined) ud.repel = { kind: m.kind, steps: m.steps };
    });
    await this.sub('ewa:teleport', (m: { playerId: string }) => this.onTeleport(m.playerId));
    // NPC talk: a villager took up the player's challenge (POST /npc/act battle)
    await this.sub(NPC_BATTLE_TOPIC, (m: { playerId: string; npcId: string }) => void this.onNpcBattle(m.playerId, m.npcId));
    // breeding: an egg was collected or moved (daycare routes): the room holding the player re-reads its carried eggs
    await this.sub(EGGS_TOPIC, (m: { playerId: string }) => {
      if (this.udOf(m.playerId) === undefined) return;
      void this.eggs
        .flush(m.playerId)
        .then(() => this.eggs.load(m.playerId))
        .catch((e: unknown) => deps.log.warn({ err: e, playerId: m.playerId }, 'egg reload failed'));
    });
    // Phase D13 ranked queue: matches (every room: move the players it hosts), cancels, and this room's arena matches
    await this.sub(RANKED_MATCH_TOPIC, (m: RankedMatch) => void this.onRankedMatch(m));
    await this.sub(RANKED_CANCEL_TOPIC, (m: RankedCancel) => this.onRankedCancel(m));
    await this.sub(rankedArenaTopic(this.roomId), (m: RankedMatch) => this.rankedArena.add(m));
    // 7. the loop (IMPLEMENTATION-NOTES N1): `setTimestep` re-armed every period against a drift-free 20 Hz timeline;
    // each run ticks (by the periods that passed: 1, or more after a stall) and sends its patch at once, so every
    // patch carries exactly one tick; `patchRate` is null (no Colyseus patch timer)
    this.loop.start();
  }

  override async onAuth(_client: Client, options: ZoneJoinOptions, context: AuthContext): Promise<ZoneAuth> {
    const deps = this.deps;
    const token = context.token;
    if (token === undefined || token === null || token === '') throw new ServerError(401, 'noToken');
    let claims;
    try {
      claims = deps.verifyAccess(token);
    } catch (_e) {
      throw new ServerError(401, 'badToken');
    }
    if (options?.ticket !== deps.ticket) throw new ServerError(403, 'noTicket');
    const row = await deps.repos.db.transaction(async (tx) => {
      const player = await deps.repos.players.byId(tx, claims.sub);
      const badges = player === null ? [] : await deps.repos.progress.badges(tx, claims.sub);
      return player === null ? null : { player, badges };
    });
    if (row === null || row.player.bannedAt !== null || deps.bans.isBanned(claims.sub)) throw new ServerError(401, 'banned');
    if (this.zone.gate !== null && !row.badges.includes(this.zone.gate)) throw new ServerError(401, 'gated');
    return { playerId: claims.sub, username: row.player.username, isAdmin: row.player.isAdmin, ip: socketIp(context) || null };
  }

  override async onJoin(client: ZoneClient, options: ZoneJoinOptions, auth: ZoneAuth): Promise<void> {
    const deps = this.deps;
    const { playerId, username } = auth;
    // 1. rows
    const loaded = await deps.repos.db.transaction(async (tx) => {
      const player = await deps.repos.players.byId(tx, playerId);
      const party = await deps.repos.creatures.party(tx, playerId);
      const badges = await deps.repos.progress.badges(tx, playerId);
      const flags = await deps.repos.progress.flags(tx, playerId);
      const inventory = await deps.repos.inventory.all(tx, playerId);
      const guild = await deps.repos.social.guildOf(tx, playerId);
      const banner = await deps.repos.banners.get(tx, playerId);
      const wins = await deps.repos.history.winsUpTo(tx, playerId, GENTLE_WINS);
      const ring = await deps.repos.rings.worn(tx, playerId);
      return { player, party, badges, flags, inventory, wins, ring, guildTag: guild?.tag ?? null, guildId: guild?.id ?? null, flair: flairOf(banner) };
    });
    if (loaded.player === null) throw new ServerError(401, 'noPlayer');
    if (loaded.party.length === 0) throw new ServerError(409, 'noParty');
    const row = loaded.player;

    // §30.2.7 destination: the handover option must match a presence reservation
    let arrival: ZoneUserData['arrival'] = null;
    if (options.handover !== undefined) {
      const raw = await this.presence.get(`ewa:handover:${playerId}`);
      const res = typeof raw === 'string' ? (JSON.parse(raw) as { fromRoomId: string; toRoomId: string; sessionId: string; x: number; z: number }) : null;
      if (res === null || res.toRoomId !== this.roomId || res.fromRoomId !== options.handover.fromRoomId || res.sessionId !== client.sessionId) {
        throw new ServerError(403, 'badHandover');
      }
      arrival = { fromRoomId: res.fromRoomId, x: res.x, z: res.z };
    }

    // 2. multi-tab collapse: the older client in this room is replaced
    const existing = this.state.players.get(playerId);
    for (const other of this.clients) {
      if (other === client || other.userData?.playerId !== playerId) continue;
      other.userData.replaced = true;
      this.sendMsg(other, { type: 'error', code: 'busy', detail: 'replaced' });
      other.leave(CLOSE_CODES.replaced);
    }
    // the old client's cutscene is gone with it
    this.endScene(playerId);
    // across rooms: one avatar per player, everywhere (a valid handover keeps the source for ≤ 5 s)
    const liveBattle = this.battles.ofPlayer(playerId);
    const prev = deps.presenceMirror.enter(playerId, {
      roomId: this.roomId,
      zoneId: this.zone.id,
      shard: this.metadata.shard,
      battleId: liveBattle?.id ?? null,
      tradeId: null,
      since: this.now(),
    });
    if (prev !== null && arrival === null) this.presence.publish(KICK_TOPIC, { playerId, exceptRoomId: this.roomId } satisfies KickPush);
    if (auth.ip !== null) deps.presenceStore.ipEnter(auth.ip);
    this.subscribePlayer(playerId);

    // 3. position
    // a join with no position of its own in this zone lands on the zone's arrival point (content `arrivalPoint`: a
    // town's plaza, facing its centre; Mirevale's and every other zone's spawn), as fast travel and the rope do
    const land = arrivalPoint(this.zone.id);
    let x: number;
    let z: number;
    let facing: number | null = null;
    let fallback = false;
    const before = this.udOf(playerId);
    if (existing !== undefined) {
      // a reload in the air: they stand where they last stood on the ground, not on the rock they were flying over
      const up = existing.flying || existing.alt > 0;
      x = up ? (before?.groundX ?? existing.x) : existing.x;
      z = up ? (before?.groundZ ?? existing.z) : existing.z;
    } else if (arrival !== null) {
      x = arrival.x;
      z = arrival.z;
      // a fast-travel arrival is the arrival point itself (an edge entry never is: it stands 6.5 m inside an edge)
      if (x === land.x && z === land.z) facing = land.angle;
    } else if (row.zoneId === this.zone.id) {
      x = row.x;
      z = row.z;
    } else {
      x = land.x;
      z = land.z;
      facing = land.angle;
      fallback = true;
    }
    if (!isWalkable(this.heightfield, x, z)) {
      const snapped = nearestWalkable(this.heightfield, x, z, 8) ?? nearestWalkable(this.heightfield, land.x, land.z, 8);
      x = snapped?.[0] ?? land.x;
      z = snapped?.[1] ?? land.z;
      fallback = true;
    }

    // 4. PlayerState (reused on takeover)
    const ps = existing ?? new PlayerState();
    if (existing === undefined) {
      ps.id = playerId;
      ps.name = username;
      ps.x = x;
      ps.z = z;
      ps.angle = facing ?? (row.zoneId === this.zone.id ? row.angle : 0);
      ps.body = row.body;
      ps.guildTag = loaded.guildTag ?? '';
      ps.flair = loaded.flair;
      ps.ring = loaded.ring;
      this.state.players.set(playerId, ps);
    } else {
      // A takeover is always a NEW client (a reload or a second tab; a Colyseus reconnection never reaches onJoin),
      // and a new client counts input seqs from 1. Keeping the old socket's seq as the stale baseline froze a
      // reload inside the 20 s window until the new count caught up; the echoed seq restarts at 0 with it so the
      // client's reconciler (which ignores acks below its last one) accepts the first new ack.
      ps.seq = 0;
      if (ps.flying || ps.alt > 0) {
        ps.x = x;
        ps.z = z;
        ps.flying = false;
        ps.alt = 0;
      }
    }
    this.owner.set(playerId, client.sessionId);

    this.meterClient(client);
    // 5. view + userData; the first tick computes the cell and adds the 3×3
    const flags = flagSet(loaded.flags, loaded.badges);
    client.userData = {
      playerId,
      cell: null,
      lastSeq: 0,
      budgetMs: 0,
      creditedMs: 0,
      lastInputAt: this.now(),
      battleId: this.battles.ofPlayer(playerId)?.id ?? null,
      tradeId: null,
      limiter: createLimiterState(),
      flags,
      // join and handover arrival alike (both land here): the gate list starts from the loaded flags
      closedGates: this.closedGatesFor(flags),
      clearedObstacles: this.clearedObstaclesFor(flags),
      badges: loaded.badges,
      inventory: loaded.inventory,
      handover: null,
      arrival,
      handoverCooldownUntil: arrival !== null ? this.now() + HANDOVER_COOLDOWN_MS : 0,
      replaced: false,
      handoverDone: false,
      moved: true,
      rejects: [],
      unknown: [],
      repel: null,
      fastTravelReadyAt: arrival !== null ? this.now() + FAST_TRAVEL_COOLDOWN_MS : 0,
      resting: null,
      mending: null,
      trail: null,
      encounterGraceM: ENCOUNTER_GRACE_M,
      wins: loaded.wins,
      spotted: null,
      sightQuietUntil: 0,
      weatherCity: row.weatherCity ?? null,
      realWeather: null,
      lead: null,
      glide: null,
      senseReadyAt: 0,
      rival: null,
      restedAt: new Set(),
      tracesReady: false,
      guildId: loaded.guildId,
      eggAskAt: 0,
      lastWord: new Map(),
      droppedAt: 0,
    };
    this.seated.set(playerId, client.userData);
    // followers: the lead walks behind the player from the first frame (other players see it through the AOI view)
    this.setLead(client.userData, ps, loaded.party);
    // R11: the join's AOI pass runs here, not on the first tick, so a chat/interact sent right after joining
    // already has a cell and an audience (a takeover client re-registers the viewer from scratch)
    this.lookAround(client, client.userData, ps);
    const { entered } = this.aoi.place(ps);
    for (const v of entered) this.clientOf(v)?.view?.add(ps);
    this.metrics.aoiAdds += entered.length;
    this.metrics.players = this.state.players.size;

    // §30.9.1: the first room join of a UTC day grants the daily login (once per day, shared with POST /auth/login);
    // the flag cache loaded above already says whether today's grant happened, so a same-day join costs nothing
    const daily = client.userData.flags.has(`${STREAK_LAST_PREFIX}${dayKey(this.now())}`) ? this.dailyJustGranted(playerId).catch(() => null) : this.grantDailyLogin(client, playerId);
    // Phase C3: the first join of this zone (fresh join or handover arrival) writes `visited:<zone>` (world map, fast travel)
    if (!client.userData.flags.has(visitedFlag(this.zone.id))) void this.markVisited(client, playerId);

    // P3: a reload mid-battle rejoins this room; the client gets the live battle back without asking
    const live = this.battles.ofPlayer(playerId);
    if (live !== null) {
      const resync = this.battles.resync(playerId, live.id);
      if (resync !== null) this.sendMsg(client, resync);
    }

    // a tab left open over a release: a word, once its scene has had time to listen
    if (options.oldTab === true) this.clock.setTimeout(() => this.sendTo(playerId, { type: 'toast', level: 'info', text: OLD_TAB_TEXT }), OLD_TAB_AFTER_MS);

    // 7. position write only for the fallback branches (handover writes are the ack's job)
    if (fallback && arrival === null) {
      await deps.repos.db.transaction((tx) => deps.repos.players.setPosition(tx, playerId, this.zone.id, x, z, ps.angle));
    }
    // verified speedruns: the play clock runs while a room holds the player (a handover keeps the running clock)
    await deps.repos.db.transaction((tx) => deps.repos.runs.start(tx, playerId, new Date(deps.clock()))).catch((e: unknown) => deps.log.error({ err: e, playerId }, 'play clock start failed'));
    // weather from real life: the city's weather (the cached answer at once, else one lookup)
    void this.refreshRealWeather(client);
    // what happened without them: the day's reward, their ghost, their fire, their camp
    void this.welcomeBack(client, playerId, daily);
    // a new page or a second one knows nothing of a wire, a lantern or iron on the anvil (a connection that comes back does, and keeps them)
    if (existing !== undefined) for (const w of [this.ringForge, this.nightLine, this.homeward]) w?.quit(playerId);
    // traces: the fires and flowers of this zone
    void this.loadTraces(client, playerId);
    this.guildLook?.forget(playerId);
    if (loaded.guildId !== null) void this.lookAtGuilds(true);
    void this.loadTrail(client);
    // a recurring rival: now and then, on a route, the rival is here (it shows itself after a walk)
    void this.armRival(client).catch((e: unknown) => deps.log.warn({ err: e, playerId }, 'rival arm failed'));
    // breeding: the eggs the player carries count the steps walked here
    void this.eggs.load(playerId).catch((e: unknown) => deps.log.warn({ err: e, playerId }, 'egg load failed'));
    // the battle tower: a stored run (a restart, a dropped socket) comes back between fights
    void this.tower.resume(playerId).catch((e: unknown) => deps.log.warn({ err: e, playerId }, 'tower resume failed'));
  }

  override onDrop(client: ZoneClient, code?: number): void {
    const ud = client.userData;
    if (ud === undefined || ud.replaced || ud.closed === true || ud.handoverDone || code === CLOSE_CODES.replaced || code === CLOSE_CODES.handoverComplete || code === CLOSE_CODES.kicked) return;
    // 2. keep the avatar for 20 s; Colyseus calls onLeave when the reconnection fails
    const kept = this.allowReconnection(client, RECONNECT_S);
    kept.catch(() => undefined);
    this.held.keep(ud.playerId, kept as unknown as Reconnection);
    ud.droppedAt = this.now();
    const ps = this.state.players.get(ud.playerId);
    if (ps !== undefined) ps.moving = false;
  }

  /**
   * Back within `RECONNECT_S`, on a new connection with the same `userData`. The room went on without them and what it said was said to nobody, some of
   * it before the drop was noticed: they see who is near now, and hear where their battle, raid or trade stands, or how it ended.
   */
  override onReconnect(client: ZoneClient): void {
    const ud = client.userData;
    if (ud === undefined) return;
    const { playerId } = ud;
    const ps = this.state.players.get(playerId);
    // a rejoin took the seat while this socket was away: it may not act beside the new one
    if (ps === undefined || ud.replaced || ud.closed === true || this.owner.get(playerId) !== client.sessionId) {
      ud.replaced = true;
      client.leave(CLOSE_CODES.replaced);
      return;
    }
    this.meterClient(client);
    // healed for a bed elsewhere, and then the way there was cut off: they stay where they stand
    if (ud.mending === null && ud.handover === null) ud.resting = null;
    client.view?.dispose();
    this.lookAround(client, ud, ps);
    /** what they were told since the line went quiet, or null: a client that did hear it lets it pass */
    const missed = (what: 'battleEnd' | 'tradeUpdate' | 'towerState'): ServerMessage | null => {
      const w = ud.lastWord.get(what);
      return w !== undefined && w.at >= ud.droppedAt - QUIET_LINE_MS ? w.msg : null;
    };
    const battle = this.battles.ofPlayer(playerId);
    const fight = battle !== null ? this.battles.resync(playerId, battle.id) : (this.raid?.resyncFor(playerId) ?? null);
    const end = missed('battleEnd');
    if (fight !== null) this.sendMsg(client, fight);
    // (a raid's end the client reads from the raid itself)
    else if (end?.type === 'battleEnd' && end.battleId !== this.raid?.id) this.sendMsg(client, end);
    for (const m of [missed('tradeUpdate'), missed('towerState')]) if (m !== null) this.sendMsg(client, m);
    void this.refreshLead(playerId);
    void this.loadTrail(client);
  }

  /** What the client sees from here on: itself and everybody in the 3x3 round it. */
  private lookAround(client: ZoneClient, ud: ZoneUserData, ps: PlayerState): void {
    const view = new StateView();
    client.view = view;
    view.add(ps);
    this.aoi.removeViewer(ud.playerId);
    const cell = cellOf(ps.x, ps.z);
    const { show } = this.aoi.moveViewer(ud.playerId, null, cell);
    for (const e of show) view.add(e);
    ud.cell = cell;
    this.metrics.aoiAdds += show.length;
  }

  override async onLeave(client: ZoneClient, _code?: number): Promise<void> {
    this.traffic.delete(client.sessionId);
    const ud = client.userData;
    if (ud === undefined) return;
    const deps = this.deps;
    if (client.auth?.ip != null) deps.presenceStore.ipLeave(client.auth.ip);
    // a newer socket owns the avatar: drop only this client's view
    if (ud.replaced || this.owner.get(ud.playerId) !== client.sessionId) {
      client.view?.dispose();
      return;
    }
    const gone = this.removePlayer(client);
    ZoneRoom.leaving.add(gone);
    await gone.finally(() => ZoneRoom.leaving.delete(gone));
  }

  /** §30.2.2 step 3 — remove. */
  private async removePlayer(client: ZoneClient): Promise<void> {
    const deps = this.deps;
    const ud = client.userData!;
    const playerId = ud.playerId;
    const ps = this.state.players.get(playerId);
    await this.battles.forfeitIfActive(playerId, 'disconnect').catch((e: unknown) => deps.log.error({ err: e }, 'forfeitIfActive failed'));
    // after a defeat: the team is being healed, and where they wake is not known before that is written
    await ud.mending;
    // breeding: the metres walked here are written before the player goes
    await this.eggs.drop(playerId).catch((e: unknown) => deps.log.error({ err: e }, 'egg drop failed'));
    await this.road.drop(playerId);
    this.fireside.drop(playerId);
    this.ringForge?.drop(playerId);
    this.nightLine?.drop(playerId);
    this.homeward?.drop(playerId);
    this.guildLook?.forget(playerId);
    // Phase D14: leaving mid-fight or walking out of the zone ends a tower run (current 0, best kept); a drop between
    // fights keeps it stored for the next join (TowerSessions.resume)
    await this.tower.onLeave(playerId, ud.handoverDone || ud.handover !== null).catch((e: unknown) => deps.log.error({ err: e }, 'tower onLeave failed'));
    // they came back while this was being written down: the avatar is the new client's
    if (this.owner.get(playerId) !== client.sessionId) {
      client.view?.dispose();
      return;
    }
    this.endScene(playerId);
    this.trades.cancelFor(playerId);
    this.raid?.leave(playerId);
    for (const c of this.challenges.dropFor(playerId)) {
      const otherId = c.fromId === playerId ? c.toId : c.fromId;
      const other = this.clientOf(otherId);
      if (other !== undefined) this.sendMsg(other, { type: 'challengeResult', targetId: c.fromId === otherId ? c.toId : c.fromId, result: 'unavailable' });
    }
    if (ps !== undefined) {
      for (const viewerId of this.aoi.removeEntity(ps)) this.clientOf(viewerId)?.view?.remove(ps);
      this.aoi.removeViewer(playerId);
      this.state.players.delete(playerId);
    }
    this.owner.delete(playerId);
    this.seated.delete(playerId);
    this.emoteSetAt.delete(playerId);
    client.view?.dispose();
    deps.presenceMirror.leave(playerId, this.roomId);
    this.unsubscribePlayer(playerId);
    this.metrics.players = this.state.players.size;
    // one position write with the last authoritative pose — unless a handover moved the row's owner
    // (or they walked in through another room of the world, by a reload: that room has them now)
    const now = deps.presenceStore.get(playerId);
    const movedAway = ud.handoverDone || (ud.handover !== null && now?.roomId !== this.roomId) || (now !== null && now.roomId !== this.roomId && now.arena !== true && now.dream !== true);
    // Phase D13: a real leave (not a crossing) drops the queue entry and stops a ranked match waiting here
    if (!movedAway) {
      void deps.matchQueue.leave(playerId).catch((e: unknown) => deps.log.warn({ err: e, playerId }, 'ranked queue leave failed'));
      // arena PvP: leaving the world for good (not for an arena room: matched players are already out of the queue)
      const outside = deps.presenceStore.get(playerId);
      if (outside?.arena !== true && outside?.dream !== true) void deps.arena.queue.leave(playerId).catch((e: unknown) => deps.log.warn({ err: e, playerId }, 'arena queue leave failed'));
      const pending = this.rankedArena.involving(playerId);
      if (pending !== null) this.rankedArena.cancel(pending.match.matchId, playerId);
    }
    // Ewa Utopia: a trainer who left mid-flight is saved where they last stood on the ground
    const sx = ud.airborne === true && ud.groundX !== undefined ? ud.groundX : (ps?.x ?? 0);
    const sz = ud.airborne === true && ud.groundZ !== undefined ? ud.groundZ : (ps?.z ?? 0);
    // on the way to the healer: they wake there, not where they fell
    const bed = ud.resting ?? { zoneId: this.zone.id, x: sx, z: sz, angle: ps?.angle ?? 0 };
    if (ps !== undefined && !movedAway) {
      await deps.repos.db
        .transaction((tx) => deps.repos.players.setPosition(tx, playerId, bed.zoneId, bed.x, bed.z, bed.angle))
        .catch((e: unknown) => deps.log.error({ err: e, playerId }, 'leave position write failed'));
    }
    // ghost trainers: leaving the world for good (not a crossing, not an arena or a dream) leaves the party behind as a ghost here
    if (!movedAway && deps.presenceStore.get(playerId)?.arena !== true && deps.presenceStore.get(playerId)?.dream !== true) {
      const name = client.auth?.username;
      if (name !== undefined) {
        await deps.repos.db
          .transaction(async (tx) => deps.repos.ghosts.save(tx, playerId, name, this.zone.id, await deps.repos.creatures.party(tx, playerId), new Date(deps.clock()), ps === undefined ? null : { x: sx, z: sz }))
          .catch((e: unknown) => deps.log.error({ err: e, playerId }, 'ghost save failed'));
      }
      // camp bases: the camp's guard becomes the party the owner left with
      if (deps.env.CAMPS === 'on') {
        await deps.repos.db
          .transaction(async (tx) => deps.repos.camps.setGuard(tx, playerId, await deps.repos.creatures.party(tx, playerId), new Date(deps.clock())))
          .catch((e: unknown) => deps.log.error({ err: e, playerId }, 'camp guard save failed'));
      }
    }
    // verified speedruns: leaving the world stops the play clock (a crossing hands it to the next room running)
    if (!movedAway) {
      await deps.repos.db
        .transaction((tx) => deps.repos.runs.stop(tx, playerId, new Date(deps.clock())))
        .catch((e: unknown) => deps.log.error({ err: e, playerId }, 'play clock stop failed'));
    }
  }

  /** A restart is nobody's defeat: battles between trainers end undecided, and a tower run waits for the next visit. */
  override onBeforeShutdown(): void {
    this.battles?.shutdown();
    this.tower?.dispose();
    super.onBeforeShutdown();
  }

  override onDispose(): void {
    this.loop.stop();
    this.spawns?.dispose();
    this.battles?.dispose();
    this.trades?.dispose();
    this.tower?.dispose();
    this.raid = null;
    this.clock.clear();
    for (const [topic, cb] of this.subs) this.presence.unsubscribe(topic, cb);
    this.subs.length = 0;
    for (const id of [...this.dmSubs.keys()]) this.unsubscribePlayer(id);
    if (this.metrics !== undefined) this.deps.metrics.unregister(this.roomId);
  }

  // ─── metering (§30.10.2) ─────────────────────────────────────────────────────

  /**
   * Wraps the client's raw send: a frame whose protocol code (first byte & 0x1f, modifier bits masked) is
   * Protocol.ROOM_STATE_PATCH (15) is a schema patch
   * (counted with its byte length), anything else a message frame. Patch bytes are exactly what went on the wire.
   */
  private meterClient(client: ZoneClient): void {
    const t = { patchFrames: 0, patchBytes: 0, msgFrames: 0 };
    this.traffic.set(client.sessionId, t);
    const m = this.metrics;
    const raw = client.raw.bind(client);
    client.raw = ((data: Uint8Array | Buffer, ...rest: unknown[]) => {
      if (data !== undefined && data.length > 0 && (data[0]! & 0x1f) === ROOM_STATE_PATCH) {
        t.patchFrames++;
        t.patchBytes += data.length;
        m.patchFrames++;
        m.patchBytes += data.length;
      } else {
        t.msgFrames++;
      }
      return (raw as (...a: unknown[]) => unknown)(data, ...rest);
    }) as typeof client.raw;
  }

  // ─── presence channels ──────────────────────────────────────────────────────

  private async sub<T>(topic: string, cb: (m: T) => void): Promise<void> {
    this.subs.push([topic, cb as (m: never) => void]);
    await this.presence.subscribe(topic, cb);
  }

  private subscribePlayer(playerId: string): void {
    if (this.dmSubs.has(playerId)) return;
    const dm = (m: DmPush): void => this.sendTo(playerId, { type: 'dm', id: m.id, fromId: m.fromId, fromName: m.fromName, text: m.text, sentAt: m.sentAt });
    const arena = (m: ServerMessage): void => this.sendTo(playerId, m);
    // weather from real life: POST /weather/city publishes the new city here
    const weather = (city: WeatherCity | null): void => {
      const c = this.clientOf(playerId);
      if (c?.userData === undefined) return;
      c.userData.weatherCity = city;
      c.userData.realWeather = null;
      this.sendMsg(c, { type: 'realWeather', kind: null });
      void this.refreshRealWeather(c);
    };
    this.dmSubs.set(playerId, { dm, arena, weather });
    void this.presence.subscribe(`ewa:dm:${playerId}`, dm);
    void this.presence.subscribe(arenaTopic(playerId), arena);
    void this.presence.subscribe(weatherTopic(playerId), weather);
    void this.loadBlockPeers(playerId);
  }

  private async loadBlockPeers(playerId: string): Promise<void> {
    try {
      const ids = await this.deps.repos.db.transaction((tx) => this.deps.repos.social.blockPeers(tx, playerId));
      if (this.dmSubs.has(playerId)) this.blockPeers.set(playerId, new Set(ids));
    } catch (e) {
      this.deps.log.warn({ err: e, playerId }, 'block list load failed');
    }
  }

  /** `POST /social/block` · `/unblock`: both players' sets, wherever they are in this room. */
  private onBlocks(m: BlocksPush): void {
    for (const [a, b] of [[m.blockerId, m.blockedId], [m.blockedId, m.blockerId]] as const) {
      const set = this.blockPeers.get(a);
      if (set === undefined) continue;
      if (m.on) set.add(b);
      else set.delete(b);
    }
    // a block takes back a pending challenge and ends a trade between them
    if (m.on) {
      this.waves.forget(m.blockerId, m.blockedId);
      this.challenges.consume(m.blockerId, m.blockedId, this.now());
      this.challenges.consume(m.blockedId, m.blockerId, this.now());
      this.trades.endBetween(m.blockerId, m.blockedId);
    }
  }

  /** Whether either player blocked the other (talking to other players). */
  private blockedBetween(a: string, b: string): boolean {
    return this.blockPeers.get(a)?.has(b) === true || this.blockPeers.get(b)?.has(a) === true;
  }

  private unsubscribePlayer(playerId: string): void {
    const cb = this.dmSubs.get(playerId);
    if (cb === undefined) return;
    this.dmSubs.delete(playerId);
    this.presence.unsubscribe(`ewa:dm:${playerId}`, cb.dm);
    this.presence.unsubscribe(arenaTopic(playerId), cb.arena);
    this.presence.unsubscribe(weatherTopic(playerId), cb.weather);
    this.blockPeers.delete(playerId);
  }

  /** The trainer's own trail of the season's roamer (SPEC §3.32), read on joining and after every fight with it; the client lays it out. */
  private async loadTrail(client: ZoneClient): Promise<void> {
    const ud = client.userData;
    if (ud === undefined || this.deps.env.ROAMING_ENCOUNTERS !== 'on') return;
    try {
      const deps = this.deps;
      const t = await deps.repos.db.transaction((tx) => readTrail(tx, deps.repos, ud.playerId, ud.badges, this.now()));
      if (client.userData === undefined) return;
      ud.trail = t;
      if (t !== null) this.sendMsg(client, trailMsg(t));
    } catch (e) {
      this.deps.log.warn({ err: e, playerId: ud.playerId }, 'roamer trail read failed');
    }
  }

  /** `interact { kind: 'trail' }`: the next track is read, or the roamer at the end of them met. */
  private async onTrail(client: ZoneClient, ud: ZoneUserData, ps: PlayerState, targetId: string): Promise<void> {
    const deps = this.deps;
    if (ud.trail === null || trailTarget(ud.trail, ud.playerId, this.zone.id, targetId) === null) return this.sendMsg(client, { type: 'error', code: 'notFound', detail: null });
    // the save decides, not what the room remembers: a fight may have ended the trail, or sent it on, a moment ago
    const now = this.now();
    const { t, target, near } = await deps.repos.db.transaction(async (tx) => {
      await deps.repos.players.lock(tx, ud.playerId);
      const t = await readTrail(tx, deps.repos, ud.playerId, ud.badges, now);
      const target = t === null ? null : trailTarget(t, ud.playerId, this.zone.id, targetId);
      const near = target !== null && this.near(ps, target.at.x, target.at.z, ROAMER_TRAIL.reachM + 1);
      if (t === null || target === null || target.track === null || !near) return { t, target, near };
      const next = { ...t, found: target.track + 1 };
      await deps.repos.champion.setTrail(tx, ud.playerId, t.season, next, new Date(now));
      return { t: next, target, near };
    });
    if (client.userData === undefined) return;
    ud.trail = t;
    if (t === null || target === null) {
      if (t !== null) this.sendMsg(client, trailMsg(t));
      return this.sendMsg(client, { type: 'error', code: 'notFound', detail: null });
    }
    if (!near) return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'tooFar' });
    if (target.track !== null) return this.sendMsg(client, trailMsg(t));
    ud.battleId = 'pending';
    ps.moving = false;
    try {
      const res = await this.battles.startWild({ playerId: ud.playerId, sessionId: client.sessionId }, roamerSpawn(t, this.zone.id, target.at, deps.content, this.now()), { x: ps.x, z: ps.z });
      if (!res.ok) this.sendMsg(client, { type: 'error', code: res.code, detail: res.detail });
    } finally {
      if (ud.battleId === 'pending') ud.battleId = null;
    }
  }

  /** After a fight with the roamer: where its tracks go on now, told in one line. */
  private async trailMoved(client: ZoneClient): Promise<void> {
    const before = client.userData?.trail ?? null;
    await this.loadTrail(client);
    const t = client.userData?.trail ?? null;
    if (before === null || t === null || t.leg === before.leg || t.zoneId === null) return;
    const name = this.deps.content.species(t.species).name;
    this.sendMsg(client, { type: 'toast', level: 'info', text: `${name} has run off to ${zoneById(t.zoneId).name}. ${t.hpPct < 100 ? 'It is still hurt from your battle.' : 'It will be healed again when you find it.'}` });
  }

  private async lookAtGuilds(force = false): Promise<void> {
    this.guildLook ??= new GuildLook({ repos: this.deps.repos, zoneId: this.zone.id, send: (id, m) => { const c = this.clientOf(id); if (c === undefined) return false; this.sendMsg(c, m); return true; } });
    const here = new Map<string, string>();
    for (const c of this.clients as unknown as ZoneClient[]) if (c.userData?.guildId != null) here.set(c.userData.playerId, c.userData.guildId);
    await this.guildLook.look(this.now(), here, force).catch((e: unknown) => this.deps.log.warn({ err: e }, 'guild look failed'));
  }

  /** Honor shapes the world: the zone's shadow level this season (state.shadow, written only when it changes). */
  private async readShadow(now: number): Promise<void> {
    this.shadowReading = true;
    try {
      const deps = this.deps;
      const season = seasonAt(now).number;
      const t = await deps.repos.db.transaction((tx) => deps.repos.worldHonor.of(tx, season, this.zone.id));
      const level = shadowLevel(t.light, t.shadow);
      if (this.state.shadow !== level) this.state.shadow = level;
      // ghost trainers: this zone's recent ghosts
      this.ghosts = await deps.repos.db.transaction((tx) => deps.repos.ghosts.recent(tx, this.zone.id, new Date(now - GHOST_DAYS * 86_400_000), GHOSTS_PER_ZONE));
      await this.readTraces(now);
      // the bounty board: its upkeep (expired posts refunded, the game's bounties on schedule) and which ghosts are wanted
      if (deps.env.BOUNTIES !== 'off') {
        await boardUpkeep(deps.repos, now, deps.log);
        const ids = this.ghosts.map((g) => g.playerId);
        this.wanted = await deps.repos.db.transaction((tx) => deps.repos.bounties.wanted(tx, ids, new Date(now)));
      }
      // a living ecosystem: this week's table (pressure, the season's migrants, the honor tilt), on the same minute
      if (deps.env.ECOSYSTEM === 'on') await this.readEcosystem(now);
    } catch (e) {
      this.deps.log.warn({ err: e }, 'shadow read failed');
    } finally {
      this.shadowReading = false;
    }
  }

  /** A living ecosystem: re-reads the zone's week and hands its table to the rolls (logged when the weights move). */
  async readEcosystem(now: number): Promise<void> {
    if (this.zone.encounterTable === null) return;
    const deps = this.deps;
    const e = await deps.repos.db.transaction((tx) => readEcosystem(deps.repos, tx, this.zone.id, now));
    const weights = (x: Ecosystem | null): string => (x === null ? '' : x.table.slots.map((s) => `${s.species}:${s.weight.toFixed(3)}`).join(','));
    if (weights(e) !== weights(this.eco) && e !== null) {
      const moved = e.species.filter((s) => Math.abs(s.factor - 1) > 0.01).map((s) => `${s.speciesId} x${s.factor.toFixed(2)}${s.cause !== null ? ` (${s.cause})` : ''}`);
      deps.log.info({ zoneId: this.zone.id, takes: e.takes, judged: e.judged, migrantsIn: e.migrantsIn.map((m) => m.species), moved }, 'ecosystem: encounter weights changed');
    }
    this.eco = e;
    this.spawns?.setTable(e?.table ?? encounterTableFor(this.zone.id));
  }

  /** The table this zone rolls its wild creatures on now: this week's ecosystem table, else the authored one. */
  wildTable(): EncounterTable | null {
    return this.eco?.table ?? encounterTableFor(this.zone.id);
  }

  /** Weather from real life: the player's city's weather (one lookup when the cache has none), sent when it changes. */
  private async refreshRealWeather(client: ZoneClient): Promise<void> {
    const ud = client.userData;
    if (ud === undefined || ud.weatherCity === null) return;
    const city = ud.weatherCity;
    const kind = await this.deps.realWeather.lookup(city).catch(() => null);
    if (client.userData !== ud || ud.weatherCity !== city || kind === null || kind === ud.realWeather) return;
    ud.realWeather = kind;
    this.sendMsg(client, { type: 'realWeather', kind });
  }

  private dailyText(streak: number): string {
    const r = streakReward(streak);
    const items = Object.entries(r.items).map(([id, n]) => `${this.itemName(id)} ×${n}`);
    return `Day ${streak}: ${[`${r.money.toLocaleString('en-US')} money`, ...items].join(', ')}. It is in your bag.`;
  }

  /** The reward the login itself granted a moment ago (`POST /auth/login`): told here, where the player can read it, once a day. */
  private async dailyJustGranted(playerId: string): Promise<string | null> {
    const today = dayKey(this.now());
    if (dailyTold.get(playerId) === today) return null;
    const { at, flags } = await this.deps.repos.db.transaction(async (tx) => ({
      at: await this.deps.repos.progress.flagSetAt(tx, playerId, `${STREAK_LAST_PREFIX}${today}`),
      flags: await this.deps.repos.progress.flags(tx, playerId),
    }));
    if (at === null || this.now() - at.getTime() > DAILY_TELL_MS) return null;
    dailyTold.set(playerId, today);
    const streak = streakFromFlags(flags);
    // the very first day has enough to say
    return streak > 1 ? this.dailyText(streak) : null;
  }

  private async grantDailyLogin(client: ZoneClient, playerId: string): Promise<string | null> {
    const deps = this.deps;
    const g = await deps.repos.db.transaction((tx) => dailyLogin(tx, deps.repos, playerId, this.now())).catch((e: unknown) => {
      deps.log.warn({ err: e, playerId }, 'daily login grant failed');
      return null;
    });
    if (g === null || client.userData === undefined) return null;
    dailyTold.set(playerId, dayKey(this.now()));
    for (const [item, qty] of Object.entries(g.inventory)) client.userData.inventory[item] = qty;
    this.applyFlags(client.userData, g.flags);
    this.sendMsg(client, { type: 'inventoryDelta', items: { ...g.inventory }, money: g.money, creaturesAdded: [], creaturesRemoved: [], creaturesUpdated: [] });
    this.sendMsg(client, progressionOnly({ trainerExp: g.trainerExp, trainerLevel: g.trainerLevel, flags: [...g.flags], ...(g.questProgress.length > 0 ? { questProgress: [...g.questProgress] } : {}) }));
    return this.dailyText(g.streak);
  }

  /** Phase C3: persists `visited:<zone>` once, through `applyFlags`, and tells the client (progressionDelta). */
  private async markVisited(client: ZoneClient, playerId: string): Promise<void> {
    const deps = this.deps;
    const flag = visitedFlag(this.zone.id);
    const ok = await deps.repos.db
      .transaction((tx) => deps.repos.progress.setFlags(tx, playerId, [flag], new Date(this.now())))
      .then(() => true)
      .catch((e: unknown) => {
        deps.log.warn({ err: e, playerId, flag }, 'visited flag write failed');
        return false;
      });
    if (!ok || client.userData === undefined || client.userData.flags.has(flag)) return;
    this.applyFlags(client.userData, [flag]);
    this.sendMsg(client, progressionOnly({ flags: [flag] }));
  }

  /** The first of the party that can still fight, or null. */
  private async leadOf(playerId: string): Promise<CreatureInstance | null> {
    const deps = this.deps;
    const party = await deps.repos.db.transaction((tx) => deps.repos.creatures.party(tx, playerId));
    return party.find((c) => c.hp > 0) ?? null;
  }

  private async leadLevel(playerId: string): Promise<number> {
    return (await this.leadOf(playerId))?.level ?? 0;
  }

  /**
   * §30.6.3 escape rope: authoritative teleport to the zone's arrival point (content `arrivalPoint`; on a route — the
   * only place the rope works — that is its spawn), snapped, not during a battle.
   */
  private onTeleport(playerId: string): void {
    const ud = this.udOf(playerId);
    const ps = this.state.players.get(playerId);
    if (ud === undefined || ps === undefined || ud.battleId !== null) return;
    const land = arrivalPoint(this.zone.id);
    const p = isWalkable(this.heightfield, land.x, land.z) ? ([land.x, land.z] as const) : nearestWalkable(this.heightfield, land.x, land.z, 8);
    if (p === null) return;
    this.setDown(ud, ps);
    ps.x = p[0];
    ps.z = p[1];
    ps.angle = land.angle;
    ps.moving = false;
    ud.moved = true;
    ud.handoverCooldownUntil = this.now() + HANDOVER_COOLDOWN_MS;
  }

  /**
   * NPC talk: the villager the player is talking to starts a battle (`battle` tool, POST /npc/act). The NPC must be
   * one of this zone's (outdoors or in an interior); the battle forms where the player stands (a hall's arena inside
   * one). A refusal (no usable party) reaches the client as an error.
   */
  private async onNpcBattle(playerId: string, npcId: string): Promise<void> {
    const c = this.clientOf(playerId);
    const ud = c?.userData;
    const ps = this.state.players.get(playerId);
    if (c === undefined || ud === undefined || ps === undefined || ud.battleId !== null || ud.tradeId !== null) return;
    if (!this.zone.npcs.some((n) => n.id === npcId) && !interiorNpcs(this.zone.id).some((n) => n.id === npcId)) return;
    try {
      const res = await this.battles.startVillager({ playerId, sessionId: c.sessionId }, npcId, this.battleAt(ps.x, ps.z), `${this.deps.worldSeed}:villager:${npcId}`);
      if (!res.ok) this.sendMsg(c, { type: 'error', code: res.code, detail: res.detail });
    } catch (e) {
      this.deps.log.error({ err: e, playerId, npcId }, 'villager battle failed');
    }
  }

  /** §30.5 `PlayerState.body/guildTag/flair` re-read after POST /profile, POST /banner or any guild change (`ewa:profile`). */
  private async onProfile(playerId: string): Promise<void> {
    const ps = this.state.players.get(playerId);
    if (ps === undefined) return;
    const deps = this.deps;
    const r = await deps.repos.db
      .transaction(async (tx) => ({ row: await deps.repos.players.byId(tx, playerId), guild: await deps.repos.social.guildOf(tx, playerId), banner: await deps.repos.banners.get(tx, playerId) }))
      .catch(() => null);
    if (r?.row == null) return;
    ps.body = r.row.body;
    ps.guildTag = r.guild?.tag ?? '';
    ps.flair = flairOf(r.banner);
    const ud = this.udOf(playerId);
    if (ud !== undefined) ud.guildId = r.guild?.id ?? null;
    void this.lookAtGuilds(true);
  }

  // ─── followers with field powers (SPEC §3.18) ────────────────────────────────

  /** Followers: the lead as the party now has it, written to the player's state only when it changed. */
  private setLead(ud: ZoneUserData, ps: PlayerState, party: readonly CreatureInstance[]): void {
    const lead = fieldLeadOf(party, (id) => {
      try {
        return this.deps.content.species(id);
      } catch (_e) {
        return null;
      }
    });
    ud.lead = lead;
    // the bells of Skyrend: on the borrowed bird, that is what everybody sees under them
    const lent = ud.round != null && ud.round.species !== lead?.speciesId ? ud.round.species : null;
    const species = lent ?? lead?.speciesId ?? '';
    const flags = lent !== null ? 0 : (lead?.flags ?? 0);
    if (ps.lead !== species) ps.lead = species;
    if (ps.leadFlags !== flags) ps.leadFlags = flags;
  }

  /** Followers: re-reads the party (a battle, a trade, a REST change) and updates the lead; returns it. */
  private async refreshLead(playerId: string): Promise<FieldLead | null> {
    const deps = this.deps;
    const party = await deps.repos.db.transaction((t) => deps.repos.creatures.party(t, playerId)).catch(() => null);
    const ud = this.udOf(playerId);
    const ps = this.state.players.get(playerId);
    if (party === null || ud === undefined || ps === undefined) return ud?.lead ?? null;
    this.setLead(ud, ps, party);
    return ud.lead;
  }

  private hauntCache: readonly PlanEllipse[] | null = null;
  /** The zone's tall-grass patches the ghosts haunt (content's plan, whatever WILD_ENCOUNTERS says). */
  private hauntPatches(): readonly PlanEllipse[] {
    if (this.hauntCache === null) this.hauntCache = this.zone.encounterTable === null ? [] : zonePlan(this.zone.id).grassPatches;
    return this.hauntCache;
  }

  /**
   * Followers `fieldPower { power, targetId }`: the lead's power on a spot. Refused (a toast + `error notAllowed`) with
   * FIELD_POWERS off, busy, indoors, without a lead of the power's type (read fresh), out of range, a bramble already
   * burnt, a camp dug or a spot dived today, the sense resting. A burn, dig or dive writes its flag and the find in one
   * transaction, then the same deltas as a ground item and a `fieldPower` message the client plays.
   */
  private async onFieldPower(client: ZoneClient, m: ClientPayload<'fieldPower'>): Promise<void> {
    const deps = this.deps;
    const ud = client.userData!;
    const ps = this.state.players.get(ud.playerId);
    if (ps === undefined) return;
    const refuse = (why: FieldPowerRefusal): void => {
      this.sendMsg(client, { type: 'toast', level: 'info', text: fieldRefusalText(why, m.power) });
      this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: why });
    };
    if (deps.env.FIELD_POWERS !== 'on') return refuse('powersOff');
    if (ud.battleId !== null || ud.tradeId !== null || ud.spotted !== null || ud.glide !== null) return this.sendMsg(client, { type: 'error', code: 'busy', detail: 'inBattle' });
    if (interiorAt(this.zone.id, ps.x, ps.z) !== null) return refuse('powerIndoors');
    const lead = await this.refreshLead(ud.playerId);
    if (!leadCan(lead, POWER_OF_ACTION[m.power])) return refuse('noPower');
    const now = this.now();
    if (m.power === 'sense') {
      if (now < ud.senseReadyAt) return refuse('senseResting');
      ud.senseReadyAt = now + HAUNT.cooldownMs;
      const ghosts = senseGhosts(this.ghosts, this.wanted, ud.playerId, this.zone.id, this.hauntPatches(), ps.x, ps.z, now);
      this.sendMsg(client, { type: 'fieldPower', power: 'sense', spotId: '', x: ps.x, z: ps.z, item: null, qty: 0, ghosts });
      const wanted = ghosts.filter((g) => g.wanted).length;
      const text =
        ghosts.length === 0
          ? 'Your lead reaches out. No ghost trainer walks near here now.'
          : `Your lead senses ${ghosts.length} ghost trainer${ghosts.length === 1 ? '' : 's'} nearby${wanted > 0 ? `, ${wanted} of them wanted` : ''}.`;
      this.sendMsg(client, { type: 'toast', level: 'info', text });
      return;
    }
    const power = m.power;
    const spot = (power === 'burn' ? bramblesFor(this.zone.id) : power === 'dig' ? digSpotsFor(this.zone.id) : diveSpotsFor(this.zone.id)).find((s) => s.id === m.targetId);
    if (spot === undefined) return refuse('noSpot');
    if (!this.near(ps, spot.x, spot.z, FIELD_INTERACT_M[power])) return refuse('spotFar');
    if (power === 'dive' && !onOpenWater(this.heightfield, ps.x, ps.z)) return refuse('spotFar');
    const flag = power === 'burn' ? brambleFlag(this.zone.id, spot.id) : power === 'dig' ? digFlag(this.zone.id, spot.id) : diveFlag(this.zone.id, spot.id);
    if (power === 'burn' && ud.flags.has(flag)) return refuse('burnt');
    const cache = power === 'burn' ? bramblesFor(this.zone.id).find((b) => b.id === spot.id)?.item : undefined;
    const find = cache ?? fieldLoot(power === 'dig' ? DIG_LOOT : DIVE_LOOT, `${ud.playerId}:${this.zone.id}:${spot.id}:${fieldDayKey(now)}`);
    const r = await deps.repos.db.transaction(async (t) => {
      await deps.repos.players.lock(t, ud.playerId);
      const setAt = await deps.repos.progress.flagSetAt(t, ud.playerId, flag);
      if (power === 'burn' ? setAt !== null : !fieldSpotReady(setAt?.getTime() ?? null, now)) return null;
      // a camp or a spot re-arms each UTC day: the flag's set time is when it was last used
      if (setAt !== null) await deps.repos.progress.clearFlags(t, ud.playerId, [flag]);
      await deps.repos.progress.setFlags(t, ud.playerId, [flag], new Date(now));
      return { have: await deps.repos.inventory.add(t, ud.playerId, find.item, find.qty), work: await advanceQuests(t, deps.repos, ud.playerId, [{ kind: 'find' }], now) };
    });
    if (r === null) return refuse(power === 'burn' ? 'burnt' : 'usedToday');
    this.applyFlags(ud, [flag]);
    ud.inventory[find.item] = r.have;
    this.sendMsg(client, { type: 'inventoryDelta', items: { [find.item]: r.have }, money: null, creaturesAdded: [], creaturesRemoved: [], creaturesUpdated: [] });
    this.sendMsg(client, progressionOnly({ flags: [flag], ...(r.work.length > 0 ? { questProgress: r.work } : {}) }));
    this.sendMsg(client, { type: 'fieldPower', power, spotId: spot.id, x: spot.x, z: spot.z, item: find.item, qty: find.qty, ghosts: [] });
    const what = `${this.itemName(find.item)}${find.qty > 1 ? ` x${find.qty}` : ''}`;
    const text =
      power === 'burn'
        ? `The brambles burn away. Hidden inside: ${what}.`
        : power === 'dig'
          ? `Your lead digs by the campfire and turns up ${what}.`
          : `Your lead dives into the dark water and brings up ${what}.`;
    this.sendMsg(client, { type: 'toast', level: 'success', text });
  }

  // ─── messaging ──────────────────────────────────────────────────────────────

  sendMsg(client: ZoneClient, msg: ServerMessage): void {
    this.metrics.msgsOut += 1;
    client.send(msg.type as never, msg as never);
    // followers: a battle, trade, raid or hatch changed the party; the lead walking behind may have changed
    if (msg.type === 'inventoryDelta' && (msg.creaturesAdded.length > 0 || msg.creaturesRemoved.length > 0 || msg.creaturesUpdated.length > 0)) {
      const id = client.userData?.playerId;
      if (id !== undefined) void this.refreshLead(id);
    }
  }

  private sendTo(playerId: string, msg: ServerMessage): void {
    // the last word on a battle, a trade and a climb: whoever loses the connection just then hears it when they are back (`onReconnect`)
    if (msg.type === 'battleEnd' || msg.type === 'tradeUpdate' || msg.type === 'towerState') this.udOf(playerId)?.lastWord.set(msg.type, { at: this.now(), msg });
    const c = this.clientOf(playerId);
    if (c !== undefined) this.sendMsg(c, msg);
  }

  /** What this room knows of each trainer in it, by id. It is the client's own `userData`, and it stays while their connection is away (`RECONNECT_S`). */
  private readonly seated = new Map<string, ZoneUserData>();

  /** The trainer's side of things, also while their connection is away: what a fight, a raid or a trade leaves behind is written here, never through the client. */
  private udOf(playerId: string): ZoneUserData | undefined {
    return this.seated.get(playerId);
  }

  clientOf(playerId: string): ZoneClient | undefined {
    const sid = this.owner.get(playerId);
    if (sid !== undefined) {
      const c = this.clients.getById(sid);
      if (c !== undefined && c.userData !== undefined && !c.userData.replaced) return c;
    }
    return this.clients.find((c) => c.userData?.playerId === playerId && !c.userData.replaced);
  }

  private onUnknownMessage(client: ZoneClient): void {
    this.metrics.unknownMessages += 1;
    const ud = client.userData;
    if (ud === undefined) return;
    const now = this.now();
    ud.unknown = ud.unknown.filter((t) => now - t < UNKNOWN_KICK.windowMs);
    ud.unknown.push(now);
    if (ud.unknown.length >= UNKNOWN_KICK.max) this.kick(client, 'unknownMessages');
  }

  /** Phase D6: a `battleAction` for position 1 from a player in a doubles battle (its own limiter window). */
  private doublesSecondPosition(playerId: string, payload: unknown): boolean {
    if (payload === null || typeof payload !== 'object' || (payload as { pos?: unknown }).pos !== 1) return false;
    return this.battles.ofPlayer(playerId)?.state.slots === 2;
  }

  private kick(client: ZoneClient, reason: string): void {
    this.metrics.kicks += 1;
    if (client.userData !== undefined) client.userData.closed = true;
    this.deps.log.warn({ playerId: client.userData?.playerId, reason }, 'client kicked');
    client.leave(CLOSE_CODES.kicked);
  }

  private dispatch(client: ZoneClient, type: ClientMessageType, payload: unknown): void {
    const ud = client.userData;
    if (ud === undefined || ud.replaced || ud.closed === true) return;
    this.metrics.msgsIn += 1;
    const now = this.now();
    const key = type === 'battleAction' && this.doublesSecondPosition(ud.playerId, payload) ? 'battleActionPos1' : roomLimitKey(type);
    if (!allow(ud.limiter, key, now)) {
      if (shouldNotify(ud.limiter, key, now)) this.sendMsg(client, { type: 'error', code: 'rateLimited', detail: type });
      return;
    }
    const parsed = CLIENT_MESSAGES[type].safeParse(payload);
    if (!parsed.success) {
      this.sendMsg(client, { type: 'error', code: 'invalidPayload', detail: type });
      return;
    }
    const data = parsed.data as never;
    const run = (): void | Promise<void> => {
      switch (type) {
        case 'input':
          return this.onInput(client, data);
        case 'emote':
          return this.onEmote(client, data);
        case 'chat':
          return this.onChat(client, data);
        case 'interact':
          return this.onInteract(client, data);
        case 'engageSpawn':
          return this.onEngageSpawn(client, data);
        case 'throwOrb':
          return this.onThrowOrb(client, data);
        case 'leadStrike':
          return this.onLeadStrike(client, data as ClientPayload<'leadStrike'>);
        case 'updraft':
          return this.onUpdraft(client, data as ClientPayload<'updraft'>);
        case 'windRound':
          return this.onWindRound(client, data as ClientPayload<'windRound'>);
        case 'ringForge':
          return this.onRingForge(client, data as ClientPayload<'ringForge'>);
        case 'nightLine':
          return this.onNightLine(client, data as ClientPayload<'nightLine'>);
        case 'homeward':
          return this.onHomeward(client, data as ClientPayload<'homeward'>);
        case 'battleAction':
          return this.onBattleAction(client, data);
        case 'battleResync':
          return this.onBattleResync(client, data);
        case 'challenge':
          return this.onChallenge(client, data);
        case 'challengeReply':
          return this.onChallengeReply(client, data);
        case 'handoverAck':
          return this.onHandoverAck(client, data);
        case 'fastTravel':
          return this.onFastTravel(client, data);
        case 'rest':
          return this.onNeedRest(client);
        case 'fish':
          return this.onFish(client, data);
        case 'tower':
          return this.onTower(client, data);
        case 'fieldPower':
          return this.onFieldPower(client, data);
        case 'camp':
          return this.onCamp(client, data);
        case 'rankedQueue':
          return this.onRankedQueue(client, data);
        case 'sceneState':
          return this.onSceneState(client, data as ClientPayload<'sceneState'>);
        case 'tradeRequest':
          return this.onTrade(client, this.tradeRequestGuard(client, (data as ClientPayload<'tradeRequest'>).targetId) ?? this.trades.request(client.userData!.playerId, (data as ClientPayload<'tradeRequest'>).targetId));
        case 'tradeReply': {
          const m = data as ClientPayload<'tradeReply'>;
          return this.onTrade(client, this.trades.reply(client.userData!.playerId, m.tradeId, m.accept));
        }
        case 'tradeOffer': {
          const m = data as ClientPayload<'tradeOffer'>;
          return this.trades.offer(client.userData!.playerId, m.tradeId, m.creatureIds, m.money).then((e) => this.onTrade(client, e));
        }
        case 'tradeConfirm': {
          const m = data as ClientPayload<'tradeConfirm'>;
          return this.trades.confirm(client.userData!.playerId, m.tradeId, m.offerHash).then((e) => this.onTrade(client, e));
        }
        case 'tradeCancel':
          return this.onTrade(client, this.trades.cancel(client.userData!.playerId, (data as ClientPayload<'tradeCancel'>).tradeId));
        default:
          // raids (§30.4.7) are wired below when the zone has a hotspot; otherwise a clear refusal, no state change
          return this.onRaidMessage(client, type, data);
      }
    };
    const failed = (e: unknown): void => {
      if (isPersistError(e, 'InventoryOverflow')) {
        // nothing was taken: what lies here still lies here
        this.sendMsg(client, { type: 'toast', level: 'warn', text: 'You cannot carry more of those. Use a few, or sell some.' });
        return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'bagFull' });
      }
      this.deps.log.error({ err: e, type }, 'message handler failed');
      if (client.userData !== undefined) this.sendMsg(client, { type: 'error', code: 'internal', detail: null });
    };
    // one thing at a time: what reads the save, waits and then changes it is not asked twice in the same breath
    if (IN_TURN.has(type)) {
      const before = ud.busyWith ?? null;
      const gone = (): boolean => ud.replaced || ud.closed === true || this.owner.get(ud.playerId) !== client.sessionId;
      let r: void | Promise<void>;
      try {
        r = before === null ? run() : before.then(() => (gone() ? undefined : run()));
      } catch (e) {
        return failed(e);
      }
      if (!(r instanceof Promise)) return;
      const mine: Promise<void> = r.catch(failed).then(() => {
        if (ud.busyWith === mine) ud.busyWith = null;
      });
      ud.busyWith = mine;
      return;
    }
    try {
      const r = run();
      if (r instanceof Promise) r.catch(failed);
    } catch (e) {
      this.deps.log.error({ err: e, type }, 'message handler failed');
      this.sendMsg(client, { type: 'error', code: 'internal', detail: null });
    }
  }

  // ─── input / emote / chat ───────────────────────────────────────────────────

  /** Ewa Utopia: this zone's trails (content `onTrail`), bound once for the movement check. */
  private readonly trail = (x: number, z: number): boolean => onTrail(this.zone.id, x, z);

  private onInput(client: ZoneClient, input: ClientPayload<'input'>): void {
    const ud = client.userData!;
    const ps = this.state.players.get(ud.playerId);
    if (this.lastTickAt !== null) creditOnInput(ud, this.now() - this.lastTickAt);
    if (ps === undefined) return;
    // a cutscene holds the player: a step still in flight is acked with the pose it had, and counts for nothing
    if (this.inScene(ud.playerId)) {
      if (input.seq > ud.lastSeq) ps.seq = ud.lastSeq = input.seq;
      ps.moving = false;
      return;
    }
    // Phase D11: the bike cap needs the bicycle and an outdoor start (halls are interiors)
    const canBike = input.bike === true && (ud.inventory[BIKE_ITEM] ?? 0) > 0 && interiorAt(this.zone.id, ps.x, ps.z) === null;
    // Ewa Utopia: a rideable lead carries its trainer over the wild zone's land; the bicycle keeps its speed on its trails
    const canRide = input.ride === true && this.zone.kind === 'wild' && ud.lead !== null && canRideSpecies(ud.lead.speciesId) && interiorAt(this.zone.id, ps.x, ps.z) === null;
    const trail = canBike && hasTrails(this.zone.id) ? this.trail : undefined;
    // followers: a Flying lead may glide off a cliff (FIELD_POWERS on, outdoors); a glide in flight stays its own
    const canGlide = this.deps.env.FIELD_POWERS === 'on' && (ud.glide !== null || (leadCan(ud.lead, 'glide') && interiorAt(this.zone.id, ps.x, ps.z) === null));
    // Ewa Utopia: a flyable lead takes its trainer up in the wild zone (outdoors); a flight stays inside the edge
    const half = regionMapOf(this.zone.id)?.half ?? 0;
    const canFly = this.zone.kind === 'wild' && half > 0 && ud.lead !== null && canFlySpecies(ud.lead.speciesId) && (ud.airborne === true || interiorAt(this.zone.id, ps.x, ps.z) === null);
    // the bells of Skyrend: a flight from the perch, on the lead or the borrowed bird, no faster than the wind there allows
    const round = ud.round ?? null;
    const verdict = validateInput(
      {
        x: ps.x, z: ps.z, lastSeq: ud.lastSeq, budgetMs: ud.budgetMs, inBattle: ud.battleId !== null || ud.spotted !== null || this.flying(ud), canSurf: (ud.inventory[SURF_ITEM] ?? 0) > 0,
        closedGates: ud.closedGates, clearedObstacles: ud.clearedObstacles, canBike, canRide, ...(trail !== undefined ? { trail } : {}),
        ...(canGlide ? { canGlide, glide: ud.glide, reach: reachFromSpawn(this.zone.id) } : {}),
        ...(canFly || ud.airborne === true ? { canFly, airborne: ud.airborne === true, ...(ud.flyY !== undefined ? { y: ud.flyY } : {}), flyLimit: half - FLIGHT.edgeM } : {}),
        ...(round !== null ? {
          canFly: true, airborne: ud.airborne === true, ...(ud.flyY !== undefined ? { y: ud.flyY } : {}), flyLimit: ROUND.limitM,
          flyCap: flightCap(round, input.x - ps.x, input.z - ps.z, this.now()), mayLand: this.mayLand,
        } : {}),
      },
      input,
      this.heightfield,
    );
    ud.budgetMs = verdict.budgetMs;
    if (verdict.ok) {
      ud.glide = verdict.glide;
      ud.sneaking = input.sneak === true;
      const dist = Math.hypot(verdict.x - ps.x, verdict.z - ps.z);
      if (round !== null) this.roundStep(client, round, ps, verdict.fly === true, verdict.x, verdict.y, verdict.z, input.dtMs);
      ps.x = verdict.x;
      ps.z = verdict.z;
      ps.angle = verdict.angle;
      ps.running = verdict.running;
      // Phase D8 / D11: remote avatars ride at water level / on the bicycle (written only on change)
      const surfing = onOpenWater(this.heightfield, verdict.x, verdict.z);
      if (ps.surfing !== surfing) ps.surfing = surfing;
      if (ps.biking !== verdict.bike) ps.biking = verdict.bike;
      if (ps.riding !== verdict.ride) ps.riding = verdict.ride;
      // Ewa Utopia's free flight: in the air at `y`, drawn `alt` over the ground for everyone; the ground place kept
      const flying = verdict.fly === true;
      ud.airborne = flying;
      ud.flyY = verdict.y;
      if (ps.flying !== flying) ps.flying = flying;
      const alt = flying && verdict.y !== undefined ? Math.max(0, verdict.y - sampleHeight(this.heightfield, verdict.x, verdict.z)) : 0;
      if (Math.abs(ps.alt - alt) > 0.05) ps.alt = alt;
      if (!flying) { ud.groundX = verdict.x; ud.groundZ = verdict.z; }
      ps.moving = dist > 0.001;
      ps.seq = input.seq;
      ud.lastSeq = input.seq;
      ud.lastInputAt = this.now();
      ud.moved = true;
      // breeding: carried eggs count the metres walked (not those a borrowed bird flies)
      if (round === null) this.eggs.step(ud.playerId, dist, ud.flags);
      // companions: the lead walks along outdoors
      if (dist > 0 && round === null && interiorAt(this.zone.id, verdict.x, verdict.z) === null) this.road.step(ud.playerId, ud.lead?.id ?? null, dist);
      if (ud.repel !== null) {
        ud.repel.steps -= dist;
        if (ud.repel.steps <= 0) {
          ud.repel = null;
          this.sendMsg(client, { type: 'toast', level: 'info', text: 'The repel wore off.' });
        }
      }
      // a trainer who sees the player goes first; otherwise the grass (or the water) may roll (never mid-glide)
      if (ud.glide === null && !flying && !this.checkSight(client, ud, ps) && !this.rivalStep(client, ud, ps, dist)) this.wildStep(client, ud, ps, dist);
      return;
    }
    const reason: RejectReason = verdict.reason;
    this.metrics.rejectedInputs[reason] += 1;
    if (reason === 'staleSeq') return; // dropped silently; the ack carries the real seq
    // the "ack with authoritative pose": seq echoed against the unchanged x/z; no error message
    ps.seq = input.seq;
    ud.lastSeq = input.seq;
    ps.moving = false;
    if (reason === 'speed' || reason === 'unwalkable' || reason === 'bounds') {
      const now = this.now();
      ud.rejects = ud.rejects.filter((t) => now - t < MOVE_KICK.windowMs);
      ud.rejects.push(now);
      if (ud.rejects.length >= MOVE_KICK.max) {
        const deps = this.deps;
        void deps.repos.db
          .transaction((tx) => deps.repos.audit.write(tx, { actorId: ud.playerId, action: 'movement.kick', subject: this.zone.id, detail: { count: ud.rejects.length, reason } }, new Date(now)))
          .catch(() => undefined);
        this.kick(client, 'movement');
      }
    }
  }

  private onEmote(client: ZoneClient, m: ClientPayload<'emote'>): void {
    const ps = this.state.players.get(client.userData!.playerId);
    if (ps === undefined) return;
    ps.emote = m.emote;
    this.emoteSetAt.set(ps.id, this.now());
  }

  /** §30.6.5: sanitise → censor → only viewers whose 3×3 contains the sender. Never persisted. */
  private onChat(client: ZoneClient, m: ClientPayload<'chat'>): void {
    const ps = this.state.players.get(client.userData!.playerId);
    if (ps === undefined) return;
    const clean = sanitizeChat(m.text);
    if (clean === null) return;
    const muted = this.deps.mutes.mutedUntil(ps.id);
    if (muted !== null) return this.sendMsg(client, { type: 'toast', level: 'warn', text: muteText(muted, this.now()) });
    this.deps.recentChat.said(ps.id, clean);
    const msg: ServerMessage = { type: 'chat', id: ps.id, name: ps.name, text: censor(clean) };
    for (const viewerId of this.aoi.viewersAt(ps.x, ps.z)) if (!this.blockedBetween(ps.id, viewerId)) this.sendTo(viewerId, msg);
  }

  // ─── cutscenes (sceneGuard.ts) ──────────────────────────────────────────────

  private inScene(playerId: string): boolean {
    return this.scenes.active(playerId, this.now());
  }

  /**
   * `sceneState { on, id }`: while on, nothing in the room starts on this player (a roamer's charge, the grass, a trainer's
   * sight, the rival, a challenge, a trade, a match) and their input is ignored. Refused `busy` where they are not free
   * anyway, `notAllowed sceneSpent` when the scene may not be renewed again (sceneGuard.ts).
   */
  private onSceneState(client: ZoneClient, m: ClientPayload<'sceneState'>): void {
    const ud = client.userData!;
    const ps = this.state.players.get(ud.playerId);
    if (ps === undefined) return;
    if (!m.on) {
      if (this.scenes.end(ud.playerId, m.id, this.now())) this.sceneEnded(ud.playerId);
      return;
    }
    if (ud.battleId !== null) return this.sendMsg(client, { type: 'error', code: 'busy', detail: 'inBattle' });
    if (ud.tradeId !== null) return this.sendMsg(client, { type: 'error', code: 'busy', detail: 'inTrade' });
    if (this.raid?.holds(ud.playerId) === true || this.rankedArena.involving(ud.playerId) !== null) return this.sendMsg(client, { type: 'error', code: 'busy', detail: 'inBattle' });
    this.expireScenes(this.now());
    if (this.scenes.start(ud.playerId, m.id, this.now()) === 'spent') return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'sceneSpent' });
    ps.inScene = true;
    ps.moving = false;
    this.deps.presenceMirror.setFlag(ud.playerId, 'scene', true);
  }

  /** Ends whatever scene the player is in (a battle, leaving, a new client). */
  private endScene(playerId: string): void {
    if (this.scenes.end(playerId, null, this.now())) this.sceneEnded(playerId);
  }

  private expireScenes(now: number): void {
    for (const id of this.scenes.expire(now)) this.sceneEnded(id);
  }

  private sceneEnded(playerId: string): void {
    const ps = this.state.players.get(playerId);
    if (ps !== undefined) ps.inScene = false;
    // after a crossing the presence entry is the next room's, with a scene of its own
    if (this.deps.presenceStore.get(playerId)?.roomId === this.roomId) this.deps.presenceMirror.setFlag(playerId, 'scene', false);
    // a trainer who had seen them waited: the approach gets its whole time from here
    const spotted = this.udOf(playerId)?.spotted;
    if (spotted !== undefined && spotted !== null) spotted.at = this.now();
  }

  // ─── interact ───────────────────────────────────────────────────────────────

  private near(ps: PlayerState, x: number, z: number, range: number): boolean {
    return Math.hypot(ps.x - x, ps.z - z) <= range;
  }

  private async onInteract(client: ZoneClient, m: ClientPayload<'interact'>): Promise<void> {
    const deps = this.deps;
    const ud = client.userData!;
    const ps = this.state.players.get(ud.playerId);
    if (ps === undefined) return;
    if (ud.battleId !== null || ud.tradeId !== null) return this.sendMsg(client, { type: 'error', code: 'busy', detail: 'inBattle' });
    // a trainer saw the player: only its fight may start now, wherever it stands (the client walked it up)
    const spotted = ud.spotted !== null && !ud.spotted.checking && m.kind === 'npc' && ud.spotted.trainerId === m.targetId;
    if (ud.spotted !== null && !spotted) return this.sendMsg(client, { type: 'error', code: 'busy', detail: 'spotted' });
    if (spotted) return this.startSpotted(client, ud, ps, m.targetId);
    if (m.kind === 'fire') return this.onRest(client, ud, ps, m.targetId);
    if (m.kind === 'camp') return this.onSitDown(client, ud, ps, m.targetId);
    if (m.kind === 'pet') return this.onPet(ud, ps, m.targetId);
    if (m.kind === 'picture') return this.onPicture(ud, m.targetId);
    if (m.kind === 'trail') return this.onTrail(client, ud, ps, m.targetId);
    if (m.kind === 'wave') return this.onWave(client, ud, ps, m.targetId);
    if (m.kind === 'call') return this.onCallGuild(client, ud, ps);
    if (m.kind === 'healer' || m.kind === 'shop') return; // no-ops over the room (POST /heal, GET /shop/:zoneId)
    if (m.kind === 'npc' && m.targetId.startsWith('tale:')) return this.onTale(client, ud, ps, m.targetId);
    if (m.kind === 'npc' && m.targetId.startsWith(RECOLOUR_PREFIX)) return this.onColour(client, ud, ps, m.targetId);
    const target = findTarget(this.zone, m.kind, m.targetId, ud.flags);
    const cell = ud.cell ?? cellOf(ps.x, ps.z);
    let tx = target?.x ?? 0;
    let tz = target?.z ?? 0;
    if (target?.kind === 'static') {
      const snapped = nearestWalkable(this.heightfield, tx, tz, 8);
      if (snapped !== null) [tx, tz] = snapped;
    }
    // AOI membership first: a target outside the 3×3 is notFound (same as a non-existent id)
    if (target === null || !this.inCellRange(cell, tx, tz)) return this.sendMsg(client, { type: 'error', code: 'notFound', detail: null });
    if (!this.near(ps, tx, tz, rangeFor(target))) return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'tooFar' });
    // a hall's warp tile or switch is pressed from its own side only: no wall or closed gate between (HANDOFF item 6)
    if ((target.kind === 'warp' || target.kind === 'switch') && interiorAt(this.zone.id, tx, tz) !== null && !clearReach(this.heightfield, ps.x, ps.z, tx, tz, false, ud.closedGates, ud.clearedObstacles)) {
      return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'notReachable' });
    }
    // every NPC / static battle (story-beat battles included) forms at the hall's arena when started inside one
    const pos = this.battleAt(ps.x, ps.z);
    const seat = { playerId: ud.playerId, sessionId: client.sessionId };

    // §30.4.8: a story beat whose speaker is this npc/gym runs first; a story trainer (rule 6) fires the beat
    // whose battle names it, and nothing else
    if (target.kind === 'npc' || target.kind === 'trainer' || target.kind === 'gym') {
      const beat = beatFor(this.zone.id, ud.flags, m.targetId) ?? (target.kind === 'trainer' ? storyTrainerBeat(this.zone.id, ud.flags, target.trainer.id) : null);
      if (beat !== null) {
        this.sendMsg(client, { type: 'storyBeat', beatId: beat.id, phase: 'start' });
        if (beat.battle !== null) {
          const trainerId = beat.battle.trainerId;
          const trainer = this.zone.trainers.find((t) => t.id === trainerId);
          const res = trainer !== undefined ? await this.battles.startNpc(seat, { kind: 'trainer', trainer, rematch: false }, beat.id, pos) : await this.battles.startNpc(seat, { kind: 'league', league: leagueById(trainerId) }, beat.id, pos);
          if (!res.ok) this.sendMsg(client, { type: 'error', code: res.code, detail: res.detail });
          return;
        }
        const done = await deps.repos.db.transaction((t) => completeBeatInTx(t, deps.repos, ud.playerId, beat, new Date(this.now())));
        this.applyFlags(ud, done.flags);
        // Phase D1: a beat's `grant` (HM Surf, Old Rod…) arrives as an inventoryDelta before the progression
        if (Object.keys(done.items).length > 0) {
          for (const [item, qty] of Object.entries(done.items)) ud.inventory[item] = qty;
          this.sendMsg(client, { type: 'inventoryDelta', items: { ...done.items }, money: null, creaturesAdded: [], creaturesRemoved: [], creaturesUpdated: [] });
        }
        this.sendMsg(client, progressionOnly({ flags: [...done.flags], questProgress: done.questProgress.length > 0 ? [...done.questProgress] : null }));
        this.sendMsg(client, { type: 'storyBeat', beatId: beat.id, phase: 'complete' });
        return;
      }
    }

    switch (target.kind) {
      case 'npc': {
        // plain conversation: nothing over the wire, except talkTo quest progress — and (Phase B2) a deliverItem
        // objective naming this npc: when the bag holds `qty`, the items are spent in the SAME transaction
        const npcId = target.npc.id;
        const r = await deps.repos.db.transaction(async (t) => {
          await deps.repos.players.lock(t, ud.playerId);
          const events: QuestEvent[] = [{ kind: 'talkTo', npcId }];
          const spent: Record<string, number> = {};
          const short: { item: string; qty: number }[] = [];
          for (const d of await deliveriesFor(t, deps.repos, ud.playerId, npcId)) {
            const have = await deps.repos.inventory.qty(t, ud.playerId, d.item);
            if (have < d.qty) {
              short.push({ item: d.item, qty: d.qty });
              continue;
            }
            spent[d.item] = await deps.repos.inventory.add(t, ud.playerId, d.item, -d.qty);
            events.push({ kind: 'deliver', npcId, item: d.item, qty: d.qty });
          }
          return { touched: await advanceQuests(t, deps.repos, ud.playerId, events, this.now()), spent, short };
        });
        if (Object.keys(r.spent).length > 0) {
          for (const [item, qty] of Object.entries(r.spent)) ud.inventory[item] = qty;
          this.sendMsg(client, { type: 'inventoryDelta', items: r.spent, money: null, creaturesAdded: [], creaturesRemoved: [], creaturesUpdated: [] });
        }
        if (r.touched.length > 0) this.sendMsg(client, progressionOnly({ questProgress: r.touched }));
        const step = this.zone.id === ROUND.zoneId ? (roundTalk(npcId, ud.flags)?.sets ?? null) : null;
        if (step !== null) await this.roundFlag(client, [step], step === ROUND_FLAGS.wool ? ROUND_SCARF : null);
        const lineStep = lineTalk(npcId, ud.flags)?.sets ?? null;
        if (lineStep !== null) await this.roundFlag(client, [lineStep]);
        const homeStep = homewardTalk(npcId, ud.flags)?.sets ?? null;
        if (homeStep !== null) await this.roundFlag(client, [homeStep]);
        const ringStep = ringTalk(npcId, ud.flags)?.sets ?? null;
        if (ringStep !== null) await this.roundFlag(client, [ringStep]);
        const told = taleTalk(npcId, ud.flags)?.sets ?? null;
        if (told !== null) await this.roundFlag(client, [told]);
        const colour = recolourTalk(npcId, ud.flags)?.sets ?? null;
        if (colour !== null) await this.roundFlag(client, [colour]);
        for (const s of r.short) this.sendMsg(client, { type: 'toast', level: 'info', text: `Bring ${s.qty} × ${this.itemName(s.item)} to deliver.` });
        return;
      }
      case 'trainer': {
        const t = target.trainer;
        // §30.4.8 rule 6: a story trainer with no eligible beat naming it is a plain NPC — nothing over the wire
        // (otherwise its reward and `trainer:<id>:beaten` could be collected before the beat, then paid again)
        if (isStoryTrainer(t.id)) return;
        // a shrine guardian fights only once the player holds its flags (the interact range reaches past its gate)
        if (t.requires !== undefined && !t.requires.every((f) => ud.flags.has(f))) {
          this.sendMsg(client, { type: 'toast', level: 'warn', text: `${t.name} only battles the Champion. Come back when you have beaten Zeon.` });
          return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'trainerLocked' });
        }
        const flag = trainerBeatenFlag(t.id);
        let rematch = false;
        if (ud.flags.has(flag)) {
          if (t.rematchDays === null) return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'alreadyBeaten' });
          const setAt = await deps.repos.db.transaction((x) => deps.repos.progress.flagSetAt(x, ud.playerId, flag));
          if (setAt !== null && this.now() - setAt.getTime() < t.rematchDays * 86_400_000) return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'rematchLater' });
          rematch = true;
        }
        const partner = await this.pairPartnerFor(ud, t, rematch);
        const res = await this.battles.startNpc(seat, { kind: 'trainer', trainer: t, rematch, ...(partner !== null ? { partner } : {}) }, null, pos);
        if (!res.ok) this.sendMsg(client, { type: 'error', code: res.code, detail: res.detail });
        return;
      }
      case 'gym': {
        const refusal = this.leagueRefusal(ud, target.league.id);
        if (refusal !== null) {
          this.sendMsg(client, { type: 'toast', level: 'warn', text: refusal });
          return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'leagueLocked' });
        }
        // Phase D14: after the Champion, a beaten league trainer takes a rematch once per cooldown (its own flag's set time)
        if (this.leagueBeaten(ud, target.league.id)) {
          const flag = leagueRematchFlag(target.league.id);
          const setAt = ud.flags.has(flag) ? await deps.repos.db.transaction((x) => deps.repos.progress.flagSetAt(x, ud.playerId, flag)) : null;
          if (setAt !== null && this.now() - setAt.getTime() < LEAGUE_REMATCH_COOLDOWN_DAYS * 86_400_000) {
            this.sendMsg(client, { type: 'toast', level: 'warn', text: `${target.league.name} wants a rest. Come back tomorrow for a rematch.` });
            return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'leagueLocked' });
          }
          // beaten again before: they have studied how (game/rematch.ts)
          const again = await deps.repos.db.transaction((x) => rematchFor(x, deps.repos, ud.playerId, target.league, ud.flags.has(flag), deps.content));
          const res = await this.battles.startNpc(seat, { kind: 'league', league: target.league, rematch: again.row, mark: again.mark }, null, pos);
          if (!res.ok) this.sendMsg(client, { type: 'error', code: res.code, detail: res.detail });
          return;
        }
        const res = await this.battles.startNpc(seat, { kind: 'league', league: target.league }, null, pos);
        if (!res.ok) this.sendMsg(client, { type: 'error', code: res.code, detail: res.detail });
        return;
      }
      case 'item': {
        const flag = itemFlag(this.zone, target.item);
        if (ud.flags.has(flag)) return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'alreadyTaken' });
        // a shrine relic (InteriorItem.requires) is taken only once its guardian is beaten
        const needs = target.item.requires;
        if (needs !== undefined && !needs.every((f) => ud.flags.has(f))) {
          this.sendMsg(client, { type: 'toast', level: 'warn', text: 'A rune holds it. Beat its guardian first.' });
          return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'itemLocked' });
        }
        const qty = await deps.repos.db.transaction(async (t) => {
          await deps.repos.players.lock(t, ud.playerId);
          const already = await deps.repos.progress.flagSetAt(t, ud.playerId, flag);
          if (already !== null) return null;
          await deps.repos.progress.setFlags(t, ud.playerId, [flag], new Date(this.now()));
          return deps.repos.inventory.add(t, ud.playerId, target.item.item, target.item.qty);
        });
        if (qty === null) return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'alreadyTaken' });
        this.applyFlags(ud, [flag]);
        ud.inventory[target.item.item] = qty;
        this.sendMsg(client, { type: 'inventoryDelta', items: { [target.item.item]: qty }, money: null, creaturesAdded: [], creaturesRemoved: [], creaturesUpdated: [] });
        this.sendMsg(client, progressionOnly({ flags: [flag] }));
        return;
      }
      case 'lore':
        return; // content text; nothing changes
      case 'warp': {
        const w = target.warp;
        if (!this.teleport(ud, ps, w.toX, w.toZ)) return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'warpBlocked' });
        return;
      }
      case 'switch': {
        // Phase A puzzle switch: `requires` gates it; `sets` is written once; `warpTo` teleports every time
        const sw = target.sw;
        const missing = sw.requires.find((f) => !ud.flags.has(f));
        if (missing !== undefined) {
          this.sendMsg(client, { type: 'toast', level: 'warn', text: missing.startsWith('trainer:') ? 'Nothing happens. Beat a trainer in here first.' : 'Nothing happens. You have to use another one first.' });
          return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'switchLocked' });
        }
        const flag = sw.sets;
        if (flag !== null && !ud.flags.has(flag)) {
          await deps.repos.db.transaction((t) => deps.repos.progress.setFlags(t, ud.playerId, [flag], new Date(this.now())));
          this.applyFlags(ud, [flag]);
          this.sendMsg(client, progressionOnly({ flags: [flag] }));
        }
        if (sw.warpTo !== null && !this.teleport(ud, ps, sw.warpTo.x, sw.warpTo.z)) return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'warpBlocked' });
        return;
      }
      case 'obstacle':
        return this.clearObstacle(client, ud, target.obstacle);
      case 'static': {
        const st = target.static;
        const gateFlag = st.when.startsWith('badge:') ? st.when : st.when.slice('flag:'.length);
        const locked = (): void => this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'staticLocked' });
        if (!ud.flags.has(gateFlag)) return locked();
        if (ud.flags.has(st.flag)) {
          // beaten before: after the title it is back a day later, unless it was caught (content `staticReturns`)
          const [setAt, caught] = await deps.repos.db.transaction(async (x) => [await deps.repos.progress.flagSetAt(x, ud.playerId, st.flag), new Set((await deps.repos.progress.dex(x, ud.playerId)).caught)] as const);
          if (!staticReturns(st, ud.flags, caught)) return locked();
          if (setAt !== null && this.now() - setAt.getTime() < STATIC_RETURN_MS) {
            this.sendMsg(client, { type: 'toast', level: 'info', text: 'It looks at you and lies down again. Come back tomorrow.' });
            return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'staticRests' });
          }
        }
        const res = await this.battles.startStatic(seat, st, pos);
        if (!res.ok) this.sendMsg(client, { type: 'error', code: res.code, detail: res.detail });
        return;
      }
    }
  }

  /**
   * §30.4.4 league order rules; null = may challenge. Already beaten → refused (no rematch in v1). Plus the story
   * gate content carries (story-bible §6.1: `verdant_gym` needs `saw_thinning`, so the gym's pre-fight beat
   * `grove_stone` plays before the fight — IMPLEMENTATION-NOTES S13).
   */
  private leagueRefusal(ud: ZoneUserData, leagueId: string): string | null {
    const lt = leagueById(leagueId);
    // Phase D14 post-game: once the Champion has fallen, a beaten trainer is a rematch (the cooldown is the caller's)
    if (this.leagueBeaten(ud, leagueId)) return null;
    const gate = leagueStoryGate(lt.id);
    if (lt.stage === 'gym' && lt.badge !== null && ud.badges.includes(lt.badge)) return 'You already have this badge.';
    if (gate !== null && !ud.flags.has(gate)) return `${lt.name} is not taking challengers yet.`;
    if (lt.stage === 'gym') {
      if (lt.badge !== null && ud.badges.includes(lt.badge)) return 'You already have this badge.';
      if (lt.order > 1) {
        const prevGym = this.leagueByStageOrder('gym', lt.order - 1);
        if (prevGym?.badge != null && !ud.badges.includes(prevGym.badge)) return 'Win the badge before this one first.';
      }
      return null;
    }
    const beatenFlags = lt.setsFlags;
    if (beatenFlags.length > 0 && beatenFlags.every((f) => ud.flags.has(f))) return 'You have beaten them already.';
    if (lt.stage === 'elite') {
      if (ud.badges.length < 8) return 'You need all eight badges before you can battle the Wardens.';
      if (lt.order > 1) {
        const prev = this.leagueByStageOrder('elite', lt.order - 1);
        if (prev !== null && !prev.setsFlags.every((f) => ud.flags.has(f))) return 'Beat the Warden before this one first.';
      }
      return null;
    }
    // champion: the 3 elite flags
    for (const e of [1, 2, 3]) {
      const elite = this.leagueByStageOrder('elite', e);
      if (elite !== null && !elite.setsFlags.every((f) => ud.flags.has(f))) return 'Beat all three Wardens before you battle the Champion.';
    }
    return null;
  }

  /**
   * Phase D14: the player holds `champion:zeon:beaten` and has beaten this league trainer (its badge held, or its
   * `setsFlags` / the champion flag) — the interaction is a rematch. Never true before the Champion falls.
   */
  private leagueBeaten(ud: ZoneUserData, leagueId: string): boolean {
    if (!ud.flags.has(POSTGAME_FLAG)) return false;
    const lt = leagueById(leagueId);
    if (lt.stage === 'gym') return lt.badge !== null && ud.badges.includes(lt.badge);
    const flags = lt.id === 'zeon' ? [...lt.setsFlags, POSTGAME_FLAG] : lt.setsFlags;
    return flags.length > 0 && flags.every((f) => ud.flags.has(f));
  }

  private leagueByStageOrder(stage: 'gym' | 'elite', order: number) {
    for (const id of ['verdant_gym', 'blaze_gym', 'tidal_gym', 'volt_gym', 'stone_gym', 'phantom_gym', 'iron_gym', 'draco_gym', 'veil', 'aurelia', 'kirei']) {
      try {
        const l = leagueById(id);
        if (l.stage === stage && l.order === order) return l;
      } catch (_e) {
        // id not in content
      }
    }
    return null;
  }

  /** Display name of an item id for toasts (falls back to the id). */
  private itemName(id: string): string {
    try {
      return this.deps.content.item(id).name;
    } catch (_e) {
      // an orb (a field power's find can be one) has its own table
      try {
        return this.deps.content.orb(id).name;
      } catch (_e2) {
        return id;
      }
    }
  }

  /** The ONLY writer of `ud.flags` after join: adds the flags and, when one is new, recomputes the closed gates. */
  private applyFlags(ud: ZoneUserData, flags: readonly string[]): void {
    let changed = false;
    let obstacle = false;
    for (const f of flags) {
      if (ud.flags.has(f)) continue;
      ud.flags.add(f);
      changed = true;
      if (f.startsWith(OBSTACLE_PREFIX)) obstacle = true;
    }
    if (changed && ud.closedGates.length > 0) ud.closedGates = this.closedGatesFor(ud.flags);
    if (obstacle) ud.clearedObstacles = this.clearedObstaclesFor(ud.flags);
  }

  /** Phase D10: this zone's obstacles `flags` say the player cleared (the shared empty set when none). */
  private clearedObstaclesFor(flags: ReadonlySet<string>): ReadonlySet<string> {
    const list = this.zone.obstacles ?? [];
    if (list.length === 0) return NO_CLEARED;
    const out = new Set<string>();
    for (const o of list) if (flags.has(obstacleFlag(this.zone.id, o.id))) out.add(o.id);
    return out.size === 0 ? NO_CLEARED : out;
  }

  /**
   * Phase D10 `interact { kind: 'obstacle' }` (range already checked): refused once cleared (`alreadyCleared`), without
   * the HM (`needHm`) or a party member of a suitable type (`needType`) — each with a toast. Otherwise the flag (and the
   * hidden item, once) in one transaction, then the same deltas as a ground item; movement accepts its samples from now.
   */
  private async clearObstacle(client: ZoneClient, ud: ZoneUserData, o: NonNullable<ZoneDef['obstacles']>[number]): Promise<void> {
    const deps = this.deps;
    const flag = obstacleFlag(this.zone.id, o.id);
    if (ud.flags.has(flag)) return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'alreadyCleared' });
    const party = await deps.repos.db.transaction((t) => deps.repos.creatures.party(t, ud.playerId));
    const types = party.map((c) => {
      try {
        return deps.content.species(c.speciesId).types as readonly string[];
      } catch (_e) {
        return [] as readonly string[];
      }
    });
    const why = obstacleRefusal(o.kind, ud.inventory, types);
    if (why !== null) {
      this.sendMsg(client, { type: 'toast', level: 'warn', text: obstacleRefusalText(o.kind, why) });
      return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: why });
    }
    const r = await deps.repos.db.transaction(async (t) => {
      await deps.repos.players.lock(t, ud.playerId);
      if ((await deps.repos.progress.flagSetAt(t, ud.playerId, flag)) !== null) return null;
      await deps.repos.progress.setFlags(t, ud.playerId, [flag], new Date(this.now()));
      const items: Record<string, number> = {};
      if (o.item !== undefined) items[o.item.item] = await deps.repos.inventory.add(t, ud.playerId, o.item.item, o.item.qty);
      return items;
    });
    if (r === null) return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'alreadyCleared' });
    this.applyFlags(ud, [flag]);
    if (Object.keys(r).length > 0) {
      for (const [item, qty] of Object.entries(r)) ud.inventory[item] = qty;
      this.sendMsg(client, { type: 'inventoryDelta', items: r, money: null, creaturesAdded: [], creaturesRemoved: [], creaturesUpdated: [] });
    }
    this.sendMsg(client, progressionOnly({ flags: [flag] }));
    const found = o.item === undefined ? '' : ` Something was hidden behind it: ${this.itemName(o.item.item)}${o.item.qty > 1 ? ` x${o.item.qty}` : ''}.`;
    this.sendMsg(client, { type: 'toast', level: 'success', text: `${o.kind === 'tree' ? 'The tree was cut down.' : 'The boulder was pushed aside.'}${found}` });
  }

  /**
   * Phase D9 `fish { angle }`: the Old Rod in the bag (`noRod`), not in a hall, and open water (non-lava) within
   * FISH_REACH_M of the ACCEPTED position along `angle` (`noWater`); then one of the zone's water slots from the fishing
   * stream (`nothingBites` when the table has none for this time of day), started as a wild battle at the player.
   */
  /** Phase D14: `tower { start | next | quit }` — the run lives in `TowerSessions` (refusals, streak, rewards). */
  private async onTower(client: ZoneClient, m: ClientPayload<'tower'>): Promise<void> {
    const ud = client.userData!;
    const ps = this.state.players.get(ud.playerId);
    if (ps === undefined) return;
    if (m.action === 'quit') return this.tower.quit(ud.playerId);
    const asker = {
      seat: { playerId: ud.playerId, sessionId: client.sessionId },
      flags: ud.flags,
      x: ps.x,
      z: ps.z,
      busy: ud.battleId !== null || ud.tradeId !== null,
      at: this.battleAt(ps.x, ps.z),
    };
    return m.action === 'start' ? this.tower.start(asker, m.picks) : this.tower.next(asker);
  }

  private async onFish(client: ZoneClient, m: ClientPayload<'fish'>): Promise<void> {
    const ud = client.userData!;
    const ps = this.state.players.get(ud.playerId);
    if (ps === undefined) return;
    if (ud.battleId !== null || ud.tradeId !== null || ud.spotted !== null || this.raid?.holds(ud.playerId) === true) return this.sendMsg(client, { type: 'error', code: 'busy', detail: ud.spotted !== null ? 'spotted' : 'inBattle' });
    const refuse = (detail: FishRefusal, text: string): void => {
      this.sendMsg(client, { type: 'toast', level: 'info', text });
      this.sendMsg(client, { type: 'error', code: 'notAllowed', detail });
    };
    if ((ud.inventory[ROD_ITEM] ?? 0) <= 0) return refuse('noRod', 'You need a fishing rod.');
    const water = interiorAt(this.zone.id, ps.x, ps.z) === null ? this.waterAhead(ps.x, ps.z, m.angle) : null;
    if (water === null) return refuse('noWater', 'There is no water to fish in here.');
    this.fishCounter += 1;
    const id = `${this.zone.id}:fish:${this.fishCounter}`;
    const bite = rollFishing(this.wildTable(), this.fishRng!, this.deps.content, this.state.timeOfDay, water, id, this.now(), this.spawns?.liveOps, client.userData?.realWeather ?? null, this.state.shadow);
    if (bite === null) return refuse('nothingBites', 'Not even a nibble. Nothing seems to live in this water.');
    ud.battleId = 'pending';
    const rec = await this.sought(ud, bite).catch(() => bite);
    const res = await this.battles.startWild({ playerId: ud.playerId, sessionId: client.sessionId }, rec, { x: ps.x, z: ps.z }).catch((e: unknown) => {
      this.deps.log.error({ err: e }, 'startWild (fish) failed');
      return { ok: false as const, code: 'internal' as const, detail: 'startFailed' };
    });
    if (!res.ok) {
      if (ud.battleId === 'pending') ud.battleId = null;
      this.sendMsg(client, { type: 'error', code: res.code, detail: res.detail });
    }
  }

  // ─── tall grass and trainer sight (encounters.ts) ──────────────────────────────

  /**
   * Trainer sight after an accepted move: the nearest unbeaten trainer within SIGHT_M with a clear line holds the
   * player (true; the grass does not roll then). Once the party read says the player can fight, `trainerSpotted` goes
   * out and the client plays the approach; with no usable creature the trainer looks away for SPOT_QUIET_MS.
   */
  private checkSight(client: ZoneClient, ud: ZoneUserData, ps: PlayerState): boolean {
    if (ud.spotted !== null) return true;
    if (this.deps.env.TRAINER_SIGHT !== 'on' || this.now() < ud.sightQuietUntil) return false;
    if (ud.battleId !== null || ud.tradeId !== null || ud.handover !== null || this.raid?.holds(ud.playerId) === true) return false;
    const room = interiorAt(this.zone.id, ps.x, ps.z)?.def.id ?? null;
    const t = spotter(
      this.sightTrainers(),
      (x) => this.sightEligible(ud, x),
      this.heightfield,
      ud.closedGates,
      ps.x,
      ps.z,
      (x) => (interiorAt(this.zone.id, x.x, x.z)?.def.id ?? null) === room,
    );
    if (t === null) return false;
    const spotted = { trainerId: t.id, at: this.now(), checking: true };
    ud.spotted = spotted;
    ps.moving = false;
    const lookAway = (): void => {
      if (ud.spotted !== spotted) return;
      ud.spotted = null;
      ud.sightQuietUntil = this.now() + SPOT_QUIET_MS;
    };
    void this.leadLevel(ud.playerId)
      .then((lead) => {
        if (ud.spotted !== spotted) return;
        // a cutscene began meanwhile: they have not been seen yet, the next step looks again
        if (this.inScene(ud.playerId)) {
          ud.spotted = null;
          return;
        }
        if (lead <= 0) return lookAway();
        spotted.checking = false;
        spotted.at = this.now();
        this.sendMsg(client, { type: 'trainerSpotted', trainerId: t.id });
      })
      .catch(lookAway);
    return true;
  }

  /**
   * The faced trainer's pair mate (content `TRAINER_PAIRS`) when it joins this fight: a first fight while the mate is
   * unbeaten too, a rematch while the mate is due one as well (its own cooldown passed). Otherwise null: the faced
   * trainer fights alone.
   */
  private async pairPartnerFor(ud: ZoneUserData, t: TrainerDef, rematch: boolean): Promise<TrainerDef | null> {
    const mate = pairPartner(this.zone, t.id);
    if (mate === null || isStoryTrainer(mate.id)) return null;
    if (mate.requires !== undefined && !mate.requires.every((f) => ud.flags.has(f))) return null;
    const flag = trainerBeatenFlag(mate.id);
    if (!rematch) return ud.flags.has(flag) ? null : mate;
    if (!ud.flags.has(flag) || mate.rematchDays === null) return null;
    const setAt = await this.deps.repos.db.transaction((x) => this.deps.repos.progress.flagSetAt(x, ud.playerId, flag));
    return setAt === null || this.now() - setAt.getTime() >= mate.rematchDays * 86_400_000 ? mate : null;
  }

  private sightList: readonly TrainerDef[] | null = null;

  /** The zone's trainers and its halls' (world coordinates). */
  private sightTrainers(): readonly TrainerDef[] {
    this.sightList ??= [...this.zone.trainers, ...interiorTrainers(this.zone.id)];
    return this.sightList;
  }

  /** Unbeaten (a rematch stays a conversation), and a story trainer only while its beat is the zone's next (rule 6). */
  private sightEligible(ud: ZoneUserData, t: TrainerDef): boolean {
    if (ud.flags.has(trainerBeatenFlag(t.id))) return false;
    // a shrine guardian (InteriorTrainer.requires) waits until the player holds its flags
    if (t.requires !== undefined && !t.requires.every((f) => ud.flags.has(f))) return false;
    return !isStoryTrainer(t.id) || storyTrainerBeat(this.zone.id, ud.flags, t.id) !== null;
  }

  /**
   * The spotted trainer's fight, wherever it stands: its story beat when one names it (§30.4.8 rule 6), else the plain
   * fight: onInteract's paths without the range check. The hold ends when the start resolves.
   */
  private async startSpotted(client: ZoneClient, ud: ZoneUserData, ps: PlayerState, trainerId: string): Promise<void> {
    if (isRivalTrainer(trainerId)) return this.startRivalSpotted(client, ud, ps, trainerId);
    const spotted = ud.spotted;
    const t = this.sightTrainers().find((x) => x.id === trainerId);
    if (spotted === null || t === undefined || !this.sightEligible(ud, t)) {
      ud.spotted = null;
      return;
    }
    spotted.checking = true;
    const seat = { playerId: ud.playerId, sessionId: client.sessionId };
    const beat = storyTrainerBeat(this.zone.id, ud.flags, t.id);
    if (beat !== null) this.sendMsg(client, { type: 'storyBeat', beatId: beat.id, phase: 'start' });
    const partner = beat === null ? await this.pairPartnerFor(ud, t, false) : null;
    const res = await this.battles.startNpc(seat, { kind: 'trainer', trainer: t, rematch: false, ...(partner !== null ? { partner } : {}) }, beat?.id ?? null, this.battleAt(ps.x, ps.z)).catch((e: unknown) => {
      this.deps.log.error({ err: e }, 'startNpc (spotted) failed');
      return { ok: false as const, code: 'internal' as const, detail: 'startFailed' };
    });
    if (ud.spotted === spotted) ud.spotted = null;
    if (!res.ok) {
      ud.sightQuietUntil = this.now() + SPOT_QUIET_MS;
      this.sendMsg(client, { type: 'error', code: res.code, detail: res.detail });
    }
  }

  // ─── a recurring rival (game/rival.ts) ──────────────────────────────────────

  /**
   * On joining a route (a fresh join or a crossing): when the gates allow and the seeded roll says so, the rival is on
   * this route. The row is created the first time (its identity drawn and stored) and the team drawn; `rival near` goes
   * out with the first accepted move (the live check lost it when sent during the join: the client's room was not
   * active yet) so the client can pre-write the taunt; the rival shows itself after the rolled walk (`rivalStep`).
   */
  private async armRival(client: ZoneClient): Promise<void> {
    const deps = this.deps;
    const ud = client.userData;
    if (ud === undefined) return;
    const mode = deps.env.RIVAL;
    const pid = ud.playerId;
    const now = this.now();
    const gate = (nextAt: number | null) =>
      rivalRefusal({ mode, zoneKind: this.zone.kind, inInterior: false, badges: ud.badges.length, beatPending: nextStoryBeat(this.zone.id, ud.flags) !== null, busy: ud.battleId !== null, nextAt, now });
    if (gate(null) !== null) return;
    const got = await deps.repos.db.transaction(async (tx) => {
      const had = await deps.repos.rivals.of(tx, pid);
      if (had !== null && gate(had.nextAt?.getTime() ?? null) !== null) return null;
      const walk = rivalRoll(mode, deps.worldSeed, pid, had?.meetings ?? 0, this.zone.id, now);
      if (walk === null) return null;
      const r = had ?? (await deps.repos.rivals.ensure(tx, pid, newRivalIdentity(deps.worldSeed, pid, playerStarter(await deps.repos.creatures.byOwner(tx, pid))), new Date(now)));
      const party = await deps.repos.creatures.party(tx, pid);
      return { r, walk, top: Math.max(1, ...party.map((c) => c.level)) };
    });
    if (got === null || client.userData !== ud || this.owner.get(pid) !== client.sessionId) return;
    const badges = ud.badges.length;
    const view = rivalView(got.r, badges, rivalTeam(got.r, badges, got.top, this.zone.id));
    ud.rival = { phase: 'near', leftM: got.walk, view, cooldownMs: rivalCooldownMs(mode), announced: false };
  }

  /**
   * After an accepted move with no trainer in sight: the rival on this route counts the walk down, then steps out where
   * it sees the player (`rivalSpawnPoint`) and holds them like a trainer who saw them (true: the grass does not roll).
   * Never mid-surf, inside a building or while anything else holds the player; it tries again on the next step.
   */
  private rivalStep(client: ZoneClient, ud: ZoneUserData, ps: PlayerState, dist: number): boolean {
    const v = ud.rival;
    if (v === null || v.phase !== 'near') return false;
    if (ud.battleId !== null || ud.tradeId !== null || ud.handover !== null || ud.spotted !== null || this.raid?.holds(ud.playerId) === true) return false;
    if (!v.announced) {
      v.announced = true;
      this.sendMsg(client, { type: 'rival', phase: 'near', x: 0, z: 0, rival: v.view });
    }
    v.leftM -= dist;
    if (v.leftM > 0 || ps.surfing || interiorAt(this.zone.id, ps.x, ps.z) !== null) return false;
    const at = rivalSpawnPoint(this.heightfield, ud.closedGates, ps.x, ps.z, ps.angle, (x, z) => interiorAt(this.zone.id, x, z) !== null);
    if (at === null) return false;
    v.phase = 'approach';
    const spotted = { trainerId: rivalTrainerId(v.view.name), at: this.now(), checking: true };
    ud.spotted = spotted;
    ps.moving = false;
    const away = (): void => {
      if (ud.spotted !== spotted) return;
      ud.spotted = null;
      v.phase = 'done';
    };
    void this.leadLevel(ud.playerId)
      .then((lead) => {
        if (ud.spotted !== spotted) return;
        // a cutscene began meanwhile: the rival waits and steps out after it
        if (this.inScene(ud.playerId)) {
          ud.spotted = null;
          v.phase = 'near';
          v.leftM = 0;
          return;
        }
        if (lead <= 0) return away();
        spotted.checking = false;
        spotted.at = this.now();
        this.sendMsg(client, { type: 'rival', phase: 'approach', x: at.x, z: at.z, rival: v.view });
      })
      .catch(away);
    return true;
  }

  /** The rival's fight (its interact, or the sight timeout): the team drawn on arming; the hold ends when the start resolves. */
  private async startRivalSpotted(client: ZoneClient, ud: ZoneUserData, ps: PlayerState, trainerId: string): Promise<void> {
    const spotted = ud.spotted;
    const v = ud.rival;
    if (spotted === null || v === null || v.phase !== 'approach' || rivalTrainerId(v.view.name) !== trainerId) {
      ud.spotted = null;
      return;
    }
    spotted.checking = true;
    v.phase = 'done';
    const seat = { playerId: ud.playerId, sessionId: client.sessionId };
    const res = await this.battles.startRival(seat, { name: v.view.name, team: v.view.team, cooldownMs: v.cooldownMs }, this.battleAt(ps.x, ps.z)).catch((e: unknown) => {
      this.deps.log.error({ err: e }, 'startRival failed');
      return { ok: false as const, code: 'internal' as const, detail: 'startFailed' };
    });
    if (ud.spotted === spotted) ud.spotted = null;
    if (!res.ok) {
      ud.sightQuietUntil = this.now() + SPOT_QUIET_MS;
      this.sendMsg(client, { type: 'error', code: res.code, detail: res.detail });
    }
  }

  /**
   * WILD_ENCOUNTERS=grass: `dist` metres walked inside a tall-grass patch (or surfed on open water) roll an encounter at
   * GRASS_RATE_PER_M (SURF_RATE_PER_M), doubled by a lure, after the grace metres. The creature comes from the zone's
   * `land` (`water`) slots with the fishing bite's draws and is held by the battle alone (never a visible spawn).
   */
  private wildStep(client: ZoneClient, ud: ZoneUserData, ps: PlayerState, dist: number): void {
    if (this.deps.env.WILD_ENCOUNTERS !== 'grass' || dist <= 0 || this.zone.encounterTable === null) return;
    if (ud.battleId !== null || ud.tradeId !== null || ud.handover !== null || this.raid?.holds(ud.playerId) === true) return;
    const medium = ps.surfing ? 'water' : inTallGrass(this.grassPatches, ps.x, ps.z) ? 'land' : null;
    if (medium === null || interiorAt(this.zone.id, ps.x, ps.z) !== null) return;
    if (ud.encounterGraceM > 0) {
      ud.encounterGraceM -= dist;
      return;
    }
    const rate = (medium === 'land' ? GRASS_RATE_PER_M : SURF_RATE_PER_M) * (ud.repel?.kind === 'lure' ? LURE_FACTOR : 1);
    if (this.wildRng!.next() >= encounterChance(dist, rate)) return;
    this.wildCounter += 1;
    const id = `${this.zone.id}:wild:${this.wildCounter}`;
    // ghost trainers: in tall grass, now and then, another trainer's ghost steps out instead (its own stream)
    // (none of the grass's surprises before the account has a few battles behind it)
    const seasoned = ud.wins >= GENTLE_WINS;
    const roaming = seasoned && this.deps.env.ROAMING_ENCOUNTERS === 'on';
    const ghost = roaming && medium === 'land' ? this.ghostEncounter(ud.playerId, ps) : null;
    if (ghost !== null) {
      ud.encounterGraceM = ENCOUNTER_GRACE_M;
      ud.battleId = 'pending';
      ps.moving = false;
      void this.startGhostEncounter(client, ud, ps, ghost, id, medium);
      return;
    }
    // nemeses: now and then (more often in a darker zone) one of the player's nemeses born elsewhere ambushes them
    if (seasoned && this.nemesisAmbushRoll()) {
      ud.encounterGraceM = ENCOUNTER_GRACE_M;
      ud.battleId = 'pending';
      ps.moving = false;
      void this.startNemesisEncounter(client, ud, ps, id, medium);
      return;
    }
    // weather from real life: the player's own weather favours its types (no bias without a city)
    const rec = rollWild(this.wildTable(), medium, this.wildRng!, this.deps.content, this.state.timeOfDay, { x: ps.x, z: ps.z }, id, this.now(), this.spawns?.liveOps, ud.realWeather, this.state.shadow);
    if (rec === null) return;
    ud.encounterGraceM = ENCOUNTER_GRACE_M;
    ud.battleId = 'pending';
    ps.moving = false;
    void this.startEncounter(client, ud, ps, rec);
  }

  /**
   * Ghost trainers: one of this zone's ghosts (not the player's own) with GHOST_CHANCE, else null. The bounty board: a
   * wanted ghost first, with WANTED_GHOST_CHANCE (BOUNTIES=always: every time).
   */
  ghostEncounter(playerId: string, at?: { readonly x: number; readonly z: number }): Ghost | null {
    const others = this.ghosts.filter((g) => g.playerId !== playerId);
    if (others.length === 0) return null;
    const mode = this.deps.env.BOUNTIES;
    const wanted = mode === 'off' ? [] : others.filter((g) => this.wanted.has(g.playerId));
    if (wanted.length > 0 && (mode === 'always' || this.ghostRng!.next() < WANTED_GHOST_CHANCE)) return wanted[this.ghostRng!.int(wanted.length)]!;
    if (this.ghostRng!.next() >= GHOST_CHANCE) return null;
    // followers: ghosts walk their haunts (what a Psychic lead senses); the one passing nearby is the one that steps out
    if (at !== undefined && this.deps.env.FIELD_POWERS === 'on') {
      const near = hauntingNear(others, this.zone.id, this.hauntPatches(), at.x, at.z, this.now());
      if (near !== null) return near;
    }
    return others[this.ghostRng!.int(others.length)]!;
  }

  /**
   * Ghost trainers: the ghost fights if its owner is offline and its best creature is within GHOST_LEVEL_SPAN of the
   * player's lead; otherwise the grass gives a wild creature as it would have.
   */
  private async startGhostEncounter(client: ZoneClient, ud: ZoneUserData, ps: PlayerState, ghost: Ghost, id: string, medium: 'land' | 'water'): Promise<void> {
    const deps = this.deps;
    try {
      const lead = await this.leadLevel(ud.playerId);
      const owner = await deps.presenceMirror.lookup(ghost.playerId);
      if (lead > 0 && owner === null && Math.abs(ghost.topLevel - lead) <= GHOST_LEVEL_SPAN) {
        const res = await this.battles.startGhost({ playerId: ud.playerId, sessionId: client.sessionId }, { ownerId: ghost.playerId, name: ghost.name, party: ghost.party, topLevel: ghost.topLevel }, { x: ps.x, z: ps.z });
        if (res.ok) return;
      }
    } catch (e) {
      deps.log.error({ err: e }, 'ghost encounter failed');
    }
    const rec = rollWild(this.wildTable(), medium, this.wildRng!, deps.content, this.state.timeOfDay, { x: ps.x, z: ps.z }, id, this.now(), this.spawns?.liveOps, ud.realWeather, this.state.shadow);
    if (rec === null) {
      if (ud.battleId === 'pending') ud.battleId = null;
      return;
    }
    await this.startEncounter(client, ud, ps, rec);
  }

  /** Nemeses: whether this encounter is an ambush try (NEMESES on: by the zone's shadow level; `always`: every one). */
  nemesisAmbushRoll(): boolean {
    const mode = this.deps.env.NEMESES;
    if (mode === 'off') return false;
    if (mode === 'always') return true;
    return this.nemesisRng!.next() < nemesisAmbushChance(this.state.shadow);
  }

  /**
   * Nemeses: one of the player's active nemeses that rose in another zone (and can come at them on this medium) ambushes
   * them, at its level held near their lead, opening with its taunt; with none, the grass gives a wild creature as it
   * would have. A repel does not keep a nemesis away.
   */
  private async startNemesisEncounter(client: ZoneClient, ud: ZoneUserData, ps: PlayerState, id: string, medium: 'land' | 'water'): Promise<void> {
    const deps = this.deps;
    try {
      const all = await deps.repos.db.transaction((tx) => deps.repos.nemeses.active(tx, ud.playerId));
      const here = all.filter((n) => n.bornZone !== this.zone.id && ambushesOn(deps.content, n, medium));
      const lead = here.length > 0 ? await this.leadLevel(ud.playerId) : 0;
      if (lead > 0) {
        const n = here[this.nemesisRng!.int(here.length)]!;
        const res = await this.battles.startWild({ playerId: ud.playerId, sessionId: client.sessionId }, this.nemesisSpawn(n, lead, medium, ps.x, ps.z), { x: ps.x, z: ps.z }, n);
        if (res.ok) {
          this.sendMsg(client, {
            type: 'nemesisAmbush',
            battleId: res.session.id,
            nemesisId: n.id,
            name: n.name,
            title: n.title,
            speciesId: n.speciesId,
            scar: n.scar as Extract<ServerMessage, { type: 'nemesisAmbush' }>['scar'],
            rank: n.rank,
            taunt: tauntOf(deps.content, n),
          });
          return;
        }
      }
    } catch (e) {
      deps.log.error({ err: e }, 'nemesis ambush failed');
    }
    const rec = rollWild(this.wildTable(), medium, this.wildRng!, deps.content, this.state.timeOfDay, { x: ps.x, z: ps.z }, id, this.now(), this.spawns?.liveOps, ud.realWeather, this.state.shadow);
    if (rec === null) {
      if (ud.battleId === 'pending') ud.battleId = null;
      return;
    }
    await this.startEncounter(client, ud, ps, rec);
  }

  /** Nemeses: an ambush's spawn record (`<zone>:nemesis:<n>`, held by the battle alone like any grass encounter). */
  private nemesisSpawn(n: Nemesis, lead: number, medium: 'land' | 'water', x: number, z: number): SpawnRecord {
    const now = this.now();
    this.wildCounter += 1;
    return {
      id: `${this.zone.id}:nemesis:${this.wildCounter}`,
      speciesId: n.speciesId,
      level: nemesisFightLevel(n.level, lead),
      isAlpha: n.isAlpha,
      ...(n.isShiny ? { isShiny: true } : {}),
      ability: n.ability,
      medium,
      x,
      z,
      bornAt: now,
      engagedBy: null,
      engagedAt: null,
      despawnAt: now + 60_000,
    };
  }

  // ─── camp bases (content camps.ts, game/camps.ts) ────────────────────────────

  /** Re-reads this zone's camp and writes what everyone sees of it (owner, banner, trophy kinds). */
  private async refreshCamp(): Promise<void> {
    const deps = this.deps;
    if (deps.env.CAMPS !== 'on' || campOf(this.zone.id) === null) return;
    try {
      const c = await deps.repos.db.transaction((tx) => deps.repos.camps.of(tx, this.zone.id));
      this.state.campOwner = c?.ownerName ?? '';
      this.state.campName = c?.name ?? '';
      this.state.campTrophies = trophyKinds(c);
    } catch (e) {
      deps.log.warn({ err: e }, 'camp read failed');
    }
  }

  /**
   * On coming back: what happened without the player, in one message the client shows when the world stands there (`whileAway`): the day's
   * reward, the raids their team stood in, who rested at their fire, their ghost's fights, their camp. Each thing is told once.
   */
  private async welcomeBack(client: ZoneClient, playerId: string, daily: Promise<string | null>): Promise<void> {
    const deps = this.deps;
    try {
      const day = await daily;
      const r = await deps.repos.db.transaction((tx) => traceReport(tx, deps.repos, playerId));
      const raids = deps.env.CAMPS === 'on' ? await deps.repos.db.transaction((tx) => deps.repos.camps.report(tx, playerId)) : [];
      if (r.money !== null) this.sendMsg(client, { type: 'inventoryDelta', items: {}, money: r.money, creaturesAdded: [], creaturesRemoved: [], creaturesUpdated: [] });
      const ghost = ghostReport(r.fights.won, r.fights.lost);
      const lines = [...(day !== null ? [day] : []), ...r.lines, ...(ghost !== null ? [ghost] : []), ...campWelcome(raids.map((x) => ({ raider: x.raiderName, won: x.won, cut: x.cut, tookOver: x.tookOver })))].slice(0, 8);
      if (lines.length > 0) this.sendMsg(client, { type: 'whileAway', lines });
    } catch (e) {
      deps.log.warn({ err: e, playerId }, 'welcome back failed');
    }
  }

  /** Traces: once a minute, the ghosts whose owners are away (their fires) and the flowers; everybody here is sent what changed. */
  private async readTraces(now: number): Promise<void> {
    if (!tracesHere(this.zone.id)) return;
    const deps = this.deps;
    const away = await Promise.all(this.ghosts.map(async (g) => ((await deps.presenceMirror.lookup(g.playerId)) === null ? g : null)));
    this.fires = placed(away.filter((g) => g !== null), (g) => g.at, this.zone.id, this.heightfield);
    const flowers = await deps.repos.db.transaction((tx) => deps.repos.traces.flowers(tx, this.zone.id, new Date(now - TRACE.flowerDays * 86_400_000), 40));
    this.flowers = placed(flowers, (f) => f, this.zone.id, this.heightfield);
    for (const c of this.clients) this.sendTraces(c);
  }

  private async loadTraces(client: ZoneClient, playerId: string): Promise<void> {
    if (!tracesHere(this.zone.id)) return;
    const { repos, log } = this.deps;
    try {
      const { rested, peers } = await repos.db.transaction(async (tx) => ({ rested: await repos.traces.restedAt(tx, playerId), peers: await repos.social.blockPeers(tx, playerId) }));
      if (client.userData === undefined) return;
      for (const id of rested) client.userData.restedAt.add(id);
      this.blockPeers.set(playerId, new Set(peers));
      client.userData.tracesReady = true;
      this.sendTraces(client);
    } catch (e) {
      log.warn({ err: e, playerId }, 'traces load failed');
    }
  }

  /** What this player may see (never their own fire, nobody they blocked or were blocked by), when it differs from what they have. */
  private sendTraces(client: ZoneClient): void {
    const ud = client.userData;
    if (ud === undefined || !ud.tracesReady) return;
    const hidden = (id: string): boolean => this.blockPeers.get(ud.playerId)?.has(id) === true;
    const fires = thinned(this.fires.filter((f) => f.of.playerId !== ud.playerId && !hidden(f.of.playerId)), TRACE.fires).map((f) => fireView(f, ud.restedAt.has(f.of.playerId)));
    const flowers = thinned(this.flowers.filter((f) => !hidden(f.of.ownerId)), TRACE.flowers).map(flowerView);
    const key = JSON.stringify([fires, flowers]);
    if (this.tracesSent.get(client) === key) return;
    this.tracesSent.set(client, key);
    this.sendMsg(client, { type: 'traces', zoneId: this.zone.id, fires, flowers });
  }

  /** `interact { kind: 'fire' }`: rest at another trainer's fire. The team is healed, once per fire, and the owner hears of it. */
  private async onRest(client: ZoneClient, ud: ZoneUserData, ps: PlayerState, targetId: string): Promise<void> {
    const deps = this.deps;
    const name = fireOwner(targetId);
    const lit = this.fires.find((f) => f.of.name === name && f.of.playerId !== ud.playerId);
    const fire = lit?.of;
    if (lit === undefined || fire === undefined || this.blockPeers.get(ud.playerId)?.has(fire.playerId) === true) return this.sendMsg(client, { type: 'error', code: 'notFound', detail: null });
    if (!this.near(ps, lit.x, lit.z, TRACE.reachM + 1)) return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'tooFar' });
    const me = client.auth?.username ?? ps.name;
    const team = ud.restedAt.has(fire.playerId) ? null : await deps.repos.db.transaction((tx) => restAtFire(tx, deps.repos, deps.content, fire.playerId, { id: ud.playerId, name: me }, new Date(this.now())));
    ud.restedAt.add(fire.playerId);
    if (team === null) return this.sendMsg(client, { type: 'toast', level: 'info', text: `You already rested at ${fire.name}'s fire.` });
    this.sendMsg(client, { type: 'inventoryDelta', items: {}, money: null, creaturesAdded: [], creaturesRemoved: [], creaturesUpdated: team });
    this.sendMsg(client, { type: 'toast', level: 'success', text: `You rest at ${fire.name}'s fire. Your team is healed, and ${fire.name} will hear you were here.` });
    this.sendTraces(client);
  }

  /** `interact { kind: 'camp' }`: the player sat down at a fire with the team (a travellers' camp, a camp of Ewa Utopia, a trainer's fire). */
  private async onSitDown(client: ZoneClient, ud: ZoneUserData, ps: PlayerState, targetId: string): Promise<void> {
    const deps = this.deps;
    const refuse = (code: 'notFound' | 'notAllowed', detail: string | null): void => this.sendMsg(client, { type: 'error', code, detail });
    // the fire somebody else sits at now, wherever that is
    const withId = campWithId(targetId);
    const their = withId === null ? null : this.fireside.seatOf(withId);
    if (withId !== null && (their === null || withId === ud.playerId || this.blockedBetween(ud.playerId, withId))) return refuse('notFound', null);
    const seat = campSeatId(targetId);
    const owner = fireOwner(targetId);
    const host = owner === null ? undefined : this.fires.find((f) => f.of.name === owner && f.of.playerId !== ud.playerId);
    const at = their ?? (seat !== null ? (seat === this.zone.id ? campOf(this.zone.id)?.fire : this.zone.kind === 'wild' ? utopiaCamp(seat) : null) : host);
    if (at == null || (host !== undefined && this.blockPeers.get(ud.playerId)?.has(host.of.playerId) === true)) return refuse('notFound', null);
    if (!this.near(ps, at.x, at.z, COMPANION.campReachM + COMPANION.campSlackM)) return refuse('notAllowed', 'tooFar');
    const hostName = their !== null ? their.host : (host?.of.name ?? null);
    const team = await deps.repos.db.transaction(async (tx) => {
      await campedTogether(tx, deps.repos, ud.playerId, this.zone.id, hostName, new Date(this.now()));
      return this.fireside.team(tx, ud.playerId);
    });
    // gone, or in a battle, while that was written
    if (this.state.players.get(ud.playerId) !== ps || ps.inBattle || team.length === 0) return;
    this.fireside.sit(ps, { fire: their?.fire ?? targetId, x: at.x, z: at.z, host: hostName }, team);
    const me = { id: ud.playerId, name: ps.name, team: team.map((g) => g[0]) };
    for (const id of this.fireside.beside(ud.playerId)) {
      const other = this.state.players.get(id);
      const theirs = decodeCompany(other?.company ?? '');
      if (other === undefined || theirs === null || this.blockedBetween(ud.playerId, id)) continue;
      await deps.repos.db.transaction((tx) => satTogether(tx, deps.repos, me, { id, name: other.name, team: theirs.team.map((g) => g[0]) }, this.zone.id, new Date(this.now())));
      for (const who of [ud.playerId, id]) await this.eveningCounts(who);
    }
  }

  /** An evening at one fire with somebody counts for the week of a trainer's guild, once a day (UTC) whoever it was with. */
  private async eveningCounts(playerId: string): Promise<void> {
    const now = this.now();
    if ((await this.presence.hincrbyex(waitKey.fires(guildDay(now)), playerId, 1, 172_800)) !== 1) return;
    const work = await this.deps.repos.db.transaction((tx) => advanceQuests(tx, this.deps.repos, playerId, [{ kind: 'fire' }], now));
    if (work.length > 0) this.sendTo(playerId, progressionOnly({ questProgress: work }));
  }

  /** `interact { kind: 'picture' }`: the player kept a picture of one of theirs (it stays with them); its book says so. */
  private async onPicture(ud: ZoneUserData, targetId: string): Promise<void> {
    const p = pictureParts(targetId);
    if (p === null) return;
    const deps = this.deps;
    await deps.repos.db.transaction((tx) => pictured(tx, deps.repos, ud.playerId, p.of, p.creatureId, this.fireside.teamOf(ud.playerId), this.zone.id, new Date(this.now())));
  }

  /** `interact { kind: 'pet' }`: a hand on one of their own that is out, for the others to see. Nothing is written and nothing is counted. */
  private async onPet(ud: ZoneUserData, ps: PlayerState, creatureId: string): Promise<void> {
    const c = await this.fireside.petted(ud.playerId, creatureId, ud.lead?.id ?? null);
    if (c === null || !this.fireside.mayPet(ud.playerId, this.now())) return;
    const msg: ServerMessage = { type: 'petted', by: ud.playerId, creatureId, speciesId: c.speciesId, stage: c.stage };
    for (const id of this.aoi.viewersAt(ps.x, ps.z)) if (id !== ud.playerId && !this.blockedBetween(ud.playerId, id)) this.sendTo(id, msg);
  }

  /**
   * Camp bases `camp { action }` at this zone's campfire: `claim` a free camp (one per trainer, not on a challenge run),
   * `raid` someone else's while they are away (a fight with their guard). Refused with a toast + `error notAllowed`.
   */
  private async onCamp(client: ZoneClient, m: ClientPayload<'camp'>): Promise<void> {
    const deps = this.deps;
    const ud = client.userData!;
    const ps = this.state.players.get(ud.playerId);
    if (ps === undefined) return;
    const refuse = (why: CampRefusal): void => {
      this.sendMsg(client, { type: 'toast', level: 'info', text: CAMP_REFUSAL_TEXT[why] });
      this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: why });
    };
    if (deps.env.CAMPS !== 'on') return refuse('campsOff');
    if (ud.battleId !== null || ud.tradeId !== null || ud.spotted !== null || ud.glide !== null) return this.sendMsg(client, { type: 'error', code: 'busy', detail: 'inBattle' });
    const def = campOf(this.zone.id);
    if (def === null) return refuse('noCampHere');
    const me = client.auth?.username ?? '';
    const near = nearCamp(def, ps.x, ps.z, CAMP_RANGE_M);
    const inRun = challengeActive(ud.flags) !== null;
    const nowMs = this.now();
    if (m.action === 'claim') {
      const why = await deps.repos.db.transaction(async (tx): Promise<CampRefusal | null> => {
        await deps.repos.players.lock(tx, ud.playerId);
        const held = await deps.repos.camps.of(tx, this.zone.id);
        const party = await deps.repos.creatures.party(tx, ud.playerId);
        const r = claimRefusal({
          enabled: true,
          campHere: true,
          near,
          heldBy: held === null ? null : held.ownerId === ud.playerId ? me : held.ownerName,
          me,
          holdsOne: (await deps.repos.camps.byOwner(tx, ud.playerId)) !== null,
          inRun,
          canFight: party.some((c) => c.hp > 0),
        });
        if (r !== null) return r;
        const ok = await deps.repos.camps.claim(tx, { zoneId: this.zone.id, ownerId: ud.playerId, ownerName: me, name: defaultCampName(me), guard: party }, new Date(nowMs));
        if (!ok) return 'campTaken';
        await deps.repos.audit.write(tx, { actorId: ud.playerId, action: 'camp.claim', subject: this.zone.id, detail: { guard: party.length } }, new Date(nowMs));
        return null;
      });
      if (why !== null) return refuse(why);
      await this.refreshCamp();
      this.presence.publish(CAMP_TOPIC, { zoneId: this.zone.id });
      this.sendMsg(client, { type: 'toast', level: 'success', text: 'The camp is yours. Your party will guard it while you are away. Decorate it at the fire.' });
      return;
    }
    // a raid: everything read fresh (the camp, its owner's presence and run, the raider's cooldown and lead)
    const read = await deps.repos.db.transaction(async (tx) => {
      const c = await deps.repos.camps.of(tx, this.zone.id);
      if (c === null || c.ownerId === ud.playerId) return { c, ownerInRun: false, wonToday: false, canFight: true };
      const ownerInRun = challengeActive(await deps.repos.progress.flags(tx, c.ownerId)) !== null;
      const wonToday = await raidedToday(deps.repos, tx, ud.playerId, this.zone.id, nowMs);
      const party = await deps.repos.creatures.party(tx, ud.playerId);
      return { c, ownerInRun, wonToday, canFight: party.some((x) => x.hp > 0) };
    });
    const c = read.c;
    const ownerOnline = c !== null && c.ownerId !== ud.playerId && (await deps.presenceMirror.lookup(c.ownerId)) !== null;
    const why = raidRefusal({
      enabled: true,
      campHere: true,
      near,
      heldBy: c === null ? null : c.ownerId === ud.playerId ? me : c.ownerName,
      me,
      inRun,
      canFight: read.canFight,
      ownerOnline,
      ownerInRun: read.ownerInRun,
      wonToday: read.wonToday,
      guardTop: c?.guardTop ?? 0,
      leadLevel: await this.leadLevel(ud.playerId),
    });
    if (why !== null || c === null) return refuse(why ?? 'campFree');
    ud.battleId = 'pending';
    ps.moving = false;
    try {
      const res = await this.battles.startCampRaid({ playerId: ud.playerId, sessionId: client.sessionId }, { ownerId: c.ownerId, ownerName: c.ownerName, zoneId: this.zone.id, guard: c.guard }, { x: ps.x, z: ps.z });
      if (!res.ok) {
        if (ud.battleId === 'pending') ud.battleId = null;
        this.sendMsg(client, { type: 'error', code: res.code, detail: res.detail });
        return;
      }
      this.sendMsg(client, { type: 'toast', level: 'info', text: `You challenge the guard of ${c.name}.` });
    } catch (e) {
      if (ud.battleId === 'pending') ud.battleId = null;
      throw e;
    }
  }

  /** A grass / surf encounter's battle: none without a usable creature, none below the lead's level under a repel. */
  private async startEncounter(client: ZoneClient, ud: ZoneUserData, ps: PlayerState, rolled: SpawnRecord): Promise<void> {
    const fail = (quietM: number): void => {
      if (ud.battleId === 'pending') ud.battleId = null;
      ud.encounterGraceM = Math.max(ud.encounterGraceM, quietM);
    };
    try {
      const first = await this.leadOf(ud.playerId);
      const lead = first?.level ?? 0;
      if (first === null || lead <= 0) return fail(ENCOUNTER_REFUSED_GRACE_M);
      // the first battles of an account are ones its lead can win
      const table = this.wildTable();
      const kind = rolled.medium === 'land' && table !== null ? gentleWild(rolled, table, ud.wins, first, this.state.timeOfDay, this.deps.content, this.kindRng!) : rolled;
      const rec = await this.sought(ud, kind);
      if (ud.repel?.kind === 'repel' && rec.level < lead) return fail(0);
      const res = await this.battles.startWild({ playerId: ud.playerId, sessionId: client.sessionId }, rec, { x: ps.x, z: ps.z });
      if (!res.ok) {
        fail(ENCOUNTER_REFUSED_GRACE_M);
        if (res.detail !== 'noUsableParty') this.sendMsg(client, { type: 'error', code: res.code, detail: res.detail });
      }
    } catch (e) {
      this.deps.log.error({ err: e }, 'startWild (grass) failed');
      fail(ENCOUNTER_REFUSED_GRACE_M);
    }
  }

  /** What an open quest asks for shows itself more often (game/kindEncounter.ts `wantedWild`); past the first battles, which are chosen to be won. */
  private async sought(ud: ZoneUserData, rec: SpawnRecord): Promise<SpawnRecord> {
    const table = this.wildTable();
    // the bells of Skyrend: whoever lit the lamps meets a serpyre in the town's grass now and then
    const guests = lampGuests(this.zone.id, ud.flags);
    if (table === null || ud.wins < GENTLE_WINS || (guests.length === 0 && !hasQuestSpecies(table))) return rec;
    const wanted = await this.deps.repos.db.transaction((tx) => wantedSpecies(tx, this.deps.repos, ud.playerId));
    return guestWild(rec, table, guests, wanted, this.state.timeOfDay, this.deps.content, this.kindRng!);
  }

  /** Phase D9: the first open-water (non-lava) sample along `angle` from (x, z), within FISH_REACH_M; null when none. */
  private waterAhead(x: number, z: number, angle: number): { readonly x: number; readonly z: number } | null {
    const dx = Math.sin(angle);
    const dz = Math.cos(angle);
    for (let d = FISH_SAMPLE_M; d <= FISH_REACH_M + 1e-9; d += FISH_SAMPLE_M) {
      const wx = x + dx * d;
      const wz = z + dz * d;
      if (isWater(this.heightfield, wx, wz) && !isLava(this.heightfield, wx, wz)) return { x: wx, z: wz };
    }
    return null;
  }

  /** Phase A: the movement solids of the interior gates `flags` leave shut (the shared empty array when none). */
  private closedGatesFor(flags: ReadonlySet<string>): readonly RectSolid[] {
    // followers with field powers: an unburnt bramble blocks this player like a shut gate (FIELD_POWERS on only)
    const brambles = this.deps.env.FIELD_POWERS === 'on' ? brambleSolidsFor(this.zone.id, flags) : [];
    if (interiorGates(this.zone.id).length === 0) return brambles.length === 0 ? NO_GATES : brambles;
    const shut = gatesClosedFor(this.zone.id, flags);
    return shut.length === 0 && brambles.length === 0 ? NO_GATES : [...shut.map((g) => g.solid), ...brambles];
  }

  /** Where a battle started at (x, z) forms: the hall's room arena inside an interior, else right here. */
  private battleAt(x: number, z: number): { readonly x: number; readonly z: number; readonly yaw: number | null } {
    const a = interiorArenaFor(this.zone.id, x, z);
    return a === null ? { x, z, yaw: null } : { x: a.x, z: a.z, yaw: a.yaw };
  }

  /** Authoritative teleport (warps, warp switches), snapped to walkable ground; false when nothing walkable is near. */
  private teleport(ud: ZoneUserData, ps: PlayerState, x: number, z: number): boolean {
    const snapped = isWalkable(this.heightfield, x, z) ? ([x, z] as const) : nearestWalkable(this.heightfield, x, z, 8);
    if (snapped === null) return false;
    this.setDown(ud, ps);
    // the seq echo carries the client
    ps.x = snapped[0];
    ps.z = snapped[1];
    ps.moving = false;
    ud.moved = true;
    return true;
  }

  /** Whoever is put somewhere stands there: a flight, a glide or a round of the bells does not go on from a place it never flew to. */
  private setDown(ud: ZoneUserData, ps: PlayerState): void {
    const c = this.clientOf(ud.playerId);
    if (ud.round != null && c !== undefined) this.endRound(c, ud.round, 'landed');
    ud.round = null;
    ud.glide = null;
    ud.airborne = false;
    delete ud.flyY;
    if (ps.flying) ps.flying = false;
    if (ps.alt !== 0) ps.alt = 0;
  }

  private inCellRange(cell: Cell, x: number, z: number): boolean {
    const c = cellOf(x, z);
    return Math.abs(c[0] - cell[0]) <= 1 && Math.abs(c[1] - cell[1]) <= 1;
  }

  // ─── spawns / battles ───────────────────────────────────────────────────────

  private async onEngageSpawn(client: ZoneClient, m: ClientPayload<'engageSpawn'>): Promise<void> {
    const ud = client.userData!;
    const ps = this.state.players.get(ud.playerId);
    if (ps === undefined) return;
    if (ud.battleId !== null || ud.tradeId !== null) return this.sendMsg(client, { type: 'error', code: 'busy', detail: 'inBattle' });
    const cell = ud.cell ?? cellOf(ps.x, ps.z);
    if (this.wild !== null) return this.engageWild(client, m.spawnId, false);
    const rec = this.spawns?.get(m.spawnId) ?? null;
    if (rec === null || !this.aoi.isNear(cell, rec.id)) return this.sendMsg(client, { type: 'error', code: 'notFound', detail: null });
    if (rec.medium === 'water' && !isWater(this.heightfield, ps.x, ps.z)) return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'needSurf' });
    // §30.6.3 repel: wild spawns below the lead's level refuse engagement (a notFound-equivalent toast)
    if (ud.repel?.kind === 'repel' && rec.level < (await this.leadLevel(ud.playerId))) {
      this.sendMsg(client, { type: 'toast', level: 'info', text: 'The repel keeps it away.' });
      return this.sendMsg(client, { type: 'error', code: 'notFound', detail: 'repelled' });
    }
    const verdict = this.spawns!.engage(rec.id, ud.playerId, this.now(), { x: ps.x, z: ps.z });
    if (verdict === 'notFound') return this.sendMsg(client, { type: 'error', code: 'notFound', detail: null });
    if (verdict === 'tooFar') return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'tooFar' });
    if (verdict === 'engaged') return this.sendMsg(client, { type: 'error', code: 'busy', detail: 'engaged' });
    const st = this.spawnStates.get(rec.id);
    if (st !== undefined) st.engagedBy = ud.playerId;
    ud.battleId = 'pending';
    const res = await this.battles.startWild({ playerId: ud.playerId, sessionId: client.sessionId }, rec, { x: ps.x, z: ps.z }).catch((e: unknown) => {
      this.deps.log.error({ err: e }, 'startWild failed');
      return { ok: false as const, code: 'internal' as const, detail: 'startFailed' };
    });
    if (!res.ok) {
      if (ud.battleId === 'pending') ud.battleId = null;
      this.spawns!.release(rec.id, 'playerLeft', this.now());
      if (st !== undefined) st.engagedBy = '';
      this.sendMsg(client, { type: 'error', code: res.code, detail: res.detail });
    }
  }

  private onBattleAction(client: ZoneClient, m: ClientPayload<'battleAction'>): void {
    const err = this.battles.action(client.userData!.playerId, m.battleId, m.turn, m.action, m.pos);
    if (err !== null) this.sendMsg(client, { type: 'error', code: err.code, detail: err.detail });
  }

  private onBattleResync(client: ZoneClient, m: ClientPayload<'battleResync'>): void {
    const msg = this.battles.resync(client.userData!.playerId, m.battleId);
    if (msg === null) return this.sendMsg(client, { type: 'error', code: 'notFound', detail: null });
    this.sendMsg(client, msg);
  }

  private battleHost(): BattleHost {
    return {
      send: (playerId, msg) => this.sendTo(playerId, msg),
      onLoad: (playerId, on) => {
        const at = this.deps.presenceStore.battleOf(playerId);
        if (on && at === null) this.deps.presenceMirror.setBattle(playerId, 'pending');
        else if (!on && at === 'pending') this.deps.presenceMirror.setBattle(playerId, null);
      },
      taken: (playerId) => this.raid?.holds(playerId) === true,
      onStart: (session) => this.onBattleStart(session),
      onEnd: (session, outcome) => this.onBattleEnd(session, outcome),
      onTurn: (session, events) => this.onBattleTurn(session, events),
      onProgress: (playerId, p) => {
        const ud = this.udOf(playerId);
        if (ud === undefined) return;
        if (p.flags !== undefined) this.applyFlags(ud, p.flags);
        if (p.badges !== undefined) {
          ud.badges = [...p.badges];
          this.applyFlags(ud, p.badges.map(badgeFlag));
        }
        if (p.inventory !== undefined) ud.inventory = { ...p.inventory };
      },
    };
  }

  private onBattleStart(session: BattleSession): void {
    const summary = new BattleSummary();
    summary.id = session.id;
    summary.format = session.format;
    summary.turn = session.state.turn;
    summary.x = session.x;
    summary.z = session.z;
    for (const seat of session.seats) {
      if (seat.playerId === null) continue;
      // §30.8.3: entering a battle cancels the player's trades (pending requests included)
      this.trades.cancelFor(seat.playerId);
      // a fight the player started from inside a scene ends the scene
      this.endScene(seat.playerId);
      summary.participants.push(seat.playerId);
      const ps = this.state.players.get(seat.playerId);
      if (ps !== undefined) {
        ps.inBattle = true;
        ps.moving = false;
      }
      const ud = this.udOf(seat.playerId);
      if (ud !== undefined) ud.battleId = session.id;
      this.deps.presenceMirror.setBattle(seat.playerId, session.id);
      // Phase D13: any other battle takes a queued player out of the ranked queue
      this.dropFromRankedQueue(seat.playerId);
    }
    // watching battles: the field, what each side is called and side 0's heading (the spectator ring's battle axis)
    for (const side of [0, 1] as const) {
      const core = session.state.sides[side];
      const seat = session.seats[side];
      const name = seat.playerId !== null ? (this.state.players.get(seat.playerId)?.name ?? '') : core.kind === 'npc' && core.trainerId !== null ? `${NPC_TRAINER_PREFIX}${core.trainerId}` : '';
      summary.trainers.push(name);
    }
    const lead = session.seats[0].playerId === null ? undefined : this.state.players.get(session.seats[0].playerId);
    summary.angle = lead?.angle ?? 0;
    this.writeWatchField(summary, session.state);
    this.state.battles.set(session.id, summary);
    this.metrics.battles = this.battles.size;
  }

  /** Watching battles: the summary's field after a turn (only what both fighters see: watch.ts). */
  private writeWatchField(summary: BattleSummary, state: BattleState): void {
    const next = watchField(state, this.deps.content);
    const cur = summary.field;
    while (cur.length > next.length) cur.pop();
    next.forEach((b, i) => {
      let row = cur.at(i);
      if (row === undefined) {
        row = new WatchBattlerState();
        cur.push(row);
      }
      row.side = b.side;
      row.pos = b.pos;
      row.species = b.species;
      row.flags = b.flags;
      row.level = b.level;
      row.hpPct = b.hpPct;
      row.status = b.status;
    });
  }

  /**
   * Watching battles: after every committed turn the summary takes the new field and players near the ring (never the
   * fighters) get the turn as `battleWatch`.
   */
  private onBattleTurn(session: BattleSession, events: readonly BattleEvent[]): void {
    const summary = this.state.battles.get(session.id);
    if (summary === undefined) return;
    summary.turn = session.state.turn;
    this.writeWatchField(summary, session.state);
    const watch = watchEvents(session.state, events, this.deps.content);
    if (watch.length === 0) return;
    const fighters = new Set(session.seats.map((s) => s.playerId));
    const msg: ServerMessage = { type: 'battleWatch', battleId: session.id, turn: session.state.turn, events: watch };
    this.state.players.forEach((ps, id) => {
      if (!fighters.has(id) && Math.hypot(ps.x - session.x, ps.z - session.z) <= SPECTATE_RANGE_M) this.sendTo(id, msg);
    });
  }

  /** The egg by the fire (content nightEgg.ts): a won fight finds the day's egg, when none rests already. */
  private async nightEgg(client: ZoneClient, ud: ZoneUserData): Promise<void> {
    const now = this.now();
    if (ud.wins < NIGHT_EGG.wins || now < ud.eggAskAt || ud.flags.has(nightEggFlag(dayKey(now)))) return;
    ud.eggAskAt = now + EGG_ASK_MS;
    const deps = this.deps;
    try {
      const r = await deps.repos.db.transaction((tx) => findNightEgg(tx, deps.repos, deps.content, ud.playerId, this.zone.id, deps.worldSeed, now));
      if (r === null || client.userData === undefined) return;
      this.applyFlags(ud, [r.flag]);
      this.sendMsg(client, progressionOnly({ flags: [r.flag] }));
      this.sendMsg(client, { type: 'nightEgg', eggId: r.egg.id, readyAt: readyAt(r.egg) });
    } catch (e) {
      deps.log.warn({ err: e, playerId: ud.playerId }, 'night egg failed');
    }
  }

  private onBattleEnd(session: BattleSession, outcome: Parameters<BattleHost['onEnd']>[1]): void {
    this.state.battles.delete(session.id);
    // Phase D14: a tower fight hands its result (already written in the end transaction) to the run
    if (session.tower === true) void this.tower.onBattleEnd(session, outcome).catch((e: unknown) => this.deps.log.error({ err: e }, 'tower onBattleEnd failed'));
    for (const seat of session.seats) {
      if (seat.playerId === null) continue;
      const ps = this.state.players.get(seat.playerId);
      if (ps !== undefined) ps.inBattle = false;
      const c = this.clientOf(seat.playerId);
      const ud = this.udOf(seat.playerId);
      if (ud !== undefined) {
        if (ud.battleId === session.id || ud.battleId === 'pending') ud.battleId = null;
        ud.encounterGraceM = Math.max(ud.encounterGraceM, ENCOUNTER_GRACE_M);
        if (typeof outcome === 'object' && (outcome.winner === seat.side || outcome.winner === 'caught')) {
          ud.wins += 1;
          if (c !== undefined && session.tower !== true && session.format !== 'pvp') void this.nightEgg(c, ud);
        }
      }
      this.deps.presenceMirror.setBattle(seat.playerId, null);
      if (c?.userData !== undefined && isRoamerSpawn(session.spawnId)) void this.trailMoved(c);
    }
    if (session.spawnId !== null && (this.spawns !== null || this.wild !== null)) {
      const release =
        outcome === 'playerLeft' ? 'playerLeft' : outcome === 'void' ? 'timeout' : outcome.winner === 'caught' ? 'caught' : outcome.winner === 'fled' ? 'fled' : 'ko';
      (this.wild ?? this.spawns)!.release(session.spawnId, release, this.now());
      if (this.wild !== null && release === 'fled') {
        const st = this.spawnStates.get(session.spawnId);
        if (st !== undefined) st.engagedBy = '';
      }
      if (release === 'playerLeft') {
        const st = this.spawnStates.get(session.spawnId);
        if (st !== undefined) st.engagedBy = '';
      }
    }
    this.metrics.battles = this.battles.size;
  }

  // ─── trades (§30.8.3) ───────────────────────────────────────────────────────

  private tradeRequestGuard(client: ZoneClient, targetId: string): { code: 'busy' | 'notAllowed'; detail: string } | null {
    if (client.userData!.battleId !== null) return { code: 'busy', detail: 'inBattle' };
    if (this.blockedBetween(client.userData!.playerId, targetId)) return { code: 'notAllowed', detail: 'unavailable' };
    if (this.asked.wait(client.userData!.playerId, targetId, this.now()) > 0) return { code: 'busy', detail: 'askedJustNow' };
    return this.challengeBlocker(client.userData!.playerId, targetId, true)?.code === 'inScene' ? { code: 'busy', detail: 'inScene' } : null;
  }

  private onTrade(client: ZoneClient, err: { readonly code: 'notFound' | 'notAllowed' | 'busy'; readonly detail: string | null } | null): void {
    if (err !== null && client.userData !== undefined) this.sendMsg(client, { type: 'error', code: err.code, detail: err.detail });
  }

  // ─── raids (§30.4.7, §30.9.2) ───────────────────────────────────────────────

  /** raid* messages; an id other than the open raid's (or no raid) → notFound, like a foreign battle id. */
  protected async onRaidMessage(client: ZoneClient, type: ClientMessageType, data: unknown): Promise<void> {
    const ud = client.userData!;
    const raid = this.raid;
    const m = data as { raidId: string };
    const reply = (e: { readonly code: 'notFound' | 'notAllowed' | 'busy' | 'internal'; readonly detail: string | null } | null): void => {
      if (e !== null && client.userData !== undefined) this.sendMsg(client, { type: 'error', code: e.code, detail: e.detail });
    };
    if (raid === null || m.raidId !== raid.id) return reply({ code: 'notFound', detail: null });
    switch (type) {
      case 'raidJoin': {
        const ps = this.state.players.get(ud.playerId);
        if (ps === undefined) return;
        if (ud.battleId !== null) return reply({ code: 'busy', detail: 'inBattle' });
        if (ud.tradeId !== null) return reply({ code: 'busy', detail: 'inTrade' });
        if (this.inScene(ud.playerId)) return reply({ code: 'busy', detail: 'inScene' });
        const h = raid.session.hotspot;
        if (Math.hypot(ps.x - h.x, ps.z - h.z) > RAID_JOIN_RANGE_M) return reply({ code: 'notAllowed', detail: 'tooFar' });
        const err = await raid.join(ud.playerId, this.now());
        if (err === null) this.sendMsg(client, { type: 'toast', level: 'success', text: raid.helpsOnly(ud.playerId) ? 'You joined the raid. It paid you today already: this time you help.' : 'You joined the raid.' });
        return reply(err);
      }
      case 'raidReady':
        return reply(raid.ready(ud.playerId));
      case 'raidAction': {
        const a = data as ClientPayload<'raidAction'>;
        return reply(raid.action(ud.playerId, a.round, a.action));
      }
      case 'raidCatch':
        return reply(await raid.catchAttempt(ud.playerId, (data as ClientPayload<'raidCatch'>).orb));
      case 'raidLeave':
        if (!raid.isParticipant(ud.playerId)) return reply({ code: 'notFound', detail: null });
        raid.leave(ud.playerId);
        return;
      default:
        return reply({ code: 'notAllowed', detail: 'unavailable' });
    }
  }

  /** Opens a raid at `h` (the scheduler, after winning the election; tests call it directly). */
  openRaid(h: RaidHotspot, now: number): RaidRunner {
    // giant raids: the boss's bar is set by the fighters present when the fight starts (GIANT_SEAT_HP)
    // Ewa Utopia: a den fights on the ground of the region it stands in
    const biome = regionAt(this.zone.id, h.x, h.z)?.biome ?? this.zone.biome;
    const session = new RaidSession(h, this.worldRng.fork(), this.deps.content, now, TERRAIN_BY_BIOME[biome], undefined, { seatScaledHp: true, lobbyFromFirstJoin: true });
    const runner = new RaidRunner(session, {
      repos: this.deps.repos,
      content: this.deps.content,
      clock: this.deps.clock,
      log: this.deps.log.child({ roomId: this.roomId, zoneId: this.zone.id, raidId: session.id }),
      zone: this.zone,
      host: {
        send: (playerId, msg) => this.sendTo(playerId, msg),
        setFighting: (playerId, raidId) => this.setRaidFighting(playerId, raidId),
        free: (playerId) => this.battles.ofPlayer(playerId) === null && (this.udOf(playerId)?.battleId ?? null) === null,
        onInventory: (playerId, inv) => {
          const ud = this.udOf(playerId);
          if (ud !== undefined) ud.inventory = { ...inv };
        },
        nameOf: (playerId) => this.state.players.get(playerId)?.name,
      },
      companions: (trainers) =>
        raidCompanionsFor(
          {
            repos: this.deps.repos, content: this.deps.content, zone: this.zone, now: this.now(), seed: this.deps.worldSeed,
            online: async (id) => (await this.deps.presenceMirror.lookup(id)) !== null,
          },
          h,
          trainers,
        ),
    });
    this.raid = runner;
    const rs = new RaidState();
    this.state.raid = rs;
    this.mirrorRaid(now);
    this.metrics.raid = true;
    return runner;
  }

  /** Fight start / end for one participant: frozen like a battle, REST party mutations refused (presence battle). */
  private setRaidFighting(playerId: string, raidId: string | null): void {
    const ud = this.udOf(playerId);
    const ps = this.state.players.get(playerId);
    if (raidId !== null) {
      this.trades.cancelFor(playerId);
      if (ud !== undefined && ud.battleId === null) ud.battleId = raidId;
      if (ps !== undefined) {
        ps.inBattle = true;
        ps.moving = false;
      }
      this.deps.presenceMirror.setBattle(playerId, raidId);
      return;
    }
    const current = this.raid?.id;
    if (ud !== undefined && ud.battleId === current) ud.battleId = null;
    if (ps !== undefined && this.battles.ofPlayer(playerId) === null) ps.inBattle = false;
    if (this.deps.presenceStore.battleOf(playerId) === current) this.deps.presenceMirror.setBattle(playerId, null);
  }

  /** Copies the session's view into the broadcast `state.raid` (only changed fields are written). */
  private mirrorRaid(now: number): void {
    const raid = this.raid;
    const rs = this.state.raid;
    if (raid === null || rs === null) return;
    mirrorRaidView(rs, raid.session.toState(now), (pid) => this.state.players.get(pid)?.name);
  }

  /** Dev only: the hotspot `RAID_OPEN_NOW` names (never in production), else null. */
  private forcedRaid(): string | null {
    const id = this.deps.env.RAID_OPEN_NOW;
    return id === undefined || id === '' || this.deps.env.NODE_ENV === 'production' ? null : id;
  }

  /** A hotspot's window is open (or it is the dev-forced one). */
  private raidOpen(h: RaidHotspot, now: number): boolean {
    return hotspotOpen(h, now) || this.forcedRaid() === h.id;
  }

  /** §30.2.8 step 7 (raid half) + §30.9.2 hotspot scheduling (every shard, once a second). */
  raidPass(now: number): void {
    if (now >= this.raidCheckAt) {
      this.raidCheckAt = now + 1000;
      this.scheduleRaids(now);
    }
    const raid = this.raid;
    if (raid === null) return;
    // the window ended with nobody in the lobby (whoever is in it may still start)
    if (raid.session.phase === 0 && raid.session.participants.size === 0 && !this.raidOpen(raid.session.hotspot, now)) raid.close(now);
    if (raid.finished(now)) {
      this.raid = null;
      this.state.raid = null;
      this.metrics.raid = false;
      this.raidAgainAt = now + RAID_AGAIN_MS;
      return;
    }
    raid.tick(now).catch((e: unknown) => this.deps.log.error({ err: e }, 'raid tick failed'));
    this.mirrorRaid(now);
  }

  /**
   * While a hotspot's window is open there is a raid at it, in every shard: one that is over makes room for the next. A raid pays each trainer
   * once a day, so nobody gains by staying, and nobody who arrives late finds an empty ring.
   */
  private scheduleRaids(now: number): void {
    if (this.raid !== null || now < this.raidAgainAt) return;
    const h = hotspotsFor(this.zone.id).find((x) => this.raidOpen(x, now));
    if (h !== undefined) this.openRaid(h, now);
  }

  // ─── challenges (§30.4.5) ───────────────────────────────────────────────────

  /**
   * Step 1 conditions, re-checked on accept: both present, within AOI and 12 m, not in battle/trade, not self.
   * `ignoreTrades` — the trade flow's own check (a requester is already marked as trading while its request is pending).
   */
  private challengeable(fromId: string, toId: string, ignoreTrades = false): boolean {
    if (fromId === toId) return false;
    return this.challengeBlocker(fromId, toId, ignoreTrades) === null;
  }

  /**
   * The step-1 condition that fails first, naming the side it belongs to (`challengeResult.reason`, additive), or
   * null when both may battle. `tooFar` is mutual; it names the challenger (the one who has to walk back).
   */
  private challengeBlocker(fromId: string, toId: string, ignoreTrades = false): ChallengeFailReason | null {
    const a = this.state.players.get(fromId);
    const b = this.state.players.get(toId);
    const ca = this.clientOf(fromId);
    const cb = this.clientOf(toId);
    if (a === undefined || ca?.userData === undefined) return { code: 'left', playerId: fromId };
    if (b === undefined || cb?.userData === undefined) return { code: 'left', playerId: toId };
    if (a.inBattle || ca.userData.battleId !== null) return { code: 'inBattle', playerId: fromId };
    if (b.inBattle || cb.userData.battleId !== null) return { code: 'inBattle', playerId: toId };
    // the bells of Skyrend: nobody is challenged out of the air
    if (ca.userData.round != null) return { code: 'inScene', playerId: fromId };
    if (cb.userData.round != null) return { code: 'inScene', playerId: toId };
    if (!ignoreTrades && ca.userData.tradeId !== null) return { code: 'trading', playerId: fromId };
    if (!ignoreTrades && cb.userData.tradeId !== null) return { code: 'trading', playerId: toId };
    const cell = ca.userData.cell ?? cellOf(a.x, a.z);
    if (!this.aoi.isNear(cell, toId) || Math.hypot(a.x - b.x, a.z - b.z) > CHALLENGE_RANGE_M) return { code: 'tooFar', playerId: fromId };
    // a cutscene is private: neither side is pulled out of one
    if (this.inScene(fromId)) return { code: 'inScene', playerId: fromId };
    if (this.inScene(toId)) return { code: 'inScene', playerId: toId };
    return null;
  }

  private onChallenge(client: ZoneClient, m: ClientPayload<'challenge'>): void {
    const ud = client.userData!;
    if (ud.battleId !== null) return this.sendMsg(client, { type: 'error', code: 'busy', detail: 'inBattle' });
    const blocker = m.targetId === ud.playerId ? null : this.challengeBlocker(ud.playerId, m.targetId);
    if (blocker?.code === 'inScene' && !this.blockedBetween(ud.playerId, m.targetId)) return this.sendMsg(client, { type: 'error', code: 'busy', detail: 'inScene' });
    if (m.targetId === ud.playerId || blocker !== null || this.blockedBetween(ud.playerId, m.targetId)) return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'unavailable' });
    if (this.asked.wait(ud.playerId, m.targetId, this.now()) > 0) return this.sendMsg(client, { type: 'error', code: 'busy', detail: 'askedJustNow' });
    const r = this.challenges.offer(ud.playerId, m.targetId, this.now());
    if (r === 'selfChallenge') return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'self' });
    if (r === 'duplicate' || r === 'targetBusy') return this.sendMsg(client, { type: 'error', code: 'busy', detail: r });
    const me = this.state.players.get(ud.playerId)!;
    this.sendTo(m.targetId, { type: 'challengeReceived', fromId: ud.playerId, fromName: me.name, expiresInMs: 45_000 });
    this.sendMsg(client, { type: 'toast', level: 'info', text: 'Challenge sent' });
  }

  private async onChallengeReply(client: ZoneClient, m: ClientPayload<'challengeReply'>): Promise<void> {
    const ud = client.userData!;
    const me = ud.playerId;
    const consumed = this.challenges.consume(m.fromId, me, this.now());
    if (!m.accept) {
      if (consumed) {
        this.asked.no(m.fromId, me, this.now());
        this.sendTo(m.fromId, { type: 'challengeResult', targetId: me, result: 'declined' });
      }
      return;
    }
    if (consumed) this.asked.yes(m.fromId, me);
    // step 3: re-check every condition of step 1 against current state — the accepter alone is told (spec), now
    // with the reason and the side it belongs to
    const blocker: ChallengeFailReason | null = !consumed ? { code: 'expired', playerId: m.fromId } : m.fromId === me ? { code: 'left', playerId: me } : this.challengeBlocker(m.fromId, me);
    if (blocker !== null) {
      this.sendMsg(client, { type: 'challengeResult', targetId: m.fromId, result: 'unavailable', reason: blocker });
      return;
    }
    const challenger = this.clientOf(m.fromId)!;
    const a = this.state.players.get(m.fromId)!;
    const b = this.state.players.get(me)!;
    const res = await this.battles.startPvp(
      { playerId: m.fromId, sessionId: challenger.sessionId },
      { playerId: me, sessionId: client.sessionId },
      this.battleAt((a.x + b.x) / 2, (a.z + b.z) / 2),
    );
    if (!res.ok) {
      // both players are told, with whose party / state stopped it (server finding: only the accepter was, and the
      // message could not say it was the accepter's own fainted party)
      const reason: ChallengeFailReason = { code: res.detail === 'noUsableParty' ? 'noUsableParty' : 'inBattle', playerId: res.playerId ?? me };
      this.sendMsg(client, { type: 'challengeResult', targetId: m.fromId, result: 'unavailable', reason });
      this.sendTo(m.fromId, { type: 'challengeResult', targetId: me, result: 'unavailable', reason });
    }
  }

  // ─── ranked queue (Phase D13) ───────────────────────────────────────────────

  private sendRanked(
    client: ZoneClient,
    rating: number,
    s:
      | { readonly state: 'idle'; readonly reason: RankedIdleReason }
      | { readonly state: 'queued'; readonly waitedMs: number }
      | { readonly state: 'matched'; readonly opponent: { readonly name: string; readonly rating: number } },
  ): void {
    const msg: ServerMessageOf<'rankedStatus'> = {
      type: 'rankedStatus',
      state: s.state,
      rating,
      waitedMs: s.state === 'queued' ? s.waitedMs : 0,
      window: s.state === 'queued' ? rankedWindow(s.waitedMs) : 0,
      opponent: s.state === 'matched' ? s.opponent : null,
      reason: s.state === 'idle' ? s.reason : null,
    };
    this.sendMsg(client, msg);
  }

  /** In a battle, trade, raid, crossing or an arena match already: may neither queue nor be moved to the arena. */
  private rankedBusy(ud: ZoneUserData): boolean {
    return (
      ud.battleId !== null ||
      ud.tradeId !== null ||
      ud.handover !== null ||
      ud.arrival !== null ||
      this.raid?.holds(ud.playerId) === true ||
      this.rankedArena.involving(ud.playerId) !== null
    );
  }

  /**
   * `rankedQueue { join | leave }`. Join refusals (`rankedStatus idle`): `busy` (battle / trade / raid / crossing /
   * an arena match), `party` (no creature with hp > 0). A second join keeps the first entry and its wait.
   */
  private async onRankedQueue(client: ZoneClient, m: ClientPayload<'rankedQueue'>): Promise<void> {
    const deps = this.deps;
    const ud = client.userData!;
    const row = await deps.repos.db.transaction(async (tx) => ({
      player: await deps.repos.players.byId(tx, ud.playerId),
      party: m.action === 'join' ? await deps.repos.creatures.party(tx, ud.playerId) : [],
    }));
    if (client.userData === undefined || row.player === null) return;
    const rating = row.player.rating;
    if (m.action === 'leave') {
      await deps.matchQueue.leave(ud.playerId);
      return this.sendRanked(client, rating, { state: 'idle', reason: 'left' });
    }
    if (this.rankedBusy(ud)) return this.sendRanked(client, rating, { state: 'idle', reason: 'busy' });
    if (!row.party.some((c) => c.hp > 0)) return this.sendRanked(client, rating, { state: 'idle', reason: 'party' });
    const now = this.now();
    const entry = await deps.matchQueue.join({ playerId: ud.playerId, name: row.player.username, rating, joinedAt: now });
    this.sendRanked(client, entry.rating, { state: 'queued', waitedMs: Math.max(0, now - entry.joinedAt) });
  }

  private dropFromRankedQueue(playerId: string): void {
    const deps = this.deps;
    void deps.matchQueue
      .leave(playerId)
      .then(async (removed) => {
        const c = this.clientOf(playerId);
        if (!removed || c === undefined) return;
        const row = await deps.repos.db.transaction((tx) => deps.repos.players.byId(tx, playerId));
        if (row !== null) this.sendRanked(c, row.rating, { state: 'idle', reason: 'busy' });
      })
      .catch((e: unknown) => deps.log.warn({ err: e, playerId }, 'ranked queue drop failed'));
  }

  /**
   * A match was made (broadcast): each player this room hosts is told `matched` and moved to the arena — a teleport
   * when this room IS the arena room, else the handover path into that exact room. A player who became busy since
   * queueing stops the match (`busy` to them, `RANKED_CANCEL_TOPIC` for everyone else). The destination side of a
   * crossing in progress (`arrival` set) leaves the player to the source room, which still owns them.
   */
  private async onRankedMatch(m: RankedMatch): Promise<void> {
    for (const seat of m.players) {
      const c = this.clientOf(seat.playerId);
      const ud = c?.userData;
      if (c === undefined || ud === undefined || ud.arrival !== null) continue;
      const other = m.players[0].playerId === seat.playerId ? m.players[1] : m.players[0];
      const cancel = (reason: RankedIdleReason): void => {
        this.sendRanked(c, seat.rating, { state: 'idle', reason });
        const players: [string, string] = [m.players[0].playerId, m.players[1].playerId];
        this.presence.publish(RANKED_CANCEL_TOPIC, { matchId: m.matchId, playerId: seat.playerId, players } satisfies RankedCancel);
      };
      // (a player in a cutscene is not paired at all; one that began this very moment still stops the match)
      if (ud.battleId !== null || ud.tradeId !== null || ud.handover !== null || this.inScene(ud.playerId) || this.raid?.holds(ud.playerId) === true) {
        cancel('busy');
        continue;
      }
      this.sendRanked(c, seat.rating, { state: 'matched', opponent: { name: other.name, rating: other.rating } });
      if (m.arenaRoomId === this.roomId) {
        const ps = this.state.players.get(seat.playerId);
        if (ps === undefined || !this.teleport(ud, ps, seat.x, seat.z)) cancel('cancelled');
        else ud.handoverCooldownUntil = this.now() + HANDOVER_COOLDOWN_MS;
        continue;
      }
      if (!(await this.seatHandover(c, m.zoneId, { x: seat.x, z: seat.z }, m.arenaRoomId))) cancel('cancelled');
    }
  }

  /** A match fell through: the arena room stops waiting; any room hosting the other player tells them. */
  private onRankedCancel(m: RankedCancel): void {
    this.rankedArena.cancel(m.matchId, m.playerId);
    for (const id of m.players) {
      if (id === m.playerId) continue;
      const c = this.clientOf(id);
      const ud = c?.userData;
      // mid-crossing players are told by the arena room once they land (rankedPass)
      if (c === undefined || ud === undefined || ud.arrival !== null || ud.handover !== null || ud.battleId !== null) continue;
      this.rankedArena.involving(id)?.notified.add(id);
      void this.deps.repos.db
        .transaction((tx) => this.deps.repos.players.byId(tx, id))
        .then((row) => {
          if (row !== null && this.clientOf(id) === c) this.sendRanked(c, row.rating, { state: 'idle', reason: 'cancelled' });
        })
        .catch(() => undefined);
    }
  }

  /** Tick step 9b: start each arena match whose players have both landed; expire or wind down cancelled ones. */
  private rankedPass(now: number): void {
    for (const p of this.rankedArena.list()) {
      if (p.starting) continue;
      const present = p.match.players.filter((s) => {
        const ud = this.clientOf(s.playerId)?.userData;
        return ud !== undefined && ud.arrival === null && ud.handover === null;
      });
      if (p.cancelled || now >= p.match.expiresAt) {
        for (const s of present) {
          if (p.notified.has(s.playerId)) continue;
          p.notified.add(s.playerId);
          const c = this.clientOf(s.playerId);
          if (c !== undefined && c.userData?.battleId === null) this.sendRanked(c, s.rating, { state: 'idle', reason: 'cancelled' });
        }
        if (now >= p.match.expiresAt || p.notified.size >= 2) this.rankedArena.delete(p.match.matchId);
        continue;
      }
      if (present.length === 2 && present.every((s) => this.clientOf(s.playerId)?.userData?.battleId === null)) {
        p.starting = true;
        void this.startRanked(p).catch((e: unknown) => {
          this.deps.log.error({ err: e, matchId: p.match.matchId }, 'ranked start failed');
          this.rankedArena.delete(p.match.matchId);
        });
      }
    }
  }

  /** Both players stand in the arena: the ordinary pvp start (Elo applies once per player at the end, §30.4.4). */
  private async startRanked(p: PendingRanked): Promise<void> {
    const [a, b] = p.match.players;
    const ca = this.clientOf(a.playerId);
    const cb = this.clientOf(b.playerId);
    const pa = this.state.players.get(a.playerId);
    const pb = this.state.players.get(b.playerId);
    if (ca === undefined || cb === undefined || pa === undefined || pb === undefined) {
      p.starting = false;
      return;
    }
    const res = await this.battles.startPvp(
      { playerId: a.playerId, sessionId: ca.sessionId },
      { playerId: b.playerId, sessionId: cb.sessionId },
      this.battleAt((pa.x + pb.x) / 2, (pa.z + pb.z) / 2),
    );
    this.rankedArena.delete(p.match.matchId);
    for (const [s, c] of [[a, ca], [b, cb]] as const) {
      if (c.userData === undefined) continue;
      const reason: RankedIdleReason = res.ok ? 'started' : res.detail === 'noUsableParty' && res.playerId === s.playerId ? 'party' : 'cancelled';
      this.sendRanked(c, s.rating, { state: 'idle', reason });
    }
  }

  // ─── handover (§30.2.7) ─────────────────────────────────────────────────────

  private async beginHandover(client: ZoneClient, dir: LinkDir): Promise<void> {
    const ud = client.userData!;
    const ps = this.state.players.get(ud.playerId);
    if (ps === undefined) return;
    const destId = this.zone.links[dir]!;
    const dest = zoneById(destId);
    // 1. gate: toast + push back 1 m along −d
    if (dest.gate !== null && !ud.badges.includes(dest.gate)) {
      this.sendMsg(client, { type: 'toast', level: 'warn', text: barredText(dest.gate) });
      const [vx, vz] = LINK_VECTORS[dir];
      this.pushBack(ps, vx, vz);
      ud.moved = true;
      return;
    }
    if (!(await this.seatHandover(client, destId, entryPoint(dest, dir, ps.x, ps.z)))) {
      const [vx, vz] = LINK_VECTORS[dir];
      this.pushBack(ps, vx, vz);
      ud.moved = true;
    }
  }

  /**
   * Steps 2–5 of a crossing to `destId` at `entry` (edge crossings and Phase C3 fast travel): reserve a seat on the
   * destination, record the presence reservation it validates, send the `handover`. False when the reservation failed
   * (`ud.handover` is cleared again).
   */
  private async seatHandover(client: ZoneClient, destId: ZoneId, entry: { readonly x: number; readonly z: number }, roomId?: string): Promise<boolean> {
    const deps = this.deps;
    const ud = client.userData!;
    ud.handover = 'reserving';
    // busy for the arena until the destination seats the player (its presence entry starts clean) or this fails
    deps.presenceMirror.setFlag(ud.playerId, 'crossing', true);
    try {
      // 2. reserve on the destination (shard 0 by preference; Phase D13: a ranked match names its arena room)
      const handover = { fromRoomId: this.roomId, x: entry.x, z: entry.z };
      const room = roomId !== undefined ? await zoneRoomById(roomId) : null;
      if (roomId !== undefined && room === null) throw new Error(`room ${roomId} is gone`);
      const seat = room !== null
        ? await reserveZoneSeat(room, { zoneId: destId, shard: Number(room.metadata?.shard ?? 0), ticket: deps.ticket, handover })
        : await takeZoneSeat(destId, deps.ticket, { handover });
      // 3. the reservation the destination validates
      await this.presence.setex(
        `ewa:handover:${ud.playerId}`,
        JSON.stringify({ fromRoomId: this.roomId, toRoomId: seat.roomId, sessionId: seat.sessionId, x: entry.x, z: entry.z, at: this.now() }),
        10,
      );
      const to = this.clientOf(ud.playerId);
      if (to === undefined || to.userData !== ud) {
        // their connection dropped meanwhile, or somebody else sits here now: no crossing hangs over whoever comes back
        ud.handover = null;
        if (this.udOf(ud.playerId) === ud) deps.presenceMirror.setFlag(ud.playerId, 'crossing', false);
        return false;
      }
      // 4. the whole ISeatReservation
      this.sendMsg(to, { type: 'handover', roomId: seat.roomId, seat, zoneId: destId, x: entry.x, z: entry.z });
      // 5.
      ud.handover = { toRoomId: seat.roomId, sentAt: this.now() };
      return true;
    } catch (e) {
      deps.log.error({ err: e, playerId: ud.playerId, dest: destId }, 'handover reservation failed');
      ud.handover = null;
      deps.presenceMirror.setFlag(ud.playerId, 'crossing', false);
      return false;
    }
  }

  /**
   * Phase C3 fast travel: a handover to a visited town's arrival point (content `arrivalPoint`: on its plaza, facing
   * the centre — not its `spawn`, which is on the west road in eight of the nine towns), free. Refused (toast + `error notAllowed <reason>`)
   * when the destination is not a town (`notTown`), not visited (`notVisited`), gated by a badge the player lacks
   * (`travelGated`), or while battling / trading / in a raid / mid-crossing (`travelBusy`), or inside the 3 s cooldown
   * (`travelCooldown`). Travelling to the zone the player stands in teleports them to its arrival point.
   */
  private async onFastTravel(client: ZoneClient, m: ClientPayload<'fastTravel'>): Promise<void> {
    if (m.beside !== undefined) return this.onVisit(client, m.beside);
    const ud = client.userData!;
    const ps = this.state.players.get(ud.playerId);
    if (ps === undefined) return;
    const now = this.now();
    const dest = zoneById(m.zoneId);
    const refuse = (detail: FastTravelRefusal, text: string): void => {
      this.sendMsg(client, { type: 'toast', level: 'warn', text });
      this.sendMsg(client, { type: 'error', code: 'notAllowed', detail });
    };
    // Ewa Utopia: a wild zone is reached at one of its camps the trainer has found (SPEC §3.22), never at its gate
    const camp = dest.kind === 'wild' && m.camp !== undefined ? utopiaCamp(m.camp) : null;
    if (dest.kind !== 'town' && camp === null) return refuse('notTown', 'Fast travel only goes to towns and the camps you have found.');
    if (camp !== null && !ud.flags.has(utopiaCampFlag(camp.id))) return refuse('campUnfound', `You have not found ${camp.name} yet.`);
    if (!ud.flags.has(visitedFlag(dest.id))) return refuse('notVisited', `You have not been to ${dest.name} yet.`);
    if (dest.gate !== null && !ud.badges.includes(dest.gate)) return refuse('travelGated', barredText(dest.gate));
    if (ud.battleId !== null || ud.tradeId !== null || ud.handover !== null || ud.spotted !== null || this.inScene(ud.playerId) || this.raid?.holds(ud.playerId) === true) {
      return refuse('travelBusy', 'You cannot travel right now.');
    }
    if (ud.round != null || ud.glide !== null || this.flying(ud) || this.airborne(ud)) return refuse('travelBusy', 'Come down first, then travel.');
    if (now < ud.fastTravelReadyAt) return refuse('travelCooldown', 'Catch your breath before travelling again.');
    ud.fastTravelReadyAt = now + FAST_TRAVEL_COOLDOWN_MS;
    const land = camp !== null ? camp.land : arrivalPoint(dest.id);
    if (dest.id === this.zone.id) {
      if (!this.teleport(ud, ps, land.x, land.z)) return refuse('travelBlocked', 'Something blocks the way.');
      ps.angle = land.angle;
      this.sendMsg(client, { type: 'toast', level: 'info', text: `Back at ${camp?.name ?? dest.name}.` });
      return;
    }
    if (!(await this.seatHandover(client, dest.id, land))) refuse('travelFailed', 'Travel failed. You stay here.');
  }

  /**
   * Where somebody who comes to `targetId` stands: beside them, at the door of the hall they are in, or null (not here, on a round of the bells, or over
   * water, a cut-off crag or in the air with no ground near that the town reaches).
   */
  besideSpot(targetId: string, visitorId: string): { readonly x: number; readonly z: number } | null {
    const ps = this.state.players.get(targetId);
    if (ps === undefined || this.udOf(targetId)?.round != null) return null;
    const hall = interiorAt(this.zone.id, ps.x, ps.z);
    const at = hall === null ? ps : hall.door;
    const open = (x: number, z: number): boolean => isWalkable(this.heightfield, x, z) && this.mayLand(x, z) && interiorAt(this.zone.id, x, z) === null;
    for (let r = BESIDE_M; r <= BESIDE_FAR_M; r += 1) {
      for (const a of besideAngles(visitorId)) {
        const [x, z] = [at.x + Math.cos(a) * r, at.z + Math.sin(a) * r];
        if (open(x, z)) return { x, z };
      }
    }
    return null;
  }

  /**
   * `fastTravel { beside }` (.design/together.md): to an accepted friend, or to a guild mate who calls the guild now. The rules of travel stay (the zone
   * visited, its badge held, nothing going on); once a minute. The place comes from the friend's own room, so the visitor lands in that copy of the zone.
   */
  private async onVisit(client: ZoneClient, targetId: string): Promise<void> {
    const deps = this.deps;
    const ud = client.userData!;
    const ps = this.state.players.get(ud.playerId);
    if (ps === undefined || targetId === ud.playerId) return;
    const refuse = (detail: FastTravelRefusal, text: string): void => {
      this.sendMsg(client, { type: 'toast', level: 'warn', text });
      this.sendMsg(client, { type: 'error', code: 'notAllowed', detail });
    };
    const rest = await this.waitLeft(waitKey.visit(ud.playerId));
    if (rest > 0) return refuse('travelCooldown', `Catch your breath first: ${Math.ceil(rest / 1000)} seconds.`);
    const busy = (): boolean => ud.battleId !== null || ud.tradeId !== null || ud.handover !== null || ud.arrival !== null || ud.spotted !== null || ud.round != null || ud.glide !== null || this.flying(ud) || this.airborne(ud) || this.inScene(ud.playerId) || this.raid?.holds(ud.playerId) === true;
    if (busy()) return refuse('travelBusy', 'You cannot travel right now.');
    const calling = ud.guildId !== null && (await this.presence.get(callKey(targetId))) === ud.guildId;
    const { name, open, closed } = await deps.repos.db.transaction(async (tx) => {
      const row = await deps.repos.players.byId(tx, targetId);
      const blocked = await deps.repos.social.blockedEither(tx, ud.playerId, targetId);
      return { name: row?.username ?? '', closed: !calling && row?.visitsFrom === 'nobody', open: row !== null && row.bannedAt === null && !blocked && (calling || (await deps.repos.social.areFriends(tx, ud.playerId, targetId))) };
    });
    if (!open) return refuse('friendClosed', 'You can go to a friend, or to a guild mate who is calling.');
    const again = await this.waitLeft(waitKey.pair(ud.playerId, targetId));
    if (again > 0) return refuse('travelCooldown', `You were with ${name} a moment ago. Again in ${Math.ceil(again / 60_000)} min.`);
    const at = await deps.presenceMirror.lookup(targetId);
    if (at === null) return refuse('friendGone', `${name} is not in the world now.`);
    // whoever wants no visits reads like whoever is in a battle: nobody has to explain themselves to a friend
    if (closed || at.arena === true || at.dream === true || at.den === true || at.scene === true || at.crossing === true) return refuse('friendBusy', `${name} is somewhere you cannot follow. Try again in a while.`);
    const dest = zoneById(at.zoneId);
    if (!ud.flags.has(visitedFlag(dest.id))) return refuse('notVisited', `${name} is in ${dest.name}, and you have not been there yet.`);
    if (dest.gate !== null && !ud.badges.includes(dest.gate)) return refuse('travelGated', barredText(dest.gate));
    // the answers took a moment: still free to go?
    if (busy()) return refuse('travelBusy', 'You cannot travel right now.');
    const room = at.roomId === this.roomId ? this : localRoom(at.roomId);
    const spot = room instanceof ZoneRoom ? room.besideSpot(targetId, ud.playerId) : null;
    if (spot === null) return refuse('friendBusy', `There is no room to stand beside ${name} right now.`);
    const told = async (): Promise<void> => {
      await this.waitFrom(waitKey.visit(ud.playerId), VISIT_COOLDOWN_MS);
      await this.waitFrom(waitKey.pair(ud.playerId, targetId), VISIT_PAIR_MS);
      void this.presence.publish(arenaTopic(targetId), { type: 'toast', level: 'info', text: `${client.auth?.username ?? ps.name} came to you.` });
    };
    if (at.roomId === this.roomId) {
      if (!this.teleport(ud, ps, spot.x, spot.z)) return refuse('travelBlocked', 'Something blocks the way.');
      return told();
    }
    if (await this.seatHandover(client, dest.id, spot, at.roomId)) return told();
    refuse('travelFailed', 'Travel failed. You stay here.');
  }

  /** How long a waiting time in presence still runs (ms), 0 when it is over. */
  private async waitLeft(key: string): Promise<number> {
    const until = Number(await this.presence.get(key));
    return Number.isFinite(until) ? Math.max(0, until - this.now()) : 0;
  }

  private async waitFrom(key: string, ms: number): Promise<void> {
    await this.presence.setex(key, String(this.now() + ms), Math.ceil(ms / 1000));
  }

  /** `interact { kind: 'wave' }`: a wave meant for one trainer. Answered within half a minute, both cheer, or high five when they stand close. */
  private async onWave(client: ZoneClient, ud: ZoneUserData, ps: PlayerState, targetId: string): Promise<void> {
    const other = this.state.players.get(targetId);
    if (other === undefined || targetId === ud.playerId) return this.sendMsg(client, { type: 'error', code: 'notFound', detail: null });
    const far = Math.hypot(other.x - ps.x, other.z - ps.z);
    if (far > WAVE.rangeM) return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'tooFar' });
    const emote = (p: PlayerState, n: number): void => { p.emote = n; this.emoteSetAt.set(p.id, this.now()); };
    // whoever is blocked sees themselves wave, and hears nothing else: no wall to find
    const r = this.blockedBetween(ud.playerId, targetId) ? 'quiet' : this.waves.wave(ud.playerId, targetId, this.now());
    if (r !== 'answered') {
      emote(ps, 1);
      if (r === 'sent') this.sendTo(targetId, { type: 'waved', fromId: ud.playerId, from: ps.name, back: false, gift: null });
      return;
    }
    const both = far <= WAVE.highFiveM ? 8 : 2;
    emote(ps, both);
    if (!other.inBattle) emote(other, both);
    const deps = this.deps;
    const now = new Date(this.now());
    const day = new Date(Math.floor(now.getTime() / 86_400_000) * 86_400_000);
    const gifts = await deps.repos.db.transaction(async (tx) => {
      const out = new Map<string, number>();
      const pair = [ud.playerId, targetId].sort();
      // one at a time per trainer, or two meetings at once would both be the last of the day
      await deps.repos.players.lockMany(tx, pair);
      if (!(await deps.repos.greetings.meet(tx, ud.playerId, targetId, this.zone.id, now))) return out;
      for (const id of pair) {
        if ((await deps.repos.greetings.newSince(tx, id, day)) > WAVE.giftsADay) continue;
        // a full stack takes nothing, and the two have met all the same
        const had = await deps.repos.inventory.qty(tx, id, WAVE.gift);
        const have = await deps.repos.inventory.grant(tx, id, WAVE.gift, 1);
        if (have > had) out.set(id, have);
      }
      return out;
    });
    for (const [id, who] of [[ud.playerId, other], [targetId, ps]] as const) {
      const c = this.clientOf(id);
      if (c === undefined) continue;
      const have = gifts.get(id);
      if (have !== undefined) {
        if (c.userData !== undefined) c.userData.inventory[WAVE.gift] = have;
        this.sendMsg(c, { type: 'inventoryDelta', items: { [WAVE.gift]: have }, money: null, creaturesAdded: [], creaturesRemoved: [], creaturesUpdated: [] });
      }
      this.sendMsg(c, { type: 'waved', fromId: who.id, from: who.name, back: true, gift: have === undefined ? null : WAVE.gift });
    }
  }

  /** `interact { kind: 'call' }`: tells every guild mate who is in the world where this trainer is, and lets them come for `CALL.lastsMs`. */
  private async onCallGuild(client: ZoneClient, ud: ZoneUserData, ps: PlayerState): Promise<void> {
    const deps = this.deps;
    const say = (level: 'info' | 'success', text: string): void => this.sendMsg(client, { type: 'toast', level, text });
    const now = this.now();
    if (ud.guildId === null) return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: null });
    const wait = await this.waitLeft(waitKey.call(ud.playerId));
    if (wait > 0) return say('info', `You called a moment ago. Again in ${Math.ceil(wait / 60_000)} min.`);
    const guildId = ud.guildId;
    const { members, blocked } = await deps.repos.db.transaction(async (tx) => ({ members: await deps.repos.social.guildMembers(tx, guildId), blocked: new Set(await deps.repos.social.blockPeers(tx, ud.playerId)) }));
    const here: string[] = [];
    for (const x of members) if (x.playerId !== ud.playerId && !blocked.has(x.playerId) && (await deps.presenceMirror.lookup(x.playerId)) !== null) here.push(x.playerId);
    if (here.length === 0) return say('info', 'Nobody else of your guild is in the world now.');
    await this.waitFrom(waitKey.call(ud.playerId), CALL.againMs);
    const until = now + CALL.lastsMs;
    await this.presence.setex(callKey(ud.playerId), guildId, CALL.lastsMs / 1000);
    const raid = this.raid === null ? null : this.raid.session.hotspot.boss.species;
    for (const id of here) void this.presence.publish(arenaTopic(id), { type: 'guildCall', fromId: ud.playerId, from: ps.name, zoneId: this.zone.id, raid, until });
    say('success', `${here.length === 1 ? 'One guild mate hears' : `${here.length} guild mates hear`} you. They can come for five minutes.`);
  }

  /**
   * After a defeat (SPEC §3.30): the whole team is out and the trainer asks to be seen to. In a town they are healed where
   * they stand; elsewhere they wake at the healer of the nearest town they know, or at a found camp of Ewa Utopia
   * (content `restWhere`). It costs nothing and moves nothing but the team's health and the trainer's place. The place is
   * written with the healing, so whoever closes the game on the way there wakes there too. Refused while one of the team
   * can still fight, so it is never a way to travel or a free potion.
   */
  private async onNeedRest(client: ZoneClient): Promise<void> {
    const deps = this.deps;
    const ud = client.userData!;
    const ps = this.state.players.get(ud.playerId);
    if (ps === undefined) return;
    const refuse = (detail: RestRefusal, text: string): void => {
      this.sendMsg(client, { type: 'toast', level: 'info', text });
      this.sendMsg(client, { type: 'error', code: 'notAllowed', detail });
    };
    const busy = ud.battleId !== null || ud.tradeId !== null || ud.handover !== null || ud.arrival !== null || ud.spotted !== null || ud.glide !== null || this.flying(ud) || this.airborne(ud) || this.inScene(ud.playerId) || this.raid?.holds(ud.playerId) === true;
    if (busy) return refuse('restBusy', 'Not just now. Finish this first.');
    const where = restWhere(this.zone.id, ps, ud.flags, ud.badges);
    if (where === null) return refuse('restBusy', 'Not here.');
    const land = where.at === 'here' ? null : restLanding(where);
    // nothing else may begin with this trainer while the team is healed (a second press, a challenge taken, a step into the grass)
    ud.battleId = 'pending';
    ps.moving = false;
    const mend = deps.repos.db.transaction(async (tx): Promise<readonly CreatureInstance[] | RestRefusal> => {
      await deps.repos.players.lock(tx, ud.playerId);
      const team = await deps.repos.creatures.party(tx, ud.playerId);
      if (team.some((c) => c.hp > 0)) return 'restNotNeeded';
      if (team.every((c) => isFallen(c))) return 'restFallen';
      const up = await healParty(tx, deps.repos, deps.content, ud.playerId, new Date(this.now()));
      if (land !== null) await deps.repos.players.setPosition(tx, ud.playerId, where.zoneId, land.x, land.z, land.angle);
      return up;
    });
    ud.mending = mend.then(
      (up) => {
        if (land !== null && typeof up !== 'string') ud.resting = { zoneId: where.zoneId, x: land.x, z: land.z, angle: land.angle };
      },
      () => undefined, // the failure is this message's to answer (below), not the one who leaves
    );
    let party: readonly CreatureInstance[] | RestRefusal;
    try {
      party = await mend;
      await ud.mending;
    } finally {
      ud.mending = null;
      if (ud.battleId === 'pending') ud.battleId = null;
    }
    if (typeof party === 'string') {
      return refuse(party, party === 'restNotNeeded' ? 'Somebody in your team can still fight.' : 'Nobody in your party will fight again. Take others from your box.');
    }
    const here = this.clientOf(ud.playerId);
    if (here === undefined || here.userData !== ud) return;
    this.setLead(ud, ps, party);
    this.sendMsg(here, { type: 'inventoryDelta', items: {}, money: null, creaturesAdded: [], creaturesRemoved: [], creaturesUpdated: [...party] });
    if (land === null) return;
    if (where.zoneId === this.zone.id) {
      ud.resting = null;
      if (this.teleport(ud, ps, land.x, land.z)) ps.angle = land.angle;
      return;
    }
    // no way there just now: the team is healed all the same, and the trainer stays where they are
    // (whoever is away just now wakes in that bed after all, unless they come back first: `onReconnect`)
    if (!(await this.seatHandover(here, where.zoneId, land)) && this.clientOf(ud.playerId)?.userData === ud) ud.resting = null;
  }

  private pushBack(ps: PlayerState, vx: number, vz: number): void {
    const nx = ps.x - vx * PUSHBACK_M;
    const nz = ps.z - vz * PUSHBACK_M;
    if (isWalkable(this.heightfield, nx, nz)) {
      ps.x = nx;
      ps.z = nz;
      return;
    }
    const s = nearestWalkable(this.heightfield, nx, nz, 4);
    if (s !== null) {
      ps.x = s[0];
      ps.z = s[1];
    }
  }

  /** Destination: the one authoritative position write of a crossing. */
  private async onHandoverAck(client: ZoneClient, m: ClientPayload<'handoverAck'>): Promise<void> {
    const deps = this.deps;
    const ud = client.userData!;
    const arrival = ud.arrival;
    if (arrival === null || m.roomId !== this.roomId || m.seat !== client.sessionId) return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'noHandover' });
    ud.arrival = null;
    const ps = this.state.players.get(ud.playerId);
    const x = ps?.x ?? arrival.x;
    const z = ps?.z ?? arrival.z;
    const touched = await deps.repos.db.transaction(async (tx) => {
      await deps.repos.players.setPosition(tx, ud.playerId, this.zone.id, x, z, ps?.angle ?? 0);
      return advanceQuests(tx, deps.repos, ud.playerId, [{ kind: 'reachZone', zoneId: this.zone.id }], this.now());
    });
    if (touched.length > 0) this.sendMsg(client, progressionOnly({ questProgress: touched }));
    this.presence.publish(`ewa:handover:done:${arrival.fromRoomId}`, { playerId: ud.playerId });
    this.presence.del(`ewa:handover:${ud.playerId}`);
  }

  /** Source: the destination confirmed — remove without a position write (4002 path). */
  private onHandoverDone(playerId: string): void {
    const c = this.clientOf(playerId);
    if (c?.userData === undefined) return;
    c.userData.handoverDone = true;
    c.leave(CLOSE_CODES.handoverComplete);
  }

  /** A takeover or ban (`replaced`), or an admin kick (`notice`: a toast, then `kicked`, so no reconnection window). */
  private onKick(m: KickPush): void {
    if (m.exceptRoomId === this.roomId) return;
    const c = this.clientOf(m.playerId);
    if (c?.userData === undefined) {
      // a dropped connection: the place kept for it is given up
      this.held.drop(m.playerId);
      return;
    }
    c.userData.closed = true;
    if (m.notice !== undefined) {
      this.sendMsg(c, { type: 'toast', level: 'warn', text: m.notice });
      c.leave(CLOSE_CODES.kicked);
      return;
    }
    this.sendMsg(c, { type: 'error', code: 'busy', detail: 'replaced' });
    c.leave(CLOSE_CODES.replaced);
  }

  /** An admin grant for a player in this room: the bag copy (HM walkability, rods) follows, the client hears it. */
  private onAdminGrant(m: AdminGrantPush): void {
    const ud = this.udOf(m.playerId);
    if (ud === undefined) return;
    for (const [item, qty] of Object.entries(m.items)) {
      if (qty > 0) ud.inventory[item] = qty;
      else delete ud.inventory[item];
    }
    const c = this.clientOf(m.playerId);
    if (c === undefined) return;
    this.sendMsg(c, { type: 'inventoryDelta', items: { ...m.items }, money: null, creaturesAdded: [...m.creaturesAdded], creaturesRemoved: [], creaturesUpdated: [], placement: { ...m.placement } });
    this.sendMsg(c, { type: 'toast', level: 'success', text: m.text });
  }

  // ─── tick (§30.2.8, verbatim order) ─────────────────────────────────────────

  /** `dtMs`: the 50 ms periods this run stands for (N1: normally one; after a stall, every period that passed). */
  tick(dtMs: number = ZoneRoom.TICK_MS): void {
    const t0 = performance.now();
    const now = this.now();
    this.lastTickAt = now;
    const state = this.state;
    // 1. N1: `tick` counts 50 ms periods, so `tick × 50` stays a true server clock for the client's interpolation
    state.tick += Math.max(1, Math.round(dtMs / ZoneRoom.TICK_MS));
    state.timeOfDay = (now % ZoneRoom.DAY_LENGTH_MS) / ZoneRoom.DAY_LENGTH_MS;
    if (this.guildLook?.due(now) === true) void this.lookAtGuilds();
    // 1a. weather from real life: once a minute each player with a city reads the lookup cache (a stale place
    // refreshes in the background) and hears a change
    if (now - this.realWeatherCheckedAt >= REAL_WEATHER_CHECK_MS) {
      this.realWeatherCheckedAt = now;
      for (const c of this.clients) {
        const ud = (c as ZoneClient).userData;
        if (ud === undefined || ud.weatherCity === null) continue;
        const k = this.deps.realWeather.peek(ud.weatherCity);
        if (k !== null && k !== ud.realWeather) {
          ud.realWeather = k;
          this.sendMsg(c as ZoneClient, { type: 'realWeather', kind: k });
        }
      }
    }
    // 1a'. honor shapes the world: the zone's shadow level from its season tally, read once a minute
    if (now - this.shadowCheckedAt >= SHADOW_CHECK_MS && !this.shadowReading) {
      this.shadowCheckedAt = now;
      void this.readShadow(now);
    }
    // 1b. Phase D7 weather: one rng draw per bucket change, the field written only when it differs
    const bucket = weatherBucket(now);
    if (bucket !== this.weatherBucketAt && this.deps.env.WORLD_WEATHER !== 'off') {
      this.weatherBucketAt = bucket;
      const w = weatherAt(this.deps.worldSeed, this.zone, now);
      if (state.weather !== w) state.weather = w;
      // Ewa Utopia: each region's own weather, for the clients to draw where they stand
      const map = this.zone.kind === 'wild' ? regionMapOf(this.zone.id) : null;
      if (map !== null) {
        const rw = map.regions.map((r) => `${r.id}=${this.regionWeather(r.id)}`).join(',');
        if (state.regionWeather !== rw) state.regionWeather = rw;
      }
    }
    // 2. budget refill (inputs are applied when they arrive): the run's periods, so the refill keeps pace with real time
    for (const c of this.clients) if (c.userData !== undefined) creditOnTick(c.userData, dtMs);
    // 3. emote timers (+ S8: `moving` clears once inputs stop, so remote avatars stop their walk cycle)
    for (const [pid, at] of this.emoteSetAt) {
      const ps = state.players.get(pid);
      // the wheel's emotes (7 the breakdance, 8..14) play longer than the 2 s emote cards
      if (at + (ps !== undefined ? emoteLengthMs(ps.emote) : EMOTE_MS) > now) continue;
      if (ps !== undefined) ps.emote = 0;
      this.emoteSetAt.delete(pid);
    }
    for (const c of this.clients) {
      const ud = c.userData;
      if (ud === undefined || now - ud.lastInputAt < IDLE_MS) continue;
      const ps = state.players.get(ud.playerId);
      if (ps !== undefined && ps.moving) ps.moving = false;
    }
    // 3b. cutscenes that ran past their time
    this.expireScenes(now);
    // 3c. who still sits at a fire
    this.fireside.tick((id) => state.players.get(id));
    // 4. AOI pass
    this.aoiPass();
    // 5. spawns (a creature somebody still fights is not free, however long the fight takes)
    for (const s of this.battles.all()) if (s.spawnId !== null) (this.wild ?? this.spawns)?.keep(s.spawnId, now);
    this.spawnPass(now);
    // 6. handover triggers
    this.handoverPass(now);
    // 7. battles (deadlines, auto-actions, resolution, persistence) — async, guarded by `resolving`
    this.battles.tick(now).catch((e: unknown) => this.deps.log.error({ err: e }, 'battles.tick failed'));
    this.raidPass(now);
    // 8. trades — 120 s inactivity cancel
    this.trades.tick(now);
    // 9. challenges 45 s TTL
    for (const c of this.challenges.sweep(now)) {
      this.asked.no(c.fromId, c.toId, now);
      this.sendTo(c.fromId, { type: 'challengeResult', targetId: c.toId, result: 'expired' });
    }
    // 9a. the bells of Skyrend: a round whose wicks have burnt down
    this.roundPass(now);
    // 9a'. the ring anvil of Cinderhold: whoever walked off has no iron in the fire
    this.ringForge?.tick(this.smith);
    this.nightLine?.tick(this.smith);
    this.homeward?.tick(dtMs, this.walker);
    // 9b. Phase D13: ranked matches waiting in this arena room
    if (this.rankedArena.size > 0) this.rankedPass(now);
    // 9c. trainer sight: a spotted player whose client never sent the trainer's interact fights anyway
    for (const c of this.clients) {
      const sp = c.userData?.spotted;
      if (sp === undefined || sp === null || sp.checking || now - sp.at < SPOT_TIMEOUT_MS || this.inScene(c.userData!.playerId)) continue;
      sp.at = now;
      const ps = this.state.players.get(c.userData!.playerId);
      if (ps !== undefined) void this.startSpotted(c, c.userData!, ps, sp.trainerId);
    }
    // 10. metrics: tick duration ring (p50/p99), 1 s rates, one info line per room every 60 s
    const ms = performance.now() - t0;
    recordTick(this.metrics, ms);
    rollRoomMetrics(this.metrics, now);
    if (now >= this.nextLogAt) {
      if (this.nextLogAt !== 0) this.deps.log.info(roomLogLine(this.metrics), 'room metrics');
      this.nextLogAt = now + LOG_EVERY_MS;
    }
    if (ms > 40) {
      this.overruns += 1;
      this.metrics.tickOverruns += 1;
      if (this.overruns === 3) this.deps.log.warn({ roomId: this.roomId, ms }, 'tick overrun');
    } else {
      this.overruns = 0;
    }
  }

  /** §30.2.5 tick steps 1–2. */
  aoiPass(): void {
    const moved: PlayerState[] = [];
    for (const c of this.clients) {
      const ud = c.userData;
      if (ud === undefined || ud.replaced || !ud.moved) continue;
      const ps = this.state.players.get(ud.playerId);
      if (ps === undefined) continue;
      ud.moved = false;
      moved.push(ps);
      const to = cellOf(ps.x, ps.z);
      const from = this.aoi.viewerCell(ud.playerId);
      if (from !== null && from[0] === to[0] && from[1] === to[1]) {
        ud.cell = to;
        continue;
      }
      const { show, hide } = this.aoi.moveViewer(ud.playerId, from, to);
      for (const e of show) c.view?.add(e);
      for (const e of hide) c.view?.remove(e);
      this.metrics.aoiAdds += show.length;
      this.metrics.aoiRemoves += hide.length;
      ud.cell = to;
    }
    for (const ps of moved) {
      const { entered, left } = this.aoi.place(ps);
      for (const v of entered) this.clientOf(v)?.view?.add(ps);
      for (const v of left) this.clientOf(v)?.view?.remove(ps);
      this.metrics.aoiAdds += entered.length;
      this.metrics.aoiRemoves += left.length;
    }
  }

  /** §30.2.8 step 5 + §30.2.5 step 3. R8: `state.spawns.set` precedes `view.add` (schema 5 refuses detached adds). */
  spawnPass(now: number): void {
    if (this.wild !== null) { this.wildPass(now); return; }
    // WILD_ENCOUNTERS=grass: no creature stands in the overworld (the director stays for the live-ops mods it carries)
    if (this.spawns === null || this.deps.env.WILD_ENCOUNTERS === 'grass') return;
    const players = [...this.state.players.values()].map((p) => ({ x: p.x, z: p.z }));
    const r = this.spawns.tick(now, this.state.timeOfDay, players);
    for (const rec of r.spawned) this.addSpawn(rec, now);
    for (const id of r.despawned) {
      const st = this.spawnStates.get(id);
      if (st === undefined) continue;
      for (const v of this.aoi.removeEntity(st)) this.clientOf(v)?.view?.remove(st);
      this.state.spawns.delete(id);
      this.spawnStates.delete(id);
    }
    for (const id of r.freed) {
      const st = this.spawnStates.get(id);
      if (st !== undefined) st.engagedBy = '';
    }
    this.metrics.spawns = this.spawnStates.size;
  }

  private addSpawn(rec: SpawnRecord, now: number): void {
    const st = new SpawnState();
    st.id = rec.id;
    st.speciesId = rec.speciesId;
    st.level = rec.level;
    st.x = rec.x;
    st.z = rec.z;
    st.isAlpha = rec.isAlpha;
    st.isShiny = rec.isShiny === true;
    st.engagedBy = '';
    st.despawnAtTick = this.state.tick + Math.ceil((rec.despawnAt - now) / ZoneRoom.TICK_MS);
    if ('tier' in rec) {
      // Ewa Utopia: a roamer (its level is the viewer's to work out from the tier and the roll)
      const w = rec as WildRecord;
      st.heading = w.heading; st.mode = WILD_MODES.indexOf(w.mode); st.tier = WILD_TIERS.indexOf(w.tier); st.levelRoll = w.levelRoll; st.herd = w.herd;
    }
    this.state.spawns.set(rec.id, st);
    this.spawnStates.set(rec.id, st);
    const { entered } = this.aoi.place(st);
    for (const v of entered) this.clientOf(v)?.view?.add(st);
  }

  // ─── Ewa Utopia: roaming creatures (SPEC §3.22) ────────────────────────────

  /** The weather of a region of this wild zone now (`WORLD_WEATHER=off`: none). */
  regionWeather(regionId: string): WeatherKind {
    if (this.deps.env.WORLD_WEATHER === 'off') return 'none';
    const r = regionById(this.zone.id, regionId);
    return r === null ? 'none' : regionWeatherAt(this.deps.worldSeed, this.zone.id, r, this.now());
  }

  /** Badges and the Champion title of a trainer (their level for a roamer: `utopiaLevel`). */
  private badgesOf(ud: { readonly flags: ReadonlySet<string> }): { readonly badges: number; readonly champion: boolean } {
    let badges = 0;
    for (const b of BADGE_ORDER) if (ud.flags.has(`badge:${b}`)) badges++;
    return { badges, champion: ud.flags.has('champion:zeon:beaten') };
  }

  /** The director's step: spawns, moves, leaves and the chargers that reached someone. */
  private wildPass(now: number): void {
    const wild = this.wild!;
    const viewers: WildViewer[] = [];
    for (const c of this.clients) {
      const ud = c.userData;
      if (ud === undefined || ud.replaced) continue;
      const ps = this.state.players.get(ud.playerId);
      if (ps === undefined) continue;
      viewers.push({
        id: ud.playerId, x: ps.x, z: ps.z, sneaking: ud.sneaking === true, busy: ud.battleId !== null || ud.tradeId !== null || ud.handover !== null || ud.spotted !== null || this.inScene(ud.playerId) || this.flying(ud) || (ud.airborne === true && ps.alt > 6),
        groveOpen: ud.flags.has(UTOPIA_CARTOGRAPHER_FLAG),
      });
    }
    this.discoveryPass(now);
    this.throwHoldPass(now);
    const r = wild.tick(now, this.state.timeOfDay, viewers);
    for (const rec of r.spawned) this.addSpawn(rec, now);
    for (const id of r.despawned) {
      const st = this.spawnStates.get(id);
      if (st === undefined) continue;
      for (const v of this.aoi.removeEntity(st)) this.clientOf(v)?.view?.remove(st);
      this.state.spawns.delete(id);
      this.spawnStates.delete(id);
    }
    for (const id of r.freed) {
      const st = this.spawnStates.get(id);
      if (st !== undefined) st.engagedBy = '';
    }
    for (const rec of r.moved) {
      const st = this.spawnStates.get(rec.id);
      if (st === undefined) continue;
      st.x = rec.x; st.z = rec.z; st.heading = rec.heading; st.mode = WILD_MODES.indexOf(rec.mode);
      const { entered, left } = this.aoi.place(st);
      for (const v of entered) this.clientOf(v)?.view?.add(st);
      for (const v of left) this.clientOf(v)?.view?.remove(st);
    }
    // a struck roamer's hp (and its healing) on the wire
    for (const rec of wild.all) {
      const st = this.spawnStates.get(rec.id);
      if (st === undefined) continue;
      const hp = Math.round(Math.min(1, Math.max(0, rec.hpFrac)) * 255);
      if (st.hp !== hp) st.hp = hp;
    }
    for (const e of r.engage) {
      const c = this.clientOf(e.playerId);
      if (c === undefined) { wild.release(e.spawnId, 'playerLeft', now); continue; }
      void this.engageWild(c, e.spawnId, true);
    }
    this.metrics.spawns = this.spawnStates.size;
  }

  /** Test surface: the synced state of a spawn (or null). */
  spawnStatesFor(id: string): SpawnState | null {
    return this.spawnStates.get(id) ?? null;
  }

  /** Ewa Utopia: the trainer is in free flight on their lead (SPEC §3.22). */
  private airborne(ud: ZoneUserData): boolean {
    return ud.airborne === true;
  }

  /** Ewa Utopia: the trainer is riding an updraft now (already at the landing, input held). */
  private flying(ud: ZoneUserData): boolean {
    return ud.flightUntil !== undefined && this.now() < ud.flightUntil;
  }

  /**
   * Ewa Utopia's updrafts (SPEC §3.22): a scripted flight like a door warp. From within `UPDRAFT.useM` of a column's foot
   * (the accepted position), free (no battle, trade, crossing, trainer's hold, raid, glide or flight), the trainer is set
   * down at the column's landing at once and their input is held for `updraftFlightMs` while the client draws the rise
   * and the glide. Refused with a toast and `error notAllowed <UpdraftRefusal>`.
   */
  private onUpdraft(client: ZoneClient, m: ClientPayload<'updraft'>): void {
    const ud = client.userData!;
    const ps = this.state.players.get(ud.playerId);
    if (ps === undefined) return;
    const refuse = (detail: UpdraftRefusal, text: string): void => {
      this.sendMsg(client, { type: 'toast', level: 'warn', text });
      this.sendMsg(client, { type: 'error', code: 'notAllowed', detail });
    };
    const u = this.zone.kind === 'wild' ? utopiaUpdraft(m.id) : null;
    if (u === null) return refuse('noUpdraft', 'There is no updraft here.');
    if (ud.battleId !== null || ud.tradeId !== null || ud.handover !== null || ud.spotted !== null || ud.glide !== null || this.flying(ud) || this.airborne(ud) || this.inScene(ud.playerId) || this.raid?.holds(ud.playerId) === true) {
      return refuse('updraftBusy', 'You cannot ride the updraft right now.');
    }
    if (Math.hypot(ps.x - u.x, ps.z - u.z) > UPDRAFT.useM) return refuse('updraftFar', 'Step into the updraft first.');
    if (!this.teleport(ud, ps, u.to.x, u.to.z)) return refuse('updraftBusy', 'The wind dies down. Try again.');
    const ms = updraftFlightMs(u);
    ps.angle = updraftHeading(u);
    ud.flightUntil = this.now() + ms;
    ud.sneaking = false;
    this.sendMsg(client, { type: 'updraft', id: u.id, ms });
  }

  // ─── the bells of Skyrend (SPEC §3.28) ──────────────────────────────────────

  /** A flight ends on ground the town reaches, so nobody is left on a ledge. */
  private readonly mayLand = (x: number, z: number): boolean => {
    const h = this.heightfield;
    const col = Math.round((x - h.originX) / h.step);
    const row = Math.round((z - h.originZ) / h.step);
    return col >= 0 && row >= 0 && col < h.res && row < h.res && reachFromSpawn(this.zone.id)[row * h.res + col] === 1;
  };

  /** The board, or a flight from the perch: from within `ROUND.useM` of it, free, and once Ottla has said how the socks come off. */
  private async onWindRound(client: ZoneClient, m: ClientPayload<'windRound'>): Promise<void> {
    const ud = client.userData!;
    const ps = this.state.players.get(ud.playerId);
    if (ps === undefined) return;
    const refuse = (detail: RoundRefusal, text: string): void => {
      this.sendMsg(client, { type: 'toast', level: 'info', text });
      this.sendMsg(client, { type: 'error', code: 'notAllowed', detail });
    };
    if (this.zone.id !== ROUND.zoneId) return refuse('noRound', 'The bells are in Skyrend.');
    if (m.action === 'board') return this.sendMsg(client, { type: 'windRound', event: 'board', board: await this.roundBoard(ud.playerId) });
    if (ud.round != null || ud.battleId !== null || ud.tradeId !== null || ud.handover !== null || ud.spotted !== null || ud.glide !== null || this.flying(ud) || this.inScene(ud.playerId) || this.raid?.holds(ud.playerId) === true) {
      return refuse('roundBusy', 'Not right now. Finish what you are doing first.');
    }
    if (Math.hypot(ps.x - ROUND.perch.x, ps.z - ROUND.perch.z) > ROUND.useM) return refuse('roundFar', 'Step up to the perch first.');
    const f = beginFlight(ud.flags, ud.lead?.speciesId ?? null, this.now());
    if (f === null) return refuse('roundNotYet', ROUND_NOT_YET);
    if (!this.teleport(ud, ps, ROUND.perch.x, ROUND.perch.z)) return refuse('roundBusy', 'The wind drops. Try again.');
    ps.angle = ROUND.perch.angle;
    ud.round = f;
    ud.flightUntil = f.readyAt;
    ud.sneaking = false;
    if (f.species !== ud.lead?.speciesId) { ps.lead = f.species; ps.leadFlags = 0; }
    this.sendMsg(client, { type: 'windRound', event: 'ready', ms: ROUND.readyMs, clock: f.clock, species: f.species });
  }

  /** An accepted step of a flight: what it rang, the last bell, the landing. Runs before the new position is written. */
  private roundStep(client: ZoneClient, f: RoundFlight, ps: PlayerState, flown: boolean, x: number, y: number | undefined, z: number, dtMs: number): void {
    const ud = client.userData!;
    const now = this.now();
    if (!flown) {
      // down (or walked off the perch): the bird goes home
      if (ud.airborne === true || (f.startedAt === null && Math.hypot(x - ROUND.perch.x, z - ROUND.perch.z) > ROUND.useM + 1)) this.endRound(client, f, 'landed');
      return;
    }
    const over = f.over;
    const y0 = ud.airborne === true && ud.flyY !== undefined ? ud.flyY : sampleHeight(this.heightfield, ps.x, ps.z);
    const ids = flownStep(f, [ps.x, y0, ps.z], [x, y ?? y0, z], dtMs, now);
    const ms = Math.round(flightMs(f, now));
    ids.forEach((id, i) => this.sendMsg(client, { type: 'windRound', event: 'bell', id, rung: f.rung.size - ids.length + i + 1, ms }));
    if (f.over && !over) void this.roundDone(client, f, ms).catch((e: unknown) => this.deps.log.error({ err: e, playerId: ud.playerId }, 'round write failed'));
  }

  private endRound(client: ZoneClient, f: RoundFlight, why: 'landed' | 'time'): void {
    const ud = client.userData!;
    ud.round = null;
    const ps = this.state.players.get(ud.playerId);
    if (ps !== undefined) {
      ps.lead = ud.lead?.speciesId ?? '';
      ps.leadFlags = ud.lead?.flags ?? 0;
    }
    this.sendMsg(client, { type: 'windRound', event: 'end', why });
  }

  /** All eight: the time goes in the book, and the first time so does the step of the story. */
  private async roundDone(client: ZoneClient, f: RoundFlight, ms: number): Promise<void> {
    const ud = client.userData!;
    const { repos } = this.deps;
    if (!f.clock) {
      await this.roundFlag(client, [ROUND_FLAGS.bells]);
      return this.sendMsg(client, { type: 'windRound', event: 'done', clock: false, ms, best: null, before: null, board: null });
    }
    const { work, ...r } = await repos.db.transaction(async (tx) => ({ ...(await repos.rounds.record(tx, ud.playerId, ROUND.zoneId, ms, new Date(this.now()))), work: await advanceQuests(tx, repos, ud.playerId, [{ kind: 'bells' }], this.now()) }));
    if (work.length > 0) this.sendMsg(client, progressionOnly({ questProgress: work }));
    await this.roundFlag(client, ms < ROUND.keeperMs ? [ROUND_FLAGS.lamps, ROUND_FLAGS.downwind] : [ROUND_FLAGS.lamps]);
    this.sendMsg(client, { type: 'windRound', event: 'done', clock: true, ms, best: r.best, before: r.before, board: await this.roundBoard(ud.playerId) });
  }

  private async roundBoard(playerId: string): Promise<RoundBoard> {
    const { repos } = this.deps;
    return repos.db.transaction(async (tx) => ({ rows: (await repos.rounds.board(tx, ROUND.zoneId, ROUND.boardRows)).map((r) => ({ name: r.name, ms: r.ms })), mine: await repos.rounds.mine(tx, playerId, ROUND.zoneId) }));
  }

  /** The side stories (SPEC §3.35): a word with somebody of theirs, something looked at, or sitting still before it. */
  private async onTale(client: ZoneClient, ud: ZoneUserData, ps: PlayerState, id: string): Promise<void> {
    const v = judgeTale({ zoneId: this.zone.id, id, flags: ud.flags, night: !isDay(this.state.timeOfDay), now: this.now(), x: ps.x, z: ps.z, sitting: ud.sitting ?? null });
    ud.sitting = v.kind === 'sit' ? v.sitting : null;
    if (v.kind === 'none') return this.sendMsg(client, { type: 'error', code: 'notFound', detail: null });
    if (v.kind === 'far') return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'tooFar' });
    if (v.kind === 'step') await this.roundFlag(client, [v.flag]);
  }

  /**
   * Bringing the colour back (SPEC §3.38): a name called at its spot, or the one that stayed going along. Both are judged again from the saved
   * flags under the player's own row lock, so two presses in a row, or two tabs, are one circle and one Ewamon.
   */
  private async onColour(client: ZoneClient, ud: ZoneUserData, ps: PlayerState, id: string): Promise<void> {
    const { repos, content } = this.deps;
    const now = this.now();
    const at = { zoneId: this.zone.id, id, x: ps.x, z: ps.z };
    const r = await repos.db.transaction(async (tx) => {
      await repos.players.lock(tx, ud.playerId);
      const v = judgeColour({ ...at, flags: new Set(await repos.progress.flags(tx, ud.playerId)), caught: new Set((await repos.progress.dex(tx, ud.playerId)).caught) });
      if (v.kind === 'called') return { v, took: await this.takeSteps(tx, ud.playerId, v.flags, now), got: null };
      if (v.kind !== 'joins') return { v, took: null, got: null };
      const took = await this.takeSteps(tx, ud.playerId, [v.flag], now);
      const got = await grantCreature(tx, repos, content, ud.playerId, { speciesId: v.species, level: RECOLOUR.friendLevel }, new Date(now));
      const quest = await advanceQuests(tx, repos, ud.playerId, [
        { kind: 'dex', caught: await repos.progress.caughtCount(tx, ud.playerId) }, { kind: 'party', size: (await repos.creatures.party(tx, ud.playerId)).length },
      ], now);
      await repos.audit.write(tx, { actorId: ud.playerId, action: 'colour.friend', subject: got.creature.id, detail: { zone: v.zoneId, species: v.species, placement: got.placement } }, new Date(now));
      return { v, took: took === null ? null : { ...took, quest: [...took.quest, ...quest] }, got };
    });
    const { v } = r;
    if (v.kind === 'none') return this.sendMsg(client, { type: 'error', code: 'notFound', detail: null });
    if (v.kind === 'far') return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'tooFar' });
    if (v.kind === 'list' || v.kind === 'missing') return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: v.kind === 'list' ? 'colourList' : 'colourMissing' });
    if (r.got !== null) {
      this.sendMsg(client, { type: 'inventoryDelta', items: {}, money: null, creaturesAdded: [toInstance(r.got.creature)], creaturesRemoved: [], creaturesUpdated: [], placement: { [r.got.creature.id]: r.got.placement } });
    }
    if (r.took === null) return;
    this.applyFlags(ud, r.took.fresh);
    this.sendMsg(client, progressionOnly({ flags: r.took.fresh, ...(r.got !== null ? { dexSeen: [v.species], dexCaught: [v.species] } : {}), ...(r.took.quest.length > 0 ? { questProgress: r.took.quest } : {}) }));
  }

  /** Writes the steps the trainer has not taken yet (and `gift`, once, with the first), and tells the client. */
  private async roundFlag(client: ZoneClient, steps: readonly string[], gift: string | null = null): Promise<void> {
    const ud = client.userData!;
    const { repos } = this.deps;
    const now = this.now();
    const r = await repos.db.transaction(async (tx) => {
      const took = await this.takeSteps(tx, ud.playerId, steps, now);
      return took === null ? null : { ...took, qty: gift === null ? null : await repos.inventory.add(tx, ud.playerId, gift, 1) };
    });
    if (r === null) return;
    this.applyFlags(ud, r.fresh);
    if (gift !== null && r.qty !== null) {
      ud.inventory[gift] = r.qty;
      this.sendMsg(client, { type: 'inventoryDelta', items: { [gift]: r.qty }, money: null, creaturesAdded: [], creaturesRemoved: [], creaturesUpdated: [] });
      this.sendMsg(client, { type: 'toast', level: 'success', text: `Ottla gave you a ${this.itemName(gift)}. An Ewamon can hold it.` });
    }
    this.sendMsg(client, progressionOnly({ flags: r.fresh, ...(r.quest.length > 0 ? { questProgress: r.quest } : {}) }));
  }

  /** The steps the trainer has not taken yet, written in `tx`; null = none. The row's lock makes two talks in a row one gift. */
  private async takeSteps(tx: Tx, playerId: string, steps: readonly string[], now: number): Promise<{ readonly fresh: string[]; readonly quest: Awaited<ReturnType<typeof advanceQuests>> } | null> {
    const { repos } = this.deps;
    await repos.players.lock(tx, playerId);
    const held = new Set(await repos.progress.flags(tx, playerId));
    const fresh = steps.filter((s) => !held.has(s));
    if (fresh.length === 0) return null;
    await repos.progress.setFlags(tx, playerId, fresh, new Date(now));
    return { fresh, quest: await advanceQuests(tx, repos, playerId, [{ kind: 'flags', flags: fresh }], now) };
  }

  /** The same for the works of the gym towns, whose record goes in the same transaction; what comes back is said to the trainer once that is through. */
  private readonly stepsIn = async (tx: Tx, playerId: string, steps: readonly string[]): Promise<() => void> => {
    const r = await this.takeSteps(tx, playerId, steps, this.now());
    return () => {
      const c = this.clientOf(playerId);
      if (r === null || c?.userData === undefined) return;
      this.applyFlags(c.userData, r.fresh);
      this.sendMsg(c, progressionOnly({ flags: r.fresh, ...(r.quest.length > 0 ? { questProgress: r.quest } : {}) }));
    };
  };

  // ─── the ring anvil of Cinderhold (SPEC §3.31) ──────────────────────────────

  private readonly smith = (playerId: string): Smith | null => {
    const ps = this.state.players.get(playerId);
    const ud = this.clientOf(playerId)?.userData;
    if (ps === undefined || ud === undefined) return null;
    const busy = ud.battleId !== null || ud.tradeId !== null || ud.handover !== null || ud.spotted !== null || ud.glide !== null || this.flying(ud) || this.inScene(playerId) || this.raid?.holds(playerId) === true;
    return { id: playerId, x: ps.x, z: ps.z, busy, flags: ud.flags, lead: ud.lead?.speciesId ?? null };
  };

  private readonly walker = (playerId: string): Walker | null => {
    const p = this.smith(playerId);
    if (p === null) return null;
    return { ...p, angle: this.state.players.get(playerId)!.angle, types: p.lead === null ? [] : this.deps.content.species(p.lead).types };
  };

  /** The walk home in Vesperveil (SPEC §3.37): the hook, a door, a light, the names on a cord. */
  private async onHomeward(client: ZoneClient, m: ClientPayload<'homeward'>): Promise<void> {
    const p = this.walker(client.userData!.playerId);
    const why = this.homeward === null || p === null ? 'noLantern' : await this.homeward.on(p, m);
    if (why === null) return;
    const text = why === 'homeDay' ? HOMEWARD_DAY : why === 'homeNotYet' ? HOMEWARD_NOT_YET : HOMEWARD_SAYS[why];
    if (text !== undefined) this.sendMsg(client, { type: 'toast', level: 'info', text });
    this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: why });
  }

  /** The night line of Stormrook (SPEC §3.33): the reel, a knot, the tally. */
  private async onNightLine(client: ZoneClient, m: ClientPayload<'nightLine'>): Promise<void> {
    const p = this.smith(client.userData!.playerId);
    const why = this.nightLine === null || p === null ? 'noPosts' : await this.nightLine.on(p, m);
    if (why === null) return;
    const text: Partial<Record<LineRefusalDetail, string>> = {
      noPosts: 'The night line is in Stormrook.', lineFar: 'Stand by the post first.', lineBusy: 'Not right now. Finish what you are doing first.', lineNotYet: LINE_NOT_YET,
      lineCoil: 'There is no power here. After two posts, the next one has to be a coil.', lineSpan: 'Too far to hang. Find a post in between.', lineShort: 'The reel is out. Untie the last one, or start again.',
      lineNone: 'You have no wire any more. Get a new reel from the drum by the coil tower.',
    };
    if (text[why] !== undefined) this.sendMsg(client, { type: 'toast', level: 'info', text: text[why] });
    this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: why });
  }

  private async onRingForge(client: ZoneClient, m: ClientPayload<'ringForge'>): Promise<void> {
    const p = this.smith(client.userData!.playerId);
    const why = this.ringForge === null || p === null ? 'noAnvil' : await this.ringForge.on(p, m);
    if (why === null) return;
    const text: Partial<Record<RingRefusal, string>> = {
      noAnvil: 'The anvil is in Cinderhold.', ringFar: 'Step up to the anvil first.', ringBusy: 'Not right now. Finish what you are doing first.', ringNotYet: RING_NOT_YET,
      ringNoLead: 'Somebody has to work the bellows, and your team is worn out. The healer is open.',
      ringNone: 'There is no iron on the anvil any more.',
    };
    if (text[why] !== undefined) this.sendMsg(client, { type: 'toast', level: 'info', text: text[why] });
    this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: why });
  }

  /** Once a second is plenty: the wicks burn down, a borrowed bird is wanted home, a perch is not a bench. */
  private roundPass(now: number): void {
    if (this.zone.id !== ROUND.zoneId) return;
    for (const c of this.clients) {
      const f = c.userData?.round;
      if (f == null || !flightExpired(f, now)) continue;
      const ud = c.userData!;
      const ps = this.state.players.get(ud.playerId);
      this.endRound(c, f, 'time');
      if (ps !== undefined && ud.airborne === true) {
        ps.riding = false;
        this.teleport(ud, ps, ROUND.perch.x, ROUND.perch.z);
      }
    }
  }

  /**
   * Ewa Utopia's hunt (SPEC §30.3.11): once a second, a trainer within `DISCOVER_M` of a landmark discovers it, within
   * `STAR_TAKE_M` of a star stone takes it (story flags, written once, advancing the achievements Utopia Cartographer and
   * Seven Stars); the last landmark also sets `UTOPIA_CARTOGRAPHER_FLAG` (the Starlit Grove wakes for them), the last
   * star `UTOPIA_WISH_FLAG`.
   */
  private discoveryPass(now: number): void {
    if (now < this.discoveryAt) return;
    this.discoveryAt = now + 1000;
    for (const c of this.clients) {
      const ud = c.userData;
      if (ud === undefined || ud.replaced || this.discovering.has(ud.playerId) || ud.battleId !== null) continue;
      const ps = this.state.players.get(ud.playerId);
      if (ps === undefined) continue;
      const fresh: string[] = [];
      const said: string[] = [];
      const camps: string[] = [];
      // a camp's fire, found once: fast travel can bring the trainer back to it (SPEC §3.22)
      for (const cp of UTOPIA_CAMPS) {
        const f = utopiaCampFlag(cp.id);
        if (!ud.flags.has(f) && Math.hypot(cp.x - ps.x, cp.z - ps.z) <= CAMP_FIND_M) { fresh.push(f); camps.push(cp.name); }
      }
      for (const l of UTOPIA_LANDMARKS) {
        const f = utopiaFoundFlag(l.id);
        if (!ud.flags.has(f) && Math.hypot(l.x - ps.x, l.z - ps.z) <= DISCOVER_M) { fresh.push(f); said.push(l.name); }
      }
      for (const st of UTOPIA_STAR_STONES) {
        const f = utopiaStarFlag(st.n);
        if (!ud.flags.has(f) && Math.hypot(st.x - ps.x, st.z - ps.z) <= STAR_TAKE_M) fresh.push(f);
      }
      if (fresh.length === 0) continue;
      const after = new Set([...ud.flags, ...fresh]);
      if (!after.has(UTOPIA_CARTOGRAPHER_FLAG) && UTOPIA_LANDMARKS.every((l) => after.has(utopiaFoundFlag(l.id)))) fresh.push(UTOPIA_CARTOGRAPHER_FLAG);
      if (!after.has(UTOPIA_WISH_FLAG) && UTOPIA_STAR_STONES.every((st) => after.has(utopiaStarFlag(st.n)))) fresh.push(UTOPIA_WISH_FLAG);
      this.discovering.add(ud.playerId);
      void this.writeDiscovery(c, fresh, said, camps).finally(() => this.discovering.delete(ud.playerId));
    }
  }

  private async writeDiscovery(client: ZoneClient, fresh: readonly string[], said: readonly string[], camps: readonly string[] = []): Promise<void> {
    const ud = client.userData!;
    const repos = this.deps.repos;
    const now = this.now();
    let quest: QuestProgressEntry[];
    try {
      quest = await repos.db.transaction(async (tx) => {
        await repos.progress.setFlags(tx, ud.playerId, [...fresh], new Date(now));
        return advanceQuests(tx, repos, ud.playerId, [{ kind: 'flags', flags: [...fresh] }], now);
      });
    } catch (e) {
      this.deps.log.info({ err: e }, 'utopia discovery write failed');
      return;
    }
    for (const f of fresh) ud.flags.add(f);
    this.sendMsg(client, { type: 'progressionDelta', badges: null, trainerExp: null, trainerLevel: null, rating: null, dexSeen: null, dexCaught: null, flags: [...fresh], questProgress: quest.length > 0 ? quest : null });
    const found = UTOPIA_LANDMARKS.filter((l) => ud.flags.has(utopiaFoundFlag(l.id))).length;
    const stars = UTOPIA_STAR_STONES.filter((st) => ud.flags.has(utopiaStarFlag(st.n))).length;
    for (const name of said) this.sendMsg(client, { type: 'toast', level: 'success', text: `Discovered: ${name} (${found} of ${UTOPIA_LANDMARKS.length} landmarks).` });
    for (const name of camps) this.sendMsg(client, { type: 'toast', level: 'success', text: `${name} found: the world map's fast travel can bring you back here.` });
    if (fresh.some((f) => f.startsWith('utopia:star:'))) this.sendMsg(client, { type: 'toast', level: 'success', text: `A star stone, warm in your hand (${stars} of ${UTOPIA_STAR_STONES.length}).` });
    if (fresh.includes(UTOPIA_CARTOGRAPHER_FLAG)) this.sendMsg(client, { type: 'toast', level: 'success', text: 'You have found every landmark of Ewa Utopia! Something has changed in the Starlit Grove, far to the north.' });
    if (fresh.includes(UTOPIA_WISH_FLAG)) this.sendMsg(client, { type: 'toast', level: 'success', text: 'Seven stars together, and the air hums: your wish is granted. Claim it with your achievements.' });
  }

  /**
   * A battle with a roamer: the trainer touched it (`engageSpawn`) or it charged them (`charged`: the director already
   * holds it for them). The creature fights at the level the trainer's badges give its tier.
   */
  private async engageWild(client: ZoneClient, spawnId: string, charged: boolean): Promise<void> {
    const ud = client.userData!;
    const ps = this.state.players.get(ud.playerId);
    const wild = this.wild!;
    const rec = wild.get(spawnId);
    if (ps === undefined || rec === null) return this.sendMsg(client, { type: 'error', code: 'notFound', detail: null });
    if (ud.battleId !== null || ud.tradeId !== null) {
      if (charged) wild.release(spawnId, 'playerLeft', this.now());
      return this.sendMsg(client, { type: 'error', code: 'busy', detail: 'inBattle' });
    }
    // a charge that landed as a cutscene began: the roamer lets go
    if (charged && this.inScene(ud.playerId)) return wild.release(spawnId, 'playerLeft', this.now());
    // Ewa Utopia: nobody battles a roamer from the air (land first)
    if (this.airborne(ud) && ps.alt > 2) {
      if (charged) wild.release(spawnId, 'playerLeft', this.now());
      return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'mounted' });
    }
    if (!charged) {
      const cell = ud.cell ?? cellOf(ps.x, ps.z);
      if (!this.aoi.isNear(cell, rec.id)) return this.sendMsg(client, { type: 'error', code: 'notFound', detail: null });
      if (rec.medium === 'water' && !isWater(this.heightfield, ps.x, ps.z) && Math.hypot(rec.x - ps.x, rec.z - ps.z) > 2.5) return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'needSurf' });
      const verdict = wild.engage(rec.id, ud.playerId, this.now(), { x: ps.x, z: ps.z });
      if (verdict === 'notFound') return this.sendMsg(client, { type: 'error', code: 'notFound', detail: null });
      if (verdict === 'tooFar') return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'tooFar' });
      if (verdict === 'engaged') return this.sendMsg(client, { type: 'error', code: 'busy', detail: 'engaged' });
    }
    const st = this.spawnStates.get(rec.id);
    if (st !== undefined) { st.engagedBy = ud.playerId; st.mode = WILD_MODES.indexOf('alert'); }
    const { badges, champion } = this.badgesOf(ud);
    const foe: WildRecord = { ...rec, level: wild.levelFor(rec, badges, champion) };
    ud.battleId = 'pending';
    const res = await this.battles.startWild({ playerId: ud.playerId, sessionId: client.sessionId }, foe, { x: ps.x, z: ps.z }).catch((e: unknown) => {
      this.deps.log.error({ err: e }, 'startWild failed');
      return { ok: false as const, code: 'internal' as const, detail: 'startFailed' };
    });
    if (!res.ok) {
      if (ud.battleId === 'pending') ud.battleId = null;
      wild.release(rec.id, 'playerLeft', this.now());
      if (st !== undefined) st.engagedBy = '';
      this.sendMsg(client, { type: 'error', code: res.code, detail: res.detail });
    }
  }

  /**
   * Ewa Utopia's thrown orb (SPEC §30.3.10): the trainer aims (`yaw`, `pitch`) and the room walks the shared arc from
   * their hand (`judgeThrow`) over the heightfield and the free roamers, at most one throw a trainer per 1.2 s, never
   * from a mount or in a battle. A miss spends the orb and startles the roamers where it lands. A struck roamer above
   * the trainer's catch cap bounces it off (nothing spent). Otherwise core's catch at the roamer's hp now with the
   * awareness bonus; the orb is spent either way, a catch lands like a battle catch (party or box, dex, trainer exp,
   * quests, audit) in one transaction, and everyone near sees the flight (`orbFlight`). The struck roamer is held for
   * the sequence (`catchSequenceMs`, `throwHolds`), then leaves (caught) or breaks out and reacts.
   */
  private async onThrowOrb(client: ZoneClient, m: ClientPayload<'throwOrb'>): Promise<void> {
    const ud = client.userData!;
    const ps = this.state.players.get(ud.playerId);
    const wild = this.wild;
    if (ps === undefined) return;
    if (wild === null) return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'noRoamers' });
    if (ud.battleId !== null || ud.tradeId !== null) return this.sendMsg(client, { type: 'error', code: 'busy', detail: 'inBattle' });
    if (ps.biking || ps.riding || this.flying(ud) || this.airborne(ud)) return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'mounted' });
    const now = this.now();
    if (now < (ud.throwAt ?? 0)) return this.sendMsg(client, { type: 'error', code: 'busy', detail: 'throwCooldown' });
    // no hunting from behind a cutscene: the roamers may not answer there
    if (this.inScene(ud.playerId)) return this.sendMsg(client, { type: 'error', code: 'busy', detail: 'inScene' });
    const orb = ORBS.some((o) => o.id === m.orb) ? this.deps.content.orb(m.orb) : null;
    if (orb === null) return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'unknownOrb' });
    if ((ud.inventory[orb.id] ?? 0) < 1) return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'noOrb' });
    ud.throwAt = now + THROW.cooldownMs;
    ps.angle = m.yaw;
    const content = this.deps.content;
    const hit = judgeThrow(this.heightfield, ps.x, ps.z, m.yaw, m.pitch, wild.all, (id) => content.species(id).heightM);
    const from = { x: ps.x, y: sampleHeight(this.heightfield, ps.x, ps.z) + ORB_ARC.handM, z: ps.z };
    const flight = { type: 'orbFlight' as const, by: ud.playerId, orb: orb.id, from, yaw: m.yaw, pitch: m.pitch, t: hit.t, to: { x: hit.x, y: hit.y, z: hit.z } };
    const rec = hit.kind === 'creature' ? wild.get(hit.id) : null;
    const { badges, champion } = this.badgesOf(ud);
    const cap = utopiaCatchCap(badges, champion);
    if (rec === null) {
      // a miss: the orb is spent where it lands, and the roamers there look up
      let left = ud.inventory[orb.id] ?? 0;
      try {
        left = await this.deps.repos.db.transaction(async (tx) => {
          await this.deps.repos.players.lock(tx, ud.playerId);
          const n = await this.deps.repos.inventory.add(tx, ud.playerId, orb.id, -1);
          await this.deps.repos.audit.write(tx, { actorId: ud.playerId, action: 'utopia.throw', subject: 'miss', detail: { orb: orb.id, caught: false } }, new Date(now));
          return n;
        });
      } catch (e) {
        this.deps.log.info({ err: e }, 'throw transaction failed');
        return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'noOrb' });
      }
      ud.inventory[orb.id] = left;
      for (const r of wild.all) if (r.engagedBy === null && Math.hypot(r.x - hit.x, r.z - hit.z) <= THROW.startleM) wild.startle(r.id, ud.playerId, now);
      this.sendNear(ps.x, ps.z, { ...flight, spawnId: '', outcome: 'missed', shakes: 0, speciesId: '', isShiny: false });
      this.sendMsg(client, { type: 'throwResult', spawnId: '', orb: orb.id, outcome: 'missed', shakes: 0, awareness: 'front', speciesId: '', level: 0, cap, left });
      this.sendMsg(client, { type: 'inventoryDelta', items: { [orb.id]: left }, money: null, creaturesAdded: [], creaturesRemoved: [], creaturesUpdated: [], placement: {} });
      return;
    }
    const level = wild.levelFor(rec, badges, champion);
    const awareness = throwAwareness(rec, ps.x, ps.z);
    const isShiny = rec.isShiny === true;
    const base = { type: 'throwResult' as const, spawnId: rec.id, orb: orb.id, awareness, speciesId: rec.speciesId, level, cap };
    const look = { spawnId: rec.id, speciesId: rec.speciesId, isShiny };
    if (level > cap) {
      wild.startle(rec.id, ud.playerId, now);
      this.sendNear(ps.x, ps.z, { ...flight, ...look, outcome: 'tooStrong', shakes: 0 });
      return this.sendMsg(client, { ...base, outcome: 'tooStrong', shakes: 0 });
    }
    // held from now: nobody engages it while the transaction runs and the sequence plays
    if (wild.engage(rec.id, ud.playerId, now) !== 'ok') return this.sendMsg(client, { type: 'error', code: 'busy', detail: 'engaged' });
    const st0 = this.spawnStates.get(rec.id);
    if (st0 !== undefined) st0.engagedBy = `throw:${ud.playerId}`;
    const made = newCreature(content, rec.speciesId, level, { ability: rec.ability, isAlpha: rec.isAlpha, isShiny });
    const creature = { ...made, hp: Math.max(1, Math.round(made.hp * Math.min(1, Math.max(0, rec.hpFrac)))) };
    this.throwCount += 1;
    const roll = rollThrow(content, withSyntheticId(creature, `throw:${rec.id}`), orb.id, throwFactor(awareness), `${this.deps.worldSeed}:${this.zone.id}:${this.roomId}:throw:${this.throwCount}`, this.zone.id, TERRAIN_BY_BIOME[this.zone.biome]);
    const repos = this.deps.repos;
    const nowDate = new Date(now);
    let outcome: { left: number; added: CreatureInstance[]; placement: Record<string, 'party' | 'box'>; newDex: boolean; quest: QuestProgressEntry[] };
    try {
      outcome = await repos.db.transaction(async (tx) => {
        await repos.players.lock(tx, ud.playerId);
        const left = await repos.inventory.add(tx, ud.playerId, orb.id, -1);
        const added: CreatureInstance[] = [];
        const placement: Record<string, 'party' | 'box'> = {};
        let newDex = false;
        let quest: QuestProgressEntry[] = [];
        await repos.progress.markSeen(tx, ud.playerId, rec.speciesId, nowDate, { zone: this.zone.id });
        if (roll.caught) {
          const records = await repos.creatures.byOwner(tx, ud.playerId);
          const used = new Set(records.filter((c) => c.slotKind === 'party').map((c) => c.slotIndex));
          let idx = -1;
          for (let i = 0; i < 6; i++) if (!used.has(i)) { idx = i; break; }
          // a catch is whole again (as after a battle catch): the overworld scratches do not follow it home
          const inserted = await repos.creatures.insert(tx, { ...made, ownerId: ud.playerId, caughtAt: { zoneId: this.zone.id, at: now } }, idx === -1 ? { kind: 'box', index: 'nextBox' } : { kind: 'party', index: idx });
          added.push(toInstance(inserted));
          placement[inserted.id] = idx === -1 ? 'box' : 'party';
          newDex = (await repos.progress.markCaught(tx, ud.playerId, rec.speciesId, rec.isAlpha, nowDate)).newSpecies;
          await repos.players.addTrainerExp(tx, ud.playerId, TRAINER_EXP.catch + (newDex ? TRAINER_EXP.catchNewSpecies : 0));
          quest = await advanceQuests(tx, repos, ud.playerId, [{ kind: 'catch', species: rec.speciesId, isAlpha: rec.isAlpha }, { kind: 'dex', caught: await repos.progress.caughtCount(tx, ud.playerId) }, { kind: 'party', size: (await repos.creatures.party(tx, ud.playerId)).length }], now);
        }
        await repos.audit.write(tx, { actorId: ud.playerId, action: 'utopia.throw', subject: rec.id, detail: { orb: orb.id, species: rec.speciesId, level, awareness, caught: roll.caught, hp: rec.hpFrac } }, nowDate);
        return { left, added, placement, newDex, quest };
      });
    } catch (e) {
      this.deps.log.info({ err: e, spawnId: rec.id }, 'throw transaction failed');
      const saved = isPersistError(e, 'InsufficientItems') ? null : await savedCatch(repos, ud.playerId, 'utopia.throw', rec.id, nowDate, orb.id);
      if (saved === null) {
        wild.release(rec.id, 'playerLeft', this.now());
        const st = this.spawnStates.get(rec.id);
        if (st !== undefined) st.engagedBy = '';
        return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'noOrb' });
      }
      outcome = { ...saved, newDex: false, quest: [] };
    }
    ud.inventory[orb.id] = outcome.left;
    this.throwHolds.push({ spawnId: rec.id, playerId: ud.playerId, caught: roll.caught, at: now + catchSequenceMs(hit.t, roll.shakes) });
    this.sendNear(ps.x, ps.z, { ...flight, ...look, outcome: roll.caught ? 'caught' : 'brokeFree', shakes: roll.shakes });
    const placed = outcome.added[0] === undefined ? undefined : outcome.placement[outcome.added[0].id];
    this.sendMsg(client, {
      ...base, outcome: roll.caught ? 'caught' : 'brokeFree', shakes: roll.shakes, isShiny, isAlpha: rec.isAlpha, left: outcome.left,
      ...(roll.caught ? { newDex: outcome.newDex, ...(placed === undefined ? {} : { placement: placed }) } : {}),
    });
    this.sendMsg(client, { type: 'inventoryDelta', items: { [orb.id]: outcome.left }, money: null, creaturesAdded: outcome.added, creaturesRemoved: [], creaturesUpdated: [], placement: outcome.placement });
    this.sendMsg(client, {
      type: 'progressionDelta', badges: null, trainerExp: null, trainerLevel: null, rating: null,
      dexSeen: [rec.speciesId], dexCaught: roll.caught ? [rec.speciesId] : [], flags: null,
      questProgress: outcome.quest.length > 0 ? outcome.quest : null,
    });
  }

  /**
   * Ewa Utopia's lead strike (SPEC §30.3.10): the trainer's lead (the party's first standing creature, read fresh)
   * attacks a free roamer within `STRIKE.rangeM`, at most one strike a trainer per 1.6 s, never mounted or in a battle.
   * One core battle turn (`resolveStrike`): the roamer keeps at least 1 hp (it stays catchable), the lead's new hp is
   * saved in one transaction; the shy run, the rest stand and fight (`WildDirector.strike`). Everyone near hears it
   * (`leadStrike`).
   */
  private async onLeadStrike(client: ZoneClient, m: ClientPayload<'leadStrike'>): Promise<void> {
    const ud = client.userData!;
    const ps = this.state.players.get(ud.playerId);
    const wild = this.wild;
    if (ps === undefined) return;
    if (wild === null) return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'noRoamers' });
    if (ud.battleId !== null || ud.tradeId !== null) return this.sendMsg(client, { type: 'error', code: 'busy', detail: 'inBattle' });
    if (ps.biking || ps.riding || this.flying(ud) || this.airborne(ud)) return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'mounted' });
    const now = this.now();
    if (now < (ud.strikeAt ?? 0)) return this.sendMsg(client, { type: 'error', code: 'busy', detail: 'strikeCooldown' });
    // no hunting from behind a cutscene: the roamers may not answer there
    if (this.inScene(ud.playerId)) return this.sendMsg(client, { type: 'error', code: 'busy', detail: 'inScene' });
    const rec = wild.get(m.spawnId);
    if (rec === null) return this.sendMsg(client, { type: 'error', code: 'notFound', detail: null });
    if (rec.engagedBy !== null) return this.sendMsg(client, { type: 'error', code: 'busy', detail: 'engaged' });
    if (Math.hypot(rec.x - ps.x, rec.z - ps.z) > STRIKE.rangeM) return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'tooFar' });
    ud.strikeAt = now + STRIKE.cooldownMs;
    const content = this.deps.content;
    const repos = this.deps.repos;
    const { badges, champion } = this.badgesOf(ud);
    const level = wild.levelFor(rec, badges, champion);
    const made = newCreature(content, rec.speciesId, level, { ability: rec.ability, isAlpha: rec.isAlpha, isShiny: rec.isShiny === true });
    const foe = withSyntheticId({ ...made, hp: Math.max(1, Math.round(made.hp * Math.min(1, Math.max(0, rec.hpFrac)))) }, `strike:${rec.id}`);
    this.strikeCount += 1;
    const seed = `${this.deps.worldSeed}:${this.zone.id}:${this.roomId}:strike:${this.strikeCount}`;
    let done: { lead: CreatureInstance; res: ReturnType<typeof resolveStrike> } | null;
    try {
      done = await repos.db.transaction(async (tx) => {
        await repos.players.lock(tx, ud.playerId);
        const lead = fieldLead(await repos.creatures.party(tx, ud.playerId));
        if (lead === null) return null;
        const res = resolveStrike(content, lead, foe, seed, this.zone.id, TERRAIN_BY_BIOME[this.zone.biome]);
        const after = { ...lead, hp: res.leadHp };
        if (after.hp !== lead.hp) await repos.creatures.update(tx, after);
        return { lead: after, res };
      });
    } catch (e) {
      this.deps.log.info({ err: e, spawnId: rec.id }, 'lead strike failed');
      return this.sendMsg(client, { type: 'error', code: 'internal', detail: null });
    }
    if (done === null) return this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: 'noLead' });
    const { lead, res } = done;
    // the roamer may have been taken meanwhile (a throw, a charge): its hp only if it is still free
    if (wild.get(rec.id)?.engagedBy === null) wild.strike(rec.id, ud.playerId, res.roamerHp, now);
    const st = this.spawnStates.get(rec.id);
    if (st !== undefined) { st.hp = Math.round(res.roamerHp * 255); st.mode = WILD_MODES.indexOf(rec.temperament === 'shy' ? 'flee' : 'fight'); }
    this.sendNear(ps.x, ps.z, {
      type: 'leadStrike', by: ud.playerId, spawnId: rec.id, leadSpecies: lead.speciesId, hit: res.hit, counter: res.counter,
      roamerHp: res.roamerHp, leadHp: res.leadMaxHp > 0 ? Math.min(1, res.leadHp / res.leadMaxHp) : 0,
    });
    this.sendMsg(client, { type: 'inventoryDelta', items: {}, money: null, creaturesAdded: [], creaturesRemoved: [], creaturesUpdated: [lead], placement: {} });
    // a fainted lead: the next standing one walks behind them
    if (res.leadHp <= 0) void this.refreshLead(ud.playerId);
  }

  /**
   * Ewa Utopia: the struck roamers whose catch sequence has played out: a caught one leaves, a free one breaks out and
   * turns on the thrower by temperament (`WildDirector.startle`).
   */
  private throwHoldPass(now: number): void {
    const wild = this.wild;
    if (wild === null || this.throwHolds.length === 0) return;
    const due = this.throwHolds.filter((h) => now >= h.at);
    if (due.length === 0) return;
    this.throwHolds = this.throwHolds.filter((h) => now < h.at);
    for (const h of due) {
      if (h.caught) { wild.release(h.spawnId, 'caught', now); continue; }
      wild.startle(h.spawnId, h.playerId, now);
      const st = this.spawnStates.get(h.spawnId);
      if (st !== undefined) st.engagedBy = '';
    }
  }

  /** A message to every trainer within `NEAR_M` of (x, z) (an orb, a strike: what the people around should see). */
  private sendNear(x: number, z: number, msg: ServerMessage, but: string | null = null): void {
    for (const c of this.clients) {
      const ud = c.userData;
      if (ud === undefined || ud.replaced || ud.playerId === but) continue;
      const p = this.state.players.get(ud.playerId);
      if (p === undefined || Math.hypot(p.x - x, p.z - z) > NEAR_M) continue;
      this.sendMsg(c, msg);
    }
  }

  /** §30.2.8 step 6. */
  handoverPass(now: number): void {
    for (const c of this.clients) {
      const ud = c.userData;
      if (ud === undefined || ud.replaced) continue;
      const h = ud.handover;
      if (h !== null && h !== 'reserving' && now - h.sentAt > HANDOVER_TIMEOUT_MS) {
        // they are over there and never said so: this seat is done all the same
        if (this.deps.presenceStore.get(ud.playerId)?.roomId !== this.roomId) {
          ud.handoverDone = true;
          ud.closed = true;
          c.leave(CLOSE_CODES.handoverComplete);
          continue;
        }
        // the destination never confirmed: clear, push 1 m back inside, let them try again
        ud.handover = null;
        ud.resting = null;
        this.deps.presenceMirror.setFlag(ud.playerId, 'crossing', false);
        const ps = this.state.players.get(ud.playerId);
        const dir = ps === undefined ? null : crossedLink(this.zone, this.heightfield, ps.x, ps.z);
        if (ps !== undefined && dir !== null) {
          const [vx, vz] = LINK_VECTORS[dir];
          this.pushBack(ps, vx, vz);
          ud.moved = true;
        }
        continue;
      }
      if (h !== null || ud.battleId !== null || ud.tradeId !== null || now < ud.handoverCooldownUntil || ud.round != null || this.inScene(ud.playerId)) continue;
      const ps = this.state.players.get(ud.playerId);
      if (ps === undefined) continue;
      const dir = crossedLink(this.zone, this.heightfield, ps.x, ps.z);
      if (dir !== null) void this.beginHandover(c, dir);
    }
  }
}

/** A ZoneRoom class bound to one process's dependencies. */
export function bindZoneRoom(deps: RoomDeps): typeof ZoneRoom {
  class BoundZoneRoom extends ZoneRoom {}
  BoundZoneRoom.roomDeps = deps;
  return BoundZoneRoom;
}

/**
 * R2 / §30.5.1 #26: Colyseus' own HTTP routes (`POST /matchmake/{joinOrCreate,create,join,joinById}/…`) call the
 * room class's **static** `onAuth` before they create a room or reserve a seat. Without the server's join ticket
 * it refuses with 403 `noTicket`, so a direct call can neither create a shard nor park a reservation in a live
 * room (reserved seats count against `maxClients`: a token holder could otherwise fill every shard and make the
 * server open new ones). Server-side reservations (`reserveZoneSeat`, no auth context) never call it, and the
 * instance `onAuth` still runs when any seat is consumed (a static returning `true` gives Colyseus no auth data,
 * so it does not skip the instance hook). `/matchmake/reconnect` does not call `onAuth` and keeps working.
 *
 * Installed after `matchMaker.defineRoomType`: registration logs "instance-level onAuth will be ignored" for a
 * class that defines both hooks, which is false for this static and would mislead whoever reads the boot log.
 */
export function refuseDirectMatchmaking(klass: typeof ZoneRoom, ticket: string): void {
  klass.onAuth = async (_token: string, options: ZoneJoinOptions | undefined): Promise<true> => {
    if (options?.ticket !== ticket) throw new ServerError(403, 'noTicket');
    return true;
  };
}
