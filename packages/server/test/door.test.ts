/** rooms/door.ts: how many are in the world, and the line in front of it (SPEC §30.2.6), first on a clock of its own, then a real server. */
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { SeatReservation, WorldFull } from '@ewa/protocol';
import { WorldFullErr } from '@ewa/protocol';
import { AWAY_MS, BACK_MS, BURST, Door, HOLD_MS, RATE_PER_S, RESTART_HOLD_MS, SNAPSHOT_MAX_AGE_MS, parseSnapshot } from '../src/rooms/door';
import type { Answer, Waiting } from '../src/rooms/door';
import { api, joinSeat, rawQuery, register, startServer, waitFor } from './helpers';

function doorOf(max: number): { door: Door; pass(ms: number): void; full(n?: number): string[]; now(): number } {
  let t = 1_000_000;
  const door = new Door(max, () => t);
  return {
    door,
    now: () => t,
    pass: (ms) => void (t += ms),
    /** fills the world with p0, p1, ... at the pace the door allows */
    full(n = max) {
      const ids = Array.from({ length: n }, (_, i) => `p${i}`);
      for (const id of ids) {
        for (let k = 0; k < 100 && !door.ask(id).in; k++) t += 500;
        door.entered(id);
      }
      return ids;
    },
  };
}
const wait = (a: Answer): Waiting => {
  if (a.in) throw new Error('let in');
  return a;
};

describe('the line', () => {
  it('without a cap the door is not there: nobody waits and nothing is kept', () => {
    const { door, pass } = doorOf(0);
    for (let i = 0; i < 500; i++) {
      expect(door.ask(`p${i}`)).toEqual({ in: true });
      door.entered(`p${i}`);
      door.left(`p${i}`);
    }
    for (let i = 0; i < 60; i++) door.strain(1, 900);
    pass(1);
    expect(door.ask('late')).toEqual({ in: true });
    expect(door.snapshot()).toMatchObject({ inside: [], recent: [], line: [] });
  });

  it('first come, first served, and each account has one place however often it asks', () => {
    const { door, pass, full } = doorOf(3);
    full();
    expect(wait(door.ask('a')).ahead).toBe(0);
    expect(wait(door.ask('b')).ahead).toBe(1);
    expect(wait(door.ask('c')).ahead).toBe(2);
    pass(5_000);
    // a reload, a second tab: the same place, the same line
    expect(wait(door.ask('b'))).toMatchObject({ ahead: 1, waiting: 3 });
    expect(wait(door.ask('b'))).toMatchObject({ ahead: 1, waiting: 3 });
    door.left('p0');
    // held for p0 a moment longer
    expect(door.ask('a').in).toBe(false);
    pass(HOLD_MS);
    expect(door.ask('c').in).toBe(false);
    expect(door.ask('b').in).toBe(false);
    expect(door.ask('a').in).toBe(true);
    door.entered('a');
    pass(10_000);
    expect(wait(door.ask('b'))).toMatchObject({ ahead: 0, waiting: 2 });
  });

  it('a place on the way in is not kept by asking for it over and over', () => {
    const { door, pass } = doorOf(1);
    expect(door.ask('a').in).toBe(true);
    let b = false;
    for (let t = 0; t < 10 && !b; t++) {
      pass(25_000);
      door.ask('b');
      door.ask('a');
      pass(500);
      b = door.ask('b').in;
    }
    expect(b).toBe(true);
  });

  it('a place nobody asks after is given up; a sleeping one holds nobody up', () => {
    const { door, pass, full } = doorOf(2);
    full();
    for (const id of ['gone', 'a', 'b']) door.ask(id);
    door.left('p0');
    // everybody but the first keeps asking, as open tabs do
    for (let s = 0; s < 80; s += 5) {
      pass(5_000);
      if (door.ask('a').in) break;
      door.ask('b');
    }
    // the first is silent for longer than ASLEEP_MS: the next goes in, the first still has the place
    expect(door.stats.entering).toBe(1);
    door.entered('a');
    expect(wait(door.ask('gone')).ahead).toBe(0);
    pass(AWAY_MS / 2);
    door.ask('b');
    pass(AWAY_MS / 2);
    expect(wait(door.ask('b'))).toMatchObject({ ahead: 0, waiting: 1 });
    // back after all: at the end
    expect(wait(door.ask('gone'))).toMatchObject({ ahead: 1, waiting: 2 });
  });

  it('a rush below the cap goes in at the door\'s own pace', () => {
    const { door, pass } = doorOf(100);
    const asked = Array.from({ length: 40 }, (_, i) => door.ask(`p${i}`));
    expect(asked.filter((a) => a.in).length).toBe(BURST);
    expect(wait(asked[39]!).etaS).toBeLessThanOrEqual(Math.ceil(40 / RATE_PER_S));
    let inside = BURST;
    let s = 0;
    for (; inside < 40 && s < 60; s++) {
      pass(1_000);
      for (let i = 0; i < 40; i++) {
        const before = door.stats.waiting;
        if (door.ask(`p${i}`).in && door.stats.waiting < before) inside++;
      }
    }
    expect(inside).toBe(40);
    expect(s).toBeGreaterThanOrEqual(Math.floor((40 - BURST) / RATE_PER_S));
    expect(s).toBeLessThan(20);
  });

  it('says how long only when it can know, from the places that came free', () => {
    const { door, pass, full } = doorOf(40);
    full();
    expect(wait(door.ask('a')).etaS).toBeNull();
    // one leaves every 30 s and the line moves up
    let next = 0;
    for (let i = 0; i < 20; i++) {
      door.left(`p${i}`);
      for (let k = 0; k < 6; k++) {
        pass(5_000);
        for (let w = next; w < next + 12; w++) {
          if (!door.ask(`w${w}`).in) continue;
          door.entered(`w${w}`);
          next = w + 1;
        }
      }
    }
    // ten places at one per 30 s: five minutes, give or take the start
    const last = wait(door.ask(`w${next + 11}`));
    const eta = last.etaS!;
    expect(eta).toBeGreaterThan((last.ahead + 1) * 30 * 0.7);
    expect(eta).toBeLessThan((last.ahead + 1) * 30 * 1.6);
  });
});

describe('who never waits', () => {
  it('whoever is in, and admins', () => {
    const { door, full } = doorOf(2);
    full();
    door.ask('a');
    expect(door.ask('p1').in).toBe(true);
    expect(door.ask('boss', true).in).toBe(true);
    door.entered('boss');
    expect(door.stats).toMatchObject({ inside: 3, waiting: 1 });
  });

  it('a lost connection: back in within minutes, over the cap if somebody took the place; later it is the line', () => {
    const { door, pass, full } = doorOf(2);
    full();
    door.ask('a');
    door.left('p0');
    pass(HOLD_MS + 1);
    expect(door.ask('a').in).toBe(true);
    door.entered('a');
    pass(60_000);
    expect(door.ask('p0').in).toBe(true);
    door.entered('p0');
    expect(door.stats.inside).toBe(3);
    door.left('p1');
    pass(BACK_MS);
    expect(door.ask('p1').in).toBe(false);
  });

  it('a restart: everybody comes back, one after another, with their places held; the line stands as it stood', () => {
    const before = doorOf(60);
    const ids = before.full();
    before.door.ask('first');
    before.door.ask('second');
    const file = JSON.stringify(before.door.snapshot());

    let t = before.now() + 60_000;
    const door = new Door(60, () => t);
    door.restore(parseSnapshot(file)!);
    const answers = new Map(ids.map((id) => [id, door.ask(id)]));
    expect([...answers.values()].filter((a) => a.in).length).toBe(BURST);
    for (const [id, a] of answers) if (a.in) door.entered(id);
    // the line did not get in between
    expect(wait(door.ask('second'))).toMatchObject({ returning: false, ahead: 1, waiting: 2 });
    // each asks again when told to, and is in then: nobody twice in the same second as everybody else
    const at = new Map<number, number>();
    const start = t;
    for (const [id, a] of [...answers].filter(([, a]) => !a.in).sort((x, y) => wait(x[1]).pollS - wait(y[1]).pollS)) {
      const w = wait(a);
      expect(w.returning).toBe(true);
      t = start + w.pollS * 1000;
      at.set(w.pollS, (at.get(w.pollS) ?? 0) + 1);
      expect(door.ask(id).in, id).toBe(true);
      door.entered(id);
    }
    expect(Math.max(...at.values())).toBeLessThanOrEqual(RATE_PER_S);
    expect(t - start).toBeLessThan(25_000);
    t = start + RESTART_HOLD_MS + 1;
    expect(door.ask('first').in).toBe(false);
    door.left(ids[0]!);
    t += HOLD_MS;
    expect(door.ask('second').in).toBe(false);
    expect(door.ask('first').in).toBe(true);
  });

  it('the places of those who do not come back after a restart go to the line', () => {
    const before = doorOf(3);
    before.full();
    before.door.ask('a');
    let t = before.now() + 30_000;
    const door = new Door(3, () => t);
    door.restore(before.door.snapshot());
    expect(door.ask('a').in).toBe(false);
    for (let s = 0; s < RESTART_HOLD_MS; s += 5_000) {
      t += 5_000;
      door.ask('a');
    }
    expect(door.ask('a').in).toBe(true);
  });

  it('an old file, or one that is not one, is nobody', () => {
    const before = doorOf(2);
    before.full();
    const t = before.now() + SNAPSHOT_MAX_AGE_MS + 1;
    const door = new Door(2, () => t);
    door.restore(before.door.snapshot());
    expect(door.stats).toMatchObject({ inside: 0, held: 0, waiting: 0 });
    for (const text of ['', '{', 'null', '[]', '{"at":1,"inside":[1],"line":[],"recent":[]}', '{"at":1,"inside":[],"line":[],"recent":[["a"]]}']) expect(parseSnapshot(text)).toBeNull();
  });
});

describe('the guard', () => {
  it('a server short of breath lets nobody new in, whoever was in comes back; it opens again once it has air', () => {
    const { door, pass, full } = doorOf(50);
    full(10);
    for (let i = 0; i < 20; i++) door.strain(0.97, 5);
    expect(door.stats.shut).toBe(true);
    pass(5_000);
    expect(wait(door.ask('a'))).toMatchObject({ ahead: 0, etaS: null });
    door.left('p0');
    pass(1_000);
    expect(door.ask('p0').in).toBe(true);
    // between the two numbers it stays as it is
    for (let i = 0; i < 20; i++) door.strain(0.78, 5);
    expect(door.stats.shut).toBe(true);
    for (let i = 0; i < 20; i++) door.strain(0.4, 5);
    expect(door.ask('a').in).toBe(true);
  });

  it('a thread that wakes late counts too (no memory, a slow disk), one hiccup does not', () => {
    const { door } = doorOf(50);
    door.strain(0.2, 3_000);
    expect(door.stats.shut).toBe(false);
    for (let i = 0; i < 10; i++) door.strain(0.2, 400);
    expect(door.stats.shut).toBe(true);
  });
});

describe('a real server with a cap', () => {
  it('a stop writes down whoever left a moment before it', async () => {
    const s = await startServer();
    const people = await Promise.all(Array.from({ length: 6 }, () => register(s)));
    const rooms = [];
    for (const p of people) rooms.push(await joinSeat(s, p.access, (await api(s, 'POST', '/zone/enter', p.access, { zoneId: 'mirevale' })).body.seat as SeatReservation));
    await waitFor(() => s.booted.runtime.presenceStore.size === 6, 5_000);
    for (const j of rooms) void j.room.leave(true);
    await waitFor(() => s.booted.runtime.presenceStore.size < 6, 5_000);
    await s.booted.stop();
    // every play clock was stopped by its player's leaving, none left for the next start to clear
    const running = await s.repos.db.transaction((tx) => s.repos.runs.stopAll(tx));
    await s.db.close();
    expect(running).toBe(0);
  }, 60_000);

  it('the third waits, goes in when a place comes free, and a restart remembers all of them', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'ewa-door-'));
    const s = await startServer({ MAX_PLAYERS: 2, DATA_DIR: dir });
    try {
      const enter = (access: string) => api(s, 'POST', '/zone/enter', access, { zoneId: 'mirevale' });
      const [a, b, c, boss] = [await register(s), await register(s), await register(s), await register(s)];
      const joinA = await joinSeat(s, a.access, (await enter(a.access)).body.seat as SeatReservation);
      const joinB = await joinSeat(s, b.access, (await enter(b.access)).body.seat as SeatReservation);
      await waitFor(() => s.booted.runtime.door.stats.inside === 2, 5_000);

      const full = await enter(c.access);
      expect(full.status).toBe(503);
      expect(WorldFullErr.parse(full.body) satisfies WorldFull).toMatchObject({ returning: false, ahead: 0, waiting: 1, etaS: null });

      // an admin goes past the line (the token says so, signed by us)
      await rawQuery(s.db, 'update players set is_admin = true where id = $1', [boss.id]);
      const login = await api(s, 'POST', '/auth/login', null, { username: boss.username, password: 'correct horse battery' });
      expect((await enter(login.body.access)).status).toBe(200);

      // a crossing is not asked anything, however full the world is
      expect(s.booted.runtime.door.stats).toMatchObject({ inside: 2, entering: 1, waiting: 1 });

      // the one who lost the connection is back in at once
      await joinB.room.leave(true);
      await waitFor(() => s.booted.runtime.door.stats.inside === 1, 5_000);
      expect((await enter(c.access)).status).toBe(503);
      const again = await enter(b.access);
      expect(again.status).toBe(200);
      const back = await joinSeat(s, b.access, again.body.seat as SeatReservation);

      // two leave for good
      s.time.advance(31_000);
      await back.room.leave(true);
      await joinA.room.leave(true);
      await waitFor(() => s.booted.runtime.door.stats.inside === 0, 5_000);
      s.time.advance(HOLD_MS + 1_000);
      expect((await enter(c.access)).status).toBe(200);
      await enter(a.access);
    } finally {
      await s.stop();
      const kept = parseSnapshot(readFileSync(join(dir, 'door.json'), 'utf8'));
      expect(kept?.inside.length).toBeGreaterThanOrEqual(1);
      rmSync(dir, { recursive: true, force: true });
    }
  }, 120_000);
});
