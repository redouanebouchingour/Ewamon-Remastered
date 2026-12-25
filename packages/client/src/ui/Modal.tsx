import { useEffect, useId, useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import s from './Modal.module.css';
import { touchView } from '../touch/device';
import { cx } from './cx';
import { ghostExit } from './ghostExit';
import { Icon } from './Icon';
import { pushDialog } from './overlays';
import { focusablesIn, useFocusTrap } from './useFocusTrap';

export interface ModalProps {
  readonly open: boolean;
  readonly title: string;
  readonly onClose: () => void;
  /** widths 420 / 640 / 920 px */
  readonly size?: 'sm' | 'md' | 'lg';
  readonly children: ReactNode;
  readonly footer?: ReactNode;
  readonly description?: string;
}

function ModalDialog({ title, onClose, size = 'md', children, footer, description }: Omit<ModalProps, 'open'>) {
  const ref = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descId = useId();
  // the first choice in the dialog, else its first answer; the close button only when there is nothing else.
  // By finger never a field: that would bring the keyboard up over the dialog before it is read
  useFocusTrap(ref, true, {
    first: () => {
      const el = ref.current === null ? null : (ref.current.querySelector<HTMLElement>('[data-first]:not(:disabled)') ?? focusablesIn(ref.current).find((x) => x.closest('header') === null) ?? null);
      return touchView().touch && el !== null && el.matches('input, textarea') ? ref.current : el;
    },
  });
  // the world leaves the keys alone while a dialog is up; a short exit when it goes
  useLayoutEffect(() => {
    const pop = pushDialog();
    const node = root.current;
    return () => {
      pop();
      ghostExit(node, document.body, { opacity: 0 });
    };
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div ref={root} className={s.root}>
      <div className={s.scrim} onClick={onClose} aria-hidden />
      <div
        ref={ref}
        data-testid="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description !== undefined ? descId : undefined}
        tabIndex={touchView().touch ? -1 : undefined}
        className={cx(s.dialog, s[size])}
      >
        <header className={s.header}>
          <div>
            <h2 id={titleId} className={s.title}>
              {title}
            </h2>
            {description !== undefined && (
              <p id={descId} className={s.description}>
                {description}
              </p>
            )}
          </div>
          <button type="button" className={s.close} onClick={onClose} aria-label="Close dialog">
            <Icon name="close" />
          </button>
        </header>
        <div className={s.body}>{children}</div>
        {footer !== undefined && <footer className={s.footer}>{footer}</footer>}
      </div>
    </div>
  );
}

export function Modal({ open, ...rest }: ModalProps) {
  if (!open || typeof document === 'undefined') return null;
  return createPortal(<ModalDialog {...rest} />, document.body);
}
