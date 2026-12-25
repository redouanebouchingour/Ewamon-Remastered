/**
 * §4.3 Client → server messages. zod v4 schemas; every payload is validated before any handler
 * runs (the room registers each with `onMessage(name, schema, handler)`; zod v4 implements
 * Standard Schema). Exactly 34 keys in CLIENT_MESSAGES (Phase C3 added `fastTravel`, Phase D9 `fish`, Phase D13 `rankedQueue`, Phase D14 `tower`, the followers `fieldPower`, camp bases `camp`, cutscenes `sceneState`): a `type` outside them has no handler.
 *
 * zod v4 `z.number()` already rejects NaN/±Infinity (`.finite()` is a deprecated no-op), so the
 * spine's `.finite()` calls are satisfied by the default. Objects STRIP unknown keys (zod default).
 */
import { DreamMsg } from '../dreamrift';
import { DenMsg } from '../giantDen';
import { z } from 'zod';
import { ZONE_IDS } from '../types';

export const InputMsg = z.object({
  seq: z.number().int().min(0).max(0xffffffff),
  x: z.number(),
  z: z.number(),
  angle: z.number(),
  running: z.boolean(),
  dtMs: z.number().int().min(1).max(100),
  /**
   * Phase D11: the message's displacement was ridden on the bicycle (cap `MOVEMENT.bikeSpeed × 1.15`). The server
   * grants the bike cap only to an owner standing outdoors on land along the whole segment; otherwise the run / walk
   * cap applies (a faster step is a `speed` rejection). Absent = false.
   */
  bike: z.boolean().optional(),
  /**
   * Followers with field powers (SPEC §3.18): the window's steps glided off a cliff with a Flying lead. The take-off
   * point and the unit direction the client planned with (content `planGlide`); the server re-plans from them, checks
   * the take-off against its accepted position and the message's position against the glide line, and holds the plan
   * until the flier lands. Absent = no glide.
   */
  glide: z.object({ x: z.number(), z: z.number(), dx: z.number().min(-1).max(1), dz: z.number().min(-1).max(1) }).optional(),
  /** Ewa Utopia (SPEC §30.3.10): the trainer creeps (half speed); roamers notice them at half the distance. Absent = false. */
  sneak: z.boolean().optional(),
  /**
   * Ewa Utopia (SPEC §3.22): the window was ridden on the trainer's own lead (content `canRideSpecies`), at the bicycle's
   * cap over any land of a `wild` zone, outdoors. The server grants it only there and only to a rideable lead; otherwise
   * the run / walk cap applies. Absent = false.
   */
  ride: z.boolean().optional(),
  /**
   * Ewa Utopia (SPEC §3.22): the trainer is in free flight on a flyable lead (content `canFlySpecies`) at height `y`
   * (world metres). The server checks the flight caps (protocol `flyCaps`), the ceiling over the ground and the zone's
   * edge instead of walkability; a message without `fly` after a flight is a landing (standable, near the ground).
   */
  fly: z.boolean().optional(),
  y: z.number().finite().min(-1000).max(5000).optional(),
});
/** Emote 7 is the breakdance (not in the spine; protocol IMPLEMENTATION-NOTES): it plays for BREAKDANCE_MS, not 2 s. */
export const EMOTE_BREAKDANCE = 7;
export const BREAKDANCE_MS = 6_000;
/**
 * The emote wheel (G, 2026-10-27; not in the spine): 7 the breakdance and 8..14 high five, "you, me, battle", whip /
 * nae nae, dab, six seven, the bird, crying. Each stays on `PlayerState.emote` for its own length; 1..6 keep 2 s.
 */
export const EMOTE_MAX = 14;
const EMOTE_LENGTH_MS: readonly number[] = [0, 2_000, 2_000, 2_000, 2_000, 2_000, 2_000, BREAKDANCE_MS, 2_600, 3_400, 5_200, 3_000, 3_600, 3_600, 4_200];
/** How long emote `n` plays (ms); 2 s for an unknown one. */
export function emoteLengthMs(n: number): number {
  return EMOTE_LENGTH_MS[n] ?? 2_000;
}
export const EmoteMsg = z.object({ emote: z.number().int().min(1).max(EMOTE_MAX) });
export const ChatMsg = z.object({ text: z.string().min(1).max(120) });

/**
 * Phase D10 adds `obstacle` (a Cut tree / Strength boulder of `ZoneDef.obstacles`, by id); 2026-12-24 `fire` (rest at another trainer's fire,
 * content `fireTarget`), `camp` (sat down at a fire with the team: content `campSeat`, a
 * `fireTarget`, or `campWith` for the fire another trainer sits at) and `pet` (a hand on one of their own, by its id: the others near see it).
 */
export const INTERACT_KINDS = ['npc', 'item', 'lore', 'gym', 'healer', 'shop', 'warp', 'static', 'switch', 'obstacle', 'fire', 'camp', 'pet', 'picture', 'trail', 'wave', 'call'] as const;
export type InteractKind = (typeof INTERACT_KINDS)[number];
export const InteractMsg = z.object({ targetId: z.string().min(1).max(64), kind: z.enum(INTERACT_KINDS) });
export const EngageSpawnMsg = z.object({ spawnId: z.string().min(1).max(64) });
/**
 * Ewa Utopia (SPEC §30.3.10): an orb thrown from the trainer's hand along `yaw` (the movement heading) and `pitch`
 * (radians above level, protocol `ORB_ARC` limits), outside any battle. The server walks the same arc (`orbHit`) over
 * its own positions and answers everyone near with `orbFlight`.
 */
export const ThrowOrbMsg = z.object({
  orb: z.string().min(1).max(40),
  yaw: z.number().finite().min(-10).max(10),
  pitch: z.number().finite().min(-0.25).max(1.05),
});
/**
 * Ewa Utopia (SPEC §30.3.10): the trainer's lead attacks the roamer `spawnId` in the open (it fights back), to weaken it
 * before a throw. The server answers everyone near with `leadStrike`.
 */
export const LeadStrikeMsg = z.object({ spawnId: z.string().min(1).max(64) });
/**
 * Ewa Utopia (SPEC §3.22): ride the updraft column `id` (content `UTOPIA_UPDRAFTS`) from its foot. The server answers
 * `updraft { id, ms }` (the trainer is set down at the landing and held for `ms`) or a toast and
 * `error { code: 'notAllowed', detail: UpdraftRefusal }`.
 */
export const UpdraftMsg = z.object({ id: z.string().min(1).max(32) });
export const UPDRAFT_REFUSALS = ['noUpdraft', 'updraftFar', 'updraftBusy'] as const;
export type UpdraftRefusal = (typeof UPDRAFT_REFUSALS)[number];

/**
 * The bells of Skyrend (SPEC §3.28): `start` a flight from the perch, or ask for the `board`. There is no field for a time: the server measures it.
 * Refusals: a toast and `error { code: 'notAllowed', detail: RoundRefusal }`.
 */
export const WindRoundMsg = z.object({ action: z.enum(['start', 'board']) });
export const ROUND_REFUSALS = ['noRound', 'roundFar', 'roundBusy', 'roundNotYet'] as const;
export type RoundRefusal = (typeof ROUND_REFUSALS)[number];

/**
 * The ring anvil of Cinderhold (SPEC §3.31): iron on the anvil for an `order` (null = a ring of one's own, in `metal`), a breath of the bellows, a blow on one of
 * the five places, water, or enough of it; the `rail` where the rings hang, and which of one's own to `wear` (null = the shop's). What came of an act is the
 * server's to say. Refusals: a toast and `error { code: 'notAllowed', detail: RingRefusal }`.
 */
export const RingForgeMsg = z.discriminatedUnion('action', [
  z.object({ action: z.literal('start'), order: z.string().min(1).max(16).nullable(), metal: z.enum(['c', 'i', 's', 'b']) }),
  z.object({ action: z.literal('breathe') }),
  z.object({ action: z.literal('water') }),
  z.object({ action: z.literal('strike'), place: z.number().int().min(0).max(4) }),
  z.object({ action: z.literal('leave') }),
  z.object({ action: z.literal('rail') }),
  z.object({ action: z.literal('wear'), id: z.uuid().nullable() }),
]);
export const RING_REFUSALS = ['noAnvil', 'ringFar', 'ringBusy', 'ringNotYet', 'ringNoLead', 'ringNone', 'ringCannot'] as const;
export type RingRefusal = (typeof RING_REFUSALS)[number];

/**
 * The night line of Stormrook (SPEC §3.33): the reel off the drum, a knot at a post, the last knot undone, enough of it, or the tally (`board`). There is no field for a
 * length: the server counts the metres. Refusals: a toast and `error { code: 'notAllowed', detail: LineRefusalDetail }`.
 */
export const NightLineMsg = z.discriminatedUnion('action', [
  z.object({ action: z.literal('start') }),
  z.object({ action: z.literal('tie'), post: z.string().min(1).max(16) }),
  z.object({ action: z.literal('untie') }),
  z.object({ action: z.literal('leave') }),
  z.object({ action: z.literal('board') }),
]);
export const LINE_REFUSALS = ['noPosts', 'lineFar', 'lineBusy', 'lineNotYet', 'lineNone', 'lineTied', 'lineCoil', 'lineSpan', 'lineShort'] as const;
export type LineRefusalDetail = (typeof LINE_REFUSALS)[number];

/**
 * The walk home in Vesperveil (SPEC §3.37): `start` turns one's back on the lantern at the hook, `ask` asks at a cord whether this is the door, `light` has one's lead bring the candle back,
 * `leave` says good night early; `cord` reads the names, `look` asks whether anybody waits at the hook. Where the lantern is, and whether somebody looked round, is the server's to say. Refusals: a toast and `error { code: 'notAllowed',
 * detail: HomewardRefusal }`.
 */
export const HomewardMsg = z.discriminatedUnion('action', [
  z.object({ action: z.literal('start') }),
  z.object({ action: z.literal('ask'), door: z.string().min(1).max(16) }),
  z.object({ action: z.literal('light') }),
  z.object({ action: z.literal('leave') }),
  z.object({ action: z.literal('cord'), door: z.string().min(1).max(16) }),
  z.object({ action: z.literal('look') }),
]);
export const HOMEWARD_REFUSALS = ['noLantern', 'homeFar', 'homeBusy', 'homeNotYet', 'homeDay', 'homeAllIn', 'homeNone', 'homeDark', 'homeBehind', 'homeNoLight'] as const;
export type HomewardRefusal = (typeof HOMEWARD_REFUSALS)[number];

/** Phase D6: a field position — the doubles move target (`pos` 0/1 is a position on the field, not a party index). */
export const FieldRefSchema = z.object({ side: z.union([z.literal(0), z.literal(1)]), pos: z.union([z.literal(0), z.literal(1)]) });
export const BattleActionSchema = z.discriminatedUnion('kind', [
  // Phase D6: `target` (doubles only, optional; ignored in singles) — the foe or ally position a single-target move aims at
  // Majin / Tenjin: `transform` (optional) — the battler transforms before the move (core validateAction checks band, line, once)
  // Gigantify: `gigantify` (optional, raids only): the battler grows giant before the move (core gigantifyError checks raid, once, no transform)
  z.object({ kind: z.literal('move'), move: z.string().min(1).max(40), target: FieldRefSchema.optional(), transform: z.literal(true).optional(), gigantify: z.literal(true).optional() }),
  z.object({ kind: z.literal('switch'), to: z.number().int().min(0).max(5) }),
  z.object({
    kind: z.literal('item'),
    item: z.string().min(1).max(40),
    target: z.number().int().min(0).max(5).optional(),
  }),
  z.object({ kind: z.literal('catch'), orb: z.string().min(1).max(40) }),
  z.object({ kind: z.literal('flee') }),
  z.object({ kind: z.literal('forfeit') }),
]);
export const BattleActionMsg = z.object({
  battleId: z.string().uuid(),
  turn: z.number().int().min(1),
  action: BattleActionSchema,
  /**
   * Phase D6: the field position (0/1) this action is for in a doubles battle — one message per position. Absent in a
   * doubles battle = the lowest position still waiting for an action (so a client that sends two plain messages works).
   * Ignored in singles.
   */
  pos: z.union([z.literal(0), z.literal(1)]).optional(),
});
export const ChallengeMsg = z.object({ targetId: z.string().uuid() });
export const ChallengeReplyMsg = z.object({ fromId: z.string().uuid(), accept: z.boolean() });
export const TradeRequestMsg = z.object({ targetId: z.string().uuid() });
export const TradeReplyMsg = z.object({ tradeId: z.string().uuid(), accept: z.boolean() });
export const TradeOfferMsg = z.object({
  tradeId: z.string().uuid(),
  creatureIds: z.array(z.string().uuid()).max(6),
  money: z.number().int().min(0),
});
/** offerHash = fnv1a32 of both offers, canonical (digest.ts `tradeOfferHash`) */
export const TradeConfirmMsg = z.object({ tradeId: z.string().uuid(), offerHash: z.string().length(8) });
export const TradeCancelMsg = z.object({ tradeId: z.string().uuid() });
export const RaidJoinMsg = z.object({ raidId: z.string().uuid() });
export const RaidReadyMsg = z.object({ raidId: z.string().uuid() });
export const RaidActionMsg = z.object({
  raidId: z.string().uuid(),
  round: z.number().int().min(1),
  action: BattleActionMsg.shape.action,
});
export const RaidCatchMsg = z.object({ raidId: z.string().uuid(), orb: z.string().min(1).max(40) });
export const RaidLeaveMsg = z.object({ raidId: z.string().uuid() });
/** seat = the destination sessionId from the SeatReservation */
export const HandoverAckMsg = z.object({ roomId: z.string().min(1), seat: z.string().min(1) });
/**
 * Phase C3: free fast travel to a visited town; the server answers with a `handover` to that zone's spawn. Ewa Utopia
 * (SPEC §3.22): `camp` names one of the wild zone's camps the trainer has found (content `UTOPIA_CAMPS`); the landing
 * is beside its fire. A camp is the only way fast travel reaches a `wild` zone.
 */
export const FastTravelMsg = z.object({ zoneId: z.enum(ZONE_IDS), camp: z.string().min(1).max(32).optional(), beside: z.string().min(1).max(64).optional() });
/**
 * After a defeat (SPEC §3.30): the whole team is out and the trainer asks to be seen to. Healed on the spot in a town,
 * else at the healer of the nearest town they have been to, or at a found camp of Ewa Utopia (content `restWhere`).
 * Nothing is asked for it. Answers: `inventoryDelta` with the team, then the `handover` when it is another zone, or a
 * toast and `error { code: 'notAllowed', detail: RestRefusal }`.
 */
export const RestMsg = z.object({ to: z.literal('healer') });
export const REST_REFUSALS = ['restNotNeeded', 'restFallen', 'restBusy'] as const;
export type RestRefusal = (typeof REST_REFUSALS)[number];
/**
 * Phase C3: the `error { code: 'notAllowed', detail }` reasons a `fastTravel` can be refused with (each with a warn
 * toast of its own, so the client does not toast the error again).
 */
export const FAST_TRAVEL_REFUSALS = ['notTown', 'notVisited', 'travelGated', 'travelBusy', 'travelCooldown', 'travelBlocked', 'travelFailed', 'campUnfound', 'friendGone', 'friendBusy', 'friendClosed'] as const;
export type FastTravelRefusal = (typeof FAST_TRAVEL_REFUSALS)[number];
/**
 * Phase D9: a successful cast of the Old Rod (the client's timing prompt). `angle` is the heading the line was cast
 * along (radians, the `input` convention: 0 = +z). The server checks the rod and a water (non-lava) sample within
 * `FISH_REACH_M` of the player's ACCEPTED position along that heading, rolls one of the zone's `water` slots from its
 * own rng and starts that wild battle like an engaged spawn. Refusals: `error { code: 'notAllowed', detail }` with a
 * `FISH_REFUSALS` reason (and a toast for each).
 */
export const FishMsg = z.object({ angle: z.number() });
/** Phase D9: how far ahead of the player a cast reaches water (m). */
export const FISH_REACH_M = 2.5;
export const FISH_REFUSALS = ['noRod', 'noWater', 'nothingBites'] as const;
export type FishRefusal = (typeof FISH_REFUSALS)[number];
/**
 * Phase D13: join or leave the ranked queue. The server answers every one with `rankedStatus` (queued / idle with a
 * `RankedIdleReason`); a match moves both players into the ranked arena (`RANKED_ARENA`) through the handover path and
 * starts a `pvp` battle there (Elo applies as for every pvp battle).
 */
export const RankedQueueMsg = z.object({ action: z.enum(['join', 'leave']) });
/**
 * Phase D13: the rating window two queued players must both fall within (|Δrating| ≤ the smaller of their windows):
 * `base` at once, `step` wider for every `stepMs` waited, never more than `max` (a larger gap never matches).
 */
export const RANKED_WINDOW = { base: 100, step: 50, stepMs: 10_000, max: 400 } as const;
export function rankedWindow(waitedMs: number): number {
  const steps = Math.floor(Math.max(0, waitedMs) / RANKED_WINDOW.stepMs);
  return Math.min(RANKED_WINDOW.max, RANKED_WINDOW.base + steps * RANKED_WINDOW.step);
}
/**
 * Phase D14 battle tower (post-game; Solenne's league hall foyer). `start` names three distinct party creature ids —
 * the server checks the champion flag, the attendant's 3 m, not busy, the picks in the party — then runs the first
 * fight; `next` runs the next fight after a win; `quit` retires between fights. Answers: `towerState`, or
 * `error { code: 'notAllowed', detail: TowerRefusal }` with a toast.
 */
export const TowerMsg = z.discriminatedUnion('action', [
  z.object({ action: z.literal('start'), picks: z.array(z.string().min(1).max(64)).length(3) }),
  z.object({ action: z.literal('next') }),
  z.object({ action: z.literal('quit') }),
]);
export const TOWER_REFUSALS = ['locked', 'tooFar', 'badPicks', 'running', 'noRun', 'inBattle'] as const;
export type TowerRefusal = (typeof TOWER_REFUSALS)[number];
/**
 * Followers with field powers (SPEC §3.18): the lead's power used on a spot of the zone (content `data/fieldPowers.ts`).
 * `burn` a bramble (Fire), `dig` at a camp (Ground), `dive` at a dark-water spot (Water) by its id; `sense` (Psychic)
 * names no spot ('here'). Answers: `fieldPower` with what happened, or a toast + `error { code: 'notAllowed', detail:
 * FieldPowerRefusal }`.
 */
export const FIELD_POWER_ACTIONS = ['burn', 'dig', 'dive', 'sense'] as const;
export type FieldPowerAction = (typeof FIELD_POWER_ACTIONS)[number];
export const FieldPowerMsg = z.object({ power: z.enum(FIELD_POWER_ACTIONS), targetId: z.string().min(1).max(64) });
export const FIELD_POWER_REFUSALS = ['powersOff', 'noPower', 'noSpot', 'spotFar', 'burnt', 'usedToday', 'senseResting', 'powerIndoors'] as const;
export type FieldPowerRefusal = (typeof FIELD_POWER_REFUSALS)[number];
/**
 * Camp bases (SPEC §3.19): at the campfire of the zone's travellers' camp (content camps.ts; one camp per route, so no
 * id), `claim` a free camp or `raid` someone else's (a fight with its guard). Answers: a claim writes the camp and the
 * zone's `campOwner` / `campName` / `campTrophies` with a toast; a raid a `battleStart` against the guard; a refusal a
 * toast + `error { code: 'notAllowed', detail: CampRefusal }` (content `CAMP_REFUSAL_TEXT` words it).
 */
export const CAMP_ACTIONS = ['claim', 'raid'] as const;
export type CampAction = (typeof CAMP_ACTIONS)[number];
export const CampMsg = z.object({ action: z.enum(CAMP_ACTIONS) });
/** A cutscene's id (content `SCENE_IDS`); the server keeps `seen:scene:<id>` in a 64-character flag column. */
export const SCENE_ID_RE = /^[a-z0-9_]{2,40}$/;
export const SceneIdSchema = z.string().regex(SCENE_ID_RE);
/**
 * Cutscenes (SPEC §30.3.12): the player started (`on`) or finished watching scene `id`. While on, the room starts nothing
 * on them and ignores their input; other players see `PlayerState.inScene`. It ends with `off`, a battle, leaving, or
 * 180 s after the last accepted `on` (the same scene renews it once). Refusals: `error { code: 'busy' }` in a battle,
 * trade, raid or arena match, `error { code: 'notAllowed', detail: 'sceneSpent' }` when no more protection is given (the
 * film may play on; the world just no longer waits).
 */
export const SceneStateMsg = z.object({ on: z.boolean(), id: SceneIdSchema });
/** §4.5 */
export const BattleResyncMsg = z.object({ battleId: z.string().uuid() });

export const CLIENT_MESSAGES = {
  input: InputMsg,
  emote: EmoteMsg,
  chat: ChatMsg,
  interact: InteractMsg,
  engageSpawn: EngageSpawnMsg,
  throwOrb: ThrowOrbMsg,
  leadStrike: LeadStrikeMsg,
  updraft: UpdraftMsg,
  windRound: WindRoundMsg,
  ringForge: RingForgeMsg,
  nightLine: NightLineMsg,
  homeward: HomewardMsg,
  battleAction: BattleActionMsg,
  battleResync: BattleResyncMsg,
  challenge: ChallengeMsg,
  challengeReply: ChallengeReplyMsg,
  tradeRequest: TradeRequestMsg,
  tradeReply: TradeReplyMsg,
  tradeOffer: TradeOfferMsg,
  tradeConfirm: TradeConfirmMsg,
  tradeCancel: TradeCancelMsg,
  raidJoin: RaidJoinMsg,
  raidReady: RaidReadyMsg,
  raidAction: RaidActionMsg,
  raidCatch: RaidCatchMsg,
  raidLeave: RaidLeaveMsg,
  handoverAck: HandoverAckMsg,
  fastTravel: FastTravelMsg,
  rest: RestMsg,
  fish: FishMsg,
  rankedQueue: RankedQueueMsg,
  tower: TowerMsg,
  fieldPower: FieldPowerMsg,
  camp: CampMsg,
  dream: DreamMsg,
  den: DenMsg,
  sceneState: SceneStateMsg,
} as const; // exactly 34 keys

export type ClientMessageType = keyof typeof CLIENT_MESSAGES;
export type ClientPayload<T extends ClientMessageType> = z.infer<(typeof CLIENT_MESSAGES)[T]>;
export type ClientMessage = {
  [K in ClientMessageType]: { readonly type: K; readonly payload: ClientPayload<K> };
}[ClientMessageType];
export type BattleAction = z.infer<typeof BattleActionSchema>;

export const CLIENT_MESSAGE_TYPES = Object.freeze(Object.keys(CLIENT_MESSAGES) as ClientMessageType[]);
export const CLIENT_MESSAGE_COUNT = 37;

/**
 * §4.3 rate limits (per client, sliding window; excess dropped with ONE `error { code: 'rateLimited' }`
 * per window). Restated as data so the server's LIMITS table and the client's send throttles agree.
 */
export const CLIENT_MESSAGE_LIMITS: Readonly<Record<ClientMessageType, { readonly max: number; readonly windowMs: number }>> = {
  input: { max: 30, windowMs: 1_000 },
  emote: { max: 1, windowMs: 1_500 },
  chat: { max: 4, windowMs: 4_000 },
  interact: { max: 4, windowMs: 1_000 },
  engageSpawn: { max: 2, windowMs: 1_000 },
  throwOrb: { max: 1, windowMs: 1_000 },
  /** Ewa Utopia: a lead's strike rests 1.6 s anyway */
  leadStrike: { max: 2, windowMs: 1_000 },
  /** Ewa Utopia: one updraft a second (a flight holds the trainer far longer) */
  updraft: { max: 1, windowMs: 1_000 },
  windRound: { max: 2, windowMs: 1_000 },
  ringForge: { max: 10, windowMs: 1_000 },
  nightLine: { max: 4, windowMs: 1_000 },
  homeward: { max: 4, windowMs: 1_000 },
  battleAction: { max: 4, windowMs: 1_000 },
  battleResync: { max: 4, windowMs: 1_000 },
  challenge: { max: 3, windowMs: 5_000 },
  challengeReply: { max: 3, windowMs: 5_000 },
  tradeRequest: { max: 3, windowMs: 5_000 },
  tradeReply: { max: 4, windowMs: 1_000 },
  tradeOffer: { max: 4, windowMs: 1_000 },
  tradeConfirm: { max: 4, windowMs: 1_000 },
  tradeCancel: { max: 4, windowMs: 1_000 },
  raidJoin: { max: 4, windowMs: 1_000 },
  raidReady: { max: 4, windowMs: 1_000 },
  raidAction: { max: 4, windowMs: 1_000 },
  raidCatch: { max: 4, windowMs: 1_000 },
  raidLeave: { max: 4, windowMs: 1_000 },
  handoverAck: { max: 4, windowMs: 1_000 },
  fastTravel: { max: 4, windowMs: 1_000 },
  /** after a defeat: one press is enough */
  rest: { max: 2, windowMs: 1_000 },
  /** Phase D9: one cast per 1.5 s (the prompt itself takes longer) */
  fish: { max: 1, windowMs: 1_500 },
  /** Phase D13: join / leave, 4 per 5 s */
  rankedQueue: { max: 4, windowMs: 5_000 },
  /** Phase D14: start / next / quit */
  tower: { max: 4, windowMs: 1_000 },
  /** followers with field powers: a burn / dig / dive / sense, 2 per second */
  fieldPower: { max: 2, windowMs: 1_000 },
  /** camp bases: a claim or a raid on the camp here, one per 2 s */
  camp: { max: 1, windowMs: 2_000 },
  dream: { max: 4, windowMs: 1_000 },
  den: { max: 4, windowMs: 1_000 },
  /** cutscenes: on / off, with room for a renewal and a quick skip */
  sceneState: { max: 8, windowMs: 5_000 },
};

export function isClientMessageType(type: unknown): type is ClientMessageType {
  return typeof type === 'string' && Object.hasOwn(CLIENT_MESSAGES, type);
}

export interface PayloadIssue {
  readonly path: string;
  readonly message: string;
}

export type ClientMessageRejection =
  /** `type` is not a CLIENT_MESSAGES key: no handler; the room counts metrics.unknownMessages (no error reply). */
  | { readonly ok: false; readonly reason: 'unknownType'; readonly type: string }
  /** a known type with a malformed body: answered with `error { code: 'invalidPayload' }`. */
  | { readonly ok: false; readonly reason: 'invalidPayload'; readonly type: ClientMessageType; readonly issues: readonly PayloadIssue[] };

export type ClientMessageParse = { readonly ok: true; readonly message: ClientMessage } | ClientMessageRejection;

/** Discriminated, non-throwing parse of an incoming `(type, payload)` pair. */
export function parseClientMessage(type: unknown, payload: unknown): ClientMessageParse {
  if (!isClientMessageType(type)) {
    return { ok: false, reason: 'unknownType', type: typeof type === 'string' ? type : String(type) };
  }
  const result = CLIENT_MESSAGES[type].safeParse(payload);
  if (!result.success) {
    const issues = result.error.issues.map((i) => ({ path: i.path.map(String).join('.'), message: i.message }));
    return { ok: false, reason: 'invalidPayload', type, issues };
  }
  return { ok: true, message: { type, payload: result.data } as ClientMessage };
}
