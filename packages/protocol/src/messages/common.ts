/**
 * zod schemas for the core (§2) shapes that ride the wire inside server messages and REST
 * responses: CreatureInstance, RngState, BattleOutcome, BattleEvent, BattleState, RewardsSummary.
 *
 * The client trusts the server (§4.4: only `progressionDelta`/`inventoryDelta` mutate client
 * state, and they carry these shapes), so BattleEvent/BattleState are validated structurally —
 * discriminant + the fields the client reads — rather than re-encoding all 36 event variants.
 */
import { z } from 'zod';
import { BADGE_IDS } from '../types';

export const STATUS_IDS = ['burn', 'poison', 'paralyze', 'sleep', 'freeze', 'confuse'] as const;
export const BATTLE_FORMATS = ['wild', 'trainer', 'league', 'pvp', 'raid'] as const;
export const WEATHER_KINDS = ['none', 'sun', 'rain', 'sand', 'hail'] as const;

export const Uuid = z.string().uuid();
export const BadgeIdSchema = z.enum(BADGE_IDS);
export const BattleFormatSchema = z.enum(BATTLE_FORMATS);
export const StatusIdSchema = z.enum(STATUS_IDS);

/** Absolute item counts, item id -> qty. */
export const ItemCounts = z.record(z.string().min(1).max(40), z.number().int().min(0));

export const MoveSlotSchema = z.object({
  id: z.string().min(1).max(40),
  pp: z.number().int().min(0),
  ppMax: z.number().int().min(0),
});

/** §2.8 — the persisted truth, as it travels in inventoryDelta / REST. */
export const CreatureInstanceSchema = z.object({
  id: z.string().min(1),
  ownerId: z.string().nullable(),
  speciesId: z.string().min(1).max(40),
  nickname: z.string().max(16).nullable(),
  level: z.number().int().min(1).max(100),
  exp: z.number().int().min(0),
  hp: z.number().int().min(0),
  moves: z.array(MoveSlotSchema).min(1).max(4),
  status: z.array(StatusIdSchema),
  ability: z.string().min(1).max(40),
  heldItem: z.string().max(40).nullable(),
  /** the retired coat variant: core keeps the field (its fuzz digests hash it), the game only ever writes 'normal' */
  variantKey: z.literal('normal'),
  isAlpha: z.boolean(),
  /** Phase D4: present (true) only on a shiny */
  isShiny: z.boolean().optional(),
  caughtAt: z.object({ zoneId: z.string(), at: z.number().int() }).nullable(),
  /** the honor ledger (core honor.ts), -10..10; absent = 0 (only dustcub's and cryptorb's lines keep one) */
  honor: z.number().int().min(-10).max(10).optional(),
  /** breeding: hatched from a Majin-form and a Tenjin-form parent (core `CreatureInstance.bandborn`); absent = not */
  bandborn: z.literal(true).optional(),
  ribbons: z.array(z.string()),
  favorite: z.boolean(),
  locked: z.boolean(),
});

/** §2.1 — four uint32 words. */
export const RngStateSchema = z.tuple([
  z.number().int().min(0).max(0xffffffff),
  z.number().int().min(0).max(0xffffffff),
  z.number().int().min(0).max(0xffffffff),
  z.number().int().min(0).max(0xffffffff),
]);

/** §2.9 BattleOutcome */
export const BattleOutcomeSchema = z.union([
  z.object({ winner: z.union([z.literal(0), z.literal(1)]) }),
  z.object({ winner: z.literal('draw') }),
  z.object({ winner: z.literal('fled') }),
  z.object({ winner: z.literal('caught'), slot: z.number().int().min(0).max(5) }),
]);

/** §2.19 — validated by discriminant only; the animation layer switches on `t`. */
export const BattleEventSchema = z.looseObject({ t: z.string().min(1).max(32) });

const RefSchema = z.object({ side: z.union([z.literal(0), z.literal(1)]), slot: z.number().int().min(0).max(5) });
export { RefSchema };

export const BattlerSchema = z.looseObject({
  creature: CreatureInstanceSchema,
  maxHp: z.number().int().min(1),
  atk: z.number().int().min(0),
  def: z.number().int().min(0),
  spd: z.number().int().min(0),
  participated: z.boolean(),
});

export const SideSchema = z.looseObject({
  kind: z.enum(['player', 'wild', 'npc']),
  party: z.array(BattlerSchema).min(1).max(6),
  active: z.number().int().min(0).max(5),
  trainerId: z.string().nullable(),
  canFlee: z.boolean(),
  canCatch: z.boolean(),
  mustSwitch: z.boolean(),
  consumedItems: z.array(z.string()),
  /** Phase D6: doubles only — party index on field position 0 and 1 */
  actives: z.tuple([z.number().int().min(0).max(5), z.number().int().min(0).max(5)]).optional(),
});

/** core `TeamExp`: whole percentages */
export const TeamExpSchema = z.object({ bench: z.number().int().min(0).max(100), catchUp: z.number().int().min(0).max(100), catchUpMax: z.number().int().min(0).max(1000) });

/** core `HallRule`: its kind and its numbers (core reads them, and only for the kinds it knows) */
export const HallRuleSchema = z.looseObject({ kind: z.enum(['roots', 'forge', 'tide', 'coils', 'wall', 'dark', 'anvil', 'wind', 'ledger', 'count', 'echo', 'hold']) });
export const HallPhasesSchema = z.array(z.object({ species: z.string().max(64), rule: HallRuleSchema })).max(6);
/** core `HallState`: a leader's hall rule and its counters */
export const HallStateSchema = z.object({
  rule: HallRuleSchema,
  phases: HallPhasesSchema.optional(),
  clock: z.number().int().min(-1),
  marks: z.tuple([z.number().int().min(0), z.number().int().min(0)]),
  last: z.tuple([z.string().max(64).nullable(), z.string().max(64).nullable()]),
});

/** §2.9 BattleState — the full state (battleStart / battleResync). */
export const BattleStateSchema = z.looseObject({
  id: z.string().min(1),
  format: BattleFormatSchema,
  sides: z.tuple([SideSchema, SideSchema]),
  field: z.looseObject({
    weather: z.object({ kind: z.enum(WEATHER_KINDS), turns: z.number().int().min(0) }),
    terrain: z.string(),
  }),
  turn: z.number().int().min(0),
  rng: RngStateSchema,
  ended: BattleOutcomeSchema.nullable(),
  zoneId: z.string(),
  /** Phase D6: 2 in a doubles battle; absent in singles */
  slots: z.literal(2).optional(),
  /** Phase D14: true in a battle tower fight (no exp); absent otherwise */
  noExp: z.literal(true).optional(),
  /** Dex research: the thrower's catch multiplier per wild species id; absent = none */
  catchBonus: z.record(z.string(), z.number().positive()).optional(),
  /** the team learns together (core `TeamExp`); absent = participants only */
  teamExp: TeamExpSchema.optional(),
  /** a leader's hall rule (core `hall.ts`); absent = none */
  hall: HallStateSchema.optional(),
});

/** §4.4 RewardsSummary */
export const RewardsSummarySchema = z.object({
  money: z.number().int(),
  items: ItemCounts,
  trainerExp: z.number().int().min(0),
  ratingDelta: z.number().int().nullable(),
  badge: BadgeIdSchema.nullable(),
});

/** 8 lowercase hex chars (fnv1a32). */
export const Digest = z.string().regex(/^[0-9a-f]{8}$/);

/** Mirrors @colyseus/shared-types ISeatReservation (0.18.2) so the client can call sdk.consumeSeatReservation(seat) with no re-encoding. */
export interface SeatReservation {
  readonly name: string;
  readonly sessionId: string;
  readonly roomId: string;
  readonly publicAddress?: string;
  readonly processId?: string;
  readonly reconnectionToken?: string;
}

/** looseObject: the reservation is handed to `consumeSeatReservation` unchanged, so unknown keys must survive. */
export const SeatReservationSchema = z.looseObject({
  name: z.string().min(1),
  sessionId: z.string().min(1),
  roomId: z.string().min(1),
  publicAddress: z.string().optional(),
  processId: z.string().optional(),
  reconnectionToken: z.string().optional(),
});
