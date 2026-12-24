/** What a move without power does, in a few words for its card in battle. The whole sentence is its description. */
import type { MoveDef, MoveEffect } from '@ewa/core';

const SAYS: Readonly<Partial<Record<MoveEffect, string>>> = {
  lower_atk: 'The foe hits softer',
  lower_spAtk: 'The foe hits softer',
  lower_def: 'The foe takes more damage',
  lower_spd: 'The foe gets slower',
  raise_atk: 'Hits harder from now on',
  raise_def: 'Takes less damage from now on',
  raise_spd: 'Faster from now on',
  raise_all: 'Stronger, tougher and faster',
  burn: 'Burns the foe: damage every turn, softer hits',
  poison: 'Poisons the foe: damage every turn',
  paralyze: 'Paralyzes the foe: slow, and sometimes stuck',
  sleep: 'Puts the foe to sleep',
  freeze: 'Freezes the foe',
  confuse: 'Confuses the foe',
  trap: 'Holds the foe: damage every turn, no way out',
  heal: 'Gets half its HP back',
  sun: 'Harsh sun for 5 turns',
};

/** Null for an attack, and for a move with nothing short to say. */
export function moveSay(m: MoveDef): string | null {
  if (m.power > 0 || m.effect === null) return null;
  // hail, sand: the last sentence of the description is the whole of it
  if (m.effect === 'weather') return /([^.]+)\.$/.exec(m.description)?.[1]?.trim() ?? null;
  return SAYS[m.effect] ?? null;
}
