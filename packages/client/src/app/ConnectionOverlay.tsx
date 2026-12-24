/**
 * SPEC §20.3.4 / §20.9.13: after 2 000 ms in 'reconnecting' (attempt counter visible), or when 'offline' (with a
 * "Return to login" button). A full-panel scrim over the DOM chrome, never over the canvas HUD itself.
 *
 * After a server restart (every release is one) or a lost connection the overlay takes the player back in by itself:
 * it tries again after `AUTO_RETRY_MS`, each wait stretched by up to its own length at random so a whole town does not
 * knock in the same second, for `AUTO_RETRY_TRIES` tries. A refusal ends it; the button is there all along.
 */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { endSession } from '../net/api';
import { getWorldSession, isTransientFailure, RECONNECT_DELAYS_MS } from '../net/WorldSession';
import { useSessionStore } from '../state/session';
import { useUiStore } from '../state/ui';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import s from './ConnectionOverlay.module.css';

export const OVERLAY_DELAY_MS = 2000;
/** the waits before the overlay's own tries (the last one repeats), each stretched to 1 to 2 times its length */
export const AUTO_RETRY_MS = [3000, 4000, 6000, 8000, 12_000, 15_000] as const;
export const AUTO_RETRY_TRIES = 30;

export function ConnectionOverlay() {
  const connection = useUiStore((st) => st.connection);
  const attempt = useUiStore((st) => st.reconnectAttempt);
  const reason = useUiStore((st) => st.leaveReason);
  const zoneId = useSessionStore((st) => st.zoneId);
  const navigate = useNavigate();
  const [late, setLate] = useState(false);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    if (connection !== 'reconnecting') {
      setLate(false);
      return;
    }
    const t = setTimeout(() => setLate(true), OVERLAY_DELAY_MS);
    return () => clearTimeout(t);
  }, [connection]);

  // a restart or a lost connection: back in without a click
  const auto = connection === 'offline' && (reason === 'restarted' || reason === 'failed') && zoneId !== null;
  const [refused, setRefused] = useState(false);
  useEffect(() => {
    if (!auto || zoneId === null) {
      setRefused(false);
      return;
    }
    let timer: ReturnType<typeof setTimeout> | null = null;
    let over = false;
    let tries = 0;
    const next = (): void => {
      const base = AUTO_RETRY_MS[Math.min(tries, AUTO_RETRY_MS.length - 1)]!;
      timer = setTimeout(() => {
        tries += 1;
        void getWorldSession()
          .enter(zoneId, true)
          .then(() => true, isTransientFailure)
          .then((again) => {
            if (over) return;
            if (again && tries < AUTO_RETRY_TRIES) next();
            else setRefused(true);
          });
      }, base * (1 + Math.random()));
    };
    next();
    return () => {
      over = true;
      if (timer !== null) clearTimeout(timer);
    };
  }, [auto, zoneId]);
  const trying = auto && !refused;

  if (connection === 'connected' || (connection === 'reconnecting' && !late)) return null;

  const retry = async (): Promise<void> => {
    if (zoneId === null) return;
    setRetrying(true);
    try {
      await getWorldSession().enter(zoneId);
    } catch (_e) {
      // the session already toasted the reason
    } finally {
      setRetrying(false);
    }
  };

  const title =
    connection === 'reconnecting'
      ? 'Reconnecting to the world'
      : reason === 'replaced'
        ? 'Playing somewhere else?'
        : reason === 'restarted'
          ? 'The world server restarted'
          : reason === 'kicked'
            ? 'Disconnected by the server'
            : 'Connection lost';
  const detail =
    connection === 'reconnecting'
      ? `Attempt ${Math.max(1, attempt)} of ${RECONNECT_DELAYS_MS.length}. Your progress is safe on the server.`
      : reason === 'replaced'
        ? 'This account joined the world from another tab or device. Only one session can play at a time.'
        : reason === 'restarted'
          ? trying
            ? 'Your progress is saved. You go back in by yourself as soon as it is up, usually within a minute.'
            : 'Your progress is saved on the server. Rejoin when it is back up.'
          : reason === 'kicked'
            ? 'Your game and the server got out of step. Your progress is saved: go back in.'
            : trying
              ? 'The world server is not answering. Your progress is saved, and you go back in by yourself as soon as it does.'
              : 'The world server stopped answering. Your progress is saved on the server.';

  return (
    <div className={s.scrim} role="alertdialog" aria-modal="true" aria-labelledby="conn-title" data-connection data-testid="connectionoverlay">
      <div className={s.card}>
        <span className={connection === 'reconnecting' || trying ? s.iconBusy : s.icon} aria-hidden>
          <Icon name={connection === 'reconnecting' || trying ? 'refresh' : 'warn'} size="lg" />
        </span>
        <h2 id="conn-title" className={s.title}>
          {title}
        </h2>
        <p className={s.detail}>{detail}</p>
        {connection === 'offline' && (
          <div className={s.actions}>
            <Button variant="primary" onClick={() => void retry()} busy={retrying} icon="refresh">
              {reason === 'replaced' ? 'Play here instead' : trying ? 'Try now' : 'Try again'}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                endSession();
                void navigate('/login', { replace: true });
              }}
            >
              Return to login
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
