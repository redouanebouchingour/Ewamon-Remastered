/**
 * How much of a phone's or a tablet's screen the game has (SPEC §20.2.3a), and whose browser takes the rest: what `ScreenGuide` needs to say
 * the right steps. A page cannot put an iPhone's bars away itself; there only the player can.
 */
export type Device = 'iphone' | 'ipad' | 'android';
/** `inapp`: the little browser inside another app, which has no such buttons. */
export type Browser = 'safari' | 'chrome' | 'samsung' | 'firefox' | 'inapp' | 'other';

/** Below this the rest is a status line, which nobody can put away (CSS px). */
const BARS_FROM = 40;

export function deviceOf(ua: string): Device {
  if (/iPhone|iPod/.test(ua)) return 'iphone';
  // an iPad calls itself a Mac
  return /iPad|Macintosh/.test(ua) ? 'ipad' : 'android';
}

export function browserOf(ua: string): Browser {
  if (/FBAN|FBAV|Instagram|Snapchat|musical_ly|BytedanceWebview|\bLine\/|; wv\)/.test(ua)) return 'inapp';
  if (/SamsungBrowser/.test(ua)) return 'samsung';
  if (/FxiOS|Firefox/.test(ua)) return 'firefox';
  if (/EdgiOS|EdgA|OPR\/|OPiOS|OPT\/|DuckDuckGo|Brave|YaBrowser/.test(ua)) return 'other';
  if (/CriOS|Chrome\//.test(ua)) return 'chrome';
  if (deviceOf(ua) === 'android') return 'other';
  // every real browser there says Safari as well; a page inside another app does not
  return /Safari\//.test(ua) ? 'safari' : 'inapp';
}

/** Opened from the Home Screen: no browser round it. */
export function installed(): boolean {
  if ((navigator as Navigator & { standalone?: boolean }).standalone === true) return true;
  return typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
}

/** The browser's bars take a part of the height that the player could have back; only asked on its side. */
export function barsInTheWay(): boolean {
  // an iPhone gives the same two numbers however it is held
  const short = Math.min(window.screen.width, window.screen.height);
  // while somebody types, the keyboard is what takes the room
  if (document.activeElement?.matches('input, textarea') === true) return false;
  return short - window.innerHeight >= BARS_FROM && !installed();
}

type Turnable = ScreenOrientation & { lock?(to: 'landscape'): Promise<void> };

/** The page can take the whole screen itself: Android and an iPad, not an iPhone. */
export const canFill = (): boolean => deviceOf(navigator.userAgent) !== 'iphone' && document.fullscreenEnabled === true && typeof document.documentElement.requestFullscreen === 'function';

/** Android turns the page itself once it is full screen; elsewhere the hand does it. */
export const canTurn = (): boolean => canFill() && typeof (screen.orientation as Turnable | undefined)?.lock === 'function';

/** The whole screen, on its side where the device lets us. */
export async function fillScreen(): Promise<void> {
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await (screen.orientation as Turnable | undefined)?.lock?.('landscape');
  } catch (_e) {
    // not allowed here: the words beside the button still say what to do
  }
}

const KEY = 'ewa.screenGuide.v1';

/** The guide comes by itself once per browser; Settings has it after that. */
export function guideSeen(): boolean {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch (_e) {
    return false;
  }
}

export function markGuideSeen(): void {
  try {
    localStorage.setItem(KEY, '1');
  } catch (_e) {
    // storage blocked: it holds for this visit
  }
}
