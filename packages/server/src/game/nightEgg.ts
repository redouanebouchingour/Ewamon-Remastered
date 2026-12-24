/**
 * The egg by the fire on the server (the rules are content nightEgg.ts): finding one, and hatching it once it has rested.
 */
import { EGG_MAX, EGG_SHINY_ODDS, NIGHT_EGG, ZONE_ORDER, challengeActive, encounterTableFor, evolutionRoot, isNightEgg, nightEggFlag, nightEggLevel, oldNightEggFlags, visitedFlag } from '@ewa/content';
import type { ZoneId } from '@ewa/content';
import { createRng } from '@ewa/core';
import type { ContentIndex, CreatureInstance, Rng } from '@ewa/core';
import type { Egg, Repos, Tx } from '@ewa/persist';
import { dayKey } from '../liveops/schedule';
import { toInstance } from '../rooms/battleSession';
import { newCreature } from './creatures';

export const readyAt = (e: Pick<Egg, 'laidAt'>): number => e.laidAt.getTime() + NIGHT_EGG.restMs;

/** What an egg may hold: the first stages of what lives where the trainer has been, and in the first zone they have not reached. */
export function eggPool(content: ContentIndex, flags: ReadonlySet<string>): string[] {
  const out = new Set<string>();
  let further = false;
  for (const id of ZONE_ORDER) {
    const table = encounterTableFor(id as ZoneId);
    if (table === null) continue;
    if (!flags.has(visitedFlag(id as ZoneId))) {
      if (further) continue;
      further = true;
    }
    for (const s of table.slots) {
      const root = evolutionRoot(s.species);
      if (!content.species(root).legendary) out.add(root);
    }
  }
  return [...out].sort();
}

export function pickEgg(pool: readonly string[], caught: ReadonlySet<string>, rng: Rng): string | null {
  const weight = (s: string): number => (caught.has(s) ? 1 : NIGHT_EGG.missing);
  let roll = rng.next() * pool.reduce((n, s) => n + weight(s), 0);
  return pool.find((s) => (roll -= weight(s)) < 0) ?? pool[pool.length - 1] ?? null;
}

/** A trainer won a fight: the day's egg, when there is one to find. Null most of the time. */
export async function findNightEgg(tx: Tx, repos: Repos, content: ContentIndex, playerId: string, zoneId: string, worldSeed: string, nowMs: number): Promise<{ readonly egg: Egg; readonly flag: string } | null> {
  await repos.players.lock(tx, playerId);
  const flags = await repos.progress.flags(tx, playerId);
  const flag = nightEggFlag(dayKey(nowMs));
  if (flags.includes(flag) || challengeActive(flags) !== null) return null;
  const eggs = await repos.breeding.eggs(tx, playerId);
  if (eggs.some(isNightEgg) || eggs.length >= EGG_MAX) return null;
  const rng = createRng(`${worldSeed}:nightegg:${playerId}:${nowMs}`);
  const species = pickEgg(eggPool(content, new Set(flags)), new Set((await repos.progress.dex(tx, playerId)).caught), rng);
  if (species === null) return null;
  const abilities = content.species(species).abilities;
  const now = new Date(nowMs);
  const egg = await repos.breeding.insertEgg(
    tx,
    { ownerId: playerId, place: 'box', speciesId: species, stepsTotal: 1, honor: 0, ability: abilities[rng.int(abilities.length)]!, moves: [], isShiny: rng.int(EGG_SHINY_ODDS) === 0, bandborn: false, parents: [], zoneId },
    now,
  );
  await repos.progress.clearFlags(tx, playerId, oldNightEggFlags(dayKey(nowMs), flags));
  await repos.progress.setFlags(tx, playerId, [flag], now);
  return { egg, flag };
}

export type HatchRefusal = 'notFound' | 'resting' | 'challenge';

/** The rested egg hatches: into the party while it has room, else the box. */
export async function hatchNightEgg(tx: Tx, repos: Repos, content: ContentIndex, playerId: string, eggId: string, nowMs: number): Promise<HatchRefusal | { readonly creature: CreatureInstance; readonly placement: 'party' | 'box'; readonly zoneId: string }> {
  const owner = await repos.players.lock(tx, playerId);
  if (challengeActive(await repos.progress.flags(tx, playerId)) !== null) return 'challenge';
  const egg = (await repos.breeding.eggs(tx, playerId)).find((e) => e.id === eggId && isNightEgg(e));
  if (egg === undefined) return 'notFound';
  if (readyAt(egg) > nowMs) return 'resting';
  await repos.breeding.removeEgg(tx, playerId, eggId);
  const mine = (await repos.creatures.byOwner(tx, playerId)).filter((c) => c.slotKind === 'party');
  const used = new Set(mine.map((c) => c.slotIndex));
  let free = -1;
  for (let i = 0; i < 6 && free === -1; i++) if (!used.has(i)) free = i;
  const now = new Date(nowMs);
  const born = await repos.creatures.insert(
    tx,
    { ...newCreature(content, egg.speciesId, nightEggLevel(Math.max(1, ...mine.map((c) => c.level))), { ownerId: playerId, ability: egg.ability, ...(egg.isShiny ? { isShiny: true } : {}) }), caughtAt: { zoneId: egg.zoneId as ZoneId, at: nowMs } },
    free === -1 ? { kind: 'box', index: 'nextBox' } : { kind: 'party', index: free },
    { kind: 'hatched', speciesId: egg.speciesId, zoneId: egg.zoneId, parents: [NIGHT_EGG.parent, NIGHT_EGG.parent], trainer: owner.username },
  );
  await repos.progress.markCaught(tx, playerId, born.speciesId, born.isAlpha, now, born.isShiny === true);
  return { creature: toInstance(born), placement: free === -1 ? 'box' : 'party', zoneId: egg.zoneId };
}
