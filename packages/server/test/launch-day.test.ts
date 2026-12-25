/**
 * A public launch (IMPLEMENTATION-NOTES "A crowd arrives"): many people behind one address, passwords hashed off the
 * game's thread, names that pose as staff, and who may use the NPC model.
 */
import { performance } from 'node:perf_hooks';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { SeatReservation } from '@ewa/protocol';
import { nameRefusal } from '../src/chat/names';
import { HashPool, HashPoolBusy } from '../src/rest/hashPool';
import { hashPassword, verifyPassword } from '../src/rest/auth';
import { LIMITS, ipScope, socketIp } from '../src/rest/rateLimit';
import { MAX_SOCKETS_PER_IP } from '../src/server';
import { zoneRoomById } from '../src/rooms/matchmaking';
import { api, joinSeat, register, sleep, startServer, uniqueName } from './helpers';
import type { TestServer } from './helpers';

let s: TestServer;
beforeAll(async () => {
  s = await startServer();
}, 120_000);
afterAll(async () => {
  await s?.stop();
}, 60_000);

const signUp = (name: string, ip: string, over: Record<string, unknown> = {}) =>
  s.booted.rest.inject({ method: 'POST', url: '/auth/register', payload: { username: name, email: `${name}@test.ewa`, password: 'correct horse battery', starter: 'glimfin', ...over }, remoteAddress: ip });

describe('password hashing', () => {
  it('leaves the event loop free while a burst of sign-ups is hashed', async () => {
    await hashPassword('warm the workers up');
    let ticks = 0;
    const t = setInterval(() => (ticks += 1), 5);
    const before = performance.eventLoopUtilization();
    const phcs = await Promise.all(Array.from({ length: 16 }, (_, i) => hashPassword(`password ${i}`)));
    const busy = performance.eventLoopUtilization(before).utilization;
    clearInterval(t);
    expect(new Set(phcs).size).toBe(16);
    expect(ticks).toBeGreaterThan(5);
    expect(busy).toBeLessThan(0.5);
    expect(await verifyPassword(phcs[3]!, 'password 3')).toBe(true);
    expect(await verifyPassword(phcs[3]!, 'password 4')).toBe(false);
  }, 60_000);

  it('refuses instead of queueing without end, and goes on after a failed job', async () => {
    const pool = new HashPool(1, 2);
    const job = { fn: 'argon2Verify', options: { password: 'x', hash: 'not a hash' } } as const;
    const runs = [pool.run(job), pool.run(job), pool.run(job), pool.run(job)];
    const got = await Promise.allSettled(runs);
    // one runs, two wait, the fourth is turned away
    expect(got.map((r) => r.status)).toEqual(['rejected', 'rejected', 'rejected', 'rejected']);
    expect((got[3] as PromiseRejectedResult).reason).toBeInstanceOf(HashPoolBusy);
    expect((got[0] as PromiseRejectedResult).reason).not.toBeInstanceOf(HashPoolBusy);
    expect(pool.waiting).toBe(0);
  });
});

describe('many players behind one address', () => {
  it('a school class signs up and logs in from one address; a script making accounts is stopped', async () => {
    const ip = '203.0.113.7';
    const names = Array.from({ length: 30 }, () => uniqueName('cls'));
    const made = await Promise.all(names.map((n) => signUp(n, ip)));
    expect(made.map((r) => r.statusCode)).toEqual(names.map(() => 200));
    const logins = await Promise.all(names.map((n) => s.booted.rest.inject({ method: 'POST', url: '/auth/login', payload: { username: n, password: 'correct horse battery' }, remoteAddress: ip })));
    expect(logins.every((r) => r.statusCode === 200)).toBe(true);
    for (let i = 30; i < LIMITS.register.max; i++) await s.booted.runtime.limiter.allow(`ip:${ip}`, 'register');
    expect((await signUp(uniqueName('cls'), ip)).statusCode).toBe(429);
  }, 60_000);

  it('one account takes ten wrong passwords from an address, and a hundred from everywhere; its owner still gets in', async () => {
    const a = await register(s);
    const login = async (ip: string, password: string): Promise<number> => (await s.booted.rest.inject({ method: 'POST', url: '/auth/login', payload: { username: a.username, password }, remoteAddress: ip })).statusCode;
    const tries: number[] = [];
    for (let i = 0; i < LIMITS.login.max + 1; i++) tries.push(await login('198.51.101.1', 'wrong password'));
    expect(tries.slice(0, -1).every((c) => c === 401)).toBe(true);
    expect(tries.at(-1)).toBe(429);
    // somebody else's wrong guesses do not lock the door for the one who has the key
    expect(await login('198.51.101.2', 'correct horse battery')).toBe(200);
    for (let i = 0; i < LIMITS.loginName.max; i++) await s.booted.runtime.limiter.allow(`user:${a.username}`, 'loginName');
    expect(await login('198.51.101.3', 'correct horse battery')).toBe(429);
  }, 60_000);

  it('an IPv6 subscriber is one address, however many it uses', () => {
    expect(ipScope('2001:db8:1:2:aaaa::1')).toBe(ipScope('2001:db8:1:2:bbbb:0:0:9'));
    expect(ipScope('2001:db8:1:2::1')).not.toBe(ipScope('2001:db8:1:3::1'));
    expect(ipScope('2001:db8::1')).toBe('2001:db8:0:0');
    expect(ipScope('::ffff:203.0.113.7')).toBe('203.0.113.7');
    expect(ipScope('203.0.113.7')).toBe('203.0.113.7');
  });

  it('the socket cap counts the address the proxy saw, not one the client wrote', () => {
    const headers = new Headers({ 'x-real-ip': '1.2.3.4', 'x-forwarded-for': '5.6.7.8, 203.0.113.7' });
    expect(socketIp({ headers, ip: '1.2.3.4' })).toBe('203.0.113.7');
    expect(socketIp({ headers: new Headers(), ip: '127.0.0.1' })).toBe('127.0.0.1');
    expect(MAX_SOCKETS_PER_IP).toBeGreaterThanOrEqual(60);
  });
});

describe('names', () => {
  it('nobody new poses as staff or carries a slur', () => {
    for (const n of ['admin', 'admin_1', '4dm1n', 'the_admin', 'adminredouane', 'sysadmin', 'moderator7', 'mod', 'mod_42', 'ewamon', 'ewamon_team', 'ewam0n', 'staff', 'game_master', 'support', 'server', 'admln', 'adm1n', 'ewarnon', 'modteam', 'team_mod', 'gamemod', 'supportteam', 'the_real_admin']) expect(nameRefusal(n), n).toBe('reservedName');
    for (const n of ['fuck_you', 'xfuckx', 'f_u_c_k', 'n1gger', 'kankerjong', 'kut_joch']) expect(nameRefusal(n), n).toBe('blockedWord');
    for (const n of ['redouane', 'badminton_fan', 'modest', 'devon', 'spicey', 'flagship', 'serverless', 'mira', 'x_x_x', '12345', 'cocoa', 'supporter', 'rooted', 'classic_gamer', 'torpedo', 'grapefruit', 'therapist', 'team_rocket', 'gamer', 'lars', 'milan', 'arnold', 'sakuta']) expect(nameRefusal(n), n).toBeNull();
  });

  it('registering one answers 400 on the username field, before any hash or row', async () => {
    const res = await signUp('ewamon_admin', '203.0.113.9');
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({ code: 'reservedName', field: 'username' });
  });
});

describe('the NPC model', () => {
  it('the gate lets signed-in players through, up to their rate, and nobody else', async () => {
    expect((await api(s, 'GET', '/npc/llm/gate', null)).status).toBe(401);
    const a = await register(s);
    const got: number[] = [];
    for (let i = 0; i < LIMITS.llm.max + 1; i++) got.push((await api(s, 'GET', '/npc/llm/gate', a.access)).status);
    expect(got.slice(0, -1).every((c) => c === 204)).toBe(true);
    expect(got.at(-1)).toBe(429);
  }, 60_000);
});

describe('a zone with more players than one room', () => {
  it('a rush at an empty town opens each room once; whoever has a friend there gets the room the friend is in', async () => {
    const small = await startServer({ ZONE_CAPACITY: 3 });
    try {
      const people = await Promise.all(Array.from({ length: 8 }, () => register(small)));
      const enter = async (access: string): Promise<SeatReservation> => {
        const r = await api(small, 'POST', '/zone/enter', access, { zoneId: 'mirevale' });
        expect(r.status).toBe(200);
        return r.body.seat as SeatReservation;
      };
      const seats = await Promise.all(people.slice(0, 7).map((p) => enter(p.access)));
      const rooms = small.booted.runtime.metrics.all();
      expect(rooms.map((m) => m.shard).sort()).toEqual([0, 1, 2]);
      const roomOf = (shard: number): string => rooms.find((m) => m.shard === shard)!.roomId;
      const inShard = (shard: number): number[] => seats.flatMap((x, i) => (x.roomId === roomOf(shard) ? [i] : []));
      expect([0, 1, 2].map((n) => inShard(n).length)).toEqual([3, 3, 1]);

      // one takes a seat in the first room, the friend in the third; the seats nobody took run out, so both have space
      const other = inShard(0)[0]!;
      const mira = people[inShard(2)[0]!]!;
      const tobin = people[7]!;
      const joined = [await joinSeat(small, people[other]!.access, seats[other]!), await joinSeat(small, mira.access, seats[inShard(2)[0]!]!)];
      expect((await api(small, 'POST', '/friends/request', tobin.access, { username: mira.username })).status).toBe(200);
      expect((await api(small, 'POST', '/friends/accept', mira.access, { username: tobin.username })).status).toBe(200);
      const clients = async (id: string): Promise<number> => (await zoneRoomById(id))?.clients ?? 0;
      for (let k = 0; k < 120 && (await clients(roomOf(0))) > 1; k++) await sleep(250);
      expect(await clients(roomOf(0))).toBe(1);
      expect((await enter(tobin.access)).roomId).toBe(roomOf(2));
      for (const j of joined) await j.room.leave(true);
    } finally {
      await small.stop();
    }
  }, 120_000);
});
