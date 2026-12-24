/**
 * The first battles in the grass (.design/first-hour.md): until an account has won or caught three times, what steps out is one of the
 * zone's own creatures that the lead can beat with the button nearest to hand, and most of all the first time. Pure; the room rolls the grass as always and hands the roll here,
 * so its stream stays where it was, and picks from its own stream.
 */
import { typeMultiplier } from '@ewa/core';
import type { ContentIndex, CreatureInstance, MoveDef, Rng } from '@ewa/core';
import { LAMP_GUEST_ONE_IN, QUESTS } from '@ewa/content';
import type { EncounterSlot, EncounterTable } from '@ewa/content';
import { slotEligible } from '../rooms/spawnDirector';
import type { SpawnRecord } from '../rooms/spawnDirector';
import { movesAtLevel } from './creatures';

/** Move effects that cost a beginner turns without saying why, or undo what they did. */
const STALLS: ReadonlySet<string> = new Set(['paralyze', 'burn', 'poison', 'sleep', 'freeze', 'confuse', 'flinch', 'trap', 'heal', 'drain']);

/** The ability takes nothing from hits of these types (Water Absorb against a Water lead). */
function shrugs(content: ContentIndex, ability: string, types: ReadonlySet<string>): boolean {
  return content.ability(ability).hooks.some((h) => h.kind === 'typeImmunity' && types.has(h.moveType));
}

/** Won or caught this often, an account meets the grass as it is. */
export const GENTLE_WINS = 3;

/**
 * What the grass gives an account that won or caught `wins` times: `rec` with the creature replaced by one of the table's land slots at
 * this hour that the lead has no weakness to, that takes every attack the lead knows in full, and that knows no stalling move. Until
 * the first win it stands at the lowest level of its slot, for the next two at most one over it. When nothing fits, the demands go one by
 * one (the stalling moves, the resisted attacks, the weakness); the level holds. Never an alpha. From `GENTLE_WINS` on: `rec` itself.
 */
export function gentleWild(rec: SpawnRecord, table: EncounterTable, wins: number, lead: Pick<CreatureInstance, 'speciesId' | 'moves'>, timeOfDay: number, content: ContentIndex, rng: Rng): SpawnRecord {
  if (wins >= GENTLE_WINS) return rec;
  const own = content.species(lead.speciesId).types;
  const attacks = lead.moves.map((m) => content.move(m.id)).filter((m) => m.power > 0);
  const attackTypes = new Set<string>(attacks.map((m) => m.type));
  const top = (s: EncounterSlot): number => (wins === 0 ? s.levelMin : Math.min(s.levelMin + 1, s.levelMax));
  const slots = table.slots.filter((s) => (s.medium ?? 'land') === 'land' && s.tier !== 'alpha' && slotEligible(s, timeOfDay));
  const moves = (s: EncounterSlot): MoveDef[] => movesAtLevel(content, content.species(s.species), top(s)).map((m) => content.move(m.id));
  const abilities = (s: EncounterSlot): string[] => content.species(s.species).abilities.filter((a) => !shrugs(content, a, attackTypes));
  const safe = (s: EncounterSlot): boolean => moves(s).every((m) => m.power === 0 || typeMultiplier(content.typeChart, m.type, own) <= 1);
  const open = (s: EncounterSlot): boolean =>
    attacks.every((m) => typeMultiplier(content.typeChart, m.type, content.species(s.species).types) >= 1) && abilities(s).length > 0;
  const plain = (s: EncounterSlot): boolean => moves(s).every((m) => m.effect === null || !STALLS.has(m.effect));
  const pool = [
    slots.filter((s) => safe(s) && open(s) && plain(s)),
    slots.filter((s) => safe(s) && open(s)),
    slots.filter(safe),
    slots,
  ].find((p) => p.length > 0);
  if (pool === undefined) return rec;
  let at = rng.next() * pool.reduce((n, s) => n + s.weight, 0);
  const slot = pool.find((s) => (at -= s.weight) < 0) ?? pool[pool.length - 1]!;
  const able = abilities(slot);
  const from = able.length > 0 ? able : content.species(slot.species).abilities;
  return { ...rec, speciesId: slot.species, level: slot.levelMin + rng.int(top(slot) - slot.levelMin + 1), isAlpha: false, ability: from[rng.int(from.length)]! };
}

/** Of the encounters in a place where something an open quest asks for lives, this share is that something. */
export const WANTED_CHANCE = 0.2;

const QUEST_SPECIES: ReadonlySet<string> = new Set(QUESTS.flatMap((q) => q.objectives.flatMap((o) => (o.objective.kind === 'catchSpecific' ? [o.objective.species] : []))));

/** Whether any quest asks for something out of this table: nothing is read from the save where the answer is no. */
export const hasQuestSpecies = (table: EncounterTable): boolean => table.slots.some((s) => QUEST_SPECIES.has(s.species));

/**
 * What somebody asked you to find shows itself (.design/third-hour.md). A yahit is one encounter in twenty, an acier one in thirty: a quest
 * for one was an hour of walking circles, and every quest after it stayed shut. `rec` becomes one of the `wanted` species that live in this
 * table, at this hour and on this medium, with `WANTED_CHANCE`. An alpha, a shiny or a legend passing by is never taken away.
 */
export function wantedWild(rec: SpawnRecord, table: EncounterTable, wanted: ReadonlySet<string>, timeOfDay: number, content: ContentIndex, rng: Rng, chance: number = WANTED_CHANCE): SpawnRecord {
  if (wanted.size === 0 || rec.isAlpha || rec.isShiny === true || wanted.has(rec.speciesId) || !table.slots.some((s) => s.species === rec.speciesId)) return rec;
  const slots = table.slots.filter((s) => wanted.has(s.species) && s.tier !== 'alpha' && (s.medium ?? 'land') === rec.medium && slotEligible(s, timeOfDay));
  if (slots.length === 0 || rng.next() >= chance) return rec;
  const slot = slots[rng.int(slots.length)]!;
  const abilities = content.species(slot.species).abilities;
  return { ...rec, speciesId: slot.species, level: slot.levelMin + rng.int(slot.levelMax - slot.levelMin + 1), ability: abilities[rng.int(abilities.length)]! };
}

/**
 * `wantedWild` in a place where this trainer meets somebody its table does not know (content `lampGuests`: a serpyre at Skyrend's lamps). One in
 * `LAMP_GUEST_ONE_IN` is one of them unasked; a quest that wants one meets it as often as anything else it wants. In the grass only.
 */
export function guestWild(rec: SpawnRecord, table: EncounterTable, guests: readonly EncounterSlot[], wanted: ReadonlySet<string>, timeOfDay: number, content: ContentIndex, rng: Rng): SpawnRecord {
  if (guests.length === 0) return wantedWild(rec, table, wanted, timeOfDay, content, rng);
  const more = { ...table, slots: [...table.slots, ...guests] };
  const asked = wantedWild(rec, more, wanted, timeOfDay, content, rng);
  return asked === rec && rng.int(LAMP_GUEST_ONE_IN) === 0 ? wantedWild(rec, more, new Set(guests.map((g) => g.species)), timeOfDay, content, rng, 1) : asked;
}
