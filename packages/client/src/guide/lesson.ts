/**
 * After losing (.design/first-hour.md): beaten twice in a row by the same trainer, a player is told which type to bring, who has it or
 * where it lives, and what level to aim for. Content's own numbers (`wildAnswer`, `bestAttack`), templates, no model. It opens
 * nothing and closes nothing: walking straight back in stays as good as it was.
 */
import { LEAGUE, allZones, bestAttack, hardHits, interiorTrainers, isFallen, takesFrom, wildAnswer } from '@ewa/content';
import type { FoeMember, ZoneId } from '@ewa/content';
import type { CreatureInstance, TypeName } from '@ewa/core';
import { habitatsOf } from '../data/dexInfo';
import { displayName, species, speciesName, zoneName } from '../data/content';
import { STORY_GRASS, hopsBetween, openTo } from './zones';

/** Losses in a row before the tip. */
export const LESSON_LOSSES = 2;
/** Further than this under the trainer's strongest somebody would only fall over: they grow first (the bench learns, SPEC §2.16). */
export const LESSON_LEVELS = 5;
/** Of two who both have to grow, one in the box has to be this much better than one who walks along. */
const ALONG = 1.25;

export interface LessonFoe {
  readonly id: string;
  readonly name: string;
  readonly zoneId: ZoneId;
  readonly team: readonly FoeMember[];
}

export interface Lesson {
  readonly type: TypeName;
  /** how many of the team it hits hard, and how many there are */
  readonly hits: number;
  readonly of: number;
  /** somebody the player has with such a move */
  readonly own: { readonly creature: CreatureInstance; readonly inBox: boolean } | null;
  /** else a wild one near by */
  readonly wild: { readonly species: string; readonly zoneId: ZoneId; readonly time: 'day' | 'night' | 'any' } | null;
  readonly top: number;
  readonly best: number;
}

/** A trainer with a place in the story or on the road; null for the rest (the tower, a rival, a ghost). */
export function lessonFoe(trainerId: string): LessonFoe | null {
  const l = LEAGUE.find((v) => v.id === trainerId);
  if (l !== undefined) return l;
  for (const z of allZones()) {
    const t = z.trainers.find((v) => v.id === trainerId) ?? interiorTrainers(z.id).find((v) => v.id === trainerId);
    if (t !== undefined) return { id: t.id, name: t.name, zoneId: z.id, team: t.team };
  }
  return null;
}

export function lessonFor(foe: LessonFoe, party: readonly CreatureInstance[], box: readonly CreatureInstance[], badges: readonly string[], zones: readonly ZoneId[] = STORY_GRASS): Lesson | null {
  if (foe.team.length === 0 || party.length === 0) return null;
  const top = Math.max(...foe.team.map((m) => m.level));
  const best = Math.max(...party.map((c) => c.level));
  const base = { of: foe.team.length, top, best };
  const able = (list: readonly CreatureInstance[], inBox: boolean) =>
    list.flatMap((creature) => {
      const hit = isFallen(creature) ? null : bestAttack(creature.moves.map((m) => m.id), foe.team);
      return hit === null ? [] : [{ creature, inBox, type: hit.type, score: (hit.worth / takesFrom(species(creature.speciesId)?.types ?? [], foe.team)) * (creature.level + 8) * (inBox ? 1 : ALONG) }];
    });
  // somebody who can stand up to them now goes before somebody who has to grow first; of two such, who walks along already goes before a better one in the box
  const all = [...able(party, false), ...able(box, true)].sort((a, b) => b.score - a.score);
  const ready = all.filter((x) => x.creature.level >= top - LESSON_LEVELS);
  const own = ready.find((x) => !x.inBox) ?? ready[0] ?? all[0];
  if (own !== undefined) return { ...base, type: own.type, hits: hardHits(own.type, foe.team), own: { creature: own.creature, inBox: own.inBox }, wild: null };
  const w = wildAnswer(foe.team, zones.filter((z) => openTo(z, badges)), (z) => hopsBetween(foe.zoneId, z));
  if (w === null) return null;
  const time = habitatsOf(w.species).find((h) => h.zoneId === w.zoneId)?.time ?? 'any';
  return { ...base, type: w.type, hits: hardHits(w.type, foe.team), own: null, wild: { species: w.species, zoneId: w.zoneId, time } };
}

/** The one with the move can stand up to the trainer's strongest. */
export const grown = (l: Lesson): boolean => l.own !== null && l.own.creature.level >= l.top - LESSON_LEVELS;

const HOUR = { day: ' by day', night: ' at night', any: '' } as const;

/** "Ground moves are strong against all 4 of their team." and who knows one. */
export function lessonLine(l: Lesson): string {
  const hits = `${l.type} moves are strong against ${l.hits === l.of ? (l.of === 1 ? 'their Ewamon' : `all ${l.of} of their team`) : `${l.hits} of their ${l.of} Ewamon`}.`;
  if (l.own !== null && !grown(l)) return `${hits} ${displayName(l.own.creature)}${l.own.inBox ? ' in your Box' : ''} knows one, but is only Lv ${l.own.creature.level}. ${l.own.inBox ? 'Put it in your party: it' : 'It'} learns fast beside stronger ones.`;
  if (l.own !== null) return `${hits} ${displayName(l.own.creature)}${l.own.inBox ? ' in your Box' : ''} knows one: ${l.own.inBox ? 'put it in your party and send it out first' : 'send it out first'}.`;
  return `${hits} ${speciesName(l.wild!.species)} knows one. You find it in the tall grass of ${zoneName(l.wild!.zoneId)}${HOUR[l.wild!.time]}.`;
}

/** The level to aim for, when the player's best is not there yet. */
export function levelLine(l: Lesson): string | null {
  return l.best < l.top ? `Their strongest is Lv ${l.top}, yours is Lv ${l.best}.` : null;
}
