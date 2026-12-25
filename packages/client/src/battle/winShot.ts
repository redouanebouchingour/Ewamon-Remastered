/**
 * How a won trainer battle ends in the arena (render `stage/winShot.ts` films it): one of five short shots, chosen by how the fight went and
 * never the one of the last win. A leader's fight has its own finish (`boss.ts`).
 */
import type { WinShotKind } from '@ewa/render';

/** ms on the battle timeline (render `WIN_SHOT.totalMs`; `win-shot.test.ts` compares them). */
export const WIN_MS = 1900;
/** With this share of its HP or less the winner barely made it: the lens comes close and is still. */
const BARELY = 0.25;
/** The rest take turns, in an order of their own. */
const ROUND: readonly WinShotKind[] = ['round', 'loser', 'rise', 'pair'];

let last: WinShotKind | null = null;
let turn = -1;

/** The shot for a win with `share` (0..1) of its HP left to the one who stands. */
export function pickWinShot(share: number): WinShotKind {
  let kind: WinShotKind = 'breath';
  if (share > BARELY || last === 'breath') {
    turn = turn < 0 ? Math.floor(Math.random() * ROUND.length) : (turn + 1) % ROUND.length;   // the first win of a day does not always look the same
    kind = ROUND[turn]!;
  }
  last = kind;
  return kind;
}
