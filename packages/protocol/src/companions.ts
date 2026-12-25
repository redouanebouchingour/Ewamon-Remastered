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
  z.object({ kind: z.literal('shared'), at: At, with: z.string().max(20), zoneId: Zone }),
  z.object({ kind: z.literal('raid'), at: At, species: Species, zoneId: Zone }),
  z.object({ kind: z.literal('road'), at: At, km: z.number().int().min(1), zoneId: Zone }),
  z.object({ kind: z.literal('summit'), at: At, zoneId: Zone }),
  z.object({ kind: z.literal('picture'), at: At, of: z.enum(['first', 'evolved', 'shiny', 'team']), species: Species, zoneId: Zone }),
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

/** One of a team at a fire as everybody sees it: whose habits (`id`), what it looks like (`encodeLeadFlags`), how well it knows its trainer. */
export const CampGuestSchema = z.tuple([z.string().min(1).max(36), Species.min(1), z.number().int().min(0).max(255), Stage]);
export type CampGuest = z.infer<typeof CampGuestSchema>;
const CompanyTuple = z.tuple([z.string().min(1).max(64), z.number().finite(), z.number().finite(), z.array(CampGuestSchema).max(6)]);

/** A trainer sitting at a fire with the team (`PlayerState.company`): the fire's own target, where it burns, who is out. */
export interface Company { readonly fire: string; readonly x: number; readonly z: number; readonly team: readonly CampGuest[] }

export const encodeCompany = (c: Company): string => JSON.stringify([c.fire, Math.round(c.x * 100) / 100, Math.round(c.z * 100) / 100, c.team]);
/** null: nobody sits ('' on the wire), or nothing this version can read. */
export function decodeCompany(s: string): Company | null {
  if (s === '') return null;
  try {
    const r = CompanyTuple.safeParse(JSON.parse(s));
    return r.success ? { fire: r.data[0], x: r.data[1], z: r.data[2], team: r.data[3] } : null;
  } catch (_e) {
    return null;
  }
}
