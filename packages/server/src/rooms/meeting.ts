/**
 * Players meeting players (SPEC §3.36, .design/together.md): waves between two trainers, and the guild's call. Pure state, no Colyseus here; the room
 * sends and writes.
 */
import { createHash } from 'node:crypto';

export const WAVE = Object.freeze({
  /** how near to wave at somebody (m), and how near two people high five */
  rangeM: 12, highFiveM: 3.5,
  /** an answer counts this long */
  answerMs: 30_000,
  /** nobody is waved at again by the same person sooner than this, while they do not answer */
  againMs: 600_000,
  /** the first wave between two people: what each finds, and how many such a day pay */
  gift: 'spark_orb', giftsADay: 3,
});

export const CALL = Object.freeze({ lastsMs: 300_000, againMs: 600_000 });
export const VISIT_COOLDOWN_MS = 60_000;
/** To the same person again only after this long. */
export const VISIT_PAIR_MS = 300_000;

/** Waiting times. They hold the moment they end and stand in presence, so they go with the trainer from zone to zone and through a new login. */
export const waitKey = Object.freeze({
  call: (id: string): string => `ewa:called:${id}`,
  visit: (id: string): string => `ewa:visited:${id}`,
  pair: (from: string, to: string): string => `ewa:visit:${from}:${to}`,
  /** a hash per day: who has sat at a fire with somebody, so an evening counts for the guild's week once a day */
  fires: (day: number): string => `ewa:fires:${day}`,
});

/** `ewa:call:<playerId>`: the guild this trainer calls now, for `CALL.lastsMs`. Being in a guild is no consent to visitors, calling it is. */
export const callKey = (playerId: string): string => `ewa:call:${playerId}`;

export type WaveOutcome = 'sent' | 'answered' | 'quiet';

/** Who waved at whom. `quiet`: they were waved at already and did not answer; the other hears nothing of it, and the one who waves is not told either. */
export class WaveBook {
  private readonly at = new Map<string, number>();

  wave(from: string, to: string, now: number): WaveOutcome {
    const back = this.at.get(`${to}>${from}`);
    if (back !== undefined && now - back <= WAVE.answerMs) {
      this.at.delete(`${to}>${from}`);
      this.at.delete(`${from}>${to}`);
      return 'answered';
    }
    const mine = this.at.get(`${from}>${to}`);
    if (mine !== undefined && now - mine < WAVE.againMs) return 'quiet';
    if (this.at.size > 2_000) for (const [k, t] of this.at) if (now - t >= WAVE.againMs) this.at.delete(k);
    this.at.set(`${from}>${to}`, now);
    return 'sent';
  }

  /** A block between the two takes a waiting wave with it. */
  forget(a: string, b: string): void {
    this.at.delete(`${a}>${b}`);
    this.at.delete(`${b}>${a}`);
  }
}

/** Where a visitor stands beside somebody: a step and a half away, never the same side for everybody who comes. */
export function besideAngles(visitorId: string): readonly number[] {
  const from = createHash('sha1').update(visitorId).digest()[0]! / 256;
  return Array.from({ length: 8 }, (_, i) => (from + i / 8) * Math.PI * 2);
}
export const BESIDE_M = 1.8;
