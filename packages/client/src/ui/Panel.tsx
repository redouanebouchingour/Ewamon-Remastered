import { useEffect, useId, useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import s from './Panel.module.css';
import { rememberScroll, scrollOf } from '../state/panelMemory';
import { useTouchView } from '../touch/device';
import { cx } from './cx';
import { ghostExit } from './ghostExit';
import { Icon } from './Icon';
import { useFocusTrap } from './useFocusTrap';

/** SPEC §20.2.4 props, plus `eyebrow` (small label above the title), `toolbar` (sticky row under the header) and `refreshing` (§20.9.13: previous content at 0.6 while a new page loads). */
export interface PanelProps {
  readonly title: string;
  readonly subtitle?: string;
  readonly actions?: ReactNode;
  readonly onClose?: () => void;
  readonly children: ReactNode;
  readonly className?: string;
  readonly eyebrow?: string;
  readonly toolbar?: ReactNode;
  readonly refreshing?: boolean;
  readonly bodyClassName?: string;
}

export function Panel({ title, subtitle, actions, onClose, children, className, eyebrow, toolbar, refreshing = false, bodyClassName }: PanelProps) {
  const ref = useRef<HTMLElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const titleId = useId();
  // a phone has no height for a bar that stays: there it scrolls away with what is under it
  const { phone } = useTouchView();
  // an opened panel takes the keyboard: its body, so the arrows and Page Down scroll and Tab starts inside
  useFocusTrap(ref, onClose !== undefined, { first: () => body.current });

  // back where it was left; and a short exit when the panel closes (a switch to another panel keeps the frame)
  useLayoutEffect(() => {
    const el = body.current;
    const root = ref.current;
    if (el === null || onClose === undefined) return undefined;
    const key = window.location.pathname;
    const top = scrollOf(key);
    if (top > 0) el.scrollTop = top;
    return () => {
      rememberScroll(key, el.scrollTop);
      if (/^\/play\/?$/.test(window.location.pathname)) ghostExit(root, root?.closest<HTMLElement>('[data-panel-slot]') ?? null, { opacity: 0, transform: 'translateX(8px)' });
    };
  }, []);

  useEffect(() => {
    if (onClose === undefined) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      // an open modal owns Escape
      if (document.querySelector('[aria-modal="true"]') !== null) return;
      const target = e.target as HTMLElement | null;
      // a field with something in it keeps its Escape (it clears); a choice or a slider has nothing to clear
      const field = target instanceof HTMLTextAreaElement || (target instanceof HTMLInputElement && !['radio', 'checkbox', 'range'].includes(target.type));
      if (field && target.value !== '') return;
      onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <section ref={ref} data-testid="panel" className={cx(s.panel, className)} aria-labelledby={titleId} tabIndex={-1}>
      <header className={s.header}>
        <div className={s.heading}>
          {eyebrow !== undefined && <p className={s.eyebrow}>{eyebrow}</p>}
          <h2 id={titleId} className={s.title}>
            {title}
          </h2>
          {subtitle !== undefined && <p className={s.subtitle}>{subtitle}</p>}
        </div>
        <div className={s.actions}>
          {actions}
          {onClose !== undefined && (
            <button type="button" className={s.close} onClick={onClose} aria-label="Close panel" title="Close (Esc)">
              <Icon name="close" />
            </button>
          )}
        </div>
      </header>
      {toolbar !== undefined && !phone && <div className={s.toolbar}>{toolbar}</div>}
      <div ref={body} tabIndex={-1} className={cx(s.body, refreshing && s.refreshing, bodyClassName)} aria-busy={refreshing || undefined}>
        {toolbar !== undefined && phone && <div className={s.toolbar}>{toolbar}</div>}
        {children}
      </div>
    </section>
  );
}
