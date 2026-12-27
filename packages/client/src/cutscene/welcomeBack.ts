/**
 * Welcome back (SPEC §20.5.12): after `AWAY_DAYS` away a returning player reads where the story was, before the world is theirs.
 * The last visit is kept in this browser only.
 */
import { STORY, beatDoneFlag, sceneForBeat } from '@ewa/content';
import type { BadgeId } from '@ewa/content';
import { storyHint } from '../scene/dialogue';

const KEY = 'ewa:last-visit';
const DAY_MS = 86_400_000;
export const AWAY_DAYS = 3;

/** Notes this visit; returns when the last one was (unix ms), null on a first one or without storage. */
export function noteVisit(userId: string, now: number): number | null {
  try {
    const last = Number(localStorage.getItem(`${KEY}:${userId}`));
    localStorage.setItem(`${KEY}:${userId}`, String(now));
    return Number.isFinite(last) && last > 0 ? last : null;
  } catch (_e) {
    return null;
  }
}

/** The card, or null when the player was here lately or the story has not begun. */
export function welcomeBack(flags: ReadonlySet<string>, badges: readonly BadgeId[], last: number | null, now: number): { readonly kicker: string; readonly title: string; readonly text: string } | null {
  if (last === null || now - last < AWAY_DAYS * DAY_MS) return null;
  const done = STORY.filter((b) => flags.has(beatDoneFlag(b.id)));
  const beat = done[done.length - 1];
  if (beat === undefined) return null;
  const scene = sceneForBeat(beat.id, 'after') ?? sceneForBeat(beat.id);
  const next = storyHint(flags, badges);
  const days = Math.floor((now - last) / DAY_MS);
  return { kicker: `${days} days ago`, title: 'What happened last time', text: [scene?.recap, next === null ? null : `${next}.`].filter(Boolean).join(' ') };
}
