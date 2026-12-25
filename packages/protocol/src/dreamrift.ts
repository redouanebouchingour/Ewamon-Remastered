/**
 * The Dreamrift (`.design/dreamrift.md`): a new dream every UTC day. A crew of 1 to `DREAMRIFT_CREW_MAX` players
 * enters a server-made `dreamrift` room, walks three generated strata (content `dreamriftDay(dayKey)`; each floor is a
 * dream zone `dream_<yyyymmdd>_<floor>` the client builds itself from the same content), beats each stratum's three
 * echoes to open the Waking Stair, picks a relic, descends together, and fights the day's boss in the Deep as a raid.
 * Creatures fight as level-50 copies healed once at the start: hp, pp and status carry from battle to battle.
 *
 * The room's state is the ordinary `ZoneState` (players, battles, raid), so the client's zone code reads it; the run
 * itself goes out as `dreamState` (a full snapshot to every member on every change). Echoes, caches and the stair are
 * the floor's trainers, ground items and warp: the client sends the ordinary `interact` (`npc` / `item` / `warp`).
 */
import { z } from 'zod';
import { RewardsSummarySchema, SeatReservationSchema } from './messages/common';

/** A crew holds 1 to 4 players. */
export const DREAMRIFT_CREW_MAX = 4;
/** Each member brings up to 3 creatures (at least 1). */
export const DREAMRIFT_PICKS = 3;
/** Every copy fights at exactly this level (raised or lowered, `atLevel`). */
export const DREAMRIFT_LEVEL = 50;
/** Floors 0..2 are strata, floor 3 is the Deep. */
export const DREAMRIFT_FLOORS = 4;
/** depth 0..4: the deepest floor reached, +1 for a clear. */
export const DREAMRIFT_MAX_DEPTH = 4;
/** The crew code: 5 letters from an alphabet without look-alikes. */
export const DREAMRIFT_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const DREAMRIFT_CODE_LENGTH = 5;
export const DreamCodeSchema = z.string().length(DREAMRIFT_CODE_LENGTH).regex(/^[A-HJ-NP-Z]+$/);

export const DREAM_PHASES = ['gathering', 'floor', 'deep', 'ended'] as const;
export type DreamPhase = (typeof DREAM_PHASES)[number];
/** `cleared` the boss fell; `woken` every member woke; `faded` the run outlived `maxRunMs`; `abandoned` everyone left. */
export const DREAM_END_REASONS = ['cleared', 'woken', 'faded', 'abandoned'] as const;
export type DreamEndReason = (typeof DREAM_END_REASONS)[number];
export const DREAM_ECHO_STATES = ['open', 'fighting', 'beaten'] as const;
export type DreamEchoState = (typeof DREAM_ECHO_STATES)[number];

/**
 * Why a `dream` message (or an `interact` on an echo / cache / stair) was refused: a toast + `error { notAllowed,
 * detail }`. `notLeader` begin is the leader's; `notReady` someone has no picks or is not ready; `badPicks` not 1..3
 * distinct party creatures; `phase` wrong phase for that action; `woken` the sender is out; `inBattle` the sender (or,
 * for descend, a crewmate) is fighting; `echoBusy` a crewmate is fighting that echo; `beaten` already beaten / taken;
 * `sealed` the stair is still sealed; `tooFar` not near it; `noRelic` not offered / already chosen; `badHolder` a
 * held relic needs one of the sender's living copies; `notIdle` somebody who is awake is not sent home.
 */
export const DREAM_REFUSALS = [
  'notLeader', 'notReady', 'badPicks', 'phase', 'woken', 'inBattle', 'echoBusy', 'beaten', 'sealed', 'tooFar', 'noRelic', 'badHolder', 'notIdle',
] as const;
export type DreamRefusal = (typeof DREAM_REFUSALS)[number];

/** REST refusals (409 with the server's error body `{ code: 'notAllowed', detail }`): open / join / rejoin. */
export const DREAMRIFT_REST_REFUSALS = ['locked', 'busy', 'noParty', 'noCode', 'full', 'started', 'noRun'] as const;
export type DreamriftRestRefusal = (typeof DREAMRIFT_REST_REFUSALS)[number];

// ---- client → server: the `dream` message (registered in messages/client.ts) -----------------------------------------

const Id = z.string().min(1).max(64);
export const DreamMsg = z.discriminatedUnion('action', [
  /** gathering: the creatures this member brings (party creature ids, 1..3 distinct) */
  z.object({ action: z.literal('pick'), picks: z.array(Id).min(1).max(DREAMRIFT_PICKS) }),
  /** gathering: ready / not ready (needs picks) */
  z.object({ action: z.literal('ready'), ready: z.boolean() }),
  /** gathering, the leader: start the run (every present member picked and ready) */
  z.object({ action: z.literal('begin') }),
  /** gathering: the leader sends a member home; in a run: the leader sends home whoever has stood still too long (anybody may, when that is the leader) */
  z.object({ action: z.literal('sendHome'), playerId: Id }),
  /** the stair is open: take one of the floor's offered relics; a held relic names one of the sender's copies */
  z.object({ action: z.literal('relic'), relicId: Id, holderId: Id.nullable() }),
  /** a living member at the open stair: start the descend countdown */
  z.object({ action: z.literal('descend') }),
]);
export type DreamAction = z.infer<typeof DreamMsg>;

// ---- server → client: `dreamState` (registered in messages/server.ts) --------------------------------------------------

/** One run copy as the crew sees it (`id` = the synthetic `dream:<creatureId>`). */
export const DreamCopySchema = z.object({
  id: Id,
  speciesId: z.string().min(1).max(32),
  nickname: z.string().max(40).nullable(),
  level: z.number().int().min(1).max(100),
  hp: z.number().int().min(0),
  maxHp: z.number().int().min(1),
  /** the major status ('burn' | 'poison' | …) or null */
  status: z.string().max(16).nullable(),
  /** the held relic the run put on this copy, else null */
  relic: z.string().max(40).nullable(),
});
export type DreamCopyView = z.infer<typeof DreamCopySchema>;

export const DreamMemberSchema = z.object({
  playerId: Id,
  name: z.string().min(1).max(40),
  /** the player's body id (character look), for the crew strip */
  body: z.string().max(40),
  leader: z.boolean(),
  ready: z.boolean(),
  /** connected right now (a dropped socket keeps the seat for a while) */
  present: z.boolean(),
  woken: z.boolean(),
  inBattle: z.boolean(),
  picks: z.array(DreamCopySchema).max(DREAMRIFT_PICKS),
  /** relic ids taken so far, oldest first (held and run) */
  relics: z.array(z.string().max(40)).max(8),
  /** the stair is open and this member has not chosen this floor's relic yet */
  relicPending: z.boolean(),
  /** has done nothing for a while (server rooms/crew.ts): the crew may send them home */
  idle: z.literal(true).optional(),
});
export type DreamMemberView = z.infer<typeof DreamMemberSchema>;

export const DreamResultSchema = z.object({
  reason: z.enum(DREAM_END_REASONS),
  /** 0..4: the deepest floor reached, +1 for a clear */
  depth: z.number().int().min(0).max(DREAMRIFT_MAX_DEPTH),
  cleared: z.boolean(),
  timeMs: z.number().int().min(0),
  /** this run's place on the day's board (null when it did not place, e.g. abandoned at depth 0) */
  rank: z.number().int().min(1).nullable(),
  /** what this recipient earned (first time today at this depth); null = nothing new */
  rewards: RewardsSummarySchema.nullable(),
});
export type DreamResult = z.infer<typeof DreamResultSchema>;

export const DreamStateMsg = z.object({
  type: z.literal('dreamState'),
  runId: z.string().uuid(),
  dayKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  code: DreamCodeSchema,
  phase: z.enum(DREAM_PHASES),
  floor: z.number().int().min(0).max(DREAMRIFT_FLOORS - 1),
  /** the floor's dream zone id (content `dreamZoneId(dayKey, floor)`) */
  zoneId: z.string().min(1).max(32),
  /** unix ms the run began (null while gathering) */
  startedAt: z.number().int().min(0).nullable(),
  /** the server's unix ms when this snapshot was made (the client's clock offset) */
  now: z.number().int().min(0),
  /** unix ms the dream fades (null while gathering) */
  fadesAt: z.number().int().min(0).nullable(),
  crew: z.array(DreamMemberSchema).min(1).max(DREAMRIFT_CREW_MAX),
  /** the floor's echoes in content order (empty in the Deep) */
  echoes: z.array(z.object({ id: Id, state: z.enum(DREAM_ECHO_STATES), by: z.string().max(40).nullable() })).max(3),
  /** the floor's caches; `takenBy` the name of whoever took it */
  caches: z.array(z.object({ id: Id, takenBy: z.string().max(40).nullable() })).max(4),
  stairOpen: z.boolean(),
  /** unix ms the crew is pulled down (a countdown is running), else null */
  descendAt: z.number().int().min(0).nullable(),
  /** the relic ids offered on this floor once the stair opened (3), else [] */
  relicOffer: z.array(z.string().max(40)).max(3),
  result: DreamResultSchema.nullable(),
});
export type DreamStateView = z.infer<typeof DreamStateMsg>;
export type DreamServerMessage = DreamStateView;

// ---- REST (registered in rest.ts ROUTES) ---------------------------------------------------------------------------

const DayKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const DreamriftBoardRowSchema = z.object({
  rank: z.number().int().min(1),
  runId: z.string().uuid(),
  depth: z.number().int().min(0).max(DREAMRIFT_MAX_DEPTH),
  cleared: z.boolean(),
  timeMs: z.number().int().min(0),
  /** member names at the time, leader first */
  crew: z.array(z.string().min(1).max(40)).min(1).max(DREAMRIFT_CREW_MAX),
});
export type DreamriftBoardRow = z.infer<typeof DreamriftBoardRowSchema>;

/** GET /dreamrift — the Dreamrift screen. The client builds the day's card itself from content `dreamriftDay(dayKey)`. */
export const DreamriftInfoRes = z.object({
  dayKey: DayKey,
  number: z.number().int().min(1),
  /** ISO time the next dream opens (00:00 UTC) */
  endsAt: z.string(),
  unlocked: z.boolean(),
  /** why not, in words (e.g. "Earn your first badge."), null when unlocked */
  lockedReason: z.string().max(120).nullable(),
  /** this player's best run today, null before the first */
  best: z.object({ depth: z.number().int().min(0).max(DREAMRIFT_MAX_DEPTH), cleared: z.boolean(), timeMs: z.number().int().min(0), rank: z.number().int().min(1).nullable() }).nullable(),
  runsToday: z.number().int().min(0),
  clearsToday: z.number().int().min(0),
  /** the day's board, top 10 */
  board: z.array(DreamriftBoardRowSchema).max(10),
  /** a dream room holding this player (a reload rejoins it) */
  live: z.object({ roomId: z.string().min(1), code: DreamCodeSchema }).nullable(),
  /** online friends gathering a crew right now (join with their code) */
  friends: z.array(z.object({ name: z.string().min(1).max(40), code: DreamCodeSchema, crew: z.number().int().min(1).max(DREAMRIFT_CREW_MAX) })).max(20),
});
export type DreamriftInfo = z.infer<typeof DreamriftInfoRes>;
/** POST /dreamrift/open (a new crew, this player its leader), /dreamrift/join, /dreamrift/rejoin */
export const DreamriftJoinReq = z.object({ code: DreamCodeSchema });
export const DreamriftSeatRes = z.object({
  seat: SeatReservationSchema,
  code: DreamCodeSchema,
  /** the floor the room stands on now (`dream_<yyyymmdd>_<floor>`): the client's floor before the first `dreamState` */
  zoneId: z.string().min(1).max(32).optional(),
});
/** GET /dreamrift/board?day= — a day's board (default today), top 50, and this player's best run that day */
export const DreamriftBoardQuery = z.object({ day: DayKey.optional() });
export const DreamriftBoardRes = z.object({
  dayKey: DayKey,
  rows: z.array(DreamriftBoardRowSchema).max(50),
  mine: DreamriftBoardRowSchema.nullable(),
});
export type DreamriftBoard = z.infer<typeof DreamriftBoardRes>;

/** Room name and the `/zone/enter` 409 code while a dream room holds the player. */
export const DREAMRIFT_ROOM = 'dreamrift';
export const IN_DREAM = 'inDream';

/** "12:04" / "1:02:09" for a run time. */
export function formatDreamTime(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** Board order: deeper first, then faster. */
export function compareDreamRuns(a: { depth: number; timeMs: number }, b: { depth: number; timeMs: number }): number {
  return b.depth - a.depth || a.timeMs - b.timeMs;
}
