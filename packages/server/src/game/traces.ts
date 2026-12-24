/**
 * Traces of other trainers (content traces.ts, SPEC §3.24): which fires and flowers a zone shows, a flower planted where a challenge run lost a
 * creature, and a team that rests at a fire. The room reads them once a minute with its ghosts and sends each player what they may see.
 */
import { HELP_GIFT, TRACE, inEllipse, interiorAt, isFallen, isWalkable, isWater, roadDistance, sampleHeight, traceNews, zone as zoneById, zonePlan } from '@ewa/content';
import type { Heightfield, ZoneId } from '@ewa/content';
import type { ContentIndex, CreatureInstance } from '@ewa/core';
import type { Flower, Ghost, Repos, Tx } from '@ewa/persist';
import type { TraceFire, TraceFlower } from '@ewa/protocol';
import { toInstance } from '../rooms/battleSession';
import { worn } from './companions';
import { healed } from './creatures';


/** Only out on the road: a town's square would drown in fires. */
export function tracesHere(zoneId: ZoneId): boolean {
  return zoneById(zoneId).encounterTable !== null;
}

/** Where a camp or a flower stands for somebody who stopped at a point: the nearest open, level, dry ground beside the road. */
export interface Spot { readonly x: number; readonly z: number }

const spots = new Map<string, Spot | null>();
/** The search: this far (m), in rings of this many points. */
const REACH_M = 18;
const ROUND = 12;

/** Beside the road, never on it: people stop on bridges, in doorways and in the tall grass, and nobody builds a fire there. Null: nowhere near. */
export function campSpot(zoneId: ZoneId, h: Heightfield, x: number, z: number): Spot | null {
  const key = `${zoneId}:${round(x)}:${round(z)}`;
  const known = spots.get(key);
  if (known !== undefined) return known;
  const plan = zonePlan(zoneId);
  const sp = plan.setPiece;
  const [c, s] = [Math.cos(sp.yaw), Math.sin(sp.yaw)];
  const open = (px: number, pz: number): boolean => {
    const y = sampleHeight(h, px, pz);
    for (const [dx, dz] of [[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]] as const) {
      if (!isWalkable(h, px + dx, pz + dz) || isWater(h, px + dx, pz + dz) || Math.abs(sampleHeight(h, px + dx, pz + dz) - y) > 0.4) return false;
    }
    const [ox, oz] = [px - sp.x, pz - sp.z];
    if (Math.abs(ox * c - oz * s) < sp.hw + 1 && Math.abs(ox * s + oz * c) < sp.hd + 1) return false;
    if (plan.grassPatches.some((g) => inEllipse(g, px, pz, 0.5))) return false;
    return interiorAt(zoneId, px, pz) === null && roadDistance(plan.roads, px, pz) > 0.8;
  };
  let out: Spot | null = null;
  for (let r = 0; r <= REACH_M && out === null; r += 1.5) {
    for (let k = 0; k < (r === 0 ? 1 : ROUND) && out === null; k++) {
      const a = (k / ROUND) * Math.PI * 2 + r;
      const [px, pz] = [x + Math.cos(a) * r, z + Math.sin(a) * r];
      if (open(px, pz)) out = { x: round(px), z: round(pz) };
    }
  }
  if (spots.size > 500) spots.clear();
  spots.set(key, out);
  return out;
}

export type Placed<T> = Spot & { readonly of: T };

/** Each at its spot, in the order given; what stopped nowhere near open ground is left out. */
export function placed<T>(all: readonly T[], at: (t: T) => Spot | null, zoneId: ZoneId, h: Heightfield): Placed<T>[] {
  return all.flatMap((of) => {
    const p = at(of);
    const spot = p === null ? null : campSpot(zoneId, h, p.x, p.z);
    return spot === null ? [] : [{ ...spot, of }];
  });
}

/** The first `max` of them, none within `TRACE.apartM` of one before it: thinned for each viewer, so nobody's own fire hides another's. */
export function thinned<T extends Spot>(all: readonly T[], max: number): T[] {
  const out: T[] = [];
  for (const t of all) if (out.length < max && !out.some((o) => Math.hypot(o.x - t.x, o.z - t.z) < TRACE.apartM)) out.push(t);
  return out;
}

const round = (n: number): number => Math.round(n * 10) / 10;

/** A ghost's fire as another trainer sees it: its three strongest lie by it. */
export function fireView({ of: g, x, z }: Placed<Ghost>, rested: boolean): TraceFire {
  const team = [...g.party].filter((c) => !isFallen(c)).sort((a, b) => b.level - a.level).slice(0, 3);
  return { name: g.name, x, z, at: g.leftAt.getTime(), team: team.map((c) => c.speciesId), rested };
}

export function flowerView({ of: f, x, z }: Placed<Flower>): TraceFlower {
  return { id: f.id, name: f.name, x, z, at: f.at.getTime(), speciesId: f.speciesId, level: f.level };
}

/** A creature fell for good in a challenge run (inside the battle's or the raid round's transaction). */
export async function plantFlower(tx: Tx, repos: Repos, ownerId: string, at: { readonly zoneId: string; readonly x: number; readonly z: number }, c: Pick<CreatureInstance, 'speciesId' | 'level'>, now: Date): Promise<void> {
  const owner = await repos.players.byId(tx, ownerId);
  if (owner === null) return;
  await repos.traces.plant(tx, { ownerId, name: owner.username, zoneId: at.zoneId, x: at.x, z: at.z, speciesId: c.speciesId, level: c.level }, now);
}

/** The visitor's team rests at the owner's fire: healed (never the fallen), once per fire. Null when they already had. */
export async function restAtFire(tx: Tx, repos: Repos, content: ContentIndex, ownerId: string, visitor: { readonly id: string; readonly name: string }, now: Date): Promise<CreatureInstance[] | null> {
  await repos.players.lock(tx, visitor.id);
  if (!(await repos.traces.rest(tx, ownerId, visitor.id, visitor.name, now))) return null;
  const out: CreatureInstance[] = [];
  const party = await repos.creatures.party(tx, visitor.id);
  await repos.companions.add(tx, visitor.id, worn(content, party.map(toInstance)), { mends: 1 }, now);
  for (const c of party) {
    if (isFallen(c)) continue;
    const h = healed(content, toInstance(c));
    await repos.creatures.update(tx, h);
    out.push(h);
  }
  return out;
}

/** What the player's ghost and fire did while they were away, told once; the raids it helped to win leave something. */
export async function traceReport(tx: Tx, repos: Repos, playerId: string): Promise<{ readonly fights: { readonly won: number; readonly lost: number }; readonly lines: readonly string[]; readonly money: number | null }> {
  const deeds = await repos.ghosts.report(tx, playerId);
  const guests = await repos.traces.guests(tx, playerId);
  const fights = deeds.filter((d) => d.kind === 'fight');
  const beside = deeds.filter((d) => d.kind === 'raid').reverse().map((d) => d.challenger);
  const won = fights.filter((f) => f.won).length;
  const money = beside.length > 0 ? await repos.players.addMoney(tx, playerId, HELP_GIFT.money * Math.min(HELP_GIFT.max, beside.length)) : null;
  return { fights: { won, lost: fights.length - won }, lines: traceNews({ beside, guests }), money };
}
