/**
 * The Giant Den: the client flow around the server's `giantDen` room (protocol giantDen.ts). The screen's REST calls
 * (GET /den, open / join / rejoin), the session switch (`WorldSession.enterDream(seat, 'den')`; `returnToWorld` from the
 * results card or a den that closed under the player), the run's `den` messages, and the router half for `denState`
 * and the run's refusals (the room already toasted them, so the error is swallowed).
 */
import { DEN_REFUSALS, DEN_REST_REFUSALS } from '@ewa/protocol';
import type { DenAction, DenRefusal, DenRestRefusal, SeatReservation, ServerMessage } from '@ewa/protocol';
import { ApiFailure, apiFetch } from '../net/api';
import { describeError, isRouteUnavailable } from '../net/errors';
import type { WorldSession } from '../net/WorldSession';
import { getWorldSession, setDenSeatZone } from '../net/WorldSession';
import { useDenStore } from '../state/giantDen';
import { toast } from '../state/notifications';
import { useUiStore } from '../state/ui';
import { navigateTo } from './navigation';

export type DenSession = Pick<WorldSession, 'returnToWorld' | 'kind' | 'send'> & Partial<Pick<WorldSession, 'enterDream' | 'onDream' | 'runKind'>>;

export const DEN_REST_TEXT: Readonly<Record<DenRestRefusal, string>> = {
  locked: 'The Giant Den opens after your fourth badge.',
  busy: 'Finish your battle, trade, raid or run first.',
  noParty: 'You need a creature in your party.',
  noCode: 'No crew is gathering under that code.',
  full: 'That crew is already four.',
  started: 'That crew already went in.',
  noRun: 'No den holds you any more.',
};

const isRefusal = (d: string | null): d is DenRefusal => d !== null && (DEN_REFUSALS as readonly string[]).includes(d);
const isRestRefusal = (d: string | null): d is DenRestRefusal => d !== null && (DEN_REST_REFUSALS as readonly string[]).includes(d);

export function denErrorText(e: unknown): string {
  if (e instanceof ApiFailure) {
    const { code, detail } = e.error;
    if (isRestRefusal(detail)) return DEN_REST_TEXT[detail];
    if (isRestRefusal(code)) return DEN_REST_TEXT[code];
    if (code === 'denUnavailable') return 'The den would not open. Try again in a moment.';
    if (code === 'offline') return 'Connect to the world first.';
  }
  return describeError(e);
}

async function guarded<T>(run: () => Promise<T>): Promise<T | null> {
  const st = useDenStore.getState();
  if (st.busy) return null;
  st.setBusy(true);
  try {
    return await run();
  } catch (e) {
    toast('warn', denErrorText(e));
    return null;
  } finally {
    useDenStore.getState().setBusy(false);
  }
}

/** GET /den into the store (a server without the route: `unavailable`). */
export async function loadDen(signal?: AbortSignal): Promise<void> {
  const st = useDenStore.getState();
  if (st.info === null) st.setInfoState('loading');
  try {
    const res = await apiFetch('den', signal === undefined ? {} : { signal });
    useDenStore.getState().setInfo(res);
  } catch (e) {
    if (signal?.aborted === true) return;
    useDenStore.getState().setInfoState(isRouteUnavailable(e) ? 'unavailable' : 'error');
    if (!isRouteUnavailable(e)) throw e;
  }
}

/** Into the den room of `seat` (panels close: the den owns the screen). */
export function goToDen(seat: SeatReservation, ws: Pick<WorldSession, 'enterDream'> = getWorldSession()): Promise<void> {
  navigateTo('/play');
  if (ws.enterDream === undefined) return Promise.resolve();
  return ws.enterDream(seat, 'den').catch((e: unknown) => {
    console.error('den entry failed', e);
  });
}

export async function openDenCrew(solo: boolean): Promise<void> {
  const res = await guarded(() => apiFetch('denOpen', { body: {} }));
  if (res === null) return;
  setDenSeatZone(res.zoneId);
  useDenStore.getState().setSolo(solo);
  await goToDen(res.seat);
}

export async function joinDenCrew(code: string): Promise<void> {
  const res = await guarded(() => apiFetch('denJoin', { body: { code } }));
  if (res === null) return;
  setDenSeatZone(res.zoneId);
  useDenStore.getState().setSolo(false);
  await goToDen(res.seat);
}

export async function rejoinDen(): Promise<void> {
  const res = await guarded(() => apiFetch('denRejoin', { body: {} }));
  if (res === null) return;
  setDenSeatZone(res.zoneId);
  await goToDen(res.seat);
}

export function sendDen(action: DenAction, ws: Pick<WorldSession, 'send'> = getWorldSession()): void {
  ws.send('den', action);
}

/** The results card's "Back to world" (and a den that closed under the player). */
export async function leaveDen(ws: Pick<WorldSession, 'returnToWorld'> = getWorldSession()): Promise<void> {
  const ui = useUiStore.getState();
  if (ui.battle !== null && ui.battle.result !== null) ui.setBattle(null);
  await ws.returnToWorld().catch((e: unknown) => console.error('den return failed', e));
}

// ---- messages ----------------------------------------------------------------------------------------------------

export function routeDenMessage(m: ServerMessage): boolean {
  if (m.type === 'denState') {
    const had = useDenStore.getState().result;
    useDenStore.getState().applyState(m);
    if (m.result !== null && had === null) void loadDen().catch(() => undefined);
    return true;
  }
  if (m.type === 'error' && useDenStore.getState().inDen && isRefusal(m.detail)) return true;
  return false;
}

/** The session side: the store follows `onDream` for den runs; a den that closed before its result sends them back. */
export function installDenFlow(ws: DenSession): () => void {
  if (ws.onDream === undefined) return () => undefined;
  return ws.onDream((inRun, closed) => {
    const st = useDenStore.getState();
    if (!inRun || ws.runKind !== 'den') {
      if (st.inDen) st.setInDen(false);
      return;
    }
    if (!st.inDen) st.setInDen(true);
    if (!closed) return;
    const v = useDenStore.getState().view;
    if (v !== null && (v.phase === 'ended' || v.result !== null)) return;
    toast('info', 'The den closed behind you. You are back where you stood.');
    void leaveDen(ws);
  });
}
