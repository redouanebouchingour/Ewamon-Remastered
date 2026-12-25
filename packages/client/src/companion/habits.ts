/**
 * The small habits of one creature (`.design/companions.md`): one for the road, one for when its trainer stands about, one for the camp. Read from
 * its own id and its species, so it always has the same three, on every machine, and nothing is stored. Its type leans the draw, it does not decide it.
 */
import type { TypeName } from '@ewa/core';
import { species as speciesDef } from '../data/content';
import { seedOf } from '../talk/buddyFacts';

export const ROAD_HABITS = ['left', 'right', 'close', 'dawdle'] as const;
export const IDLE_HABITS = ['smells', 'water', 'circles', 'sky', 'digs', 'people'] as const;
export const CAMP_HABITS = ['fire', 'early', 'watch', 'you', 'rounds'] as const;
export type RoadHabit = (typeof ROAD_HABITS)[number];
export type IdleHabit = (typeof IDLE_HABITS)[number];
export type CampHabit = (typeof CAMP_HABITS)[number];

export interface Habits { readonly road: RoadHabit; readonly idle: IdleHabit; readonly camp: CampHabit }

/** What a type leans to: how many extra tickets a habit gets (each has 2 of its own). */
const LEAN: Readonly<Partial<Record<TypeName, Partial<Record<IdleHabit | CampHabit | RoadHabit, number>>>>> = {
  Fire: { fire: 5 }, Water: { water: 6 }, Ice: { sky: 2, watch: 2 }, Grass: { smells: 5 }, Bug: { smells: 4, rounds: 2 }, Ground: { digs: 5 }, Rock: { digs: 3, watch: 2 },
  Ghost: { watch: 5, sky: 2 }, Dark: { watch: 5 }, Psychic: { sky: 4 }, Cosmic: { sky: 7 }, Flying: { sky: 3, dawdle: 2 }, Fairy: { rounds: 4, people: 2 },
  Normal: { you: 4, people: 2 }, Fighting: { rounds: 3, circles: 2 }, Electric: { rounds: 3, circles: 2 }, Poison: { smells: 2, dawdle: 2 }, Dragon: { watch: 3, sky: 2 }, Steel: { watch: 3 },
};

/** An ability that keeps its owner awake (the lighthouse snails): at a camp it is the one on watch, always. */
const AWAKE = 'Long Watch';
/** Those who are asleep before anybody else, always: a marmot pup that lives in its mug. */
const SLEEPYHEADS: ReadonlySet<string> = new Set(['marmug']);
/** Those who are up at night never go to sleep first. */
const NIGHT: ReadonlySet<TypeName> = new Set(['Ghost', 'Dark']);

function draw<T extends string>(list: readonly T[], types: readonly TypeName[], seed: number): T {
  const w = list.map((h) => 2 + types.reduce((n, t) => n + ((LEAN[t] as Partial<Record<string, number>> | undefined)?.[h] ?? 0), 0));
  let r = seed % w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < list.length; i++) if ((r -= w[i]!) < 0) return list[i]!;
  return list[0]!;
}

const cache = new Map<string, Habits>();

export function habitsOf(creatureId: string, speciesId: string): Habits {
  const key = `${creatureId}:${speciesId}`;
  let h = cache.get(key);
  if (h === undefined) {
    const types = speciesDef(speciesId)?.types ?? ['Normal'];
    // the road and the pause are its own for life; an evolution may only change what its new type leans it to
    const camps: readonly CampHabit[] = speciesDef(speciesId)?.abilities.includes(AWAKE) === true ? ['watch'] : SLEEPYHEADS.has(speciesId) ? ['early'] : types.some((t) => NIGHT.has(t)) ? CAMP_HABITS.filter((x) => x !== 'early') : CAMP_HABITS;
    h = { road: draw(ROAD_HABITS, types, seedOf(`${creatureId}:road`)), idle: draw(IDLE_HABITS, types, seedOf(`${creatureId}:idle`)), camp: draw(camps, types, seedOf(`${creatureId}:camp`)) };
    cache.set(key, h);
  }
  return h;
}

/** The follower pool's side and distance for a road habit; nothing yet for one that has only just met its trainer. */
export function mannerOf(road: RoadHabit | null): { readonly side: -1 | 0 | 1; readonly gapK: number } {
  switch (road) {
    case 'left': return { side: -1, gapK: 1 };
    case 'right': return { side: 1, gapK: 1 };
    case 'close': return { side: 0, gapK: 0.75 };
    case 'dawdle': return { side: 0, gapK: 1.7 };
    default: return { side: 0, gapK: 1 };
  }
}

export const HABIT_LINE: Readonly<Record<RoadHabit | IdleHabit | CampHabit, string>> = {
  left: 'Walks on your left. Always the left.',
  right: 'Walks on your right, and changes sides back when you do.',
  close: 'Walks so close behind you that it steps on your heels.',
  dawdle: 'Falls behind on the road, and then has to run.',
  smells: 'Smells whatever grows where you stop.',
  water: 'Goes quiet beside water and looks at it.',
  circles: 'Turns round once before it lies down.',
  sky: 'Looks up when you stop, at nothing you can see.',
  digs: 'Scratches at the ground as soon as you stand still.',
  people: 'Watches the people go by.',
  fire: 'Lies as near to the fire as it can bear.',
  early: 'Is the first one asleep at a camp.',
  watch: 'Lies at the edge of the camp, looking out.',
  you: 'Lies down where you are, not where the fire is.',
  rounds: 'Goes round to everybody at the camp before it rests.',
};

/** The habits a trainer has had the time to notice (the book writes one more down at each stage). */
export function noticed(h: Habits, stage: number): string[] {
  return [h.road, h.idle, h.camp].slice(0, Math.max(0, Math.min(3, stage))).map((x) => HABIT_LINE[x]);
}

/** Whether two of a team are friends: they lie side by side. A pair is one, or it is not, for good. */
export function friends(a: string, b: string): boolean {
  return seedOf(a < b ? `${a}+${b}` : `${b}+${a}`) % 3 === 0;
}
