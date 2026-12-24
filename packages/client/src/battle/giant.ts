/**
 * Gigantify (giant raids, spine §2.11 step 5c): the battle menu's Gigantify toggle. Whether it shows for the player's
 * battler, whether it is enabled, and the short reason when it is not. The rule is core's (`gigantifyError`); this
 * only words it.
 *
 * Shown in a raid's moves menu (singles only). Enabled while the side has not Gigantified this raid, has not taken its
 * Majin / Tenjin form, and the battler stands and is not giant already. Armed, the next move picked is sent as
 * `{ kind: 'move', gigantify: true }`; it and the transform toggle exclude each other (one gimmick per battle).
 */
import { gigantifyError } from '@ewa/core';
import type { BattleState } from '@ewa/core';

/** The menu key (T is the transform, G the emote wheel). */
export const GIGANTIFY_KEY = 'X';
export const GIGANTIFY_NAME = 'Gigantify';

export interface GiantOffer {
  readonly enabled: boolean;
  /** why it is disabled (a short caption); null when enabled */
  readonly reason: string | null;
}

export const GIANT_NOW = 'Giant now.';
export const GIANT_USED = 'Already used in this raid.';
export const ONE_GIMMICK = 'Transform or giant, not both.';
export const GIANT_DOWN = 'Your creature is down.';

/**
 * The toggle for the player's battler on `seat` (null = not shown). `transformArmed`: the Majin / Tenjin toggle is
 * armed for the next move, which takes the battle's one gimmick.
 */
export function gigantifyOffer(st: BattleState, seat: 0 | 1, transformArmed = false): GiantOffer | null {
  if (st.format !== 'raid' || st.slots === 2) return null;
  const side = st.sides[seat];
  if (side.kind !== 'player') return null;
  const b = side.party[side.active];
  if (b === undefined) return null;
  if (b.volatile.giant !== undefined) return { enabled: false, reason: GIANT_NOW };
  if (side.gigantified === true) return { enabled: false, reason: GIANT_USED };
  if (side.transformed === true || transformArmed) return { enabled: false, reason: ONE_GIMMICK };
  const move = b.creature.moves[0]?.id ?? '';
  if (gigantifyError(st, seat, { kind: 'move', move, gigantify: true }) === null) return { enabled: true, reason: null };
  return { enabled: false, reason: b.creature.hp <= 0 ? GIANT_DOWN : GIANT_USED };
}
