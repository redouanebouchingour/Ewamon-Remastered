/**
 * A crew and whoever stands still in it (the Dreamrift and the Giant Den alike; SPEC §30.7.5): a depth pays whoever took part in it, and the crew
 * may go on without somebody who has done nothing for a while. Kept per member by the runs (dreamriftRun.ts, denRun.ts).
 */
import type { ClientMessageType } from '@ewa/protocol';

/** Nothing from a member for this long: the crew may send them home. Longer than any wait of the game itself (a vote, a turn, a raid's lobby). */
export const CREW_IDLE_MS = 3 * 60_000;

export interface CrewWork {
  /** when they last did anything */
  lastAct: number;
  /** the floors or chambers (0..3) they did something on */
  readonly did: Set<number>;
  /** the crew sent them home from the run: paid for what they did all the same */
  sentHome: boolean;
}

export const newWork = (): CrewWork => ({ lastAct: 0, did: new Set(), sentHome: false });

/** Messages that are taking part (steps count apart: only one that moves them). */
export const CREW_ACTS: ReadonlySet<ClientMessageType> = new Set<ClientMessageType>(['interact', 'battleAction', 'dream', 'den', 'raidJoin', 'raidReady', 'raidAction', 'raidCatch']);
/** Messages that show somebody is there. */
export const CREW_WORDS: ReadonlySet<ClientMessageType> = new Set<ClientMessageType>(['chat', 'emote']);

/** What whoever is sent home reads. */
export const SENT_HOME_TEXT = Object.freeze({
  gathering: 'That crew goes without you. Open one of your own, or join another.',
  run: 'Your crew went on without you: you had stood still for three minutes. What you did together still pays.',
});
