/**
 * Who steps up beside the trainers in a raid's lobby (content raidCompanions.ts, SPEC §30.4.7): at most two ghosts, the teams of real trainers
 * who are away and strong enough for this boss, and the people who live here for the rest. A ghost never stands beside its owner, anybody who
 * blocked them or was blocked by them, or while its owner is in the world. Healed copies: nothing of the owner's creatures is touched.
 */
import { ALL_RAID_DENS, COMPANION_GHOST_SPAN, COMPANION_TEAM, GHOST_DAYS, companionLevel, ghostTrainerId, raidCompanionId, raidPeople } from '@ewa/content';
import type { RaidHotspot, ZoneDef } from '@ewa/content';
import { atLevel, createRng } from '@ewa/core';
import type { ContentIndex, CreatureInstance, Rng } from '@ewa/core';
import type { Db, Ghost, Repos } from '@ewa/persist';
import type { RaidCompanion } from '../rooms/raidSession';
import { arenaCopies } from '../rooms/battleSession';
import { newCreature, withSyntheticId } from './creatures';
import { pickSlot, zoneSlots } from './villagers';

const GHOSTS_MAX = 2;
const SEATS = 3;

/** The species as it stands at `level`: grown by the evolutions that a level alone brings. */
export function grownAt(content: ContentIndex, speciesId: string, level: number): string {
  let sp = content.species(speciesId);
  for (let i = 0; i < 3; i++) {
    const e = sp.evolution;
    if (e?.kind !== 'level' || e.atLevel === undefined || e.atLevel > level) break;
    sp = content.species(e.into);
  }
  return sp.id;
}

/** A person of the world at this raid: their own creatures grown to the occasion, the zone's own for what they lack. */
export function personTeam(content: ContentIndex, team: readonly string[], h: RaidHotspot, rng: Rng): CreatureInstance[] {
  const level = companionLevel(h.boss.level);
  const species = [...new Set(team.map((s) => grownAt(content, s, level)))].slice(0, COMPANION_TEAM);
  const slots = zoneSlots(h.zoneId);
  for (let i = 0; i < 12 && species.length < COMPANION_TEAM; i++) {
    const s = grownAt(content, pickSlot(slots, rng).species, level);
    if (!species.includes(s)) species.push(s);
  }
  return species.map((s, i) => withSyntheticId(newCreature(content, s, level), `companion:${i}`));
}

/** A ghost at this raid: its strongest, healed, none above the boss and none below the people who would stand there instead of it. */
export function ghostTeam(content: ContentIndex, party: readonly CreatureInstance[], h: RaidHotspot): CreatureInstance[] {
  const low = companionLevel(h.boss.level);
  const best = [...party].sort((a, b) => b.level - a.level).map((c) => atLevel(c, Math.min(h.boss.level, Math.max(low, c.level)), content));
  return arenaCopies(best, null, content).slice(0, COMPANION_TEAM);
}

export interface CompanionWorld {
  readonly repos: Repos & { readonly db: Db };
  readonly content: ContentIndex;
  readonly zone: ZoneDef;
  readonly now: number;
  readonly seed: string;
  online(playerId: string): Promise<boolean>;
}

export async function raidCompanionsFor(w: CompanionWorld, h: RaidHotspot, trainers: readonly string[]): Promise<RaidCompanion[]> {
  const { repos, content } = w;
  const rng = createRng(`${w.seed}:companions:${h.id}:${w.now}`);
  const { ghosts, never } = await repos.db.transaction(async (tx) => {
    const peers = await Promise.all(trainers.map((id) => repos.social.blockPeers(tx, id)));
    return { ghosts: await repos.ghosts.strong(tx, h.boss.level - COMPANION_GHOST_SPAN, new Date(w.now - GHOST_DAYS * 86_400_000), 24), never: new Set([...trainers, ...peers.flat()]) };
  });
  const out: RaidCompanion[] = [];
  // whoever left from this very zone comes first
  const near = (g: Ghost): number => (g.zoneId === h.zoneId ? 0 : 1);
  for (const g of [...ghosts].sort((a, b) => near(a) - near(b))) {
    if (out.length >= GHOSTS_MAX) break;
    if (never.has(g.playerId) || (await w.online(g.playerId))) continue;
    const party = ghostTeam(content, g.party, h);
    if (party.length > 0) out.push({ id: ghostTrainerId(g.name), name: `${g.name}'s ghost`, ownerId: g.playerId, party });
  }
  for (const p of raidPeople(h, w.zone, ALL_RAID_DENS)) {
    if (out.length >= SEATS) break;
    out.push({ id: raidCompanionId(p.id), name: p.name, ownerId: null, party: personTeam(content, p.team, h, rng) });
  }
  return out;
}
