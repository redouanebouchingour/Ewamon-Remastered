/**
 * Welcome back (state/returnVisit.ts): what happened, what is ready, one thing worth doing now. On the left edge where
 * Prof. Wynn's card used to be; it steps aside for everything, and goes for good on Close, after a while, or with the
 * first battle.
 */
import { useEffect } from 'react';
import { Link, useLocation } from 'react-router';
import { useWorldBoot } from '../app/bootProgress';
import { useGuideStore } from '../guide/state';
import { useCutsceneStore } from '../cutscene/state';
import { unlockFacts } from '../data/unlocks';
import { useDaycareStore } from '../state/daycare';
import { useNotificationsStore } from '../state/notifications';
import { awayText, readyRows, useReturnStore } from '../state/returnVisit';
import { useSessionStore } from '../state/session';
import { tutorialStepOf, useTutorialStore } from '../state/tutorial';
import { useUiStore } from '../state/ui';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import s from './ReturnCard.module.css';

export const RETURN_MS = 60_000;

export function ReturnCard() {
  const away = useReturnStore((st) => st.away);
  const news = useReturnStore((st) => st.news);
  const newDay = useReturnStore((st) => st.newDay);
  const close = useReturnStore((st) => st.close);
  const location = useLocation();
  const profile = useSessionStore((st) => st.profile);
  const progression = useSessionStore((st) => st.progression);
  const inventory = useSessionStore((st) => st.inventory);
  const teaching = useTutorialStore((st) => progression !== null && tutorialStepOf(st, profile?.id ?? null, progression) !== null);
  const passClaims = useNotificationsStore((st) => st.pendingBattlePassClaims);
  const unread = useNotificationsStore((st) => Object.values(st.unreadDm).reduce((a, b) => a + b, 0));
  const requests = useNotificationsStore((st) => st.friendRequests);
  const eggs = useDaycareStore((st) => st.view?.eggs.filter((e) => e.stepsWalked >= e.stepsTotal).length ?? 0);
  const objective = useGuideStore((st) => st.objective);
  const fighting = useUiStore((st) => st.battle !== null);
  const covered = useUiStore((st) => st.dialogue !== null || st.evolution !== null || !st.hudVisible);
  const filming = useCutsceneStore((st) => st.scene !== null || st.recap !== null);
  const up = useWorldBoot().ready;
  const quiet = up && (location.pathname === '/play' || location.pathname === '/play/') && !covered && !filming;
  const open = away !== null;

  useEffect(() => {
    if (open && fighting) close();
  }, [open, fighting, close]);
  useEffect(() => {
    if (!open || !quiet) return;
    const t = setTimeout(close, RETURN_MS);
    return () => clearTimeout(t);
  }, [open, quiet, close]);

  if (away === null || progression === null || teaching || fighting || !quiet) return null;
  const rows = readyRows(progression, { passClaims, unread, requests, eggs, newDay, facts: unlockFacts({ profile, progression, inventory }), best: Math.max(0, ...(inventory?.party ?? []).map((c) => c.level)), now: Date.now() });
  return (
    <aside className={s.card} aria-label="Welcome back" data-testid="return-card">
      <header className={s.head}>
        <span>Welcome back</span>
        <span>{awayText(away)} away</span>
      </header>
      <div className={s.body}>
        {news.length > 0 && (
          <section className={s.part}>
            <h3 className={s.label}>While you were away</h3>
            {news.map((n) => (
              <p key={n} className={s.text}>
                {n}
              </p>
            ))}
          </section>
        )}
        {rows.length > 0 && (
          <section className={s.part}>
            <h3 className={s.label}>Ready for you</h3>
            <ul className={s.rows}>
              {rows.map((r) => (
                <li key={r.to}>
                  <Link to={r.to} className={s.row}>
                    <Icon name={r.icon} size="sm" />
                    <span>{r.text}</span>
                    <Icon name="chevronRight" size="sm" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        {objective !== null && (
          <section className={s.part}>
            <h3 className={s.label}>Worth doing now</h3>
            <p className={s.now}>{objective.title}</p>
            {objective.why !== null && <p className={s.text}>{objective.why}</p>}
          </section>
        )}
        <div className={s.actions}>
          <Button size="sm" variant="primary" onClick={close}>
            Off we go
          </Button>
        </div>
      </div>
    </aside>
  );
}
