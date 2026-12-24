/**
 * The Dreamrift: the client flow around the server's `dreamrift` room (protocol dreamrift.ts). The screen's REST calls
 * (GET /dreamrift, open / join / rejoin), the session switch (`WorldSession.enterDream` with the seat; `returnToWorld`
 * from the results card or a dream that closed under the player), the run's `dream` messages, and the router half for
 * `dreamState` (the store keeps the snapshot) and the run's refusals (`error { notAllowed, detail }` with a
 * `DREAM_REFUSALS` detail: the room already said it in a `toast` of its own, so the error is swallowed, not toasted
 * twice).
 */
import { DREAM_REFUSALS, DREAMRIFT_REST_REFUSALS } from '@ewa/protocol';
import type { DreamAction, DreamRefusal, DreamriftRestRefusal, SeatReservation, ServerMessage } from '@ewa/protocol';
import { ApiFailure, apiFetch } from '../net/api';
import { describeError, isRouteUnavailable } from '../net/errors';
import type { WorldSession } from '../net/WorldSession';
import { dreamSeatZone, getWorldSession, setDreamSeatZone } from '../net/WorldSession';
import { useDreamStore } from '../state/dreamrift';
import { toast } from '../state/notifications';
import { useUiStore } from '../state/ui';
import { navigateTo } from './navigation';

/** The session slice the flow drives (tests pass a fake). */
export type DreamSession = Pick<WorldSession, 'returnToWorld' | 'kind' | 'send'> & Partial<Pick<WorldSession, 'enterDream' | 'onDream' | 'runKind'>>;

/** The REST refusals (409 `notAllowed` + detail). */
export const DREAMRIFT_REST_TEXT: Readonly<Record<DreamriftRestRefusal, string>> = {
  locked: 'The Dreamrift opens after your first badge.',
  busy: 'Finish your battle, trade or raid first.',
  noParty: 'You need a creature in your party.',
  noCode: 'No crew is gathering under that code.',
  full: 'That crew is already four.',
  started: 'That crew is already dreaming.',
  noRun: 'No dream holds you any more.',
};

const isRefusal = (d: string | null): d is DreamRefusal => d !== null && (DREAM_REFUSALS as readonly string[]).includes(d);
const isRestRefusal = (d: string | null): d is DreamriftRestRefusal => d !== null && (DREAMRIFT_REST_REFUSALS as readonly string[]).includes(d);

/** REST failure copy: a known refusal in the dream's words, else the shared copy. */
export function dreamErrorText(e: unknown): string {
  if (e instanceof ApiFailure) {
    const { code, detail } = e.error;
    if (isRestRefusal(detail)) return DREAMRIFT_REST_TEXT[detail];
    if (isRestRefusal(code)) return DREAMRIFT_REST_TEXT[code];
    if (code === 'inArena') return 'You are in the arena. Go back to the world first.';
    if (code === 'dreamUnavailable') return 'The dream would not open. Try again in a moment.';
    if (code === 'offline') return 'Connect to the world first.';
  }
  return describeError(e);
}

async function guarded<T>(run: () => Promise<T>): Promise<T | null> {
  const st = useDreamStore.getState();
  if (st.busy) return null;
  st.setBusy(true);
  try {
    return await run();
  } catch (e) {
    toast('warn', dreamErrorText(e));
    return null;
  } finally {
    useDreamStore.getState().setBusy(false);
  }
}

/** GET /dreamrift into the store (a server without the route: `unavailable`). */
export async function loadDreamrift(signal?: AbortSignal): Promise<void> {
  const st = useDreamStore.getState();
  if (st.info === null) st.setInfoState('loading');
  try {
    const res = await apiFetch('dreamrift', signal === undefined ? {} : { signal });
    useDreamStore.getState().setInfo(res);
  } catch (e) {
    if (signal?.aborted === true) return;
    useDreamStore.getState().setInfoState(isRouteUnavailable(e) ? 'unavailable' : 'error');
    if (!isRouteUnavailable(e)) throw e;
  }
}

/** Into the dream room of `seat` (panels close: the dream owns the screen). */
export function goToDream(seat: SeatReservation, ws: Pick<WorldSession, 'enterDream'> = getWorldSession()): Promise<void> {
  navigateTo('/play');
  if (ws.enterDream === undefined) return Promise.resolve();
  // the title card goes up with the join (today's first floor until the run's snapshot names its own), so the world
  // left behind is never seen emptying
  useDreamStore.getState().coverEntry(dreamSeatZone());
  return ws.enterDream(seat).catch((e: unknown) => {
    console.error('dream entry failed', e);
  });
}

/** A new crew with this player as its leader ("Dream alone" is the same crew of one). */
export async function openCrew(solo: boolean): Promise<void> {
  const res = await guarded(() => apiFetch('dreamriftOpen', { body: {} }));
  if (res === null) return;
  setDreamSeatZone(res.zoneId);
  useDreamStore.getState().setSolo(solo);
  await goToDream(res.seat);
}

/** A friend's crew, by its five-letter code. */
export async function joinCrew(code: string): Promise<void> {
  const res = await guarded(() => apiFetch('dreamriftJoin', { body: { code: normaliseCode(code) } }));
  if (res === null) return;
  setDreamSeatZone(res.zoneId);
  useDreamStore.getState().setSolo(false);
  await goToDream(res.seat);
}

/** Back into a run the server still holds this player in (the screen's "Return to the dream"). */
export async function rejoinDream(): Promise<void> {
  const res = await guarded(() => apiFetch('dreamriftRejoin', { body: {} }));
  if (res === null) return;
  setDreamSeatZone(res.zoneId);
  await goToDream(res.seat);
}

/** One of the run's own messages. */
export function sendDream(action: DreamAction, ws: Pick<WorldSession, 'send'> = getWorldSession()): void {
  ws.send('dream', action);
}

/** The results card's "Back to world" (and a dream that closed under the player): leave the dream room. */
export async function leaveDream(ws: Pick<WorldSession, 'returnToWorld'> = getWorldSession()): Promise<void> {
  const ui = useUiStore.getState();
  if (ui.battle !== null && ui.battle.result !== null) ui.setBattle(null);
  await ws.returnToWorld().catch((e: unknown) => console.error('dream return failed', e));
}

/** A typed code as the server reads it: upper case, letters only, five at most. */
export function normaliseCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
}

/** True for a well-formed crew code (five letters of the code alphabet: no I, no O). */
export function validCode(raw: string): boolean {
  return /^[A-HJ-NP-Z]{5}$/.test(raw);
}

/** The crew code to share in chat. */
export async function copyCode(code: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(code);
    toast('info', `Crew code ${code} copied.`);
  } catch (_e) {
    toast('warn', `Could not copy it. The code is ${code}.`);
  }
}

// ---- messages ----------------------------------------------------------------------------------------------------

/** The dream half of the message router. Returns true when `m` was handled here. */
export function routeDreamMessage(m: ServerMessage, _ws?: DreamSession): boolean {
  if (m.type === 'dreamState') {
    const had = useDreamStore.getState().result;
    useDreamStore.getState().applyState(m);
    // the run ended: the day's board and this player's best moved (the screen reads them after the return)
    if (m.result !== null && had === null) void loadDreamrift().catch(() => undefined);
    return true;
  }
  // the room explained it with its own toast (DreamriftRoom `refuse`): one toast per refusal
  if (m.type === 'error' && useDreamStore.getState().inDream && isRefusal(m.detail)) return true;
  return false;
}

/**
 * The session side: the store follows `onDream`; a dream that closed under the player before its result (a restart, a
 * dead socket) sends them back to the world. A run that ended keeps its results card until "Back to world".
 */
export function installDreamFlow(ws: DreamSession): () => void {
  if (ws.onDream === undefined) return () => undefined;
  return ws.onDream((inDream, closed) => {
    const st = useDreamStore.getState();
    // a den run rides the same session kind: the Giant Den's own flow (app/giantDen.ts) takes it
    if (!inDream || ws.runKind === 'den') {
      if (st.inDream) st.setInDream(false);
      return;
    }
    if (!st.inDream) st.setInDream(true);
    if (!closed) return;
    const v = useDreamStore.getState().view;
    if (v !== null && (v.phase === 'ended' || v.result !== null)) return;
    toast('info', 'The dream came apart. You wake where you stood.');
    void leaveDream(ws);
  });
}
