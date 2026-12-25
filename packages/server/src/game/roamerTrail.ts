/** A trainer's own trail of the season's roamer (content roamerTrail.ts, SPEC §3.32): what the save holds of it, and what a fight does to it. */
import { ROAMER_LEVEL, ROAMER_TRAIL, roamerOf, roamerTrail, seasonAt, trailMends, trailZone } from '@ewa/content';
import type { RoamerTrailPlan, ZoneId } from '@ewa/content';
import type { BattleOutcome, ContentIndex } from '@ewa/core';
import type { Repos, RoamerTrail, Tx } from '@ewa/persist';
import type { ServerMessage } from '@ewa/protocol';
import type { SpawnRecord } from '../rooms/spawnDirector';

export interface Trail extends RoamerTrail {
  readonly season: number;
  readonly species: string;
  /** null once it is caught */
  readonly zoneId: ZoneId | null;
}

/** Null before a season, or with too few badges: nobody tells them of it yet. */
export async function readTrail(tx: Tx, repos: Pick<Repos, 'champion'>, playerId: string, badges: readonly string[], now: number): Promise<Trail | null> {
  const season = seasonAt(now).number;
  if (season < 1 || badges.length < ROAMER_TRAIL.badges) return null;
  const t = await repos.champion.trail(tx, playerId, season);
  return { ...t, season, species: roamerOf(season), zoneId: t.caughtAt === null ? trailZone(playerId, season, t.leg, badges) : null };
}

export const trailMsg = (t: Trail): ServerMessage => ({ type: 'roamerTrail', season: t.season, species: t.species, leg: t.leg, found: t.found, hpPct: t.hpPct, caught: t.caughtAt !== null, zoneId: t.zoneId });

/** The next thing on this trail in the zone they stand in: a track (its number), or the place where it waits. */
export function trailTarget(t: Trail, playerId: string, zoneId: ZoneId, id: string): { readonly track: number | null; readonly at: RoamerTrailPlan['lair'] } | null {
  if (t.zoneId !== zoneId) return null;
  const plan = roamerTrail(playerId, t.season, t.leg, zoneId);
  if (id === 'lair') return t.found >= ROAMER_TRAIL.tracks ? { track: null, at: plan.lair } : null;
  const i = plan.tracks.findIndex((_s, k) => id === `track:${k}`);
  // in order: whoever stumbles over the third one first has not read the first two
  return i !== -1 && i === t.found ? { track: i, at: plan.tracks[i]! } : null;
}

/** The roamer itself, as it stands at the end of the trail: what it lost in earlier fights it still misses. */
export function roamerSpawn(t: Trail, zoneId: ZoneId, at: { readonly x: number; readonly z: number }, content: ContentIndex, now: number): SpawnRecord {
  return {
    id: `${zoneId}:roamer:${t.season}:${t.leg}`,
    speciesId: t.species,
    level: ROAMER_LEVEL,
    isAlpha: false,
    ability: content.species(t.species).abilities[0]!,
    medium: 'land',
    x: at.x,
    z: at.z,
    bornAt: now,
    engagedBy: null,
    engagedAt: null,
    despawnAt: now + 60_000,
    ...(t.hpPct < 100 ? { hpFrac: t.hpPct / 100 } : {}),
  };
}

/** After the fight: caught, or away to another route with what is left of it (`leftFrac`, 0 when it was beaten down). */
export async function endTrailFight(tx: Tx, repos: Pick<Repos, 'champion'>, playerId: string, outcome: BattleOutcome, leftFrac: number, now: Date): Promise<void> {
  const season = seasonAt(now.getTime()).number;
  const t = await repos.champion.trail(tx, playerId, season);
  if (t.caughtAt !== null) return;
  const next: RoamerTrail = outcome.winner === 'caught' ? { ...t, caughtAt: now } : { leg: t.leg + 1, found: 0, hpPct: trailMends(leftFrac * 100), caughtAt: null };
  await repos.champion.setTrail(tx, playerId, season, next, now);
}
