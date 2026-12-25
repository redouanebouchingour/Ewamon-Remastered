/**
 * SPEC §20.2.3: where the game can be played. On a computer it wants a window at least 1280 px wide; on a phone or a tablet
 * (touch/device.ts) it is played on its side, and asks to be turned. Either way the router stays mounted underneath, so making room
 * resumes exactly where the player was. The front page shows at any size, and so do the pages with a form on a phone: a form is
 * filled in upright, where the keyboard leaves room to read it.
 * A browser that cannot draw the world at all is told so before anybody makes an account (`CannotDraw`).
 */
import { useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { worldCapability } from '../scene/worldHost';
import { TOUCH_ROOM, useTouchView } from '../touch/device';
import type { TouchView } from '../touch/device';
import { Button } from '../ui/Button';
import { KeyArt } from '../ui/KeyArt';
import s from './UnsupportedViewport.module.css';

export const MIN_WIDTH = 1280;
const QUERY = `(min-width: ${MIN_WIDTH}px)`;

function subscribe(cb: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return () => undefined;
  const mq = window.matchMedia(QUERY);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
}

function wideEnough(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
  return window.matchMedia(QUERY).matches;
}

/** The window is wide enough for the game on a computer. */
export const useWideEnough = (): boolean => useSyncExternalStore(subscribe, wideEnough, () => true);

/** Whether this device can play at all, turned or not: any phone or tablet, or a computer with a wide window. */
export function useCanPlayHere(): boolean {
  const wide = useWideEnough();
  const { touch } = useTouchView();
  return touch || wide;
}

/** The part of a data router the gate reads. */
export interface GateRouter {
  readonly state: { readonly location: { readonly pathname: string } };
  subscribe(cb: () => void): () => void;
}

/** What stands in the way, if anything. */
export type Gate = 'open' | 'wider' | 'turn' | 'small' | 'cannot';

/** The pages with a form, upright on a phone. */
const FORMS = /^\/(login|register|forgot|reset|verify)(\/|$)/;

export function gateFor(path: string, wide: boolean, v: TouchView, draws: boolean): Gate {
  if (path === '/') return 'open';
  if (!draws && (path.startsWith('/play') || path.startsWith('/register'))) return 'cannot';
  if (!v.touch) return wide ? 'open' : 'wider';
  if (FORMS.test(path)) return 'open';
  if (!v.landscape) return 'turn';
  return v.room ? 'open' : 'small';
}

/** Sends the front page's address to somewhere else: the phone's own share sheet, or the clipboard. */
export function SendLink({ className, children = 'Send the link' }: { readonly className?: string | undefined; readonly children?: string }) {
  const [copied, setCopied] = useState(false);
  const send = async (): Promise<void> => {
    const url = window.location.origin;
    try {
      if (typeof navigator.share === 'function') await navigator.share({ title: 'Ewamon Remastered', url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
      }
    } catch (_e) {
      // the share sheet was closed, or the browser keeps its clipboard
    }
  };
  if (className !== undefined) {
    return (
      <button type="button" className={className} onClick={() => void send()}>
        <span aria-live="polite">{copied ? 'Link copied' : children}</span>
      </button>
    );
  }
  return (
    <Button variant="primary" size="lg" onClick={() => void send()}>
      {copied ? 'Link copied' : children}
    </Button>
  );
}

type Turnable = ScreenOrientation & { lock?(to: 'landscape'): Promise<void> };

/** Android turns the page itself once it is full screen; an iPhone has neither, there the hand does it. */
const canTurn = (): boolean => typeof document.documentElement.requestFullscreen === 'function' && typeof (screen.orientation as Turnable | undefined)?.lock === 'function';

async function turn(): Promise<void> {
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await (screen.orientation as Turnable).lock?.('landscape');
  } catch (_e) {
    // not allowed here: the words above still say what to do
  }
}

const SAYS: Readonly<Record<Exclude<Gate, 'open'>, { readonly title: string; readonly text: string }>> = {
  wider: { title: 'Make the window wider', text: `Ewamon needs a window at least ${MIN_WIDTH} pixels wide. Make this one wider, or zoom out, and the world will be right where you left it.` },
  turn: { title: 'Now turn it on its side', text: 'The world is wider than it is high. Turn your screen, and you walk right in.' },
  small: { title: 'A little more room', text: `The world needs at least ${TOUCH_ROOM.w} by ${TOUCH_ROOM.h} pixels. Close the bars of your browser, or zoom out.` },
  cannot: { title: 'This browser cannot draw the world', text: 'Ewamon draws its world with your graphics chip, and this browser does not let it. An up-to-date Chrome, Edge or Safari does. Or play on a computer: send yourself the link.' },
};

export function UnsupportedViewport({ gate = 'wider' }: { readonly gate?: Exclude<Gate, 'open'> }) {
  const { title, text } = SAYS[gate];
  return (
    <div className={s.page} role="alert" data-testid="unsupportedviewport" data-gate={gate}>
      <KeyArt dim />
      <div className={s.card}>
        {gate === 'turn' && (
          <svg className={s.turn} viewBox="0 0 48 48" aria-hidden="true">
            <path d="M15 5h18v38H15zM21 39h6" fill="none" stroke="currentColor" strokeWidth="2" />
          </svg>
        )}
        <h1 className={s.title}>{title}</h1>
        <p className={s.text}>{text}</p>
        {gate === 'turn' && canTurn() && (
          <p className={s.act}>
            <Button variant="primary" size="lg" onClick={() => void turn()}>
              Turn it for me
            </Button>
          </p>
        )}
        {gate === 'turn' && !canTurn() && <p className={s.note}>Nothing happens? Switch off the rotation lock, or open this page in Safari.</p>}
        {gate === 'cannot' && (
          <p className={s.act}>
            <SendLink />
          </p>
        )}
      </div>
    </div>
  );
}

export function ViewportGate({ router, children }: { readonly router: GateRouter; readonly children: ReactNode }) {
  const wide = useWideEnough();
  const view = useTouchView();
  const path = useSyncExternalStore((cb) => router.subscribe(cb), () => router.state.location.pathname);
  const gate = gateFor(path, wide, view, view.touch || path === '/register' || path.startsWith('/play') ? worldCapability() : true);
  return (
    <>
      <div hidden={gate !== 'open'} className={s.app}>
        {children}
      </div>
      {gate !== 'open' && <UnsupportedViewport gate={gate} />}
    </>
  );
}
