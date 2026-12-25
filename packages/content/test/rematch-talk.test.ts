/**
 * What the twelve say when you come back (data/rematchTalk.ts): true for the save it is said to, never the same twice running, short enough
 * for one box, and in nobody else's words.
 */
import { describe, expect, it } from 'vitest';
import { TYPE_NAMES } from '@ewa/core';
import type { TypeName } from '@ewa/core';
import { LEAGUE, REMATCH_LINE_MAX, REMATCH_TALK, SPECIES, isKnownFlag, leagueRematch, rematchClosing, rematchHolds, rematchOpening, rematchStudied } from '../src/index';
import type { RematchKnown, RematchWhen } from '../src/index';

const nobody: RematchKnown = { flags: new Set(), caught: new Set(), leadIsStarter: false, partyTypes: new Set(), wins: 0, said: [] };

/** The least a player must be for `w` to hold. */
function who(w: RematchWhen): RematchKnown {
  const caught = new Set(w.caught ?? []);
  for (const s of SPECIES) if (caught.size < (w.dex ?? 0)) caught.add(s.id);
  const other = TYPE_NAMES.find((t) => !(w.lacks ?? []).includes(t))!;
  return { flags: new Set(w.flags ?? []), caught, leadIsStarter: w.starter === true, partyTypes: new Set<TypeName>([w.brings ?? other]), wins: w.wins ?? 0, said: [] };
}

describe('rematch talk', () => {
  it('has a page for each of the twelve: four to seven openings, one for the second visit and one for the third, more than one closing', () => {
    expect(REMATCH_TALK.map((t) => t.leagueId)).toEqual(LEAGUE.map((l) => l.id));
    for (const t of REMATCH_TALK) {
      expect(t.openings.length, t.leagueId).toBeGreaterThanOrEqual(4);
      expect(t.openings.length, t.leagueId).toBeLessThanOrEqual(7);
      expect(t.openings.filter((o) => o.when.wins !== undefined).map((o) => o.when.wins)).toEqual([2, 1]);
      expect(t.openings.some((o) => o.when.starter === true), t.leagueId).toBe(true);
      expect(t.closings.length).toBeGreaterThanOrEqual(2);
      expect(new Set(t.openings.map((o) => o.id)).size).toBe(t.openings.length);
      expect(t.openings.some((o) => o.id === 'pre')).toBe(false);
    }
  });

  it('every condition names something that exists and can come true', () => {
    const species = new Set(SPECIES.map((s) => s.id));
    for (const t of REMATCH_TALK) {
      for (const o of t.openings) {
        const at = `${t.leagueId}.${o.id}`;
        expect(Object.keys(o.when).length, at).toBeGreaterThan(0);
        for (const f of o.when.flags ?? []) expect(isKnownFlag(f), `${at}: ${f}`).toBe(true);
        for (const s of o.when.caught ?? []) expect(species.has(s), `${at}: ${s}`).toBe(true);
        for (const x of [...(o.when.lacks ?? []), ...(o.when.brings === undefined ? [] : [o.when.brings])]) expect(TYPE_NAMES, at).toContain(x);
        const k = who(o.when);
        expect(rematchHolds(o.when, k), at).toBe(true);
        expect(rematchHolds(o.when, nobody), `${at} for a stranger`).toBe(false);
        // whoever it is true for hears it: at once, or after what comes before it
        const said: string[] = [];
        for (let i = 0; i <= t.openings.length; i++) said.push(rematchOpening(t.leagueId, { ...k, said })!.id);
        expect(said, at).toContain(o.id);
      }
    }
  });

  it('one box a line, no long dash, nothing said by two of them', () => {
    const longest = SPECIES.map((s) => s.name).sort((a, b) => b.length - a.length)[0]!;
    const all = REMATCH_TALK.flatMap((t) => [...t.openings.map((o) => o.line), ...t.closings, rematchStudied(t.leagueId, longest)!]);
    for (const line of all) {
      expect(line.length, line).toBeLessThanOrEqual(REMATCH_LINE_MAX);
      expect(line.length).toBeGreaterThan(20);
      expect(line).not.toContain('\u2014');
    }
    expect(new Set(all).size).toBe(all.length);
    for (const t of REMATCH_TALK) expect(t.studied.split('{a}').length, t.leagueId).toBe(2);
  });

  it('keeps to the voices: Maren never shouts, Rell on duty contracts nothing, Zia is never "about", nobody gives Zeon his title', () => {
    const of = (id: string): string[] => {
      const t = REMATCH_TALK.find((x) => x.leagueId === id)!;
      return [...t.openings.map((o) => o.line), ...t.closings, t.studied];
    };
    for (const l of of('tidal_gym')) expect(l).not.toContain('!');
    for (const id of ['iron_gym', 'draco_gym', 'veil', 'kirei']) for (const l of of(id)) expect(l, l).not.toMatch(/\w'(s got|re|ll|ve|t|m|d)\b/);
    for (const l of of('iron_gym')) expect(l).not.toMatch(/\bmaybe\b/i);
    for (const l of of('volt_gym')) expect(l).not.toMatch(/\babout\b/i);
    for (const l of of('phantom_gym')) expect(l).not.toMatch(/\byou will\b|\byou'll\b/i);
    for (const l of of('zeon')) expect(l).not.toMatch(/champion/i);
  });

  it('the most particular first, then in turn, never the same twice running', () => {
    expect(rematchOpening('phantom_gym', nobody)).toMatchObject({ id: 'pre', line: leagueRematch('phantom_gym').pre[0] });
    const k: RematchKnown = { ...nobody, caught: new Set(['noxmyth']), flags: new Set(['new_column']), leadIsStarter: true, partyTypes: new Set<TypeName>(['Grass']) };
    const said: string[] = [];
    for (let i = 0; i < 9; i++) {
      const o = rematchOpening('phantom_gym', { ...k, said })!;
      expect(o.id).not.toBe(said.at(-1));
      said.push(o.id);
    }
    expect(said).toEqual(['night', 'attested', 'starter', 'pre', 'night', 'attested', 'starter', 'pre', 'night']);
    expect(rematchOpening('nobody', nobody)).toBeNull();
  });

  it('a Champion of a day, with nothing else to be said to them, still hears something else the second time', () => {
    for (const t of REMATCH_TALK) {
      expect(rematchOpening(t.leagueId, nobody)!.id).toBe('pre');
      expect(rematchOpening(t.leagueId, { ...nobody, wins: 1, said: ['pre'] })!.id, t.leagueId).toBe('second');
    }
  });

  it('closings go round by the wins, the authored one first; the new one is named with its article', () => {
    const t = REMATCH_TALK[0]!;
    expect([0, 1, 2, 3].map((n) => rematchClosing('verdant_gym', n))).toEqual([leagueRematch('verdant_gym').post[0], ...t.closings, leagueRematch('verdant_gym').post[0]]);
    expect(rematchStudied('verdant_gym', 'Resilithorn')).toContain('a resilithorn');
    expect(rematchStudied('iron_gym', 'Ironcarab')).toContain('an ironcarab');
    expect(rematchStudied('nobody', 'Acier')).toBeNull();
  });
});
