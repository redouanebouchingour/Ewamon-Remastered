/**
 * §4.4 — the ServerMessage union: one example of every variant parses (incl. chat, dm, storyBeat
 * and a handover whose seat is a SeatReservation object); malformed ones are rejected with a typed
 * reason.
 */
import { describe, expect, it } from 'vitest';
import {
  HandoverMsg,
  SERVER_MESSAGES,
  SERVER_MESSAGE_TYPES,
  SERVER_MSG,
  SeatReservationSchema,
  ServerMessageSchema,
  digestBattleState,
  parseServerMessage,
  tradeOfferHash,
} from '../src/index';
import type { SeatReservation, ServerMessage, ServerMessageType } from '../src/index';
import { ISO, U1, U2, U3, battleState, creature } from './fixtures';

const state = battleState();
const digest = digestBattleState(state);
const seat: SeatReservation = { name: 'zone', sessionId: 'sess-9', roomId: 'room-9', publicAddress: 'ws://a:2567', processId: 'p1' };
void ISO;

const EXAMPLES: { [K in ServerMessageType]: Extract<ServerMessage, { type: K }> } = {
  battleStart: { type: 'battleStart', battleId: U3, format: 'wild', seat: 0, state, events: [{ t: 'turnStart', turn: 1 }], stateDigest: digest },
  battleEvents: {
    type: 'battleEvents', battleId: U3, turn: 3,
    events: [{ t: 'moveUsed', who: { side: 0, slot: 0 }, move: 'tackle', target: { side: 1, slot: 0 }, ppLeft: 34 }, { t: 'turnEnd', turn: 3 }],
    stateDigest: digest, rng: [9, 8, 7, 6],
  },
  battleResync: { type: 'battleResync', battleId: U3, state, stateDigest: digest },
  battleEnd: {
    type: 'battleEnd', battleId: U3, outcome: { winner: 'caught', slot: 0 },
    rewards: { money: 0, items: {}, trainerExp: 10, ratingDelta: null, badge: null },
  },
  inventoryDelta: { type: 'inventoryDelta', items: { potion: 3, spark_orb: 9 }, money: 2950, creaturesAdded: [creature()], creaturesRemoved: [], creaturesUpdated: [] },
  progressionDelta: {
    type: 'progressionDelta', badges: ['bloom'], trainerExp: 120, trainerLevel: 3, rating: null, dexSeen: ['glimfin'], dexCaught: ['glimfin'],
    flags: ['met_wynn'], questProgress: [{ questId: 'first_catch', objectiveId: 'catch_one', count: 1, done: true }],
  },
  handover: { type: 'handover', roomId: 'room-9', seat, zoneId: 'mire_route', x: 3.5, z: -97.5 },
  challengeReceived: { type: 'challengeReceived', fromId: U2, fromName: 'misty', expiresInMs: 45000 },
  challengeResult: { type: 'challengeResult', targetId: U2, result: 'declined' },
  tradeUpdate: {
    type: 'tradeUpdate', tradeId: U3, phase: 'open',
    offers: [{ playerId: U1, creatureIds: [U2], money: 0, confirmed: false }, { playerId: U2, creatureIds: [], money: 500, confirmed: false }],
    offerHash: tradeOfferHash([{ playerId: U1, creatureIds: [U2], money: 0, confirmed: false }, { playerId: U2, creatureIds: [], money: 500, confirmed: false }]),
  },
  raidEvents: { type: 'raidEvents', raidId: U3, round: 2, events: [{ t: 'damage', target: { side: 1, slot: 0 }, amount: 40 }], stateDigest: digest },
  raidFeed: { type: 'raidFeed', raidId: U3, round: 2, hits: [{ playerId: U2, move: 'tackle', damage: 40, crit: false, effectiveness: 1, grew: true, giant: true }] },
  chat: { type: 'chat', id: U2, name: 'misty', text: 'hi!' },
  dm: { type: 'dm', id: 17, fromId: U2, fromName: 'misty', text: 'trade later?', sentAt: 1_758_369_600_000 },
  storyBeat: { type: 'storyBeat', beatId: 'first_witness', phase: 'start' },
  toast: { type: 'toast', level: 'warn', text: 'The way is barred. You need the Bloom Badge.' },
  trainerSpotted: { type: 'trainerSpotted', trainerId: 'mire_trainer_1' },
  rival: {
    type: 'rival', phase: 'approach', x: 12.5, z: -3,
    rival: {
      name: 'Corin', look: 'casual2_male', temperament: 'brash', signature: 'cindercap', arc: 'frustrated',
      record: { playerWins: 2, rivalWins: 1, draws: 0, meetings: 3 },
      last: { result: 'won', zoneId: 'ash_route', at: '2026-10-24T12:00:00.000Z', words: 'Next time, I win.' },
      team: [{ speciesId: 'pyrecap', level: 21 }, { speciesId: 'flampling', level: 19 }],
    },
  },
  realWeather: { type: 'realWeather', kind: 'rain' },
  error: { type: 'error', code: 'rateLimited', detail: null },
  rankedStatus: { type: 'rankedStatus', state: 'matched', rating: 1012, waitedMs: 0, window: 0, opponent: { name: 'misty', rating: 1040 }, reason: null },
  towerState: { type: 'towerState', phase: 'won', streak: 20, runWins: 20, best: 21, set: 5, fight: 4, picks: ['a', 'b', 'c'], reward: { money: 6000, items: { big_nugget: 1, rarecandy: 1 } }, week: 2971, title: 'Five Floors Up' },
  eggHatched: { type: 'eggHatched', eggId: U3, creature: creature({ level: 1, bandborn: true }), placement: 'party', parents: ['Badlander', 'Rex'], zoneId: 'mirevale' },
  nemesisAmbush: { type: 'nemesisAmbush', battleId: U3, nemesisId: U1, name: 'Scarjaw', title: 'the Unbroken', speciesId: 'dustcub', scar: 'burn', rank: 2, taunt: 'Scarjaw remembers your Pyrekit. It remembers Ember.' },
  nemesisNews: { type: 'nemesisNews', event: 'rose', nemesisId: U1, name: 'Scarjaw', title: 'the Unbroken', speciesId: 'dustcub', scar: 'torn_ear', rank: 1, level: 9 },
  roamerTrail: { type: 'roamerTrail', season: 4, species: 'raikitsune', leg: 2, found: 1, hpPct: 55, caught: false, zoneId: 'hollow_route' },
  traces: { type: 'traces', zoneId: 'mire_route', fires: [{ name: 'misty', x: 1.5, z: -2, at: 1_798_000_000_000, team: ['mossling'], rested: false }], flowers: [{ id: 3, name: 'brock', x: 4, z: 5, at: 1_798_000_000_000, speciesId: 'glimp', level: 6 }] },
  whileAway: { type: 'whileAway', lines: ['misty rested at your fire.'] },
  guildWork: { type: 'guildWork', week: 2920, work: 'well', points: 84, stage: 2, built: ['table'], up: true },
  waved: { type: 'waved', fromId: 'p2', from: 'misty', back: true, gift: 'spark_orb' },
  guildLeft: { type: 'guildLeft' },
  guildCall: { type: 'guildCall', fromId: 'p2', from: 'misty', zoneId: 'mire_route', raid: 'thornback', until: 1_798_000_000_000 },
  nightEgg: { type: 'nightEgg', eggId: U3, readyAt: 1_798_000_000_000 },
  fieldPower: {
    type: 'fieldPower', power: 'sense', spotId: '', x: 3, z: -4, item: null, qty: 0,
    ghosts: [{ name: 'rival', wanted: true, x: 10, z: 12, path: [[10, 12], [30, -4], [-12, 40]] }],
  },
  arenaStatus: {
    type: 'arenaStatus', state: 'matched', kind: 'ranked', waitedMs: 12_000, window: 150,
    opponent: { name: 'rival', rating: 1210 }, seat: { name: 'arena', sessionId: 'abc', roomId: 'room1' }, reason: null, detail: null,
  },
  arenaInvite: { type: 'arenaInvite', inviteId: 'inv1', fromId: U3, fromName: 'friend', rules: 'level50', expiresAt: 1_700_000_045_000 },
  arenaInviteResult: { type: 'arenaInviteResult', inviteId: 'inv1', toName: 'friend', result: 'declined' },
  arenaState: {
    type: 'arenaState', matchId: 'm1', kind: 'training', level: 50, phase: 'fighting',
    players: [{ playerId: U3, name: 'me', rating: 1000 }], foeName: 'Sparring Partner', cup: null, reason: null,
  },
  battleWatch: {
    type: 'battleWatch', battleId: U3, turn: 3,
    events: [
      { k: 'move', side: 0, pos: 0, move: 'ember' },
      { k: 'hit', side: 1, pos: 0, hpPct: 41, eff: 'super', crit: false, byMove: true },
      { k: 'faint', side: 1, pos: 0 },
      { k: 'in', b: { side: 1, pos: 0, species: 'dustcub', flags: 1, level: 12, hpPct: 100, status: '' } },
      { k: 'end', winner: 0 },
    ],
  },
  dreamState: {
    type: 'dreamState', runId: U3, dayKey: '2026-12-10', code: 'KQZRT', phase: 'floor', floor: 1, zoneId: 'dream_20261210_1',
    startedAt: 1_765_370_000_000, now: 1_765_370_300_000, fadesAt: 1_765_372_700_000,
    crew: [{
      playerId: U3, name: 'ash_k', body: 'casual_male', leader: true, ready: true, present: true, woken: false, inBattle: false,
      picks: [{ id: 'dream:c1', speciesId: 'bramblecub', nickname: null, level: 50, hp: 88, maxHp: 140, status: null, relic: 'dream_lucid_fang' }],
      relics: ['dream_lucid_fang'], relicPending: false,
    }],
    echoes: [{ id: 'dream_20261210_1.echo0', state: 'beaten', by: 'ash_k' }, { id: 'dream_20261210_1.echo1', state: 'open', by: null }],
    caches: [{ id: 'dream_20261210_1.cache0', takenBy: null }],
    stairOpen: false, descendAt: null, relicOffer: [], result: null,
  },
  petted: { type: 'petted', by: U1, creatureId: U3, speciesId: 'mossling', stage: 2 },
  updraft: { type: 'updraft', id: 'storm_east', ms: 7_200 },
  ringForge: { type: 'ringForge', event: 'work', act: 'strike', place: 0, order: null, metal: 'c', heat: 3, flare: 2, marks: [3, null, null, null, null], breaths: 3, species: 'coalette' },
  nightLine: { type: 'nightLine', event: 'whole', path: ['gymwest', 'dial'], dm: 2109, best: 2109, before: null, board: { rows: [{ name: 'ash', dm: 2109 }], mine: { dm: 2109, rank: 1, path: ['gymwest', 'dial'] } }, first: true },
  homeward: { type: 'homeward', event: 'walk', why: 'clock', lit: false, x: -12.5, z: 9.25, heard: ['bowl'] },
  windRound: { type: 'windRound', event: 'done', clock: true, ms: 38_400, best: 36_100, before: 36_100, board: { rows: [{ name: 'ash', ms: 36_100 }], mine: { ms: 36_100, rank: 1 } } },
  throwResult: {
    type: 'throwResult', spawnId: 'ewa_utopia:w12', orb: 'prism_orb', outcome: 'caught', shakes: 4, awareness: 'behind', speciesId: 'mufflo', level: 33, cap: 35,
    isShiny: false, isAlpha: false, placement: 'box', newDex: true, left: 4,
  },
  leadStrike: {
    type: 'leadStrike', by: U3, spawnId: 'ewa_utopia:w12', leadSpecies: 'thornback',
    hit: { move: 'tackle', dealt: 0.31, crit: false, effectiveness: 1 }, counter: { move: 'ember', dealt: 0.08, crit: false, effectiveness: 2 }, roamerHp: 0.69, leadHp: 0.92,
  },
  orbFlight: {
    type: 'orbFlight', by: U3, orb: 'prism_orb', from: { x: 1, y: 12.4, z: 300 }, yaw: 0.4, pitch: 0.3, t: 0.82,
    to: { x: 6.2, y: 11, z: 313 }, spawnId: 'ewa_utopia:w12', outcome: 'brokeFree', shakes: 2, speciesId: 'mufflo', isShiny: false,
  },
  denState: {
    type: 'denState', runId: U3, code: 'KQZRT', week: 2914, phase: 'chamber', chamber: 1, zoneId: 'den_0a1b2c3d_1',
    startedAt: 1_765_370_000_000, now: 1_765_370_300_000, closesAt: 1_765_372_700_000,
    forks: [
      { tunnels: [{ type: 'Fire', level: 58, species: 'pyrothal' }, { type: 'Water', level: 58, species: null }], chosen: 0 },
      { tunnels: [{ type: 'Grass', level: 60, species: 'thornback' }, { type: 'Ice', level: 60, species: null }], chosen: 0 },
      { tunnels: [{ type: 'Dark', level: 62, species: null }, { type: 'Steel', level: 62, species: null }], chosen: null },
    ],
    legend: { species: 'zenryu', type: 'Dragon', level: 65 },
    voteEndsAt: null,
    giant: { species: 'thornback', level: 60 },
    crew: [{
      playerId: U3, name: 'ash_k', body: 'casual_male', leader: true, ready: true, present: true, out: false, inBattle: true,
      picks: [{ id: 'den:c1', speciesId: 'bramblecub', nickname: null, level: 55, hp: 88, maxHp: 150, status: null, shiny: false }],
      vote: null, caught: [{ speciesId: 'pyrothal', level: 58, shiny: false, chamber: 0 }], swapOffer: null,
    }],
    legendCaught: false,
    result: null,
  },
};

describe('§4.4 ServerMessage', () => {
  it('lists the 31 variants of the §4.4 block (Phase D13 rankedStatus, Phase D14 towerState, the 4 arena messages, trainerSpotted, rival, realWeather, eggHatched, nemesisAmbush, nemesisNews, fieldPower, battleWatch, dreamState), and SERVER_MSG names them', () => {
    expect(SERVER_MESSAGE_TYPES).toHaveLength(50); // + homeward (the walk home), + nightLine (the night line), + ringForge (the ring anvil), + petted (companions), + roamerTrail, + windRound (the bells of Skyrend), + traces, whileAway, nightEgg (the world without others online), leadStrike, orbFlight, updraft, throwResult (Ewa Utopia), denState (Giant Den), raidFeed (giant raids), battleWatch, rival, nemesisAmbush, nemesisNews, eggHatched, arenaStatus, arenaInvite, arenaInviteResult, arenaState, trainerSpotted, realWeather, fieldPower
    expect(Object.keys(SERVER_MESSAGES).sort()).toEqual([...SERVER_MESSAGE_TYPES].sort());
    expect(Object.keys(EXAMPLES).sort()).toEqual([...SERVER_MESSAGE_TYPES].sort());
    for (const t of SERVER_MESSAGE_TYPES) expect(SERVER_MSG[t]).toBe(t);
  });

  for (const type of SERVER_MESSAGE_TYPES) {
    it(`parses the ${type} example through the union and the per-type schema`, () => {
      const ex = EXAMPLES[type];
      const r = ServerMessageSchema.safeParse(ex);
      expect(r.success, JSON.stringify(r.success ? null : r.error.issues)).toBe(true);
      expect(SERVER_MESSAGES[type].safeParse(ex).success).toBe(true);
      const p = parseServerMessage(ex);
      expect(p.ok).toBe(true);
      if (p.ok) expect(p.message.type).toBe(type);
    });
  }

  it('handover: seat is a SeatReservation object (unknown keys preserved for consumeSeatReservation)', () => {
    const withExtra = { ...EXAMPLES.handover, seat: { ...seat, devMode: true } };
    const r = HandoverMsg.safeParse(withExtra);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.seat).toEqual({ ...seat, devMode: true });
    expect(SeatReservationSchema.safeParse({ name: 'zone', sessionId: 's', roomId: 'r' }).success).toBe(true);
    // the old string-typed seat is refused
    expect(HandoverMsg.safeParse({ ...EXAMPLES.handover, seat: 'sess-9' }).success).toBe(false);
    expect(HandoverMsg.safeParse({ ...EXAMPLES.handover, seat: { sessionId: 's', roomId: 'r' } }).success).toBe(false); // no name
    expect(HandoverMsg.safeParse({ ...EXAMPLES.handover, zoneId: 'pallet_town' }).success).toBe(false); // not a ZoneId
    expect(HandoverMsg.safeParse({ ...EXAMPLES.handover, x: Number.NaN }).success).toBe(false);
  });

  it('rejects malformed variants with a typed reason', () => {
    const bad = parseServerMessage({ type: 'toast', level: 'fatal', text: 'x' });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.reason).toBe('invalidPayload');
    const unknown = parseServerMessage({ type: 'dialogue', lines: [] });
    expect(unknown.ok).toBe(false);
    if (!unknown.ok) expect(unknown.reason).toBe('unknownType');
    expect(parseServerMessage(null).ok).toBe(false);
    expect(parseServerMessage('battleStart').ok).toBe(false);
    expect(ServerMessageSchema.safeParse({ ...EXAMPLES.battleEvents, stateDigest: 'DEADBEEF' }).success).toBe(false); // uppercase hex
    expect(ServerMessageSchema.safeParse({ ...EXAMPLES.battleEvents, rng: [1, 2, 3] }).success).toBe(false);
    expect(ServerMessageSchema.safeParse({ ...EXAMPLES.error, code: 'oops' }).success).toBe(false);
    expect(ServerMessageSchema.safeParse({ ...EXAMPLES.chat, text: 'x'.repeat(121) }).success).toBe(false);
    expect(ServerMessageSchema.safeParse({ ...EXAMPLES.dm, text: 'x'.repeat(301) }).success).toBe(false);
    expect(ServerMessageSchema.safeParse({ ...EXAMPLES.storyBeat, phase: 'middle' }).success).toBe(false);
    expect(ServerMessageSchema.safeParse({ ...EXAMPLES.inventoryDelta, items: { potion: -1 } }).success).toBe(false);
    expect(ServerMessageSchema.safeParse({ ...EXAMPLES.progressionDelta, badges: ['gold'] }).success).toBe(false);
    expect(ServerMessageSchema.safeParse({ ...EXAMPLES.tradeUpdate, offers: [EXAMPLES.tradeUpdate.offers[0]] }).success).toBe(false);
  });

  it('additive optional fields: inventoryDelta.placement and challengeResult.reason (old shapes still parse)', () => {
    const c = creature();
    const placed = { ...EXAMPLES.inventoryDelta, creaturesAdded: [c], placement: { [c.id]: 'box' } };
    const r = parseServerMessage(placed);
    expect(r.ok).toBe(true);
    if (r.ok && r.message.type === 'inventoryDelta') expect(r.message.placement).toEqual({ [c.id]: 'box' });
    expect(ServerMessageSchema.safeParse({ ...placed, placement: { [c.id]: 'trade_escrow' } }).success).toBe(false);
    expect(ServerMessageSchema.safeParse(EXAMPLES.inventoryDelta).success).toBe(true); // no placement = the client's catch rule
    const failed = { type: 'challengeResult', targetId: U2, result: 'unavailable', reason: { code: 'noUsableParty', playerId: U1 } } as const;
    const f = parseServerMessage(failed);
    expect(f.ok).toBe(true);
    if (f.ok && f.message.type === 'challengeResult') expect(f.message.reason).toEqual({ code: 'noUsableParty', playerId: U1 });
    expect(ServerMessageSchema.safeParse({ ...failed, reason: { code: 'sleepy', playerId: U1 } }).success).toBe(false);
    expect(ServerMessageSchema.safeParse({ ...failed, reason: { code: 'inBattle' } }).success).toBe(false);
    expect(ServerMessageSchema.safeParse(EXAMPLES.challengeResult).success).toBe(true);
  });
});
