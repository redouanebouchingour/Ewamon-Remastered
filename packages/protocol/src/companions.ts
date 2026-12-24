/**
 * The player's own Ewamon as companions (SPEC §3.27): `GET /companions` (the party's stages, what the world acts out) and `GET /creature/:id/book`
 * (the owner's page about one of them). The counts are the server's; the stage is content `companionStage`.
 */
import { z } from 'zod';

const At = z.string().max(40);
const Zone = z.string().max(32);
const Species = z.string().max(32);
export const COMPANION_FOES = ['wild', 'trainer', 'player'] as const;
const Foe = { foeKind: z.enum(COMPANION_FOES), foe: z.string().max(64), zoneId: Zone };

export const CompanionMemorySchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('firstWin'), at: At, ...Foe }),
  z.object({ kind: z.literal('leader'), at: At, leagueId: z.string().max(64), species: Species, zoneId: Zone }),
  z.object({ kind: z.literal('closeCall'), at: At, hp: z.number().int().min(1), maxHp: z.number().int().min(1), ...Foe }),
  z.object({ kind: z.literal('firstCamp'), at: At, host: z.string().max(20).nullable(), zoneId: Zone }),
  z.object({ kind: z.literal('road'), at: At, km: z.number().int().min(1), zoneId: Zone }),
  z.object({ kind: z.literal('summit'), at: At, zoneId: Zone }),
]);
export type CompanionMemoryView = z.infer<typeof CompanionMemorySchema>;

const Stage = z.number().int().min(0).max(4);
export const CompanionsRes = z.object({ companions: z.array(z.object({ creatureId: z.string().max(36), stage: Stage })).max(6) });
export type CompanionsView = z.infer<typeof CompanionsRes>;

/** The book without its creature's history (rest.ts adds that: `CompanionBookRes`). */
export const CompanionStorySchema = z.object({
  creatureId: z.string().max(36),
  stage: Stage,
  walkedM: z.number().int().min(0),
  wins: z.number().int().min(0),
  camps: z.number().int().min(0),
  mends: z.number().int().min(0),
  /** kept from its first day with this trainer; else older things may be missing, and the book says so */
  whole: z.boolean(),
  /** the pages of its own, oldest first */
  memories: z.array(CompanionMemorySchema).max(100),
});
