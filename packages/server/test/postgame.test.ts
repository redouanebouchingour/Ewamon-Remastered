/**
 * Phase D14 — post-game. League rematches: the rematch team and ×1.5 reward, no badge / setsFlags, the
 * `league:<id>:rematchAt` cooldown (its set time moves on every win), refused before the Champion and inside the day.
 * The battle tower: the climb (3 picks at exactly Lv 50, healed, `noExp`, the stored creatures untouched, the floor's hall
 * rule in the state and the snapshot), a win raises the streak and the week's best, a floor's keeper pays once a week in the
 * same transaction, the week of a climb is the week it began in, the title, a loss ends the run (current 0, best kept),
 * ending it likewise, the refusals; `GET /tower`, `GET /leaderboard?mode=towerStreak`.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  LEAGUE,
  LEAGUE_REMATCH, LEAGUE_REMATCH_LEVELS,
  POSTGAME_FLAG,
  STORY,
  TOWER,
  TOWER_FLAG,
  TOWER_KEEPERS,
  TOWER_REWARDS,
  beatDoneFlag,
  getHeightfield,
  interiorLeaders,
  league,
  leagueRematch,
  leagueRematchFlag,
  nearestWalkable,
  towerFoe,
  towerHall,
  towerKeeperId,
  towerKeeperTeam,
  towerPool,
  towerRule,
  towerWeek,
  towerWeekEnds,
  zone,
} from '@ewa/content';
import type { BadgeId, ZoneId } from '@ewa/content';
import { TRAINER_EXP, createRng } from '@ewa/core';
import type { BattleOutcome, BattleState } from '@ewa/core';
import type { AnyDb, Db, Repos } from '@ewa/persist';
import type { ServerMessage } from '@ewa/protocol';
import { newCreature } from '../src/game/creatures';
import { silentLogger } from '../src/log';
import { createRoomMetrics } from '../src/metrics';
import { BattleCoordinator, autoAction } from '../src/rooms/battleSession';
import type { BattleHost, BattleSession } from '../src/rooms/battleSession';
import { TOWER_RUN_IDLE_MS, TowerSessions, towerAttendant, towerFoes } from '../src/rooms/towerSession';
import { api, content, enter, ofType, openRepos, placePlayer, register, startServer, uniqueName, waitFor } from './helpers';
import type { Account, Joined, TestServer } from './helpers';

let db: AnyDb;
let repos: Repos & { readonly db: Db };
let now = 1_950_000_000_000;

beforeAll(async () => {
  ({ db, repos } = await openRepos());
}, 120_000);
afterAll(async () => {
  await db?.close();
});

interface Rig {
  readonly msgs: Map<string, ServerMessage[]>;
  readonly battles: BattleCoordinator;
  tower: TowerSessions;
  readonly ended: Promise<void>[];
  /** the last `onHeld` per player */
  readonly held: Map<string, boolean>;
}
function rig(zoneId: ZoneId): Rig {
  const msgs = new Map<string, ServerMessage[]>();
  const send = (pid: string, m: ServerMessage): void => void (msgs.get(pid) ?? msgs.set(pid, []).get(pid)!).push(m);
  const r = { msgs, ended: [] as Promise<void>[], held: new Map<string, boolean>() } as unknown as Rig;
  const host: BattleHost = {
    send,
    onStart: () => undefined,
    // the room's onEnd: a tower fight hands its result to the run
    onEnd: (session: BattleSession, outcome: BattleOutcome | 'void' | 'playerLeft') => {
      if (session.tower === true) r.ended.push(r.tower.onBattleEnd(session, outcome));
    },
    onProgress: () => undefined,
  };
  (r as { battles: BattleCoordinator }).battles = new BattleCoordinator(createRng(`d14:${zoneId}`), { repos, content, clock: () => now, log: silentLogger(), zone: zone(zoneId), host, metrics: createRoomMetrics('r', zoneId, 0) });
  r.tower = new TowerSessions({ repos, content, clock: () => now, log: silentLogger(), zoneId, battles: r.battles, send, onHeld: (pid, h) => void r.held.set(pid, h) });
  return r;
}
const msgsOf = (r: Rig, pid: string): ServerMessage[] => r.msgs.get(pid) ?? [];
const last = <T extends ServerMessage['type']>(r: Rig, pid: string, t: T): Extract<ServerMessage, { type: T }> | undefined => ofType(msgsOf(r, pid), t).at(-1);

async function mkPlayer(party: { species: string; level: number }[]): Promise<{ id: string; creatureIds: string[] }> {
  return repos.db.transaction(async (tx) => {
    const name = uniqueName('pg');
    const { id } = await repos.players.create(tx, { username: name, email: `${name}@d14.test`, passwordHash: 'x' }, new Date(now));
    const creatureIds: string[] = [];
    for (let i = 0; i < party.length; i++) {
      const row = await repos.creatures.insert(tx, newCreature(content, party[i]!.species, party[i]!.level, { ownerId: id }), { kind: 'party', index: i });
      creatureIds.push(row.id);
    }
    return { id, creatureIds };
  });
}

async function settle(c: BattleCoordinator, id: string): Promise<void> {
  for (let i = 0; i < 400 && c.get(id)?.resolving; i++) await new Promise((r) => setTimeout(r, 5));
}

/** Plays the player's battle to its end with the first legal action each turn (switches when forced). */
async function playOut(c: BattleCoordinator, pid: string, patch?: (st: BattleState) => BattleState): Promise<void> {
  const s0 = c.ofPlayer(pid);
  if (s0 === null) throw new Error('no battle');
  if (patch !== undefined) s0.state = patch(s0.state);
  for (let guard = 0; guard < 150 && c.get(s0.id) !== null; guard++) {
    const s = c.get(s0.id)!;
    const err = c.action(pid, s.id, s.state.turn + 1, autoAction(s.state, 0, content));
    if (err !== null && err.detail !== 'actionNotRequired') throw new Error(`action refused: ${err.detail}`);
    await settle(c, s.id);
  }
  if (c.get(s0.id) !== null) throw new Error('battle did not end');
}

/**
 * A foe side that cannot hurt anyone and falls to one hit (the tower's win path, made deterministic whatever team the
 * run's random id draws): hp 1, last to move, a single self-targeting status move (damage reads the species' base
 * Attack, not `Battler.atk`, so only the moveset disarms a foe), and no ability or held item (an unknown ability id has
 * no hooks: Wonder Guard, Flash Fire and the like would otherwise wall the player's first move forever).
 */
const weakFoes = (st: BattleState): BattleState => ({
  ...st,
  sides: [
    st.sides[0],
    {
      ...st.sides[1],
      party: st.sides[1].party.map((b) => ({
        ...b,
        spd: 1,
        creature: { ...b.creature, hp: 1, ability: 'test:none', heldItem: null, moves: [{ id: 'Calm Mind', pp: 20, ppMax: 20 }] },
      })),
    },
  ],
});

const FIRE_100 = ['moblaze', 'pyrothal', 'infernomorel', 'solpyre', 'ignispectre', 'rexaloft'].map((species) => ({ species, level: 100 }));

describe('D14 league rematch content', () => {
  it('one rematch per league row: Lv 58–75, reward ×1.5, a legendary only where the original has it', () => {
    expect(LEAGUE_REMATCH.map((r) => r.leagueId).sort()).toEqual(LEAGUE.map((l) => l.id).sort());
    for (const r of LEAGUE_REMATCH) {
      const lt = league(r.leagueId);
      expect(r.reward).toBe(Math.round(lt.reward * 1.5));
      for (const m of r.team) {
        expect(m.level).toBeGreaterThanOrEqual(LEAGUE_REMATCH_LEVELS.min);
        expect(m.level).toBeLessThanOrEqual(LEAGUE_REMATCH_LEVELS.max);
        if (content.species(m.species).legendary) expect(lt.team.some((o) => o.species === m.species)).toBe(true);
      }
    }
  });
});

describe('D14 league rematch (coordinator)', () => {
  it('fights the rematch team; pays ×1.5 once a week, ×0.5 after that, and the stage exp; no badge, no setsFlags; the cooldown flag is re-set on every win', async () => {
    const r = rig('mirevale');
    now = towerWeekEnds(towerWeek(now)) + 3_600_000; // a Monday morning
    const { id: pid } = await mkPlayer(FIRE_100);
    const lt = league('verdant_gym');
    const rm = leagueRematch('verdant_gym');
    const res = await r.battles.startNpc({ playerId: pid, sessionId: 's' }, { kind: 'league', league: lt, rematch: rm }, null, { x: 0, z: 0 });
    if (!res.ok) throw new Error(res.detail);
    const start = last(r, pid, 'battleStart')!;
    expect(start.format).toBe('league');
    expect(start.state.sides[1].party.map((b) => [b.creature.speciesId, b.creature.level, b.creature.nickname])).toEqual(rm.team.map((m) => [m.species, m.level, m.nickname]));
    await playOut(r.battles, pid);
    const end = last(r, pid, 'battleEnd')!;
    expect(end.outcome).toEqual({ winner: 0 });
    expect(end.rewards).toMatchObject({ money: rm.reward, badge: null, trainerExp: TRAINER_EXP.gymWin });
    expect(await repos.db.transaction((tx) => repos.progress.badges(tx, pid))).toEqual([]);
    const flag = leagueRematchFlag('verdant_gym');
    const prog = ofType(msgsOf(r, pid), 'progressionDelta').filter((m) => m.flags !== null);
    expect(prog.flatMap((m) => m.flags ?? [])).toEqual([flag]);
    const first = await repos.db.transaction((tx) => repos.progress.flagSetAt(tx, pid, flag));
    expect(first?.getTime()).toBe(now);
    // and the Second Climb counts it (.design/third-hour.md)
    expect((await repos.db.transaction((tx) => repos.progress.allQuests(tx, pid)))['q17_second_climb']).toContainEqual(expect.objectContaining({ objectiveId: 'verdant_gym', done: true }));
    // a second win a day later moves the flag's set time
    now += 86_400_000 + 1;
    const res2 = await r.battles.startNpc({ playerId: pid, sessionId: 's' }, { kind: 'league', league: lt, rematch: rm }, null, { x: 0, z: 0 });
    if (!res2.ok) throw new Error(res2.detail);
    await playOut(r.battles, pid);
    expect(last(r, pid, 'battleEnd')!.outcome).toEqual({ winner: 0 });
    expect((await repos.db.transaction((tx) => repos.progress.flagSetAt(tx, pid, flag)))?.getTime()).toBe(now);
    expect(last(r, pid, 'battleEnd')!.rewards.money).toBe(Math.round(lt.reward * 0.5));
    // the next Monday pays in full again
    now += 6 * 86_400_000;
    const res3 = await r.battles.startNpc({ playerId: pid, sessionId: 's' }, { kind: 'league', league: lt, rematch: rm }, null, { x: 0, z: 0 });
    if (!res3.ok) throw new Error(res3.detail);
    await playOut(r.battles, pid);
    expect(last(r, pid, 'battleEnd')!.rewards.money).toBe(rm.reward);
  }, 60_000);

  it('a Warden rematch does not re-write its elite flag', async () => {
    const r = rig('solenne');
    const { id: pid } = await mkPlayer(['toxshade', 'aonred', 'infernomorel', 'velvetomb', 'darkyon', 'voidraith'].map((species) => ({ species, level: 100 })));
    const res = await r.battles.startNpc({ playerId: pid, sessionId: 's' }, { kind: 'league', league: league('kirei'), rematch: leagueRematch('kirei') }, null, { x: 0, z: 0 });
    if (!res.ok) throw new Error(res.detail);
    await playOut(r.battles, pid, weakFoes);
    const end = last(r, pid, 'battleEnd')!;
    expect(end.outcome).toEqual({ winner: 0 });
    const flags = ofType(msgsOf(r, pid), 'progressionDelta').flatMap((m) => m.flags ?? []);
    expect(flags).toEqual([leagueRematchFlag('kirei')]);
    expect(end.rewards.money).toBe(leagueRematch('kirei').reward);
  }, 60_000);
});

describe('battle tower: who comes', () => {
  it('climbers from the floor\'s band, seeded; then the keeper with the week\'s three, the same whatever the seed; all at Lv 50', () => {
    const week = towerWeek(now);
    for (const wins of [0, 2, 4, 9, 18, 21, 60]) {
      const f = towerFoes(`seed:${wins}`, week, wins, content);
      expect(f).toEqual(towerFoes(`seed:${wins}`, week, wins, content));
      expect(f.floor).toBe(Math.floor(wins / 4) + 1);
      expect(new Set(f.team.map((c) => c.speciesId)).size).toBe(TOWER.teamSize);
      expect(f.team.every((c) => c.level === TOWER.levelCap && !content.species(c.speciesId).legendary)).toBe(true);
      for (const c of f.team) expect(towerPool(f.floor)).toContain(c.speciesId);
      expect(towerFoe(f.trainerId)).toMatchObject({ name: 'Climber', keeper: null });
    }
    for (const wins of [3, 7, 11, 15, 19, 23]) {
      const f = towerFoes('mine', week, wins, content);
      const floor = (wins + 1) / 4;
      expect(f.trainerId).toBe(towerKeeperId(towerRule(week, floor)));
      expect(f.team.map((c) => c.speciesId)).toEqual(towerKeeperTeam(week, floor));
      expect(towerFoes('yours', week, wins, content)).toEqual(f);
    }
    expect(new Set(Array.from({ length: 12 }, (_, i) => towerFoes(`x${i}`, week, 0, content).trainerId)).size).toBeGreaterThan(3);
    expect(towerAttendant('solenne')).not.toBeNull();
    expect(towerAttendant('mirevale')).toBeNull();
  });
});

describe('battle tower: climbs (coordinator)', () => {
  const at = towerAttendant('solenne')!;
  const asker = (pid: string, over: Partial<{ flags: ReadonlySet<string>; x: number; z: number; busy: boolean }> = {}) => ({
    seat: { playerId: pid, sessionId: 's' },
    flags: over.flags ?? new Set([POSTGAME_FLAG]),
    x: over.x ?? at.x,
    z: over.z ?? at.z,
    busy: over.busy ?? false,
    at: { x: at.x, z: at.z },
  });

  it('refuses before the Champion, from afar, with picks outside the party, and a second start', async () => {
    const r = rig('solenne');
    const { id: pid, creatureIds } = await mkPlayer(FIRE_100.slice(0, 4));
    const errs = (): (string | null)[] => ofType(msgsOf(r, pid), 'error').map((e) => e.detail);
    await r.tower.start(asker(pid, { flags: new Set() }), creatureIds.slice(0, 3));
    await r.tower.start(asker(pid, { x: at.x + 6 }), creatureIds.slice(0, 3));
    await r.tower.start(asker(pid), [creatureIds[0]!, creatureIds[1]!, '00000000-0000-4000-8000-000000000000']);
    await r.tower.start(asker(pid), [creatureIds[0]!, creatureIds[0]!, creatureIds[1]!]);
    await r.tower.next(asker(pid));
    expect(errs()).toEqual(['locked', 'tooFar', 'badPicks', 'badPicks', 'noRun']);
    expect(r.battles.ofPlayer(pid)).toBeNull();
    await r.tower.start(asker(pid), creatureIds.slice(0, 3));
    expect(r.battles.ofPlayer(pid)).not.toBeNull();
    await r.tower.start(asker(pid), creatureIds.slice(0, 3));
    expect(errs().at(-1)).toBe('running');
    expect(last(r, pid, 'towerState')!.phase).toBe('fighting');
    await r.tower.onLeave(pid);
    expect(r.tower.runOf(pid)).toBeNull();
  }, 60_000);

  const flagsOf = (pid: string) => repos.db.transaction((tx) => repos.progress.flags(tx, pid));
  const weekOf = (pid: string, week: number) => repos.db.transaction((tx) => repos.champion.towerWeek(tx, pid, week));
  const moneyOf = async (pid: string): Promise<number> => (await repos.db.transaction((tx) => repos.players.byId(tx, pid)))!.money;
  /** Wins the fight that runs (and starts it, unless it is the climb's first). */
  async function winNext(r: Rig, pid: string): Promise<Extract<ServerMessage, { type: 'towerState' }>> {
    if (r.battles.ofPlayer(pid) === null) await r.tower.next(asker(pid));
    await playOut(r.battles, pid, weakFoes);
    await Promise.all(r.ended);
    const ts = last(r, pid, 'towerState')!;
    expect(ts.phase).toBe('won');
    return ts;
  }

  it('a floor: everybody at exactly Lv 50 under the floor\'s rule, no exp, the keeper last; their floor pays once a week', async () => {
    const r = rig('solenne');
    // one far under fifty, one at it, one far over: all three fight at fifty
    const { id: pid, creatureIds } = await mkPlayer([{ species: 'moblaze', level: 12 }, { species: 'pyrothal', level: 50 }, { species: 'rexaloft', level: 100 }]);
    const week = towerWeek(now);
    const before = await repos.db.transaction((tx) => repos.creatures.party(tx, pid));
    const purse = await moneyOf(pid);
    await r.tower.start(asker(pid), creatureIds);
    for (let k = 1; k <= TOWER.setLength; k++) {
      if (k > 1) await r.tower.next(asker(pid));
      const start = last(r, pid, 'battleStart')!;
      expect(start.format).toBe('trainer');
      expect(start.state.noExp).toBe(true);
      expect(start.state.sides[0].party.map((b) => b.creature.level)).toEqual([50, 50, 50]);
      expect(start.state.sides[1].party.map((b) => b.creature.level)).toEqual([50, 50, 50]);
      expect(start.state.sides[0].party.every((b) => b.creature.hp === b.maxHp)).toBe(true);
      const rule = towerRule(week, 1);
      expect(start.state.hall?.rule).toEqual(towerHall(rule).rule);
      expect(r.battles.ofPlayer(pid)!.start.hall).toEqual(towerHall(rule));
      expect(towerFoe(start.state.sides[1].trainerId!)?.keeper ?? null).toBe(k === TOWER.setLength ? TOWER_KEEPERS[rule] : null);
      expect(last(r, pid, 'towerState')).toMatchObject({ phase: 'fighting', set: 1, fight: k, streak: k - 1, week });
      const ts = await winNext(r, pid);
      expect(last(r, pid, 'battleEnd')!.outcome).toEqual({ winner: 0 });
      expect(ts).toMatchObject({ streak: k, runWins: k, best: k, set: 1, fight: k });
      expect(await repos.db.transaction((tx) => repos.streaks.get(tx, pid))).toEqual({ current: k, best: k });
      expect(await weekOf(pid, week)).toEqual({ best: k, floors: k === TOWER.setLength ? 1 : 0 });
      expect(ts.reward).toEqual(k === TOWER.setLength ? TOWER_REWARDS[0] : null);
    }
    expect(last(r, pid, 'battleEnd')!.rewards).toMatchObject({ money: 2_000, items: { rarecandy: 1 }, trainerExp: 0 });
    expect(await moneyOf(pid)).toBe(purse + 2_000);
    // no exp, no hp, no level written to the stored creatures, and no flag for whoever stood there
    const after = await repos.db.transaction((tx) => repos.creatures.party(tx, pid));
    expect(after.map((c) => [c.id, c.level, c.exp, c.hp])).toEqual(before.map((c) => [c.id, c.level, c.exp, c.hp]));
    expect((await flagsOf(pid)).some((f) => f.includes('tower'))).toBe(false);
    await r.tower.quit(pid);
    expect(last(r, pid, 'towerState')).toMatchObject({ phase: 'ended', streak: 0, runWins: 4, best: 4 });
    expect(r.tower.runOf(pid)).toBeNull();
    // the same floor again this week: won, not paid
    await r.tower.start(asker(pid), creatureIds);
    for (let k = 1; k <= TOWER.setLength; k++) expect((await winNext(r, pid)).reward).toBeNull();
    expect(await moneyOf(pid)).toBe(purse + 2_000);
    expect(await repos.db.transaction((tx) => repos.inventory.qty(tx, pid, 'rarecandy'))).toBe(1);
    await r.tower.quit(pid);
  }, 180_000);

  it('a climb over Sunday midnight keeps its week: its floors, its pay and its place, and the new week pays again', async () => {
    const was = now;
    try {
      const week = towerWeek(now);
      now = towerWeekEnds(week) - 60_000;
      const r = rig('solenne');
      const { id: pid, creatureIds } = await mkPlayer(FIRE_100.slice(0, 3));
      const purse = await moneyOf(pid);
      await r.tower.start(asker(pid), creatureIds);
      await winNext(r, pid);
      now += 120_000; // Monday
      expect(towerWeek(now)).toBe(week + 1);
      await winNext(r, pid);
      // a dropped line and a new room in between: the week comes back with the climb
      r.tower.dispose();
      const b = rig('solenne');
      await b.tower.resume(pid);
      expect(b.tower.runOf(pid)).toMatchObject({ wins: 2, week });
      await winNext(b, pid);
      const ts = await winNext(b, pid);
      expect(ts).toMatchObject({ week, set: 1, fight: 4, reward: TOWER_REWARDS[0] });
      expect(last(b, pid, 'battleStart')!.state.sides[1].trainerId).toBe(towerKeeperId(towerRule(week, 1)));
      expect(await weekOf(pid, week)).toEqual({ best: 4, floors: 1 });
      expect(await weekOf(pid, week + 1)).toEqual({ best: 0, floors: 0 });
      expect(await moneyOf(pid)).toBe(purse + 2_000);
      await b.tower.quit(pid);
      // the new week's first floor pays, once
      await b.tower.start(asker(pid), creatureIds);
      for (let k = 1; k <= TOWER.setLength; k++) await winNext(b, pid);
      expect(await weekOf(pid, week + 1)).toEqual({ best: 4, floors: 1 });
      expect(await moneyOf(pid)).toBe(purse + 4_000);
      await b.tower.quit(pid);
    } finally {
      now = was;
    }
  }, 180_000);

  it('the fifth keeper: the floor\'s reward and a title, once and for good; floor 6 pays nothing', async () => {
    const r = rig('solenne');
    const { id: pid, creatureIds } = await mkPlayer(FIRE_100.slice(0, 3));
    const week = towerWeek(now);
    await r.tower.start(asker(pid), creatureIds);
    await winNext(r, pid);
    const at19 = async (): Promise<void> => {
      // a climb nineteen wins up, as the database has it; a new room takes it over
      await repos.db.transaction(async (tx) => {
        const has = (await repos.streaks.get(tx, pid)).current;
        for (let i = has; i < 19; i++) await repos.streaks.recordWin(tx, pid, new Date(now));
        await repos.champion.towerReached(tx, pid, week, 19, new Date(now));
      });
    };
    await at19();
    r.tower.dispose();
    const b = rig('solenne');
    await b.tower.resume(pid);
    const won = await winNext(b, pid);
    expect(won).toMatchObject({ set: 5, fight: 4, runWins: 20, reward: TOWER_REWARDS[4], title: 'Five Floors Up' });
    expect(await flagsOf(pid)).toContain(TOWER_FLAG);
    expect(await weekOf(pid, week)).toEqual({ best: 20, floors: 5 });
    for (let k = 1; k <= TOWER.setLength; k++) expect(await winNext(b, pid)).toMatchObject({ set: 6, fight: k, reward: null });
    expect(await weekOf(pid, week)).toEqual({ best: 24, floors: 5 });
    await b.tower.quit(pid);
    // the next time: no title, and nothing twice in the week
    await b.tower.start(asker(pid), creatureIds);
    await winNext(b, pid);
    await at19();
    b.tower.dispose();
    const c = rig('solenne');
    await c.tower.resume(pid);
    const again = await winNext(c, pid);
    expect(again).toMatchObject({ set: 5, fight: 4, reward: null });
    expect(again.title).toBeUndefined();
    await c.tower.quit(pid);
  }, 240_000);

  it('a loss ends the run: current 0, best kept', async () => {
    const r = rig('solenne');
    const { id: pid, creatureIds } = await mkPlayer(FIRE_100.slice(0, 3));
    await repos.db.transaction(async (tx) => {
      for (let i = 0; i < 9; i++) await repos.streaks.recordWin(tx, pid, new Date(now));
      await repos.streaks.endRun(tx, pid, new Date(now));
    });
    await r.tower.start(asker(pid), creatureIds);
    await playOut(r.battles, pid, weakFoes);
    await Promise.all(r.ended);
    expect(last(r, pid, 'towerState')).toMatchObject({ phase: 'won', streak: 1, best: 9 });
    await r.tower.next(asker(pid));
    // forfeit the second fight
    const s = r.battles.ofPlayer(pid)!;
    expect(r.battles.action(pid, s.id, s.state.turn + 1, { kind: 'forfeit' })).toBeNull();
    await settle(r.battles, s.id);
    await Promise.all(r.ended);
    expect(last(r, pid, 'battleEnd')!.outcome).toEqual({ winner: 1 });
    expect(last(r, pid, 'towerState')).toMatchObject({ phase: 'lost', streak: 0, runWins: 1, best: 9, set: 1, fight: 2 });
    expect(await repos.db.transaction((tx) => repos.streaks.get(tx, pid))).toEqual({ current: 0, best: 9 });
    expect(r.tower.runOf(pid)).toBeNull();
  }, 60_000);

  it('items are refused inside a tower fight', async () => {
    const r = rig('solenne');
    const { id: pid, creatureIds } = await mkPlayer(FIRE_100.slice(0, 3));
    await repos.db.transaction((tx) => repos.inventory.addMany(tx, pid, { potion: 3 }));
    await r.tower.start(asker(pid), creatureIds);
    const s = r.battles.ofPlayer(pid)!;
    expect(r.battles.action(pid, s.id, s.state.turn + 1, { kind: 'item', item: 'potion', target: 0 })).toMatchObject({ code: 'notAllowed' });
    await r.tower.onLeave(pid);
  }, 60_000);
});

describe('battle tower runs are stored (tower_runs, HANDOFF item 6)', () => {
  const at = towerAttendant('solenne')!;
  const asker = (pid: string) => ({ seat: { playerId: pid, sessionId: 's' }, flags: new Set([POSTGAME_FLAG]), x: at.x, z: at.z, busy: false, at: { x: at.x, z: at.z } });
  const stored = (pid: string) => repos.db.transaction((tx) => repos.streaks.run(tx, pid));
  const streak = (pid: string) => repos.db.transaction((tx) => repos.streaks.get(tx, pid));

  /** A run with one win, between fights. */
  async function oneWin(r: Rig): Promise<{ pid: string; picks: string[] }> {
    const { id: pid, creatureIds } = await mkPlayer(FIRE_100.slice(0, 3));
    await r.tower.start(asker(pid), creatureIds);
    await playOut(r.battles, pid, weakFoes);
    await Promise.all(r.ended);
    expect(last(r, pid, 'towerState')).toMatchObject({ phase: 'won', streak: 1 });
    return { pid, picks: creatureIds };
  }

  it('a restart between fights: a new room resumes the run (same picks, wins and seed) and fights on', async () => {
    const a = rig('solenne');
    const { pid, picks } = await oneWin(a);
    const row = (await stored(pid))!;
    expect(row).toMatchObject({ zoneId: 'solenne', picks });
    // a run held between fights marks presence busy for the arena (the room's onHeld)
    expect(a.held.get(pid)).toBe(true);
    a.tower.dispose(); // the process goes away: memory only
    expect(await stored(pid)).not.toBeNull();
    const b = rig('solenne');
    await b.tower.resume(pid);
    expect(b.held.get(pid)).toBe(true);
    expect(last(b, pid, 'towerState')).toMatchObject({ phase: 'won', streak: 1, runWins: 1, best: 1, set: 1, fight: 1, picks, reward: null });
    expect(b.tower.runOf(pid)).toMatchObject({ wins: 1, picks, battleId: null });
    await b.tower.next(asker(pid));
    const start = last(b, pid, 'battleStart')!;
    expect(start.state.sides[1].party.map((x) => x.creature.speciesId)).toEqual(towerFoes(`${row.runId}:1`, towerWeek(now), 1, content).team.map((c) => c.speciesId));
    await playOut(b.battles, pid, weakFoes);
    await Promise.all(b.ended);
    expect(last(b, pid, 'towerState')).toMatchObject({ phase: 'won', streak: 2 });
    expect(await streak(pid)).toEqual({ current: 2, best: 2 });
    await b.tower.quit(pid);
    expect(b.held.get(pid)).toBe(false);
    expect(await stored(pid)).toBeNull();
  }, 120_000);

  it('a drop between fights keeps the row; a handover or leaving mid-fight ends the run', async () => {
    const r = rig('solenne');
    const { pid } = await oneWin(r);
    await r.tower.onLeave(pid);
    expect(r.tower.runOf(pid)).toBeNull();
    expect(await stored(pid)).not.toBeNull();
    expect(await streak(pid)).toEqual({ current: 1, best: 1 });
    await r.tower.resume(pid);
    expect(r.tower.runOf(pid)).toMatchObject({ wins: 1 });
    // a client that lost sight of it asks to start again: refused, and shown where it stands
    const seen = ofType(msgsOf(r, pid), 'towerState').length;
    await r.tower.start(asker(pid), r.tower.runOf(pid)!.picks);
    expect(ofType(msgsOf(r, pid), 'towerState').slice(seen)).toMatchObject([{ phase: 'won', runWins: 1 }]);
    // walking out of the zone ends it
    await r.tower.onLeave(pid, true);
    expect(await stored(pid)).toBeNull();
    expect(await streak(pid)).toEqual({ current: 0, best: 1 });
    // leaving mid-fight ends it too
    const s = rig('solenne');
    const two = await oneWin(s);
    await s.tower.next(asker(two.pid));
    expect(s.battles.ofPlayer(two.pid)).not.toBeNull();
    await s.tower.onLeave(two.pid);
    expect(await stored(two.pid)).toBeNull();
    expect((await streak(two.pid)).current).toBe(0);
  }, 120_000);

  it('a run idle past the limit, or one with no win yet, is ended on the next join without a message', async () => {
    const r = rig('solenne');
    const { pid } = await oneWin(r);
    r.tower.dispose();
    const was = now;
    now += TOWER_RUN_IDLE_MS + 1;
    try {
      const b = rig('solenne');
      await b.tower.resume(pid);
      expect(ofType(msgsOf(b, pid), 'towerState')).toEqual([]);
      expect(b.tower.runOf(pid)).toBeNull();
      expect(await stored(pid)).toBeNull();
      expect(await streak(pid)).toEqual({ current: 0, best: 1 });
    } finally {
      now = was;
    }
    // a restart during fight 1: no win to keep
    const c = rig('solenne');
    const { id: p2, creatureIds } = await mkPlayer(FIRE_100.slice(0, 3));
    await c.tower.start(asker(p2), creatureIds);
    c.tower.dispose();
    const d = rig('solenne');
    await d.tower.resume(p2);
    expect(ofType(msgsOf(d, p2), 'towerState')).toEqual([]);
    expect(await stored(p2)).toBeNull();
  }, 120_000);

  it('a climb rests overnight; one from before the floors ends with a word and keeps its best streak', async () => {
    const was = now;
    try {
      const a = rig('solenne');
      const { pid } = await oneWin(a);
      a.tower.dispose();
      now += 20 * 60 * 60_000;
      const b = rig('solenne');
      await b.tower.resume(pid);
      expect(last(b, pid, 'towerState')).toMatchObject({ phase: 'won', streak: 1 });
      await b.tower.quit(pid);
      // the old tower wrote nothing by the week: nine wins, and no record of them
      const old = await mkPlayer(FIRE_100.slice(0, 3));
      await repos.db.transaction(async (tx) => {
        await repos.streaks.openRun(tx, old.id, { runId: '00000000-0000-4000-8000-0000000000aa', zoneId: 'solenne', picks: old.creatureIds }, new Date(now));
        for (let i = 0; i < 9; i++) await repos.streaks.recordWin(tx, old.id, new Date(now));
      });
      const c = rig('solenne');
      await c.tower.resume(old.id);
      expect(ofType(msgsOf(c, old.id), 'towerState')).toEqual([]);
      expect(last(c, old.id, 'toast')?.text).toContain('five floors now');
      expect(c.tower.runOf(old.id)).toBeNull();
      expect(await stored(old.id)).toBeNull();
      expect(await streak(old.id)).toEqual({ current: 0, best: 9 });
      await c.tower.start(asker(old.id), old.creatureIds);
      expect(last(c, old.id, 'towerState')).toMatchObject({ phase: 'fighting', set: 1, fight: 1 });
      await c.tower.onLeave(old.id);
    } finally {
      now = was;
    }
  }, 120_000);

  it('a fresh run stored by another process refuses a second start', async () => {
    const a = rig('solenne');
    const { pid, picks } = await oneWin(a);
    const b = rig('solenne');
    await b.tower.start(asker(pid), picks);
    expect(ofType(msgsOf(b, pid), 'error').map((e) => e.detail)).toEqual(['running']);
    expect(b.battles.ofPlayer(pid)).toBeNull();
    expect(await streak(pid)).toEqual({ current: 1, best: 1 });
    await a.tower.quit(pid);
  }, 120_000);
});

// ─── the real room + REST ─────────────────────────────────────────────────────

describe('D14 through the room and REST', () => {
  let s: TestServer;
  beforeAll(async () => {
    s = await startServer();
  }, 120_000);
  afterAll(async () => {
    await s?.stop();
  });

  async function inZone(zoneId: ZoneId, x: number, z: number, acc: Account): Promise<Joined> {
    const p = nearestWalkable(getHeightfield(zoneId), x, z, 12)!;
    await placePlayer(s, acc.id, zoneId, p[0], p[1]);
    return enter(s, acc, zoneId);
  }
  /** Every story beat done, all eight badges, and optionally the Wardens + Champion flags. */
  async function progressed(acc: Account, champion: boolean): Promise<void> {
    await s.repos.db.transaction(async (tx) => {
      const t = new Date(s.time.clock() - 3 * 86_400_000);
      for (const b of ['bloom', 'ember', 'current', 'circuit', 'fault', 'wraith', 'anvil', 'ascend'] as BadgeId[]) await s.repos.progress.awardBadge(tx, acc.id, b, t);
      await s.repos.progress.setFlags(tx, acc.id, [...STORY.map((b) => beatDoneFlag(b.id)), ...STORY.flatMap((b) => b.set)], t);
      if (champion) await s.repos.progress.setFlags(tx, acc.id, ['elite:veil:beaten', 'elite:aurelia:beaten', 'elite:kirei:beaten', POSTGAME_FLAG], t);
    });
  }

  it('a beaten gym leader refuses before the Champion, offers a rematch after it, and holds the day cooldown', async () => {
    const mira = interiorLeaders('mirevale').find((l) => l.leagueId === 'verdant_gym')!;
    const before = await register(s);
    await progressed(before, false);
    const j0 = await inZone('mirevale', mira.x, mira.z + 2, before);
    j0.room.send('interact', { kind: 'gym', targetId: 'verdant_gym' });
    await waitFor(() => ofType(j0.msgs, 'error').length > 0, 5000);
    expect(ofType(j0.msgs, 'toast').map((t) => t.text)).toContain('You already hold this badge.');
    expect(ofType(j0.msgs, 'battleStart')).toEqual([]);
    await j0.room.leave(true);

    const acc = await register(s);
    await progressed(acc, true);
    await s.repos.db.transaction((tx) => s.repos.progress.setFlags(tx, acc.id, [leagueRematchFlag('verdant_gym')], new Date(s.time.clock())));
    const j = await inZone('mirevale', mira.x, mira.z + 2, acc);
    j.room.send('interact', { kind: 'gym', targetId: 'verdant_gym' });
    await waitFor(() => ofType(j.msgs, 'error').length > 0, 5000);
    expect(ofType(j.msgs, 'error')[0]).toMatchObject({ code: 'notAllowed', detail: 'leagueLocked' });
    expect(ofType(j.msgs, 'toast').at(-1)?.text).toMatch(/rematch/);
    s.time.advance(86_400_000 + 1_000);
    j.room.send('interact', { kind: 'gym', targetId: 'verdant_gym' });
    await waitFor(() => ofType(j.msgs, 'battleStart').length > 0, 5000);
    const start = ofType(j.msgs, 'battleStart')[0]!;
    expect(start.format).toBe('league');
    expect(start.state.sides[1].party.map((b) => b.creature.speciesId)).toEqual(leagueRematch('verdant_gym').team.map((m) => m.species));
    await j.room.leave(true);
  }, 90_000);

  it('the tower attendant in Solenne: tower start runs a capped fight; GET /leaderboard?mode=towerStreak ranks best streaks', async () => {
    const acc = await register(s);
    await progressed(acc, true);
    const at = towerAttendant('solenne')!;
    const j = await inZone('solenne', at.x + 1, at.z, acc);
    const party = await s.repos.db.transaction((tx) => s.repos.creatures.party(tx, acc.id));
    // the starter only: the picks must be three party creatures
    j.room.send('tower', { action: 'start', picks: [party[0]!.id, 'x', 'y'] });
    await waitFor(() => ofType(j.msgs, 'error').length > 0, 5000);
    expect(ofType(j.msgs, 'error')[0]).toMatchObject({ code: 'notAllowed', detail: 'badPicks' });
    await s.repos.db.transaction(async (tx) => {
      for (let i = 1; i < 3; i++) await s.repos.creatures.insert(tx, newCreature(content, 'mufflo', 30, { ownerId: acc.id }), { kind: 'party', index: i });
    });
    const ids = (await s.repos.db.transaction((tx) => s.repos.creatures.party(tx, acc.id))).map((c) => c.id);
    j.room.send('tower', { action: 'start', picks: ids.slice(0, 3) });
    await waitFor(() => ofType(j.msgs, 'battleStart').length > 0, 5000);
    expect(ofType(j.msgs, 'towerState')[0]).toMatchObject({ phase: 'fighting', set: 1, fight: 1, streak: 0 });
    expect(ofType(j.msgs, 'battleStart')[0]!.state.noExp).toBe(true);
    expect(ofType(j.msgs, 'battleStart')[0]!.state.sides[0].party.map((b) => b.creature.level)).toEqual([50, 50, 50]);
    expect(ofType(j.msgs, 'battleStart')[0]!.state.hall?.rule.kind).toBe(towerRule(towerWeek(s.time.clock()), 1));
    await j.room.leave(true);
    await waitFor(() => true);

    const other = await register(s);
    await s.repos.db.transaction(async (tx) => {
      for (let i = 0; i < 12; i++) await s.repos.streaks.recordWin(tx, other.id, new Date());
      for (let i = 0; i < 3; i++) await s.repos.streaks.recordWin(tx, acc.id, new Date());
    });
    // the week as each of them stands in it
    const week = towerWeek(s.time.clock());
    const empty = await api(s, 'GET', '/tower', acc.access);
    expect(empty.status).toBe(200);
    expect(empty.body).toEqual({ week, endsAt: towerWeekEnds(week), paid: 0, best: 0, rank: null, board: [] });
    await s.repos.db.transaction(async (tx) => {
      await s.repos.champion.towerReached(tx, other.id, week, 9, new Date());
      await s.repos.champion.towerPay(tx, other.id, week, 2, new Date());
      await s.repos.champion.towerReached(tx, acc.id, week, 3, new Date());
      await s.repos.champion.towerReached(tx, acc.id, week - 1, 17, new Date());
    });
    const seen = (await api(s, 'GET', '/tower', acc.access)).body as { board: { best: number }[] };
    expect(seen).toMatchObject({ week, paid: 0, best: 3, rank: 2 });
    expect(seen.board.map((r) => r.best)).toEqual([9, 3]);
    expect((await api(s, 'GET', '/tower', other.access)).body).toMatchObject({ paid: 2, best: 9, rank: 1 });
    expect((await api(s, 'GET', '/tower')).status).toBe(401);
    const lb = await api(s, 'GET', '/leaderboard?mode=towerStreak', acc.access);
    expect(lb.status).toBe(200);
    const rows = lb.body.rows as { id: string; towerBest: number; towerCurrent: number; rank: number }[];
    const mine = rows.find((x) => x.id === acc.id)!;
    const theirs = rows.find((x) => x.id === other.id)!;
    expect(theirs.towerBest).toBe(12);
    expect(mine.towerBest).toBe(3);
    expect(theirs.rank).toBeLessThan(mine.rank);
    const rating = await api(s, 'GET', '/leaderboard?mode=rating', acc.access);
    expect((rating.body.rows as { id: string; towerBest: number }[]).find((x) => x.id === other.id)?.towerBest).toBe(12);
  }, 90_000);
});
