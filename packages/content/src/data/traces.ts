/**
 * Traces of other trainers (SPEC §3.24, 2026-12-24): what somebody leaves in the world without having to be there.
 *
 * - **Fires.** Whoever leaves the world on a route or in the wild makes camp where they stand: a small fire, for as long as their ghost walks
 *   (`GHOST_DAYS`). Another trainer who rests there finds their team healed, once per fire, and the owner hears who came by. No fire burns
 *   while its owner is in the world.
 * - **Flowers.** Where a creature fell for good in a challenge run stands a flower: the species, its level, whose it was. Never a nickname.
 *
 * Names are the ones the game shows for a ghost anyway; blocked trainers never see each other's traces.
 */
export const TRACE = Object.freeze({
  /** drawn at once, in one zone */
  fires: 6, flowers: 8,
  /** a flower stands this long */
  flowerDays: 30,
  /** how close to rest or to look (m) */
  reachM: 3,
  /** two fires, or two flowers, keep this far apart (m): the newer one stands */
  apartM: 6,
});

const FIRE = 'fire:';
const FLOWER = 'flower:';
/** The interact target of a trainer's fire. */
export const fireTarget = (username: string): string => `${FIRE}${username}`;
export const flowerTarget = (id: number): string => `${FLOWER}${id}`;
export function fireOwner(targetId: string): string | null {
  return targetId.startsWith(FIRE) ? targetId.slice(FIRE.length) : null;
}

/** What a lone trainer's team leaves for the help it gave in a raid while its owner was away: money each, and how many of them pay. */
export const HELP_GIFT = Object.freeze({ money: 200, max: 5 });

/** "Kim", "Kim and Juno", "Kim, Juno and 3 others" */
export function namesText(names: readonly string[]): string {
  const [a, b] = names;
  if (names.length <= 1) return a ?? '';
  if (names.length === 2) return `${a} and ${b}`;
  return `${a}, ${b} and ${names.length - 2} other${names.length === 3 ? '' : 's'}`;
}

/** "3 hours ago", "yesterday", "5 days ago" */
export function agoText(ms: number): string {
  const h = Math.floor(ms / 3_600_000);
  if (h < 1) return 'less than an hour ago';
  if (h < 24) return h === 1 ? 'an hour ago' : `${h} hours ago`;
  const d = Math.floor(h / 24);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}

export interface AwayNews {
  /** who fought beside the player's ghost in a raid they won, latest first */
  readonly beside: readonly string[];
  /** who rested at their fire, latest first */
  readonly guests: readonly string[];
}

/** What the owner hears of their traces, best first. */
export function traceNews(n: AwayNews): string[] {
  const out: string[] = [];
  const who = [...new Set(n.beside)];
  if (who.length > 0) out.push(`While you were away, your team helped ${namesText(who)} win ${n.beside.length === 1 ? 'a raid' : `${n.beside.length} raids`}. You earned ${(HELP_GIFT.money * Math.min(HELP_GIFT.max, n.beside.length)).toLocaleString('en-US')}.`);
  if (n.guests.length > 0) out.push(`${namesText(n.guests)} rested at your campfire.`);
  return out;
}
