/**
 * WorldSession (SPEC §20.3.4): the one Colyseus connection.
 *
 * - enter(zoneId): `POST /zone/enter { zoneId }` → SeatReservation (the server picks the shard; the client
 *   never calls joinOrCreate) → `sdk.auth.token = access` → `client.consumeSeatReservation(seat, ZoneState)`.
 *   403 `gated` → toast and stay; 409 `wrongZone` → retried once with the zone the server names.
 * - Every ServerMessage type is registered once with `room.onMessage(type, cb)` (no '*' handler); the
 *   disposers are collected and called on leave/handover. Payloads are validated with protocol's
 *   SERVER_MESSAGES schemas (the handover seat goes straight into consumeSeatReservation).
 * - Reconnect: on an unconsented drop the SDK's built-in reconnection runs with the spec's schedule
 *   (1, 2, 4, 8, 8, 8 s — 6 attempts); `ui.connection` goes 'reconnecting' → 'connected' | 'offline'.
 *   On reconnect `/me` is re-read through hydrateFromMe. Deviation D5: the SDK's reconnection is
 *   configured rather than a hand-rolled `client.reconnect(token)` loop (0.18 retries internally and a
 *   second loop would race it).
 * - Handover (spine §4.6): consume the destination seat, wait for its first state, send `handoverAck`
 *   there, swap; the source is closed by the server with 4002 (we leave it ourselves after 6 s otherwise).
 *
 * Part 2 (World3D / SceneDirector / BattleController) plugs in through `onRoom`, `onMessage` and
 * `onReconnected` — nothing here touches the scene.
 *
 * Arena PvP (protocol arena.ts): the session holds either the zone room or ONE `arena` room (`kind`). `enterArena(seat)`
 * retires the zone room (a consented leave: the server writes the position; no offline / kicked UI), consumes the arena
 * seat and adopts it with the same message wiring (`onRoom` fires null, `onArena` fires the arena room); a second
 * `enterArena` from inside an arena (Queue again) hops rooms. `returnToWorld()` leaves the arena and enters the zone
 * the player left. `POST /zone/enter` answering 409 `inArena` (a reload mid arena battle) rejoins the arena
 * (`POST /arena/rejoin`). While in the arena only the battle messages are sent (`ARENA_SENDABLE`); `enter()` keeps the
 * player in the arena (a remount of the shell must not forfeit a battle).
 *
 * The Dreamrift (protocol dreamrift.ts): a third kind, `dream`. `enterDream(seat)` retires the zone room like the arena
 * does, consumes the dream seat with the protocol `ZoneState` and adopts it LIKE A ZONE (`room` / `zoneId` / `onRoom`),
 * with the floor's dream zone id as the zone: the id comes from the run's `dreamState` (the first one adopts the room,
 * a later one with another `zoneId` is a floor change: `onRoom` fires again with the same room and the new id, and the
 * scene reloads in place). Everything a zone sends is sent there except trades, challenges, fast travel and the like
 * (`DREAM_SENDABLE`). `returnToWorld()` leaves the dream for the zone the player left; `/zone/enter` answering 409
 * `inDream` (a reload mid run) rejoins it (`POST /dreamrift/rejoin`); `enter()` keeps the player in the dream.
 *
 * The Giant Den (protocol giantDen.ts) rides the same `dream` kind with `runKind` 'den': its room is zone-like too, the
 * chamber floor comes from `denState`, `inDen` rejoins through `POST /den/rejoin`.
 */
import { Client } from '@colyseus/sdk';
import type { Room } from '@colyseus/sdk';
import { ArenaState, CLIENT_MESSAGES, CLOSE_CODES, IN_DEN, IN_DREAM, SERVER_MESSAGES, SERVER_MESSAGE_TYPES, WORLD_FULL, WorldFullErr, ZoneState } from '@ewa/protocol';
import type { ClientMessageType, ClientPayload, SeatReservation, ServerMessage, ServerMessageOf, ZoneId } from '@ewa/protocol';
import { toast } from '../state/notifications';
import { useSessionStore } from '../state/session';
import { ownBuild } from '../state/newVersion';
import { useUiStore } from '../state/ui';
import { ApiFailure, apiFetch } from './api';
import { isReplayBattle } from '../battle/replayId';

export type ZoneRoom = Room<unknown, ZoneState>;
export type ArenaRoom = Room<unknown, ArenaState>;
/**
 * Which room the session is about: the world's zone room, an arena (the arena's socket may already be closed), or a
 * Dreamrift run (a zone-like room whose zone is the floor's dream zone).
 */
export type SessionKind = 'zone' | 'arena' | 'dream';
/** The client messages an arena room takes (everything else is dropped silently while in the arena). */
export const ARENA_SENDABLE: ReadonlySet<ClientMessageType> = new Set<ClientMessageType>(['battleAction', 'battleResync']);
/**
 * The client messages a dream room takes: walking, talking, battles, the Deep's raid and the run's own `dream`; a den
 * room (the same kind) also takes the run's `den` and the giants' catch.
 */
export const DREAM_SENDABLE: ReadonlySet<ClientMessageType> = new Set<ClientMessageType>([
  'input', 'emote', 'chat', 'interact', 'battleAction', 'battleResync', 'raidJoin', 'raidReady', 'raidAction', 'raidLeave', 'dream', 'den', 'raidCatch',
]);
/** Which run a `dream`-kind session is in: the Dreamrift or the Giant Den. */
export type RunKind = 'dream' | 'den';
/** A dream room that sent no `dreamState` this long after the join is adopted on its first floor anyway. */
export const DREAM_FIRST_STATE_MS = 4000;

export interface WorldSession {
  /** the ZONE room (null while in an arena); in a dream, the dream room once its floor is known */
  readonly room: ZoneRoom | null;
  /** the arena room while in an arena and its socket is open */
  readonly arenaRoom: ArenaRoom | null;
  /** 'arena' from `enterArena` / 'dream' from `enterDream` until `returnToWorld` (or a real leave) */
  readonly kind: SessionKind;
  /** in a `dream`-kind session: the Dreamrift or the Giant Den (optional so test fakes need not carry it) */
  readonly runKind?: RunKind;
  /** the zone the player returns to from the arena or a dream (null outside them) */
  readonly homeZone: ZoneId | null;
  /** player uuid (room.state.players key), not sessionId */
  readonly selfId: string;
  /** the zone (in a dream: the floor's dream zone id, null until the run's first `dreamState`) */
  readonly zoneId: ZoneId | null;
  /**
   * `quiet` (ConnectionOverlay's own retries): a server that cannot be reached, is full or is busy only rejects
   * (`isTransientFailure`), with no toast and the reason on the overlay kept.
   */
  enter(zoneId: ZoneId, quiet?: boolean): Promise<void>;
  /** Validates with CLIENT_MESSAGES[type] (throws in dev, drops + console.error in prod), then room.send. */
  send<K extends ClientMessageType>(type: K, payload: ClientPayload<K>): void;
  /** one dispatcher; fan-out inside the client */
  onMessage(cb: (m: ServerMessage) => void): () => void;
  /**
   * Battle replays: hands a client-made message to every `onMessage` listener as if the server had sent it (the replay
   * driver plays a shared battle through the scene's normal battle path). Optional so test fakes need not carry it.
   */
  inject?(m: ServerMessage): void;
  handover(m: ServerMessageOf<'handover'>): Promise<void>;
  /** Moves the player into the arena room of `seat` (from the zone, or from another arena). */
  enterArena(seat: SeatReservation): Promise<void>;
  /** Leaves the arena or the dream (a consented leave; mid-battle it forfeits) and enters the zone the player left. */
  returnToWorld(): Promise<void>;
  /** Moves the player into the dream room of `seat` (from the zone; a second one from a dream hops runs); `run` 'den' for a den room. */
  enterDream?(seat: SeatReservation, run?: RunKind): Promise<void>;
  /**
   * Fires on dream entry (true, false), when the dream room closed under the player (true, true: disposed after the
   * run, or a dead socket) and on the return (false, false). Optional so test fakes need not carry it.
   */
  onDream?(cb: (inDream: boolean, closed: boolean) => void): () => void;
  /**
   * Fires on arena entry (the room), when the arena room is retired for a hop (null, true), when it closed under the
   * player (null, true, closed = true: disposed after the battle, or a dead socket) and on the return (null, false).
   */
  onArena(cb: (room: ArenaRoom | null, inArena: boolean, closed: boolean) => void): () => void;
  leave(): Promise<void>;
  /** part 2 seam: fires with the new room (or null) on join, handover and leave */
  onRoom(cb: (room: ZoneRoom | null, zoneId: ZoneId | null) => void): () => void;
  /** part 2 seam: prediction + remote buffers are cleared here after a reconnect */
  onReconnected(cb: () => void): () => void;
  /** useRoomState: fires on every applied patch of the current room and on every room change */
  subscribeState(cb: () => void): () => void;
}

export interface WorldSessionDeps {
  readonly wsUrl: string;
  readonly createClient: (url: string) => Client;
  readonly fetchSeat: (zoneId: ZoneId) => Promise<SeatReservation>;
  /** `POST /arena/rejoin`: the seat of the arena the server still has the player in (a reload mid arena battle) */
  readonly rejoinArena: () => Promise<SeatReservation>;
  /** `POST /dreamrift/rejoin`: the seat of the dream room the server still has the player in (a reload mid run) */
  readonly rejoinDream?: () => Promise<SeatReservation>;
  /** the dream zone id of today's first floor, for a dream room that sends no `dreamState` (`DREAM_FIRST_STATE_MS`) */
  readonly firstDreamZone?: () => ZoneId | null;
  /** `POST /den/rejoin`: the seat of the den room the server still has the player in (a reload mid run) */
  readonly rejoinDen?: () => Promise<SeatReservation>;
  /** the chamber floor the last den seat named, for a den room that sends no `denState` in time */
  readonly firstDenZone?: () => ZoneId | null;
  readonly refetchMe: () => Promise<void>;
  readonly accessToken: () => string | null;
  readonly selfId: () => string;
  readonly dev: boolean;
}

/** SPEC §20.3.4 reconnect schedule: 1, 2, 4, 8, 8, 8 s. */
export const RECONNECT_DELAYS_MS = [1000, 2000, 4000, 8000, 8000, 8000] as const;
/** The world is full and we have a place in the line (`UiState.line`). */
export function isWorldFull(e: unknown): boolean {
  return e instanceof ApiFailure && e.error.code === WORLD_FULL;
}
/** Worth another try by itself: no answer, a server error (down, restarting, full) or a rate limit. Anything else is a refusal. */
export function isTransientFailure(e: unknown): boolean {
  if (!(e instanceof ApiFailure)) return true;
  return e.error.status === 0 || e.error.status >= 500 || e.error.status === 429;
}
const HANDOVER_STATE_TIMEOUT_MS = 5000;
/** Colyseus `CloseCode.SERVER_SHUTDOWN` (@colyseus/shared-types 0.18.2): a server restart, not a takeover. */
export const SERVER_SHUTDOWN_CODE = 4001;
const SOURCE_LEAVE_GRACE_MS = 6000;

/**
 * `VITE_WS_URL` may be absolute (`wss://ewamon.example.com/colyseus`) or a path (`/colyseus`, same origin as the page).
 * Unset: the page's own host on :2567, so a dev server opened by LAN IP still reaches the game server.
 */
export function defaultWsUrl(): string {
  const env = (import.meta as { env?: Record<string, string | undefined> }).env;
  const configured = env?.['VITE_WS_URL'];
  const loc = typeof location === 'undefined' ? null : location;
  const proto = loc?.protocol === 'https:' ? 'wss:' : 'ws:';
  if (configured?.startsWith('/')) return loc ? `${proto}//${loc.host}${configured}` : `ws://localhost${configured}`;
  return configured ?? `${proto}//${loc?.hostname || 'localhost'}:2567`;
}

export function createWorldSession(deps: WorldSessionDeps): WorldSession {
  let client: Client | null = null;
  /** the open socket of either kind (`kind` says which) */
  let active: Room | null = null;
  let kind: SessionKind = 'zone';
  /** the run a `dream`-kind session is in */
  let runKind: RunKind = 'dream';
  let zoneId: ZoneId | null = null;
  /** arena: the zone to return to */
  let home: ZoneId | null = null;
  let entering: { zoneId: ZoneId; promise: Promise<void> } | null = null;
  /** an arena hop / return / rejoin in flight (the switches run one at a time) */
  let switching: Promise<void> | null = null;
  let handingOver = false;
  let disposers: (() => void)[] = [];
  let reconnectPoll: ReturnType<typeof setInterval> | null = null;
  const messageListeners = new Set<(m: ServerMessage) => void>();
  const roomListeners = new Set<(room: ZoneRoom | null, zoneId: ZoneId | null) => void>();
  const arenaListeners = new Set<(room: ArenaRoom | null, inArena: boolean, closed: boolean) => void>();
  const dreamListeners = new Set<(inDream: boolean, closed: boolean) => void>();
  /** a dream joined but not adopted yet (waiting for its first `dreamState`) */
  let dreamWait: ReturnType<typeof setTimeout> | null = null;
  const reconnectListeners = new Set<() => void>();
  const stateListeners = new Set<() => void>();
  /** rooms we are leaving on purpose (consented leave, handover source, arena switch): their onLeave is expected */
  const retiring = new WeakSet<object>();

  /** the zone-like room: the zone's, or the dream's once its floor is known */
  const zoneRoom = (): ZoneRoom | null => (kind === 'zone' || (kind === 'dream' && zoneId !== null) ? (active as ZoneRoom | null) : null);
  const arenaRoom = (): ArenaRoom | null => (kind === 'arena' ? (active as ArenaRoom | null) : null);

  const emitState = (): void => {
    for (const l of stateListeners) l();
  };
  const emitRoom = (): void => {
    const r = zoneRoom();
    for (const l of roomListeners) l(r, r === null ? null : zoneId);
    emitState();
  };
  const emitArena = (closed = false): void => {
    const r = arenaRoom();
    for (const l of arenaListeners) l(r, kind === 'arena', closed);
    emitState();
  };
  const emitDream = (closed = false): void => {
    for (const l of dreamListeners) l(kind === 'dream', closed);
    emitState();
  };
  const clearDreamWait = (): void => {
    if (dreamWait !== null) clearTimeout(dreamWait);
    dreamWait = null;
  };

  /** A dream room's floor (its first `dreamState`, or a floor change): the scene loads `z` with the same room. */
  function dreamFloor(r: Room, z: ZoneId): void {
    if (r !== active || kind !== 'dream' || zoneId === z) return;
    clearDreamWait();
    zoneId = z;
    emitRoom();
  }

  const dispatch = (m: ServerMessage): void => {
    for (const l of messageListeners) {
      try {
        l(m);
      } catch (e) {
        console.error('server message handler failed', m.type, e);
      }
    }
  };

  const ui = (): ReturnType<typeof useUiStore.getState> => useUiStore.getState();

  function stopReconnectPoll(): void {
    if (reconnectPoll !== null) clearInterval(reconnectPoll);
    reconnectPoll = null;
  }

  function configureReconnection(r: Room): void {
    const rc = r.reconnection;
    rc.enabled = true;
    rc.maxRetries = RECONNECT_DELAYS_MS.length;
    rc.minDelay = RECONNECT_DELAYS_MS[0];
    rc.maxDelay = 8000;
    rc.minUptime = 1000;
    rc.backoff = (attempt: number): number => RECONNECT_DELAYS_MS[Math.min(attempt, RECONNECT_DELAYS_MS.length) - 1] ?? 8000;
  }

  /** Registers every ServerMessage type once on `r` (a zone or an arena room); returns the disposers. */
  function wire(r: Room, which: SessionKind): (() => void)[] {
    const out: (() => void)[] = [];
    for (const type of SERVER_MESSAGE_TYPES) {
      const schema = SERVER_MESSAGES[type];
      out.push(
        r.onMessage(type, (payload: unknown) => {
          if (r !== active) return; // a handover source / a left room still delivering after the swap
          const parsed = schema.safeParse(payload);
          if (!parsed.success) {
            console.error('invalid server message', type, parsed.error.issues.slice(0, 3));
            return;
          }
          dispatch(parsed.data as unknown as ServerMessage);
          // a dream room: the run's floor is the zone (the store has the snapshot first: the title card covers the load)
          if (which === 'dream' && (type === 'dreamState' || type === 'denState')) dreamFloor(r, (parsed.data as { readonly zoneId: string }).zoneId as ZoneId);
        }),
      );
    }
    const onState = (): void => {
      if (r === active) emitState();
    };
    r.onStateChange(onState);
    out.push(() => r.onStateChange.remove(onState));

    r.onDrop(() => {
      if (r !== active) return;
      ui().setConnection('reconnecting', 1);
      stopReconnectPoll();
      reconnectPoll = setInterval(() => {
        if (r !== active) return stopReconnectPoll();
        const attempt = Math.max(1, r.reconnection.retryCount);
        if (ui().connection === 'reconnecting') ui().setConnection('reconnecting', attempt);
      }, 500);
    });
    r.onReconnect(() => {
      if (r !== active) return;
      stopReconnectPoll();
      ui().setConnection('connected');
      for (const l of reconnectListeners) l();
      void deps.refetchMe().catch((e: unknown) => console.warn('re-reading /me after reconnect failed', e));
    });
    r.onLeave((code: number) => {
      stopReconnectPoll();
      if (retiring.has(r) || r !== active) return;
      const wasReconnecting = ui().connection === 'reconnecting';
      disposeWiring();
      active = null;
      if (which === 'arena') {
        // the arena closed under the player (disposed after the battle, or the socket died): the scene stays until the
        // arena flow sends them back (`onArena(null, true)`); only a takeover is an offline state
        if (code === CLOSE_CODES.replaced) ui().setConnection('offline', 0, 'replaced');
        else ui().setConnection('connected');
        emitArena(true);
        return;
      }
      if (which === 'dream') {
        // the dream closed under the player (the run ended and the room went, or the socket died): the floor stays on
        // screen until the dream flow sends them back (`onDream(true, true)`); only a takeover is an offline state
        clearDreamWait();
        if (code === CLOSE_CODES.replaced) ui().setConnection('offline', 0, 'replaced');
        else ui().setConnection('connected');
        emitRoom();
        emitDream(true);
        return;
      }
      if (code === CLOSE_CODES.replaced) ui().setConnection('offline', 0, 'replaced');
      else if (code === SERVER_SHUTDOWN_CODE) ui().setConnection('offline', 0, 'restarted');
      else if (code === CLOSE_CODES.kicked && !wasReconnecting) ui().setConnection('offline', 0, 'kicked');
      else ui().setConnection('offline', 0, 'failed');
      emitRoom();
    });
    return out;
  }

  function disposeWiring(): void {
    for (const d of disposers) d();
    disposers = [];
  }

  function adopt(r: ZoneRoom, z: ZoneId): void {
    disposeWiring();
    clearDreamWait();
    kind = 'zone';
    home = null;
    active = r;
    zoneId = z;
    configureReconnection(r);
    disposers = wire(r, 'zone');
    useSessionStore.getState().setZone(z);
    ui().setConnection('connected');
    emitRoom();
  }

  function adoptArena(r: ArenaRoom): void {
    disposeWiring();
    kind = 'arena';
    active = r;
    zoneId = null;
    configureReconnection(r);
    disposers = wire(r, 'arena');
    ui().setConnection('connected');
    emitArena();
  }

  /**
   * A dream room: wired at once (its `dreamState` reaches the store), adopted as the zone-like room when the first
   * snapshot names the floor (`dreamFloor`), or after `DREAM_FIRST_STATE_MS` on today's first floor.
   */
  function adoptDream(r: ZoneRoom): void {
    disposeWiring();
    clearDreamWait();
    kind = 'dream';
    active = r;
    zoneId = null;
    configureReconnection(r);
    disposers = wire(r, 'dream');
    ui().setConnection('connected');
    emitDream();
    dreamWait = setTimeout(() => {
      dreamWait = null;
      const first = (runKind === 'den' ? deps.firstDenZone?.() : deps.firstDreamZone?.()) ?? null;
      if (first !== null) dreamFloor(r, first);
    }, DREAM_FIRST_STATE_MS);
  }

  function sdk(): Client {
    if (client === null) client = deps.createClient(deps.wsUrl);
    client.auth.token = deps.accessToken() ?? '';
    return client;
  }

  /** Retires the open socket (a consented leave: its onLeave is expected) and tells the listeners it is gone. */
  async function retire(): Promise<void> {
    stopReconnectPoll();
    clearDreamWait();
    const r = active;
    const was = kind;
    disposeWiring();
    active = null;
    if (was === 'zone' || was === 'dream') zoneId = null;
    if (r === null) return;
    retiring.add(r);
    if (was === 'zone' || was === 'dream') emitRoom();
    else emitArena();
    try {
      await r.leave(true);
    } catch (_e) {
      // already closed
    }
  }

  /** Into the arena of `seat`; `from` is the zone to return to. A failed join goes back to that zone. */
  async function joinArena(seat: SeatReservation, from: ZoneId | null): Promise<void> {
    home = from ?? home ?? useSessionStore.getState().zoneId;
    const wasDream = kind === 'dream';
    await retire();
    kind = 'arena';
    if (wasDream) emitDream();
    let r: ArenaRoom;
    try {
      r = (await sdk().consumeSeatReservation(seat, ArenaState)) as ArenaRoom;
    } catch (e) {
      console.error('arena join failed', e);
      toast('danger', 'Could not reach the arena.');
      await backToZone();
      return;
    }
    adoptArena(r);
  }

  /** Into the dream room of `seat`; `from` is the zone to return to. A failed join goes back to that zone. */
  async function joinDream(seat: SeatReservation, from: ZoneId | null, run: RunKind = 'dream'): Promise<void> {
    home = from ?? home ?? useSessionStore.getState().zoneId;
    const wasArena = kind === 'arena';
    const wasRun = kind === 'dream' && runKind !== run;
    await retire();
    if (wasArena) emitArena();
    // a hop from the Dreamrift into a den (or back): the old run's flow hears it left first
    if (wasRun) {
      kind = 'zone';
      emitDream();
    }
    kind = 'dream';
    runKind = run;
    let r: ZoneRoom;
    try {
      r = (await sdk().consumeSeatReservation(seat, ZoneState)) as ZoneRoom;
    } catch (e) {
      console.error('dream join failed', e);
      toast('danger', run === 'den' ? 'The den would not open.' : 'The dream would not open.');
      await backToZone();
      return;
    }
    adoptDream(r);
  }

  /** Out of the arena or the dream (its room already left) into the zone the player came from. */
  async function backToZone(): Promise<void> {
    const target = home ?? useSessionStore.getState().zoneId;
    const was = kind;
    kind = 'zone';
    home = null;
    zoneId = null;
    if (was === 'dream') emitDream();
    else emitArena();
    if (target === null) {
      ui().setConnection('offline', 0, 'failed');
      return;
    }
    await doEnter(target, false).catch(() => undefined); // doEnter toasts + flips ui.connection itself
  }

  /** One switch at a time (an arena hop, a return, a rejoin). */
  function serial(run: () => Promise<void>): Promise<void> {
    const prev = switching;
    const p: Promise<void> = (async () => {
      if (prev !== null) await prev.catch(() => undefined);
      await run();
    })().finally(() => {
      if (switching === p) switching = null;
    });
    switching = p;
    return p;
  }

  async function doEnter(target: ZoneId, retried: boolean, quiet = false): Promise<void> {
    let seat: SeatReservation;
    try {
      seat = await deps.fetchSeat(target);
    } catch (e) {
      // the world is full: the server gave us a place in the line, and the overlay asks again when it said to
      const line = e instanceof ApiFailure && e.error.code === WORLD_FULL ? WorldFullErr.omit({ code: true }).safeParse(e.error.extra) : null;
      if (line?.success === true) {
        ui().setLine(line.data);
        throw e;
      }
      if (quiet && isTransientFailure(e)) throw e;
      if (e instanceof ApiFailure) {
        const zoneFromServer = e.error.extra?.['zoneId'];
        if (e.error.code === 'wrongZone' && !retried && typeof zoneFromServer === 'string') {
          return doEnter(zoneFromServer as ZoneId, true, quiet);
        }
        // arena PvP: a reload mid arena battle — the server still seats the player in the arena
        if (e.error.code === 'inArena' && !retried) {
          let arenaSeat: SeatReservation | null = null;
          try {
            arenaSeat = await deps.rejoinArena();
          } catch (_e) {
            arenaSeat = null; // the arena ended in between: the zone takes the player again
          }
          if (arenaSeat === null) return doEnter(target, true, quiet);
          return joinArena(arenaSeat, target);
        }
        // the Dreamrift: a reload mid run — the server still holds the player in the dream room
        if (e.error.code === IN_DREAM && !retried && deps.rejoinDream !== undefined) {
          let dreamSeat: SeatReservation | null = null;
          try {
            dreamSeat = await deps.rejoinDream();
          } catch (_e) {
            dreamSeat = null; // the run ended in between: the zone takes the player again
          }
          if (dreamSeat === null) return doEnter(target, true, quiet);
          return joinDream(dreamSeat, target);
        }
        // the Giant Den: the same for a den run (`POST /den/rejoin`)
        if (e.error.code === IN_DEN && !retried && deps.rejoinDen !== undefined) {
          let denSeat: SeatReservation | null = null;
          try {
            denSeat = await deps.rejoinDen();
          } catch (_e) {
            denSeat = null;
          }
          if (denSeat === null) return doEnter(target, true, quiet);
          return joinDream(denSeat, target, 'den');
        }
        if (e.error.code === 'gated') toast('warn', 'You need its badge to go there.');
        else if (e.error.code === 'inBattle') toast('warn', 'Finish your battle first.');
        else toast('danger', e.error.status === 0 ? 'We cannot reach the world. Check your connection and try again.' : 'We could not let you in just now. Try again.');
        ui().setConnection('offline', 0, 'failed');
      }
      throw e;
    }
    let r: ZoneRoom;
    try {
      r = (await sdk().consumeSeatReservation(seat, ZoneState)) as ZoneRoom;
    } catch (e) {
      if (quiet) throw e;
      toast('danger', 'We cannot reach the world. Check your connection and try again.');
      ui().setConnection('offline', 0, 'failed');
      throw e;
    }
    adopt(r, target);
  }

  const session: WorldSession = {
    get room() {
      return zoneRoom();
    },
    get arenaRoom() {
      return arenaRoom();
    },
    get kind() {
      return kind;
    },
    get runKind() {
      return runKind;
    },
    get homeZone() {
      return kind === 'arena' || kind === 'dream' ? home : null;
    },
    get selfId() {
      return deps.selfId();
    },
    get zoneId() {
      return kind === 'zone' || kind === 'dream' ? zoneId : null;
    },

    enter(target, quiet = false) {
      if (kind === 'arena') {
        // the arena keeps the player (a shell remount must not forfeit a battle); with its socket gone (an offline
        // retry) the server is asked whether the arena still seats them, else the zone takes them back
        if (active !== null) return Promise.resolve();
        return serial(async () => {
          if (kind !== 'arena' || active !== null) return;
          let seat: SeatReservation | null = null;
          try {
            seat = await deps.rejoinArena();
          } catch (_e) {
            seat = null;
          }
          if (seat !== null) await joinArena(seat, home ?? target);
          else {
            home = home ?? target;
            await backToZone();
          }
        });
      }
      if (kind === 'dream') {
        // the dream keeps the player (a shell remount must not wake them); with its socket gone the server is asked
        // whether the run still holds them, else the zone takes them back
        if (active !== null) return Promise.resolve();
        return serial(async () => {
          if (kind !== 'dream' || active !== null) return;
          let seat: SeatReservation | null = null;
          const rejoin = runKind === 'den' ? deps.rejoinDen : deps.rejoinDream;
          try {
            seat = rejoin === undefined ? null : await rejoin();
          } catch (_e) {
            seat = null;
          }
          if (seat !== null) await joinDream(seat, home ?? target, runKind);
          else {
            home = home ?? target;
            await backToZone();
          }
        });
      }
      if (active !== null && zoneId === target) return Promise.resolve();
      if (entering !== null && entering.zoneId === target) return entering.promise;
      const promise = (async () => {
        if (active !== null) await session.leave();
        await doEnter(target, false, quiet);
      })().finally(() => {
        entering = null;
      });
      entering = { zoneId: target, promise };
      return promise;
    },

    send(type, payload) {
      // battle replays: a replay's battle exists only in this client; nothing about it goes to the server
      const battleId: unknown = typeof payload === 'object' && payload !== null ? (payload as { readonly battleId?: unknown }).battleId : undefined;
      if (typeof battleId === 'string' && isReplayBattle(battleId)) return;
      const parsed = CLIENT_MESSAGES[type].safeParse(payload);
      if (!parsed.success) {
        const msg = `invalid client message '${type}': ${parsed.error.issues.map((i) => i.message).join('; ')}`;
        if (deps.dev) throw new RangeError(msg);
        console.error(msg);
        return;
      }
      // an arena room takes only the battle messages (prediction input, chat, interacts … wait for the world)
      if (kind === 'arena' && !ARENA_SENDABLE.has(type)) return;
      // a dream room takes what a walk through a zone needs, and the run's own messages (no trades, no fast travel)
      if (kind === 'dream' && !DREAM_SENDABLE.has(type)) return;
      active?.send(type, parsed.data);
    },

    onMessage(cb) {
      messageListeners.add(cb);
      return () => messageListeners.delete(cb);
    },

    inject(m) {
      dispatch(m);
    },

    async handover(m) {
      const source = zoneRoom();
      if (handingOver || source === null || kind !== 'zone') return;
      handingOver = true;
      try {
        const dest = (await sdk().consumeSeatReservation(m.seat, ZoneState)) as ZoneRoom;
        await new Promise<void>((resolve) => {
          const t = setTimeout(resolve, HANDOVER_STATE_TIMEOUT_MS);
          dest.onStateChange.once(() => {
            clearTimeout(t);
            resolve();
          });
        });
        if (active !== source) {
          // an arena match took the player while the crossing was in flight: the destination is not wanted
          retiring.add(dest);
          void dest.leave(true);
          return;
        }
        dest.send('handoverAck', { roomId: m.roomId, seat: m.seat.sessionId });
        retiring.add(source);
        adopt(dest, m.zoneId);
        setTimeout(() => {
          // the server closes the source with 4002 once the destination confirms; this is the fallback
          if (source.connection?.isOpen) void source.leave(true);
        }, SOURCE_LEAVE_GRACE_MS);
      } catch (e) {
        console.error('handover failed', e);
        toast('warn', 'The way would not open. You are still here. Try again.');
      } finally {
        handingOver = false;
      }
    },

    enterArena(seat) {
      return serial(async () => {
        // a pending zone entry (the shell's first enter) would adopt its room after this: let it land first
        if (entering !== null) await entering.promise.catch(() => undefined);
        const from = kind === 'zone' ? (zoneId ?? useSessionStore.getState().zoneId) : home;
        await joinArena(seat, from);
      });
    },

    returnToWorld() {
      return serial(async () => {
        if (kind !== 'arena' && kind !== 'dream') return;
        await retire();
        await backToZone();
      });
    },

    enterDream(seat, run = 'dream') {
      return serial(async () => {
        // a pending zone entry (the shell's first enter) would adopt its room after this: let it land first
        if (entering !== null) await entering.promise.catch(() => undefined);
        const from = kind === 'zone' ? (zoneId ?? useSessionStore.getState().zoneId) : home;
        await joinDream(seat, from, run);
      });
    },

    onArena(cb) {
      arenaListeners.add(cb);
      return () => arenaListeners.delete(cb);
    },

    onDream(cb) {
      dreamListeners.add(cb);
      return () => dreamListeners.delete(cb);
    },

    async leave() {
      const was = kind;
      await retire();
      if (was === 'arena') {
        kind = 'zone';
        home = null;
        emitArena();
      } else if (was === 'dream') {
        kind = 'zone';
        home = null;
        emitDream();
      }
      zoneId = null;
      emitRoom();
    },

    onRoom(cb) {
      roomListeners.add(cb);
      return () => roomListeners.delete(cb);
    },

    onReconnected(cb) {
      reconnectListeners.add(cb);
      return () => reconnectListeners.delete(cb);
    },

    subscribeState(cb) {
      stateListeners.add(cb);
      return () => stateListeners.delete(cb);
    },
  };
  return session;
}

// ---- the app singleton ------------------------------------------------------------------------------------

/** Today's (UTC) first dream floor, `dream_<yyyymmdd>_0` (content `dreamZoneId(dayKey, 0)`). */
export function firstDreamZoneNow(now = Date.now()): ZoneId {
  return `dream_${new Date(now).toISOString().slice(0, 10).replace(/-/g, '')}_0` as ZoneId;
}

/**
 * The floor the last dream seat named (POST /dreamrift/open, join and rejoin answer the room's current floor as
 * `zoneId`): the fallback floor until the room's first `dreamState`, so a run that began before midnight UTC, or one
 * already further down, never falls back to today's first floor.
 */
let seatDreamZone: ZoneId | null = null;
export function setDreamSeatZone(zoneId: string | null | undefined): void {
  seatDreamZone = zoneId === undefined || zoneId === null || zoneId === '' ? null : (zoneId as ZoneId);
}
export function dreamSeatZone(): ZoneId {
  return seatDreamZone ?? firstDreamZoneNow();
}

/** The chamber floor the last den seat named (POST /den/open, join and rejoin): the floor until the first `denState`. */
let denSeatZone: ZoneId | null = null;
export function setDenSeatZone(zoneId: string | null | undefined): void {
  denSeatZone = zoneId === undefined || zoneId === null || zoneId === '' ? null : (zoneId as ZoneId);
}

let singleton: WorldSession | null = null;

export function getWorldSession(): WorldSession {
  if (singleton === null) {
    singleton = createWorldSession({
      wsUrl: defaultWsUrl(),
      createClient: (url) => new Client(url),
      fetchSeat: async (zoneId) => (await apiFetch('zoneEnter', { body: { zoneId, build: ownBuild() } })).seat,
      rejoinArena: async () => (await apiFetch('arenaRejoin', { body: {} })).seat,
      rejoinDream: async () => {
        const res = await apiFetch('dreamriftRejoin', { body: {} });
        setDreamSeatZone(res.zoneId);
        return res.seat;
      },
      firstDreamZone: () => dreamSeatZone(),
      rejoinDen: async () => {
        const res = await apiFetch('denRejoin', { body: {} });
        setDenSeatZone(res.zoneId);
        return res.seat;
      },
      firstDenZone: () => denSeatZone,
      refetchMe: async () => useSessionStore.getState().hydrateFromMe(await apiFetch('me')),
      accessToken: () => useSessionStore.getState().accessToken,
      selfId: () => useSessionStore.getState().profile?.id ?? '',
      dev: Boolean((import.meta as { env?: { DEV?: boolean } }).env?.DEV),
    });
  }
  return singleton;
}

/** Test seam. */
export function __setWorldSessionForTests(s: WorldSession | null): void {
  singleton = s;
}
