/**
 * A new account's opening (SPEC §20.5.11): it owns no creature until the player takes one inside the scene, so the world stages
 * Mirevale without joining a room, asks for a look and a partner, and only then tells the server (`POST /start`). A player who
 * leaves halfway has nothing yet, and gets the opening again.
 */
import { create } from 'zustand';
import { ofAccount } from '../state/account';
import { subscribeWithSelector } from 'zustand/middleware';
import { beatDoneFlag } from '@ewa/content';
import type { OpeningStarter } from '@ewa/content';
import { ApiFailure, apiFetch } from '../net/api';
import { useSessionStore } from '../state/session';
import type { SessionState } from '../state/session';

export interface OpeningState {
  /** the body being looked at (content `BODIES`) */
  readonly body: string;
  readonly partner: OpeningStarter;
  /** what the player is asked now */
  readonly ask: 'look' | 'starter' | null;
  readonly busy: boolean;
  readonly error: string | null;
  setBody(id: string): void;
  setPartner(p: OpeningStarter): void;
  confirm(): void;
}

let answer: (() => void) | null = null;

export const useOpeningStore = create<OpeningState>()(
  subscribeWithSelector((set, get) => ({
    body: 'ranger_m',
    partner: 'glimfin',
    ask: null,
    busy: false,
    error: null,
    setBody: (body) => { if (!get().busy) set({ body }); },
    setPartner: (partner) => { if (!get().busy) set({ partner }); },
    confirm: () => { if (!get().busy && get().ask !== null) answer?.(); },
  })),
);

/** The player owns nothing and has not met Wynn: the opening comes before the world. */
export function needsOpening(s: Pick<SessionState, 'inventory' | 'progression'>): boolean {
  if (s.inventory === null || s.progression === null) return false;
  return s.inventory.party.length === 0 && !s.progression.flags.includes(beatDoneFlag('first_witness'));
}

const confirmed = (): Promise<void> => new Promise((r) => { answer = r; });

export async function askLook(): Promise<string> {
  useOpeningStore.setState({ ask: 'look', error: null });
  await confirmed();
  answer = null;
  useOpeningStore.setState({ ask: null });
  return useOpeningStore.getState().body;
}

/**
 * Asks for the partner and gives it to the account; asks again when the server could not. Resolves with what to hydrate the
 * session with once the scene has ended (the world joins its room on that).
 */
export async function askPartner(): Promise<{ readonly partner: OpeningStarter; readonly enter: () => void }> {
  useOpeningStore.setState({ ask: 'starter', error: null });
  for (;;) {
    await confirmed();
    const { partner, body } = useOpeningStore.getState();
    useOpeningStore.setState({ busy: true, error: null });
    try {
      const me = await apiFetch('start', { body: { starter: partner, body } });
      answer = null;
      useOpeningStore.setState({ ask: null, busy: false });
      return { partner, enter: () => useSessionStore.getState().hydrateFromMe(me) };
    } catch (e) {
      // the account already has its partner (a second tab): the session is read again and the world takes over
      if (e instanceof ApiFailure && e.error.code === 'alreadyStarted') {
        const me = await apiFetch('me');
        answer = null;
        useOpeningStore.setState({ ask: null, busy: false });
        return { partner, enter: () => useSessionStore.getState().hydrateFromMe(me) };
      }
      useOpeningStore.setState({ busy: false, error: 'That did not get through. Try again.' });
    }
  }
}

ofAccount(useOpeningStore);
