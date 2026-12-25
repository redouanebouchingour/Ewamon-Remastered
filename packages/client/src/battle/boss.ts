/**
 * The two staged moments of a leader's fight (render `stage/boss/bossShots.ts` holds the same beats; `boss.test.ts` compares
 * them): the turning point, as the last creature on their bench comes out, and the finish, as it falls. ms on the battle
 * timeline. A key or a click passes over either one (`TimelinePlayer.skipBeat`); under reduced effects neither plays and
 * the leader's line alone is shown.
 */
import { WIN_MS } from './winShot';

/** `win`: any other trainer battle won (`winShot.ts`), the same machinery. */
export type BossBeat = 'turn' | 'finish' | 'win';

/** The cut to the leader's face and their line; the cut to the hall, which turns; the orb is thrown from here. */
export const BOSS_TURN = { faceMs: 0, hallMs: 1250, totalMs: 2900 } as const;
/** The hall on its feet round the winner; the two trainers across the ring. */
export const BOSS_FINISH = { totalMs: 3400 } as const;

export const bossMs = (b: BossBeat): number => (b === 'turn' ? BOSS_TURN.totalMs : b === 'win' ? WIN_MS : BOSS_FINISH.totalMs);
