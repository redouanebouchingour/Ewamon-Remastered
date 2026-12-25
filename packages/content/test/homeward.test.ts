/** The walk home in Vesperveil (SPEC §3.37): the candle keeps Nyx's hours, two things heard are enough for one door, and it follows whoever does not look round. */
import { describe, expect, it } from 'vitest';
import {
  HOMEWARD, HOMEWARD_FLAGS, HOME_DARK, HOME_DOORS, HOME_LIGHT, HOME_LIGHTS, HOME_SIGNS, QUESTS, TALE_POSTS, TOWNSFOLK, doorsWith, flagTitlesOf, heardNext, homeDoor, homewardAt, homewardNext, homewardProblems, homewardStep,
  homewardTalk, leadHelp, leagueHall, lightTonight, looksAt, phaseMs, zone,
} from '../src/index';
import type { Homeward } from '../src/index';

const F = HOMEWARD_FLAGS;
/** Somebody walks from (0, 0) along +z at `speed` for `s` seconds, looking where they go (or at `angle`). */
function walk(w: Homeward, s: number, speed: number, sees = false, from = 0, angle = 0): { at: number; said: string[] } {
  const said: string[] = []; let z = from;
  for (let t = 0; t < s; t += 0.05) { z += speed * 0.05; const r = homewardStep(w, { x: 0, z, angle }, 50, sees); if (r !== null) said.push(r); if (r === 'looked' || r === 'lost') break; }
  return { at: z, said };
}

describe('the doors', () => {
  it('can be reached, stand beside their houses, and any two things under a cord say which it is', () => {
    expect(homewardProblems()).toEqual([]);
    expect(HOME_DOORS).toHaveLength(7); expect(HOME_SIGNS).toHaveLength(7);
    for (const l of HOME_LIGHTS) { expect(doorsWith([heardNext(l, 0)])).toHaveLength(3); expect(doorsWith([heardNext(l, 0), heardNext(l, 1)]).map((d) => d.id)).toEqual([l.door]); expect(heardNext(l, 3)).toBe(heardNext(l, 0)); }
  });

  it('are not where anybody stands', () => {
    const people = [...zone('vesperveil').npcs, ...TALE_POSTS.filter((p) => p.zoneId === 'vesperveil')];
    for (const p of [HOMEWARD.hook, ...HOME_DOORS]) for (const n of people) expect(Math.hypot(p.x - n.x, p.z - n.z), n.id).toBeGreaterThan(1.8);
    // and one post is never mistaken for another
    for (const a of HOME_DOORS) for (const b of HOME_DOORS) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(2 * HOMEWARD.useM);
  });
});

describe('the candle', () => {
  it('keeps the hours of Nyx\'s hall, and is helped by what helps there', () => {
    const { rule } = leagueHall('phantom_gym')!.hall;
    if (rule.kind !== 'dark') throw new Error('Nyx has another rule: the walk must teach that one');
    expect([HOMEWARD.lit, HOMEWARD.dark]).toEqual([rule.lit, rule.dark]);
    const text = leagueHall('phantom_gym')!.rule;
    for (const t of HOME_LIGHT) expect(text).toContain(t);
    for (const t of HOME_DARK) expect(text).toContain(t);
    expect([leadHelp(['Fire', 'Rock']), leadHelp(['Ghost', 'Fire']), leadHelp(['Dark']), leadHelp(['Water'])]).toEqual(['light', 'dark', 'dark', null]);
  });

  it('burns for two lengths, is gone for two, and comes back', () => {
    const w = homewardAt(0, -2); const said: string[] = [];
    for (let t = 0; t < phaseMs(true) + phaseMs(false) + phaseMs(true); t += 50) { const r = homewardStep(w, { x: 0, z: 0, angle: 0 }, 50, false); if (r !== null) said.push(r); }
    expect(said).toEqual(['dark', 'lit', 'dark']);
  });
});

describe('the lantern', () => {
  it('comes along behind, stops at a polite distance, and cannot keep up with a run', () => {
    const w = homewardAt(0, -1); const a = walk(w, 8, 1.5);
    expect(a.said).toEqual([]); expect(a.at - w.z).toBeLessThan(HOMEWARD.gapM + 0.7); expect(a.at - w.z).toBeGreaterThan(HOMEWARD.gapM - 0.2);
    expect(walk(homewardAt(0, -1), 8, 7).said).toEqual(['lost']);
  });

  it('goes round a corner the way they went', () => {
    const w = homewardAt(0, 0); let far = 0;
    for (let t = 0; t < 9; t += 0.05) { const d = t * 1.6; homewardStep(w, d < 6 ? { x: 0, z: d, angle: 0 } : { x: d - 6, z: 6, angle: Math.PI / 2 }, 50, false); if (w.x > 0.05) far = Math.max(far, Math.abs(w.z - 6)); }
    expect(w.x).toBeGreaterThan(3); expect(far).toBeLessThan(0.6);
  });

  it('stands still in the dark, unless somebody beside it sees in it', () => {
    for (const sees of [false, true]) {
      const w = { ...homewardAt(0, 0), lit: false }; walk(w, 4, 1.5, sees);
      expect(w.z > 1).toBe(sees);
    }
  });

  it('is gone when somebody looks round: at once enough to frighten, slowly enough to turn a corner', () => {
    const w = homewardAt(0, -3); const back = { x: 0, z: 0, angle: Math.PI };
    expect(looksAt(w, back)).toBe(true); expect(looksAt(w, { ...back, angle: Math.PI / 2 })).toBe(false);
    // whoever stands before the hook has not turned their back yet
    for (let t = 0; t < 4000; t += 50) expect(homewardStep(w, back, 50, false)).toBeNull();
    homewardStep(w, { ...back, angle: 0 }, 50, false); w.ms = 0;
    let ms = 0; while (homewardStep(w, back, 50, false) !== 'looked') ms += 50;
    expect(ms).toBeGreaterThanOrEqual(HOMEWARD.lookMs - 50); expect(ms).toBeLessThan(1500);
    // a glance is forgiven, and in the dark there is nothing to see
    const g = homewardAt(0, -3); homewardStep(g, { ...back, angle: 0 }, 50, false); homewardStep(g, back, 400, false); homewardStep(g, { ...back, angle: 0 }, 50, false); expect(homewardStep(g, back, 600, false)).toBeNull();
    const d = { ...homewardAt(0, -3), lit: false }; expect(homewardStep(d, back, 5000, false)).toBeNull();
  });
});

describe('who waits by the gate', () => {
  it('is Linnet first, and then somebody else every day', () => {
    expect(lightTonight(new Set(), 7).id).toBe('linnet');
    const week = Array.from({ length: 6 }, (_, i) => lightTonight(new Set([F.walked]), 20_000 + i).id);
    expect(new Set(week).size).toBe(6); expect(week).not.toContain('linnet');
    expect(new Set(HOME_LIGHTS.map((l) => l.door)).size).toBe(HOME_DOORS.length);
  });
});

describe('the story', () => {
  it('goes the lantern-maker, the walk, Nyx, and is said once each', () => {
    const flags = new Set(['badge:fault', 'grove_harvested']); const seen: (string | null)[] = [];
    for (let i = 0; i < 6; i++) { const n = homewardNext(flags); if (n === null) break; seen.push(n.npc); if (n.npc !== null) expect(homewardTalk(n.npc, flags)?.sets).toBe(n.flag); flags.add(n.flag); }
    expect(seen).toEqual(['vesperveil.lantern_maker', null, 'vesperveil.medium']);
    for (const npc of ['vesperveil.lantern_maker', 'vesperveil.gravetender']) { flags.add(homewardTalk(npc, flags)!.sets!); expect(homewardTalk(npc, flags)).toBeNull(); }
  });

  it('does not begin before the badge, and Nyx says nothing of the reading before she has told of it herself', () => {
    expect(homewardTalk('vesperveil.lantern_maker', new Set())).toBeNull();
    expect(homewardTalk('vesperveil.medium', new Set([F.asked, F.walked]))).toBeNull();
  });

  it('is told by a quest that gates nothing, by two titles, on the cord and in the street', () => {
    const q = QUESTS.find((x) => x.id === 'q21_all_in')!;
    expect(q.objectives.flatMap((o) => (o.objective.kind === 'flag' ? [o.objective.flag] : []))).toEqual([F.asked, F.walked, F.nyx]);
    expect(QUESTS.some((x) => x.requires.includes(q.id))).toBe(false);
    expect(flagTitlesOf(new Set([F.walked, F.front]))).toEqual(['All In', 'Eyes Front']);
    expect(homeDoor(HOME_LIGHTS[0]!.door)!.cord).toContain('LINNET');
    expect(TOWNSFOLK.some((t) => t.zoneId === 'vesperveil' && JSON.stringify(t.since ?? '').includes(F.walked))).toBe(true);
  });
});
