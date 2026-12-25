/**
 * What a hand does in the towns' own work: the ring anvil of Cinderhold (`scene/RingForgeViews.ts`) and the night line of Stormrook (`scene/NightLineViews.ts`).
 * They say what happened and where; here is what that sounds like. Pure of the DOM, of three and of the director.
 */
import type { PlayOpts } from './playOpts';

type At = { x: number; y: number; z: number };
type Say = (id: string, at: At | null, how?: number | PlayOpts) => void;

/** One breath of the bellows, and what the coals make of it: the hotter the brighter; with the flare it roars. */
export function breathSound(say: Say, coals: At, m: { readonly heat: number; readonly flare: number }): void {
  const roars = m.flare > 0;
  say('hall_forge', coals, { rate: roars ? 1.18 : 0.88 + 0.08 * m.heat, gainDb: roars ? 0 : 2 * m.heat - 7, lengthS: 1.15, releaseS: 0.5, key: 'ring:breath', cut: true });
}

/** The hammer: hot iron gives and swallows the ring of it, cold iron sings and spits back. Further round the ring it is a little higher; `last` of two taps too. */
export function blowSound(say: Say, iron: At, heat: number, place: number, last: boolean): void {
  const rate = 1.02 + 0.05 * place + (last ? 0.04 : 0); const key = 'ring:blow';
  // blows come faster than the ring of one dies: each takes over from the last
  if (heat > 0) { say('hall_anvil', iron, { rate, gainDb: -3, lowpassHz: 2900 - 550 * heat, lengthS: 0.85 - 0.13 * heat, releaseS: 0.3, key, cut: true }); return; }
  say('hall_anvil', iron, { rate: rate * 1.1, gainDb: -4, key, cut: true });
  say('anvil_strike', iron, { rate, clip: 0, gainDb: 2, key: 'ring:tick' });
}

/** Hot iron in the bucket. */
export const quenchSound = (say: Say, iron: At): void => say('hall_quench', iron, 1.1);

/** The thin, bright one of the metal recordings: wire off a drum, wire round a post. */
const WIRE: PlayOpts = { clip: 1, rate: 1.15, gainDb: 3 };
export const reelSound = (say: Say): void => say('step_metal', null, WIRE);

/** A knot: a coil takes the wire with a rising hum; a post is knocked on, and the wire goes round it. */
export function knotSound(say: Say, at: At, coil: boolean): void {
  if (coil) { say('hall_charge', at, { rate: 1.4, gainDb: -3 }); return; }
  say('step_metal', at, { clip: 0, rate: 0.7, gainDb: 7, formant: { hz: 300, q: 1.5, db: 6 }, key: 'line:post' });
  say('step_metal', at, { ...WIRE, delayS: 0.1, key: 'line:wire' });
}
