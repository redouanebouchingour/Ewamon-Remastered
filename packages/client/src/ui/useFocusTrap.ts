/**
 * SPEC §20.8.6: panels trap focus while open and return it on close; modals likewise. Tab / Shift+Tab cycle
 * inside `ref`; focus starts on `first` (else the first focusable); the element focused before activation gets focus back on deactivation.
 * What had the focus may go away under it (a claimed reward, a list that was loaded again): the browser then puts it on the page,
 * and the next Tab comes back in here instead of walking off through the top bar.
 */
import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function focusablesIn(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.tabIndex >= 0 && !el.closest('[inert]') && el.getAttribute('aria-hidden') !== 'true');
}

export function useFocusTrap(ref: RefObject<HTMLElement | null>, active: boolean, opts: { readonly autoFocus?: boolean; readonly first?: () => HTMLElement | null } = {}): void {
  const autoFocus = opts.autoFocus ?? true;
  const pick = useRef(opts.first);
  useEffect(() => {
    const root = ref.current;
    if (!active || root === null) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (autoFocus && !root.contains(document.activeElement)) {
      const first = pick.current?.() ?? focusablesIn(root)[0];
      (first ?? root).focus({ preventScroll: true });
    }
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Tab') return;
      const items = focusablesIn(root);
      if (items.length === 0) {
        if (root.contains(document.activeElement)) e.preventDefault();
        return;
      }
      const first = items[0]!;
      const last = items[items.length - 1]!;
      const current = document.activeElement;
      const lost = current === null || current === document.body;
      // somebody else's: the top bar, a dialog over this panel
      if (!lost && !root.contains(current)) return;
      if (lost && [...document.querySelectorAll('[aria-modal="true"]')].some((m) => !m.contains(root) && !root.contains(m))) return;
      if (e.shiftKey && (current === first || !root.contains(current))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (current === last || !root.contains(current))) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (previous !== null && previous.isConnected) previous.focus({ preventScroll: true });
    };
  }, [ref, active, autoFocus]);
}
