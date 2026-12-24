/**
 * The egg by the fire (SPEC §3.25, 2026-12-24): the one small thing to come back for. On the first fight a trainer wins on a day, their team
 * finds an egg. It wants a night's rest: `restMs` after it was found it hatches, whether the trainer played or not, and it waits for them as
 * long as they like. One at a time, one a day; nothing is lost by staying away.
 *
 * What is inside is the first stage of something that lives where the trainer has been, or one zone further, and rather one they have not
 * caught yet. It hatches a few levels under their best, so it can walk along. Never a legendary, the usual shiny odds, no money.
 *
 * It is a row among the Daycare's eggs without parents, in the box, so no step counts for it (`isNightEgg`).
 */
export const NIGHT_EGG = Object.freeze({
  restMs: 8 * 3_600_000,
  /** a new trainer finds the first one after this many wins */
  wins: 3,
  /** levels under the trainer's best, and never under `minLevel` */
  under: 5, minLevel: 5,
  /** how much more often it holds a species the trainer has not caught */
  missing: 6,
  /** `parents` names, where a hatched creature's history has two */
  parent: 'The fire',
});

const LAST = 'egg:last:';
/** The UTC day (`YYYY-MM-DD`) an egg was last found on. */
export const nightEggFlag = (dayKey: string): string => `${LAST}${dayKey}`;
export const oldNightEggFlags = (dayKey: string, flags: Iterable<string>): string[] => [...flags].filter((f) => f.startsWith(LAST) && f !== LAST + dayKey);

export function isNightEgg(e: { readonly parents: readonly unknown[] }): boolean {
  return e.parents.length === 0;
}

export function nightEggLevel(best: number): number {
  return Math.max(NIGHT_EGG.minLevel, best - NIGHT_EGG.under);
}
