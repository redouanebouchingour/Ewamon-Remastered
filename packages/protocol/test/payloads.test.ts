/**
 * §4.3 / 50.4.3 payloads.test.ts — every one of the 22 CLIENT_MESSAGES schemas accepts its
 * documented example and rejects ≥ 3 malformed payloads (wrong type, out of range, oversize
 * string / non-uuid / missing field). Unknown keys are STRIPPED (zod v4 `z.object` default), and
 * an unknown message type is a typed 'unknownType' rejection.
 */
import { describe, expect, it } from 'vitest';
import {
  CLIENT_MESSAGES,
  CLIENT_MESSAGE_COUNT,
  CLIENT_MESSAGE_LIMITS,
  CLIENT_MESSAGE_TYPES,
  CLIENT_MSG,
  isClientMessageType,
  parseClientMessage,
  RANKED_WINDOW,
  rankedWindow,
  EMOTE_MAX,
  emoteLengthMs,
} from '../src/index';
import type { ClientMessageType } from '../src/index';

const U1 = '11111111-1111-4111-8111-111111111111';
const U2 = '22222222-2222-4222-8222-222222222222';
const long = (n: number): string => 'x'.repeat(n);

interface Case {
  readonly valid: Record<string, unknown>;
  readonly invalid: readonly Record<string, unknown>[];
}

const CASES: Record<ClientMessageType, Case> = {
  input: {
    valid: { seq: 1, x: 0.5, z: 6, angle: 0.1, running: false, dtMs: 50 },
    invalid: [
      { seq: 1, x: 0.5, z: 6, angle: 0.1, running: false, dtMs: 0 }, // dtMs boundary - 1
      { seq: 1, x: 0.5, z: 6, angle: 0.1, running: false, dtMs: 101 }, // dtMs boundary + 1
      { seq: 0x1_0000_0000, x: 0, z: 0, angle: 0, running: false, dtMs: 50 }, // seq > uint32
      { seq: -1, x: 0, z: 0, angle: 0, running: false, dtMs: 50 },
      { seq: 1.5, x: 0, z: 0, angle: 0, running: false, dtMs: 50 }, // non-integer seq
      { seq: 1, x: Number.NaN, z: 0, angle: 0, running: false, dtMs: 50 }, // non-finite x
      { seq: 1, x: Number.POSITIVE_INFINITY, z: 0, angle: 0, running: false, dtMs: 50 },
      { seq: 1, x: '0', z: 0, angle: 0, running: false, dtMs: 50 }, // wrong type
      { seq: 1, x: 0, z: 0, angle: 0, running: 'yes', dtMs: 50 },
      { seq: 1, x: 0, z: 0, angle: 0, running: false }, // missing dtMs
      { seq: 1, x: 0, z: 0, angle: 0, running: false, dtMs: 50, bike: 'yes' }, // Phase D11: bike is a boolean
    ],
  },
  emote: {
    valid: { emote: 3 },
    invalid: [{ emote: 0 }, { emote: 15 }, { emote: '3' }, { emote: 2.5 }, {}],
  },
  chat: {
    valid: { text: 'hello there' },
    invalid: [{ text: '' }, { text: long(121) }, { text: 42 }, {}],
  },
  interact: {
    valid: { targetId: 'wynn', kind: 'npc' },
    invalid: [
      { targetId: '', kind: 'npc' },
      { targetId: long(65), kind: 'npc' },
      { targetId: 'wynn', kind: 'boss' }, // not in the enum
      { targetId: 7, kind: 'npc' },
      { kind: 'npc' },
    ],
  },
  engageSpawn: {
    valid: { spawnId: 'spawn-12' },
    invalid: [{ spawnId: '' }, { spawnId: long(65) }, { spawnId: null }, {}],
  },
  throwOrb: {
    valid: { orb: 'prism_orb', yaw: 1.2, pitch: 0.3 },
    invalid: [{ orb: '', yaw: 0, pitch: 0 }, { orb: 'prism_orb', yaw: 0, pitch: 2 }, { orb: 'prism_orb', yaw: Number.NaN, pitch: 0 }, { orb: 'prism_orb' }],
  },
  leadStrike: {
    valid: { spawnId: 'ewa_utopia:w12' },
    invalid: [{}, { spawnId: '' }, { spawnId: long(65) }, { spawnId: 3 }],
  },
  updraft: {
    valid: { id: 'storm_east' },
    invalid: [{}, { id: '' }, { id: long(33) }, { id: 3 }],
  },
  windRound: {
    valid: { action: 'start' },
    invalid: [{}, { action: 'finish' }, { action: 3 }],
  },
  ringForge: {
    valid: { action: 'strike', place: 4 },
    invalid: [{}, { action: 'strike' }, { action: 'strike', place: 5 }, { action: 'strike', place: 1.5 }, { action: 'start', order: 'old' }, { action: 'start', order: null, metal: 'gold' }, { action: 'wear', id: 'mine' }, { action: 'made', code: 'c333331' }],
  },
  nightLine: {
    valid: { action: 'tie', post: 'west' },
    invalid: [{}, { action: 'tie' }, { action: 'tie', post: '' }, { action: 'tie', post: 7 }, { action: 'whole', dm: 1 }],
  },
  homeward: {
    valid: { action: 'ask', door: 'thatch' },
    invalid: [{}, { action: 'ask' }, { action: 'ask', door: '' }, { action: 'home', light: 'linnet' }, { action: 'walk', x: 1, z: 1 }],
  },
  battleAction: {
    valid: { battleId: U1, turn: 1, action: { kind: 'move', move: 'tackle' } },
    invalid: [
      { battleId: 'not-a-uuid', turn: 1, action: { kind: 'move', move: 'tackle' } },
      { battleId: U1, turn: 0, action: { kind: 'move', move: 'tackle' } },
      { battleId: U1, turn: 1, action: { kind: 'switch', to: 6 } }, // switch.to boundary + 1
      { battleId: U1, turn: 1, action: { kind: 'switch', to: -1 } },
      { battleId: U1, turn: 1, action: { kind: 'move', move: long(41) } },
      { battleId: U1, turn: 1, action: { kind: 'item', item: 'potion', target: 6 } },
      { battleId: U1, turn: 1, action: { kind: 'catch' } }, // missing orb
      { battleId: U1, turn: 1, action: { kind: 'dance' } }, // unknown discriminant
      { battleId: U1, turn: 1, action: 'move' },
    ],
  },
  battleResync: {
    valid: { battleId: U1 },
    invalid: [{ battleId: 'nope' }, { battleId: 1 }, {}, { battleId: `${U1}0` }],
  },
  challenge: {
    valid: { targetId: U2 },
    invalid: [{ targetId: 'bob' }, { targetId: 12 }, {}],
  },
  challengeReply: {
    valid: { fromId: U2, accept: true },
    invalid: [{ fromId: 'bob', accept: true }, { fromId: U2, accept: 'yes' }, { fromId: U2 }, { accept: true }],
  },
  tradeRequest: {
    valid: { targetId: U2 },
    invalid: [{ targetId: '' }, { targetId: U2.slice(1) }, { targetId: {} }],
  },
  tradeReply: {
    valid: { tradeId: U1, accept: false },
    invalid: [{ tradeId: 'x', accept: false }, { tradeId: U1, accept: 0 }, { tradeId: U1 }],
  },
  tradeOffer: {
    valid: { tradeId: U1, creatureIds: [U2], money: 500 },
    invalid: [
      { tradeId: U1, creatureIds: new Array(7).fill(U2), money: 0 }, // length 7
      { tradeId: U1, creatureIds: ['c1'], money: 0 }, // non-uuid creature
      { tradeId: U1, creatureIds: [], money: -1 },
      { tradeId: U1, creatureIds: [], money: 1.5 },
      { tradeId: U1, creatureIds: U2, money: 0 }, // wrong type
    ],
  },
  tradeConfirm: {
    valid: { tradeId: U1, offerHash: 'deadbeef' },
    invalid: [
      { tradeId: U1, offerHash: 'deadbee' }, // length 7
      { tradeId: U1, offerHash: 'deadbeef0' }, // length 9
      { tradeId: 'nope', offerHash: 'deadbeef' },
      { tradeId: U1, offerHash: 0xdeadbeef },
    ],
  },
  tradeCancel: {
    valid: { tradeId: U1 },
    invalid: [{ tradeId: '' }, { tradeId: 5 }, {}],
  },
  raidJoin: {
    valid: { raidId: U1 },
    invalid: [{ raidId: 'raid' }, { raidId: null }, {}],
  },
  raidReady: {
    valid: { raidId: U1 },
    invalid: [{ raidId: 'raid' }, { raidId: true }, {}],
  },
  raidAction: {
    valid: { raidId: U1, round: 2, action: { kind: 'item', item: 'potion', target: 0 } },
    invalid: [
      { raidId: U1, round: 0, action: { kind: 'flee' } },
      { raidId: U1, round: 1, action: { kind: 'move', move: '' } },
      { raidId: 'x', round: 1, action: { kind: 'forfeit' } },
      { raidId: U1, round: 1 },
    ],
  },
  raidCatch: {
    valid: { raidId: U1, orb: 'spark_orb' },
    invalid: [{ raidId: U1, orb: '' }, { raidId: U1, orb: long(41) }, { raidId: 'x', orb: 'spark_orb' }, { raidId: U1 }],
  },
  raidLeave: {
    valid: { raidId: U1 },
    invalid: [{ raidId: '' }, { raidId: [] }, {}],
  },
  handoverAck: {
    valid: { roomId: 'room-abc', seat: 'sess-xyz' },
    invalid: [{ roomId: '', seat: 'sess' }, { roomId: 'room', seat: '' }, { roomId: 1, seat: 'sess' }, { roomId: 'room' }],
  },
  rest: { valid: { to: 'healer' }, invalid: [{}, { to: 'solenne' }, 'healer'] },
  fastTravel: {
    valid: { zoneId: 'cinderhold' },
    invalid: [{ zoneId: 'atlantis' }, { zoneId: '' }, { zoneId: 3 }, {}],
  },
  // Phase D9: the cast heading (the server samples water along it from the player's accepted pose)
  fish: {
    valid: { angle: 1.25 },
    invalid: [{}, { angle: '1' }, { angle: Number.NaN }, { angle: Number.POSITIVE_INFINITY }],
  },
  // Phase D13: join / leave the ranked queue
  rankedQueue: {
    valid: { action: 'join' },
    invalid: [{}, { action: 'cancel' }, { action: 1 }, { action: null }],
  },
  // Phase D14: the battle tower — start with exactly three picks, next, quit
  tower: {
    valid: { action: 'start', picks: [U1, U2, 'c3'] },
    invalid: [{}, { action: 'start' }, { action: 'start', picks: [U1, U2] }, { action: 'start', picks: [U1, U2, U1, U2] }, { action: 'start', picks: [U1, U2, ''] }, { action: 'retire' }],
  },
  // followers with field powers: burn / dig / dive a spot by id, sense 'here'
  fieldPower: {
    valid: { power: 'dig', targetId: 'camp' },
    invalid: [{}, { power: 'fly', targetId: 'camp' }, { power: 'dig' }, { power: 'dig', targetId: '' }, { power: 'dive', targetId: long(65) }],
  },
  camp: {
    valid: { action: 'raid' },
    invalid: [{}, { action: 'burn' }, null],
  },
  // the Dreamrift: pick / ready / begin / relic / descend
  dream: {
    valid: { action: 'relic', relicId: 'dream_lucid_fang', holderId: 'dream:c1' },
    invalid: [{}, { action: 'pick', picks: [] }, { action: 'pick', picks: ['a', 'b', 'c', 'd'] }, { action: 'relic', relicId: 'x' }, { action: 'ready' }, { action: 'wake' }],
  },
  den: {
    valid: { action: 'vote', tunnel: 1 },
    invalid: [{}, { action: 'vote', tunnel: 2 }, { action: 'pick', picks: [] }, { action: 'swap' }, { action: 'descend' }],
  },
  sceneState: {
    valid: { on: true, id: 'first_witness' },
    invalid: [{}, { on: true }, { on: 1, id: 'opening' }, { on: true, id: 'x' }, { on: false, id: 'a'.repeat(41) }, { on: true, id: 'Rift Edge' }],
  },
};

describe('§4.3 CLIENT_MESSAGES', () => {
  it('has exactly 37 keys, in the spine order', () => {
    expect(Object.keys(CLIENT_MESSAGES)).toHaveLength(37);
    expect(CLIENT_MESSAGE_COUNT).toBe(37);
    expect(CLIENT_MESSAGE_TYPES).toEqual([
      'input', 'emote', 'chat', 'interact', 'engageSpawn', 'throwOrb', 'leadStrike', 'updraft', 'windRound', 'ringForge', 'nightLine', 'homeward',
      'battleAction', 'battleResync', 'challenge', 'challengeReply',
      'tradeRequest', 'tradeReply', 'tradeOffer', 'tradeConfirm', 'tradeCancel',
      'raidJoin', 'raidReady', 'raidAction', 'raidCatch', 'raidLeave',
      'handoverAck', 'fastTravel', 'rest', 'fish', 'rankedQueue', 'tower', 'fieldPower', 'camp', 'dream', 'den', 'sceneState',
    ]);
    expect(Object.keys(CASES).sort()).toEqual([...CLIENT_MESSAGE_TYPES].sort());
    expect(Object.keys(CLIENT_MESSAGE_LIMITS).sort()).toEqual([...CLIENT_MESSAGE_TYPES].sort());
    for (const t of CLIENT_MESSAGE_TYPES) expect(CLIENT_MSG[t]).toBe(t);
  });

  for (const type of CLIENT_MESSAGE_TYPES) {
    const c = CASES[type];
    describe(type, () => {
      it('accepts the documented valid example', () => {
        const r = CLIENT_MESSAGES[type].safeParse(c.valid);
        expect(r.success, JSON.stringify(r.success ? null : r.error.issues)).toBe(true);
        const p = parseClientMessage(type, c.valid);
        expect(p.ok).toBe(true);
        if (p.ok) {
          expect(p.message.type).toBe(type);
          expect(p.message.payload).toEqual(c.valid);
        }
      });

      it(`rejects ${c.invalid.length} malformed payloads (≥ 3) with a typed invalidPayload`, () => {
        expect(c.invalid.length).toBeGreaterThanOrEqual(3);
        for (const bad of c.invalid) {
          expect(CLIENT_MESSAGES[type].safeParse(bad).success, JSON.stringify(bad)).toBe(false);
          const p = parseClientMessage(type, bad);
          expect(p.ok).toBe(false);
          if (!p.ok) {
            expect(p.reason).toBe('invalidPayload');
            if (p.reason === 'invalidPayload') {
              expect(p.type).toBe(type);
              expect(p.issues.length).toBeGreaterThan(0);
            }
          }
        }
      });

      it('rejects non-object payloads', () => {
        for (const bad of [null, undefined, 'string', 42, [], true]) {
          expect(CLIENT_MESSAGES[type].safeParse(bad).success).toBe(false);
        }
      });

      it('STRIPS unknown keys (zod v4 z.object default)', () => {
        const r = CLIENT_MESSAGES[type].safeParse({ ...c.valid, __proto__x: 1, extra: 'ignored' });
        expect(r.success).toBe(true);
        if (r.success) expect(r.data).toEqual(c.valid);
      });
    });
  }

  it('unknown message type → typed unknownType (no handler, never invalidPayload)', () => {
    for (const t of ['progressionDelta', 'inventoryDelta', 'battleEnd', 'INPUT', '', 'constructor', 'toString', '__proto__']) {
      expect(isClientMessageType(t)).toBe(false);
      const p = parseClientMessage(t, {});
      expect(p).toEqual({ ok: false, reason: 'unknownType', type: t });
    }
    expect(parseClientMessage(undefined, {})).toEqual({ ok: false, reason: 'unknownType', type: 'undefined' });
    expect(parseClientMessage(7, {})).toEqual({ ok: false, reason: 'unknownType', type: '7' });
  });

  it('a progressionDelta-shaped object sent as a client message matches no schema', () => {
    const forged = {
      type: 'progressionDelta', badges: ['bloom'], trainerExp: 99999, trainerLevel: 100, rating: 9999,
      dexSeen: null, dexCaught: null, flags: ['badge:ascend'], questProgress: null,
    };
    expect(parseClientMessage(forged.type, forged).ok).toBe(false);
    for (const type of CLIENT_MESSAGE_TYPES) {
      expect(CLIENT_MESSAGES[type].safeParse(forged).success, type).toBe(false);
    }
  });

  it('rate-limit table matches §4.3', () => {
    expect(CLIENT_MESSAGE_LIMITS.input).toEqual({ max: 30, windowMs: 1000 });
    expect(CLIENT_MESSAGE_LIMITS.emote).toEqual({ max: 1, windowMs: 1500 });
    expect(CLIENT_MESSAGE_LIMITS.chat).toEqual({ max: 4, windowMs: 4000 });
    expect(CLIENT_MESSAGE_LIMITS.interact).toEqual({ max: 4, windowMs: 1000 });
    expect(CLIENT_MESSAGE_LIMITS.engageSpawn).toEqual({ max: 2, windowMs: 1000 });
    expect(CLIENT_MESSAGE_LIMITS.battleAction).toEqual({ max: 4, windowMs: 1000 });
    expect(CLIENT_MESSAGE_LIMITS.battleResync).toEqual({ max: 4, windowMs: 1000 });
    expect(CLIENT_MESSAGE_LIMITS.challenge).toEqual({ max: 3, windowMs: 5000 });
    expect(CLIENT_MESSAGE_LIMITS.tradeRequest).toEqual({ max: 3, windowMs: 5000 });
    for (const k of ['raidJoin', 'raidReady', 'raidAction', 'raidCatch', 'raidLeave'] as const) {
      expect(CLIENT_MESSAGE_LIMITS[k]).toEqual({ max: 4, windowMs: 1000 });
    }
    expect(CLIENT_MESSAGE_LIMITS.fish).toEqual({ max: 1, windowMs: 1500 });
    expect(CLIENT_MESSAGE_LIMITS.rankedQueue).toEqual({ max: 4, windowMs: 5000 });
    expect(CLIENT_MESSAGE_LIMITS.tower).toEqual({ max: 4, windowMs: 1000 });
  });

  it('Phase D13: the ranked window starts at ±100, widens 50 every 10 s and stops at 400', () => {
    expect(rankedWindow(0)).toBe(RANKED_WINDOW.base);
    expect(rankedWindow(9_999)).toBe(100);
    expect(rankedWindow(10_000)).toBe(150);
    expect(rankedWindow(30_000)).toBe(250);
    expect(rankedWindow(10 * 60_000)).toBe(RANKED_WINDOW.max);
    expect(rankedWindow(-5)).toBe(100);
  });

  it('the emote wheel: emotes up to EMOTE_MAX, each with its own length (1..6 keep 2 s, the breakdance 6 s)', () => {
    expect(CLIENT_MESSAGES.emote.safeParse({ emote: EMOTE_MAX }).success).toBe(true);
    expect(CLIENT_MESSAGES.emote.safeParse({ emote: EMOTE_MAX + 1 }).success).toBe(false);
    for (let n = 1; n <= 6; n++) expect(emoteLengthMs(n)).toBe(2_000);
    expect(emoteLengthMs(7)).toBe(6_000);
    for (let n = 8; n <= EMOTE_MAX; n++) expect(emoteLengthMs(n)).toBeGreaterThan(2_000);
  });

  it('Phase D10/D11: interact names obstacles; input carries an optional bike flag', () => {
    expect(CLIENT_MESSAGES.interact.safeParse({ targetId: 'mire_route.thicket', kind: 'obstacle' }).success).toBe(true);
    const ride = CLIENT_MESSAGES.input.safeParse({ seq: 2, x: 1, z: 1, angle: 0, running: false, dtMs: 50, bike: true });
    expect(ride.success && ride.data.bike).toBe(true);
  });

  it('followers: input carries an optional glide (take-off point + unit direction)', () => {
    const glide = CLIENT_MESSAGES.input.safeParse({ seq: 3, x: 1, z: 1, angle: 0, running: true, dtMs: 50, glide: { x: 0.5, z: 0.5, dx: 0.6, dz: 0.8 } });
    expect(glide.success && glide.data.glide?.dz).toBe(0.8);
    expect(CLIENT_MESSAGES.input.safeParse({ seq: 3, x: 1, z: 1, angle: 0, running: true, dtMs: 50, glide: { x: 0, z: 0, dx: 2, dz: 0 } }).success).toBe(false);
    expect(CLIENT_MESSAGES.input.safeParse({ seq: 3, x: 1, z: 1, angle: 0, running: true, dtMs: 50, glide: { x: 0, z: 0 } }).success).toBe(false);
  });
});
