// @vitest-environment jsdom
/**
 * The Giant Den on the client:
 * - the store: a routed `denState` lands with the clock offset, the result is kept, refusals are not toasted twice;
 *   the vote countdown and tally, the objective, depth words, why the den is blocked;
 * - the session: zone → den (`enterDream(seat, 'den')`, runKind 'den', the chamber from `denState`, a chamber change
 *   re-fires onRoom), `den` and `raidCatch` go out there, a 409 `inDen` on `/zone/enter` rejoins the run; the
 *   Dreamrift's flow stays out of a den, the den's own flow takes it;
 * - the screen: the week's legend, the chambers, locked, Go alone (POST /den/open → the den seat);
 * - the overlays: gathering (picks, the leader's Go in), the fork vote, the swap card, the results.
 */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { RouterProvider, createMemoryRouter } from 'react-router';
import type { Client } from '@colyseus/sdk';
import type { DenInfo, DenStateView, SeatReservation, ServerMessage } from '@ewa/protocol';
import { denZoneId } from '@ewa/content';

vi.mock('../src/net/api', async (importOriginal) => {
  const m = await importOriginal<Record<string, unknown>>();
  return { ...m, apiFetch: vi.fn() };
});

import { ApiFailure, apiFetch } from '../src/net/api';
import { installDreamFlow } from '../src/app/dreamrift';
import { installDenFlow, routeDenMessage } from '../src/app/giantDen';
import { routeServerMessage } from '../src/net/messageRouter';
import { DREAM_SENDABLE, __setWorldSessionForTests, createWorldSession } from '../src/net/WorldSession';
import type { WorldSession } from '../src/net/WorldSession';
import { useDreamStore } from '../src/state/dreamrift';
import { denBlockReason, depthWords, objectiveLine, useDenStore, voteCounts, voteLeft } from '../src/state/giantDen';
import { useNotificationsStore } from '../src/state/notifications';
import { useSessionStore } from '../src/state/session';
import { useUiStore } from '../src/state/ui';
import { GiantDenScreen } from '../src/screens/GiantDenScreen';
import { DenOverlays } from '../src/world/DenOverlays';
import { chamberLabel, isDenZone, isRunFloor, nextLegendAt } from '../src/data/giantDen';
import { PLAYER_ID, creature, meFixture } from './fixtures';

const api = apiFetch as unknown as ReturnType<typeof vi.fn>;
const toasts = (): string[] => useNotificationsStore.getState().toasts.map((t) => t.text);

beforeAll(() => {
  try {
    new Request('http://localhost/', { signal: new AbortController().signal });
  } catch (_e) {
    const Native = globalThis.Request;
    class PatchedRequest extends Native {
      constructor(input: RequestInfo | URL, init: RequestInit = {}) {
        const { signal, ...rest } = init;
        super(input, rest);
        Object.defineProperty(this, 'signal', { value: signal ?? new AbortController().signal });
      }
    }
    globalThis.Request = PatchedRequest as typeof Request;
  }
});

const RUN = '0b6e1d0e-6a0b-4c3f-9a3e-2f7b9d1c4e55';
const FRIEND = '22222222-2222-4222-8222-222222222222';
const KEY = '0badc0de';
const z = (chamber: number): string => denZoneId(KEY, chamber) as unknown as string;

function copy(id: string, speciesId: string, hp = 100, maxHp = 100) {
  return { id: `den:${id}`, speciesId, nickname: null, level: 55, hp, maxHp, status: null, shiny: false };
}

function member(over: Partial<DenStateView['crew'][number]> = {}): DenStateView['crew'][number] {
  return { playerId: PLAYER_ID, name: 'qa_tester', body: 'ranger_m', leader: true, ready: false, present: true, out: false, inBattle: false, picks: [], vote: null, caught: [], swapOffer: null, ...over };
}

function snapshot(over: Partial<DenStateView> = {}): DenStateView {
  const chamber = over.chamber ?? 0;
  return {
    type: 'denState',
    runId: RUN,
    code: 'KQRTV',
    week: 2920,
    phase: 'gathering',
    chamber,
    zoneId: z(chamber),
    startedAt: null,
    now: Date.now(),
    closesAt: null,
    forks: [0, 1, 2].map(() => ({ tunnels: [{ type: 'Fire', level: 58, species: null }, { type: 'Water', level: 58, species: null }] as DenStateView['forks'][number]['tunnels'], chosen: null })),
    legend: { species: 'tenjin', type: 'Light', level: 65 },
    voteEndsAt: null,
    giant: null,
    crew: [member()],
    legendCaught: false,
    result: null,
    ...over,
  };
}

function info(over: Partial<DenInfo> = {}): DenInfo {
  return {
    week: 2920,
    endsAt: '2026-12-21T00:00:00.000Z',
    legend: { species: 'tenjin', type: 'Light', level: 65 },
    unlocked: true,
    lockedReason: null,
    best: null,
    legendCaught: false,
    rewardedToday: [],
    live: null,
    friends: [{ name: 'mira', code: 'ABCDE', crew: 2 }],
    ...over,
  };
}

beforeEach(() => {
  localStorage.clear();
  api.mockReset();
  useSessionStore.getState().hydrateFromMe(meFixture({ party: [creature('bramblecub', { id: 'c1' }), creature('cindercap', { id: 'c2' }), creature('glimfin', { id: 'c3' })] }));
  useUiStore.getState().reset();
  useUiStore.getState().setConnection('connected');
  useDenStore.getState().reset();
  useDreamStore.getState().reset();
  useNotificationsStore.getState().clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  __setWorldSessionForTests(null);
  useSessionStore.getState().clearSession();
});

describe('den data and store', () => {
  it('den zone ids, chamber labels and the next legend', () => {
    expect(isDenZone(z(2))).toBe(true);
    expect(isDenZone('mirevale')).toBe(false);
    expect(isRunFloor(z(0))).toBe(true);
    expect(chamberLabel(0)).toBe('Chamber 1 of 4');
    expect(chamberLabel(3)).toBe('The legend');
    // Monday 2026-12-14 10:00 UTC → next Monday 2026-12-21
    expect(new Date(nextLegendAt(Date.UTC(2026, 11, 14, 10))).toISOString()).toBe('2026-12-21T00:00:00.000Z');
  });

  it('a routed snapshot lands with the clock offset; the result is kept; refusals are toasted once', () => {
    const t0 = Date.now();
    routeServerMessage(snapshot({ now: t0 + 5000 }), { handover: async () => undefined, selfId: PLAYER_ID });
    expect(useDenStore.getState().view?.code).toBe('KQRTV');
    expect(useDenStore.getState().clockOffset).toBeGreaterThan(4500);
    routeDenMessage(snapshot({ phase: 'ended', result: { reason: 'cleared', depth: 4, cleared: true, timeMs: 90_000, caught: [], rewards: null } }));
    expect(useDenStore.getState().result?.depth).toBe(4);
    api.mockResolvedValue(info());
    useDenStore.getState().setInDen(true);
    const ws = { handover: async () => undefined, selfId: PLAYER_ID };
    routeServerMessage({ type: 'toast', level: 'warn', text: 'Only the crew leader can begin.' }, ws);
    routeServerMessage({ type: 'error', code: 'notAllowed', detail: 'notLeader' } as ServerMessage, ws);
    expect(toasts()).toEqual(['Only the crew leader can begin.']);
  });

  it('the vote clock and tally, the objective, depth words, why the den is blocked', () => {
    const v = snapshot({ phase: 'fork', voteEndsAt: 1_030_000, crew: [member({ vote: 1 }), member({ playerId: FRIEND, vote: 1 })] });
    expect(voteLeft(v, 1_010_000, 0)).toBe(20);
    expect(voteLeft(v, 1_005_000, 5_000)).toBe(20);
    expect(voteCounts(v)).toEqual([0, 2]);
    expect(objectiveLine(v, false)).toBe('Choose a tunnel');
    expect(objectiveLine(snapshot({ phase: 'chamber', chamber: 1 }), false)).toBe('Walk up to the giant and press E');
    expect(objectiveLine(snapshot({ phase: 'chamber', chamber: 3 }), false)).toBe('Face the legend: walk up and press E');
    expect(objectiveLine(snapshot({ phase: 'chamber' }), true)).toBe('Your team is down. Watch the crew.');
    expect(depthWords(0, false)).toBe('Turned back at the first giant');
    expect(depthWords(2, false)).toBe('2 giants beaten');
    expect(depthWords(4, true)).toBe('The legend fell');
    const ok = { unlocked: true, lockedReason: null, partySize: 3, inBattle: false, trading: false, inArena: false, inRun: false, connected: true };
    expect(denBlockReason(ok)).toBeNull();
    expect(denBlockReason({ ...ok, unlocked: false, lockedReason: 'Earn 4 badges.' })).toBe('Earn 4 badges.');
    expect(denBlockReason({ ...ok, inRun: true })).toBe('Finish the run you are in first.');
  });
});

// ---- the session ---------------------------------------------------------------------------------------------------

class FakeRoom {
  readonly handlers = new Map<string, (p: unknown) => void>();
  readonly leaveCbs: ((code: number) => void)[] = [];
  readonly sent: { type: string; payload: unknown }[] = [];
  left = false;
  readonly reconnection = { enabled: false, retryCount: 0 } as Record<string, unknown>;
  readonly connection = { isOpen: true };
  readonly state = { players: new Map() };
  readonly onStateChange = Object.assign((_cb: () => void) => undefined, { remove: (_cb: () => void) => undefined, once: (cb: () => void) => cb() });
  constructor(readonly roomId: string) {}
  onMessage(type: string, cb: (p: unknown) => void): () => void {
    this.handlers.set(type, cb);
    return () => this.handlers.delete(type);
  }
  onDrop(): void {}
  onReconnect(): void {}
  onLeave(cb: (code: number) => void): void {
    this.leaveCbs.push(cb);
  }
  async leave(): Promise<void> {
    this.left = true;
    this.connection.isOpen = false;
    for (const cb of this.leaveCbs) cb(4000);
  }
  send(type: string, payload: unknown): void {
    this.sent.push({ type, payload });
  }
}

const seat = (roomId: string, name = 'zone'): SeatReservation => ({ name, sessionId: `s-${roomId}`, roomId });

function harness() {
  const rooms = new Map<string, FakeRoom>();
  const client = {
    auth: { token: '' },
    consumeSeatReservation: vi.fn(async (s: SeatReservation) => {
      const r = new FakeRoom(s.roomId);
      rooms.set(s.roomId, r);
      return r;
    }),
  };
  let zoneSeat = 0;
  const fetchSeat = vi.fn(async (_z: string) => seat(`zone-${++zoneSeat}`));
  const rejoinDen = vi.fn(async (): Promise<SeatReservation> => seat('den-rejoined', 'giantDen'));
  const ws = createWorldSession({
    wsUrl: 'ws://test',
    createClient: () => client as unknown as Client,
    fetchSeat: fetchSeat as never,
    rejoinArena: vi.fn(async () => seat('arena-x', 'arena')),
    rejoinDream: vi.fn(async () => seat('dream-x', 'dreamrift')),
    rejoinDen,
    firstDenZone: () => z(0) as never,
    refetchMe: async () => undefined,
    accessToken: () => 'token',
    selfId: () => PLAYER_ID,
    dev: true,
  });
  const roomEvents: string[] = [];
  ws.onRoom((r, zid) => roomEvents.push(r === null ? 'null' : `${(r as unknown as FakeRoom).roomId}@${zid}`));
  return { ws, rooms, fetchSeat, rejoinDen, roomEvents };
}

describe('WorldSession: zone → den → zone', () => {
  it('a den seat is a dream-kind room with runKind den; denState names the chamber; den and raidCatch go out; the flows split', async () => {
    const h = harness();
    const offDream = installDreamFlow(h.ws);
    const offDen = installDenFlow(h.ws);
    await h.ws.enter('mirevale');
    await h.ws.enterDream!(seat('den-1', 'giantDen'), 'den');
    expect(h.ws.kind).toBe('dream');
    expect(h.ws.runKind).toBe('den');
    expect(useDenStore.getState().inDen).toBe(true);
    expect(useDreamStore.getState().inDream).toBe(false);
    const den = h.rooms.get('den-1')!;
    den.handlers.get('denState')!(snapshot());
    expect(h.ws.zoneId).toBe(z(0));
    den.handlers.get('denState')!(snapshot({ phase: 'chamber', chamber: 1 }));
    expect(h.roomEvents.at(-1)).toBe(`den-1@${z(1)}`);
    h.ws.send('den', { action: 'vote', tunnel: 1 });
    h.ws.send('raidCatch', { raidId: RUN, orb: 'aether_orb' });
    h.ws.send('tradeRequest', { targetId: FRIEND });
    expect(den.sent.map((m) => m.type)).toEqual(['den', 'raidCatch']);
    expect(DREAM_SENDABLE.has('den')).toBe(true);
    await h.ws.returnToWorld();
    expect(h.ws.kind).toBe('zone');
    expect(useDenStore.getState().inDen).toBe(false);
    offDream();
    offDen();
  });

  it('a 409 inDen on /zone/enter rejoins the den run', async () => {
    const h = harness();
    h.fetchSeat.mockRejectedValueOnce(new ApiFailure({ status: 409, code: 'inDen', detail: null, extra: {} }));
    await h.ws.enter('ashgate' as never);
    expect(h.rejoinDen).toHaveBeenCalledTimes(1);
    expect(h.ws.runKind).toBe('den');
    expect(h.ws.homeZone).toBe('ashgate');
    h.rooms.get('den-rejoined')!.handlers.get('denState')!(snapshot({ phase: 'chamber', chamber: 2 }));
    expect(h.roomEvents.at(-1)).toBe(`den-rejoined@${z(2)}`);
  });
});

// ---- the screen ----------------------------------------------------------------------------------------------------

function mountScreen() {
  const router = createMemoryRouter([{ path: '/play/den', element: <GiantDenScreen /> }, { path: '/play', element: <div /> }], { initialEntries: ['/play/den'] });
  render(<RouterProvider router={router} />);
  return router;
}

describe('/play/den', () => {
  it('shows the week’s legend, the chambers, the best and friends; Go alone opens a crew and takes the den seat', async () => {
    useDenStore.getState().setInfo(info({ best: { depth: 2, cleared: false, timeMs: 845_000 }, rewardedToday: [1, 2], legendCaught: true }));
    const enterDream = vi.fn(async () => undefined);
    __setWorldSessionForTests({ enterDream, send: vi.fn(), returnToWorld: vi.fn() } as unknown as WorldSession);
    mountScreen();
    const legend = await screen.findByTestId('den-legend');
    expect(legend.textContent).toContain('Lv 65');
    expect(within(legend).getByTestId('den-legend-caught')).toBeTruthy();
    for (const i of [0, 1, 2, 3]) expect(screen.getByTestId(`den-chamber-${i}`)).toBeTruthy();
    expect(screen.getByTestId('den-chamber-3').textContent).toContain('Lv 65');
    // each floor says something of its own, and no week number
    expect(new Set([0, 1, 2].map((i) => screen.getByTestId(`den-chamber-${i}`).textContent)).size).toBe(3);
    expect([0, 1, 2].map((i) => /Lv \d+/.exec(screen.getByTestId(`den-chamber-${i}`).textContent!)![0])).toEqual(['Lv 58', 'Lv 60', 'Lv 62']);
    expect(screen.getByTestId('den-card').textContent).not.toContain('2920');
    expect(screen.getByTestId('den-best').textContent).toContain('2 giants beaten');
    expect(screen.getByTestId('den-paid').textContent).toContain('2 of 4');
    expect(screen.getByTestId('den-friends').textContent).toContain('ABCDE');
    api.mockResolvedValueOnce({ seat: seat('den-9', 'giantDen'), code: 'KQRTV', zoneId: z(0) });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Go alone' }));
    });
    expect(api).toHaveBeenCalledWith('denOpen', { body: {} });
    expect(enterDream).toHaveBeenCalledWith(seat('den-9', 'giantDen'), 'den');
  });

  it('locked: the server’s reason, every start disabled; a server without the den', async () => {
    useDenStore.getState().setInfo(info({ unlocked: false, lockedReason: 'Earn 4 badges.' }));
    mountScreen();
    expect((await screen.findByTestId('den-locked')).textContent).toContain('Earn 4 badges.');
    expect((screen.getByRole('button', { name: 'Go alone' }) as HTMLButtonElement).disabled).toBe(true);
    cleanup();
    useDenStore.getState().setInfo(null, 'unavailable');
    mountScreen();
    expect((await screen.findByTestId('emptystate')).textContent).toContain('The Giant Den is closed');
  });
});

// ---- the overlays --------------------------------------------------------------------------------------------------

describe('in the den', () => {
  function enter(v: DenStateView): ReturnType<typeof vi.fn> & { returnToWorld: ReturnType<typeof vi.fn> } {
    const send = vi.fn();
    const returnToWorld = vi.fn(async () => undefined);
    __setWorldSessionForTests({ send, returnToWorld, kind: 'dream', runKind: 'den', selfId: PLAYER_ID } as unknown as WorldSession);
    useDenStore.getState().setInDen(true);
    act(() => useDenStore.getState().applyState(v));
    return Object.assign(send, { returnToWorld });
  }

  it('gathering: picks go out as den pick, the leader goes in once everyone is ready', () => {
    const send = enter(snapshot({ crew: [member(), member({ playerId: FRIEND, name: 'mira', leader: false, ready: true, picks: [copy('f1', 'cindercap')] })] }));
    render(<DenOverlays />);
    const gather = screen.getByTestId('dengathering');
    expect(within(gather).getByTestId('dencode').textContent).toContain('KQRTV');
    fireEvent.click(within(gather).getAllByRole('button', { pressed: false })[0]!);
    expect(send).toHaveBeenCalledWith('den', { action: 'pick', picks: ['c1'] });
    expect((within(gather).getByRole('button', { name: /Go in/ }) as HTMLButtonElement).disabled).toBe(true);
    act(() => useDenStore.getState().applyState(snapshot({ crew: [member({ ready: true, picks: [copy('c1', 'bramblecub')] }), member({ playerId: FRIEND, name: 'mira', leader: false, ready: true, picks: [copy('f1', 'cindercap')] })] })));
    fireEvent.click(within(screen.getByTestId('dengathering')).getByRole('button', { name: /Go in/ }));
    expect(send).toHaveBeenCalledWith('den', { action: 'begin' });
  });

  it('a fork: two tunnels with their types and votes; a click votes', () => {
    const send = enter(snapshot({ phase: 'fork', startedAt: Date.now(), voteEndsAt: Date.now() + 20_000, crew: [member({ picks: [copy('c1', 'bramblecub')] }), member({ playerId: FRIEND, name: 'mira', leader: false, vote: 1 })] }));
    render(<DenOverlays />);
    const fork = screen.getByTestId('denfork');
    const tunnels = within(fork).getAllByTestId('denfork-tunnel');
    expect(tunnels).toHaveLength(2);
    expect(tunnels[0]!.textContent).toContain('Fire');
    expect(tunnels[1]!.textContent).toContain('mira');
    fireEvent.click(tunnels[1]!);
    expect(send).toHaveBeenCalledWith('den', { action: 'vote', tunnel: 1 });
    expect(screen.getByTestId('denstrip').textContent).toContain('Chamber 1 of 4');
  });

  it('a catch offers a swap: pick the copy to give up, or keep the team', () => {
    const offer = copy('g1', 'thornback');
    const send = enter(snapshot({ phase: 'chamber', startedAt: Date.now(), crew: [member({ picks: [copy('c1', 'bramblecub'), copy('c2', 'cindercap')], caught: [{ speciesId: 'thornback', level: 58, shiny: false, chamber: 0 }], swapOffer: offer })] }));
    render(<DenOverlays />);
    const card = screen.getByTestId('denswap');
    const swap = within(card).getByRole('button', { name: /^Swap$/ }) as HTMLButtonElement;
    expect(swap.disabled).toBe(true);
    fireEvent.click(within(card).getAllByTestId('denswap-out')[1]!);
    fireEvent.click(swap);
    expect(send).toHaveBeenCalledWith('den', { action: 'swap', copyId: 'den:c2' });
    fireEvent.click(within(card).getByRole('button', { name: 'Keep my team' }));
    expect(send).toHaveBeenCalledWith('den', { action: 'swap', copyId: null });
    expect(screen.getByTestId('dencrew').textContent).toContain('1 caught');
  });

  it('the results: depth, the catches, the rewards, Back to world', async () => {
    const send = enter(
      snapshot({
        phase: 'ended',
        startedAt: 0,
        result: { reason: 'cleared', depth: 4, cleared: true, timeMs: 754_000, caught: [{ speciesId: 'thornback', level: 58, shiny: false, chamber: 0 }, { speciesId: 'tenjin', level: 65, shiny: false, chamber: 3 }], rewards: { money: 7_800, items: { rarecandy: 1 }, trainerExp: 100, ratingDelta: null, badge: null } },
      }),
    );
    render(<DenOverlays />);
    const res = screen.getByTestId('denresults');
    expect(res.textContent).toContain('The legend fell');
    expect(res.textContent).toContain('12:34');
    expect(within(res).getByTestId('denresults-caught').children).toHaveLength(2);
    expect(within(res).getByTestId('denresults-rewards').textContent).toContain('+7,800');
    await act(async () => {
      fireEvent.click(within(res).getByRole('button', { name: 'Back to world' }));
    });
    expect(send.returnToWorld).toHaveBeenCalled();
  });
});
