// @vitest-environment jsdom
/** SPEC §20.5.12: the card a long absence opens with. */
import { beforeEach, describe, expect, it } from 'vitest';
import { beatDoneFlag, sceneForBeat } from '@ewa/content';
import { noteVisit, welcomeBack } from '../src/cutscene/welcomeBack';

const DAY = 86_400_000;
const flags = new Set([beatDoneFlag('first_witness'), beatDoneFlag('first_harvest')]);

describe('welcome back', () => {
  beforeEach(() => localStorage.clear());

  it('says nothing to a new player, nor to one who was here lately', () => {
    expect(welcomeBack(flags, [], null, 10 * DAY)).toBeNull();
    expect(welcomeBack(flags, [], 8 * DAY, 10 * DAY)).toBeNull();
    expect(welcomeBack(new Set(), [], DAY, 10 * DAY)).toBeNull();
  });

  it('tells the last thing that happened, and what is next', () => {
    const card = welcomeBack(flags, [], 5.5 * DAY, 10 * DAY);
    expect(card?.kicker).toBe('4 days ago');
    expect(card?.text.startsWith(sceneForBeat('first_harvest')!.recap)).toBe(true);
    expect(card?.text).toMatch(/(Talk to|Challenge) .+\.$/);
  });

  it('keeps the last visit per player', () => {
    expect(noteVisit('a', 5)).toBeNull();
    expect(noteVisit('b', 6)).toBeNull();
    expect(noteVisit('a', 9)).toBe(5);
  });
});
