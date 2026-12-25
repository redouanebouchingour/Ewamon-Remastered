/**
 * A new trainer's first daylight (.design/first-hour.md). The world's clock is everybody's, and a day lasts 48 minutes, so
 * nearly half of all newcomers walked out of a noon film into the dark. Until the first catch they see the day: the sun, the
 * lamps, the clock in the bar. Only their own view: what lives in the grass and what others see goes by the world's clock.
 * After the catch, back in the world, the evening falls on its own and the clock is the world's again.
 */
import { unlockFacts } from '../data/unlocks';
import { useSessionStore } from './session';

const at = (hour: number): number => hour / 24;
/** Between these hours the world's own time is light enough. */
export const LIGHT_FROM = at(8);
export const LIGHT_TILL = at(17);
/** Where a held day starts when it is dark out: the hour the opening ends on (content scenes/opening.ts). */
export const LIGHT_NOON = 0.56;
/** The held day goes on, at a fifth of its pace, and stops in the late afternoon. */
const PACE = 0.2;
const DAY_MS = 48 * 60_000;
/** How long the evening takes to fall after the first catch. */
export const DUSK_MS = 45_000;
/** Further on than this the way to the world's hour would be a whole night in a minute: it waits for the next road instead. */
const DUSK_MAX = 0.55;

let held: { readonly account: string; readonly base: number; readonly since: number } | null = null;
/** the last hour of real daylight this account saw */
let last: { readonly account: string; readonly t: number } | null = null;

/** the evening is falling: the clock goes with the sun, not ahead of it */
let fall: { readonly from: number; readonly since: number } | null = null;

const accountId = (): string | null => useSessionStore.getState().profile?.id ?? null;

/** Before the first catch and the first badge. */
export function newHere(): boolean {
  const f = unlockFacts(useSessionStore.getState());
  return f !== null && !f.caught && f.badges === 0;
}

const heldTime = (h: NonNullable<typeof held>, now: number): number => Math.min(LIGHT_TILL, h.base + ((now - h.since) / DAY_MS) * PACE);

/** The hour this player sees while the world's clock says `t` (0..1). */
export function seenTime(t: number, now = Date.now()): number {
  const id = accountId();
  if (held !== null && held.account !== id) held = null;
  if (held !== null) return heldTime(held, now);
  if (duskFalls(now)) {
    const x = (now - fall!.since) / DUSK_MS;
    return (fall!.from + ((((t - fall!.from) % 1) + 1) % 1) * x * x * (3 - 2 * x)) % 1;
  }
  if (id === null || !newHere()) return t;
  if (t >= LIGHT_FROM && t < LIGHT_TILL) {
    last = { account: id, t };
    return t;
  }
  held = { account: id, base: last?.account === id ? last.t : LIGHT_NOON, since: now };
  return heldTime(held, now);
}

/** The first catch is made and the player stands in the world: the hour the evening starts to fall from, once; null when there is nothing to do. */
export function dusk(t: number, now = Date.now()): number | null {
  if (held === null || newHere()) return null;
  const from = heldTime(held, now);
  if ((((t - from) % 1) + 1) % 1 > DUSK_MAX) return null;
  held = null;
  fall = { from, since: now };
  return from;
}

export const duskFalls = (now = Date.now()): boolean => fall !== null && now - fall.since < DUSK_MS;

/** On the road to another zone nobody sees the clock jump. */
export function dropLight(): void {
  fall = null;
  if (held !== null && !newHere()) held = null;
}

export function __resetFirstLight(): void {
  held = null;
  last = null;
  fall = null;
}
