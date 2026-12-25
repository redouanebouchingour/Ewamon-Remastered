/** Logout here: refresh token, session and everything the page holds of the account. The storage event reaches other tabs. */
import { runForgets } from '../state/account';
import { useNotificationsStore } from '../state/notifications';
import { useSessionStore } from '../state/session';
import { useUiStore } from '../state/ui';
import { clearRefreshToken } from './tokens';

/** Whoever logs in next on this page starts with nothing of this account's. Called here and by the keeper, for a logout in another tab. */
export function forgetAccount(): void {
  useSessionStore.getState().clearSession();
  runForgets();
  // after the rest: the news held back for the end of a battle is gone by now, and no toast is left behind
  useUiStore.getState().reset();
  useNotificationsStore.getState().clear();
}

export function endSession(): void {
  clearRefreshToken();
  forgetAccount();
}
