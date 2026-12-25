/**
 * The end of a plain wild battle: one line instead of a card (SPEC §20.5.6). BattleController writes it when the last turn has
 * played; `battle/WinLine.tsx` shows it over the arena and on into the grass, and it leaves by itself.
 */
import { create } from 'zustand';
import { ofAccount } from './account';
import { expToLevel } from '@ewa/core';
import type { BattleEvent, BattleState } from '@ewa/core';

export interface WinLine {
  readonly id: number;
  readonly kind: 'won' | 'fled';
  /** who earned what; null when nothing was earned (an old hand at the top level, a flight) */
  readonly earned: { readonly speciesId: string; readonly shiny: boolean; readonly name: string; readonly exp: number; readonly level: number; readonly grew: boolean; readonly from: number; readonly to: number } | null;
  readonly trainerExp: number;
  readonly money: number;
}

/** How long the arena stays after the last turn, and how long the line stays. */
export const WIN_HOLD_MS = 900;
export const WIN_LINE_MS = 4200;

export const useWinLine = create<{ readonly line: WinLine | null }>()(() => ({ line: null }));

let seq = 0;
export const nextLineId = (): number => ++seq;

/** What the creature on the field earned in `gains` (every exp event of the battle), measured on its bar to the next level. */
export function earnedBy(st: BattleState, seat: 0 | 1, gains: readonly BattleEvent[], nameOf: (slot: number) => string): WinLine['earned'] {
  const own = gains.filter((e): e is Extract<BattleEvent, { t: 'expGain' }> => e.t === 'expGain' && e.who.side === seat);
  const side = st.sides[seat];
  const slot = own.some((e) => e.who.slot === side.active) ? side.active : own.find((e) => side.party[e.who.slot]?.participated === true)?.who.slot;
  const c = slot === undefined ? undefined : side.party[slot]?.creature;
  if (slot === undefined || c === undefined) return null;
  const mine = own.filter((e) => e.who.slot === slot);
  const exp = mine.reduce((a, e) => a + e.amount, 0);
  if (exp <= 0) return null;
  const lo = expToLevel(c.level);
  const span = Math.max(1, expToLevel(c.level + 1) - lo);
  const share = (v: number): number => Math.min(1, Math.max(0, (v - lo) / span));
  const after = mine[mine.length - 1]!.expAfter;
  return { speciesId: c.speciesId, shiny: c.isShiny === true, name: nameOf(slot), exp, level: c.level, grew: after - exp < lo, from: share(after - exp), to: share(after) };
}

ofAccount(useWinLine);
