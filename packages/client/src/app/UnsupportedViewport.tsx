/**
 * SPEC §20.2.3: where the game can be played. On a computer it wants a window at least 1280 px wide; on a phone or a tablet
 * (touch/device.ts) it is played on its side, and asks to be turned. Either way the router stays mounted underneath, so making room
 * resumes exactly where the player was. The front page shows at any size, and so do the pages with a form on a phone: a form is
 * filled in upright, where the keyboard leaves room to read it.
 * A browser that cannot draw the world at all is told so before anybody makes an account (`CannotDraw`).
 * Where the bars of a phone's browser take a part of the picture, the way to put them away comes first, step by step and once
 * (touch/ScreenGuide.tsx); where they leave too little for the world, it stays until there is room.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { worldCapability } from '../scene/worldHost';
import { useTouchView } from '../touch/device';
import type { TouchView } from '../touch/device';
import { ScreenGuide, TurnHelp } from '../touch/ScreenGuide';
import { canTurn, fillScreen, guideSeen, markGuideSeen } from '../touch/fullScreen';
import { Button } from '../ui/Button';
import { KeyArt } from '../ui/KeyArt';
import { SendLink } from '../ui/SendLink';
import { cx } from '../ui/cx';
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
export type Gate = 'open' | 'wider' | 'turn' | 'small' | 'bars' | 'cannot';

/** The pages with a form, upright on a phone. */
const FORMS = /^\/(login|register|forgot|reset|verify)(\/|$)/;

export function gateFor(path: string, wide: boolean, v: TouchView, draws: boolean, guided = true): Gate {
  if (path === '/' || path === '/privacy') return 'open';
  if (!draws && (path.startsWith('/play') || path.startsWith('/register'))) return 'cannot';
  if (!v.touch) return wide ? 'open' : 'wider';
  if (FORMS.test(path)) return 'open';
  if (!v.landscape) return 'turn';
  if (!v.room) return 'small';
  return v.phone && v.bars && !guided && path.startsWith('/play') ? 'bars' : 'open';
}

const SAYS: Readonly<Record<Exclude<Gate, 'open'>, { readonly title: string; readonly text: string }>> = {
  wider: { title: 'Make the window wider', text: `Ewamon needs a window at least ${MIN_WIDTH} pixels wide. Make this one wider, or zoom out, and the world will be right where you left it.` },
  turn: { title: 'Now turn it on its side', text: 'The world is wider than it is high. Turn your screen, and you walk right in.' },
  small: { title: 'The game needs more room', text: 'The screen is too small for the game like this. Here is how to make room. The game opens by itself when it fits.' },
  bars: { title: 'Get a bigger picture', text: 'The bars of your browser cover a part of the game. You can put them away:' },
  cannot: { title: 'This browser cannot draw the world', text: 'Ewamon draws its world with your graphics chip, and this browser does not let it. An up-to-date Chrome, Edge or Safari does. Or play on a computer: send yourself the link.' },
};

export function UnsupportedViewport({ gate = 'wider', onSkip }: { readonly gate?: Exclude<Gate, 'open'>; readonly onSkip?: () => void }) {
  const { title, text } = SAYS[gate];
  const guide = gate === 'small' || gate === 'bars';
  return (
    <div className={s.page} role="alert" data-testid="unsupportedviewport" data-gate={gate}>
      <KeyArt dim />
      <div className={cx(s.card, guide && s.guide)}>
        {gate === 'turn' && (
          <svg className={s.turn} viewBox="0 0 48 48" aria-hidden="true">
            <path d="M15 5h18v38H15zM21 39h6" fill="none" stroke="currentColor" strokeWidth="2" />
          </svg>
        )}
        <h1 className={s.title}>{title}</h1>
        <p className={s.text}>{text}</p>
        {gate === 'turn' && canTurn() && (
          <p className={s.act}>
            <Button variant="primary" size="lg" onClick={() => void fillScreen()}>
              Turn it for me
            </Button>
          </p>
        )}
        {gate === 'turn' && (
          <div className={s.act}>
            <TurnHelp />
          </div>
        )}
        {guide && (
          <div className={s.act}>
            <ScreenGuide tight={gate === 'small'} />
          </div>
        )}
        {gate === 'bars' && (
          <p className={s.act}>
            <Button size="lg" onClick={() => onSkip?.()}>
              Play with the bars
            </Button>
            <span className={s.later}>You can read this again in Settings, under Picture.</span>
          </p>
        )}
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
  const [guided, setGuided] = useState(guideSeen);
  const gate = gateFor(path, wide, view, view.touch || path === '/register' || path.startsWith('/play') ? worldCapability() : true, guided);
  // it comes by itself once; it stays while the phone is turned over in between, and is done when the bars are gone
  const shown = useRef(false);
  useEffect(() => {
    if (gate === 'bars' || gate === 'small') {
      shown.current = true;
      markGuideSeen();
    } else if (gate === 'open' && shown.current) setGuided(true);
  }, [gate]);
  return (
    <>
      <div hidden={gate !== 'open'} className={s.app}>
        {children}
      </div>
      {gate !== 'open' && <UnsupportedViewport gate={gate} onSkip={() => setGuided(true)} />}
    </>
  );
}
