/** What is new, for somebody who comes back (data/whatsNew.ts): five things at most, true for where they are, and told once. */
import { beforeEach, describe, expect, it } from 'vitest';
import { BADGE_ORDER, LINE_FLAGS, RING_FLAGS, ROUND_FLAGS, TALES, badgeFlag } from '@ewa/content';
import { EDITION, NEW_MAX, editionDue, editionTold, whatsNew } from '../src/data/whatsNew';

const facts = (badges: number, flags: readonly string[] = [], champion = false) => ({ badges, champion, flags: new Set([...BADGE_ORDER.slice(0, badges).map((b) => badgeFlag(b)), ...flags]) });
const ids = (...a: Parameters<typeof facts>): string[] => whatsNew(facts(...a)).map((r) => r.id);

describe('what is new since you were here', () => {
  it('is something else before the first badge than for a Champion', () => {
    expect(ids(0)).toEqual(['herds', 'camp', 'hall', 'photo', 'phone']);
    expect(ids(4)).toEqual(['ring', 'story', 'line', 'herds', 'camp']);
    expect(ids(8, ['siege_held', 'act3_started'], true)).toEqual(['bells', 'ring', 'story', 'tower', 'roamer']);
  });
  it('says five things at most, short, each with a place, and nothing they have done already', () => {
    for (let b = 0; b <= 8; b++) for (const r of whatsNew(facts(b, ['siege_held', 'act3_started'], b === 8))) {
      expect(r.text.length, r.text).toBeLessThanOrEqual(90); expect(r.text).toMatch(/\.$/); expect(r.where.length, r.id).toBeGreaterThan(5);
    }
    expect(whatsNew(facts(8, [], true))).toHaveLength(NEW_MAX);
    const done = [ROUND_FLAGS.lamps, RING_FLAGS.own, LINE_FLAGS.lit, ...TALES.map((t) => t.steps[0]!.flag)];
    expect(ids(8, done, true)).toEqual(['tower', 'roamer', 'herds', 'camp', 'photo']);
  });
  it('tells one story, that is open to them and not begun', () => {
    const story = (...a: Parameters<typeof facts>) => whatsNew(facts(...a)).find((r) => r.id === 'story')?.where;
    expect(story(2)).toBe('The marsh-warden, Tide Route');
    expect(story(4)).toBe('The square in Marrowdig');
    expect(story(4, [TALES.find((t) => t.id === 'tale_two_lunches')!.steps[0]!.flag])).toBe('The marsh-warden, Tide Route');
  });
});

describe('told once', () => {
  beforeEach(() => { const kept = new Map<string, string>(); Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } } }); });
  it('to whoever was here before, and never to a new account', () => {
    expect(editionDue('new', EDITION.at + 1000)).toBe(false);
    expect(editionDue('old', EDITION.at - 1000)).toBe(true);
    editionTold('old');
    expect(editionDue('old', EDITION.at - 1000)).toBe(false);
  });
});
