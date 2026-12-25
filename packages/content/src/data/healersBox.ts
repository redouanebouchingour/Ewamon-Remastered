/**
 * The box for the Healers, on every shop counter. Nobody pays at a Healer; whoever wants to puts something in the box. It buys nothing and heals
 * nobody faster: a name on the list on the counter for the season, and a title the day somebody's gifts together pass a line. It is where money
 * goes that has nowhere better to go, so it has no end.
 */
/** One gift, at least and at most. */
export const BOX_MIN = 100;
export const BOX_MAX = 1_000_000;
/** What the counter offers to put in at a press. */
export const BOX_AMOUNTS: readonly number[] = Object.freeze([1_000, 10_000, 100_000]);
/** Names on the list. */
export const BOX_LIST = 5;

/** What all gifts of a trainer together earn: an evening player gets to the first in a week, a Champion to the last in a month. */
export const BOX_TITLES: readonly { readonly total: number; readonly title: string; readonly flag: string }[] = Object.freeze([
  { total: 100_000, title: 'Open Hand', flag: 'healers:gave_1' },
  { total: 1_000_000, title: 'Nobody Pays Here', flag: 'healers:gave_2' },
  { total: 5_000_000, title: 'Kettle Always On', flag: 'healers:gave_3' },
]);

/** The flags a trainer's gifts together have earned. */
export const boxFlags = (total: number): string[] => BOX_TITLES.filter((t) => total >= t.total).map((t) => t.flag);
/** The next title, or null when there is none left. */
export const nextBoxTitle = (total: number): (typeof BOX_TITLES)[number] | null => BOX_TITLES.find((t) => total < t.total) ?? null;
