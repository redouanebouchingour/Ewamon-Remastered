/**
 * Toasts bottom-right (SPEC §20.9.2), max 4 visible, FIFO. Enter 160 ms, exit 80 ms (§20.2.6); each toast lives
 * its ttlMs, pauses while hovered, and can be dismissed. In a battle they stack above the command deck and the commentator's
 * line instead: nothing is pressed there. Rendered by PlayShell and by the auth/admin pages.
 */
import { useEffect, useRef, useState } from 'react';
import { MAX_TOASTS, useNotificationsStore } from '../state/notifications';
import type { ToastEntry } from '../state/notifications';
import { useUiStore } from '../state/ui';
import { later, useNewVersion } from '../state/newVersion';
import { Button } from '../ui/Button';
import { cx } from '../ui/cx';
import { Toast } from '../ui/Toast';
import { uiSound } from '../ui/sound';
import s from './NotificationHost.module.css';

const EXIT_MS = 80;

function TimedToast({ t }: { readonly t: ToastEntry }) {
  const dismiss = useNotificationsStore((st) => st.dismiss);
  const [leaving, setLeaving] = useState(false);
  const [paused, setPaused] = useState(false);
  const remaining = useRef(t.ttlMs);
  const started = useRef(0);

  useEffect(() => uiSound(t.level === 'danger' || t.level === 'warn' ? 'ui_error' : 'ui_toast'), [t.id, t.level]);

  useEffect(() => {
    if (paused || leaving) return;
    started.current = Date.now();
    const timer = setTimeout(() => setLeaving(true), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current = Math.max(0, remaining.current - (Date.now() - started.current));
    };
  }, [paused, leaving]);

  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => dismiss(t.id), EXIT_MS);
    return () => clearTimeout(timer);
  }, [leaving, dismiss, t.id]);

  return (
    <li onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <Toast id={t.id} level={t.level} text={t.text} ttlMs={t.ttlMs} leaving={leaving} onDismiss={() => setLeaving(true)} />
    </li>
  );
}

/** A release came while this tab was open: said once, when nothing is being fought, and nobody has to. */
function NewVersion() {
  return (
    <li className={s.newVersion} role="status" data-testid="new-version">
      <p>There is a new version of Ewamon. Reload when it suits you.</p>
      <Button size="sm" variant="primary" icon="refresh" onClick={() => window.location.reload()}>Reload</Button>
      <Button size="sm" variant="ghost" onClick={later}>Later</Button>
    </li>
  );
}

export function NotificationHost() {
  const newVersion = useNewVersion((st) => st.due);
  const toasts = useNotificationsStore((st) => st.toasts);
  const inBattle = useUiStore((st) => st.battle !== null);
  const visible = toasts.slice(-MAX_TOASTS);
  return (
    <ol className={cx(s.host, inBattle && s.inBattle)} data-battle={inBattle || undefined} aria-live="polite" aria-label="Notifications" data-testid="notificationhost">
      {newVersion && !inBattle && <NewVersion />}
      {visible.map((t) => (
        <TimedToast key={t.id} t={t} />
      ))}
    </ol>
  );
}
