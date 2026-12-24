/**
 * Whom the player may slap or kick (`world/DialogueBox.tsx`): ordinary townsfolk in the open air and trainers on the road. Not a gym
 * leader, a Warden or the Champion, not anybody inside a hall or a house, not a story moment, and nobody the story is about, in
 * whatever zone they stand today (Sable stands in seven). And no child, ever.
 */
import { STORY, allZones } from '@ewa/content';

const person = (name: string): string => name.split(',')[0]!.trim();

function build(): ReadonlySet<string> {
  const people = allZones().flatMap((z) => [...z.npcs, ...z.trainers]);
  const storyIds = new Set(STORY.flatMap((b) => [b.speaker, ...(b.battle !== null ? [b.battle.trainerId] : [])]));
  const cast = new Set(people.filter((p) => storyIds.has(p.id)).map((p) => person(p.name)));
  return new Set(people.filter((p) => !cast.has(person(p.name)) && !/\bchild\b/i.test(p.name)).map((p) => p.id));
}

let ordinary: ReadonlySet<string> | null = null;

/** `targetId` as the dialogue carries it: a zone's own person or trainer; everything else (`beat:…`, a hall's people) is no. */
export function mayHit(targetId: string): boolean {
  return (ordinary ??= build()).has(targetId);
}
