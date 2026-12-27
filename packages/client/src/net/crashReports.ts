/**
 * Faults of the game in a player's browser, sent to us (`POST /client-errors`, SPEC §20.9.17): an error nobody caught, a promise that failed
 * unseen, a page that would not draw, a graphics chip that let go. What goes along is the message, where in the code it was, the page
 * without names in it, and the version of the game: no account, nothing a player typed. The server takes out what looks like an address.
 *
 * A fault is sent once per visit and at most `MAX_A_VISIT` different ones: one that repeats every frame must not become a flood.
 * It stands in the shell chunk, so it imports nothing of the game.
 */
import { ownBuild } from '../state/newVersion';

export type Fault = 'error' | 'promise' | 'render' | 'gpu';

const MAX_A_VISIT = 10;
/** Not faults of ours: a lost line, a page that was left, an add-on, the browser's own remarks. */
const NOT_OURS = /ResizeObserver loop|^Script error\.?$|Failed to fetch|Load failed|NetworkError|dynamically imported module|importing a module|error loading dynamically|The play\(\) request/i;
const QUIET = new Set(['AbortError', 'TimeoutError', 'NotAllowedError', 'ApiFailure']);

const sent = new Set<string>();
let on = false;

/** `/play/players/ann` is told as `/play/players/:id`: a page, never whose. */
export function pageOf(pathname: string): string {
  const [a, b, ...rest] = pathname.split('/').filter((x) => x !== '').map((x) => x.replace(/[^\w-]/g, ''));
  return `/${[a, b, ...(rest.length > 0 ? [':id'] : [])].filter((x) => x !== undefined).join('/')}`.slice(0, 64);
}

export function reportFault(kind: Fault, err: unknown): void {
  if (!on || sent.size >= MAX_A_VISIT) return;
  // a DOMException is no Error in every engine
  const e = typeof err === 'object' && err !== null && 'name' in err && 'message' in err ? (err as Error) : null;
  const message = (e !== null ? `${e.name}: ${e.message}` : typeof err === 'string' ? err : 'something that is no Error').slice(0, 300);
  const stack = (e?.stack ?? '').slice(0, 4000);
  if ((e !== null && QUIET.has(e.name)) || NOT_OURS.test(e?.message ?? message) || /-extension:\/\//.test(stack)) return;
  const key = `${kind} ${message}`;
  if (sent.has(key)) return;
  sent.add(key);
  const base = (import.meta as { env?: Record<string, string | undefined> }).env?.['VITE_API_URL'] ?? '/api';
  void fetch(`${base}/client-errors`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ kind, message, stack, page: pageOf(window.location.pathname), build: ownBuild() }),
    keepalive: true, // the page may be on its way out
  }).catch(() => undefined);
}

/** From the entry, once. A development build keeps its faults in its own console. */
export function startCrashReports(enabled: boolean = !import.meta.env.DEV): () => void {
  on = enabled;
  sent.clear();
  if (!enabled) return () => undefined;
  const onError = (e: ErrorEvent): void => reportFault('error', e.error ?? e.message);
  const onPromise = (e: PromiseRejectionEvent): void => reportFault('promise', e.reason);
  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onPromise);
  return () => {
    on = false;
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onPromise);
  };
}
