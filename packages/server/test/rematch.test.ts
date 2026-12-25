/**
 * A rematch that has learned (game/rematch.ts): the first one is the authored team; once beaten again, a league trainer answers whoever did
 * the most to them in the last fight they lost, with at most two new ones, chosen by the server out of the battle history. The battle says so
 * (`RematchMark`). It may be harder for a careful Champion, by at most 15 fights in a hundred, and never easier (scripts/rematch-sim.ts).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { LEAGUE, SPECIES, league, leagueHall, leagueRematch, leagueRematchFlag, towerWeek, towerWeekEnds, zone } from '@ewa/content';
import { createRng, typeMultiplier } from '@ewa/core';
import type { AnyDb, Db, Repos } from '@ewa/persist';
import { ServerMessageSchema } from '@ewa/protocol';
import type { ServerMessage } from '@ewa/protocol';
import { newCreature } from '../src/game/creatures';
import { KEEPS, STUDIED_MAX, hallFor, rankThreats, rematchFor, studiedTeam, threatsOf } from '../src/game/rematch';
import { healParty } from '../src/game/rest';
import { silentLogger } from '../src/log';
import { createRoomMetrics } from '../src/metrics';
import { BattleCoordinator, autoAction } from '../src/rooms/battleSession';
import type { BattleHost } from '../src/rooms/battleSession';
import { rematchRates } from '../scripts/rematch-sim';
import { content, ofType, openRepos, uniqueName } from './helpers';

const FINALS = SPECIES.filter((s) => s.evolution === null);

describe('who comes in', () => {
  it('for every trainer and every grown creature that beat them: at most two, never the ace, the same levels, a real answer, a stranger to the team', () => {
    let changed = 0;
    for (const l of LEAGUE) {
      const row = leagueRematch(l.id);
      for (const s of FINALS) {
        const r = studiedTeam(row, l.type, [{ speciesId: s.id, damage: 1 }], `x:${l.id}:${s.id}`, content);
        const at = `${l.id} against ${s.id}`;
        expect(studiedTeam(row, l.type, [{ speciesId: s.id, damage: 1 }], `x:${l.id}:${s.id}`, content), at).toEqual(r);
        expect(r.studied.length, at).toBeLessThanOrEqual(1);
        expect(new Set(r.team.map((m) => m.species)).size, at).toBe(row.team.length);
        expect(r.team.map((m) => m.level), at).toEqual(row.team.map((m) => m.level));
        r.team.forEach((m, i) => (r.studied.includes(i) ? expect(m.species, at).not.toBe(row.team[i]!.species) : expect(m, at).toEqual(row.team[i])));
        if (r.studied.length === 0) continue;
        changed += 1;
        const i = r.studied[0]!;
        expect(KEEPS[l.id] ?? [], at).not.toContain(row.team[i]!.species);
        expect(i, at).toBeLessThan(row.team.length - 1);
        const sp = content.species(r.team[i]!.species);
        expect(sp.legendary || sp.evolution !== null, at).toBe(false);
        expect(content.species(row.team[i]!.species).legendary, at).toBe(false);
        expect(newCreature(content, sp.id, r.team[i]!.level).moves.some((m) => content.move(m.id).power > 0 && typeMultiplier(content.typeChart, content.move(m.id).type, s.types) >= 2), at).toBe(true);
        for (const t of s.types) expect(typeMultiplier(content.typeChart, t, sp.types), at).toBeLessThanOrEqual(1);
        // it belongs there: their own type, or one of somebody on their team
        const theirs = new Set([l.type, ...row.team.flatMap((m) => [...content.species(m.species).types])]);
        expect(sp.types.some((t) => theirs.has(t)), at).toBe(true);
      }
    }
    // nearly always there is somebody
    expect(changed / (LEAGUE.length * FINALS.length)).toBeGreaterThan(0.85);
  });

  it('two threats: two new ones at most, one when the first answers both; no threats: the authored team', () => {
    for (const l of LEAGUE) {
      const row = leagueRematch(l.id);
      expect(studiedTeam(row, l.type, [], 's', content)).toEqual({ team: [...row.team], studied: [] });
      const two = studiedTeam(row, l.type, [{ speciesId: 'moblaze', damage: 9 }, { speciesId: 'kykaiser', damage: 5 }, { speciesId: 'raidori', damage: 1 }], 's', content);
      expect(two.studied.length).toBeLessThanOrEqual(STUDIED_MAX);
      expect(studiedTeam(row, l.type, [{ speciesId: 'moblaze', damage: 9 }, { speciesId: 'moblaze', damage: 5 }], 's', content).studied.length).toBeLessThanOrEqual(1);
    }
  });

  it('another win, another choice', () => {
    const row = leagueRematch('verdant_gym');
    const picks = new Set(Array.from({ length: 12 }, (_, w) => JSON.stringify(studiedTeam(row, 'Grass', [{ speciesId: 'moblaze', damage: 1 }, { speciesId: 'solpyre', damage: 1 }], `rematch:p:verdant_gym:${w}`, content).team)));
    expect(picks.size).toBeGreaterThan(1);
  });

  it('the damage decides who is studied: two of a kind together, a scratch not at all', () => {
    const party = ['moblaze', 'raidori', 'moblaze', 'kykaiser'].map((speciesId) => ({ speciesId }));
    expect(rankThreats(party, [100, 180, 100, 10])).toEqual([{ speciesId: 'moblaze', damage: 200 }, { speciesId: 'raidori', damage: 180 }]);
    expect(rankThreats(party, [])).toEqual([]);
  });

  it("the Champion's room keeps its rule for whoever stands in for one of his; every other hall is as it was", () => {
    const row = leagueRematch('zeon');
    const team = row.team.map((m, i) => (i === 0 ? { ...m, species: 'magmolith' } : m));
    const was = leagueHall('zeon')!.hall.phases!;
    const now = hallFor('zeon', team, true)!.phases!;
    expect(now[was.findIndex((p) => p.species === row.team[0]!.species)]).toMatchObject({ species: 'magmolith', rule: was.find((p) => p.species === row.team[0]!.species)!.rule });
    expect(now.slice(1)).toEqual(was.slice(1));
    expect(hallFor('zeon', row.team, true)).toEqual(leagueHall('zeon')!.hall);
    expect(hallFor('verdant_gym', team, true)).toEqual(leagueHall('verdant_gym')!.hall);
  });
});

describe('how hard it is', () => {
  // The limit is a choice, not what came out: a leader who studied you should be felt, by at most 15 fights in a hundred, and is never easier.
  // Champions differ far more than their fights do: with 180 of them the gap is still out by up to 3 points (`NOISE`), with 18 by ten.
  // Here the three with the widest gap, and Karn, who keeps two of his for it (`KEEPS`): all twelve block the worker for more than a minute.
  // `scripts/rematch-sim.ts` measures the other eight, the notes of the server hold the numbers: with 900 Champions all twelve are inside 15.
  const LIMIT = 0.15;
  const NOISE = 0.03;
  it('Maren, Aurelia, Kirei and Karn cost a careful Champion no more than the limit once they have studied, and are never easier', () => {
    const rates = rematchRates({ profile: 'careful', seeds: 60, fights: 12, under: 3, who: ['tidal_gym', 'aurelia', 'kirei', 'blaze_gym'] });
    expect(rates.length).toBe(4);
    for (const r of rates) {
      expect(r.champions, r.id).toBeGreaterThan(60);
      expect(r.swaps, r.id).toBeGreaterThan(1);
      const harder = r.authored - r.studied;
      expect(harder, `${r.id}: ${r.authored} then ${r.studied}`).toBeLessThan(LIMIT + NOISE);
      expect(harder, `${r.id}: ${r.authored} then ${r.studied}`).toBeGreaterThan(-NOISE);
    }
  }, 400_000);
});

describe('from the battle history', () => {
  let db: AnyDb;
  let repos: Repos & { readonly db: Db };
  let now = 1_960_000_000_000;
  beforeAll(async () => {
    ({ db, repos } = await openRepos());
  }, 300_000);
  afterAll(async () => {
    await db?.close();
  });

  it('first the authored team, then a studied one, paid in full once a week; the battle, the resync and the history say which', async () => {
    const msgs: ServerMessage[] = [];
    const host: BattleHost = { send: (_p, m) => void msgs.push(m), onStart: () => undefined, onEnd: () => undefined, onProgress: () => undefined };
    const c = new BattleCoordinator(createRng('studied'), { repos, content, clock: () => now, log: silentLogger(), zone: zone('mirevale'), host, metrics: createRoomMetrics('r', 'mirevale', 0) });
    const mira = league('verdant_gym');
    const flag = leagueRematchFlag(mira.id);
    const pid = await repos.db.transaction(async (tx) => {
      const name = uniqueName('rm');
      const { id } = await repos.players.create(tx, { username: name, email: `${name}@rm.test`, passwordHash: 'x' }, new Date(now));
      const team = ['moblaze', 'pyrothal', 'infernomorel', 'solpyre'];
      for (let i = 0; i < team.length; i++) await repos.creatures.insert(tx, newCreature(content, team[i]!, 100, { ownerId: id }), { kind: 'party', index: i });
      return id;
    });
    const next = async () => repos.db.transaction(async (tx) => rematchFor(tx, repos, pid, mira, (await repos.progress.flags(tx, pid)).includes(flag), content));
    const fight = async (again: Awaited<ReturnType<typeof next>>, pays: number): Promise<void> => {
      msgs.length = 0;
      const r = await c.startNpc({ playerId: pid, sessionId: 's' }, { kind: 'league', league: mira, rematch: again.row, mark: again.mark }, null, { x: 0, z: 0 });
      if (!r.ok) throw new Error(r.detail ?? r.code);
      const start = ofType(msgs, 'battleStart')[0]!;
      expect(start.rematch).toEqual(again.mark);
      expect(start.state.sides[1].party.map((b) => b.creature.speciesId)).toEqual(again.row.team.map((m) => m.species));
      const parsed = ServerMessageSchema.parse(JSON.parse(JSON.stringify(start))) as typeof start;
      expect(parsed.rematch).toEqual(again.mark);
      expect(c.resync(pid, r.session.id)).toMatchObject({ rematch: again.mark });
      for (let guard = 0; guard < 150 && c.get(r.session.id) !== null; guard++) {
        const s = c.get(r.session.id)!;
        const err = c.action(pid, s.id, s.state.turn + 1, autoAction(s.state, 0, content));
        if (err !== null && err.detail !== 'actionNotRequired') throw new Error(`action refused: ${err.detail}`);
        for (let i = 0; i < 400 && c.get(s.id)?.resolving; i++) await new Promise((ok) => setTimeout(ok, 5));
      }
      expect(ofType(msgs, 'battleEnd')[0]).toMatchObject({ outcome: { winner: 0 }, rewards: { money: pays } });
      now += 86_400_000;
      await repos.db.transaction((tx) => healParty(tx, repos, content, pid, new Date(now)));
    };

    const first = await next();
    expect(first).toEqual({ row: leagueRematch(mira.id), mark: { wins: 0, studied: [] } });
    await fight(first, 1200);

    const last = await repos.db.transaction((tx) => repos.history.leagueWins(tx, pid, mira.id));
    expect(last.rematches).toBe(1);
    expect(last.last?.start?.rematch).toEqual({ wins: 0, studied: [] });
    const threats = threatsOf(last.last!, content);
    expect(threats.length).toBeGreaterThan(0);
    expect(threats[0]!.damage).toBeGreaterThan(0);
    // a row the rules have moved on from still names the party
    expect(threatsOf({ ...last.last!, finalDigest: '00000000' }, content).map((t) => t.speciesId)).toEqual(['moblaze', 'pyrothal']);
    expect(threatsOf({ ...last.last!, start: null }, content)).toEqual([]);

    const second = await next();
    expect(second.mark.wins).toBe(1);
    expect(second.mark.studied.length).toBeGreaterThan(0);
    expect(second.row.reward).toBe(first.row.reward);
    // asked again before it is fought: the same team
    expect(await next()).toEqual(second);
    // a day later in the same week: practice, a third of it
    expect(towerWeek(now)).toBe(towerWeek(now - 86_400_000));
    await fight(second, 400);
    // from Monday on it pays in full again
    now = towerWeekEnds(towerWeek(now));
    const third = await next();
    expect(third.mark.wins).toBe(2);
    await fight(third, 1200);
    expect((await next()).mark.wins).toBe(3);

    // the flag without a history (a seeded account, a history before the mark): the authored team, and it was at least once
    const bare = await repos.db.transaction((tx) => rematchFor(tx, repos, pid, league('zeon'), true, content));
    expect(bare).toEqual({ row: leagueRematch('zeon'), mark: { wins: 1, studied: [] } });
  }, 120_000);
});
