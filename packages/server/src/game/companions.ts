/**
 * The player's own Ewamon as companions on the server (content companions.ts, `.design/companions.md`, SPEC §3.27): what counts, written when it
 * happens and in the transaction it happens in, and the book read back. Nothing here changes a creature or a battle.
 */
import { COMPANION, companionPoints, companionStage, isFallen } from '@ewa/content';
import type { CompanionPicture, CompanionStage } from '@ewa/content';
import { calcMaxHp } from '@ewa/core';
import type { BattleEvent, BattleState, ContentIndex, CreatureInstance } from '@ewa/core';
import type { CompanionFoe, CompanionMemory, CreatureEvent, Db, Repos, Tx } from '@ewa/persist';

/** A history event that is a page of the book too, and counts as one. */
const PAGES: ReadonlySet<string> = new Set(['evolved', 'badge', 'champion', 'legendary', 'nemesis', 'bounty']);

/**
 * The part of a creature's history (oldest first) it lived with the trainer it belongs to now: from the last change of hands on. Whose hands the
 * earlier ones were is not asked: a name can change, and a page that is not certain is left out.
 */
export function sinceMine(events: readonly CreatureEvent[]): readonly CreatureEvent[] {
  for (let i = events.length - 1; i >= 0; i--) {
    const k = events[i]!.detail.kind;
    if (k === 'traded' || k === 'sold' || k === 'gift') return events.slice(i);
  }
  return events;
}

export interface Companion {
  readonly creatureId: string;
  readonly stage: CompanionStage;
  readonly walkedM: number;
  readonly wins: number;
  readonly camps: number;
  readonly mends: number;
  /** kept from its first day with this trainer */
  readonly whole: boolean;
  readonly events: readonly CreatureEvent[];
  readonly memories: readonly CompanionMemory[];
}

/** What the server knows of the trainer's own `ids`; an id that is not theirs is passed over by the caller. */
export async function companionsOf(tx: Tx, repos: Repos, ownerId: string, ids: readonly string[]): Promise<Companion[]> {
  const rows = new Map((await repos.companions.of(tx, ownerId, ids)).map((r) => [r.creatureId, r]));
  const memories = await repos.companions.memories(tx, ownerId, ids);
  const out: Companion[] = [];
  for (const id of ids) {
    const r = rows.get(id);
    const events = sinceMine((await repos.creatures.history(tx, id))?.events ?? []);
    const mine = memories.filter((m) => m.creatureId === id);
    const counts = { walkedM: r?.walkedM ?? 0, wins: r?.wins ?? 0, camps: r?.camps ?? 0, mends: r?.mends ?? 0 };
    // a picture is a page to read, not one that counts
    const pages = events.filter((e) => PAGES.has(e.detail.kind)).length + mine.filter((m) => m.detail.kind !== 'picture').length;
    out.push({ creatureId: id, stage: companionStage(companionPoints(counts, pages)), ...counts, whole: r?.whole ?? false, events, memories: mine });
  }
  return out;
}

export interface CompanionFight {
  readonly ownerId: string;
  readonly side: 0 | 1;
  readonly before: BattleState;
  readonly next: BattleState;
  readonly events: readonly BattleEvent[];
  readonly zoneId: string;
  readonly foe: { readonly kind: CompanionFoe; readonly id: string };
  /** the league trainer this was, null when it was none */
  readonly leagueId: string | null;
  /** creatures of the party that are rows of this trainer */
  readonly persisted: (id: string) => boolean;
}

/** The creature of `side` that landed the last blow on the last of the other side, by slot; null when nobody did (poison, a forfeit). */
export function lastBlow(side: 0 | 1, events: readonly BattleEvent[]): { readonly slot: number; readonly down: number } | null {
  let hit: { slot: number; down: number } | null = null;
  let out: { slot: number; down: number } | null = null;
  for (const e of events) {
    if (e.t === 'damage' && e.target.side !== side) hit = e.source !== null && e.source.side === side ? { slot: e.source.slot, down: e.target.slot } : null;
    if (e.t === 'faint' && e.who.side !== side) out = hit !== null && hit.down === e.who.slot ? hit : null;
  }
  return out;
}

/** A won fight: a win for everyone who was in it, and what is worth a page. Inside the battle's own transaction. */
export async function wonTogether(tx: Tx, repos: Repos, f: CompanionFight, now: Date): Promise<void> {
  const mine = f.next.sides[f.side];
  const fought = mine.party.filter((b) => b.participated && f.persisted(b.creature.id));
  if (fought.length === 0) return;
  const rows = await repos.companions.add(tx, f.ownerId, fought.map((b) => b.creature.id), { wins: 1 }, now);
  const foe = { foeKind: f.foe.kind, foe: f.foe.id.slice(0, 64), zoneId: f.zoneId };
  for (const r of rows) if (r.whole && r.wins === 1) await repos.companions.remember(tx, f.ownerId, r.creatureId, { kind: 'firstWin', ...foe }, '', now);

  if (f.leagueId !== null) {
    const blow = lastBlow(f.side, f.events);
    const who = blow === null ? undefined : mine.party[blow.slot]?.creature.id;
    const down = blow === null ? undefined : f.next.sides[f.side === 0 ? 1 : 0].party[blow.down]?.creature.speciesId;
    if (who !== undefined && down !== undefined && f.persisted(who)) await repos.companions.remember(tx, f.ownerId, who, { kind: 'leader', leagueId: f.leagueId, species: down, zoneId: f.zoneId }, f.leagueId, now);
  }

  // who stood there at the end with next to nothing left
  const rival = Math.max(...f.next.sides[f.side === 0 ? 1 : 0].party.map((b) => b.creature.level));
  for (const slot of mine.actives ?? [mine.active]) {
    const b = mine.party[slot];
    if (b === undefined || !f.persisted(b.creature.id) || b.creature.hp <= 0 || b.creature.hp > b.maxHp * COMPANION.closeCallAt) continue;
    if (f.foe.kind === 'wild' && rival < b.creature.level - COMPANION.closeCallLevels) continue;
    const n = (await repos.companions.memories(tx, f.ownerId, [b.creature.id])).filter((m) => m.detail.kind === 'closeCall').length;
    if (n < COMPANION.closeCalls) await repos.companions.remember(tx, f.ownerId, b.creature.id, { kind: 'closeCall', hp: b.creature.hp, maxHp: b.maxHp, ...foe }, String(n + 1), now);
  }
}

/** Those of a party about to be healed that come out of a hard fight. */
export function worn(content: ContentIndex, party: readonly CreatureInstance[]): string[] {
  return party.filter((c) => !isFallen(c) && c.hp <= calcMaxHp(content.species(c.speciesId).baseHp, c.level) * COMPANION.mendAt).map((c) => c.id);
}

/** An evening at a fire with the whole party (never the fallen). Returns how many it counted for. */
export async function campedTogether(tx: Tx, repos: Repos, ownerId: string, zoneId: string, host: string | null, now: Date): Promise<number> {
  await repos.players.lock(tx, ownerId);
  const party = (await repos.creatures.party(tx, ownerId)).filter((c) => !isFallen(c));
  const rows = await repos.companions.camp(tx, ownerId, party.map((c) => c.id), COMPANION.campGapMs, now);
  for (const r of rows) if (r.camps === 1) await repos.companions.remember(tx, ownerId, r.creatureId, { kind: 'firstCamp', host, zoneId }, '', now);
  return rows.length;
}

/** Two trainers sat at one fire: a page for everybody who was out, on both sides (each other trainer once, a few in all). */
export async function satTogether(tx: Tx, repos: Repos, a: { readonly id: string; readonly name: string; readonly team: readonly string[] }, b: { readonly id: string; readonly name: string; readonly team: readonly string[] }, zoneId: string, now: Date): Promise<void> {
  await repos.players.lockMany(tx, [a.id, b.id].sort());
  for (const [me, other] of [[a, b], [b, a]] as const) {
    const mine = new Set((await repos.creatures.party(tx, me.id)).map((c) => c.id));
    for (const id of me.team) if (mine.has(id)) await repos.companions.rememberFew(tx, me.id, id, { kind: 'shared', with: other.name.slice(0, 20), zoneId }, other.id, COMPANION.shared, now);
  }
}

/** A giant brought down: a win for those of this trainer who fought it, and a page (each kind of giant once, a few in all). Inside the round's transaction. */
export async function raidedTogether(tx: Tx, repos: Repos, ownerId: string, ids: readonly string[], species: string, zoneId: string, now: Date): Promise<void> {
  // whoever was let go or changed hands since the lobby has no page here, and must not cost the others the round
  const mine: string[] = [];
  for (const id of ids) if ((await repos.creatures.byId(tx, id))?.ownerId === ownerId) mine.push(id);
  const rows = await repos.companions.add(tx, ownerId, mine, { wins: 1 }, now);
  for (const r of rows) {
    if (r.whole && r.wins === 1) await repos.companions.remember(tx, ownerId, r.creatureId, { kind: 'firstWin', foeKind: 'wild', foe: species, zoneId }, '', now);
    await repos.companions.rememberFew(tx, ownerId, r.creatureId, { kind: 'raid', species, zoneId }, species, COMPANION.raids, now);
  }
}

/** How long after the day a picture of the change is still one of that day (ms). */
export const EVOLVED_PICTURE_MS = 86_400_000;

/**
 * The player kept a picture: a page for the creature (for `team`, for everybody at the fire), where the occasion is a fact the server knows too.
 * Whatever else it was, it may be the first one kept. False when it was nothing new.
 */
export async function pictured(tx: Tx, repos: Repos, ownerId: string, of: CompanionPicture, creatureId: string, fireside: readonly string[], zoneId: string, now: Date): Promise<boolean> {
  const party = await repos.creatures.party(tx, ownerId);
  const who = of === 'team' ? party.filter((c) => fireside.includes(c.id)) : party.filter((c) => c.id === creatureId);
  let any = false;
  for (const c of who) {
    let is: CompanionPicture = of;
    if (of === 'shiny' && c.isShiny !== true) is = 'first';
    if (of === 'evolved') {
      const last = (await repos.creatures.history(tx, c.id))?.events.filter((e) => e.detail.kind === 'evolved').at(-1);
      if (last === undefined || now.getTime() - last.at.getTime() > EVOLVED_PICTURE_MS) is = 'first';
    }
    any = (await repos.companions.remember(tx, ownerId, c.id, { kind: 'picture', of: is, species: c.speciesId, zoneId }, is, now)) || any;
  }
  return any;
}

/** Metres walked are written this often (and on leaving the room, and when another creature takes the lead). */
export const ROAD_FLUSH_M = 100;

interface Road { creatureId: string; pending: number; busy: boolean }

export interface RoadDeps {
  readonly repos: Repos & { readonly db: Db };
  readonly clock: () => number;
  readonly log: { warn(o: object, m: string): void };
  readonly zoneId: string;
}

/** The road the lead walks with its trainer, fed by the zone room with every accepted move outdoors. */
export class CompanionRoad {
  private readonly by = new Map<string, Road>();
  constructor(private readonly d: RoadDeps) {}

  step(playerId: string, creatureId: string | null, dist: number): void {
    if (creatureId === null || !(dist > 0)) return;
    let r = this.by.get(playerId);
    if (r === undefined) this.by.set(playerId, (r = { creatureId, pending: 0, busy: false }));
    if (r.creatureId !== creatureId) {
      const old = r;
      this.by.set(playerId, (r = { creatureId, pending: 0, busy: false }));
      void this.write(playerId, old);
    }
    r.pending += dist;
    if (!r.busy && r.pending >= ROAD_FLUSH_M) void this.write(playerId, r);
  }

  /** They left the room. */
  async drop(playerId: string): Promise<void> {
    const r = this.by.get(playerId);
    this.by.delete(playerId);
    if (r !== undefined) await this.write(playerId, r);
  }

  private async write(playerId: string, r: Road): Promise<void> {
    const whole = Math.floor(r.pending);
    if (whole < 1) return;
    r.pending -= whole; r.busy = true;
    try {
      await this.d.repos.db.transaction((tx) => walkedTogether(tx, this.d.repos, playerId, r.creatureId, whole, this.d.zoneId, new Date(this.d.clock())));
    } catch (e) {
      this.d.log.warn({ err: e, playerId }, 'companion road write failed');
    } finally {
      r.busy = false;
    }
  }
}

/** `metres` more on the road with its trainer. A creature that was traded away meanwhile walks for nobody. */
export async function walkedTogether(tx: Tx, repos: Repos, ownerId: string, creatureId: string, metres: number, zoneId: string, now: Date): Promise<void> {
  if ((await repos.creatures.recordById(tx, creatureId))?.ownerId !== ownerId) return;
  const [row] = await repos.companions.add(tx, ownerId, [creatureId], { walkedM: metres }, now);
  if (row === undefined) return;
  for (const km of COMPANION.roadKm) {
    if (row.walkedM >= km * 1000 && row.walkedM - metres < km * 1000) await repos.companions.remember(tx, ownerId, creatureId, { kind: 'road', km, zoneId }, String(km), now);
  }
  if (zoneId === COMPANION.summitZone && metres >= COMPANION.summitM) await repos.companions.remember(tx, ownerId, creatureId, { kind: 'summit', zoneId }, '', now);
}
