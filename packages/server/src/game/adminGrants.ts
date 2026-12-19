/**
 * Admin grants: give a player a creature or items directly in the database. The admin page's
 * `POST /admin/grant/creature` and `/admin/grant/item` and the `grant:creature` / `grant:item` dev scripts all write
 * through here, so the rules (party slot, dex mark, the 999 bag cap) are the same everywhere.
 */
import type { ContentIndex } from '@ewa/core';
import { INVENTORY_MAX_QTY, PARTY_MAX } from '@ewa/persist';
import type { CreatureInstance, Repos, Tx } from '@ewa/persist';
import { newCreature } from './creatures';

export interface GrantCreatureOpts {
  readonly speciesId: string;
  readonly level: number;
  readonly shiny?: boolean;
  /** straight to the box, even with room in the party */
  readonly toBox?: boolean;
  /** 1..4 move ids; absent = the moves the species knows at that level (`movesAtLevel`) */
  readonly moves?: readonly string[];
}

export interface GrantedCreature {
  readonly creature: CreatureInstance;
  readonly placement: 'party' | 'box';
}

/** Why a grant was refused before touching the database (the route answers 400 with this code). */
export class GrantRefusal extends Error {
  constructor(readonly code: 'unknownSpecies' | 'unknownMove' | 'unknownItem' | 'badQty') {
    super(code);
    this.name = 'GrantRefusal';
  }
}

function exists(get: () => unknown): boolean {
  try {
    get();
    return true;
  } catch {
    return false;
  }
}

/** Throws a GrantRefusal for an unknown species or move. */
export function checkCreatureGrant(content: ContentIndex, o: GrantCreatureOpts): void {
  if (!exists(() => content.species(o.speciesId))) throw new GrantRefusal('unknownSpecies');
  for (const m of o.moves ?? []) if (!exists(() => content.move(m))) throw new GrantRefusal('unknownMove');
}

/** An item id the bag can hold: a held item, consumable, key item, stone or relic (`content.item`) or an orb. */
export function itemName(content: ContentIndex, id: string): string | null {
  for (const get of [(x: string) => content.item(x).name, (x: string) => content.orb(x).name]) {
    try {
      return get(id);
    } catch {
      // not this kind
    }
  }
  return null;
}

/**
 * Inserts the creature into the first free party slot (the box when the party is full or `toBox`), with the moves it
 * knows at that level unless `moves` names them, and marks the species caught in the dex.
 */
export async function grantCreature(tx: Tx, repos: Repos, content: ContentIndex, playerId: string, o: GrantCreatureOpts, now: Date): Promise<GrantedCreature> {
  const base = newCreature(content, o.speciesId, o.level, { ownerId: playerId, moves: 'level' });
  const c = {
    ...base,
    ...(o.moves !== undefined ? { moves: o.moves.map((m) => ({ id: m, pp: content.move(m).pp, ppMax: content.move(m).pp })) } : {}),
    ...(o.shiny === true ? { isShiny: true } : {}),
  };
  const used = new Set((await repos.creatures.byOwner(tx, playerId)).filter((r) => r.slotKind === 'party').map((r) => r.slotIndex));
  let idx = 0;
  while (used.has(idx)) idx++;
  const toParty = o.toBox !== true && idx < PARTY_MAX;
  const creature = await repos.creatures.insert(tx, c, toParty ? { kind: 'party', index: idx } : { kind: 'box', index: 'nextBox' });
  await repos.progress.markCaught(tx, playerId, o.speciesId, false, now, o.shiny === true);
  return { creature, placement: toParty ? 'party' : 'box' };
}

/**
 * Adds `qty` of `itemId` (capped so the bag holds at most 999), or with `set` makes the bag hold exactly `qty`.
 * Returns the count before and after.
 */
export async function grantItem(tx: Tx, repos: Repos, playerId: string, itemId: string, qty: number, set: boolean): Promise<{ readonly before: number; readonly after: number }> {
  if (!Number.isInteger(qty) || qty < (set ? 0 : 1) || qty > INVENTORY_MAX_QTY) throw new GrantRefusal('badQty');
  const before = await repos.inventory.qty(tx, playerId, itemId);
  const delta = set ? qty - before : Math.min(qty, INVENTORY_MAX_QTY - before);
  const after = delta === 0 ? before : await repos.inventory.add(tx, playerId, itemId, delta);
  return { before, after };
}
