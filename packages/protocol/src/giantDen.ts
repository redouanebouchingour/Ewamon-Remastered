/**
 * The Giant Den (2026-12-14, spec §30.4.12): a crew of one to four goes down three forks to the week's legend, a giant
 * raid in every chamber (content `giantDen.ts`, server `rooms/DenRoom.ts`). The den room is zone-like (the protocol
 * `ZoneState`, the chamber floor `den_<key>_<n>` its zone); the run goes out as `denState`, a full snapshot per
 * recipient after every change. Crew codes use the Dreamrift's alphabet and length.
 */
import { z } from 'zod';
import { RewardsSummarySchema, SeatReservationSchema } from './messages/common';
import { DreamCodeSchema } from './dreamrift';

export const DEN_ROOM = 'giantDen';
/** `/zone/enter` answers 409 with this code while a den room holds the player (the client rejoins it) */
export const IN_DEN = 'inDen';
export const DEN_CREW_MAX = 4;
export const DEN_PICKS = 3;
export const DEN_LEVEL = 55;
export const DEN_FORKS = 3;
export const DEN_CHAMBERS = 4;
export const DEN_MAX_DEPTH = 4;

/** gathering · fork (the crew votes a tunnel) · chamber (the giant waits, is fought, is caught) · ended */
export const DEN_PHASES = ['gathering', 'fork', 'chamber', 'ended'] as const;
export type DenPhase = (typeof DEN_PHASES)[number];
export const DEN_END_REASONS = ['cleared', 'lost', 'faded', 'abandoned'] as const;
export type DenEndReason = (typeof DEN_END_REASONS)[number];
export const DEN_REFUSALS = ['notLeader', 'notReady', 'badPicks', 'phase', 'inBattle', 'noOffer', 'badCopy', 'legendCaught', 'notIdle'] as const;
export type DenRefusal = (typeof DEN_REFUSALS)[number];
export const DEN_REST_REFUSALS = ['locked', 'busy', 'noParty', 'noCode', 'full', 'started', 'noRun'] as const;
export type DenRestRefusal = (typeof DEN_REST_REFUSALS)[number];

// ---- client → server: the `den` message (registered in messages/client.ts) --------------------------------------------

const Id = z.string().min(1).max(64);
const Tunnel = z.union([z.literal(0), z.literal(1)]);
export const DenMsg = z.discriminatedUnion('action', [
  /** gathering: the party creatures this member brings (1..3 distinct ids) */
  z.object({ action: z.literal('pick'), picks: z.array(Id).min(1).max(DEN_PICKS) }),
  z.object({ action: z.literal('ready'), ready: z.boolean() }),
  /** gathering, the leader */
  z.object({ action: z.literal('begin') }),
  /** gathering: the leader sends a member home; in a run: the leader sends home whoever has stood still too long (anybody may, when that is the leader) */
  z.object({ action: z.literal('sendHome'), playerId: Id }),
  /** fork: this member's tunnel (changeable until the vote closes) */
  z.object({ action: z.literal('vote'), tunnel: Tunnel }),
  /** after a catch: give up one copy (its id) for a copy of the caught giant, or keep the team (null) */
  z.object({ action: z.literal('swap'), copyId: Id.nullable() }),
]);
export type DenAction = z.infer<typeof DenMsg>;

// ---- server → client: `denState` -------------------------------------------------------------------------------------

const Species = z.string().min(1).max(32);
const TypeName = z.string().min(1).max(16);

export const DenCopySchema = z.object({
  id: Id,
  speciesId: Species,
  nickname: z.string().max(40).nullable(),
  level: z.number().int().min(1).max(100),
  hp: z.number().int().min(0),
  maxHp: z.number().int().min(1),
  status: z.string().max(16).nullable(),
  shiny: z.boolean(),
});
export type DenCopyView = z.infer<typeof DenCopySchema>;

/** What a member caught in this run (the real creature went to their party or box). */
export const DenCatchSchema = z.object({ speciesId: Species, level: z.number().int().min(1).max(100), shiny: z.boolean(), chamber: z.number().int().min(0).max(DEN_CHAMBERS - 1) });
export type DenCatchView = z.infer<typeof DenCatchSchema>;

export const DenMemberSchema = z.object({
  playerId: Id,
  name: z.string().min(1).max(40),
  body: z.string().max(40),
  leader: z.boolean(),
  ready: z.boolean(),
  present: z.boolean(),
  /** every copy down (or left the run): watches only */
  out: z.boolean(),
  inBattle: z.boolean(),
  picks: z.array(DenCopySchema).max(DEN_PICKS),
  /** this fork's vote, null before it */
  vote: Tunnel.nullable(),
  caught: z.array(DenCatchSchema).max(DEN_CHAMBERS),
  /** a copy of the giant this member just caught, on offer for one of their copies (null: none) */
  swapOffer: DenCopySchema.nullable(),
  /** has done nothing for a while (server rooms/crew.ts): the crew may send them home */
  idle: z.literal(true).optional(),
});
export type DenMemberView = z.infer<typeof DenMemberSchema>;

/** A tunnel of a fork: its giant's type always; the giant itself once the crew took that tunnel. */
export const DenTunnelSchema = z.object({ type: TypeName, level: z.number().int().min(1).max(100), species: Species.nullable() });
export type DenTunnelView = z.infer<typeof DenTunnelSchema>;

export const DenResultSchema = z.object({
  reason: z.enum(DEN_END_REASONS),
  /** 0..4: the chambers beaten (4 = the legend too) */
  depth: z.number().int().min(0).max(DEN_MAX_DEPTH),
  cleared: z.boolean(),
  timeMs: z.number().int().min(0),
  caught: z.array(DenCatchSchema).max(DEN_CHAMBERS),
  /** what this recipient earned (first time today at this depth); null = nothing new */
  rewards: RewardsSummarySchema.nullable(),
});
export type DenResult = z.infer<typeof DenResultSchema>;

export const DenStateMsg = z.object({
  type: z.literal('denState'),
  runId: z.string().uuid(),
  code: DreamCodeSchema,
  /** content `denWeek` of the legend */
  week: z.number().int(),
  phase: z.enum(DEN_PHASES),
  /** the chamber the crew stands in (0..3; 3 = the legend's) */
  chamber: z.number().int().min(0).max(DEN_CHAMBERS - 1),
  /** the chamber's floor (`den_<key>_<chamber>`) */
  zoneId: z.string().min(1).max(32),
  startedAt: z.number().int().min(0).nullable(),
  now: z.number().int().min(0),
  /** unix ms the den closes (null while gathering) */
  closesAt: z.number().int().min(0).nullable(),
  /** three forks; `chosen` the tunnel taken (null: not yet) */
  forks: z.array(z.object({ tunnels: z.tuple([DenTunnelSchema, DenTunnelSchema]), chosen: Tunnel.nullable() })).length(DEN_FORKS),
  legend: z.object({ species: Species, type: TypeName, level: z.number().int().min(1).max(100) }),
  /** fork phase: unix ms the vote closes */
  voteEndsAt: z.number().int().min(0).nullable(),
  /** chamber phase: the giant of this chamber */
  giant: z.object({ species: Species, level: z.number().int().min(1).max(100) }).nullable(),
  crew: z.array(DenMemberSchema).min(1).max(DEN_CREW_MAX),
  /** the recipient already caught this week's legend (a legend beaten again cannot be caught) */
  legendCaught: z.boolean(),
  result: DenResultSchema.nullable(),
});
export type DenStateView = z.infer<typeof DenStateMsg>;
export type DenServerMessage = DenStateView;

// ---- REST (registered in rest.ts ROUTES) -----------------------------------------------------------------------------

export const DenInfoRes = z.object({
  week: z.number().int(),
  /** ISO time the next legend comes (Monday 00:00 UTC) */
  endsAt: z.string(),
  legend: z.object({ species: Species, type: TypeName, level: z.number().int().min(1).max(100) }),
  unlocked: z.boolean(),
  lockedReason: z.string().max(120).nullable(),
  /** this player's best run this week */
  best: z.object({ depth: z.number().int().min(0).max(DEN_MAX_DEPTH), cleared: z.boolean(), timeMs: z.number().int().min(0) }).nullable(),
  legendCaught: z.boolean(),
  /** the depths already rewarded today (1..4) */
  rewardedToday: z.array(z.number().int().min(1).max(DEN_MAX_DEPTH)).max(DEN_MAX_DEPTH),
  live: z.object({ roomId: z.string().min(1), code: DreamCodeSchema }).nullable(),
  friends: z.array(z.object({ name: z.string().min(1).max(40), code: DreamCodeSchema, crew: z.number().int().min(1).max(DEN_CREW_MAX) })).max(20),
});
export type DenInfo = z.infer<typeof DenInfoRes>;
export const DenJoinReq = z.object({ code: DreamCodeSchema });
export const DenSeatRes = z.object({
  seat: SeatReservationSchema,
  code: DreamCodeSchema,
  /** the chamber floor the room stands on now: the client's zone before the first `denState` */
  zoneId: z.string().min(1).max(32).optional(),
});
