/**
 * Where somebody came from, told to the server once when they open the site without an account (`POST /arrivals`, SPEC §20.9.18), and along
 * with the sign-up. A link says it itself (`ewamon.com/?from=tt`); without that the page they came from and the app they are in tell
 * enough. Nothing is stored in the browser for it: the source lives in this module as long as the page does.
 *
 * It stands in the shell chunk, so it imports nothing of the game (types only).
 */
import type { ArrivalSource } from '@ewa/protocol';
import { hasRefreshToken } from './tokens';

/** `?from=` in our own links: short, since people see them. The full name works too. */
export const FROM_CODES: Readonly<Record<string, ArrivalSource>> = {
  tt: 'tiktok', ig: 'instagram', yt: 'youtube', fb: 'facebook', rd: 'reddit', dc: 'discord', x: 'x', bs: 'bluesky', cr: 'creator',
  tiktok: 'tiktok', instagram: 'instagram', youtube: 'youtube', facebook: 'facebook', reddit: 'reddit', discord: 'discord', bluesky: 'bluesky', creator: 'creator',
};

/** The site somebody came from, by the end of its name. */
const SITES: readonly (readonly [RegExp, ArrivalSource])[] = [
  [/(^|\.)tiktok\.com$/, 'tiktok'],
  [/(^|\.)instagram\.com$/, 'instagram'],
  [/(^|\.)(youtube\.com|youtu\.be)$/, 'youtube'],
  [/(^|\.)(facebook\.com|fb\.com|messenger\.com)$/, 'facebook'],
  [/(^|\.)reddit\.com$/, 'reddit'],
  [/(^|\.)(discord\.com|discordapp\.com)$/, 'discord'],
  [/(^|\.)(x\.com|twitter\.com|t\.co)$/, 'x'],
  [/(^|\.)bsky\.app$/, 'bluesky'],
  [/(^|\.)(google\.[a-z.]{2,6}|bing\.com|duckduckgo\.com|ecosia\.org|yahoo\.com|startpage\.com)$/, 'search'],
];

/** The little browser inside an app often says nothing about the page before it, but it says whose it is. */
const APPS: readonly (readonly [RegExp, ArrivalSource])[] = [
  [/musical_ly|BytedanceWebview|TikTok/i, 'tiktok'],
  [/Instagram/, 'instagram'],
  [/FBAN|FBAV/, 'facebook'],
];

export function sourceOf(search: string, referrer: string, userAgent: string, ownHost: string): ArrivalSource {
  const from = new URLSearchParams(search).get('from');
  if (from !== null && from !== '') {
    const code = from.toLowerCase();
    return Object.hasOwn(FROM_CODES, code) ? FROM_CODES[code]! : 'other';
  }
  const app = APPS.find(([re]) => re.test(userAgent));
  if (app !== undefined) return app[1];
  let host = '';
  try {
    host = new URL(referrer).hostname.toLowerCase();
  } catch {
    return 'direct';
  }
  if (host === '' || host === ownHost) return 'direct';
  return SITES.find(([re]) => re.test(host))?.[1] ?? 'other';
}

let source: ArrivalSource | null = null;

/** Goes along with the sign-up. */
export const arrivalSource = (): ArrivalSource => source ?? 'direct';

/** The address of the front page for somebody who goes on in another browser (out of the one inside an app): it keeps where they came from. */
export function arrivalLink(): string {
  const code = Object.keys(FROM_CODES).find((c) => FROM_CODES[c] === source);
  return code === undefined ? window.location.origin : `${window.location.origin}/?from=${code}`;
}

/** Opened anew, and not a reload, a step back or a page of our own that led here. */
function opened(): boolean {
  const nav = performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined;
  if (nav !== undefined && nav.type !== 'navigate') return false;
  return !document.referrer.startsWith(`${window.location.origin}/`);
}

/** From the entry, once. A development build does not count itself. */
export function startArrival(enabled: boolean = !import.meta.env.DEV): void {
  source = sourceOf(window.location.search, document.referrer, navigator.userAgent, window.location.hostname);
  if (!enabled || hasRefreshToken() || !opened()) return;
  const base = (import.meta as { env?: Record<string, string | undefined> }).env?.['VITE_API_URL'] ?? '/api';
  void fetch(`${base}/arrivals`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ from: source }), keepalive: true }).catch(() => undefined);
}
