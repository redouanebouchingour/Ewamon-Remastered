/**
 * When money may change hands between trainers: from the first badge on, on both sides. Before it a trade is a swap (Ewamon for Ewamon, no money,
 * nothing in their hands), the market is for looking and the bounty board takes no reward. What the game itself sells (shops, the market's stall)
 * is open to everybody. A badge is an evening of playing: two friends who start together can still swap, and a purse nobody played for stays where it is.
 */
export const PURSE_BADGES = 1;

export const purseOpen = (badges: number): boolean => badges >= PURSE_BADGES;

/** What the interface says about it, wherever money would go to somebody else. */
export const PURSE_TEXT = 'Money can change hands once you wear a badge.';
/** The same in a trade, where both have to. */
export const PURSE_TRADE_TEXT = 'Money can change hands once you both wear a badge. Until then you can swap Ewamon.';
/** An offered Ewamon that holds something. */
export const PURSE_HELD_TEXT = 'It can go over without its item only, until you both wear a badge. Take the item off first.';
