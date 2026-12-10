// @vitest-environment jsdom
/**
 * The Dreamrift on the client (IMPLEMENTATION-NOTES "2026-12-10 The Dreamrift"):
 * - the store: a `dreamState` snapshot lands (routed by the message router), the server clock offset, the floor title
 *   card on the first snapshot and on a floor change only, the result kept, refusals in the dream's words;
 * - the session's third kind: zone → dream (the zone room retired, the dream room adopted like a zone once its first
 *   snapshot names the floor; a floor change re-fires `onRoom` with the same room), only a walk's messages sent there,
 *   Back to world, a 409 `inDream` on `/zone/enter` rejoins the run;
 * - the screen: the day's card from content `dreamriftDay`, the board, the locked state, the crew code's validation;
 * - the overlays through a run: gathering (picks, ready, the leader's begin) → a floor (the objective) → the relic
 *   choice (a held relic asks for its holder) → the descent → the results (Back to world).
 */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { RouterProvider, createMemoryRouter } from 'react-router';
import type { Client } from '@colyseus/sdk';
import type { DreamStateView, DreamriftInfo, SeatReservation, ServerMessage } from '@ewa/protocol';
import { dreamZoneId, dreamriftDay } from '@ewa/content';

vi.mock('../src/net/api', async (importOriginal) => {
  const m = await importOriginal<Record<string, unknown>>();
  return { ...m, apiFetch: vi.fn() };
});

import { ApiFailure, apiFetch } from '../src/net/api';
import { normaliseCode, routeDreamMessage, validCode } from '../src/app/dreamrift';
import { routeServerMessage } from '../src/net/messageRouter';
import { DREAM_SENDABLE, __setWorldSessionForTests, createWorldSession, firstDreamZoneNow } from '../src/net/WorldSession';
import type { WorldSession } from '../src/net/WorldSession';
import { TITLE_MIN_MS, descendLeft, objectiveLine, runClockMs, useDreamStore } from '../src/state/dreamrift';
import { useNotificationsStore } from '../src/state/notifications';
import { useSessionStore } from '../src/state/session';
import { useUiStore } from '../src/state/ui';
import { DreamriftScreen } from '../src/screens/DreamriftScreen';
import { DreamTitleCard, DreamriftOverlays } from '../src/world/DreamriftOverlays';
import { setWorldBoot } from '../src/app/bootProgress';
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

const DAY = '2026-12-10';
const RUN = '0b6e1d0e-6a0b-4c3f-9a3e-2f7b9d1c4e55';
const FRIEND = '22222222-2222-4222-8222-222222222222';
const z = (floor: number): string => dreamZoneId(DAY, floor) as unknown as string;

function copy(id: string, speciesId: string, hp = 100, maxHp = 100, relic: string | null = null) {
  return { id: `dream:${id}`, speciesId, nickname: null, level: 50, hp, maxHp, status: null, relic };
}

function member(over: Partial<DreamStateView['crew'][number]> = {}): DreamStateView['crew'][number] {
  return { playerId: PLAYER_ID, name: 'qa_tester', body: 'ranger_m', leader: true, ready: false, present: true, woken: false, inBattle: false, picks: [], relics: [], relicPending: false, ...over };
}

function snapshot(over: Partial<DreamStateView> = {}): DreamStateView {
  const floor = over.floor ?? 0;
  return {
    type: 'dreamState',
    runId: RUN,
    dayKey: DAY,
    code: 'KQRTV',
    phase: 'gathering',
    floor,
    zoneId: z(floor),
    startedAt: null,
    now: Date.now(),
    fadesAt: null,
    crew: [member()],
    echoes: [0, 1, 2].map((n) => ({ id: `${z(floor)}.echo${n}`, state: 'open' as const, by: null })),
    caches: [0, 1].map((n) => ({ id: `${z(floor)}.cache${n}`, takenBy: null })),
    stairOpen: false,
    descendAt: null,
    relicOffer: [],
    result: null,
    ...over,
  };
}

function info(over: Partial<DreamriftInfo> = {}): DreamriftInfo {
  return {
    dayKey: DAY,
    number: 1,
    endsAt: '2026-12-11T00:00:00.000Z',
    unlocked: true,
    lockedReason: null,
    best: null,
    runsToday: 3,
    clearsToday: 1,
    board: [
      { rank: 1, runId: '11111111-aaaa-4aaa-8aaa-111111111111', depth: 4, cleared: true, timeMs: 1_234_000, crew: ['mira', 'tobin'] },
      { rank: 2, runId: '22222222-aaaa-4aaa-8aaa-222222222222', depth: 2, cleared: false, timeMs: 845_000, crew: ['qa_tester'] },
    ],
    live: null,
    friends: [{ name: 'mira', code: 'ABCDE', crew: 2 }],
    ...over,
  };
}

beforeEach(() => {
  localStorage.clear();
  api.mockReset();
  useSessionStore.getState().hydrateFromMe(meFixture({ party: [creature('bramblecub', { id: 'c1' }), creature('cindercap', { id: 'c2' }), creature('glimfin', { id: 'c3' }), creature('bramblecub', { id: 'c4' })] }));
  useUiStore.getState().reset();
  useUiStore.getState().setConnection('connected');
  useDreamStore.getState().reset();
  useNotificationsStore.getState().clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  __setWorldSessionForTests(null);
  useSessionStore.getState().clearSession();
});

// ---- the store and the router ------------------------------------------------------------------------------------

describe('dream store', () => {
  it('a routed snapshot lands with the server clock offset; the title card rises on the first one and on a floor change only', () => {
    const t0 = Date.now();
    routeServerMessage(snapshot({ now: t0 + 5000 }), { handover: async () => undefined, selfId: PLAYER_ID });
    const st = useDreamStore.getState();
    expect(st.view?.code).toBe('KQRTV');
    expect(st.clockOffset).toBeGreaterThan(4500);
    expect(st.titleCard?.floor).toBe(0);
    useDreamStore.getState().dropTitleCard();
    // the same floor again: no new card
    routeDreamMessage(snapshot({ phase: 'floor', startedAt: t0 }));
    expect(useDreamStore.getState().titleCard).toBeNull();
    // the crew went down
    routeDreamMessage(snapshot({ phase: 'floor', floor: 1, startedAt: t0 }));
    expect(useDreamStore.getState().titleCard).toMatchObject({ floor: 1, zoneId: z(1) });
  });

  it('the run clock, the descend countdown and the objective', () => {
    const v = snapshot({ phase: 'floor', startedAt: 1_000_000, descendAt: 1_009_000 });
    expect(runClockMs(v, 1_065_000, 0)).toBe(65_000);
    expect(runClockMs(v, 1_060_000, 5_000)).toBe(65_000);
    expect(descendLeft(v, 1_004_000, 0)).toBe(5);
    expect(objectiveLine(snapshot({ phase: 'floor', echoes: [{ id: 'a', state: 'beaten', by: 'x' }, { id: 'b', state: 'open', by: null }, { id: 'c', state: 'fighting', by: 'y' }] }))).toBe('Echoes 1 / 3');
    expect(objectiveLine(snapshot({ phase: 'floor', stairOpen: true }))).toBe('The Waking Stair is open');
    expect(objectiveLine(snapshot({ phase: 'deep', floor: 3, echoes: [] }))).toBe('Wake the dreamer’s memory');
    // a finished run's clock is its result's
    expect(runClockMs(snapshot({ startedAt: 0, result: { reason: 'woken', depth: 1, cleared: false, timeMs: 42_000, rank: 3, rewards: null } }), 9e9, 0)).toBe(42_000);
  });

  it('refusals in a dream: the room’s own toast speaks, the error is not toasted twice; outside one the shared path', () => {
    const err = (detail: string): ServerMessage => ({ type: 'error', code: 'notAllowed', detail });
    const ws = { handover: async () => undefined, selfId: PLAYER_ID };
    useDreamStore.getState().setInDream(true);
    routeServerMessage({ type: 'toast', level: 'warn', text: 'A crewmate is already facing that echo.' }, ws);
    routeServerMessage(err('echoBusy'), ws);
    routeServerMessage(err('sealed'), ws);
    expect(toasts()).toEqual(['A crewmate is already facing that echo.']);
    useDreamStore.getState().setInDream(false);
    useNotificationsStore.getState().clear();
    routeServerMessage(err('tooFar'), { handover: async () => undefined, selfId: PLAYER_ID });
    expect(toasts()).toEqual(['You are too far away — walk closer.']);
  });

  it('crew codes: five letters of the code alphabet, typed in any case', () => {
    expect(normaliseCode('kq-rt v9')).toBe('KQRTV');
    expect(validCode('KQRTV')).toBe(true);
    expect(validCode('KQRT')).toBe(false);
    expect(validCode('KQRTI')).toBe(false); // no I
    expect(validCode('OQRTV')).toBe(false); // no O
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
  close(code: number): void {
    this.connection.isOpen = false;
    for (const cb of this.leaveCbs) cb(code);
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
  const rejoinDream = vi.fn(async (): Promise<SeatReservation> => seat('dream-rejoined', 'dreamrift'));
  const ws = createWorldSession({
    wsUrl: 'ws://test',
    createClient: () => client as unknown as Client,
    fetchSeat: fetchSeat as never,
    rejoinArena: vi.fn(async () => seat('arena-x', 'arena')),
    rejoinDream,
    firstDreamZone: () => firstDreamZoneNow(),
    refetchMe: async () => undefined,
    accessToken: () => 'token',
    selfId: () => PLAYER_ID,
    dev: true,
  });
  const roomEvents: string[] = [];
  const dreamEvents: string[] = [];
  ws.onRoom((r, zid) => roomEvents.push(r === null ? 'null' : `${(r as unknown as FakeRoom).roomId}@${zid}`));
  ws.onDream?.((inDream, closed) => dreamEvents.push(`${inDream}${closed ? ':closed' : ''}`));
  return { ws, rooms, fetchSeat, rejoinDream, roomEvents, dreamEvents };
}

describe('WorldSession: zone → dream → zone', () => {
  it('retires the zone room, adopts the dream room like a zone once its floor is known, and a floor change re-fires onRoom', async () => {
    const h = harness();
    await h.ws.enter('mirevale');
    await h.ws.enterDream!(seat('dream-1', 'dreamrift'));
    expect(h.rooms.get('zone-1')!.left).toBe(true);
    expect(h.ws.kind).toBe('dream');
    expect(h.ws.homeZone).toBe('mirevale');
    // no floor yet: the scene waits (room null), the dream is entered
    expect(h.ws.room).toBeNull();
    expect(h.dreamEvents).toEqual(['true']);
    const dream = h.rooms.get('dream-1')!;
    dream.handlers.get('dreamState')!(snapshot());
    expect(h.ws.zoneId).toBe(z(0));
    expect((h.ws.room as unknown as FakeRoom).roomId).toBe('dream-1');
    expect(h.roomEvents).toEqual(['zone-1@mirevale', 'null', `dream-1@${z(0)}`]);
    expect(useDreamStore.getState().view).toBeNull(); // the store hears it through the router (not installed here)
    // the same floor again: nothing; the next floor: the same room with the new zone
    dream.handlers.get('dreamState')!(snapshot({ phase: 'floor' }));
    dream.handlers.get('dreamState')!(snapshot({ phase: 'floor', floor: 1 }));
    expect(h.roomEvents.slice(3)).toEqual([`dream-1@${z(1)}`]);
    // a walk's messages go; a trade or fast travel does not
    h.ws.send('emote', { emote: 1 });
    h.ws.send('dream', { action: 'descend' });
    h.ws.send('tradeRequest', { targetId: FRIEND });
    h.ws.send('fastTravel', { zoneId: 'mirevale' });
    expect(dream.sent.map((m) => m.type)).toEqual(['emote', 'dream']);
    expect(DREAM_SENDABLE.has('tradeRequest')).toBe(false);
    // the shell's enter() (a remount) keeps the player dreaming
    await h.ws.enter('mirevale');
    expect(h.ws.kind).toBe('dream');
    expect(h.fetchSeat).toHaveBeenCalledTimes(1);
    // Back to world
    await h.ws.returnToWorld();
    expect(dream.left).toBe(true);
    expect(h.ws.kind).toBe('zone');
    expect(h.fetchSeat).toHaveBeenLastCalledWith('mirevale');
    expect(h.roomEvents.at(-1)).toBe('zone-2@mirevale');
    expect(h.dreamEvents.at(-1)).toBe('false');
  });

  it('a 409 inDream on /zone/enter rejoins the run (a reload mid dream)', async () => {
    const h = harness();
    h.fetchSeat.mockRejectedValueOnce(new ApiFailure({ status: 409, code: 'inDream', detail: null, extra: {} }));
    await h.ws.enter('ashgate' as never);
    expect(h.rejoinDream).toHaveBeenCalledTimes(1);
    expect(h.ws.kind).toBe('dream');
    expect(h.ws.homeZone).toBe('ashgate');
    expect(useUiStore.getState().connection).toBe('connected');
    h.rooms.get('dream-rejoined')!.handlers.get('dreamState')!(snapshot({ phase: 'floor', floor: 2 }));
    expect(h.roomEvents.at(-1)).toBe(`dream-rejoined@${z(2)}`);
  });

  it('a dream room that never names its floor is adopted on today’s first floor; one closing under the player is reported', async () => {
    vi.useFakeTimers();
    const h = harness();
    await h.ws.enter('mirevale');
    await h.ws.enterDream!(seat('dream-1', 'dreamrift'));
    vi.advanceTimersByTime(4100);
    expect(h.ws.zoneId).toBe(firstDreamZoneNow());
    h.rooms.get('dream-1')!.close(1006);
    expect(h.dreamEvents.at(-1)).toBe('true:closed');
    expect(h.ws.kind).toBe('dream');
    expect(useUiStore.getState().connection).toBe('connected');
  });
});

// ---- the screen ----------------------------------------------------------------------------------------------------

function mountScreen() {
  const router = createMemoryRouter([{ path: '/play/dreamrift', element: <DreamriftScreen /> }, { path: '/play', element: <div /> }], { initialEntries: ['/play/dreamrift'] });
  render(<RouterProvider router={router} />);
  return router;
}

describe('/play/dreamrift', () => {
  it('shows the day’s card from content, the board, friends and the start', async () => {
    useDreamStore.getState().setInfo(info({ best: { depth: 2, cleared: false, timeMs: 845_000, rank: 2 } }));
    mountScreen();
    const card = await screen.findByTestId('dream-day-card');
    const day = dreamriftDay(DAY);
    expect(within(card).getByText(day.title)).toBeTruthy();
    expect(within(card).getByText('Dream #1')).toBeTruthy();
    for (const i of [0, 1, 2, 3]) expect(within(card).getByTestId(`dream-stratum-${i}`)).toBeTruthy();
    expect(within(card).getByTestId('dream-stratum-3').textContent).toContain('The Deep');
    expect(within(card).getByTestId('dream-stratum-3').textContent).toContain(`Lv ${day.boss.level}`);
    const boss = within(card).getByTestId('dream-boss');
    expect(boss.textContent).toContain('Majin');
    expect(boss.textContent).toContain(`Lv ${day.boss.level}`);
    const rows = within(screen.getByTestId('dream-board')).getAllByTestId('dream-board-row');
    expect(rows).toHaveLength(2);
    expect(rows[0]!.textContent).toContain('mira');
    expect(rows[0]!.textContent).toContain('20:34');
    expect(within(rows[0]!).getByTestId('pips').getAttribute('aria-label')).toBe('Cleared');
    expect(within(screen.getByTestId('dream-best')).getByText('14:05')).toBeTruthy();
    expect(screen.getByTestId('dream-friends').textContent).toContain('ABCDE');
    expect(screen.getByRole('button', { name: 'Dream alone' })).toBeTruthy();
  });

  it('locked: the server’s reason, every start disabled', async () => {
    useDreamStore.getState().setInfo(info({ unlocked: false, lockedReason: 'Earn your first badge.' }));
    mountScreen();
    expect((await screen.findByTestId('dream-locked')).textContent).toContain('Earn your first badge.');
    expect((screen.getByRole('button', { name: 'Dream alone' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Open a crew' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByTestId('dream-join-code') as HTMLInputElement).disabled).toBe(true);
  });

  it('join with a code: upper-cased as typed, refused until it is five good letters, then POST /dreamrift/join', async () => {
    useDreamStore.getState().setInfo(info());
    const enterDream = vi.fn(async () => undefined);
    __setWorldSessionForTests({ enterDream, send: vi.fn(), returnToWorld: vi.fn() } as unknown as WorldSession);
    api.mockResolvedValueOnce({ seat: seat('dream-7', 'dreamrift'), code: 'KQRTV' });
    mountScreen();
    const input = (await screen.findByTestId('dream-join-code')) as HTMLInputElement;
    const join = within(screen.getByRole('form', { name: 'Join with a code' })).getByRole('button', { name: 'Join' });
    fireEvent.change(input, { target: { value: 'kqrt' } });
    expect(input.value).toBe('KQRT');
    expect((join as HTMLButtonElement).disabled).toBe(true);
    fireEvent.blur(input);
    expect(screen.getByTestId('dream-code-hint').textContent).toContain('Five letters');
    fireEvent.change(input, { target: { value: 'kqrtv' } });
    expect((join as HTMLButtonElement).disabled).toBe(false);
    await act(async () => {
      fireEvent.click(join);
    });
    expect(api).toHaveBeenCalledWith('dreamriftJoin', { body: { code: 'KQRTV' } });
    expect(enterDream).toHaveBeenCalledWith(seat('dream-7', 'dreamrift'));
  });

  it('a server without the Dreamrift, and a failed read with a retry', async () => {
    useDreamStore.getState().setInfo(null, 'unavailable');
    mountScreen();
    expect((await screen.findByTestId('emptystate')).textContent).toContain('No dream reaches this server');
    cleanup();
    useDreamStore.getState().setInfo(null, 'error');
    mountScreen();
    expect((await screen.findByTestId('emptystate')).textContent).toContain('Try again');
  });
});

// ---- the overlays through a run ------------------------------------------------------------------------------------

describe('in the dream', () => {
  function enter(v: DreamStateView): ReturnType<typeof vi.fn> {
    const send = vi.fn();
    const returnToWorld = vi.fn(async () => undefined);
    __setWorldSessionForTests({ send, returnToWorld, kind: 'dream', selfId: PLAYER_ID } as unknown as WorldSession);
    useDreamStore.getState().setInDream(true);
    act(() => useDreamStore.getState().applyState(v));
    return Object.assign(send, { returnToWorld });
  }

  it('gathering → floor → relic → descent → results', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
    const send = enter(snapshot({ crew: [member(), member({ playerId: FRIEND, name: 'mira', leader: false, ready: true, picks: [copy('f1', 'cindercap')] })] }));
    render(
      <>
        <DreamriftOverlays />
        <DreamTitleCard />
      </>,
    );
    // the title card covers the way in
    expect(screen.getByTestId('dreamtitle').textContent).toContain('Stratum I');

    // gathering: the code big, picks go out as `dream pick`, Ready needs the server's picks, Begin waits
    const gather = screen.getByTestId('dreamgathering');
    expect(within(gather).getByTestId('dreamcode').textContent).toContain('KQRTV');
    const party = within(gather).getByTestId('dreamparty');
    fireEvent.click(within(party).getAllByRole('button')[0]!);
    fireEvent.click(within(party).getAllByRole('button')[2]!);
    expect(send).toHaveBeenLastCalledWith('dream', { action: 'pick', picks: ['c1', 'c3'] });
    expect((within(gather).getByRole('button', { name: 'Ready' }) as HTMLButtonElement).disabled).toBe(true);
    expect((within(gather).getByRole('button', { name: 'Begin' }) as HTMLButtonElement).disabled).toBe(true);
    // the echo of the first pick lands after the second click: it does not undo the second (found live)
    act(() => useDreamStore.getState().applyState(snapshot({ crew: [member({ picks: [copy('c1', 'bramblecub')] }), member({ playerId: FRIEND, name: 'mira', leader: false, ready: true, picks: [copy('f1', 'cindercap')] })] })));
    expect(within(screen.getByTestId('dreamparty')).getAllByRole('button')[2]!.getAttribute('aria-pressed')).toBe('true');
    act(() => useDreamStore.getState().applyState(snapshot({ crew: [member({ picks: [copy('c1', 'bramblecub'), copy('c3', 'glimfin')] }), member({ playerId: FRIEND, name: 'mira', leader: false, ready: true, picks: [copy('f1', 'cindercap')] })] })));
    fireEvent.click(within(screen.getByTestId('dreamgathering')).getByRole('button', { name: 'Ready' }));
    expect(send).toHaveBeenLastCalledWith('dream', { action: 'ready', ready: true });
    const crewReady = [member({ ready: true, picks: [copy('c1', 'bramblecub'), copy('c3', 'glimfin')] }), member({ playerId: FRIEND, name: 'mira', leader: false, ready: true, picks: [copy('f1', 'cindercap')] })];
    act(() => useDreamStore.getState().applyState(snapshot({ crew: crewReady })));
    fireEvent.click(within(screen.getByTestId('dreamgathering')).getByRole('button', { name: 'Begin' }));
    expect(send).toHaveBeenLastCalledWith('dream', { action: 'begin' });

    // the floor: the strip, the crew, the objective; the title card lifts once the scene built the floor
    const started = Date.now();
    const onFloor = (over: Partial<DreamStateView> = {}): DreamStateView =>
      snapshot({ phase: 'floor', startedAt: started, crew: crewReady.map((m) => ({ ...m, ready: false })), ...over });
    act(() => useDreamStore.getState().applyState(onFloor({ echoes: [{ id: `${z(0)}.echo0`, state: 'beaten', by: 'qa_tester' }, { id: `${z(0)}.echo1`, state: 'open', by: null }, { id: `${z(0)}.echo2`, state: 'open', by: null }] })));
    expect(screen.queryByTestId('dreamgathering')).toBeNull();
    expect(screen.getByTestId('dreamobjective').textContent).toBe('Echoes 1 / 3');
    expect(screen.getAllByTestId('dreamcrew-row')).toHaveLength(2);
    act(() => {
      useDreamStore.getState().setSceneZone(z(0));
      setWorldBoot({ ready: true });
      vi.advanceTimersByTime(TITLE_MIN_MS + 600);
    });
    // it fades out, then goes
    act(() => vi.advanceTimersByTime(500));
    expect(screen.queryByTestId('dreamtitle')).toBeNull();

    // the stair opened: three relics; a held one asks which living copy holds it
    const offer = ['dream_lucid_fang', 'dream_spring', 'dream_still_shell'];
    act(() => useDreamStore.getState().applyState(onFloor({ stairOpen: true, relicOffer: offer, crew: [{ ...crewReady[0]!, ready: false, relicPending: true }, { ...crewReady[1]!, ready: false }] })));
    expect(screen.getByTestId('dreamobjective').textContent).toBe('The Waking Stair is open');
    const choice = screen.getByTestId('dreamrelicchoice');
    const cards = within(choice).getAllByTestId('dreamrelic-offer');
    expect(cards.map((c) => c.textContent)).toEqual(expect.arrayContaining([expect.stringContaining('Lucid Fang'), expect.stringContaining('Dream Spring')]));
    fireEvent.click(cards[0]!);
    const take = within(choice).getByRole('button', { name: 'Take it' }) as HTMLButtonElement;
    expect(take.disabled).toBe(true);
    fireEvent.click(within(within(choice).getByRole('group', { name: 'Who holds it' })).getByText('Glimfin'));
    fireEvent.click(take);
    expect(send).toHaveBeenLastCalledWith('dream', { action: 'relic', relicId: 'dream_lucid_fang', holderId: 'dream:c3' });

    // the descent: the countdown, then the next floor's card
    act(() => useDreamStore.getState().applyState(onFloor({ stairOpen: true, descendAt: Date.now() + 8000, now: Date.now() })));
    expect(screen.getByTestId('dreamdescend').textContent).toContain('8');
    expect(screen.getByTestId('dreamdescend').textContent).toContain('Stratum II');
    act(() => useDreamStore.getState().applyState(onFloor({ floor: 1, zoneId: z(1), echoes: [], caches: [] })));
    expect(screen.getByTestId('dreamtitle').getAttribute('data-floor')).toBe('1');
    expect(screen.getByTestId('dreamtitle').textContent).toContain('Stratum II');

    // the end: depth, time, rank, rewards; Back to world leaves the dream room
    act(() => useDreamStore.getState().applyState(onFloor({ phase: 'ended', floor: 1, zoneId: z(1), result: { reason: 'woken', depth: 1, cleared: false, timeMs: 754_000, rank: 4, rewards: { money: 600, items: {}, trainerExp: 0, ratingDelta: null, badge: null } } })));
    const results = screen.getByTestId('dreamresults');
    expect(results.textContent).toContain('Reached Stratum II');
    expect(results.textContent).toContain('12:34');
    expect(results.textContent).toContain('#4');
    expect(within(results).getByTestId('dreamresults-rewards').textContent).toContain('+600');
    fireEvent.click(within(results).getByRole('button', { name: 'Back to world' }));
    expect(send.returnToWorld).toHaveBeenCalledTimes(1);
  });
});

// ---- the floor in the world --------------------------------------------------------------------------------------

describe('DreamViews', () => {
  it('a beaten echo and a taken cache lose their prompts; the stair reads sealed, then Descend', async () => {
    const { InteractionTargets, makeInteractable } = await import('../src/scene/interaction');
    const { DreamViews } = await import('../src/scene/DreamViews');
    const { zone } = await import('@ewa/content');
    const def = zone(z(0) as never);
    const prompts: (string | null)[] = [];
    const targets = new InteractionTargets((p) => prompts.push(p === null ? null : `${p.verb} · ${p.target}`));
    targets.setStatics([
      ...def.trainers.map((t) => makeInteractable(t.id, 'trainer', t.x, t.z, 'Challenge', t.name, 'E')),
      ...def.items.map((i) => makeInteractable(i.id, 'item', i.x, i.z, 'Touch', i.item, 'E')),
      ...def.warps.map((w) => makeInteractable(w.id, 'warp', w.x, w.z, 'Enter', w.label, 'E')),
    ]);
    const despawned: string[] = [];
    const views = new DreamViews({
      targets,
      interactKey: () => 'E',
      actors: () => ({ setHidden: () => undefined, despawn: (id) => despawned.push(id) }),
      inBattle: () => false,
      fx: () => undefined,
      height: () => 0,
    });
    const echoes = snapshot().echoes.map((e, i) => (i === 0 ? { ...e, state: 'beaten' as const, by: 'qa_tester' } : e));
    const caches = snapshot().caches.map((c, i) => (i === 0 ? { ...c, takenBy: 'qa_tester' } : c));
    views.onZone(def, snapshot({ phase: 'floor', echoes, caches }));
    const entry = (id: string) => targets.staticEntries().find((e) => e.id === id)!;
    expect(entry(`${z(0)}.echo0`).enabled).toBe(false);
    expect(entry(`${z(0)}.echo1`).enabled).toBe(true);
    expect(entry(`${z(0)}.cache0`).enabled).toBe(false);
    expect(entry(`${z(0)}.cache1`).enabled).toBe(true);
    expect(despawned).toEqual([`${z(0)}.echo0`]); // already beaten when the floor loaded: never shown
    // a crewmate fights echo1: no one else is offered it until it is open again (or beaten)
    views.sync(snapshot({ phase: 'floor', echoes: echoes.map((e, i) => (i === 1 ? { ...e, state: 'fighting' as const, by: 'crewmate' } : e)), caches }));
    expect(entry(`${z(0)}.echo1`).enabled).toBe(false);
    views.sync(snapshot({ phase: 'floor', echoes, caches }));
    expect(entry(`${z(0)}.echo1`).enabled).toBe(true);
    const stair = def.warps.find((w) => w.id.endsWith('.stair'))!;
    targets.step(stair.x, stair.z, false);
    expect(prompts.at(-1)).toBe('Look at · The Waking Stair (sealed)');
    views.sync(snapshot({ phase: 'floor', echoes: echoes.map((e) => ({ ...e, state: 'beaten' as const })), caches, stairOpen: true }));
    targets.step(stair.x, stair.z, false);
    expect(prompts.at(-1)).toBe('Descend · The Waking Stair');
    expect(views.isStair(stair.id)).toBe(true);
  });
});
