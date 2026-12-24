/**
 * SPEC §20.3.4 / §20.9.13: after 2 000 ms in 'reconnecting' (attempt counter visible), or when 'offline' (with a
 * "Return to login" button). A full-panel scrim over the DOM chrome, never over the canvas HUD itself.
 *
 * After a server restart (every release is one) or a lost connection the overlay takes the player back in by itself:
 * it tries again after `AUTO_RETRY_MS`, each wait stretched by up to its own length at random so a whole town does not
 * knock in the same second, for `AUTO_RETRY_TRIES` tries. A refusal ends it; the button is there all along.
 *
 * A full world answers with a place in the line (`UiState.line`): `WaitingLine` shows it and this loop asks again when the server
 * said to, for as long as it takes. Whoever was in a moment ago only takes turns coming back, and reads that in the card. A tab
 * nobody looked at for `AWAY_TAB_MS` stops asking, which gives the place up (the server's `AWAY_MS`).
 */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { endSession } from '../net/api';
import { getWorldSession, isTransientFailure, isWorldFull, RECONNECT_DELAYS_MS } from '../net/WorldSession';
import { useSessionStore } from '../state/session';
import { useUiStore } from '../state/ui';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { WaitingLine } from './WaitingLine';
import s from './ConnectionOverlay.module.css';

export const OVERLAY_DELAY_MS = 2000;
/** the waits before the overlay's own tries (the last one repeats), each stretched to 1 to 2 times its length */
export const AUTO_RETRY_MS = [3000, 4000, 6000, 8000, 12_000, 15_000] as const;
export const AUTO_RETRY_TRIES = 30;
/** asking after the place in the line stops this long after the tab was last in sight, and goes on once it is again */
export const AWAY_TAB_MS = 10 * 60_000;
/** a turn this near is not worth a screen of its own: the world is still loading */
export const SHORT_WAIT_S = 5;

export function ConnectionOverlay() {
  const connection = useUiStore((st) => st.connection);
  const attempt = useUiStore((st) => st.reconnectAttempt);
  const reason = useUiStore((st) => st.leaveReason);
  const line = useUiStore((st) => st.line);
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

  // a restart, a lost connection or a full world: in without a click
  const auto = connection === 'offline' && (reason === 'restarted' || reason === 'failed' || reason === 'line') && zoneId !== null;
  const [refused, setRefused] = useState(false);
  const [silent, setSilent] = useState(false);
  useEffect(() => {
    if (!auto || zoneId === null) {
      setRefused(false);
      setSilent(false);
      return;
    }
    let timer: ReturnType<typeof setTimeout> | null = null;
    let over = false;
    /** tries in a row that brought no answer */
    let failed = 0;
    let hiddenAt = document.hidden ? Date.now() : null;
    let asleep = false;
    const ask = (): void => {
      timer = null;
      if (useUiStore.getState().leaveReason === 'line' && hiddenAt !== null && Date.now() - hiddenAt > AWAY_TAB_MS) {
        asleep = true;
        return;
      }
      void getWorldSession()
        .enter(zoneId, true)
        .then(() => 'again' as const, (e: unknown) => (isWorldFull(e) ? ('line' as const) : isTransientFailure(e) ? ('again' as const) : ('no' as const)))
        .then((r) => {
          if (over) return;
          failed = r === 'line' ? 0 : failed + 1;
          setSilent(failed > 1);
          if (r !== 'no' && failed < AUTO_RETRY_TRIES) next();
          else setRefused(true);
        });
    };
    const next = (): void => {
      const line = useUiStore.getState().line;
      const wait = line !== null && failed === 0
        ? line.pollS * 1000 * (1 + Math.random() * 0.15)
        : AUTO_RETRY_MS[Math.min(failed, AUTO_RETRY_MS.length - 1)]! * (1 + Math.random());
      timer = setTimeout(ask, wait);
    };
    const onVisible = (): void => {
      hiddenAt = document.hidden ? (hiddenAt ?? Date.now()) : null;
      if (!asleep || document.hidden) return;
      asleep = false;
      ask();
    };
    document.addEventListener('visibilitychange', onVisible);
    next();
    return () => {
      over = true;
      if (timer !== null) clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [auto, zoneId]);
  const trying = auto && !refused;

  // the line gets its screen once the wait is worth one, and keeps it until we are in
  const inLine = reason === 'line' && line !== null && !line.returning && !refused;
  const [lineSeen, setLineSeen] = useState(false);
  const worth = inLine && (line.etaS === null || line.etaS > SHORT_WAIT_S);
  useEffect(() => {
    if (!inLine) setLineSeen(false);
    else if (worth) setLineSeen(true);
  }, [inLine, worth]);

  if (connection === 'connected' || (connection === 'reconnecting' && !late)) return null;

  const leave = (): void => {
    endSession();
    void navigate('/login', { replace: true });
  };
  if (inLine) return worth || lineSeen ? <WaitingLine line={line} silent={silent} onLeave={leave} /> : null;
  const back = reason === 'line' && line !== null && line.returning ? line : null;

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
      : back !== null
        ? 'Welcome back'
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
      : back !== null
        ? back.etaS !== null && back.etaS > SHORT_WAIT_S
          ? `The world is open again. Everybody goes back in one after another, and your place is kept: about ${back.etaS} seconds.`
          : 'The world is open again. Your place is kept, and it is nearly your turn to go back in.'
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
        {connection === 'offline' && back === null && (
          <div className={s.actions}>
            <Button variant="primary" onClick={() => void retry()} busy={retrying} icon="refresh">
              {reason === 'replaced' ? 'Play here instead' : trying ? 'Try now' : 'Try again'}
            </Button>
            <Button
              variant="ghost"
              onClick={leave}
            >
              Return to login
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
