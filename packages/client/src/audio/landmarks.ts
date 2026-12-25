/**
 * What a town's landmark says, on the clock of the picture: the hammer on Forgewall's gate, the great bell over Solenne. render moves them by the
 * page's clock (`zone/movers.ts`), so every blow is known before it falls and lands on its frame. The numbers are those of render's `hammerAt` and
 * of the bell in `generators/capital.ts`; `landmarks.test.ts` holds the two together (render brings three with it, the ear does not need it).
 */
import type { SetPieceId } from '@ewa/content';
import type { PlayOpts } from './playOpts';

/** The next blow at or after a moment: when (s, the page's clock), how hard (0..1; 0: it does not reach), and its number. */
export interface Blow { readonly at: number; readonly k: number; readonly n: number }

export interface Landmark {
  readonly id: string;
  /** over the ground it stands on (m) */
  readonly up: number;
  next(t: number): Blow;
  readonly opts: (b: Blow) => PlayOpts;
  /** it bounces: once more this much later (s), this much softer (dB) */
  readonly bounce?: { readonly s: number; readonly db: number };
}

/** The hammer comes down on every whole nine seconds. */
export const HAMMER_EVERY_S = 9;
/** The bell swings `sin(1.5 t)`, as wide as `sin(0.07 t)`: a clapper only reaches the rim when it swings nearly at its widest, some seven strokes in a minute and a half. */
export const BELL = Object.freeze({ swing: 1.5, wide: 0.07, reach: 0.86 });

const hammer: Landmark = {
  id: 'hall_anvil', up: 12.5, bounce: { s: 0.225, db: -13 },
  next(t) { const n = Math.ceil(t / HAMMER_EVERY_S - 1e-9); return { at: n * HAMMER_EVERY_S, k: 1, n }; },
  // a head as big as a man: more than half an octave under the anvil of a hall
  opts: () => ({ rate: 0.66, gainDb: 6, lowpassHz: 3200 }),
};

const bell: Landmark = {
  id: 'bell_toll', up: 22,
  next(t) {
    const n = Math.ceil((BELL.swing * t - Math.PI / 2) / Math.PI - 1e-9); const at = (Math.PI / 2 + n * Math.PI) / BELL.swing;
    const wide = Math.sin(at * BELL.wide);
    return { at, n, k: wide < BELL.reach ? 0 : 0.4 + 0.6 * ((wide - BELL.reach) / (1 - BELL.reach)) };
  },
  // nearly all of the recording lies under 250 Hz, which a small speaker does not play: what rings above it is brought out
  opts: (b) => ({ gainDb: 9 + 5 * b.k, formant: { hz: 640, q: 0.6, db: 10 }, lowpassHz: 1800 + 1800 * b.k }),
};

/** By the zone's set piece. */
export const LANDMARKS: Readonly<Partial<Record<SetPieceId, Landmark>>> = { forge_great_gate: hammer, solenne_cathedral: bell };

/** A set piece that burns: a fire this big (1 = a camp fire) over a pool of lava. */
export const HEARTHS: Readonly<Partial<Record<SetPieceId, number>>> = { cinder_caldera: 1.5 };
