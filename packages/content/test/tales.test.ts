/** The side stories (data/tales.ts, SPEC §3.35): every one can be told from its beginning to its end, and none of them is in anybody's way. */
import { describe, expect, it } from 'vitest';
import { LEAGUE, QUESTS, STORY, TALES, TALE_FLAG_IDS, TALE_POSTS, TALE_TALK, TOWNSFOLK, ZONES, sinceLines, taleLine, taleNext, talePosts, taleProblems, taleTalk } from '@ewa/content';

describe('side stories', () => {
  it('stand on ground a player reaches, look like nobody else, fit the box and run to their end', () => {
    expect(taleProblems()).toEqual([]);
  });
  it('are nobody\'s gate: no scene, leader or person of the story waits for one', () => {
    const own = new Set(TALE_FLAG_IDS);
    for (const b of STORY) expect(b.need.some((f) => own.has(f)), b.id).toBe(false);
    for (const l of LEAGUE) expect(JSON.stringify(l).includes('tale:'), l.id).toBe(false);
    for (const z of ZONES) expect(JSON.stringify(z).includes('tale:'), z.id).toBe(false);
    for (const q of QUESTS) if (!TALES.some((t) => t.id === q.id)) expect(JSON.stringify(q).includes('tale'), q.id).toBe(false);
  });
  it('are open to whoever may stand there: the badge a story asks for is the badge of its road, or later', () => {
    const order = ['bloom', 'ember', 'current', 'circuit', 'fault', 'wraith', 'anvil', 'ascend'];
    for (const t of TALES) {
      const first = ZONES.find((z) => z.id === t.steps[0]!.zoneId)!;
      const badge = t.need.find((f) => f.startsWith('badge:'))?.slice(6);
      if (badge !== undefined) expect(order.indexOf(badge), t.id).toBeGreaterThanOrEqual(order.indexOf(first.gate ?? 'bloom'));
      expect(taleNext(t, new Set()), t.id).toBeNull();
    }
  });
  it('leave something behind that stays: somebody stands elsewhere, a thing is new, or the town speaks of it', () => {
    for (const t of TALES) {
      const before = new Set([...t.need, ...t.steps.slice(0, -1).map((s) => s.flag)]); const after = new Set([...before, t.steps.at(-1)!.flag]);
      const ids = (f: ReadonlySet<string>): string => ZONES.flatMap((z) => talePosts(z.id, f, true).map((p) => p.id)).join();
      const townSays = TOWNSFOLK.filter((p) => sinceLines(p, after) !== null && sinceLines(p, before) === null);
      expect(ids(new Set(t.need)) !== ids(after), t.id).toBe(true);
      expect(townSays.length, t.id).toBeGreaterThanOrEqual(2);
      // and the last one to speak has something else to say the next day
      expect(taleTalk(t.steps.at(-1)!.at, after)?.lines, t.id).not.toEqual(taleTalk(t.steps.at(-1)!.at, before)?.lines);
    }
  });
  it('one asks for nothing at all, and says so when you do something', () => {
    const still = TALE_TALK.filter((r) => r.still !== undefined);
    expect(still.map((r) => r.at)).toEqual(['tale:tea.step']);
    expect(still[0]!.still!.notice.every(([s]) => s < still[0]!.still!.s)).toBe(true);
  });
  it('name the player\'s own Ewamon where it is why things go well', () => {
    const shore = TALE_TALK.find((r) => r.at === 'tale:over.shore')!;
    expect(taleLine(shore.lines[3]!, 'Biscuit')).toBe('Biscuit is not looking at the water at all. Biscuit is looking at the reeds, a little way along the shore. At something small.');
    expect(taleLine(shore.lines[3]!, null)).toMatch(/^Your partner is not/);
  });
  it('are quiet in the dark only where they are meant to be', () => {
    const f = new Set(['badge:ember', 'tale:over:warned']);
    expect(talePosts('tide_route', f, false).map((p) => p.id)).toEqual([]);
    expect(talePosts('tide_route', f, true).map((p) => p.id)).toEqual(['tale:over.shore']);
    expect(new Set(TALE_POSTS.map((p) => p.id)).size).toBe(TALE_POSTS.length);
  });
});
