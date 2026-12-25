/**
 * The app's one tooltip (SPEC §20.2.4): every `title` attribute in the client shows a Broadcast slab instead of the
 * browser's native box, without changing a single call site. Mounted once in `main.tsx`.
 *
 * On hover (after a short delay; instantly while another tip was just showing) or keyboard focus (`:focus-visible`),
 * the nearest `[title]` element lends its text: the attribute is moved aside while the tip shows, so the native
 * tooltip never fires, and put back when it hides, so accessible names, tests and React's own diffing still see it.
 *
 * By finger: held for `HOLD_MS` it shows, and stays until the next touch; a plain tap only presses. The lift that ends a
 * hold presses nothing.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import s from './Tooltip.module.css';
import { cssVars } from './cssVars';

const SHOW_DELAY_MS = 380;
const HOLD_MS = 450;
/** a finger that moves further than this scrolls */
const HOLD_SLOP = 10;
/** Moving from one titled element to the next within this window skips the delay (a row of badges reads quickly). */
const WARM_MS = 300;
const GAP = 8;
const EDGE = 8;

interface Shown {
  readonly text: string;
  readonly anchor: DOMRect;
}

interface Placed {
  readonly x: number;
  readonly y: number;
  readonly below: boolean;
  /** the pointer's x inside the tip, so it still points at the anchor when the tip is clamped to the viewport */
  readonly arrow: number;
}

function focusVisible(el: Element): boolean {
  try {
    return el.matches(':focus-visible');
  } catch {
    return false; // engines without the selector (jsdom): hover only
  }
}

export function TooltipHost() {
  const [shown, setShown] = useState<Shown | null>(null);
  const [placed, setPlaced] = useState<Placed | null>(null);
  const tipRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let target: Element | null = null;
    let stashed: string | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let hiddenAt = -Infinity;
    let shownNow = false;
    /** where the finger went down; null when no finger holds the target */
    let finger: { readonly x: number; readonly y: number } | null = null;
    /** a hold that showed its tip: the click of its lift is not a press */
    let heldTip = false;

    const release = (): void => {
      clearTimeout(timer);
      timer = undefined;
      // React may have re-set the attribute (a new value) while it was stashed; that one wins.
      if (target !== null && stashed !== null && !target.hasAttribute('title')) target.setAttribute('title', stashed);
      if (target !== null && shownNow) hiddenAt = performance.now();
      target?.removeAttribute('data-held');
      finger = null;
      target = null;
      stashed = null;
      shownNow = false;
      setShown(null);
      setPlaced(null);
    };

    const claim = (el: Element, held = false): void => {
      if (el === target) return;
      release();
      const text = el.getAttribute('title')?.trim() ?? '';
      if (text === '') return;
      target = el;
      stashed = el.getAttribute('title');
      el.removeAttribute('title');
      if (held) el.setAttribute('data-held', '');
      const show = (): void => {
        if (target !== el || !el.isConnected) return;
        shownNow = true;
        heldTip = held;
        setShown({ text, anchor: el.getBoundingClientRect() });
      };
      if (held) timer = setTimeout(show, HOLD_MS);
      else if (performance.now() - hiddenAt < WARM_MS) show();
      else timer = setTimeout(show, SHOW_DELAY_MS);
    };

    const titled = (n: EventTarget | null): Element | null => (n instanceof Element ? n.closest('[title]') : null);

    const onOver = (e: PointerEvent): void => {
      if (e.pointerType === 'touch') return;
      const el = titled(e.target);
      if (el !== null) claim(el);
      else if (target !== null && !(e.target instanceof Node && target.contains(e.target))) release();
    };
    const onOut = (e: PointerEvent): void => {
      if (target === null || e.pointerType === 'touch') return;
      const to = e.relatedTarget;
      if (to instanceof Node && target.contains(to)) return;
      // Leaving into another titled element is handled by its pointerover; leaving into nothing hides.
      if (titled(to) === null) release();
    };
    const onFocusIn = (e: FocusEvent): void => {
      const el = e.target instanceof Element ? e.target : null;
      if (el === null || !el.hasAttribute('title') || !focusVisible(el)) return;
      claim(el);
    };
    const onFocusOut = (e: FocusEvent): void => {
      if (target !== null && e.target === target) release();
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && target !== null) release();
    };
    const hide = (): void => {
      if (target !== null) release();
    };
    const onDown = (e: PointerEvent): void => {
      hide();
      heldTip = false;
      if (e.pointerType !== 'touch' || !e.isPrimary) return;
      const el = titled(e.target);
      if (el === null) return;
      claim(el, true);
      finger = { x: e.clientX, y: e.clientY };
    };
    const onMove = (e: PointerEvent): void => {
      if (finger !== null && !shownNow && Math.hypot(e.clientX - finger.x, e.clientY - finger.y) > HOLD_SLOP) release();
    };
    /** the finger is up (or the page took it for a scroll): a tip that shows stays until the next touch */
    const onLift = (): void => {
      if (finger !== null && !shownNow) release();
    };
    const onClick = (e: MouseEvent): void => {
      if (!heldTip || e.detail === 0) return;
      heldTip = false;
      e.preventDefault();
      e.stopPropagation();
    };
    /** the phone's own menu for a held link or word */
    const onMenu = (e: Event): void => {
      if (finger !== null) e.preventDefault();
    };

    document.addEventListener('pointerover', onOver, true);
    document.addEventListener('pointerout', onOut, true);
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('pointermove', onMove, true);
    document.addEventListener('pointerup', onLift, true);
    document.addEventListener('pointercancel', onLift, true);
    document.addEventListener('click', onClick, true);
    document.addEventListener('contextmenu', onMenu, true);
    document.addEventListener('focusin', onFocusIn, true);
    document.addEventListener('focusout', onFocusOut, true);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('scroll', hide, true);
    window.addEventListener('blur', hide);
    return () => {
      release();
      document.removeEventListener('pointerover', onOver, true);
      document.removeEventListener('pointerout', onOut, true);
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('pointermove', onMove, true);
      document.removeEventListener('pointerup', onLift, true);
      document.removeEventListener('pointercancel', onLift, true);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('contextmenu', onMenu, true);
      document.removeEventListener('focusin', onFocusIn, true);
      document.removeEventListener('focusout', onFocusOut, true);
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('blur', hide);
    };
  }, []);

  // Measure the rendered (still invisible) tip, then place it above the anchor (below when the top edge is too close),
  // clamped to the viewport. Runs before paint, so the tip never flashes at the wrong spot.
  useLayoutEffect(() => {
    const tip = tipRef.current;
    if (shown === null || tip === null) return;
    const { width, height } = tip.getBoundingClientRect();
    const a = shown.anchor;
    const vw = document.documentElement.clientWidth;
    const below = a.top - GAP - height < EDGE;
    const center = a.left + a.width / 2;
    const x = Math.round(Math.min(Math.max(center - width / 2, EDGE), Math.max(EDGE, vw - width - EDGE)));
    const y = Math.round(below ? a.bottom + GAP : a.top - GAP - height);
    const arrow = Math.round(Math.min(Math.max(center - x, 10), width - 10));
    setPlaced({ x, y, below, arrow });
  }, [shown]);

  if (shown === null) return null;
  return createPortal(
    <div
      ref={tipRef}
      role="tooltip"
      data-testid="tooltip"
      data-placed={placed !== null ? (placed.below ? 'below' : 'above') : undefined}
      className={s.tip}
      style={cssVars({
        '--tip-x': `${placed?.x ?? 0}px`,
        '--tip-y': `${placed?.y ?? 0}px`,
        '--tip-arrow': `${placed?.arrow ?? 0}px`,
      })}
    >
      {shown.text}
    </div>,
    document.body,
  );
}
